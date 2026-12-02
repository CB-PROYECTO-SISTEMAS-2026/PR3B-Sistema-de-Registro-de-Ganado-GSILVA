"use client";
import { T, useT } from "@/i18n/LanguageProvider";

import { useEffect, useState, type CSSProperties } from "react";
import {
  AlertTriangle,
  Bot,
  Check,
  CheckCircle2,
  CircleHelp,
  CreditCard,
  ExternalLink,
  Fence,
  Loader2,
  ShieldCheck,
  Users,
  Warehouse,
  X,
  XCircle,
} from "lucide-react";
import { useAuth } from "@/features/auth/hooks/useAuth";
import {
  cancelSubscription,
  changePlan,
  createCheckout,
  openBillingPortal,
} from "@/features/billing/api";
import { useBilling } from "@/features/billing/hooks/useBilling";
import type {
  BillingPeriod,
  BillingSummary,
  Plan,
  PlanFeature,
  UsageItem,
} from "@/features/billing/types";
import {
  Dialog,
  DialogDescription,
  DialogPopup,
  DialogTitle,
} from "@/components/ui/dialog";
import { ApiError } from "@/lib/api/client";

type PeriodView = "month" | "year";

const featureLabels: { feature: PlanFeature; label: string }[] = [
  { feature: "OFFLINE", label: "Modo offline" },
  { feature: "REPRODUCTION", label: "Reproducción" },
  { feature: "TASKS", label: "Asignación de tareas" },
  { feature: "FINANCE", label: "Finanzas: ventas y compras" },
];

const numberFormat = new Intl.NumberFormat("es-BO");

const enter =
  "animate-in fade-in slide-in-from-bottom-4 duration-500 ease-out motion-reduce:animate-none";

function delay(ms: number): CSSProperties {
  return { animationDelay: `${ms}ms`, animationFillMode: "both" };
}

function formatLimit(limit: number | null) {
  return limit === null ? "Ilimitado" : numberFormat.format(limit);
}

function limitLabel(limit: number | null, singular: string, plural: string) {
  if (limit === null)
    return `${plural.charAt(0).toUpperCase()}${plural.slice(1)} ilimitados`;
  return limit === 1
    ? `1 ${singular}`
    : `Hasta ${numberFormat.format(limit)} ${plural}`;
}

function planFeatures(plan: Plan) {
  return [
    {
      label: limitLabel(plan.maxAnimals, "animal", "animales"),
      included: true,
    },
    { label: limitLabel(plan.maxUsers, "usuario", "usuarios"), included: true },
    {
      label: limitLabel(plan.maxCorrals, "corral", "corrales"),
      included: true,
    },
    {
      label: `Asistente IA: ${numberFormat.format(plan.maxAiMessages)} mensajes/mes`,
      included: true,
    },
    { label: "Registro de animales y actividades", included: true },
    ...featureLabels.map(({ feature, label }) => ({
      label,
      included: plan.features.includes(feature),
    })),
  ];
}

function useMounted() {
  const [mounted, setMounted] = useState(false);
  useEffect(() => {
    const frame = requestAnimationFrame(() => setMounted(true));
    return () => cancelAnimationFrame(frame);
  }, []);
  return mounted;
}

function useCountUp(target: number, duration = 900) {
  const [value, setValue] = useState(0);
  useEffect(() => {
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) {
      setValue(target);
      return;
    }
    let frame = 0;
    const start = performance.now();
    const tick = (now: number) => {
      const progress = Math.min(1, (now - start) / duration);
      setValue(Math.round(target * (1 - Math.pow(1 - progress, 3))));
      if (progress < 1) frame = requestAnimationFrame(tick);
    };
    frame = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(frame);
  }, [target, duration]);
  return value;
}

type CheckoutResult = "success" | "cancel" | "portal" | null;

