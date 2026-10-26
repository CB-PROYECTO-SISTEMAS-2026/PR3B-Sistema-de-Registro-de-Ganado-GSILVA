import {
  BadRequestException,
  Injectable,
  Logger,
  NotFoundException,
  ServiceUnavailableException,
} from '@nestjs/common';
import { PrismaService } from '../../common/prisma/prisma.service';
import { PlanAccessService } from '../billing/plan-access.service';
import { ChatMessageRole } from '../../generated/prisma/enums';
import { ChatTools } from './tools/chat-tools';
import type { SendChatMessageDto } from './dto/send-chat-message.dto';

/** Part crudo de Gemini: hay que reenviar thoughtSignature junto al functionCall. */
type GeminiPart = {
  text?: string;
  thought?: boolean;
  thoughtSignature?: string;
  functionCall?: { name: string; args?: Record<string, unknown> };
  functionResponse?: { name: string; response: object };
};

type GeminiContent = { role: string; parts: GeminiPart[] };

type GeminiResponse = {
  candidates?: Array<{ content?: GeminiContent }>;
  error?: { message?: string };
};

/** gemini-2.0-flash ya no existe. 3.8-flash suele devolver 503 por demanda; 3.6-flash es el estable. */
const GEMINI_MODELS = [
  process.env.GEMINI_MODEL?.trim() || 'gemini-3.6-flash',
  'gemini-3.6-flash',
  'gemini-3.8-flash',
].filter((model, index, all) => model && all.indexOf(model) === index);

const SYSTEM_INSTRUCTION = `Eres el asistente de Arreo, un sistema de registro de ganado.
Responde siempre en español, de forma clara y concisa.
Usa las herramientas disponibles para consultar datos reales de la granja del usuario.
Si faltan datos para una consulta, pide el tag/caravana o el nombre del corral.
No inventes animales, corrales ni cifras. Si una herramienta falla o no encuentra datos, dilo.
No ofrezcas registrar ventas, compras ni análisis de imágenes: esas funciones no están disponibles aún.`;

@Injectable()
export class ChatService {
  private readonly logger = new Logger(ChatService.name);

  constructor(
    private readonly prisma: PrismaService,
    private readonly planAccess: PlanAccessService,
    private readonly tools: ChatTools,
  ) {}

  async countUserMessagesThisMonth(ownerId: string) {
    const start = new Date();
    start.setUTCDate(1);
    start.setUTCHours(0, 0, 0, 0);
    return this.prisma.chatMessage.count({
      where: {
        ownerId,
        role: ChatMessageRole.USER,
        registerDate: { gte: start },
      },
    });
  }

  async listConversations(userId: string) {
    const ownerId = await this.planAccess.resolveOwnerId(userId);
    const items = await this.prisma.chatConversation.findMany({
      where: { ownerId },
      orderBy: { updateDate: 'desc' },
      take: 30,
      select: {
        id: true,
        title: true,
        registerDate: true,
        updateDate: true,
        _count: { select: { messages: true } },
      },
    });
    return {
      items: items.map(({ _count, ...rest }) => ({
        ...rest,
        messageCount: _count.messages,
      })),
    };
  }

  async getConversation(userId: string, conversationId: string) {
    const ownerId = await this.planAccess.resolveOwnerId(userId);
    const conversation = await this.prisma.chatConversation.findFirst({
      where: { id: conversationId, ownerId },
      include: {
        messages: {
          where: { role: { in: [ChatMessageRole.USER, ChatMessageRole.ASSISTANT] } },
          orderBy: { registerDate: 'asc' },
          select: {
            id: true,
            role: true,
            content: true,
            registerDate: true,
          },
        },
      },
    });
    if (!conversation) throw new NotFoundException('Conversación no encontrada');
    return conversation;
  }

