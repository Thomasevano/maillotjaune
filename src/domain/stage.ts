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
