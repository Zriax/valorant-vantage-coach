import { Area, AreaChart, Bar, CartesianGrid, ComposedChart, Line, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";

import { fmtNumber } from "@/lib/format";

const AXIS = { stroke: "var(--muted-foreground)", fontSize: 11, tickLine: false, axisLine: false } as const;

function ChartTooltip({
  active,
  payload,
  label,
  labelFormatter,
  valueSuffix = "",
  digits = 2,
}: {
  active?: boolean;
  payload?: { name?: string; value?: number | string | null; color?: string }[];
  label?: string | number;
  labelFormatter?: (label: string | number) => string;
  valueSuffix?: string;
  digits?: number;
}) {
  if (!active || !payload || payload.length === 0) return null;
  return (
    <div className="rounded-md border border-border bg-popover px-3 py-2 text-xs shadow-lg">
      <div className="mb-1 text-muted-foreground">{label !== undefined && labelFormatter ? labelFormatter(label) : label}</div>
      {payload.map((p, i) => (
        <div key={i} className="flex items-center gap-2">
          <span className="size-2 rounded-full" style={{ backgroundColor: p.color }} />
          <span className="text-muted-foreground">{p.name}</span>
          <span className="stat-number ml-auto text-foreground">
            {typeof p.value === "number" ? `${fmtNumber(p.value, digits)}${valueSuffix}` : "—"}
          </span>
        </div>
      ))}
    </div>
  );
}

export function TrendChart<T extends Record<string, unknown>>({
  data,
  xKey,
  yKey,
  name,
  color = "var(--chart-1)",
  suffix = "",
  digits = 2,
  domain,
  labelFormatter,
  height = 220,
}: {
  data: T[];
  xKey: keyof T & string;
  yKey: keyof T & string;
  name: string;
  color?: string;
  suffix?: string;
  digits?: number;
  domain?: [number | "auto", number | "auto"];
  labelFormatter?: (label: string | number) => string;
  height?: number;
}) {
  const gradientId = `grad-${yKey}`;
  return (
    <div style={{ height }} role="img" aria-label={`Gráfico de ${name}`}>
      <ResponsiveContainer width="100%" height="100%">
        <AreaChart data={data} margin={{ top: 8, right: 8, left: -18, bottom: 0 }}>
          <defs>
            <linearGradient id={gradientId} x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor={color} stopOpacity={0.35} />
              <stop offset="100%" stopColor={color} stopOpacity={0} />
            </linearGradient>
          </defs>
          <CartesianGrid stroke="var(--border)" vertical={false} />
          <XAxis dataKey={xKey} {...AXIS} minTickGap={24} {...(labelFormatter ? { tickFormatter: labelFormatter } : {})} />
          <YAxis {...AXIS} width={48} {...(domain ? { domain } : {})} tickFormatter={(v: number) => `${fmtNumber(v, v % 1 === 0 ? 0 : 1)}${suffix}`} />
          <Tooltip cursor={{ stroke: "var(--border)" }} content={<ChartTooltip valueSuffix={suffix} digits={digits} {...(labelFormatter ? { labelFormatter } : {})} />} />
          <Area type="monotone" dataKey={yKey} name={name} stroke={color} strokeWidth={2} fill={`url(#${gradientId})`} connectNulls dot={data.length <= 20 ? { r: 2.5, fill: color, strokeWidth: 0 } : false} activeDot={{ r: 4 }} isAnimationActive={false} />
        </AreaChart>
      </ResponsiveContainer>
    </div>
  );
}

export function PerformanceChart({
  data,
  labelFormatter,
  height = 260,
}: {
  data: { key: string; matches: number; avgAcs: number | null; avgAdr: number | null }[];
  labelFormatter: (label: string | number) => string;
  height?: number;
}) {
  return (
    <div style={{ height }} role="img" aria-label="Gráfico de desempenho ao longo do tempo">
      <ResponsiveContainer width="100%" height="100%">
        <ComposedChart data={data} margin={{ top: 8, right: -8, left: -18, bottom: 0 }}>
          <CartesianGrid stroke="var(--border)" vertical={false} />
          <XAxis dataKey="key" {...AXIS} minTickGap={24} tickFormatter={labelFormatter} />
          <YAxis yAxisId="left" {...AXIS} width={48} />
          <YAxis yAxisId="right" orientation="right" {...AXIS} width={36} allowDecimals={false} />
          <Tooltip cursor={{ fill: "var(--muted)", opacity: 0.4 }} content={<ChartTooltip digits={1} labelFormatter={labelFormatter} />} />
          <Bar yAxisId="right" dataKey="matches" name="Partidas" fill="var(--chart-1)" opacity={0.28} radius={[2, 2, 0, 0]} maxBarSize={28} isAnimationActive={false} />
          <Line yAxisId="left" type="monotone" dataKey="avgAcs" name="ACS médio" stroke="var(--chart-1)" strokeWidth={2} dot={false} connectNulls isAnimationActive={false} />
          <Line yAxisId="left" type="monotone" dataKey="avgAdr" name="ADR médio" stroke="var(--chart-2)" strokeWidth={2} dot={false} connectNulls isAnimationActive={false} />
        </ComposedChart>
      </ResponsiveContainer>
    </div>
  );
}