function useCheckoutResult(refresh: () => void, hasSubscription: boolean) {
  const [result, setResult] = useState<CheckoutResult>(null);

  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    const value =
      params.get("portal") === "return" ? "portal" : params.get("checkout");
    if (value !== "success" && value !== "cancel" && value !== "portal") return;
    setResult(value);
    window.history.replaceState(null, "", window.location.pathname);
  }, []);

  useEffect(() => {
    const maxAttempts =
      result === "portal"
        ? 3
        : result === "success" && !hasSubscription
          ? 6
          : 0;
    if (maxAttempts === 0) return;
    let attempts = 0;
    const interval = window.setInterval(() => {
      attempts += 1;
      refresh();
      if (attempts >= maxAttempts) window.clearInterval(interval);
    }, 2000);
    return () => window.clearInterval(interval);
  }, [result, hasSubscription, refresh]);

  return { result, dismiss: () => setResult(null) };
}

export default function SubscriptionPage() {
  const translate = useT();
  const { user, token } = useAuth();
  const { plans, summary, isLoading, error, refresh } = useBilling();
  const [period, setPeriod] = useState<PeriodView>("month");
  const [pendingAction, setPendingAction] = useState<string | null>(null);
  const [checkoutError, setCheckoutError] = useState<string | null>(null);
  const [statusNotice, setStatusNotice] = useState<string | null>(null);
  const [isCancelDialogOpen, setIsCancelDialogOpen] = useState(false);
  const [isCanceling, setIsCanceling] = useState(false);
  const [awaitingStripeReturn, setAwaitingStripeReturn] = useState(false);
  const checkout = useCheckoutResult(refresh, Boolean(summary?.subscription));

  useEffect(() => {
    if (!awaitingStripeReturn) return;
    const syncOnReturn = () => {
      if (document.visibilityState === "hidden") return;
      refresh();
    };
    window.addEventListener("focus", syncOnReturn);
    document.addEventListener("visibilitychange", syncOnReturn);
    return () => {
      window.removeEventListener("focus", syncOnReturn);
      document.removeEventListener("visibilitychange", syncOnReturn);
    };
  }, [awaitingStripeReturn, refresh]);

  const openStripeInNewTab = async (
    action: string,
    request: (token: string) => Promise<{ url: string }>,
  ) => {
    if (!token) return;
    setPendingAction(action);
    setCheckoutError(null);
    setStatusNotice(null);

    // Abrimos la pestaña de forma síncrona dentro del clic para que el navegador no la bloquee.
    const stripeTab = window.open("about:blank", "_blank");
    try {
      const { url } = await request(token);

      // Si el backend aplicó el cambio directamente y devolvió la URL local de retorno,
      // cerramos la pestaña temporal y actualizamos la vista aquí mismo.
      if (url.startsWith(window.location.origin)) {
        if (stripeTab && !stripeTab.closed) stripeTab.close();
        setStatusNotice("Tu plan fue actualizado correctamente.");
        refresh();
        return;
      }

      if (stripeTab && !stripeTab.closed) {
        stripeTab.location.href = url;
        stripeTab.focus();
      } else {
        window.open(url, "_blank", "noopener,noreferrer");
      }
      setAwaitingStripeReturn(true);
      setStatusNotice(
        "Abrimos Stripe en una nueva pestaña. Tu sesión sigue activa aquí y tu plan se actualizará al volver.",
      );
    } catch (err) {
      if (stripeTab && !stripeTab.closed) stripeTab.close();
      setCheckoutError(
        err instanceof ApiError ? err.message : "No se pudo abrir Stripe",
      );
    } finally {
      setPendingAction(null);
    }
  };

  const handleConfirmCancel = async () => {
    if (!token) return;
    setIsCanceling(true);
    setCheckoutError(null);
    setStatusNotice(null);
    try {
      await cancelSubscription(token);
      setIsCancelDialogOpen(false);
      setStatusNotice(
        "Tu suscripción fue cancelada. Mantendrás acceso hasta el final del período actual y luego pasarás al plan Esencial.",
      );
      refresh();
    } catch (err) {
      setCheckoutError(
        err instanceof ApiError
          ? err.message
          : "No se pudo cancelar la suscripción",
      );
      setIsCancelDialogOpen(false);
    } finally {
      setIsCanceling(false);
    }
  };

  const selectPlan = (plan: Plan) => {
    const payload = {
      planKey: plan.key,
      billingPeriod: toBillingPeriod(period),
    };
    if (!summary?.subscription)
      return openStripeInNewTab(plan.key, (value) =>
        createCheckout(value, payload),
      );
    if (plan.isFree) {
      if (!summary.subscription.cancelAtPeriodEnd) {
        setIsCancelDialogOpen(true);
      }
      return;
    }
    return openStripeInNewTab(plan.key, (value) => changePlan(value, payload));
  };

  if (user?.role !== "OWNER")
    return (
      <div className="mx-auto max-w-3xl px-4 py-6 sm:px-6 sm:py-8">
        <h1 className="text-lg font-semibold sm:text-xl md:text-2xl">
          <T text="Suscripción" />
        </h1>
        <p className="mt-2 text-xs text-muted-foreground sm:text-sm">
          <T text="Esta vista está disponible para administración." />
        </p>
      </div>
    );

  return (
    <div className="mx-auto max-w-7xl space-y-5 px-4 py-6 sm:space-y-7 sm:px-6 sm:py-8">
      <header className={enter}>
        <p className="text-xs font-medium text-primary sm:text-sm">
          <T text="Cuenta de la granja" />
        </p>
        <h1 className="mt-1 text-lg font-semibold tracking-tight sm:text-xl md:text-2xl">
          <T text="Suscripción" />
        </h1>
        <p className="mt-1 text-xs text-muted-foreground sm:mt-2 sm:text-sm">
          <T text="Consulta tu plan y las opciones disponibles." />
        </p>
      </header>
      {checkout.result && (
        <CheckoutBanner
          result={checkout.result}
          activated={Boolean(summary?.subscription)}
          planName={summary?.plan.name}
          onClose={checkout.dismiss}
        />
      )}
      {statusNotice && (
        <div className="flex items-center justify-between gap-3 rounded-lg border border-primary/40 bg-primary/5 p-4 text-sm animate-in fade-in slide-in-from-top-2 duration-300 motion-reduce:animate-none">
          <span className="flex items-center gap-2">
            <CheckCircle2 className="h-5 w-5 shrink-0 text-primary" />
            <span>{translate(statusNotice)}</span>
          </span>
          <button
            type="button"
            onClick={() => setStatusNotice(null)}
            aria-label={translate("Cerrar")}
            className="text-muted-foreground transition-colors hover:text-foreground"
          >
            <X className="h-4 w-4" />
          </button>
        </div>
      )}
      {checkoutError && (
        <div className="flex items-start justify-between gap-3 rounded-lg border border-destructive/40 bg-destructive/5 p-4 text-sm text-destructive animate-in fade-in slide-in-from-top-2 duration-300 motion-reduce:animate-none">
          <span>{translate(checkoutError)}</span>
          <button
            type="button"
            onClick={() => setCheckoutError(null)}
            aria-label={translate("Cerrar")}
          >
            <X className="h-4 w-4" />
          </button>
        </div>
      )}
      {isLoading && !summary ? (
        <LoadingSkeleton />
      ) : error ? (
        <div
          className={`rounded-lg border border-destructive/40 bg-card p-6 ${enter}`}
        >
          <p className="text-sm text-destructive">{translate(error)}</p>
          <button
            type="button"
            onClick={refresh}
            className="mt-3 h-9 rounded-md border px-3 text-sm font-medium transition-colors hover:bg-muted active:scale-95"
          >
            <T text="Reintentar" />
          </button>
        </div>
      ) : (
        summary && (
          <>
            <CurrentPlan
              summary={summary}
              isManaging={pendingAction === "portal"}
              isCanceling={isCanceling}
              isDisabled={pendingAction !== null || isCanceling}
              onManage={() => openStripeInNewTab("portal", openBillingPortal)}
              onCancel={() => setIsCancelDialogOpen(true)}
            />
            <section className="space-y-4">
              <div
                className={`flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between ${enter}`}
                style={delay(200)}
              >
                <div className="min-w-0">
                  <h2 className="text-sm font-semibold sm:text-base">
                    <T text="Planes disponibles" />
                  </h2>
                  <p className="mt-1 text-xs text-muted-foreground sm:text-sm">
                    <T text="Compara opciones para las necesidades de tu granja." />
                  </p>
                </div>
                <PeriodToggle period={period} onChange={setPeriod} />
              </div>
              <div className="grid grid-cols-1 gap-3 sm:gap-4 md:grid-cols-2 xl:grid-cols-4">
                {plans.map((plan, index) => (
                  <PlanCard
                    key={plan.id}
                    plan={plan}
                    period={period}
                    isCurrent={plan.key === summary.plan.key}
                    subscriptionPeriod={
                      summary.subscription?.billingPeriod ?? null
                    }
                    cancelAtPeriodEnd={Boolean(
                      summary.subscription?.cancelAtPeriodEnd,
                    )}
                    isPending={pendingAction === plan.key}
                    isDisabled={pendingAction !== null || isCanceling}
                    onSelect={() => selectPlan(plan)}
                    index={index}
                  />
                ))}
              </div>
            </section>
            <p
              className={`text-xs text-muted-foreground ${enter}`}
              style={delay(700)}
            >
              <T text="Precios en dólares estadounidenses. Pagos en modo de prueba de Stripe: usa la tarjeta 4242 4242 4242 4242." />
            </p>
          </>
        )
      )}

      <Dialog open={isCancelDialogOpen} onOpenChange={setIsCancelDialogOpen}>
        <DialogPopup className="max-w-md">
          <DialogTitle>
            <T text="¿Cancelar suscripción?" />
          </DialogTitle>
          <DialogDescription>
            {summary?.subscription?.endDate
              ? translate(
                  `Mantendrás tu plan ${summary.plan.name} activo hasta el ${formatDate(summary.subscription.endDate)}. Después pasarás automáticamente al plan gratuito Esencial y no se realizarán nuevos cobros.`,
                )
              : translate(
                  "Tu suscripción dejará de renovarse al final del período actual y pasarás automáticamente al plan gratuito Esencial.",
                )}
          </DialogDescription>
          <div className="mt-6 flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
            <button
              type="button"
              disabled={isCanceling}
              onClick={() => setIsCancelDialogOpen(false)}
              className="h-9 rounded-md border px-4 text-sm font-medium transition-colors hover:bg-muted disabled:opacity-60"
            >
              <T text="Mantener plan" />
            </button>
            <button
              type="button"
              disabled={isCanceling}
              onClick={() => void handleConfirmCancel()}
              className="flex h-9 items-center justify-center gap-2 rounded-md bg-destructive px-4 text-sm font-medium text-destructive-foreground transition-colors hover:bg-destructive/90 disabled:opacity-60"
            >
              {isCanceling && <Loader2 className="h-4 w-4 animate-spin" />}
              {isCanceling
                ? translate("Cancelando...")
                : translate("Sí, cancelar plan")}
            </button>
          </div>
        </DialogPopup>
      </Dialog>
    </div>
  );
}

