import type { PointsBadgeProps } from "@/components/ui/points-badge"
import type { PointsChartDataPoint } from "@/components/ui/points-chart"

/** Wikitext-authored shape for a points badge. */
export interface PointsBadgeData {
  name: string
  total: number
}

export function toPointsBadgeProps(
  raw: unknown
): Pick<PointsBadgeProps, "name" | "total"> {
  const r = (raw ?? {}) as Partial<PointsBadgeData>
  return {
    name: typeof r.name === "string" ? r.name : "Points",
    total: typeof r.total === "number" ? r.total : 0,
  }
}

/** Wikitext-authored shape for a points history chart. */
export interface PointsChartRow {
  date: string
  total: number
  change?: number
}

export function toPointsChartData(raw: unknown): PointsChartDataPoint[] {
  if (!Array.isArray(raw)) return []
  return raw.map((row) => {
    const r = (row ?? {}) as Partial<PointsChartRow>
    return {
      date: typeof r.date === "string" ? r.date : "",
      total: typeof r.total === "number" ? r.total : 0,
      change: typeof r.change === "number" ? r.change : 0,
    }
  })
}
