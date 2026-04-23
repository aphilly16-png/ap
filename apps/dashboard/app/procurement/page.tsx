import { prisma } from "@salvagehire/db";
import { gbp } from "@/lib/format";

export default async function ProcurementPage() {
  const [opps, strategies] = await Promise.all([
    prisma.opportunity.findMany({ include: { strategy: true }, orderBy: { score: "desc" }, take: 50 }),
    prisma.procurementStrategy.findMany({ orderBy: { createdAt: "desc" } }),
  ]);

  return (
    <>
      <h1 className="text-2xl font-semibold mb-4">Procurement</h1>

      <section aria-labelledby="strategies" className="mb-8">
        <h2 id="strategies" className="text-lg font-semibold mb-2">Strategies</h2>
        <ul role="list" className="grid grid-cols-1 md:grid-cols-2 gap-3">
          {strategies.map((s) => (
            <li key={s.id} className="rounded border border-slate-200 p-3">
              <strong>{s.name}</strong>
              <dl className="text-sm text-muted mt-1">
                <div><dt className="inline">Make/Model:</dt> <dd className="inline">{s.make ?? "any"} {s.model ?? ""}</dd></div>
                <div><dt className="inline">Max bid:</dt> <dd className="inline">{gbp(s.maxBidPence)}</dd></div>
                <div><dt className="inline">Damage cat:</dt> <dd className="inline">{s.damageCategory ?? "any"}</dd></div>
                <div><dt className="inline">Max mileage:</dt> <dd className="inline">{s.maxMileage?.toLocaleString() ?? "—"}</dd></div>
              </dl>
            </li>
          ))}
        </ul>
      </section>

      <section aria-labelledby="opps">
        <h2 id="opps" className="text-lg font-semibold mb-2">Top opportunities</h2>
        <table className="w-full text-sm" aria-label="Procurement opportunities">
          <thead>
            <tr className="text-left border-b border-slate-200">
              <th scope="col" className="p-2">Score</th>
              <th scope="col" className="p-2">Source</th>
              <th scope="col" className="p-2">Vehicle</th>
              <th scope="col" className="p-2">Mileage</th>
              <th scope="col" className="p-2">Asking</th>
              <th scope="col" className="p-2">Cat</th>
              <th scope="col" className="p-2">Listing</th>
            </tr>
          </thead>
          <tbody>
            {opps.map((o) => (
              <tr key={o.id} className="border-b border-slate-100">
                <td className="p-2 font-semibold">{(o.score * 100).toFixed(0)}</td>
                <td className="p-2">{o.source}</td>
                <td className="p-2">{o.year} {o.make} {o.model}</td>
                <td className="p-2">{o.mileage?.toLocaleString() ?? "—"}</td>
                <td className="p-2">{o.priceHintPence ? gbp(o.priceHintPence) : "—"}</td>
                <td className="p-2">{o.damageCategory ?? "—"}</td>
                <td className="p-2">
                  <a href={o.listingUrl} target="_blank" rel="noreferrer noopener" className="underline" aria-label={`Open ${o.source} listing in a new tab`}>
                    View
                  </a>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </section>
    </>
  );
}