function toBillingPeriod(period: PeriodView): BillingPeriod {
  return period === "year" ? "YEARLY" : "MONTHLY";
}

function formatDate(value: string | null) {
  return value
    ? new Date(value).toLocaleDateString("es-BO", {
        day: "numeric",
        month: "long",
        year: "numeric",
      })
    : "";
}

function CheckoutBanner({
  result,
  activated,
  planName,
  onClose,
}: {
  result: Exclude<CheckoutResult, null>;
  activated: boolean;
  planName?: string;
  onClose: () => void;
}) {
  const translate = useT();
  const success = result !== "cancel";
  const message =
    result === "portal"
      ? "Volviste del portal de Stripe. Los cambios se reflejan en unos segundos."
      : !success
        ? "El pago fue cancelado. No se realizó ningún cobro."
        : activated
          ? `¡Listo! Tu plan ${planName ?? ""} está activo.`
          : "Pago recibido. Estamos activando tu plan…";
  return (
    <div
      className={`flex items-start justify-between gap-3 rounded-lg border p-3 text-xs sm:items-center sm:p-4 sm:text-sm animate-in fade-in slide-in-from-top-2 duration-500 motion-reduce:animate-none ${success ? "border-primary/40 bg-primary/5" : "border-muted-foreground/30 bg-muted/40"}`}
    >
      <span className="flex min-w-0 items-start gap-2 sm:items-center">
        {!success ? (
          <XCircle className="mt-0.5 h-4 w-4 shrink-0 text-muted-foreground sm:mt-0 sm:h-5 sm:w-5" />
        ) : activated || result === "portal" ? (
          <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-primary sm:mt-0 sm:h-5 sm:w-5 animate-in zoom-in-50 duration-500 motion-reduce:animate-none" />
        ) : (
          <Loader2 className="mt-0.5 h-4 w-4 shrink-0 animate-spin text-primary sm:mt-0 sm:h-5 sm:w-5" />
        )}
        <span className="min-w-0 break-words">{translate(message)}</span>
      </span>
      <button
        type="button"
        onClick={onClose}
        aria-label={translate("Cerrar")}
        className="text-muted-foreground transition-colors hover:text-foreground"
      >
        <X className="h-4 w-4" />
      </button>
    </div>
  );
}

