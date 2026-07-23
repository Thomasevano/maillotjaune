import { useMemo, useState } from "react"
import type { Rider } from "../../engine/domain"
import { buildField, type RiderResult, routeTimeSec, simulateRace } from "../../engine/sim"
import { STAGES, TEAMS } from "../data"
import { fmt, fmtClock, teamLabel } from "../format"

// Peloton size: this many real historical teams (~160 riders) across the eras
// become the field your leader must beat — a full Tour-sized GC (matches CLI).
const FIELD_TEAMS = 20

// The sim models only GC time GAPS, not full elapsed time. routeTimeSec turns
// the real 2026 stage distances into a baseline finishing time; a rider's clock
// is that baseline plus their simulated loss, so it comes straight from the data.
const ROUTE_TIME_SEC = routeTimeSec(STAGES)

/**
 * Runs the pure race sim (../engine/sim) for the drafted squad against a fresh
 * peloton and renders the full final GC board + verdict. "Re-race" reshuffles
 * the field and re-rolls stage noise (a new `seed`); "New draft" restarts.
 */
export function ResultScreen({
  squad,
  onRestart,
}: {
  squad: ReadonlyArray<Rider>
  onRestart: () => void
}) {
  const [seed, setSeed] = useState(0)

  const result = useMemo(() => {
    void seed // re-run when the user asks for a fresh race
    const field = buildField(TEAMS, squad.map((r) => r.name), FIELD_TEAMS, Math.random)
    return simulateRace(squad, STAGES, field, Math.random)
  }, [squad, seed])

  const board = result.standings
  const total = board.length
  const winnerLoss = board[0]!.totalLoss
  const leaderRank = board.indexOf(result.teamBest) + 1

  // Your drafted riders with their GC positions, for the condensed side board.
  const squadBoard = board
    .map((st, i) => ({ st, pos: i + 1 }))
    .filter((x) => x.st.own)

  const verdict = !Number.isFinite(result.marginSec)
    ? { icon: "🏁", tone: "text-neutral-200", text: `Solo — ${result.teamBest.rider.name} took an uncontested yellow` }
    : result.wonYellow
      ? {
          icon: "🏆",
          tone: "text-jaune",
          text: `MAILLOT JAUNE — ${result.teamBest.rider.name} wins by ${fmt(result.marginSec)} (1st of ${total})`,
        }
      : {
          icon: "❌",
          tone: "text-red-300",
          text: `No yellow — ${result.teamBest.rider.name} is #${leaderRank} of ${total}, ${fmt(result.marginSec)} behind`,
        }

  return (
    <div className="space-y-6">
      <div className={`rounded-lg border border-neutral-800 bg-neutral-900/60 p-5 text-lg font-semibold ${verdict.tone}`}>
        <span className="mr-2">{verdict.icon}</span>
        {verdict.text}
      </div>

      <p className="text-sm text-neutral-400">
        {STAGES.length} stages · {total} riders (you + a {total - squad.length}-rider peloton across the eras)
      </p>

      <div className="grid gap-6 lg:grid-cols-[1fr_20rem]">
        {/* Condensed squad board — first on mobile, right column on desktop. */}
        <div className="lg:order-2">
          <div className="rounded-lg border border-neutral-800 bg-neutral-900/50 p-4 lg:sticky lg:top-4">
            <h2 className="mb-3 text-sm font-semibold uppercase tracking-wide text-neutral-400">
              Your squad
            </h2>
            <ul className="space-y-1">
              {squadBoard.map(({ st, pos }) => {
                const isLeader = st === result.teamBest
                return (
                  <li
                    key={st.rider.name}
                    className={`flex items-baseline gap-2 rounded px-2 py-1 text-sm ${
                      isLeader ? "bg-jaune/15" : "bg-jaune/[0.06]"
                    }`}
                  >
                    <span className="w-8 shrink-0 text-right font-mono tabular-nums text-jaune">
                      {pos}
                    </span>
                    <span className="truncate">{st.rider.name}</span>
                    <span className="ml-auto shrink-0 font-mono tabular-nums text-neutral-400">
                      {pos === 1 ? fmtClock(ROUTE_TIME_SEC + st.totalLoss) : `+${fmt(st.totalLoss - winnerLoss)}`}
                    </span>
                  </li>
                )
              })}
            </ul>
          </div>
        </div>

        {/* Full leaderboard — every rider in the race. */}
        <div className="min-w-0 lg:order-1">
          <div className="overflow-hidden rounded-lg border border-neutral-800">
            <table className="w-full text-sm">
              <thead className="bg-neutral-900 text-left text-xs uppercase tracking-wide text-neutral-400">
                <tr>
                  <th scope="col" className="w-14 px-3 py-2 text-right">#</th>
                  <th scope="col" className="px-3 py-2">Rider</th>
                  <th scope="col" className="px-3 py-2">Team</th>
                  <th scope="col" className="px-3 py-2 text-right">Time</th>
                </tr>
              </thead>
              <tbody>
                {board.map((st, i) => (
                  <Row
                    key={st.rider.name}
                    pos={i + 1}
                    loss={st.totalLoss}
                    winnerLoss={winnerLoss}
                    name={st.rider.name}
                    team={teamLabel(st.rider)}
                    isLeader={st === result.teamBest}
                    own={st.own}
                  />
                ))}
              </tbody>
            </table>
          </div>
        </div>
      </div>

      <div className="flex gap-3">
        <button
          type="button"
          onClick={() => setSeed((s) => s + 1)}
          className="rounded-md border border-neutral-700 px-4 py-2.5 text-sm font-medium transition hover:border-jaune hover:text-jaune"
        >
          ↻ Re-race
        </button>
        <button
          type="button"
          onClick={onRestart}
          className="rounded-md bg-jaune px-4 py-2.5 text-sm font-semibold text-neutral-950 transition hover:bg-jaune/90"
        >
          New draft
        </button>
      </div>
    </div>
  )
}

function Row({
  pos,
  loss,
  winnerLoss,
  name,
  team,
  isLeader,
  own,
}: {
  pos: number
  loss: number
  winnerLoss: number
  name: string
  team: string
  isLeader: boolean
  own: boolean
}) {
  // The winner's clock is the route baseline plus their own loss; others a gap.
  const time = pos === 1 ? fmtClock(ROUTE_TIME_SEC + loss) : `+${fmt(loss - winnerLoss)}`
  const tag = isLeader ? "← your leader" : own ? "← you" : ""
  return (
    <tr
      className={`border-t border-neutral-800/70 ${
        isLeader ? "bg-jaune/15" : own ? "bg-jaune/[0.06]" : ""
      }`}
    >
      <td className="px-3 py-2 text-right font-mono tabular-nums text-neutral-400">
        {pos === 1 ? "🟡" : pos}
      </td>
      <td className="px-3 py-2">
        {name}
        {tag && <span className="ml-2 text-xs text-jaune">{tag}</span>}
      </td>
      <td className="px-3 py-2 text-neutral-400">{team}</td>
      <td className="whitespace-nowrap px-3 py-2 text-right font-mono tabular-nums">{time}</td>
    </tr>
  )
}
