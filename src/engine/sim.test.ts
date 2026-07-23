import { expect, test } from "bun:test"
import type { Rider, Role, Stage, Team } from "./domain"
import { buildField, simulateRace } from "./sim"

// Deterministic Rng so races are reproducible (same generator as draft.test.ts).
const mulberry32 = (seed: number): (() => number) => () => {
  seed = (seed + 0x6d2b79f5) | 0
  let t = Math.imul(seed ^ (seed >>> 15), 1 | seed)
  t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t
  return ((t ^ (t >>> 14)) >>> 0) / 4294967296
}

const rider = (name: string, over: Partial<Rider> = {}): Rider => ({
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
  role: "GC" as Role,
  ...over,
})

const team = (name: string, riders: ReadonlyArray<Rider>): Team => ({
  year: 2020,
  name,
  type: "WT",
  riders,
})

const STAGES: ReadonlyArray<Stage> = [
  { no: 1, name: "TTT", type: "ttt", distanceKm: 20, mountain: 0, summit: false },
  { no: 2, name: "flat", type: "flat", distanceKm: 180, mountain: 0, summit: false },
  { no: 3, name: "hilly", type: "hilly", distanceKm: 185, mountain: 45, summit: false },
  { no: 4, name: "mtn", type: "mtn", distanceKm: 180, mountain: 85, summit: true },
  { no: 5, name: "itt", type: "itt", distanceKm: 26, mountain: 0, summit: false },
]

// ── buildField ────────────────────────────────────────────────────────────────

test("buildField never clones a rider whose name is excluded (your squad)", () => {
  const pool = [team("T1", [rider("A"), rider("B")]), team("T2", [rider("C"), rider("D")])]
  const field = buildField(pool, ["A", "C"], 10, mulberry32(1))
  const names = field.flatMap((t) => t.riders.map((r) => r.name))
  expect(names).not.toContain("A")
  expect(names).not.toContain("C")
})

test("buildField de-duplicates a name shared across two teams", () => {
  const pool = [team("T1", [rider("Dup"), rider("X")]), team("T2", [rider("Dup"), rider("Y")])]
  const field = buildField(pool, [], 10, mulberry32(2))
  const names = field.flatMap((t) => t.riders.map((r) => r.name))
  expect(names.filter((n) => n === "Dup").length).toBe(1)
})

test("buildField caps the field at teamCount", () => {
  const pool = [1, 2, 3, 4, 5].map((i) => team(`T${i}`, [rider(`r${i}a`), rider(`r${i}b`)]))
  expect(buildField(pool, [], 2, mulberry32(3)).length).toBe(2)
})

test("buildField is deterministic for a given seed", () => {
  const pool = [1, 2, 3, 4].map((i) => team(`T${i}`, [rider(`r${i}a`), rider(`r${i}b`)]))
  const a = buildField(pool, [], 3, mulberry32(7))
  const b = buildField(pool, [], 3, mulberry32(7))
  expect(JSON.stringify(a)).toBe(JSON.stringify(b))
})

// ── simulateRace invariants (hold regardless of the scoring model) ──────────────

const squad = [rider("You-GC", { role: "GC", gc: 88 }), rider("You-Climber", { role: "Climber", climb: 90 })]
const field = [
  team("Rivals", [rider("Riv-GC", { role: "GC", gc: 80 }), rider("Riv-Dom", { role: "Domestique" })]),
]

test("standings are sorted ascending by totalLoss", () => {
  const { standings } = simulateRace(squad, STAGES, field, mulberry32(10))
  for (let i = 1; i < standings.length; i++) {
    expect(standings[i]!.totalLoss).toBeGreaterThanOrEqual(standings[i - 1]!.totalLoss)
  }
})

test("own flags: squad riders are own, peloton riders are not", () => {
  const { standings } = simulateRace(squad, STAGES, field, mulberry32(11))
  const you = new Set(squad.map((r) => r.name))
  for (const s of standings) expect(s.own).toBe(you.has(s.rider.name))
})