function LoadingSkeleton() {
  return (
    <div className="space-y-7 motion-safe:animate-pulse">
      <div className="grid gap-5 lg:grid-cols-[1fr_1.35fr]">
        <div className="h-64 rounded-lg border bg-muted/40" />
        <div className="h-64 rounded-lg border bg-muted/40" />
      </div>
      <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-4">
        {[0, 1, 2, 3].map((item) => (
          <div key={item} className="h-[30rem] rounded-lg border bg-muted/40" />
        ))}
      </div>
    </div>
  );
}

function CurrentPlan({
  summary,
  isManaging,
  isCanceling,
  isDisabled,
  onManage,
  onCancel,
}: {
  summary: BillingSummary;
  isManaging: boolean;
  isCanceling: boolean;
  isDisabled: boolean;
  onManage: () => void;
  onCancel: () => void;
}) {
  const translate = useT();
  const { plan, subscription, usage } = summary;
  const periodText =
    subscription?.billingPeriod === "YEARLY" ? "anual" : "mensual";
  const description =
    plan.isFree || !subscription
      ? "Tu granja está usando el plan gratuito."
      : subscription.cancelAtPeriodEnd
        ? `Tu suscripción ${periodText} se cancelará el ${formatDate(subscription.endDate)}. Después pasarás al plan Esencial.`
        : `Suscripción ${periodText}${subscription.endDate ? `, se renueva el ${formatDate(subscription.endDate)}` : ""}.`;
  const usageRows: {
    label: string;
    icon: typeof Warehouse;
    item: UsageItem;
  }[] = [
    { label: "Animales", icon: Warehouse, item: usage.animals },
    { label: "Usuarios", icon: Users, item: usage.users },
    { label: "Corrales", icon: Fence, item: usage.corrals },
    { label: "Mensajes IA este mes", icon: Bot, item: usage.aiMessages },
  ];

  return (
    <section className="grid grid-cols-1 gap-4 sm:gap-5 lg:grid-cols-[1fr_1.35fr]">
      <div
        className={`flex flex-col justify-between gap-4 rounded-lg border bg-card p-3 sm:gap-6 sm:p-6 ${enter}`}
        style={delay(80)}
      >
        <div>
          <div className="flex items-center gap-3">
            <div
              className="rounded-md bg-primary/10 p-2 text-primary animate-in zoom-in-50 duration-500 motion-reduce:animate-none"
              style={delay(250)}
            >
              <CreditCard className="h-4 w-4 sm:h-5 sm:w-5" />
            </div>
            <div className="min-w-0">
              <p className="text-xs text-muted-foreground sm:text-sm">
                <T text="Plan actual" />
              </p>
              <h2 className="text-base font-semibold sm:text-xl">{translate(plan.name)}</h2>
            </div>
          </div>
          <p className="mt-3 text-xs text-muted-foreground sm:mt-5 sm:text-sm">
            {translate(description)}
          </p>
          {subscription?.status === "PAST_DUE" && (
            <div className="mt-4 flex items-start gap-2 rounded-md border border-destructive/40 bg-destructive/5 p-3 text-xs text-destructive sm:text-sm animate-in fade-in duration-500 motion-reduce:animate-none">
              <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" />
              <T text="No pudimos cobrar la última factura. Actualiza tu método de pago para no perder el plan." />
            </div>
          )}
        </div>
        <div className="grid grid-cols-2 gap-2 sm:gap-3">
          <Usage
            icon={Warehouse}
            label={translate("Animales")}
            item={usage.animals}
          />
          <Usage
            icon={Users}
            label={translate("Usuarios")}
            item={usage.users}
          />
        </div>
        <div className="flex flex-col gap-3 border-t pt-4 sm:flex-row sm:flex-wrap sm:items-center sm:justify-between">
          <span className="flex items-center gap-2 text-[11px] text-muted-foreground sm:text-xs">
            <ShieldCheck className="h-4 w-4 shrink-0" />
            {subscription
              ? translate("Facturación gestionada por Stripe")
              : translate("Sin datos de facturación configurados")}
          </span>
          {subscription && (
            <div className="flex w-full flex-col gap-2 sm:w-auto sm:flex-row sm:flex-wrap sm:items-center">
              {!subscription.cancelAtPeriodEnd && (
                <button
                  type="button"
                  onClick={onCancel}
                  disabled={isDisabled}
                  className="flex h-9 w-full items-center justify-center gap-2 rounded-md border border-destructive/40 px-3 text-xs font-medium text-destructive transition-all hover:bg-destructive/10 active:scale-[0.97] disabled:cursor-not-allowed disabled:opacity-60 sm:w-auto sm:text-sm motion-reduce:transition-none"
                >
                  {isCanceling ? (
                    <Loader2 className="h-4 w-4 animate-spin" />
                  ) : (
                    <XCircle className="h-4 w-4" />
                  )}
                  {isCanceling
                    ? translate("Cancelando...")
                    : translate("Cancelar plan")}
                </button>
              )}
              <button
                type="button"
                onClick={onManage}
                disabled={isDisabled}
                className="flex h-9 w-full items-center justify-center gap-2 rounded-md border px-3 text-xs font-medium transition-all hover:bg-muted active:scale-[0.97] disabled:cursor-not-allowed disabled:opacity-60 sm:w-auto sm:text-sm motion-reduce:transition-none"
              >
                {isManaging ? (
                  <Loader2 className="h-4 w-4 animate-spin" />
                ) : (
                  <ExternalLink className="h-4 w-4" />
                )}
                {isManaging
                  ? translate("Abriendo Stripe…")
                  : translate("Administrar suscripción")}
              </button>
            </div>
          )}
        </div>
      </div>
      <div
        className={`rounded-lg border bg-card p-3 sm:p-6 ${enter}`}
        style={delay(160)}
      >
        <div className="flex items-center gap-3">
          <CircleHelp className="h-4 w-4 shrink-0 text-primary sm:h-5 sm:w-5" />
          <div className="min-w-0">
            <h2 className="text-sm font-semibold sm:text-base">
              <T text="Uso del plan" />
            </h2>
            <p className="text-xs text-muted-foreground sm:text-sm">
              <T text="Límites y detalles de tu suscripción" />
            </p>
          </div>
        </div>
        <div className="mt-4 space-y-4 sm:mt-6 sm:space-y-5">
          {usageRows.map((row, index) => (
            <UsageBar key={row.label} {...row} index={index} />
          ))}
        </div>
      </div>
    </section>
  );
}

