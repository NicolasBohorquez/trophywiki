import * as React from "react"
import {
  CartesianGrid,
  Legend,
  Line,
  LineChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts"

import { cn } from "@/lib/utils"

interface PositionPoint {
  date: string
  rank: number
}

interface PositionSeries {
  /** Pair/team display name — also the recharts dataKey and legend label. */
  name: string
  points: PositionPoint[]
}

interface GroupPositionChartProps extends React.HTMLAttributes<HTMLDivElement> {
  series: PositionSeries[]
  /** Worst (highest) rank the Y axis should show; defaults to the series count. */
  groupSize?: number
  height?: number
  title?: string
}

// Validated categorical palette (see the dataviz skill's references/palette.md):
// fixed order, color follows each series' identity, never reassigned/cycled
// by the data. Caps at 6 — this is sized for round-robin groups of 4 or 6.
const SERIES_COLOR_VARS = [
  "var(--chart-1)",
  "var(--chart-2)",
  "var(--chart-3)",
  "var(--chart-4)",
  "var(--chart-5)",
  "var(--chart-6)",
]

function buildRows(series: PositionSeries[]) {
  const dates = Array.from(
    new Set(series.flatMap((s) => s.points.map((p) => p.date)))
  ).sort()

  return dates.map((date) => {
    const row: Record<string, string | number | null> = { date }
    for (const s of series) {
      const point = s.points.find((p) => p.date === date)
      row[s.name] = point ? point.rank : null
    }
    return row
  })
}

function GroupPositionChart({
  series,
  groupSize,
  height = 280,
  title = "Posiciones por fecha",
  className,
  ...props
}: GroupPositionChartProps) {
  const rows = React.useMemo(() => buildRows(series), [series])
  const maxRank = groupSize ?? Math.max(series.length, 1)
  const ticks = React.useMemo(
    () => Array.from({ length: maxRank }, (_, i) => i + 1),
    [maxRank]
  )

  return (
    <div className={cn("bg-card rounded-2xl border p-4", className)} {...props}>
      <p className="text-md text-foreground mb-3 font-semibold">{title}</p>
      <div style={{ height }}>
        <ResponsiveContainer width="100%" height="100%">
          <LineChart data={rows} margin={{ top: 12, right: 12, left: 0, bottom: 4 }}>
            <CartesianGrid stroke="var(--border)" strokeDasharray="3 3" />
            <XAxis
              dataKey="date"
              tickLine={false}
              axisLine={false}
              tick={{ fill: "var(--muted-foreground)", fontSize: 12 }}
            />
            <YAxis
              reversed
              allowDecimals={false}
              domain={[1, maxRank]}
              ticks={ticks}
              tickFormatter={(value: number) => `#${value}`}
              tickLine={false}
              axisLine={false}
              tick={{ fill: "var(--muted-foreground)", fontSize: 12 }}
              width={40}
            />
            <Tooltip
              cursor={{ stroke: "var(--muted-foreground)", strokeDasharray: "4 4" }}
              content={({ active, payload, label }) => {
                if (!active || !payload?.length) return null
                const rows_ = [...payload].sort(
                  (a, b) => Number(a.value) - Number(b.value)
                )
                return (
                  <div
                    className="bg-popover text-popover-foreground rounded-lg border px-3 py-2 text-sm shadow-md"
                    style={{ borderColor: "var(--border)" }}
                  >
                    <p className="text-muted-foreground mb-1">{label}</p>
                    {rows_.map((entry) => {
                      const name = String(entry.dataKey)
                      return (
                        <p key={name} className="flex items-center gap-2 tabular-nums">
                          <span
                            aria-hidden="true"
                            className="inline-block h-2 w-2 shrink-0 rounded-full"
                            style={{ backgroundColor: entry.color }}
                          />
                          <span className="text-foreground">#{entry.value}</span>
                          <span className="text-muted-foreground truncate">
                            {name}
                          </span>
                        </p>
                      )
                    })}
                  </div>
                )
              }}
            />
            <Legend
              wrapperStyle={{ fontSize: 12, color: "var(--muted-foreground)" }}
            />
            {series.map((s, i) => (
              <Line
                key={s.name}
                type="monotone"
                dataKey={s.name}
                name={s.name}
                stroke={SERIES_COLOR_VARS[i % SERIES_COLOR_VARS.length]}
                strokeWidth={2}
                connectNulls
                dot={{ r: 4 }}
                activeDot={{ r: 6 }}
              />
            ))}
          </LineChart>
        </ResponsiveContainer>
      </div>
    </div>
  )
}

export { GroupPositionChart }
export type { GroupPositionChartProps, PositionPoint, PositionSeries }
