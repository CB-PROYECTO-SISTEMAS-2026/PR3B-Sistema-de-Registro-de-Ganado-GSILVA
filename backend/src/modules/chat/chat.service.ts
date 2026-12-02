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

export type ChatStreamEvent =
  | { type: 'meta'; conversationId: string }
  | { type: 'status'; message: string }
  | { type: 'delta'; text: string }
  | {
      type: 'done';
      conversationId: string;
      message: {
        id: string;
        role: ChatMessageRole;
        content: string;
        registerDate: Date;
      };
      usage: { used: number; limit: number };
    }
  | { type: 'error'; message: string; status?: number };

/** Prioriza velocidad (demo): Lite primero; alias Lite y Flash como respaldo si hay 503/429. */
const GEMINI_MODELS = [
  process.env.GEMINI_MODEL?.trim() || 'gemini-3.5-flash-lite',
  'gemini-3.5-flash-lite',
  'gemini-flash-lite-latest',
  'gemini-3.5-flash',
].filter((model, index, all) => model && all.indexOf(model) === index);

const SYSTEM_INSTRUCTION = `Eres el asistente de Arreo, un sistema de registro de ganado.
Responde siempre en español, de forma clara y concisa.
Usa las herramientas disponibles para consultar datos reales de la granja del usuario (solo de su finca).
Podés responder sobre: cantidad de animales, corrales, pesajes (cuántos se pesaron, promedio, más pesados), vacunas por animal o resumen, muertes, actividades pendientes, empleados, preñeces y complicaciones (si el plan incluye reproducción), finanzas e ingresos/gastos (si el plan incluye finanzas), y metadatos de reportes subidos.
Si faltan datos para una consulta, pide el tag/caravana o el nombre del corral.
No inventes animales, corrales ni cifras. Si una herramienta falla o no encuentra datos, dilo.
Solo consultas (lectura). No registres ni modifiques datos vía chat.
No analices imágenes ni leas el contenido de archivos de reportes: solo metadatos (título, archivo, fecha).
Si una tool indica PLAN_FEATURE_REQUIRED (reproducción o finanzas), explicalo y sugerí mejorar el plan.
Para preguntas generales sobre la granja usá preferentemente getFarmDashboard (una sola tool).
Evitá encadenar muchas herramientas en un turno. Si una lista viene truncada, mencioná el totalCount y ofrecé acotar.`;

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
    const items = await this.prisma.chatConversation.findMany({
      where: { userId },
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
    const conversation = await this.prisma.chatConversation.findFirst({
      where: { id: conversationId, userId },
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

  async deleteConversation(userId: string, conversationId: string) {
    const conversation = await this.prisma.chatConversation.findFirst({
      where: { id: conversationId, userId },
      select: { id: true },
    });
    if (!conversation) throw new NotFoundException('Conversación no encontrada');
    await this.prisma.chatConversation.delete({ where: { id: conversationId } });
    return { deleted: true, id: conversationId };
  }

  async sendMessage(userId: string, dto: SendChatMessageDto) {
    let result: Awaited<ReturnType<ChatService['runTurn']>> | undefined;
    await this.runTurn(userId, dto, async (event) => {
      if (event.type === 'done') {
        result = {
          conversationId: event.conversationId,
          message: event.message,
          usage: event.usage,
        };
      }
      if (event.type === 'error') {
        const err = new Error(event.message) as Error & { status?: number };
        err.status = event.status;
        throw err;
      }
    });
    if (!result) {
      throw new BadRequestException('El asistente no pudo generar una respuesta. Intenta de nuevo.');
    }
    return result;
  }

  async streamMessage(
    userId: string,
    dto: SendChatMessageDto,
    emit: (event: ChatStreamEvent) => void | Promise<void>,
  ) {
    try {
      await this.runTurn(userId, dto, emit);
    } catch (error) {
      const http = this.toGeminiHttpException(error);
      await emit({
        type: 'error',
        message: typeof http.getResponse() === 'string'
          ? (http.getResponse() as string)
          : ((http.getResponse() as { message?: string })?.message ?? http.message),
        status: http.getStatus(),
      });
    }
  }

  private async runTurn(
    userId: string,
    dto: SendChatMessageDto,
    emit: (event: ChatStreamEvent) => void | Promise<void>,
  ) {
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
          where: { id: dto.conversationId, userId },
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

    await emit({ type: 'meta', conversationId: conversation.id });

    const userMessage = await this.prisma.chatMessage.create({
      data: {
        id: crypto.randomUUID(),
        conversationId: conversation.id,
        ownerId,
        role: ChatMessageRole.USER,
        content: dto.message.trim(),
      },
    });

    const CHAT_HISTORY_LIMIT = 15;
    const recent = await this.prisma.chatMessage.findMany({
      where: {
        conversationId: conversation.id,
        role: { in: [ChatMessageRole.USER, ChatMessageRole.ASSISTANT] },
      },
      orderBy: { registerDate: 'desc' },
      take: CHAT_HISTORY_LIMIT,
    });
    const history = recent.reverse();

    const contents: GeminiContent[] = history.map((m) => ({
      role: m.role === ChatMessageRole.USER ? 'user' : 'model',
      parts: [{ text: m.content }],
    }));

    let assistantText = '';
    try {
      await emit({ type: 'status', message: 'Procesando consulta…' });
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

        await emit({
          type: 'status',
          message: `Consultando datos (${calls.map((c) => c.functionCall!.name).join(', ')})…`,
        });

        const executed = await Promise.all(
          calls.map(async (part) => {
            const call = part.functionCall!;
            const args = (call.args ?? {}) as Record<string, unknown>;
            const toolResult = await this.tools.execute(userId, ownerId, call.name, args);
            return { part, call, toolResult };
          }),
        );

        const functionResponseParts: GeminiPart[] = [];
        for (const { call, toolResult } of executed) {
          await this.prisma.chatMessage.create({
            data: {
              id: crypto.randomUUID(),
              conversationId: conversation.id,
              ownerId,
              role: ChatMessageRole.TOOL,
              content: JSON.stringify(toolResult).slice(0, 8000),
              toolName: call.name,
              toolPayload: { args: call.args ?? {}, result: toolResult } as object,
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

    await this.emitTextDeltas(assistantText, emit);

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

    await emit({
      type: 'done',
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
    });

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

  private async emitTextDeltas(
    text: string,
    emit: (event: ChatStreamEvent) => void | Promise<void>,
  ) {
    const chunkSize = 24;
    for (let i = 0; i < text.length; i += chunkSize) {
      await emit({ type: 'delta', text: text.slice(i, i + chunkSize) });
    }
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
    const timeout = setTimeout(() => controller.abort(), 35_000);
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
            // Minimal thinking = menos latencia (demo prioriza velocidad).
            generationConfig: { thinkingConfig: { thinkingLevel: 'minimal' } },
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
    if (
      error instanceof BadRequestException ||
      error instanceof NotFoundException ||
      error instanceof ServiceUnavailableException
    ) {
      return error;
    }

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
    // HttpException from Nest (quota, etc.)
    if (error && typeof error === 'object' && 'getStatus' in error) {
      return error as BadRequestException;
    }
    return new ServiceUnavailableException(
      'No se pudo contactar al asistente IA. Intentá de nuevo.',
    );
  }
}
