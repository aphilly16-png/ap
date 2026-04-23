import { prisma } from "@salvagehire/db";
import { gbp } from "@/lib/format";

export default async function Overview() {
  const [vehicleAgg, byRag, pendingApprovals, activeHires, openFines] = await Promise.all([
    prisma.vehicle.aggregate({ _sum: { marketValue: true, salvageValue: true } }),
    prisma.vehicle.groupBy({ by: ["rag"], _count: { _all: true } }),
    prisma.approval.count({ where: { status: "PENDING" } }),
    prisma.hire.count({ where: { status: "ACTIVE" } }),
    prisma.fine.count({ where: { status: { in: ["RECEIVED", "MATCHED", "TOL_PREPARED"] } } }),
  ]);

  const ragMap = Object.fromEntries(byRag.map((r) => [r.rag, r._count._all]));

  return (
    <>
      <h1 className="text-2xl font-semibold mb-4">Overview</h1>

      <section aria-labelledby="kpis" className="mb-8">
        <h2 id="kpis" className="sr-only">Key indicators</h2>
        <dl className="grid grid-cols-1 md:grid-cols-4 gap-4">
          <Kpi label="Active hires" value={String(activeHires)} />
          <Kpi label="Open fines" value={String(openFines)} />
          <Kpi label="Pending approvals" value={String(pendingApprovals)} tone={pendingApprovals > 0 ? "amber" : undefined} />
          <Kpi
            label="Fleet value (market / salvage)"
            value={`${gbp(vehicleAgg._sum.marketValue ?? 0)} / ${gbp(vehicleAgg._sum.salvageValue ?? 0)}`}
          />
        </dl>
      </section>

      <section aria-labelledby="rag" className="mb-8">
        <h2 id="rag" className="text-lg font-semibold mb-3">Fleet RAG</h2>
        <div className="flex gap-2">
          <RagPill tone="green" count={ragMap.GREEN ?? 0} label="Good to Go – Infleet" />
          <RagPill tone="amber" count={ragMap.AMBER ?? 0} label="Consider Defleet" />
          <RagPill tone="red"   count={ragMap.RED ?? 0}   label="Risk Asset – Defleet" />
        </div>
      </section>
    </>
  );
}

function Kpi({ label, value, tone }: { label: string; value: string; tone?: "amber" }) {
  return (
    <div className={`rounded border ${tone === "amber" ? "border-rag-amber bg-amber-50" : "border-slate-200 bg-white"} p-4`}>
      <dt className="text-sm text-muted">{label}</dt>
      <dd className="mt-1 text-2xl font-semibold">{value}</dd>
    </div>
  );
}

function RagPill({ tone, count, label }: { tone: "green" | "amber" | "red"; count: number; label: string }) {
  const cls = {
    green: "bg-emerald-50 text-rag-green border-rag-green",
    amber: "bg-amber-50  text-rag-amber border-rag-amber",
    red:   "bg-red-50    text-rag-red   border-rag-red",
  }[tone];
  return (
    <span className={`inline-flex items-center gap-2 rounded border px-3 py-1 text-sm ${cls}`} aria-label={`${count} ${label}`}>
      <span aria-hidden className="h-2 w-2 rounded-full bg-current" />
      <strong>{count}</strong> {label}
    </span>
  );
}
