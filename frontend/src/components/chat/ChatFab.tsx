"use client";
import { useT } from "@/i18n/LanguageProvider";

import { usePathname, useRouter } from "next/navigation";
import { Bot } from "lucide-react";
import { useCallback, useEffect, useRef, useState } from "react";
import { usePlanAccess } from "@/features/billing/hooks/usePlanAccess";
import { cn } from "cn";

const POSITION_KEY = "arreo.chat-fab.position";
const FAB_SIZE = 48;
const MARGIN = 16;
const DRAG_THRESHOLD = 6;

type FabPosition = { x: number; y: number };

function clampY(y: number): number {
  const maxY = Math.max(MARGIN, window.innerHeight - FAB_SIZE - MARGIN);
  return Math.min(maxY, Math.max(MARGIN, y));
}

function clampPosition(x: number, y: number): FabPosition {
  const maxX = Math.max(MARGIN, window.innerWidth - FAB_SIZE - MARGIN);
  return {
    x: Math.min(maxX, Math.max(MARGIN, x)),
    y: clampY(y),
  };
}

/** Pega el FAB al borde izquierdo o derecho según el centro horizontal. */
function snapToEdge(x: number, y: number): FabPosition {
  const midX = x + FAB_SIZE / 2;
  const snappedX =
    midX < window.innerWidth / 2
      ? MARGIN
      : window.innerWidth - FAB_SIZE - MARGIN;
  return { x: snappedX, y: clampY(y) };
}

function defaultPosition(): FabPosition {
  if (typeof window === "undefined") return { x: MARGIN, y: MARGIN };
  return snapToEdge(
    window.innerWidth - FAB_SIZE - MARGIN,
    window.innerHeight - FAB_SIZE - MARGIN,
  );
}

function readStoredPosition(): FabPosition | null {
  try {
    const raw = localStorage.getItem(POSITION_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as FabPosition;
    if (typeof parsed.x !== "number" || typeof parsed.y !== "number") return null;
    return snapToEdge(parsed.x, parsed.y);
  } catch {
    return null;
  }
}

export function ChatFab() {
  const translate = useT();
  const router = useRouter();
  const pathname = usePathname();
  const { aiMessages } = usePlanAccess();
  const [position, setPosition] = useState<FabPosition>(defaultPosition);
  const [dragging, setDragging] = useState(false);
  const dragRef = useRef<{
    pointerId: number;
    startX: number;
    startY: number;
    originX: number;
    originY: number;
    moved: boolean;
  } | null>(null);

  const usageLabel =
    aiMessages != null && aiMessages.limit != null
      ? `${aiMessages.used}/${aiMessages.limit}`
      : translate("Asistente IA");

  const persistPosition = useCallback((next: FabPosition) => {
    try {
      localStorage.setItem(POSITION_KEY, JSON.stringify(next));
    } catch {
      // ignore storage errors
    }
  }, []);

  useEffect(() => {
    setPosition(readStoredPosition() ?? defaultPosition());
  }, []);

  useEffect(() => {
    const onResize = () =>
      setPosition((current) => {
        const next = snapToEdge(current.x, current.y);
        persistPosition(next);
        return next;
      });
    window.addEventListener("resize", onResize);
    return () => window.removeEventListener("resize", onResize);
  }, [persistPosition]);

  const onPointerDown = (event: React.PointerEvent<HTMLButtonElement>) => {
    if (event.button !== 0) return;
    event.currentTarget.setPointerCapture(event.pointerId);
    dragRef.current = {
      pointerId: event.pointerId,
      startX: event.clientX,
      startY: event.clientY,
      originX: position.x,
      originY: position.y,
      moved: false,
    };
    setDragging(true);
  };

  const onPointerMove = (event: React.PointerEvent<HTMLButtonElement>) => {
    const drag = dragRef.current;
    if (!drag || drag.pointerId !== event.pointerId) return;
    const dx = event.clientX - drag.startX;
    const dy = event.clientY - drag.startY;
    if (!drag.moved && Math.hypot(dx, dy) < DRAG_THRESHOLD) return;
    drag.moved = true;
    setPosition(clampPosition(drag.originX + dx, drag.originY + dy));
  };

  const endDrag = (event: React.PointerEvent<HTMLButtonElement>) => {
    const drag = dragRef.current;
    if (!drag || drag.pointerId !== event.pointerId) return;
    if (event.currentTarget.hasPointerCapture(event.pointerId)) {
      event.currentTarget.releasePointerCapture(event.pointerId);
    }
    dragRef.current = null;
    setDragging(false);
    if (drag.moved) {
      setPosition((current) => {
        const next = snapToEdge(current.x, current.y);
        persistPosition(next);
        return next;
      });
      return;
    }
    router.push("/chat");
  };

  if (pathname === "/chat") return null;

  return (
    <button
      type="button"
      onPointerDown={onPointerDown}
      onPointerMove={onPointerMove}
      onPointerUp={endDrag}
      onPointerCancel={endDrag}
      style={{ left: position.x, top: position.y }}
      title={usageLabel}
      aria-label={translate("Abrir asistente IA")}
      className={cn(
        "fixed z-40 flex size-12 touch-none items-center justify-center rounded-full bg-primary text-primary-foreground shadow-lg",
        "hover:bg-primary/90 focus-visible:outline-none focus-visible:ring-3 focus-visible:ring-ring/50",
        dragging
          ? "cursor-grabbing transition-none"
          : "cursor-grab transition-[left,top] duration-200 ease-out",
      )}
    >
      <Bot className="size-5" />
    </button>
  );
}
