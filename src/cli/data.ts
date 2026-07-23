// CLI data edge: read committed CSV/JSON seed files into typed domain objects.
// This is where Effect earns its keep — typed failures instead of throws. The
// row/record parsing itself is pure and shared with the browser build via
// ../engine/parse; here we only add the Bun.file I/O and Schema validation.

import { Data, Effect, Schema } from "effect"
import type { Stage, Team } from "../engine/domain"
import { parseRidersCsv, parseStagesCsv } from "../engine/parse"

export class DataLoadError extends Data.TaggedError("DataLoadError")<{
  readonly file: string
  readonly reason: string
}> {}

const readText = (path: string): Effect.Effect<string, DataLoadError> =>
  Effect.tryPromise({
    try: () => Bun.file(path).text(),
    catch: (e) => new DataLoadError({ file: path, reason: String(e) }),
  })

export const loadStages: Effect.Effect<ReadonlyArray<Stage>, DataLoadError> = readText(
  "data/stages_2026.csv",
).pipe(Effect.map(parseStagesCsv))

export const loadRiders = readText("data/riders_seed.csv").pipe(Effect.map(parseRidersCsv))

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
export const loadTeams: Effect.Effect<ReadonlyArray<Team>, DataLoadError> = readText(
  TEAMS_FILE,
).pipe(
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
