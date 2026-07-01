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
