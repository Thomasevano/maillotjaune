// Web data edge: the committed seed files are imported as bundled assets — JSON
// natively, CSV as raw text (`?raw`) — and run through the same pure parsers the
// CLI uses (../engine/parse). No fetch, no public dir; Vite inlines everything.

import stagesCsv from "../../data/stages_2026.csv?raw"
import ridersCsv from "../../data/riders_seed.csv?raw"
import teamsJson from "../../data/tdf_teams.json"
import type { Team } from "../engine/domain"
import { parseRidersCsv, parseStagesCsv } from "../engine/parse"

export const TEAMS = teamsJson as unknown as ReadonlyArray<Team>
export const STAGES = parseStagesCsv(stagesCsv)
export const RIDERS = parseRidersCsv(ridersCsv)
