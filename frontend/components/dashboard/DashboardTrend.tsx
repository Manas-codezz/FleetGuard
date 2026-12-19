"use client";

import { useId } from "react";
import { Area, AreaChart, CartesianGrid, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";
import { Card } from "@/components/ui/Card";
import type { DailyPoint } from "@/lib/dashboardData";

export function DashboardTrend({ title, unit, values, color, limit, wholeNumbers, status, date, number }: {
  title: string;
  unit: string;
  values?: DailyPoint[];
  color: string;
  limit?: number;
  wholeNumbers?: boolean;
  status: string;
  date: (day: number) => string;
  number: (value: number) => string;
}) {
  const id = useId().replace(/[^a-zA-Z0-9]/g, "");
  const present = values?.filter(({ value }) => value !== null);

  return (
    <Card padding="sm" className="min-w-0" role="region" aria-label={title}>
      <h2 className="text-base font-semibold">{title}</h2>
      <p className="text-sm text-text-secondary">{unit}</p>
      {!present?.length ? (
        <div className="mt-3 grid h-48 place-items-center px-2 text-center text-sm text-text-secondary">
          <p>{status}</p>
        </div>
      ) : (
        <div className="mt-3 h-48 w-full" role="img" aria-label={title + ": " + present.map(({ day, value }) => date(day) + " " + number(value!)).join(", ")}>
          <ResponsiveContainer width="100%" height="100%" minWidth={0}>
            <AreaChart data={values} margin={{ top: 12, right: 9, left: -23, bottom: 0 }}>
              <defs>
                <linearGradient id={id} x1="0" y1="0" x2="0" y2="1">
                  <stop offset="0%" stopColor={color} stopOpacity={0.32} />
                  <stop offset="100%" stopColor={color} stopOpacity={0.01} />
                </linearGradient>
              </defs>
              <CartesianGrid stroke="rgb(var(--line-main))" vertical={false} strokeDasharray="4 4" />
              <XAxis dataKey="day" tickFormatter={date} tick={{ fill: "rgb(var(--ink-secondary))", fontSize: 12 }} minTickGap={25} tickLine={false} axisLine={false} />
              <YAxis tick={{ fill: "rgb(var(--ink-secondary))", fontSize: 12 }} tickLine={false} axisLine={false}
                allowDecimals={!wholeNumbers} domain={[0, limit ?? "auto"]} />
              <Tooltip labelFormatter={(day: number) => date(day)} formatter={(value: number) => number(value)}
                contentStyle={{ background: "rgb(var(--surface-card))", borderColor: "rgb(var(--line-main))", color: "rgb(var(--ink-main))", borderRadius: 12 }}
                itemStyle={{ color: "rgb(var(--ink-main))" }} />
              <Area type="monotone" name={unit} dataKey="value" stroke={color} strokeWidth={2}
                fill={"url(#" + id + ")"} isAnimationActive={false} connectNulls={false}
                dot={present.length !== values?.length || present.length === 1 ? { r: 2, fill: color } : false} />
            </AreaChart>
          </ResponsiveContainer>
        </div>
      )}
    </Card>
  );
}