function UsageBar({
  label,
  icon: Icon,
  item,
  index,
}: {
  label: string;
  icon: typeof Warehouse;
  item: UsageItem;
  index: number;
}) {
  const translate = useT();
  const mounted = useMounted();
  const used = useCountUp(item.used);
  const percent = item.limit
    ? Math.min(100, (item.used / item.limit) * 100)
    : 0;
  const isFull = item.limit !== null && item.used >= item.limit;

  return (
    <div className={enter} style={delay(250 + index * 90)}>
      <div className="mb-2 flex flex-col gap-1 text-xs sm:flex-row sm:justify-between sm:gap-2 sm:text-sm">
        <span className="flex items-center gap-2">
          <Icon className="h-4 w-4 shrink-0 text-muted-foreground" />
          {translate(label)}
        </span>
        <span
          className={`tabular-nums ${isFull ? "font-medium text-destructive" : "text-muted-foreground"}`}
        >
          {numberFormat.format(used)} / {translate(formatLimit(item.limit))}
        </span>
      </div>
      <div className="h-2 overflow-hidden rounded-full bg-muted">
        <div
          className={`h-full rounded-full transition-[width] duration-1000 ease-out motion-reduce:transition-none ${isFull ? "bg-destructive" : "bg-primary"}`}
          style={{
            width: mounted ? `${percent}%` : "0%",
            transitionDelay: `${300 + index * 90}ms`,
          }}
        />
      </div>
    </div>
  );
}