  async sendMessage(userId: string, dto: SendChatMessageDto) {
    const { ownerId } = await this.planAccess.getAccess(userId);
    const used = await this.countUserMessagesThisMonth(ownerId);
    await this.planAccess.assertAiQuota(userId, used);

    const apiKey = process.env.GEMINI_API_KEY?.trim();
    if (!apiKey) {
      throw new ServiceUnavailableException(
        'El asistente IA no está configurado (falta GEMINI_API_KEY).',
      );
    }

    let conversation = dto.conversationId
      ? await this.prisma.chatConversation.findFirst({
          where: { id: dto.conversationId, ownerId },
        })
      : null;

    if (dto.conversationId && !conversation) {
      throw new NotFoundException('Conversación no encontrada');
    }

    const createdConversation = !conversation;
    if (!conversation) {
      const title = dto.message.trim().slice(0, 80) || 'Nueva conversación';
      conversation = await this.prisma.chatConversation.create({
        data: {
          id: crypto.randomUUID(),
          title,
          ownerId,
          userId,
        },
      });
    }

    const userMessage = await this.prisma.chatMessage.create({
      data: {
        id: crypto.randomUUID(),
        conversationId: conversation.id,
        ownerId,
        role: ChatMessageRole.USER,
        content: dto.message.trim(),
      },
    });

    const history = await this.prisma.chatMessage.findMany({
      where: {
        conversationId: conversation.id,
        role: { in: [ChatMessageRole.USER, ChatMessageRole.ASSISTANT] },
      },
      orderBy: { registerDate: 'asc' },
      take: 40,
    });

    const contents: GeminiContent[] = history.map((m) => ({
      role: m.role === ChatMessageRole.USER ? 'user' : 'model',
      parts: [{ text: m.content }],
    }));

    let assistantText = '';
    try {
      let payload = await this.generateWithRetry(apiKey, contents);
      let guard = 0;

      while (guard < 5) {
        const modelContent = payload.candidates?.[0]?.content;
        const parts = modelContent?.parts ?? [];
        const calls = parts.filter((part) => part.functionCall?.name);
        if (!calls.length) {
          assistantText = parts
            .filter((part) => part.text && !part.thought)
            .map((part) => part.text)
            .join('')
            .trim();
          break;
        }

        const functionResponseParts: GeminiPart[] = [];
        for (const part of calls) {
          const call = part.functionCall!;
          const args = (call.args ?? {}) as Record<string, unknown>;
          const toolResult = await this.tools.execute(ownerId, call.name, args);
          await this.prisma.chatMessage.create({
            data: {
              id: crypto.randomUUID(),
              conversationId: conversation.id,
              ownerId,
              role: ChatMessageRole.TOOL,
              content: JSON.stringify(toolResult).slice(0, 8000),
              toolName: call.name,
              toolPayload: { args, result: toolResult } as object,
            },
          });
          const responsePayload =
            typeof toolResult === 'object' && toolResult !== null
              ? (toolResult as object)
              : { result: toolResult };
          functionResponseParts.push({
            functionResponse: { name: call.name, response: responsePayload },
          });
        }

        // Reenviar las parts originales (incluyen thoughtSignature, obligatorio en Gemini 3).
        contents.push({ role: 'model', parts });
        contents.push({ role: 'user', parts: functionResponseParts });

        payload = await this.generateWithRetry(apiKey, contents);
        guard += 1;
      }
    } catch (error) {
      await this.rollbackTurn(conversation.id, createdConversation, userMessage.registerDate);
      this.logger.error('Gemini generateContent failed', error instanceof Error ? error.stack : String(error));
      throw this.toGeminiHttpException(error);
    }

    if (!assistantText) {
      await this.rollbackTurn(conversation.id, createdConversation, userMessage.registerDate);
      throw new BadRequestException('El asistente no pudo generar una respuesta. Intenta de nuevo.');
    }

    const assistantMessage = await this.prisma.chatMessage.create({
      data: {
        id: crypto.randomUUID(),
        conversationId: conversation.id,
        ownerId,
        role: ChatMessageRole.ASSISTANT,
        content: assistantText,
      },
    });

    await this.prisma.chatConversation.update({
      where: { id: conversation.id },
      data: { updateDate: new Date() },
    });

    const usedAfter = used + 1;
    const { plan } = await this.planAccess.getAccess(userId);

    return {
      conversationId: conversation.id,
      message: {
        id: assistantMessage.id,
        role: assistantMessage.role,
        content: assistantMessage.content,
        registerDate: assistantMessage.registerDate,
      },
      usage: {
        used: usedAfter,
        limit: plan.maxAiMessages,
      },
    };
  }

