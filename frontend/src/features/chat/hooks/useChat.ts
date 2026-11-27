"use client";

import { useCallback, useEffect, useState } from "react";
import { ApiError } from "@/lib/api/client";
import { useAuth } from "@/features/auth/hooks/useAuth";
import { usePlanAccess } from "@/features/billing/hooks/usePlanAccess";
import {
  deleteConversationRequest,
  getConversationRequest,
  listConversationsRequest,
  streamChatMessageRequest,
} from "../api";
import type { ChatConversationSummary, ChatMessage } from "../types";

export function useChat() {
  const { token } = useAuth();
  const { aiMessages, refresh: refreshPlan } = usePlanAccess();
  const [conversationId, setConversationId] = useState<string | null>(null);
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [conversations, setConversations] = useState<ChatConversationSummary[]>([]);
  const [sending, setSending] = useState(false);
  const [streamStatus, setStreamStatus] = useState<string | null>(null);
  const [loadingHistory, setLoadingHistory] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [usage, setUsage] = useState(aiMessages);
  const [online, setOnline] = useState(
    typeof navigator === "undefined" ? true : navigator.onLine,
  );

  useEffect(() => {
    if (aiMessages) setUsage(aiMessages);
  }, [aiMessages]);

  useEffect(() => {
    const on = () => setOnline(true);
    const off = () => setOnline(false);
    window.addEventListener("online", on);
    window.addEventListener("offline", off);
    return () => {
      window.removeEventListener("online", on);
      window.removeEventListener("offline", off);
    };
  }, []);

  const atLimit = Boolean(
    usage && usage.limit != null && usage.used >= usage.limit,
  );

  const loadConversations = useCallback(async () => {
    if (!token) return;
    try {
      const data = await listConversationsRequest(token);
      setConversations(data.items);
    } catch (err) {
      setError(
        err instanceof ApiError
          ? err.message
          : "No se pudo cargar el historial de chats",
      );
    }
  }, [token]);

  const openConversation = useCallback(
    async (id: string) => {
      if (!token) return;
      setLoadingHistory(true);
      setError(null);
      try {
        const data = await getConversationRequest(token, id);
        setConversationId(data.id);
        setMessages(data.messages);
      } catch (err) {
        setError(err instanceof ApiError ? err.message : "No se pudo cargar el historial");
      } finally {
        setLoadingHistory(false);
      }
    },
    [token],
  );

  const startNew = useCallback(() => {
    setConversationId(null);
    setMessages([]);
    setError(null);
    setStreamStatus(null);
  }, []);

  const deleteConversation = useCallback(
    async (id: string) => {
      if (!token) return;
      setError(null);
      try {
        await deleteConversationRequest(token, id);
        setConversations((current) => current.filter((item) => item.id !== id));
        if (conversationId === id) {
          setConversationId(null);
          setMessages([]);
          setStreamStatus(null);
        }
      } catch (err) {
        setError(
          err instanceof ApiError
            ? err.message
            : "No se pudo eliminar la conversación",
        );
        throw err;
      }
    },
    [token, conversationId],
  );

  const send = useCallback(
    async (text: string) => {
      if (!token || !text.trim() || sending) return;
      if (!navigator.onLine) {
        setError("El asistente requiere conexión a internet.");
        return;
      }
      if (atLimit) {
        setError("Alcanzaste el límite de mensajes IA de tu plan este mes.");
        return;
      }

      const trimmed = text.trim();
      const optimistic: ChatMessage = {
        id: `local-${Date.now()}`,
        role: "USER",
        content: trimmed,
        registerDate: new Date().toISOString(),
      };
      const streamId = `stream-${Date.now()}`;
      setMessages((prev) => [...prev, optimistic]);
      setSending(true);
      setError(null);
      setStreamStatus("Procesando consulta…");

      let gotDone = false;
      let streamedContent = "";

      try {
        await streamChatMessageRequest(
          token,
          {
            message: trimmed,
            conversationId: conversationId ?? undefined,
          },
          (event) => {
            if (event.type === "meta") {
              setConversationId(event.conversationId);
              return;
            }
            if (event.type === "status") {
              setStreamStatus(event.message);
              return;
            }
            if (event.type === "delta") {
              streamedContent += event.text;
              setStreamStatus(null);
              setMessages((prev) => {
                const withoutStream = prev.filter((m) => m.id !== streamId);
                return [
                  ...withoutStream,
                  {
                    id: streamId,
                    role: "ASSISTANT",
                    content: streamedContent,
                    registerDate: new Date().toISOString(),
                  },
                ];
              });
              return;
            }
            if (event.type === "done") {
              gotDone = true;
              setConversationId(event.conversationId);
              setUsage(event.usage);
              setMessages((prev) => {
                const withoutOptimisticStream = prev.filter(
                  (m) => m.id !== streamId && m.id !== optimistic.id,
                );
                return [
                  ...withoutOptimisticStream,
                  {
                    ...optimistic,
                    id: `user-${event.message.id}`,
                  },
                  {
                    ...event.message,
                    registerDate:
                      typeof event.message.registerDate === "string"
                        ? event.message.registerDate
                        : new Date(event.message.registerDate).toISOString(),
                  },
                ];
              });
              return;
            }
            if (event.type === "error") {
              throw new ApiError(event.message, event.status ?? 500);
            }
          },
        );

        if (!gotDone) {
          throw new ApiError("El asistente no completó la respuesta", 500);
        }
        refreshPlan();
        await loadConversations();
      } catch (err) {
        setMessages((prev) =>
          prev.filter((m) => m.id !== optimistic.id && m.id !== streamId),
        );
        setError(err instanceof ApiError ? err.message : "No se pudo enviar el mensaje");
      } finally {
        setSending(false);
        setStreamStatus(null);
      }
    },
    [token, sending, atLimit, conversationId, refreshPlan, loadConversations],
  );

  return {
    conversationId,
    messages,
    conversations,
    sending,
    streamStatus,
    loadingHistory,
    error,
    usage: usage ?? aiMessages,
    online,
    atLimit,
    send,
    loadConversations,
    openConversation,
    startNew,
    deleteConversation,
    setError,
  };
}
