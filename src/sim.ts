// Stage-by-stage GC simulator (MVP v0).
//
// Core insight (from .ai/resume.md): GC time gaps open almost only on
// mountain stages and time trials. Flat/hilly = peloton together = no GC gap.
// So a rider's race is: sum of time lost on mtn + ITT stages, vs the field.
//
// The sim core is PURE. Randomness is injected via `Rng` so runs are
// reproducible in tests; Effect lives only at the I/O edges (see data.ts, main.ts).

import { Data, Effect } from "effect"
import type { Rider, Stage, Team } from "./domain"

export class TeamSelectError extends Data.TaggedError("TeamSelectError")<{
  readonly missing: ReadonlyArray<string>
}> {}

export interface RiderResult {
  readonly rider: Rider
  readonly totalLoss: number // seconds behind a virtual reference (lower = better)
  readonly own: boolean // true = your drafted squad, false = peloton
}

export interface RaceResult {
  readonly standings: ReadonlyArray<RiderResult> // your squad + peloton, ascending by loss
  readonly teamBest: RiderResult // your best-placed rider = your GC result
  readonly fieldBest: RiderResult // the peloton's best-placed rider
  readonly wonYellow: boolean
  readonly marginSec: number // fieldBest - teamBest (positive = you win the jersey)
}

// Tuning constants — rough, to be calibrated once real ratings land.
const MTN_K = 1.4
const ITT_K = 1.1
const TTT_K = 0.8

export type Rng = () => number // uniform [0, 1)

/** Approx zero-mean gaussian noise from a uniform Rng. */
const noise = (rng: Rng, sd: number): number =>
  (rng() + rng() + rng() - 1.5) * 2 * sd

/** Mountain capability blends pure climbing with GC engine. */
const mtnCapability = (r: Rider): number => 0.6 * r.climb + 0.4 * r.gc

function stageLoss(
  r: Rider,
  s: Stage,
  teamTT: number,
  fatigue: number,
  rng: Rng,
): number {
  switch (s.type) {
    case "flat":
    case "hilly":
      return 0 // peloton together → no GC gap (MVP insight)
    case "mtn": {
      const cap = mtnCapability(r)
      const summit = s.summit ? 1.3 : 1
      const base = s.mountain * MTN_K * (1 - cap / 100) * summit
      return Math.max(0, base * (1 + fatigue) + noise(rng, 6))
    }
    case "itt": {
      const base = s.distanceKm * ITT_K * (1 - r.tt / 100)
      return Math.max(0, base + noise(rng, 4))
    }
    case "ttt": {
      const base = s.distanceKm * TTT_K * (1 - teamTT / 100)
      return Math.max(0, base + noise(rng, 2))
    }
    default:
      return 0
  }
}

export function simulateRider(
  r: Rider,
  stages: ReadonlyArray<Stage>,
  teamTT: number,
  rng: Rng,
): number {
  let total = 0
  let hard = 0 // count of GC-relevant stages already raced (fatigue proxy)
  for (const s of stages) {
    const fatigue = hard * 0.04 * (1 - r.gc / 100) // stamina comes from GC engine
    total += stageLoss(r, s, teamTT, fatigue, rng)
    if (s.type === "mtn" || s.type === "itt") hard++
  }
  return total
}

const avg = (xs: ReadonlyArray<number>): number =>
  xs.length === 0 ? 0 : xs.reduce((a, b) => a + b, 0) / xs.length

const minBy = (xs: ReadonlyArray<RiderResult>): RiderResult =>
  xs.reduce((a, b) => (b.totalLoss < a.totalLoss ? b : a))

/** Simulate one squad; teamTT (used on TTT stages) is the squad's average tt. */
function simulateSquad(
  riders: ReadonlyArray<Rider>,
  stages: ReadonlyArray<Stage>,
  rng: Rng,
  own: boolean,
): RiderResult[] {
  const teamTT = avg(riders.map((r) => r.tt))
  return riders.map((r) => ({ rider: r, totalLoss: simulateRider(r, stages, teamTT, rng), own }))
}

export function simulateRace(
  team: ReadonlyArray<Rider>,
  stages: ReadonlyArray<Stage>,
  field: ReadonlyArray<Team>,
  rng: Rng,
): RaceResult {
  const own = simulateSquad(team, stages, rng, true)
  const peloton = field.flatMap((ft) => simulateSquad(ft.riders, stages, rng, false))
  const standings = [...own, ...peloton].sort((a, b) => a.totalLoss - b.totalLoss)

  const teamBest = minBy(own)
  const fieldBest =
    peloton.length > 0 ? minBy(peloton) : { rider: teamBest.rider, totalLoss: Infinity, own: false }
  const marginSec = fieldBest.totalLoss - teamBest.totalLoss

  return { standings, teamBest, fieldBest, wonYellow: marginSec >= 0, marginSec }
}

/**
 * Assemble a peloton from the historical pool: shuffle (via rng), take
 * `teamCount` teams, dropping any rider whose name is in `exclude` (your squad)
 * or already added — so the field has no duplicate names and never clones your picks.
 */
export function buildField(
  pool: ReadonlyArray<Team>,
  exclude: ReadonlyArray<string>,
  teamCount: number,
  rng: Rng,
): ReadonlyArray<Team> {
  const order = pool.map((_, i) => i)
  for (let i = order.length - 1; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1))
    ;[order[i], order[j]] = [order[j]!, order[i]!]
  }
  const seen = new Set(exclude)
  const out: Team[] = []
  for (const i of order) {
    if (out.length >= teamCount) break
    const riders = pool[i]!.riders.filter((r) => {
      if (seen.has(r.name)) return false
      seen.add(r.name)
      return true
    })
    if (riders.length > 0) out.push({ ...pool[i]!, riders })
  }
  return out
}

/** Normalise for matching: strip diacritics + lowercase ("Pogačar" === "Pogacar"). */
const norm = (s: string): string =>
  s.normalize("NFD").replace(/\p{Diacritic}/gu, "").toLowerCase().trim()

/** Resolve 8 rider names against the pool; fails (typed) if any are unknown. */
export const pickTeam = (
  pool: ReadonlyArray<Rider>,
  names: ReadonlyArray<string>,
): Effect.Effect<ReadonlyArray<Rider>, TeamSelectError> =>
  Effect.gen(function* () {
    const team: Rider[] = []
    const missing: string[] = []
    for (const n of names) {
      const r = pool.find((x) => norm(x.name) === norm(n))
      if (r) team.push(r)
      else missing.push(n)
    }
    if (missing.length > 0) return yield* Effect.fail(new TeamSelectError({ missing }))
    return team
  })
