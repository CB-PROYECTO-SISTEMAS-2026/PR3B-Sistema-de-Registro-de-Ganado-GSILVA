"use client";

import { useEffect, useId, useMemo, useState } from "react";
import {
  Area,
  AreaChart,
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  Line,
  LineChart,
  Pie,
  PieChart,
  XAxis,
  YAxis,
} from "recharts";
import { T, useT } from "@/i18n/LanguageProvider";
import {
  Card,
  CardAction,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import {
  ChartContainer,
  ChartLegend,
  ChartLegendContent,
  ChartTooltip,
  ChartTooltipContent,
  type ChartConfig,
} from "@/components/ui/chart";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import type { AnalyticsReport, ReportType } from "../analytics-api";

type ChartStyle = "area" | "bar" | "line" | "donut";

const CHART_STYLES: { value: ChartStyle; label: string }[] = [
  { value: "area", label: "Área" },
  { value: "bar", label: "Barras" },
  { value: "line", label: "Línea" },
  { value: "donut", label: "Dona" },
];

const SERIES_COLORS = [
  "var(--chart-1)",
  "var(--chart-2)",
  "var(--chart-3)",
  "var(--chart-4)",
  "var(--chart-5)",
] as const;

function chartTitle(type: ReportType, translate: (value: string) => string) {
  if (type === "evolution") return translate("Peso promedio por mes (kg)");
  if (type === "ranking") return translate("Diez mayores pesos (kg)");
  if (type === "weighting") return translate("Peso promedio por animal (kg)");
  return translate("Resumen de registros");
}

function chartDescription(
  type: ReportType,
  from: string,
  to: string,
  translate: (value: string) => string,
) {
  const period = `${from} ${translate("al")} ${to}`;
  if (type === "evolution") {
    return `${translate("Promedio del período")}: ${period}`;
  }
  if (type === "weighting") {
    return `${translate("Comparativa de todos los animales pesados")}: ${period}`;
  }
  if (type === "ranking") {
    return `${translate("Comparativa dentro del período")}: ${period}`;
  }
  return `${translate("Distribución del período")}: ${period}`;
}

function defaultChartStyle(type: ReportType): ChartStyle {
  if (type === "weighting" || type === "ranking") return "bar";
  return "area";
}

interface ReportSeriesChartProps {
  report: AnalyticsReport;
  locale: string;
}

export function ReportSeriesChart({ report, locale }: ReportSeriesChartProps) {
  const translate = useT();
  const gradientId = useId().replace(/:/g, "");
  const [chartStyle, setChartStyle] = useState<ChartStyle>(() =>
    defaultChartStyle(report.type),
  );

  useEffect(() => {
    setChartStyle(defaultChartStyle(report.type));
  }, [report.type]);

  const seriesLabel = useMemo(() => {
    if (report.type === "evolution" || report.type === "weighting") {
      return translate("Peso (kg)");
    }
    if (report.type === "ranking") {
      return translate("Peso (kg)");
    }
    return translate("Registros");
  }, [report.type, translate]);

  const chartConfig = useMemo(
    () =>
      ({
        value: {
          label: seriesLabel,
          color: "var(--chart-1)",
        },
      }) satisfies ChartConfig,
    [seriesLabel],
  );

  const data = useMemo(
    () =>
      report.series.map((item, index) => ({
        label: translate(item.label),
        value: item.value,
        fill: SERIES_COLORS[index % SERIES_COLORS.length],
      })),
    [report.series, translate],
  );

  const formatNumber = (value: number) =>
    value.toLocaleString(locale, { maximumFractionDigits: 2 });

  const tickLabel = (value: string | number) => {
    const text = String(value);
    return text.length > 10 ? `${text.slice(0, 10)}…` : text;
  };

  const title = chartTitle(report.type, translate);
  const description = chartDescription(
    report.type,
    report.from,
    report.to,
    translate,
  );

  return (
    <Card className="pt-0 shadow-sm">
      <CardHeader className="flex items-center gap-2 space-y-0 border-b py-4 sm:flex-row sm:py-5">
        <div className="grid min-w-0 flex-1 gap-1">
          <CardTitle className="text-base font-semibold sm:text-lg">
            {title}
          </CardTitle>
          <CardDescription className="text-xs sm:text-sm">
            {description}
          </CardDescription>
        </div>
        <CardAction>
          <Select
            value={chartStyle}
            onValueChange={(value) => {
              if (
                value === "area" ||
                value === "bar" ||
                value === "line" ||
                value === "donut"
              ) {
                setChartStyle(value);
              }
            }}
          >
            <SelectTrigger
              className="w-[140px] rounded-lg border-border bg-background"
              aria-label={translate("Tipo de gráfica")}
              size="sm"
            >
              <SelectValue>
                {(value: ChartStyle | null) =>
                  translate(
                    CHART_STYLES.find((item) => item.value === value)?.label ??
                      "Área",
                  )
                }
              </SelectValue>
            </SelectTrigger>
            <SelectContent align="end" className="rounded-xl">
              {CHART_STYLES.map((style) => (
                <SelectItem
                  key={style.value}
                  value={style.value}
                  className="rounded-lg"
                >
                  {translate(style.label)}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </CardAction>
      </CardHeader>

      <CardContent className="px-2 pt-4 sm:px-4 sm:pt-6">
        {chartStyle === "donut" ? (
          <div className="flex flex-col items-center gap-4 sm:flex-row sm:justify-center sm:gap-8">
            <ChartContainer
              config={chartConfig}
              className="mx-auto aspect-square h-[220px] w-full max-w-[220px]"
            >
              <PieChart>
                <ChartTooltip
                  cursor={false}
                  content={<ChartTooltipContent hideLabel nameKey="label" />}
                />
                <Pie
                  data={data}
                  dataKey="value"
                  nameKey="label"
                  innerRadius={58}
                  outerRadius={88}
                  strokeWidth={2}
                  paddingAngle={2}
                >
                  {data.map((entry) => (
                    <Cell key={entry.label} fill={entry.fill} />
                  ))}
                </Pie>
              </PieChart>
            </ChartContainer>
            <ul className="max-h-56 w-full max-w-xs space-y-2 overflow-y-auto">
              {data.map((item) => (
                <li
                  key={item.label}
                  className="flex items-center gap-2 text-sm"
                >
                  <span
                    className="size-2.5 shrink-0 rounded-[2px]"
                    style={{ backgroundColor: item.fill }}
                  />
                  <span className="min-w-0 flex-1 truncate">{item.label}</span>
                  <strong className="tabular-nums text-foreground">
                    {formatNumber(item.value)}
                  </strong>
                </li>
              ))}
            </ul>
          </div>
        ) : (
          <ChartContainer
            config={chartConfig}
            className="aspect-auto h-[260px] w-full"
          >
            {chartStyle === "area" ? (
              <AreaChart
                accessibilityLayer
                data={data}
                margin={{ left: 8, right: 8, top: 8 }}
              >
                <defs>
                  <linearGradient
                    id={`fill-value-${gradientId}`}
                    x1="0"
                    y1="0"
                    x2="0"
                    y2="1"
                  >
                    <stop
                      offset="5%"
                      stopColor="var(--color-value)"
                      stopOpacity={0.85}
                    />
                    <stop
                      offset="95%"
                      stopColor="var(--color-value)"
                      stopOpacity={0.08}
                    />
                  </linearGradient>
                </defs>
                <CartesianGrid vertical={false} />
                <XAxis
                  dataKey="label"
                  tickLine={false}
                  axisLine={false}
                  tickMargin={8}
                  minTickGap={24}
                  tickFormatter={tickLabel}
                />
                <YAxis
                  tickLine={false}
                  axisLine={false}
                  width={44}
                  tickFormatter={(value) =>
                    typeof value === "number"
                      ? formatNumber(value)
                      : String(value)
                  }
                />
                <ChartTooltip
                  cursor={false}
                  content={<ChartTooltipContent indicator="dot" />}
                />
                <Area
                  dataKey="value"
                  type="natural"
                  fill={`url(#fill-value-${gradientId})`}
                  stroke="var(--color-value)"
                  strokeWidth={2}
                />
                <ChartLegend content={<ChartLegendContent />} />
              </AreaChart>
            ) : chartStyle === "line" ? (
              <LineChart
                accessibilityLayer
                data={data}
                margin={{ left: 8, right: 8, top: 8 }}
              >
                <CartesianGrid vertical={false} />
                <XAxis
                  dataKey="label"
                  tickLine={false}
                  axisLine={false}
                  tickMargin={8}
                  minTickGap={24}
                  tickFormatter={tickLabel}
                />
                <YAxis
                  tickLine={false}
                  axisLine={false}
                  width={44}
                  tickFormatter={(value) =>
                    typeof value === "number"
                      ? formatNumber(value)
                      : String(value)
                  }
                />
                <ChartTooltip
                  cursor={false}
                  content={<ChartTooltipContent indicator="line" />}
                />
                <Line
                  dataKey="value"
                  type="natural"
                  stroke="var(--color-value)"
                  strokeWidth={2}
                  dot={{ r: 3, fill: "var(--color-value)" }}
                  activeDot={{ r: 5 }}
                />
                <ChartLegend content={<ChartLegendContent />} />
              </LineChart>
            ) : (
              <BarChart
                accessibilityLayer
                data={data}
                margin={{ left: 8, right: 8, top: 8 }}
              >
                <CartesianGrid vertical={false} />
                <XAxis
                  dataKey="label"
                  tickLine={false}
                  axisLine={false}
                  tickMargin={8}
                  minTickGap={24}
                  tickFormatter={tickLabel}
                />
                <YAxis
                  tickLine={false}
                  axisLine={false}
                  width={44}
                  tickFormatter={(value) =>
                    typeof value === "number"
                      ? formatNumber(value)
                      : String(value)
                  }
                />
                <ChartTooltip
                  cursor={false}
                  content={<ChartTooltipContent indicator="dashed" />}
                />
                <Bar
                  dataKey="value"
                  fill="var(--color-value)"
                  radius={[6, 6, 0, 0]}
                  maxBarSize={48}
                >
                  {data.map((entry) => (
                    <Cell key={entry.label} fill={entry.fill} />
                  ))}
                </Bar>
                <ChartLegend content={<ChartLegendContent />} />
              </BarChart>
            )}
          </ChartContainer>
        )}

        <p className="mt-2 px-2 text-center text-[11px] text-muted-foreground sm:text-xs">
          <T text="Pasa el cursor sobre la gráfica para ver el detalle de cada punto." />
        </p>
      </CardContent>
    </Card>
  );
}
