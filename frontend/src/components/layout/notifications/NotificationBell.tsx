"use client";

import { useEffect, useEffectEvent, useState } from "react";
import { BellDot, CheckCheck } from "lucide-react";
import { useRouter } from "next/navigation";
import { useLocale } from "next-intl";
import { useT } from "@/i18n/LanguageProvider";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuGroup,
  DropdownMenuItem,
  DropdownMenuLabel,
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

function formatNotificationTime(
  value: string,
  locale: string,
  translate: (text: string) => string,
) {
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) {
    return translate("Reciente");
  }

  const diffMinutes = Math.floor((date.getTime() - Date.now()) / 60000);
  const unit =
    Math.abs(diffMinutes) < 60
      ? "minute"
      : Math.abs(diffMinutes) < 1440
        ? "hour"
        : "day";
  const amount =
    unit === "minute"
      ? diffMinutes
      : unit === "hour"
        ? Math.round(diffMinutes / 60)
        : Math.round(diffMinutes / 1440);

  return new Intl.RelativeTimeFormat(locale, { numeric: "auto" }).format(
    amount,
    unit,
  );
}

export function NotificationBell() {
  const router = useRouter();
  const locale = useLocale();
  const translate = useT();
  const { user, token } = useAuth();
  const userId = user?.id;
  const [notifications, setNotifications] = useState<NotificationItem[]>([]);
  const [unreadCount, setUnreadCount] = useState(0);
  const [open, setOpen] = useState(false);
  const [loading, setLoading] = useState(false);
  const [loadingNotifications, setLoadingNotifications] = useState(true);
  const [loadError, setLoadError] = useState(false);
  const [refreshKey, setRefreshKey] = useState(0);

  const loadNotifications = useEffectEvent(async () => {
    if (!token || !user) return;
    setLoadingNotifications(true);
    try {
      const response = await listNotifications(token);
      setNotifications(response.items);
      setUnreadCount(response.unreadCount);
      setLoadError(false);
    } catch {
      setLoadError(true);
    } finally {
      setLoadingNotifications(false);
    }
  });

  useEffect(() => {
    if (!token || !userId) {
      setNotifications([]);
      setUnreadCount(0);
      setLoadingNotifications(false);
      return;
    }

    void loadNotifications();

    let pollId: number | undefined;
    const stopPolling = () => {
      if (pollId !== undefined) window.clearInterval(pollId);
      pollId = undefined;
    };
    const startPolling = () => {
      stopPolling();
      if (document.visibilityState !== "visible") return;
      pollId = window.setInterval(() => void loadNotifications(), POLL_INTERVAL_MS);
    };

    const handleVisibility = () => {
      if (document.visibilityState === "visible") {
        void loadNotifications();
        startPolling();
      } else {
        stopPolling();
      }
    };

    startPolling();
    document.addEventListener("visibilitychange", handleVisibility);

    return () => {
      document.removeEventListener("visibilitychange", handleVisibility);
      stopPolling();
    };
  }, [token, userId, refreshKey]);

  const totalUnreadLabel = unreadCount > 9 ? "9+" : String(unreadCount);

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

    if (notification.type === "ACTIVIDAD") {
      setOpen(false);
      router.push("/activities");
      return;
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
          aria-label={`${translate("Notificaciones")}: ${unreadCount} ${translate("sin leer")}`}
          title={translate("Notificaciones")}
        >
          <BellDot className="h-4 w-4" />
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

      <DropdownMenuContent
        align="end"
        className="w-[min(360px,calc(100vw-1rem))] max-w-[calc(100vw-1rem)] p-0"
      >
        <div className="flex items-center justify-between border-b border-border px-3 py-2">
          <DropdownMenuGroup>
            <DropdownMenuLabel className="px-0 py-0 text-sm font-medium text-foreground">
              {translate("Notificaciones")}
            </DropdownMenuLabel>
          </DropdownMenuGroup>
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
              {translate("Marcar todas como leídas")}
            </Button>
          )}
        </div>

        <div className="max-h-[420px] overflow-y-auto">
          {loadingNotifications && notifications.length === 0 ? (
            <div role="status" className="px-3 py-6 text-center text-sm text-muted-foreground">
              {translate("Cargando notificaciones...")}
            </div>
          ) : loadError && notifications.length === 0 ? (
            <div className="px-3 py-6 text-center text-sm text-muted-foreground">
              <p>{translate("No se pudieron cargar las notificaciones.")}</p>
              <Button
                type="button"
                variant="ghost"
                size="xs"
                onClick={() => setRefreshKey((value) => value + 1)}
                className="mt-2"
              >
                {translate("Reintentar")}
              </Button>
            </div>
          ) : notifications.length === 0 ? (
            <div className="px-3 py-6 text-center text-sm text-muted-foreground">
              {translate("No tienes notificaciones.")}
            </div>
          ) : (
            <DropdownMenuGroup>
              {notifications.slice(0, 30).map((notification) => (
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
                        {notification.title || translate("Novedad")}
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
                        : translate("Sistema")}
                    </span>
                    <span>
                      {formatNotificationTime(notification.createdAt, locale, translate)}
                    </span>
                  </div>
                </DropdownMenuItem>
              ))}
            </DropdownMenuGroup>
          )}
        </div>
      </DropdownMenuContent>
    </DropdownMenu>
  );
}
