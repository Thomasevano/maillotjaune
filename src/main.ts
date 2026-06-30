// CLI entry — the tracer-bullet loop: load data → pick 8 → simulate → verdict.
//
// Run:  bun run src/main.ts
// With a custom squad (exactly 8 names, quote spaces):
//   bun run src/main.ts "Eddy Merckx" "Tadej Pogačar" ... (8 total)

import { Console, Effect } from "effect"
import { loadRiders, loadStages } from "./data"
import type { Rider } from "./domain"
import { pickTeam, simulateRace } from "./sim"

// MVP scalar adversary: one archetypal field favourite to beat.
const BENCHMARK: Rider = {
  name: "Peloton favourite",
  decade: "2020s",
  nat: "—",
  gc: 90,
  climb: 90,
  tt: 86,
  sprint: 40,
  role: "GC",
}

// Default squad across eras, used when no 8 names are passed.
const DEFAULT_TEAM = [
  "Tadej Pogačar",
  "Jonas Vingegaard",
  "Eddy Merckx",
  "Bernard Hinault",
  "Miguel Indurain",
  "Marco Pantani",
  "Fabian Cancellara",
  "Mark Cavendish",
]

/** Seconds → "m'ss"" / "ss"" display. */
const fmt = (sec: number): string => {
  const s = Math.round(Math.abs(sec))
  const mm = Math.floor(s / 60)
  return mm > 0 ? `${mm}'${String(s % 60).padStart(2, "0")}"` : `${s}"`
}

const program = Effect.gen(function* () {
  const stages = yield* loadStages
  const pool = yield* loadRiders

  const args = process.argv.slice(2)
  const names = args.length === 8 ? args : DEFAULT_TEAM
  const team = yield* pickTeam(pool, names)

  const result = simulateRace(team, stages, BENCHMARK, Math.random)

  yield* Console.log(`\n🟡 maillotjaune — Tour de France 2026 sim`)
  yield* Console.log(`   ${stages.length} stages · scalar adversary (GC ${BENCHMARK.gc})\n`)
  yield* Console.log(`Your squad — final GC:`)

  let pos = 1
  for (const st of result.standings) {
    const tag = st === result.teamBest ? "  ← your leader" : ""
    yield* Console.log(
      `  ${String(pos).padStart(2)}. ${st.rider.name} (${st.rider.decade}) +${fmt(st.totalLoss)}${tag}`,
    )
    pos++
  }

  yield* Console.log("")
  if (result.wonYellow) {
    yield* Console.log(`🏆 MAILLOT JAUNE — your leader beat the field by ${fmt(result.marginSec)}`)
  } else {
    yield* Console.log(`❌ No yellow — ${fmt(result.marginSec)} behind the field favourite`)
  }
  yield* Console.log("")
})

Effect.runPromise(
  program.pipe(
    Effect.catchTags({
      DataLoadError: (e) => Console.error(`✗ data load failed (${e.file}): ${e.reason}`),
      TeamSelectError: (e) => Console.error(`✗ unknown rider(s): ${e.missing.join(", ")}`),
    }),
  ),
)
