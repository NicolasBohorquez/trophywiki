import type { PositionSeries } from "@/components/ui/group-position-chart"

/** Wikitext-authored shape: one entry per pair, with its rank after each
 * matchday of the group stage. */
export interface PositionSeriesRow {
  name: string
  history: Array<{ date: string; rank: number }>
}

function toHistory(raw: unknown): Array<{ date: string; rank: number }> {
  if (!Array.isArray(raw)) return []
  return raw
    .map((entry) => {
      const r = (entry ?? {}) as Partial<{ date: string; rank: number }>
      if (typeof r.date !== "string" || typeof r.rank !== "number") return null
      return { date: r.date, rank: r.rank }
    })
    .filter((x): x is { date: string; rank: number } => x !== null)
}

export function toGroupPositionSeries(raw: unknown): PositionSeries[] {
  if (!Array.isArray(raw)) return []
  return raw.map((entry, index) => {
    const r = (entry ?? {}) as Partial<PositionSeriesRow>
    return {
      name: typeof r.name === "string" ? r.name : `Pareja ${index + 1}`,
      points: toHistory(r.history),
    }
  })
}
