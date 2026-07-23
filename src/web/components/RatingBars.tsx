import { RATING_AXES, type Rider } from "../../engine/domain"

// The six PCS capability axes (0–100) as compact labelled bars. Same six shown
// in the CLI pick list (gc/cl/tt/sp/hi/od), here as a visual meter row.
export function RatingBars({ rider }: { rider: Rider }) {
  return (
    <div className="grid grid-cols-6 gap-1.5">
      {RATING_AXES.map(({ key, label }) => {
        const v = rider[key]
        return (
          <div key={label} className="flex flex-col items-center gap-1">
            <span className="text-[10px] font-medium tabular-nums text-neutral-200">{v}</span>
            <div className="h-12 w-full overflow-hidden rounded-sm bg-neutral-800">
              <div
                className="w-full bg-jaune/80"
                style={{ height: `${v}%`, marginTop: `${100 - v}%` }}
              />
            </div>
            <span className="text-[10px] tabular-nums text-neutral-400">{label}</span>
          </div>
        )
      })}
    </div>
  )
}
