// The draft ("pick of riders") — PURE engine.
//
// Rule: the game draws a real historical Tour team; you pick one rider; that
// rider's ROLE is locked; every later pick must be a different role. Repeat
// until all eight roles are filled, then the squad goes to simulateRace.
//
// Like sim.ts, this core is pure and randomness is injected via `Rng`, so the
// interactive CLI (main.ts) is the only impure edge.

import { Data, Effect } from "effect"
import type { Rider, Role, Team } from "./domain"
import type { Rng } from "./sim"

export class DraftError extends Data.TaggedError("DraftError")<{
  readonly reason: "role-taken" | "already-picked"
  readonly rider: string
}> {}

/** The eight roles a full squad must cover — one rider per role ⇒ squad size 8. */
export const ALL_ROLES: ReadonlyArray<Role> = [
  "GC",
  "Climber",
  "TT",
  "Sprinter",
  "Puncheur",
  "AllRounder",
  "Domestique",
  "LeadOut",
]

export interface DraftState {
  readonly squad: ReadonlyArray<Rider>
  readonly takenRoles: ReadonlySet<Role>
}

export const emptyDraft: DraftState = { squad: [], takenRoles: new Set() }

export const isComplete = (s: DraftState): boolean => s.takenRoles.size >= ALL_ROLES.length

/** Roles not yet filled, in draft order (for display / prompting). */
export const remainingRoles = (s: DraftState): ReadonlyArray<Role> =>
  ALL_ROLES.filter((r) => !s.takenRoles.has(r))

/** Riders on `team` still legal to pick: role not taken and not already in the squad. */
export const availablePicks = (team: Team, s: DraftState): ReadonlyArray<Rider> => {
  const picked = new Set(s.squad.map((r) => r.name))
  return team.riders.filter((r) => !s.takenRoles.has(r.role) && !picked.has(r.name))
}

/** Apply a pick; typed failure if the role is already taken or the rider is already in the squad. */
export const applyPick = (s: DraftState, rider: Rider): Effect.Effect<DraftState, DraftError> => {
  if (s.squad.some((r) => r.name === rider.name))
    return Effect.fail(new DraftError({ reason: "already-picked", rider: rider.name }))
  if (s.takenRoles.has(rider.role))
    return Effect.fail(new DraftError({ reason: "role-taken", rider: rider.name }))
  return Effect.succeed({
    squad: [...s.squad, rider],
    takenRoles: new Set(s.takenRoles).add(rider.role),
  })
}

/**
 * Draw a random team that offers at least one legal pick (rerolling past teams
 * fully blocked by already-taken roles). Returns null when no team can advance
 * the draft — i.e. the remaining roles can't be filled from the pool.
 */
export const drawPickableTeam = (
  teams: ReadonlyArray<Team>,
  s: DraftState,
  rng: Rng,
): Team | null => {
  const pickable = teams.filter((t) => availablePicks(t, s).length > 0)
  if (pickable.length === 0) return null
  return pickable[Math.floor(rng() * pickable.length)] ?? null
}
