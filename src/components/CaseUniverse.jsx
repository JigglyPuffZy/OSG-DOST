import { lazy, Suspense, useMemo } from "react"
import { Scale } from "lucide-react"
import { normalizeStatus } from "../utils/caseHelpers"
import { useLanguage } from "../i18n/LanguageContext"

// three.js is large, so it only loads when the Home page shows this card.
const CaseScales3D = lazy(() => import("./three/CaseScales3D"))

const LEGEND = [
  { status: "Pending", color: "#fbbf24" },
  { status: "Ongoing", color: "#38c8ff" },
  { status: "Closed", color: "#34d399" },
]

export default function CaseUniverse({ cases, onView }) {
  const { t } = useLanguage()

  const nodes = useMemo(
    () =>
      cases
        .filter((item) => normalizeStatus(item.status) !== "Archived")
        .map((item) => ({
          id: item.id,
          status: normalizeStatus(item.status),
          label: item.caseTitle || t("universe.untitled"),
        })),
    [cases, t],
  )

  const counts = useMemo(() => {
    const result = { Pending: 0, Ongoing: 0, Closed: 0 }
    nodes.forEach((node) => {
      if (node.status in result) result[node.status] += 1
    })
    return result
  }, [nodes])

  const open = counts.Pending + counts.Ongoing

  return (
    <section className="case-universe relative overflow-hidden rounded-2xl text-white shadow-xl shadow-dost-900/10">
      <Suspense fallback={null}>
        <CaseScales3D
          nodes={nodes}
          interactive={nodes.length > 0}
          onSelect={(id) => onView?.({ id })}
          offset={[2.2, -0.4]}
          distance={10.5}
          className="absolute inset-0"
        />
      </Suspense>

      <div className="pointer-events-none relative z-10 flex h-full min-h-[340px] flex-col justify-between p-5 sm:p-6">
        <div className="max-w-xs">
          <p className="flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-widest text-amber-200">
            <Scale className="h-3.5 w-3.5" />
            {t("universe.kicker")}
          </p>
          <h2 className="mt-1 font-heading text-xl font-bold">{t("universe.title")}</h2>
          <p className="mt-1 text-sm text-white/70">
            {nodes.length ? t("universe.hint") : t("universe.empty")}
          </p>
        </div>

        <div className="space-y-3">
          <p className="text-sm font-medium text-white/80">
            {t("universe.summary", { open, closed: counts.Closed })}
          </p>
          <ul className="flex flex-wrap gap-2">
            {LEGEND.map(({ status, color }) => (
              <li
                key={status}
                className="flex items-center gap-2 rounded-full bg-white/10 px-3 py-1.5 text-xs font-medium ring-1 ring-white/15 backdrop-blur"
              >
                <span className="h-2.5 w-2.5 rounded-full" style={{ background: color, boxShadow: `0 0 8px ${color}` }} />
                {t(`status.${status}`)}
                <span className="font-bold tabular-nums">{counts[status]}</span>
              </li>
            ))}
          </ul>
        </div>
      </div>
    </section>
  )
}
