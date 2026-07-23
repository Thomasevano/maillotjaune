// Six talent roles map 1:1 to PCS speciality axes; the two job-roles
// (Domestique, LeadOut) are contextual team jobs PCS can't measure — they are
// inferred from results (career points + wins). See scripts/scrape_pcs.ts.
export type Role =
  | "GC"
  | "Climber"
  | "TT"
  | "Sprinter"
  | "Puncheur"
  | "AllRounder"
  | "Domestique"
  | "LeadOut"
