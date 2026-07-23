// Display helpers ported verbatim from the CLI (src/cli/main.ts) so the web and
// terminal render the same numbers and labels.

import type { Rider } from "../engine/domain"

/** Seconds → "m'ss"" / "ss"" display. */
export const fmt = (sec: number): string => {
  if (!Number.isFinite(sec)) return "∞"
  const s = Math.round(Math.abs(sec))
  const mm = Math.floor(s / 60)
  return mm > 0 ? `${mm}'${String(s % 60).padStart(2, "0")}"` : `${s}"`
}

/** The real team + edition a rider rode for (falls back to decade for seed riders). */
export const teamLabel = (r: Rider): string => (r.team ? `${r.team} (${r.year})` : `(${r.decade})`)