  private async rollbackTurn(conversationId: string, createdConversation: boolean, since: Date) {
    if (createdConversation) {
      await this.prisma.chatConversation.delete({ where: { id: conversationId } }).catch(() => undefined);
      return;
    }
    await this.prisma.chatMessage
      .deleteMany({ where: { conversationId, registerDate: { gte: since } } })
      .catch(() => undefined);
  }

  private async generateWithRetry(apiKey: string, contents: GeminiContent[]) {
    let lastError: unknown;
    for (const model of GEMINI_MODELS) {
      try {
        return await this.generateContent(apiKey, model, contents);
      } catch (error) {
        lastError = error;
        const status = this.geminiStatus(error);
        this.logger.warn(`Modelo ${model} falló (${status ?? 'sin status'}).`);
        if (status !== 503 && status !== 429) throw error;
      }
    }
    throw lastError;
  }

  private async generateContent(
    apiKey: string,
    model: string,
    contents: GeminiContent[],
  ): Promise<GeminiResponse> {
    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), 45_000);
    let response: Response;
    try {
      response = await fetch(
        `https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent`,
        {
          method: 'POST',
          signal: controller.signal,
          headers: {
            'Content-Type': 'application/json',
            'x-goog-api-key': apiKey,
          },
          body: JSON.stringify({
            systemInstruction: { parts: [{ text: SYSTEM_INSTRUCTION }] },
            tools: [{ functionDeclarations: this.tools.declarations }],
            generationConfig: { thinkingConfig: { thinkingLevel: 'low' } },
            contents,
          }),
        },
      );
    } catch (error) {
      if (error instanceof Error && error.name === 'AbortError') {
        throw Object.assign(new Error('Gemini tardó demasiado en responder'), { status: 503 });
      }
      throw error;
    } finally {
      clearTimeout(timeout);
    }

    const payload = (await response.json().catch(() => null)) as GeminiResponse | null;
    if (!response.ok) {
      const message = payload?.error?.message ?? `Gemini respondió ${response.status}`;
      throw Object.assign(new Error(message), { status: response.status });
    }
    return payload ?? {};
  }

  private geminiStatus(error: unknown): number | undefined {
    if (error && typeof error === 'object' && 'status' in error) {
      const status = (error as { status?: unknown }).status;
      return typeof status === 'number' ? status : undefined;
    }
    return undefined;
  }

  private toGeminiHttpException(error: unknown) {
    const status = this.geminiStatus(error);
    const message = error instanceof Error ? error.message : String(error);

    if (status === 404 || /no longer available|not found/i.test(message)) {
      return new ServiceUnavailableException(
        `Ningún modelo de IA respondió (${GEMINI_MODELS.join(', ')}). Probá más tarde.`,
      );
    }
    if (status === 503 || status === 429) {
      return new ServiceUnavailableException(
        'El asistente IA está saturado en este momento. Intentá de nuevo en unos segundos.',
      );
    }
    if (status === 401 || status === 403 || /API key/i.test(message)) {
      return new ServiceUnavailableException(
        'La clave GEMINI_API_KEY no es válida o no tiene permiso. Revisá backend/.env.',
      );
    }
    if (status === 400) {
      return new BadRequestException(
        'El asistente no pudo completar la consulta. Intentá de nuevo con otra pregunta.',
      );
    }
    return new ServiceUnavailableException(
      'No se pudo contactar al asistente IA. Intentá de nuevo.',
    );
  }
}
