// Data loading edge: read CSV seed files into typed domain objects.
// This is where Effect earns its keep — typed failures instead of throws.
// MVP uses static committed CSVs; live PCS scraping is a later phase.

import { Data, Effect } from "effect"
import type { Rider, Role, Stage, StageType, Team } from "./domain"

export class DataLoadError extends Data.TaggedError("DataLoadError")<{
  readonly file: string
  readonly reason: string
}> {}

/** Read a CSV file, drop the header, return rows as string cells. */
const readCsv = (path: string): Effect.Effect<ReadonlyArray<ReadonlyArray<string>>, DataLoadError> =>
  Effect.tryPromise({
    try: () => Bun.file(path).text(),
    catch: (e) => new DataLoadError({ file: path, reason: String(e) }),
  }).pipe(
    Effect.map((txt) =>
      txt
        .trim()
        .split("\n")
        .slice(1)
        .filter((l) => l.trim().length > 0)
        .map((l) => l.split(",").map((c) => c.trim())),
    ),
  )

export const loadStages: Effect.Effect<ReadonlyArray<Stage>, DataLoadError> = readCsv(
  "data/stages_2026.csv",
).pipe(
  Effect.map((rows) =>
    rows.map((c): Stage => ({
      no: Number(c[0] ?? 0),
      name: c[1] ?? "",
      type: (c[2] ?? "flat") as StageType,
      distanceKm: Number(c[3] ?? 0),
      mountain: Number(c[4] ?? 0),
      summit: (c[5] ?? "") === "1",
    })),
  ),
)

export const loadRiders: Effect.Effect<ReadonlyArray<Rider>, DataLoadError> = readCsv(
  "data/riders_seed.csv",
).pipe(
  Effect.map((rows) =>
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
    })),
  ),
)

/** Load the scraped historical Tour teams (real rosters + ratings) the draft draws from. */
export const loadTeams: Effect.Effect<ReadonlyArray<Team>, DataLoadError> = Effect.tryPromise({
  try: () => Bun.file("data/tdf_teams.json").text(),
  catch: (e) => new DataLoadError({ file: "data/tdf_teams.json", reason: String(e) }),
}).pipe(
  Effect.flatMap((txt) =>
    Effect.try({
      try: () => JSON.parse(txt) as ReadonlyArray<Team>,
      catch: (e) => new DataLoadError({ file: "data/tdf_teams.json", reason: String(e) }),
    }),
  ),
)
