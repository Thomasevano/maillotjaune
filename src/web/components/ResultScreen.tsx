import { useMemo, useState } from "react"
import type { Rider } from "../../engine/domain"
import { buildField, simulateRace } from "../../engine/sim"
import { STAGES, TEAMS } from "../data"
import { fmt, teamLabel } from "../format"

// Peloton size: this many real historical teams (~160 riders) across the eras
// become the field your leader must beat — a full Tour-sized GC (matches CLI).
const FIELD_TEAMS = 20
const TOP = 12

/**
 * Runs the pure race sim (../engine/sim) for the drafted squad against a fresh
 * peloton and renders the final GC board + verdict. "Re-race" reshuffles the
 * field and re-rolls stage noise (a new `seed`); "New draft" restarts.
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
  const leaderInTop = leaderRank <= TOP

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

  const shown = board.slice(0, TOP)

  return (
    <div className="space-y-6">
      <div className={`rounded-lg border border-neutral-800 bg-neutral-900/60 p-5 text-lg font-semibold ${verdict.tone}`}>
        <span className="mr-2">{verdict.icon}</span>
        {verdict.text}
      </div>

      <p className="text-sm text-neutral-500">
        {STAGES.length} stages · {total} riders (you + a {total - squad.length}-rider peloton across the eras)
      </p>

      <div className="overflow-hidden rounded-lg border border-neutral-800">
        <table className="w-full text-sm">
          <thead className="bg-neutral-900 text-left text-xs uppercase tracking-wide text-neutral-500">
            <tr>
              <th className="w-14 px-3 py-2 text-right">#</th>
              <th className="px-3 py-2">Rider</th>
              <th className="px-3 py-2">Team</th>
              <th className="px-3 py-2 text-right">Gap</th>
            </tr>
          </thead>
          <tbody>
            {shown.map((st, i) => (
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
            {!leaderInTop && (
              <>
                <tr>
                  <td colSpan={4} className="px-3 py-1 text-center text-neutral-600">
                    …
                  </td>
                </tr>
                <Row
                  pos={leaderRank}
                  loss={result.teamBest.totalLoss}
                  winnerLoss={winnerLoss}
                  name={result.teamBest.rider.name}
                  team={teamLabel(result.teamBest.rider)}
                  isLeader
                  own
                />
              </>
            )}
          </tbody>
        </table>
      </div>

      <div className="flex gap-3">
        <button
          type="button"
          onClick={() => setSeed((s) => s + 1)}
          className="rounded-md border border-neutral-700 px-4 py-2 text-sm font-medium transition hover:border-jaune hover:text-jaune"
        >
          ↻ Re-race
        </button>
        <button
          type="button"
          onClick={onRestart}
          className="rounded-md bg-jaune px-4 py-2 text-sm font-semibold text-neutral-950 transition hover:bg-jaune/90"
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
  const gap = pos === 1 ? "—" : `+${fmt(loss - winnerLoss)}`
  const tag = isLeader ? "← your leader" : own ? "← you" : ""
  return (
    <tr
      className={`border-t border-neutral-800/70 ${
        isLeader ? "bg-jaune/10" : own ? "bg-neutral-800/30" : ""
      }`}
    >
      <td className="px-3 py-2 text-right font-mono tabular-nums text-neutral-400">
        {pos === 1 ? "🟡" : pos}
      </td>
      <td className="px-3 py-2">
        {name}
        {tag && <span className="ml-2 text-xs text-jaune">{tag}</span>}
      </td>
      <td className="px-3 py-2 text-neutral-500">{team}</td>
      <td className="px-3 py-2 text-right font-mono tabular-nums">{gap}</td>
    </tr>
  )
}
