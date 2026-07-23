import { useState } from "react"
import type { Rider } from "../engine/domain"
import { DraftScreen } from "./components/DraftScreen"
import { ResultScreen } from "./components/ResultScreen"

// Top-level phase machine: draft a squad → race it → verdict → draft again.
export function App() {
  const [squad, setSquad] = useState<ReadonlyArray<Rider> | null>(null)

  return (
    <div className="mx-auto min-h-screen max-w-5xl px-4 py-8">
      <header className="mb-8">
        <h1 className="text-2xl font-bold">
          <span className="text-jaune">🟡 maillotjaune</span>
        </h1>
        <p className="text-sm text-neutral-500">
          Draft an 8-role squad across the eras, then race it for the Tour de France 2026 yellow jersey.
        </p>
      </header>

      {squad === null ? (
        <DraftScreen onComplete={setSquad} />
      ) : (
        <ResultScreen squad={squad} onRestart={() => setSquad(null)} />
      )}
    </div>
  )
}
