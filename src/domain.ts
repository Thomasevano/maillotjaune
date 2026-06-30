// Core domain types for the maillotjaune fantasy sim.

export type StageType = "flat" | "hilly" | "mtn" | "itt" | "ttt"

export interface Stage {
  readonly no: number
  readonly name: string
  readonly type: StageType
  readonly distanceKm: number
  /** Climbing difficulty 0–100 (0 for flat). Drives GC time gaps. */
  readonly mountain: number
  readonly summit: boolean
}

export type Role =
  | "GC"
  | "Climber"
  | "TT"
  | "Sprinter"
  | "Puncheur"
  | "AllRounder"

export interface Rider {
  readonly name: string
  readonly decade: string // e.g. "1970s" — the era this rider is drawn from
  readonly nat: string
  // Capability percentiles 0–100 (curated placeholders for the MVP).
  readonly gc: number
  readonly climb: number
  readonly tt: number
  readonly sprint: number
  readonly role: Role
}
