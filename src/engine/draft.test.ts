import { expect, test } from "bun:test"
import { Effect, Exit } from "effect"
import { loadTeams } from "../cli/data"
import type { Rider, Role, Team } from "./domain"
import {
  ALL_ROLES,
  applyPick,
  availablePicks,
  drawPickableTeam,
  emptyDraft,
  isComplete,
} from "./draft"

// Deterministic Rng so drafts are reproducible (see sim.ts's injected-Rng note).
const mulberry32 = (seed: number): (() => number) => () => {
  seed = (seed + 0x6d2b79f5) | 0
  let t = Math.imul(seed ^ (seed >>> 15), 1 | seed)
  t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t
  return ((t ^ (t >>> 14)) >>> 0) / 4294967296
}

const rider = (name: string, role: Role): Rider => ({
  name,
  decade: "2020s",
  year: 2020,
  team: "Test Team",
  nat: "—",
  gc: 50,
  climb: 50,
  tt: 50,
  sprint: 50,
  hills: 50,
  oneday: 50,
  role,
})

test("applyPick rejects a second rider with an already-taken role", () => {
  const s1 = Effect.runSync(applyPick(emptyDraft, rider("A", "GC")))
  const exit = Effect.runSyncExit(applyPick(s1, rider("B", "GC")))
  expect(Exit.isFailure(exit)).toBe(true)
})

test("applyPick rejects an already-picked rider", () => {
  const a = rider("A", "GC")
  const s1 = Effect.runSync(applyPick(emptyDraft, a))
  const exit = Effect.runSyncExit(applyPick(s1, { ...a, role: "TT" }))
  expect(Exit.isFailure(exit)).toBe(true)
})

test("availablePicks hides taken roles and already-picked riders", () => {
  const team: Team = { year: 2020, name: "T", type: "", riders: [rider("A", "GC"), rider("B", "TT")] }
  const s1 = Effect.runSync(applyPick(emptyDraft, team.riders[0]!))
  expect(availablePicks(team, s1).map((r) => r.name)).toEqual(["B"])
})

test("a full auto-draft fills 8 distinct roles with 8 distinct riders", async () => {
  const teams = await Effect.runPromise(loadTeams)
  const rng = mulberry32(42)
  let state = emptyDraft
  let guard = 0
  while (!isComplete(state) && guard++ < 100) {
    const team = drawPickableTeam(teams, state, rng)
    if (team === null) break
    const picks = availablePicks(team, state)
    state = Effect.runSync(applyPick(state, picks[Math.floor(rng() * picks.length)]!))
  }
  expect(isComplete(state)).toBe(true)
  expect(state.squad.length).toBe(ALL_ROLES.length)
  expect(new Set(state.squad.map((r) => r.role)).size).toBe(ALL_ROLES.length)
  expect(new Set(state.squad.map((r) => r.name)).size).toBe(ALL_ROLES.length)
})
