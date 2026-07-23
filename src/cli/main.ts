// CLI entry — the tracer-bullet loop: draft a squad → simulate → verdict.
//
// Run:  bun run src/main.ts                → interactive draft across the eras
// With an explicit squad (exactly 8 names, quote spaces) you skip the draft:
//   bun run src/main.ts "Eddy Merckx" "Tadej Pogačar" ... (8 total)

import { Console, Effect } from "effect"
import { loadRiders, loadStages, loadTeams } from "./data"
import type { Rider, Team } from "../engine/domain"
import {
  ALL_ROLES,
  applyPick,
  availablePicks,
  type DraftError,
  type DraftState,
  drawPickableTeam,
  emptyDraft,
  isComplete,
} from "../engine/draft"
import { buildField, pickTeam, simulateRace } from "../engine/sim"

// Peloton size: this many real historical teams (~160 riders) sampled across the
// eras become the field your leader must beat — a full Tour-sized GC, not one rival.
const FIELD_TEAMS = 20

// How many times the user may skip a drawn team and draw another during a draft.
const REROLLS = 2

/** Seconds → "m'ss"" / "ss"" display. */
const fmt = (sec: number): string => {
  if (!Number.isFinite(sec)) return "∞" // e.g. an Infinity margin against an empty peloton
  const s = Math.round(Math.abs(sec))
  const mm = Math.floor(s / 60)
  return mm > 0 ? `${mm}'${String(s % 60).padStart(2, "0")}"` : `${s}"`
}

/** The real team + edition a rider rode for (falls back to decade for seed riders). */
const teamLabel = (r: Rider): string => (r.team ? `${r.team} (${r.year})` : `(${r.decade})`)

/** The current squad as an 8-slot roster: filled roles show the rider, empty ones a dash. */
const renderSquad = (state: DraftState): string => {
  const byRole = new Map(state.squad.map((r) => [r.role, r]))
  return ALL_ROLES.map((role) => {
    const r = byRole.get(role)
    return r ? `   ✓ ${role.padEnd(11)} ${r.name} — ${teamLabel(r)}` : `   · ${role.padEnd(11)} —`
  }).join("\n")
}

// ── Interactive draft (the only impure edge; the engine in draft.ts is pure) ──

const ask = (q: string): Effect.Effect<string | null> => Effect.sync(() => prompt(q))

/**
 * Read a draft choice: a 1-based pick index, or "reroll" when the user enters 'r'
 * and rerolls remain. Loops on bad input; auto-picks first on EOF (non-interactive runs).
 */
const readChoice = (max: number, rerolls: number): Effect.Effect<number | "reroll"> =>
  Effect.gen(function* () {
    while (true) {
      const rr = rerolls > 0 ? ` or 'r' to reroll (${rerolls} left)` : ""
      const raw = yield* ask(`  your pick (1–${max}${rr}): `)
      if (raw === null) return 0
      const s = raw.trim().toLowerCase()
      if (s === "r" && rerolls > 0) return "reroll"
      const n = Number(s)
      if (Number.isInteger(n) && n >= 1 && n <= max) return n - 1
      yield* Console.log(`  ↳ enter a number in range${rerolls > 0 ? " or 'r' to reroll" : ""}`)
    }
  })

