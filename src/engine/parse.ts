// Pure, platform-agnostic parsers shared by every data edge (Bun CLI, browser
// bundle). No I/O, no Effect — take raw text/JSON, return typed domain objects.
// The I/O wrappers (cli/data.ts read files; web/data.ts import bundled assets)
// call these and add their own typed-error handling.

import type { Rider, Role, Stage, StageType, Team } from "./domain"

/** Split CSV text into rows of trimmed cells, dropping the header + blank lines. */
export const parseCsvRows = (txt: string): ReadonlyArray<ReadonlyArray<string>> =>
  txt
    .trim()
    .split("\n")
    .slice(1)
    .filter((l) => l.trim().length > 0)
    .map((l) => l.split(",").map((c) => c.trim()))

export const parseStages = (rows: ReadonlyArray<ReadonlyArray<string>>): ReadonlyArray<Stage> =>
  rows.map((c): Stage => ({
    no: Number(c[0] ?? 0),
    name: c[1] ?? "",
    type: (c[2] ?? "flat") as StageType,
    distanceKm: Number(c[3] ?? 0),
    mountain: Number(c[4] ?? 0),
    summit: (c[5] ?? "") === "1",
  }))

export const parseRiders = (rows: ReadonlyArray<ReadonlyArray<string>>): ReadonlyArray<Rider> =>
  rows.map((c): Rider => ({
    name: c[0] ?? "",
    decade: c[1] ?? "",
    nat: c[2] ?? "",
    gc: Number(c[3] ?? 0),
    climb: Number(c[4] ?? 0),
    tt: Number(c[5] ?? 0),
    sprint: Number(c[6] ?? 0),
    hills: 0, // seed CSV predates the PCS hills/oneday axes
    oneday: 0,
    year: 0, // seed riders aren't tied to a specific edition/team
    team: "",
    role: (c[7] ?? "GC") as Role,
  }))

export const parseStagesCsv = (txt: string): ReadonlyArray<Stage> => parseStages(parseCsvRows(txt))
export const parseRidersCsv = (txt: string): ReadonlyArray<Rider> => parseRiders(parseCsvRows(txt))
export type { Team }
