import { apiFetch } from "@/lib/api/client";
import type {
  ChatConversationDetail,
  ChatConversationSummary,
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
