"use client";

import { useCallback, useEffect, useState } from "react";
import { ApiError } from "@/lib/api/client";
import { useAuth } from "@/features/auth/hooks/useAuth";
import { usePlanAccess } from "@/features/billing/hooks/usePlanAccess";
import {
  getConversationRequest,
  listConversationsRequest,
  sendChatMessageRequest,
} from "../api";
import type { ChatConversationSummary, ChatMessage } from "../types";

export function useChat() {
  const { token } = useAuth();
  const { aiMessages, refresh: refreshPlan } = usePlanAccess();
  const [conversationId, setConversationId] = useState<string | null>(null);
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [conversations, setConversations] = useState<ChatConversationSummary[]>([]);
  const [sending, setSending] = useState(false);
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
    } catch {
      /* silent for list */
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
  }, []);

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
      setMessages((prev) => [...prev, optimistic]);
      setSending(true);
      setError(null);

      try {
        const res = await sendChatMessageRequest(token, {
          message: trimmed,
          conversationId: conversationId ?? undefined,
        });
        setConversationId(res.conversationId);
        setMessages((prev) => [...prev, res.message]);
        setUsage(res.usage);
        refreshPlan();
        await loadConversations();
      } catch (err) {
        setMessages((prev) => prev.filter((m) => m.id !== optimistic.id));
        setError(err instanceof ApiError ? err.message : "No se pudo enviar el mensaje");
      } finally {
        setSending(false);
      }
    },
    [token, sending, atLimit, conversationId, refreshPlan, loadConversations],
  );

  return {
    conversationId,
    messages,
    conversations,
    sending,
    loadingHistory,
    error,
    usage: usage ?? aiMessages,
    online,
    atLimit,
    send,
    loadConversations,
    openConversation,
    startNew,
    setError,
  };
}
