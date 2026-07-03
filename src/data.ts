// Data loading edge: read CSV seed files into typed domain objects.
// This is where Effect earns its keep — typed failures instead of throws.
// MVP uses static committed CSVs; live PCS scraping is a later phase.

import { Data, Effect, Schema } from "effect"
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

const TEAMS_FILE = "data/tdf_teams.json"

// Runtime shape of the scraped teams file. The old JSON.parse cast trusted the
// scraper blindly, so a malformed roster (a missing field, a string where a
// rating should be) surfaced as a confusing crash deep in the sim. Decoding at
// the edge turns that into a typed DataLoadError like every other load failure.
// Enums stay loose (Schema.String) so a new PCS role/team tag never hard-fails.
const TeamsSchema = Schema.Array(
  Schema.Struct({
    year: Schema.Number,
    name: Schema.String,
    type: Schema.String,
    riders: Schema.Array(
      Schema.Struct({
        name: Schema.String,
        decade: Schema.String,
        year: Schema.Number,
        team: Schema.String,
        nat: Schema.String,
        gc: Schema.Number,
        climb: Schema.Number,
        tt: Schema.Number,
        sprint: Schema.Number,
        hills: Schema.Number,
        oneday: Schema.Number,
        role: Schema.String,
      }),
    ),
  }),
)

/** Load the scraped historical Tour teams (real rosters + ratings) the draft draws from. */
export const loadTeams: Effect.Effect<ReadonlyArray<Team>, DataLoadError> = Effect.tryPromise({
  try: () => Bun.file(TEAMS_FILE).text(),
  catch: (e) => new DataLoadError({ file: TEAMS_FILE, reason: String(e) }),
}).pipe(
  Effect.flatMap((txt) =>
    Effect.try({
      try: () => JSON.parse(txt) as unknown,
      catch: (e) => new DataLoadError({ file: TEAMS_FILE, reason: `invalid JSON: ${e}` }),
    }),
  ),
  Effect.flatMap((parsed) =>
    Schema.decodeUnknown(TeamsSchema)(parsed).pipe(
      Effect.mapError(
        (e) => new DataLoadError({ file: TEAMS_FILE, reason: `malformed teams data: ${e}` }),
      ),
    ),
  ),
  Effect.map((teams) => teams as ReadonlyArray<Team>),
)
