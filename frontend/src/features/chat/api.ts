import { API_URL, ApiError, apiFetch, connectionApiError } from "@/lib/api/client";
import type {
  ChatConversationDetail,
  ChatConversationSummary,
  ChatStreamEvent,
  SendChatResponse,
} from "./types";

export function listConversationsRequest(token: string) {
  return apiFetch<{ items: ChatConversationSummary[] }>("/chat/conversations", {
    token,
  });
}

export function getConversationRequest(token: string, id: string) {
  return apiFetch<ChatConversationDetail>(`/chat/conversations/${id}`, {
    token,
  });
}

export function deleteConversationRequest(token: string, id: string) {
  return apiFetch<{ deleted: boolean; id: string }>(
    `/chat/conversations/${id}`,
    {
      token,
      method: "DELETE",
    },
  );
}

export function sendChatMessageRequest(
  token: string,
  body: { message: string; conversationId?: string },
) {
  return apiFetch<SendChatResponse>("/chat", {
    method: "POST",
    token,
    body,
  });
}

export async function streamChatMessageRequest(
  token: string,
  body: { message: string; conversationId?: string },
  onEvent: (event: ChatStreamEvent) => void,
): Promise<void> {
  let response: Response;
  try {
    response = await fetch(`${API_URL}/chat/stream`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${token}`,
      },
      credentials: "include",
      body: JSON.stringify(body),
    });
  } catch {
    throw connectionApiError();
  }

  if (!response.ok) {
    const data = await response.json().catch(() => null);
    const message = Array.isArray(data?.message)
      ? data.message.join(", ")
      : (data?.message ?? "Ocurrió un error inesperado");
    throw new ApiError(message, response.status);
  }

  if (!response.body) {
    throw new ApiError("El servidor no devolvió un stream", response.status);
  }

  const reader = response.body.getReader();
  const decoder = new TextDecoder();
  let buffer = "";

  while (true) {
    const { done, value } = await reader.read();
    if (done) break;
    buffer += decoder.decode(value, { stream: true });
    const chunks = buffer.split("\n\n");
    buffer = chunks.pop() ?? "";
    for (const chunk of chunks) {
      const line = chunk
        .split("\n")
        .map((l) => l.trim())
        .find((l) => l.startsWith("data:"));
      if (!line) continue;
      const raw = line.slice(5).trim();
      if (!raw) continue;
      try {
        onEvent(JSON.parse(raw) as ChatStreamEvent);
      } catch {
        /* ignore malformed */
      }
    }
  }
}
