import type { Rider } from "./rider"

/** A real historical Tour team the draft draws from (one edition's squad). */
export interface Team {
  readonly year: number
  readonly name: string // e.g. "UAE Team Emirates - XRG"
  readonly type: string // "WT" | "NAT" | "PRT" | … (PCS team tag)
  readonly riders: ReadonlyArray<Rider>
}
