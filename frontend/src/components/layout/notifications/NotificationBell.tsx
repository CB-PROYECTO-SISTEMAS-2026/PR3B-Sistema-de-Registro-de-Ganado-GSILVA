"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { Bell, CheckCheck } from "lucide-react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { useAuth } from "@/features/auth/hooks/useAuth";
import {
  listNotifications,
  markAllNotificationsRead,
  markNotificationRead,
  type NotificationItem,
} from "@/features/notifications/api";

const POLL_INTERVAL_MS = 30_000;

function formatNotificationTime(value: string) {
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) {
    return "Reciente";
  }

  const diffMs = Date.now() - date.getTime();
  const diffMinutes = Math.max(0, Math.floor(diffMs / 60000));

  if (diffMinutes < 1) return "Ahora";
  if (diffMinutes < 60) return `Hace ${diffMinutes} min`;

  const diffHours = Math.floor(diffMinutes / 60);
  if (diffHours < 24) return `Hace ${diffHours} h`;

  const diffDays = Math.floor(diffHours / 24);
  return `Hace ${diffDays} día${diffDays === 1 ? "" : "s"}`;
}

export function NotificationBell() {
  const router = useRouter();
  const pathname = usePathname();
  const { user, token } = useAuth();
  const [notifications, setNotifications] = useState<NotificationItem[]>([]);
  const [unreadCount, setUnreadCount] = useState(0);
  const [open, setOpen] = useState(false);
  const [loading, setLoading] = useState(false);
  const pollRef = useRef<number | null>(null);

  const loadNotifications = async () => {
    if (!token || !user) return;
    try {
      const response = await listNotifications(token);
      setNotifications(response.items);
      setUnreadCount(response.unreadCount);
    } catch {
      setNotifications([]);
      setUnreadCount(0);
    }
  };

  useEffect(() => {
    if (!token || !user) {
      setNotifications([]);
      setUnreadCount(0);
      return;
    }

    void loadNotifications();

    const startPolling = () => {
      if (pollRef.current) {
        window.clearInterval(pollRef.current);
      }

      pollRef.current = window.setInterval(() => {
        if (document.visibilityState === "visible") {
          void loadNotifications();
        }
      }, POLL_INTERVAL_MS);
    };

    startPolling();

    const handleVisibility = () => {
      if (document.visibilityState === "visible") {
        void loadNotifications();
      }
    };

    document.addEventListener("visibilitychange", handleVisibility);

    return () => {
      document.removeEventListener("visibilitychange", handleVisibility);
      if (pollRef.current) {
        window.clearInterval(pollRef.current);
      }
    };
  }, [token, user?.id]);

  const totalUnreadLabel = useMemo(() => {
    if (unreadCount <= 9) return String(unreadCount);
    return "9+";
  }, [unreadCount]);

  const markRead = async (id: string) => {
    if (!token) return;
    try {
      await markNotificationRead(token, id);
      setNotifications((current) =>
        current.map((item) =>
          item.id === id ? { ...item, isRead: true } : item,
        ),
      );
      setUnreadCount((current) => Math.max(current - 1, 0));
    } catch {
      // Silencioso: la novedad ya quedó guardada; el estado puede reintentar al siguiente polling.
    }
  };

  const handleItemClick = async (notification: NotificationItem) => {
    if (!notification.isRead) {
      await markRead(notification.id);
    }

    if (notification.noveltyId) {
      setOpen(false);
      router.push(`/novedades?id=${notification.noveltyId}`);
      return;
    }

    setOpen(false);
    router.push("/novedades");
  };

  const handleMarkAllRead = async () => {
    if (!token) return;
    setLoading(true);
    try {
      await markAllNotificationsRead(token);
      setNotifications((current) =>
        current.map((item) => ({ ...item, isRead: true })),
      );
      setUnreadCount(0);
    } catch {
      // Silencioso
    } finally {
      setLoading(false);
    }
  };

  return (
    <DropdownMenu open={open} onOpenChange={setOpen}>
      <DropdownMenuTrigger render={
        <Button
          type="button"
          variant="ghost"
          size="icon-sm"
          className="relative h-8 w-8 rounded-full border border-border bg-background text-foreground hover:bg-muted"
          aria-label="Notificaciones"
        >
          <Bell className="h-4 w-4" />
          {unreadCount > 0 && (
            <Badge
              variant="default"
              className="absolute -right-1 -top-1 min-w-4 rounded-full px-1 py-0.5 text-[10px] leading-none"
            >
              {totalUnreadLabel}
            </Badge>
          )}
        </Button>
      } />

      <DropdownMenuContent align="end" className="w-[360px] p-0">
        <div className="flex items-center justify-between border-b border-border px-3 py-2">
          <DropdownMenuLabel className="px-0 py-0 text-sm font-medium text-foreground">
            Notificaciones
          </DropdownMenuLabel>
          {unreadCount > 0 && (
            <Button
              type="button"
              variant="ghost"
              size="xs"
              onClick={() => void handleMarkAllRead()}
              disabled={loading}
              className="h-6 px-2 text-xs"
            >
              <CheckCheck className="mr-1 h-3.5 w-3.5" />
              Marcar todo
            </Button>
          )}
        </div>

        <div className="max-h-[420px] overflow-y-auto">
          {notifications.length === 0 ? (
            <div className="px-3 py-6 text-center text-sm text-muted-foreground">
              No tienes notificaciones.
            </div>
          ) : (
            notifications.slice(0, 30).map((notification) => (
              <DropdownMenuItem
                key={notification.id}
                onClick={() => void handleItemClick(notification)}
                className={[
                  "flex cursor-pointer flex-col items-start gap-1 rounded-none border-b border-border/60 px-3 py-2.5 last:border-b-0",
                  notification.isRead ? "opacity-70" : "bg-accent/20",
                ].join(" ")}
              >
                <div className="flex w-full items-start justify-between gap-3">
                  <div className="min-w-0 flex-1">
                    <p className="line-clamp-2 text-sm font-medium text-foreground">
                      {notification.title || "Novedad"}
                    </p>
                    <p className="line-clamp-2 text-xs text-muted-foreground">
                      {notification.message}
                    </p>
                  </div>
                  {!notification.isRead && (
                    <span className="mt-1 h-2.5 w-2.5 rounded-full bg-primary" />
                  )}
                </div>
                <div className="flex w-full items-center justify-between text-[11px] text-muted-foreground">
                  <span>
                    {notification.Actor
                      ? `${notification.Actor.firstName} ${notification.Actor.lastName}`
                      : "Sistema"}
                  </span>
                  <span>{formatNotificationTime(notification.createdAt)}</span>
                </div>
              </DropdownMenuItem>
            ))
          )}
        </div>
      </DropdownMenuContent>
    </DropdownMenu>
  );
}
