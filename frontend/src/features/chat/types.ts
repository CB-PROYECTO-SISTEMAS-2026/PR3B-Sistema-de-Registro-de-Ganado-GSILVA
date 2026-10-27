export type ChatRole = "USER" | "ASSISTANT" | "TOOL";

export interface ChatMessage {
  id: string;
  role: ChatRole;
  content: string;
  registerDate: string;
}

export interface ChatConversationSummary {
  id: string;
  title: string | null;
  registerDate: string;
  updateDate: string;
  messageCount: number;
}

export interface ChatConversationDetail {
  id: string;
  title: string | null;
  registerDate: string;
  updateDate: string;
  messages: ChatMessage[];
}

export interface SendChatResponse {
  conversationId: string;
  message: ChatMessage;
  usage: { used: number; limit: number };
}

export type ChatStreamEvent =
  | { type: "meta"; conversationId: string }
  | { type: "status"; message: string }
  | { type: "delta"; text: string }
  | {
      type: "done";
      conversationId: string;
      message: ChatMessage;
      usage: { used: number; limit: number };
    }
  | { type: "error"; message: string; status?: number };
