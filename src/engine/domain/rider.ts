import type { Role } from "./role"

export interface Rider {
  readonly name: string
  readonly decade: string // e.g. "1970s" — the era this rider is drawn from
  readonly year: number // the Tour edition this version of the rider is from (0 = seed rider)
  readonly team: string // the real team he rode for that edition (e.g. "Astana Pro Team")
  readonly nat: string
  // Capability percentiles 0–100 (PCS speciality bars; curated for seed riders).
  readonly gc: number
  readonly climb: number
  readonly tt: number
  readonly sprint: number
  readonly hills: number
  readonly oneday: number
  readonly role: Role
}

// The six PCS capability axes that make up a rider's profile (and its bars),
// each with the short label used in the UI.
export type RatingKey = "gc" | "climb" | "tt" | "sprint" | "hills" | "oneday"
export const RATING_AXES = [
  { key: "gc", label: "GC" },
  { key: "climb", label: "CL" },
  { key: "tt", label: "TT" },
  { key: "sprint", label: "SP" },
  { key: "hills", label: "HI" },
  { key: "oneday", label: "OD" },
] as const satisfies ReadonlyArray<{ key: RatingKey; label: string }>

// The talent roles map 1:1 to a PCS axis; the two job roles (Domestique,
// LeadOut) have no PCS axis, so their signature falls back to the peak stat.
const ROLE_AXIS: Partial<Record<Role, RatingKey>> = {
  GC: "gc",
  Climber: "climb",
  TT: "tt",
  Sprinter: "sprint",
  Puncheur: "hills",
  AllRounder: "oneday",
}

/**
 * The rating that best reveals a rider's role: the role's defining axis, or —
 * for the job roles PCS can't measure — the rider's single strongest axis.
 */
export const signatureRating = (r: Rider): { key: RatingKey; label: string; value: number } => {
  const mapped = ROLE_AXIS[r.role]
  const axis = mapped
    ? RATING_AXES.find((a) => a.key === mapped)!
    : RATING_AXES.reduce((best, a) => (r[a.key] > r[best.key] ? a : best))
  return { key: axis.key, label: axis.label, value: r[axis.key] }
}
