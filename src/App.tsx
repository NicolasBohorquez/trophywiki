import { useEffect, useRef } from "react"

import { mount } from "@/mount"
import {
  milestoneExample,
  milestoneGridExample,
  pointsBadgeExample,
  pointsChartExample,
  rankingsExample,
  streakBadgeExample,
  streakCardExample,
} from "@/examples"

/**
 * Dev-only preview (`npm run dev`). Renders plain marker divs exactly as
 * MediaWiki would after parsing wikitext, then calls the real `mount()`
 * pipeline on them — so this exercises the same code path that will run on
 * the wiki, inside a mock Bootstrap 5 page shell to sanity-check that
 * nothing leaks outside `.trophy-root`.
 */
function Widget({
  component,
  id,
  data,
}: {
  component: string
  id: string
  data: unknown
}) {
  return (
    <>
      <div className="trophy-widget" data-component={component} data-source={id} />
      <pre className="trophy-data" id={id} style={{ display: "none" }}>
        {JSON.stringify(data)}
      </pre>
    </>
  )
}

function App() {
  const containerRef = useRef<HTMLDivElement>(null)

  useEffect(() => {
    if (containerRef.current) mount(containerRef.current)
  }, [])

  return (
    <div ref={containerRef}>
      <nav className="navbar navbar-expand bg-body-tertiary border-bottom mb-4">
        <div className="container">
          <span className="navbar-brand">Padel Wiki (Tweeki mock)</span>
        </div>
      </nav>

      <div className="container">
        <div className="card mb-4">
          <div className="card-body">
            <h5 className="card-title">Bootstrap card (untouched)</h5>
            <p className="card-text">
              This Bootstrap card should look completely normal — no Tailwind
              reset, no font/spacing changes — proving the widgets below are
              isolated under <code>.trophy-root</code>.
            </p>
            <button type="button" className="btn btn-primary">
              Bootstrap button
            </button>
          </div>
        </div>

        <h2>Leaderboard</h2>
        <div className="d-flex flex-wrap gap-4 mb-4">
          <Widget component="leaderboard-rankings" id="rankings-1" data={rankingsExample} />
          <Widget component="leaderboard-podium" id="podium-1" data={rankingsExample} />
        </div>

        <h2>Points</h2>
        <div className="d-flex flex-wrap gap-4 mb-4">
          <Widget component="points-badge" id="points-badge-1" data={pointsBadgeExample} />
          <div style={{ width: 420 }}>
            <Widget component="points-chart" id="points-chart-1" data={pointsChartExample} />
          </div>
        </div>

        <h2>Streaks</h2>
        <div className="d-flex flex-wrap gap-4 mb-4">
          <Widget component="streak-badge" id="streak-badge-1" data={streakBadgeExample} />
          <Widget component="streak-card" id="streak-card-1" data={streakCardExample} />
        </div>

        <h2>Milestones</h2>
        <div className="d-flex flex-wrap gap-4 mb-4">
          <Widget component="milestone-badge" id="milestone-badge-1" data={milestoneExample} />
          <div style={{ width: 480 }}>
            <Widget component="milestone-grid" id="milestone-grid-1" data={milestoneGridExample} />
          </div>
        </div>
      </div>
    </div>
  )
}

export default App
