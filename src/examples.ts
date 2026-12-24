/** Example data for the dev preview (App.tsx) — mirrors the JSON wiki authors would write. */

export const rankingsExample = [
  {
    rank: 1,
    name: "Ana Gómez",
    points: 1420,
    change: 1,
    wins: 14,
    ties: 0,
    losses: 21,
    lastPlayedAt: "2026-12-15",
  },
  {
    rank: 2,
    name: "Luis Pérez",
    points: 1310,
    change: -1,
    wins: 21,
    ties: 1,
    losses: 15,
    lastPlayedAt: "2026-12-20",
  },
  {
    rank: 3,
    name: "Marta Ruiz",
    points: 1255,
    change: 0,
    wins: 16,
    ties: 0,
    losses: 8,
    lastPlayedAt: "2026-11-30",
  },
  {
    rank: 4,
    name: "Jon Etxe",
    points: 1180,
    change: 2,
    wins: 12,
    ties: 2,
    losses: 5,
    lastPlayedAt: "2026-12-10",
  },
  {
    rank: 1000,
    name: "Carla Soto",
    points: 1090,
    change: -1,
    wins: 13,
    ties: 2,
    losses: 7,
    lastPlayedAt: "2026-10-02",
  },
]

export const pointsBadgeExample = { name: "Ana Gómez", total: 1420 }

export const pointsChartExample = [
  { date: "2026-10-01", total: 900, change: 0 },
  { date: "2026-11-01", total: 1120, change: 220 },
  { date: "2026-12-01", total: 1420, change: 300 },
]

export const streakBadgeExample = { length: 6, frequency: "weekly" as const }

export const streakCardExample = {
  currentStreak: 6,
  longestStreak: 11,
  total: 23,
  periods: [
    { start: "2026-11-01", end: "2026-11-21" },
    { start: "2026-11-29", end: "2026-12-23" },
  ],
}

export const milestoneExample = {
  id: "ten-wins",
  name: "10 victorias",
  trigger: "metric" as const,
  progress: 100,
  achievedAt: "2026-11-15",
}

export const milestoneGridExample = [
  milestoneExample,
  {
    id: "first-tournament",
    name: "Primer torneo ganado",
    trigger: "metric" as const,
    progress: 100,
    achievedAt: "2026-09-02",
  },
  {
    id: "thirty-wins",
    name: "30 victorias",
    trigger: "metric" as const,
    progress: 60,
    achievedAt: null,
  },
]
