import * as React from "react"

import { LeaderboardRankings } from "@/components/ui/leaderboard-rankings"
import { LeaderboardPodium } from "@/components/ui/leaderboard-podium"
import { PointsBadge } from "@/components/ui/points-badge"
import { PointsChart } from "@/components/ui/points-chart"
import { StreakBadge } from "@/components/ui/streak-badge"
import { StreakCard } from "@/components/ui/streak-card"
import { MilestoneBadge } from "@/components/ui/milestone-badge"
import { MilestoneGrid } from "@/components/ui/milestone-grid"

import { toPodiumRankings, toRankingItems } from "@/adapters/leaderboard"
import { toPointsBadgeProps, toPointsChartData } from "@/adapters/points"
import { toStreakBadgeProps, toStreakCardProps } from "@/adapters/streaks"
import { toMilestoneBadge, toMilestoneGridItems } from "@/adapters/milestones"

/**
 * data-component values authors write in wikitext, mapped to a render
 * function that turns the parsed JSON data block into the matching Trophy
 * UI component.
 */
export const componentRegistry: Record<
  string,
  (data: unknown) => React.ReactElement
> = {
  "leaderboard-rankings": (data) =>
    React.createElement(LeaderboardRankings, {
      rankings: toRankingItems(data),
    }),
  "leaderboard-podium": (data) =>
    React.createElement(LeaderboardPodium, {
      rankings: toPodiumRankings(data),
    }),
  "points-badge": (data) =>
    React.createElement(PointsBadge, toPointsBadgeProps(data)),
  "points-chart": (data) =>
    React.createElement(PointsChart, { data: toPointsChartData(data) }),
  "streak-badge": (data) =>
    React.createElement(StreakBadge, toStreakBadgeProps(data)),
  "streak-card": (data) =>
    React.createElement(StreakCard, toStreakCardProps(data)),
  "milestone-badge": (data) =>
    React.createElement(MilestoneBadge, { milestone: toMilestoneBadge(data) }),
  "milestone-grid": (data) =>
    React.createElement(MilestoneGrid, {
      milestones: toMilestoneGridItems(data),
    }),
}

export type ComponentName = keyof typeof componentRegistry