function PeriodToggle({
  period,
  onChange,
}: {
  period: PeriodView;
  onChange: (period: PeriodView) => void;
}) {
  const translate = useT();
  const options: { value: PeriodView; label: string }[] = [
    { value: "month", label: "Mensual" },
    { value: "year", label: "Anual" },
  ];
  return (
    <div className="relative inline-grid w-full grid-cols-2 self-stretch rounded-md border bg-muted/50 p-1 sm:w-auto sm:self-start">
      <span
        aria-hidden
        className={`absolute inset-y-1 left-1 w-[calc(50%-0.25rem)] rounded-sm bg-background shadow-sm transition-transform duration-300 ease-out motion-reduce:transition-none ${period === "year" ? "translate-x-full" : "translate-x-0"}`}
      />
      {options.map((option) => (
        <button
          key={option.value}
          type="button"
          aria-pressed={period === option.value}
          onClick={() => onChange(option.value)}
          className={`relative z-10 flex h-8 items-center justify-center gap-1 whitespace-nowrap rounded-sm px-2 text-xs font-medium transition-colors sm:gap-0 sm:px-3 sm:text-sm ${period === option.value ? "text-foreground" : "text-muted-foreground hover:text-foreground"}`}
        >
          {translate(option.label)}
          {option.value === "year" && (
            <span className="ml-1 hidden rounded-sm bg-primary/10 px-1.5 py-0.5 text-[10px] text-primary sm:ml-2 sm:inline sm:text-xs">
              <T text="2 meses gratis" />
            </span>
          )}
        </button>
      ))}
    </div>
  );
}

