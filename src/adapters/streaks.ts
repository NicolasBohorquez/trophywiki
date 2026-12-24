import type { StreakBadgeProps } from "@/components/ui/streak-badge"
import type { StreakCardProps } from "@/components/ui/streak-card"
import type { StreakPeriod } from "@/components/ui/streak-calendar"

/** Wikitext-authored shape for a streak badge. */
export interface StreakBadgeData {
  length: number
  frequency?: "daily" | "weekly" | "monthly"
}

export function toStreakBadgeProps(
  raw: unknown
): Pick<StreakBadgeProps, "length" | "frequency"> {
  const r = (raw ?? {}) as Partial<StreakBadgeData>
  return {
    length: typeof r.length === "number" ? r.length : 0,
    frequency: r.frequency ?? "daily",
  }
}

/** Wikitext-authored shape for a streak card. */
export interface StreakCardData {
  currentStreak: number
  longestStreak: number
  total: number
  periods?: Array<{ start: string; end: string; usedFreeze?: boolean }>
}

export function toStreakCardProps(
  raw: unknown
): Pick<StreakCardProps, "currentStreak" | "longestStreak" | "total" | "streak"> {
  const r = (raw ?? {}) as Partial<StreakCardData>
  const periods: StreakPeriod[] = Array.isArray(r.periods)
    ? r.periods.map((p) => ({
        periodStart: p?.start ?? "",
        periodEnd: p?.end ?? "",
        usedFreeze: Boolean(p?.usedFreeze),
      }))
    : []
  return {
    currentStreak: typeof r.currentStreak === "number" ? r.currentStreak : 0,
    longestStreak: typeof r.longestStreak === "number" ? r.longestStreak : 0,
    total: typeof r.total === "number" ? r.total : 0,
    streak: periods,
  }
}
