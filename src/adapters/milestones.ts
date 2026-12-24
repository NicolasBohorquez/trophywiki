import type { UserMilestone } from "@/components/ui/milestone-badge"

/** Wikitext-authored shape for a single milestone. */
export interface MilestoneData {
  id: string
  name: string
  trigger?: "metric" | "api" | "streak"
  progress?: number
  rarity?: number
  achievedAt?: string | null
}

function toUserMilestone(raw: unknown, index: number): UserMilestone {
  const r = (raw ?? {}) as Partial<MilestoneData>
  return {
    id: typeof r.id === "string" ? r.id : String(index),
    name: typeof r.name === "string" ? r.name : "Milestone",
    trigger: r.trigger ?? "metric",
    progress: typeof r.progress === "number" ? r.progress : undefined,
    rarity: typeof r.rarity === "number" ? r.rarity : undefined,
    achievedAt: r.achievedAt ?? null,
  }
}

export function toMilestoneBadge(raw: unknown): UserMilestone {
  return toUserMilestone(raw, 0)
}

export function toMilestoneGridItems(raw: unknown): UserMilestone[] {
  if (!Array.isArray(raw)) return []
  return raw.map(toUserMilestone)
}
