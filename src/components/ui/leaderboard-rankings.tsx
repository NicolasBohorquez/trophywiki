"use client"

import * as React from "react"
import {
  ChevronLeft,
  ChevronRight,
  Crown,
  EllipsisIcon,
  TrendingDown,
  TrendingUp,
} from "lucide-react"

import { cn } from "@/lib/utils"
import { Button } from "@/components/ui/button"

interface LeaderboardRankingItem {
  userId: string
  userName: string | null
  rank: number
  value: number
  byline?: string | null
  avatarUrl?: string | null
  rankChange?: number
  displayed?: boolean
  /** Win/tie/loss record. When any row provides these, the stats + win-rate
   * + last-played columns are shown for the whole table. */
  wins?: number
  ties?: number
  losses?: number
  /** ISO date (YYYY-MM-DD) of the most recent match. */
  lastPlayedAt?: string | null
}

interface LeaderboardRankingsProps extends React.HTMLAttributes<HTMLDivElement> {
  rankings: LeaderboardRankingItem[]
  onUserClick?: (ranking: LeaderboardRankingItem) => void
  currentUserId?: string
  showPagination?: boolean
  defaultPageSize?: 10 | 25 | 50 | 100
}

const crownColorMap = {
  1: "text-rank-1",
  2: "text-rank-2",
  3: "text-rank-3",
} as const

const pageSizeOptions = [10, 25, 50, 100] as const

type LeaderboardRow =
  | { type: "ranking"; ranking: LeaderboardRankingItem; displayRank: number }
  | { type: "ellipsis"; key: string }

function formatLeaderboardValue(value: number) {
  if (value >= 1000000) return `${(value / 1000000).toFixed(1)}m`
  if (value >= 1000) return `${(value / 1000).toFixed(1)}k`
  return value.toLocaleString()
}

function formatWinRate(wins: number, ties: number, losses: number) {
  const played = wins + ties + losses
  if (played === 0) return "—"
  return `${Math.round((wins / played) * 100)}%`
}

/** Standard competition ranking (SQL `RANK() OVER (ORDER BY value DESC)`):
 * a row's rank is 1 + how many rows have a strictly greater `value`, so
 * rows tied on `value` always share a rank and the next distinct value
 * resumes at its position (1, 1, 3, 4 — not 1, 1, 2, 3). Computed from the
 * `value` distribution alone, independent of how `rankings` happens to be
 * ordered (display order may use extra tiebreakers `value` doesn't know
 * about, e.g. games difference — those still sort tied rows sensibly,
 * they just don't affect the shared rank number). */
function computeStandardRanks(rankings: LeaderboardRankingItem[]): number[] {
  return rankings.map(
    (item) =>
      rankings.filter((other) => other.value > item.value).length + 1
  )
}

function formatLastPlayed(iso: string | null | undefined) {
  if (!iso) return "—"
  const date = new Date(`${iso}T00:00:00Z`)
  if (Number.isNaN(date.getTime())) return "—"
  return date.toLocaleDateString("es", {
    day: "2-digit",
    month: "2-digit",
    year: "2-digit",
    timeZone: "UTC",
  })
}

// Shared between the header and every row so columns always line up.
// Falls back to a simpler 3-column layout when no row carries W/T/L stats.
const GRID_WITH_STATS =
  "grid grid-cols-[4rem_minmax(0,1fr)_2.5rem_2.5rem_2.5rem_3.5rem_4.5rem_5rem]"
const GRID_COMPACT = "grid grid-cols-[4rem_minmax(0,1fr)_5rem]"

const LeaderboardRankings = React.forwardRef<
  HTMLDivElement,
  LeaderboardRankingsProps