function PlanCard({
  plan,
  period,
  isCurrent,
  subscriptionPeriod,
  cancelAtPeriodEnd,
  isPending,
  isDisabled,
  onSelect,
  index,
}: {
  plan: Plan;
  period: PeriodView;
  isCurrent: boolean;
  subscriptionPeriod: BillingPeriod | null;
  cancelAtPeriodEnd: boolean;
  isPending: boolean;
  isDisabled: boolean;
  onSelect: () => void;
  index: number;
}) {
  const translate = useT();
  const price = period === "month" ? plan.monthPrice : plan.yearPrice;
  const periodLabel = plan.isFree
    ? "para siempre"
    : period === "month"
      ? "por mes"
      : "por año";
  const viewPeriod = toBillingPeriod(period);
  const hasSubscription = subscriptionPeriod !== null;
  const isActiveChoice =
    isCurrent && (plan.isFree || subscriptionPeriod === viewPeriod);
  const isScheduledFree = plan.isFree && hasSubscription && cancelAtPeriodEnd;
  const canSelect = !isActiveChoice && !isScheduledFree;
  const isPrimary = canSelect && !plan.isFree;
  const buttonLabel = isActiveChoice
    ? "Plan actual"
    : isScheduledFree
      ? "Cancelación programada"
      : !hasSubscription
        ? `Elegir ${translate(plan.name)}`
        : plan.isFree
          ? "Volver a Esencial"
          : isCurrent
            ? `Cambiar a ${viewPeriod === "YEARLY" ? "anual" : "mensual"}`
            : `Cambiar a ${translate(plan.name)}`;

  return (
    <article
      className={`group flex flex-col rounded-lg border bg-card p-3 transition-all duration-300 hover:-translate-y-1 hover:border-primary/40 hover:shadow-lg sm:p-5 motion-reduce:transition-none motion-reduce:hover:translate-y-0 ${isCurrent ? "border-primary/50 ring-1 ring-primary/20" : ""} ${enter}`}
      style={delay(280 + index * 100)}
    >
      <div className="flex items-start justify-between gap-2">
        <h3 className="text-sm font-semibold sm:text-base">{translate(plan.name)}</h3>
        {isCurrent && (
          <span className="relative flex shrink-0 items-center gap-1.5 rounded-sm bg-primary/10 px-2 py-1 text-[11px] text-primary sm:text-xs">
            <span className="relative flex h-2 w-2">
              <span className="absolute inline-flex h-full w-full rounded-full bg-primary opacity-60 motion-safe:animate-ping" />
              <span className="relative inline-flex h-2 w-2 rounded-full bg-primary" />
            </span>
            <T text="Plan actual" />
          </span>
        )}
      </div>
      <p className="mt-2 min-h-0 text-xs text-muted-foreground sm:mt-3 sm:min-h-10 sm:text-sm">
        {translate(plan.description)}
      </p>
      <p
        key={`${plan.id}-${period}`}
        className="mt-4 text-2xl font-semibold tabular-nums sm:mt-5 sm:text-3xl animate-in fade-in slide-in-from-top-2 duration-300 motion-reduce:animate-none"
      >
        ${numberFormat.format(price)}
        <span className="ml-1 text-xs font-normal text-muted-foreground sm:text-sm">
          {translate(periodLabel)}
        </span>
      </p>
      <p className="mt-1 min-h-4 text-[11px] text-muted-foreground sm:text-xs">
        {!plan.isFree && period === "year" && (
          <span
            key={period}
            className="inline-block animate-in fade-in duration-300 motion-reduce:animate-none"
          >
            <T text="Equivale a $" />
            {(plan.yearPrice / 12).toFixed(2)} <T text="por mes" />
          </span>
        )}
      </p>
      <ul className="my-4 flex-1 space-y-2.5 border-t pt-4 sm:my-5 sm:space-y-3 sm:pt-5">
        {planFeatures(plan).map((feature, featureIndex) => (
          <li
            key={translate(feature.label)}
            className={`flex items-start gap-2 text-xs sm:text-sm animate-in fade-in slide-in-from-left-2 duration-300 motion-reduce:animate-none ${feature.included ? "" : "text-muted-foreground"}`}
            style={delay(450 + index * 100 + featureIndex * 35)}
          >
            {feature.included ? (
              <Check className="mt-0.5 h-4 w-4 shrink-0 text-primary transition-transform duration-300 group-hover:scale-110" />
            ) : (
              <X className="mt-0.5 h-4 w-4 shrink-0" />
            )}
            <span className="min-w-0 break-words">{translate(feature.label)}</span>
          </li>
        ))}
      </ul>
      <button
        type="button"
        disabled={!canSelect || isDisabled}
        onClick={onSelect}
        className={`flex h-10 w-full items-center justify-center gap-2 rounded-md px-3 text-xs font-medium transition-all duration-200 enabled:hover:brightness-110 enabled:active:scale-[0.97] disabled:cursor-not-allowed disabled:opacity-60 sm:px-4 sm:text-sm motion-reduce:transition-none ${isPrimary ? "bg-primary text-primary-foreground" : "border enabled:hover:bg-muted"}`}
      >
        {isPending && <Loader2 className="h-4 w-4 animate-spin" />}
        <span className="truncate">
          {isPending ? translate("Abriendo Stripe…") : translate(buttonLabel)}
        </span>
      </button>
    </article>
  );
}

function Usage({
  icon: Icon,
  label,
  item,
}: {
  icon: typeof Warehouse;
  label: string;
  item: UsageItem;
}) {
  const translate = useT();
  const used = useCountUp(item.used);
  return (
    <div className="rounded-md bg-muted/50 p-3 transition-colors hover:bg-muted">
      <Icon className="mb-2 h-4 w-4 text-primary" />
      <p className="text-xs text-muted-foreground">{translate(label)}</p>
      <p className="mt-1 text-sm font-medium tabular-nums">
        {numberFormat.format(used)} <T text="de" />{" "}
        {translate(formatLimit(item.limit))}
      </p>
    </div>
  );
}
