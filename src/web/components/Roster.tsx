import type { Rider } from "../../engine/domain"
import { ALL_ROLES } from "../../engine/draft"
import { teamLabel } from "../format"

// The 8-slot squad roster: filled roles show the picked rider, empty ones a dash.
// Mirrors renderSquad in the CLI.
export function Roster({ squad }: { squad: ReadonlyArray<Rider> }) {
  const byRole = new Map(squad.map((r) => [r.role, r]))
  return (
    <div className="rounded-lg border border-neutral-800 bg-neutral-900/50 p-4">
      <h2 className="mb-3 text-sm font-semibold uppercase tracking-wide text-neutral-400">
        Your squad — {squad.length}/8
      </h2>
      <ul className="space-y-1.5">
        {ALL_ROLES.map((role) => {
          const r = byRole.get(role)
          return (
            <li key={role} className="flex items-baseline gap-2 text-sm">
              <span
                className={`w-24 shrink-0 font-mono text-xs ${
                  r ? "text-jaune" : "text-neutral-600"
                }`}
              >
                {r ? "✓" : "·"} {role}
              </span>
              {r ? (
                <span className="truncate">
                  {r.name}{" "}
                  <span className="text-neutral-500">— {teamLabel(r)}</span>
                </span>
              ) : (
                <span className="text-neutral-700">—</span>
              )}
            </li>
          )
        })}
      </ul>
    </div>
  )
}
