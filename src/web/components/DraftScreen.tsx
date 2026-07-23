import { Effect } from "effect"
import { useState } from "react"
import { type Rider, signatureRating } from "../../engine/domain"
import {
  applyPick,
  availablePicks,
  type DraftState,
  drawPickableTeam,
  emptyDraft,
  isComplete,
} from "../../engine/draft"
import { TEAMS } from "../data"
import { RatingBars } from "./RatingBars"
import { Roster } from "./Roster"

// How many times the user may skip a drawn team and draw another (matches CLI).
const REROLLS = 2

const drawTeam = (s: DraftState) => drawPickableTeam(TEAMS, s, Math.random)

/**
 * Interactive draft: the game draws a real historical team, you pick one rider,
 * that rider's role locks, and every later pick must be a new role — until all 8
 * roles are filled. The engine (../engine/draft) is pure and shared with the CLI;
 * this component is only the impure UI edge, with Math.random as the Rng.
 */
export function DraftScreen({ onComplete }: { onComplete: (squad: ReadonlyArray<Rider>) => void }) {
  const [state, setState] = useState<DraftState>(emptyDraft)
  const [rerolls, setRerolls] = useState(REROLLS)
  const [team, setTeam] = useState(() => drawTeam(emptyDraft))

  const pick = (rider: Rider) => {
    // Picks come from availablePicks, so applyPick never fails here.
    const next = Effect.runSync(applyPick(state, rider))
    if (isComplete(next)) {
      onComplete(next.squad)
      return
    }
    setState(next)
    setTeam(drawTeam(next))
  }

  const reroll = () => {
    if (rerolls <= 0) return
    setRerolls((n) => n - 1)
    setTeam(drawTeam(state))
  }

  const picks = team ? availablePicks(team, state) : []

  return (
    <div className="grid gap-6 lg:grid-cols-[1fr_20rem]">
      <div>
        {team === null ? (
          <p className="rounded-lg border border-amber-800 bg-amber-950/40 p-4 text-amber-200">
            ⚠ Pool exhausted — could not fill every role.
          </p>
        ) : (
          <div className="rounded-lg border border-neutral-800 bg-neutral-900/50 p-4">
            <div className="mb-4 flex items-center justify-between">
              <h2 className="text-lg font-semibold">
                Pick from <span className="text-jaune">{team.name}</span>{" "}
                <span className="font-normal text-neutral-500">
                  ({team.year}
                  {team.type ? ` · ${team.type}` : ""})
                </span>
              </h2>
              <button
                type="button"
                onClick={reroll}
                disabled={rerolls <= 0}
                className="rounded-md border border-neutral-700 px-3 py-1.5 text-sm font-medium transition hover:enabled:border-jaune hover:enabled:text-jaune disabled:opacity-40"
              >
                ↻ Reroll ({rerolls})
              </button>
            </div>
            <ul className="grid gap-2 sm:grid-cols-2">
              {picks.map((r) => {
                const sig = signatureRating(r)
                return (
                <li key={r.name}>
                  <button
                    type="button"
                    onClick={() => pick(r)}
                    className="group flex w-full flex-col gap-2 rounded-md border border-neutral-800 bg-neutral-900 p-3 text-left transition hover:border-jaune hover:bg-neutral-800/60"
                  >
                    <div className="flex items-baseline justify-between gap-2">
                      <span className="truncate font-medium">{r.name}</span>
                      <div className="flex shrink-0 items-baseline gap-2">
                        <span className="tabular-nums text-sm font-bold text-jaune" title={`${sig.label} — the rating that defines this role`}>
                          <span className="mr-0.5 text-[9px] font-medium uppercase tracking-wide text-neutral-400">{sig.label}</span>
                          {sig.value}
                        </span>
                        <span className="rounded bg-neutral-800 px-1.5 py-0.5 text-[11px] font-medium uppercase tracking-wide text-jaune group-hover:bg-neutral-700">
                          {r.role}
                        </span>
                      </div>
                    </div>
                    <RatingBars rider={r} />
                  </button>
                </li>
                )
              })}
            </ul>
          </div>
        )}
      </div>
      <Roster squad={state.squad} />
    </div>
  )
}
