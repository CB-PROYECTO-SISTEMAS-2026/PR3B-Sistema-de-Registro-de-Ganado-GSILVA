"use client";

import Link from "next/link";
import { useEffect, useMemo, useRef, useState } from "react";
import {
  ArrowUp,
  Bot,
  CornerDownLeft,
  MessageSquare,
  Mic,
  MicOff,
  PanelLeft,
  Plus,
  Search,
  UserRoundPlus,
  X,
} from "lucide-react";
import {
  Dialog,
  DialogDescription,
  DialogPopup,
  DialogTitle,
} from "@/components/ui/dialog";
import { Spinner } from "@/components/ui/spinner";
import { ChatMarkdown } from "@/components/chat/ChatMarkdown";
import { MessageQuotaRing } from "@/components/chat/MessageQuotaRing";
import { useAuth } from "@/features/auth/hooks/useAuth";
import { useChat } from "@/features/chat/hooks/useChat";
import { useVoice } from "@/features/chat/hooks/useVoice";
import type { ChatConversationSummary } from "@/features/chat/types";
import { cn } from "cn";

interface ChatDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
}

function formatChatDate(iso: string) {
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return "";
  return date.toLocaleDateString("es-BO", {
    day: "2-digit",
    month: "short",
  });
}

export function ChatDialog({ open, onOpenChange }: ChatDialogProps) {
  const { user } = useAuth();
  const {
    conversationId,
    messages,
    conversations,
    sending,
    loadingHistory,
    error,
    usage,
    online,
    atLimit,
    send,
    loadConversations,
    openConversation,
    startNew,
  } = useChat();
  const welcomeName = user?.firstName?.trim() || "productor";
  const [draft, setDraft] = useState("");
  const [historyOpen, setHistoryOpen] = useState(false);
  const [sidebarCollapsed, setSidebarCollapsed] = useState(false);
  const [searchOpen, setSearchOpen] = useState(false);
  const [searchQuery, setSearchQuery] = useState("");
  const [searchIndex, setSearchIndex] = useState(0);
  const scrollerRef = useRef<HTMLDivElement>(null);
  const textareaRef = useRef<HTMLTextAreaElement>(null);
  const searchInputRef = useRef<HTMLInputElement>(null);

  const appendTranscript = (text: string) => {
    setDraft((prev) => (prev ? `${prev.trim()} ${text}` : text));
  };
  const voice = useVoice(appendTranscript);

  const filteredConversations = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    if (!q) return conversations;
    return conversations.filter((c) =>
      (c.title ?? "Conversación").toLowerCase().includes(q),
    );
  }, [conversations, searchQuery]);

  useEffect(() => {
    if (open) void loadConversations();
  }, [open, loadConversations]);

  useEffect(() => {
    const el = scrollerRef.current;
    if (!el) return;
    el.scrollTop = el.scrollHeight;
  }, [messages, sending, open]);

  useEffect(() => {
    const el = textareaRef.current;
    if (!el) return;
    el.style.height = "auto";
    el.style.height = `${Math.min(el.scrollHeight, 160)}px`;
  }, [draft]);

  useEffect(() => {
    setSearchIndex(0);
  }, [searchQuery, searchOpen]);

  useEffect(() => {
    if (!searchOpen) return;
    const id = window.setTimeout(() => searchInputRef.current?.focus(), 20);
    return () => window.clearTimeout(id);
  }, [searchOpen]);

  const canSend = Boolean(draft.trim()) && !sending && online && !atLimit;

  const handleSend = async () => {
    const text = draft.trim();
    if (!canSend) return;
    setDraft("");
    await send(text);
  };

  const handleNew = () => {
    startNew();
    setDraft("");
    setHistoryOpen(false);
    setSearchOpen(false);
    setSearchQuery("");
  };

  const handleOpenConversation = async (id: string) => {
    await openConversation(id);
    setHistoryOpen(false);
    setSearchOpen(false);
    setSearchQuery("");
  };

  const openSearch = () => {
    setSearchOpen(true);
    setSearchQuery("");
    setSearchIndex(0);
  };

  const closeSearch = () => {
    setSearchOpen(false);
    setSearchQuery("");
  };

  const selectSearchItem = (item: ChatConversationSummary | "new") => {
    if (item === "new") {
      handleNew();
      return;
    }
    void handleOpenConversation(item.id);
  };

  const searchItems: Array<ChatConversationSummary | "new"> = [
    ...filteredConversations,
    "new",
  ];

  const navBtnClass =
    "flex w-full items-center gap-2 rounded-lg px-2.5 py-1.5 text-sm text-sidebar-foreground/85 transition-colors hover:bg-muted hover:text-foreground";

  const historyPanel = (
    <aside className="flex h-full w-[260px] shrink-0 flex-col border-r border-sidebar-border bg-sidebar text-sidebar-foreground">
      <div className="border-b border-sidebar-border px-3 pt-3 pb-2">
        <div className="mb-2 flex items-center gap-2">
          <button
            type="button"
            className="hidden size-8 shrink-0 items-center justify-center rounded-md text-sidebar-foreground/80 transition-colors hover:bg-muted md:inline-flex"
            onClick={() => setSidebarCollapsed(true)}
            title="Colapsar historial"
            aria-label="Colapsar panel de historial"
          >
            <PanelLeft className="size-4" />
          </button>
          <button
            type="button"
            className="inline-flex size-8 shrink-0 items-center justify-center rounded-md text-sidebar-foreground/80 transition-colors hover:bg-muted md:hidden"
            onClick={() => setHistoryOpen(false)}
            aria-label="Cerrar historial"
          >
            <X className="size-4" />
          </button>
          <span className="text-base font-semibold tracking-tight">Arreo</span>
        </div>

        <div className="flex flex-col gap-0.5">
          <button type="button" onClick={handleNew} className={navBtnClass}>
            <Plus className="size-4" />
            Nuevo
          </button>
          <button type="button" onClick={openSearch} className={navBtnClass}>
            <Search className="size-4" />
            Buscar
          </button>
        </div>
      </div>

      <div className="chat-theme-scroll min-h-0 flex-1 overflow-y-auto p-2">
        <p className="flex items-center gap-1.5 px-2 pb-2 text-[11px] font-medium tracking-wide text-sidebar-foreground/60 uppercase">
          <MessageSquare className="size-3" />
          Historial
        </p>

        {conversations.length === 0 ? (
          <p className="px-2 text-xs text-sidebar-foreground/55">
            Todavía no hay conversaciones. Escribí un mensaje para crear la primera.
          </p>
        ) : (
          <ul className="space-y-0.5">
            {conversations.map((c) => {
              const active = c.id === conversationId;
              return (
                <li key={c.id}>
                  <button
                    type="button"
                    onClick={() => void handleOpenConversation(c.id)}
                    className={cn(
                      "w-full rounded-lg px-2.5 py-2 text-left transition-colors",
                      active
                        ? "bg-muted text-foreground"
                        : "hover:bg-muted/70",
                    )}
                  >
                    <span className="line-clamp-2 text-sm leading-snug">
                      {c.title?.trim() || "Conversación"}
                    </span>
                    <span className="mt-0.5 block text-[11px] text-sidebar-foreground/50">
                      {formatChatDate(c.updateDate)}
                      {c.messageCount > 0 ? ` · ${c.messageCount} msgs` : ""}
                    </span>
                  </button>
                </li>
              );
            })}
          </ul>
        )}
      </div>
    </aside>
  );

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogPopup
        className="flex h-[min(720px,88vh)] w-[min(960px,calc(100vw-1.5rem))] max-w-none flex-col gap-0 overflow-hidden p-0"
        showClose
      >
        <DialogTitle className="sr-only">Asistente Arreo</DialogTitle>
        <DialogDescription className="sr-only">
          Chat del asistente de Arreo para consultar el hato.
        </DialogDescription>

        <div className="relative flex min-h-0 flex-1">
          {!sidebarCollapsed && (
            <div className="hidden h-full md:flex">{historyPanel}</div>
          )}

          {historyOpen && (
            <div className="absolute inset-0 z-20 flex md:hidden">
              <button
                type="button"
                className="absolute inset-0 bg-black/40"
                aria-label="Cerrar historial"
                onClick={() => setHistoryOpen(false)}
              />
              <div className="relative z-10 h-full shadow-xl">{historyPanel}</div>
            </div>
          )}

          <div className="flex min-w-0 flex-1 flex-col bg-background">
            <div className="flex items-center gap-1 px-3 pt-3 pr-12">
              <button
                type="button"
                className="inline-flex size-8 items-center justify-center rounded-md text-muted-foreground transition-colors hover:bg-muted hover:text-foreground md:hidden"
                onClick={() => setHistoryOpen(true)}
                aria-label="Abrir historial de chats"
              >
                <PanelLeft className="size-4" />
              </button>
              {sidebarCollapsed && (
                <button
                  type="button"
                  className="hidden size-8 items-center justify-center rounded-md text-muted-foreground transition-colors hover:bg-muted hover:text-foreground md:inline-flex"
                  onClick={() => setSidebarCollapsed(false)}
                  title="Mostrar historial"
                  aria-label="Expandir panel de historial"
                >
                  <PanelLeft className="size-4" />
                </button>
              )}
            </div>

            {!online && (
              <div className="mx-3 mt-2 rounded-md bg-muted px-3 py-2 text-xs text-muted-foreground">
                Sin conexión: el asistente no está disponible.
              </div>
            )}

            {atLimit && (
              <div className="mx-3 mt-2 rounded-md bg-accent/60 px-3 py-2 text-xs text-accent-foreground">
                Cupo agotado.{" "}
                <Link
                  href="/subscription"
                  className="font-medium underline underline-offset-2"
                >
                  Mejorá tu plan
                </Link>{" "}
                para más mensajes.
              </div>
            )}

            <div
              ref={scrollerRef}
              className="chat-theme-scroll min-h-0 flex-1 space-y-3 overflow-y-auto px-4 py-3"
            >
              {loadingHistory && (
                <div className="flex justify-center py-6">
                  <Spinner className="size-5 text-muted-foreground" />
                </div>
              )}
              {!loadingHistory && messages.length === 0 && (
                <div className="mx-auto flex max-w-md flex-col items-center gap-4 px-2 pt-10 pb-4 text-center">
                  <div className="flex size-12 items-center justify-center rounded-2xl border border-border bg-muted/60">
                    <Bot className="size-6 text-foreground/80" />
                  </div>
                  <div className="space-y-2">
                    <h2 className="text-xl font-semibold tracking-tight text-foreground">
                      Hola, {welcomeName}
                    </h2>
                    <p className="text-sm leading-relaxed text-muted-foreground">
                      Soy el asistente de Arreo. Puedo consultar animales por corral,
                      detalle de un animal, vacunas, muertes y actividades pendientes
                      con los datos de tu granja. No registro ventas, compras ni
                      analizo imágenes.
                    </p>
                  </div>
                  <div className="flex flex-wrap justify-center gap-1.5">
                    {[
                      "¿Qué actividades están pendientes?",
                      "¿Cuántas muertes hay registradas?",
                      "Animales del corral principal",
                    ].map((prompt) => (
                      <button
                        key={prompt}
                        type="button"
                        disabled={!online || atLimit || sending}
                        onClick={() => void send(prompt)}
                        className="rounded-full border border-border bg-card px-2.5 py-1 text-xs text-foreground hover:bg-muted disabled:opacity-50"
                      >
                        {prompt}
                      </button>
                    ))}
                  </div>
                </div>
              )}
              {messages.map((m) => (
                <div
                  key={m.id}
                  className={cn(
                    "flex",
                    m.role === "USER" ? "justify-end" : "justify-start",
                  )}
                >
                  <div
                    className={cn(
                      "max-w-[85%] rounded-2xl px-3 py-2 text-sm",
                      m.role === "USER"
                        ? "rounded-br-md bg-primary text-primary-foreground whitespace-pre-wrap"
                        : "rounded-bl-md border border-border bg-card text-card-foreground",
                    )}
                  >
                    {m.role === "ASSISTANT" ? (
                      <ChatMarkdown text={m.content} />
                    ) : (
                      m.content
                    )}
                  </div>
                </div>
              ))}
              {sending && (
                <div className="flex justify-start">
                  <div className="flex items-center gap-2 rounded-2xl rounded-bl-md border border-border bg-card px-3 py-2 text-sm text-muted-foreground">
                    <Spinner className="size-4" />
                    Procesando consulta…
                  </div>
                </div>
              )}
            </div>

            {voice.listening && (
              <p className="border-t border-border bg-primary/10 px-4 py-2 text-xs text-primary">
                Escuchando… hablá ahora. El texto se agrega al input al terminar.
              </p>
            )}

            {(error || voice.error) && (
              <p className="border-t border-border px-4 py-2 text-xs text-destructive">
                {error ?? voice.error}
              </p>
            )}

            <div className="border-t border-border p-3">
              <div className="rounded-2xl border border-border bg-muted/50 focus-within:border-ring focus-within:ring-3 focus-within:ring-ring/40">
                <textarea
                  ref={textareaRef}
                  value={draft}
                  onChange={(e) => setDraft(e.target.value)}
                  placeholder={
                    atLimit
                      ? "Cupo de mensajes agotado"
                      : !online
                        ? "Sin conexión"
                        : "Escribí tu consulta…"
                  }
                  disabled={!online || atLimit || sending}
                  rows={1}
                  className="chat-theme-scroll max-h-40 min-h-[44px] w-full resize-none border-0 bg-transparent px-3.5 pt-3 pb-2 text-sm text-foreground outline-none placeholder:text-muted-foreground disabled:opacity-50"
                  onKeyDown={(e) => {
                    if (e.key === "Enter" && !e.shiftKey) {
                      e.preventDefault();
                      void handleSend();
                    }
                  }}
                />
                <div className="flex items-center justify-end gap-0.5 px-2 pb-2">
                  {usage?.limit != null && (
                    <MessageQuotaRing used={usage.used} limit={usage.limit} />
                  )}
                  <button
                    type="button"
                    disabled={!online || atLimit || sending}
                    onClick={voice.toggle}
                    title={
                      !voice.supported
                        ? "El dictado solo funciona en Chrome o Edge"
                        : voice.listening
                          ? "Escuchando… tocá para detener"
                          : "Dictar por voz"
                    }
                    aria-label={voice.listening ? "Detener dictado" : "Dictar por voz"}
                    aria-pressed={voice.listening}
                    className={cn(
                      "inline-flex size-8 items-center justify-center rounded-lg text-muted-foreground transition-colors hover:bg-muted hover:text-foreground disabled:opacity-40",
                      voice.listening &&
                        "bg-primary text-primary-foreground hover:bg-primary/90 hover:text-primary-foreground",
                    )}
                  >
                    {voice.listening ? (
                      <MicOff className="size-4" />
                    ) : (
                      <Mic className="size-4" />
                    )}
                  </button>
                  <button
                    type="button"
                    disabled={!canSend}
                    onClick={() => void handleSend()}
                    aria-label="Enviar"
                    className="inline-flex size-8 items-center justify-center rounded-lg bg-primary text-primary-foreground transition-colors hover:bg-primary/90 disabled:opacity-40"
                  >
                    {sending ? (
                      <Spinner className="size-4" />
                    ) : (
                      <ArrowUp className="size-4" />
                    )}
                  </button>
                </div>
              </div>
            </div>
          </div>

          {searchOpen && (
            <div
              className="absolute inset-0 z-30 flex items-start justify-center bg-black/45 p-4 pt-[12%]"
              onClick={closeSearch}
            >
              <div
                role="dialog"
                aria-label="Buscar conversaciones"
                className="flex w-full max-w-xl flex-col overflow-hidden rounded-xl border border-border bg-popover text-popover-foreground shadow-2xl"
                onClick={(e) => e.stopPropagation()}
              >
                <div className="flex items-center gap-2 border-b border-border px-3 py-2.5">
                  <Search className="size-4 shrink-0 text-muted-foreground" />
                  <input
                    ref={searchInputRef}
                    value={searchQuery}
                    onChange={(e) => setSearchQuery(e.target.value)}
                    placeholder="Buscar"
                    className="min-w-0 flex-1 bg-transparent text-sm outline-none placeholder:text-muted-foreground"
                    onKeyDown={(e) => {
                      if (e.key === "Escape") {
                        e.preventDefault();
                        closeSearch();
                        return;
                      }
                      if (e.key === "ArrowDown") {
                        e.preventDefault();
                        setSearchIndex((i) =>
                          Math.min(i + 1, Math.max(searchItems.length - 1, 0)),
                        );
                        return;
                      }
                      if (e.key === "ArrowUp") {
                        e.preventDefault();
                        setSearchIndex((i) => Math.max(i - 1, 0));
                        return;
                      }
                      if (e.key === "Enter") {
                        e.preventDefault();
                        const item = searchItems[searchIndex];
                        if (item) selectSearchItem(item);
                      }
                    }}
                  />
                  <button
                    type="button"
                    onClick={closeSearch}
                    className="inline-flex size-7 items-center justify-center rounded-md text-muted-foreground hover:bg-muted"
                    aria-label="Cerrar búsqueda"
                  >
                    <X className="size-4" />
                  </button>
                </div>

                <div className="chat-theme-scroll max-h-[min(420px,50vh)] overflow-y-auto p-2">
                  <p className="px-2 py-1.5 text-[11px] font-medium tracking-wide text-muted-foreground uppercase">
                    Recientes
                  </p>
                  {filteredConversations.length === 0 ? (
                    <p className="px-2 py-3 text-sm text-muted-foreground">
                      No hay conversaciones que coincidan.
                    </p>
                  ) : (
                    <ul className="space-y-0.5">
                      {filteredConversations.map((c, idx) => {
                        const active = idx === searchIndex;
                        return (
                          <li key={c.id}>
                            <button
                              type="button"
                              onMouseEnter={() => setSearchIndex(idx)}
                              onClick={() => selectSearchItem(c)}
                              className={cn(
                                "flex w-full items-center gap-2 rounded-lg px-2.5 py-2 text-left text-sm transition-colors",
                                active ? "bg-muted" : "hover:bg-muted/60",
                              )}
                            >
                              <MessageSquare className="size-4 shrink-0 text-muted-foreground" />
                              <span className="min-w-0 flex-1 truncate">
                                {c.title?.trim() || "Conversación"}
                              </span>
                              {active && (
                                <CornerDownLeft className="size-3.5 shrink-0 text-muted-foreground" />
                              )}
                            </button>
                          </li>
                        );
                      })}
                    </ul>
                  )}

                  <p className="mt-3 px-2 py-1.5 text-[11px] font-medium tracking-wide text-muted-foreground uppercase">
                    Acciones
                  </p>
                  <button
                    type="button"
                    onMouseEnter={() =>
                      setSearchIndex(filteredConversations.length)
                    }
                    onClick={() => selectSearchItem("new")}
                    className={cn(
                      "flex w-full items-center gap-2 rounded-lg px-2.5 py-2 text-left text-sm transition-colors",
                      searchIndex === filteredConversations.length
                        ? "bg-muted"
                        : "hover:bg-muted/60",
                    )}
                  >
                    <UserRoundPlus className="size-4 shrink-0 text-muted-foreground" />
                    Nuevo chat
                  </button>
                </div>

                <div className="flex flex-wrap gap-x-4 gap-y-1 border-t border-border px-3 py-2 text-[11px] text-muted-foreground">
                  <span>
                    Cerrar <kbd className="rounded border border-border px-1">Esc</kbd>
                  </span>
                  <span>
                    Navegar{" "}
                    <kbd className="rounded border border-border px-1">↑</kbd>{" "}
                    <kbd className="rounded border border-border px-1">↓</kbd>
                  </span>
                  <span>
                    Abrir <kbd className="rounded border border-border px-1">Enter</kbd>
                  </span>
                </div>
              </div>
            </div>
          )}
        </div>
      </DialogPopup>
    </Dialog>
  );
}