const runDraft = (teams: ReadonlyArray<Team>): Effect.Effect<ReadonlyArray<Rider>, DraftError> =>
  Effect.gen(function* () {
    let state = emptyDraft
    let rerolls = REROLLS
    yield* Console.log(
      `\n🎲 DRAFT — pick one rider per team to build an 8-role squad across the eras (${REROLLS} rerolls)`,
    )
    while (!isComplete(state)) {
      yield* Console.log(`\n📋 your squad (${state.squad.length}/${ALL_ROLES.length}):`)
      yield* Console.log(renderSquad(state))
      const team = drawPickableTeam(teams, state, Math.random)
      if (team === null) {
        yield* Console.log("\n⚠ pool exhausted — could not fill every role")
        break
      }
      const picks = availablePicks(team, state)
      yield* Console.log(`\n── pick from ${team.name} (${team.year})${team.type ? " · " + team.type : ""}`)
      yield* Console.log(
        picks
          .map(
            (r, i) =>
              `   ${String(i + 1).padStart(2)}. ${r.name.padEnd(22)} [${r.role}]  gc${r.gc} cl${r.climb} tt${r.tt} sp${r.sprint} hi${r.hills} od${r.oneday}`,
          )
          .join("\n"),
      )
      const choice = yield* readChoice(picks.length, rerolls)
      if (choice === "reroll") {
        rerolls--
        yield* Console.log(`   ↻ rerolled — drawing another team (${rerolls} left)`)
        continue
      }
      const chosen = picks[choice]!
      state = yield* applyPick(state, chosen)
      yield* Console.log(`   ✓ ${chosen.name} — ${chosen.role} locked (${state.squad.length}/8)`)
    }
    return state.squad
  })

// ── Program ───────────────────────────────────────────────────────────────────

const program = Effect.gen(function* () {
  const stages = yield* loadStages
  const args = process.argv.slice(2)
  const pool = yield* loadTeams

  const squad =
    args.length === 8 ? yield* pickTeam(yield* loadRiders, args) : yield* runDraft(pool)

  if (squad.length === 0) return // draft aborted before any pick

  const field = buildField(pool, squad.map((r) => r.name), FIELD_TEAMS, Math.random)
  const result = simulateRace(squad, stages, field, Math.random)

  const board = result.standings
  const total = board.length
  const winnerLoss = board[0]!.totalLoss
  const leaderRank = board.indexOf(result.teamBest) + 1

  yield* Console.log(`\n🟡 maillotjaune — Tour de France 2026 sim`)
  yield* Console.log(
    `   ${stages.length} stages · ${total} riders (you + a ${total - squad.length}-rider peloton across the eras)\n`,
  )
  yield* Console.log(`Final GC:`)

  const TOP = 12
  let pos = 1
  for (const st of board.slice(0, TOP)) {
    const tag = st === result.teamBest ? "  ← your leader" : st.own ? "  ← you" : ""
    const gap = pos === 1 ? "—" : `+${fmt(st.totalLoss - winnerLoss)}`
    const jersey = pos === 1 ? "🟡" : "  "
    yield* Console.log(
      `  ${jersey} ${String(pos).padStart(3)}. ${st.rider.name} — ${teamLabel(st.rider)}  ${gap}${tag}`,
    )
    pos++
  }
  if (leaderRank > TOP) {
    yield* Console.log(`       …`)
    yield* Console.log(
      `   ${String(leaderRank).padStart(3)}. ${result.teamBest.rider.name} — ${teamLabel(result.teamBest.rider)}  +${fmt(result.teamBest.totalLoss - winnerLoss)}  ← your leader`,
    )
  }

  yield* Console.log("")
  if (!Number.isFinite(result.marginSec)) {
    // Empty peloton (unreachable with the real dataset, but buildField can return
    // no riders): fieldBest is Infinity, so skip the margin maths and its NaN.
    yield* Console.log(
      `🏁 Solo — no peloton to race; ${result.teamBest.rider.name} took an uncontested yellow`,
    )
  } else if (result.wonYellow) {
    yield* Console.log(
      `🏆 MAILLOT JAUNE — ${result.teamBest.rider.name} wins by ${fmt(result.marginSec)} (1st of ${total})`,
    )
  } else {
    yield* Console.log(
      `❌ No yellow — ${result.teamBest.rider.name} is #${leaderRank} of ${total}, ${fmt(result.marginSec)} behind the leader`,
    )
  }
  yield* Console.log("")
})

Effect.runPromise(
  program.pipe(
    Effect.catchTags({
      DataLoadError: (e) => Console.error(`✗ data load failed (${e.file}): ${e.reason}`),
      TeamSelectError: (e) => Console.error(`✗ unknown rider(s): ${e.missing.join(", ")}`),
      DraftError: (e) => Console.error(`✗ invalid pick (${e.reason}): ${e.rider}`),
    }),
  ),
)
