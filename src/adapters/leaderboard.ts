import type { LeaderboardRankingItem } from "@/components/ui/leaderboard-rankings"
import type { LeaderboardRanking } from "@/components/ui/leaderboard-podium"

/** Wikitext-authored shape: one row per player. */
export interface RankingRow {
  rank: number
  name: string
  points: number
  change?: number
  avatarUrl?: string
  wins?: number
  ties?: number
  losses?: number
  /** ISO date (YYYY-MM-DD) of the most recent match. */
  lastPlayedAt?: string
}

function toRow(raw: unknown, index: number): RankingRow {
  const r = (raw ?? {}) as Partial<RankingRow>
  return {
    rank: typeof r.rank === "number" ? r.rank : index + 1,
    name: typeof r.name === "string" ? r.name : "—",
    points: typeof r.points === "number" ? r.points : 0,
    change: typeof r.change === "number" ? r.change : undefined,
    avatarUrl: typeof r.avatarUrl === "string" ? r.avatarUrl : undefined,
    wins: typeof r.wins === "number" ? r.wins : undefined,
    ties: typeof r.ties === "number" ? r.ties : undefined,
    losses: typeof r.losses === "number" ? r.losses : undefined,
    lastPlayedAt:
      typeof r.lastPlayedAt === "string" ? r.lastPlayedAt : undefined,
  }
}

function toRows(raw: unknown): RankingRow[] {
  if (!Array.isArray(raw)) return []
  return raw.map(toRow)
}

export function toRankingItems(raw: unknown): LeaderboardRankingItem[] {
  return toRows(raw).map((row) => ({
    userId: row.name,
    userName: row.name,
    rank: row.rank,
    value: row.points,
    rankChange: row.change,
    avatarUrl: row.avatarUrl ?? null,
    wins: row.wins,
    ties: row.ties,
    losses: row.losses,
    lastPlayedAt: row.lastPlayedAt,
  }))
}

export function toPodiumRankings(raw: unknown): LeaderboardRanking[] {
  return toRows(raw)
    .slice(0, 3)
    .map((row) => ({
      userId: row.name,
      userName: row.name,
      rank: row.rank,
      value: row.points,
      avatarUrl: row.avatarUrl ?? null,
    }))
}