>(
  (
    {
      className,
      rankings,
      onUserClick,
      currentUserId,
      showPagination = false,
      defaultPageSize = 10,
      ...props
    },
    ref
  ) => {
    const [pageSize, setPageSize] = React.useState<10 | 25 | 50 | 100>(
      defaultPageSize
    )
    const [currentPage, setCurrentPage] = React.useState(1)

    const totalPages = Math.max(1, Math.ceil(rankings.length / pageSize))

    React.useEffect(() => {
      setCurrentPage(1)
    }, [pageSize])

    React.useEffect(() => {
      if (currentPage > totalPages) {
        setCurrentPage(totalPages)
      }
    }, [currentPage, totalPages])

    const pageOffset = showPagination ? (currentPage - 1) * pageSize : 0
    const pagedRankings = showPagination
      ? rankings.slice(pageOffset, pageOffset + pageSize)
      : rankings

    const hasStats = rankings.some((r) => typeof r.wins === "number")
    const gridClass = hasStats ? GRID_WITH_STATS : GRID_COMPACT

    const standardRanks = React.useMemo(
      () => computeStandardRanks(rankings),
      [rankings]
    )

    const rows = React.useMemo<LeaderboardRow[]>(() => {
      const nextRows: LeaderboardRow[] = []
      let hiddenRunCount = 0

      pagedRankings.forEach((ranking, index) => {
        const isDisplayed = ranking.displayed !== false
        if (!isDisplayed) {
          hiddenRunCount += 1
          return
        }

        if (hiddenRunCount > 0) {
          nextRows.push({ type: "ellipsis", key: `ellipsis-${index}` })
          hiddenRunCount = 0
        }

        nextRows.push({
          type: "ranking",
          ranking,
          displayRank: standardRanks[pageOffset + index],
        })
      })

      if (hiddenRunCount > 0) {
        nextRows.push({ type: "ellipsis", key: "ellipsis-tail" })
      }

      return nextRows
    }, [pagedRankings, standardRanks, pageOffset])

    return (
      <div
        ref={ref}
        className={cn("bg-card w-full rounded-xl border", className)}
        {...props}
      >
        {hasStats ? (
          <div
            className={cn(
              gridClass,
              "text-muted-foreground items-center gap-2 border-b px-4 py-2 text-xs font-medium"
            )}
          >
            <span />
            <span />
            <span className="text-right" title="Ganados">
              G
            </span>
            <span className="text-right" title="Empatados">
              E
            </span>
            <span className="text-right" title="Perdidos">
              P
            </span>
            <span className="text-right" title="Porcentaje de victorias">
              Rate
            </span>
            <span className="text-right" title="Última fecha jugada">
              Última
            </span>
            <span className="text-right">Puntos</span>
          </div>
        ) : null}

        <div
          role="list"
          aria-label="Leaderboard rankings"
          className="divide-border divide-y"
        >
          {rows.map((row) => {
            if (row.type === "ellipsis") {
              return (
                <div
                  key={row.key}
                  role="listitem"
                  aria-label="Collapsed leaderboard rows"
                  className="text-muted-foreground flex items-center justify-center px-4 py-2"
                >
                  <EllipsisIcon className="h-5 w-5" />
                </div>
              )
            }

            const ranking = row.ranking
            const displayRank = row.displayRank
            const displayName =
              ranking.userName || `User ${ranking.userId.slice(0, 6)}`
            const showCrown = displayRank <= 3
            const crownColor = crownColorMap[displayRank as 1 | 2 | 3]
            const isCurrentUser = currentUserId === ranking.userId
            const wins = ranking.wins ?? 0
            const ties = ranking.ties ?? 0
            const losses = ranking.losses ?? 0

            return (
              <div
                key={ranking.userId}
                role="listitem"
                tabIndex={onUserClick ? 0 : undefined}
                onClick={() => onUserClick?.(ranking)}
                onKeyDown={
                  onUserClick
                    ? (e) => {
                        if (e.key === "Enter" || e.key === " ") {
                          e.preventDefault()
                          onUserClick(ranking)
                        }
                      }
                    : undefined
                }
                className={cn(
                  gridClass,
                  "items-center gap-2 px-4 py-2",
                  isCurrentUser &&
                    "border-primary bg-muted rounded-md border-2",
                  onUserClick &&
                    "hover:bg-muted/40 cursor-pointer transition-colors"
                )}
              >
                <div className="flex items-center gap-1">
                  <span className="text-sm font-semibold tabular-nums">
                    {displayRank}
                  </span>
                  {showCrown ? (
                    <Crown
                      className={cn("h-5 w-5 shrink-0", crownColor)}
                      aria-hidden="true"
                    />
                  ) : null}
                </div>

                <div className="flex min-w-0 items-center gap-2">
                  {ranking.avatarUrl ? (
                    <img
                      src={ranking.avatarUrl}
                      alt={`${displayName} avatar`}
                      className="h-10 w-10 shrink-0 rounded-full object-cover"
                    />
                  ) : (
                    <div className="bg-muted text-muted-foreground flex h-10 w-10 shrink-0 items-center justify-center rounded-full text-sm font-medium">
                      {(ranking.userName ?? ranking.userId)
                        .charAt(0)
                        .toUpperCase()}
                    </div>
                  )}

                  <div className="min-w-0 flex-1">
                    <p className="text-foreground truncate font-medium">
                      {displayName}
                    </p>
                    {ranking.byline ? (
                      <p className="text-muted-foreground truncate text-sm">
                        {ranking.byline}
                      </p>
                    ) : null}
                  </div>
                </div>

                {hasStats ? (
                  <>
                    <span className="text-right text-sm tabular-nums">
                      {wins}
                    </span>
                    <span className="text-right text-sm tabular-nums">
                      {ties}
                    </span>
                    <span className="text-right text-sm tabular-nums">
                      {losses}
                    </span>
                    <span className="text-muted-foreground text-right text-sm tabular-nums">
                      {formatWinRate(wins, ties, losses)}
                    </span>
                    <span className="text-muted-foreground text-right text-sm tabular-nums">
                      {formatLastPlayed(ranking.lastPlayedAt)}
                    </span>
                  </>
                ) : null}

                <div className="flex items-center justify-end gap-2 text-right">
                  {typeof ranking.rankChange === "number" &&
                  ranking.rankChange !== 0 ? (
                    <p
                      className={cn(
                        "inline-flex items-center gap-1 text-xs font-medium",
                        ranking.rankChange > 0
                          ? "text-success-600"
                          : "text-red-600"
                      )}
                    >
                      {ranking.rankChange > 0 ? (
                        <TrendingUp
                          className="h-3.5 w-3.5"
                          aria-hidden="true"
                        />
                      ) : (
                        <TrendingDown
                          className="h-3.5 w-3.5"
                          aria-hidden="true"
                        />
                      )}
                      {Math.abs(ranking.rankChange)}
                    </p>
                  ) : null}
                  <p className="leading-none font-semibold tabular-nums">
                    {formatLeaderboardValue(ranking.value)}
                  </p>
                </div>
              </div>
            )
          })}
        </div>

        {showPagination ? (
          <div className="flex items-center justify-between gap-3 border-t px-4 py-2">
            <div className="flex items-center gap-2">
              <label
                htmlFor="leaderboard-page-size"
                className="text-muted-foreground text-sm"
              >
                Show
              </label>
              <select
                id="leaderboard-page-size"
                value={pageSize}
                onChange={(e) =>
                  setPageSize(Number(e.target.value) as 10 | 25 | 50 | 100)
                }
                className="bg-background text-muted-foreground rounded-md border px-2 py-1 text-sm"
              >
                {pageSizeOptions.map((option) => (
                  <option key={option} value={option}>
                    {option}
                  </option>
                ))}
              </select>
            </div>

            <div className="flex items-center gap-2">
              <Button
                variant="ghost"
                size="icon"
                onClick={() => setCurrentPage((p) => Math.max(1, p - 1))}
                disabled={currentPage === 1}
                className="hover:bg-muted rounded-md border p-1.5 transition-colors disabled:cursor-not-allowed disabled:opacity-50"
              >
                <ChevronLeft className="h-4 w-4" />
              </Button>

              <span className="text-muted-foreground text-sm">
                Page {currentPage} of {totalPages}
              </span>
              <Button
                variant="ghost"
                size="icon"
                aria-label="Next page"
                onClick={() =>
                  setCurrentPage((p) => Math.min(totalPages, p + 1))
                }
                disabled={currentPage === totalPages}
                className="hover:bg-muted rounded-md border p-1.5 transition-colors disabled:cursor-not-allowed disabled:opacity-50"
              >
                <ChevronRight className="h-4 w-4" />
              </Button>
            </div>
          </div>
        ) : null}
      </div>
    )
  }
)

LeaderboardRankings.displayName = "LeaderboardRankings"

export { LeaderboardRankings }
export type { LeaderboardRankingItem, LeaderboardRankingsProps }