test("teamBest is your lowest-loss rider and sits in the standings", () => {
  const { standings, teamBest } = simulateRace(squad, STAGES, field, mulberry32(12))
  const mine = standings.filter((s) => s.own)
  const best = mine.reduce((a, b) => (b.totalLoss < a.totalLoss ? b : a))
  expect(teamBest.totalLoss).toBe(best.totalLoss)
  expect(standings).toContain(teamBest)
})

test("wonYellow and marginSec agree with teamBest vs fieldBest", () => {
  const r = simulateRace(squad, STAGES, field, mulberry32(13))
  expect(r.marginSec).toBeCloseTo(r.fieldBest.totalLoss - r.teamBest.totalLoss)
  expect(r.wonYellow).toBe(r.teamBest.totalLoss <= r.fieldBest.totalLoss)
})

test("same seed reproduces the same race", () => {
  const a = simulateRace(squad, STAGES, field, mulberry32(99))
  const b = simulateRace(squad, STAGES, field, mulberry32(99))
  expect(a.standings.map((s) => [s.rider.name, s.totalLoss])).toEqual(
    b.standings.map((s) => [s.rider.name, s.totalLoss]),
  )
})

// ── role effects (every draft role now moves the result) ────────────────────────
// The leader sits at index 0 so its noise draws are position-stable: with the
// same seed, only the role under test differs between the two squads.

const rivals = [team("Rivals", [rider("z", { gc: 1 })])]

test("a domestique shaves time off the squad's mountains", () => {
  const stages: ReadonlyArray<Stage> = [
    { no: 1, name: "mtn", type: "mtn", distanceKm: 180, mountain: 85, summit: true },
  ]
  const leader = rider("Leader", { role: "Climber", climb: 85, gc: 80 })
  const dom = rider("Dom", { role: "Domestique", climb: 70, gc: 65 })
  const alone = simulateRace([leader], stages, rivals, mulberry32(5)).teamBest.totalLoss
  const helped = simulateRace([leader, dom], stages, rivals, mulberry32(5)).teamBest.totalLoss
  expect(helped).toBeLessThan(alone)
})

test("a sprint train shelters the leader from flat crosswinds", () => {
  const stages: ReadonlyArray<Stage> = [
    { no: 1, name: "flat", type: "flat", distanceKm: 180, mountain: 0, summit: false },
    { no: 2, name: "flat", type: "flat", distanceKm: 180, mountain: 0, summit: false },
  ]
  const leader = rider("Leader", { role: "GC", gc: 85 })
  const noTrain = simulateRace([leader], stages, rivals, mulberry32(6)).teamBest.totalLoss
  const withTrain = simulateRace(
    [
      leader,
      rider("Sprinter", { role: "Sprinter", sprint: 100 }),
      rider("LeadOut", { role: "LeadOut", sprint: 100 }),
    ],
    stages,
    rivals,
    mulberry32(6),
  ).teamBest.totalLoss
  expect(withTrain).toBeLessThan(noTrain)
})

test("simulateRace rejects an empty squad with a clear error", () => {
  expect(() => simulateRace([], STAGES, field, mulberry32(1))).toThrow("empty squad")
})

test("a puncheur loses less on hilly stages than a pure sprinter", () => {
  const stages: ReadonlyArray<Stage> = [
    { no: 1, name: "hilly", type: "hilly", distanceKm: 185, mountain: 45, summit: false },
  ]
  const punch = rider("Punch", { role: "Puncheur", hills: 90, oneday: 85 })
  const fast = rider("Fast", { role: "Sprinter", hills: 20, oneday: 15 })
  const pLoss = simulateRace([punch], stages, rivals, mulberry32(8)).teamBest.totalLoss
  const sLoss = simulateRace([fast], stages, rivals, mulberry32(8)).teamBest.totalLoss
  expect(pLoss).toBeLessThan(sLoss)
})
