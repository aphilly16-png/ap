import { prisma } from "@salvagehire/db";
import { gbp, shortDateTime } from "@/lib/format";

export default async function FinesPage() {
  const fines = await prisma.fine.findMany({
    include: { vehicle: true, customer: true, hire: true },
    orderBy: { offenceAt: "desc" },
    take: 100,
  });
  return (
    <>
      <h1 className="text-2xl font-semibold mb-4">Fines & PCNs</h1>
      <p className="text-sm text-muted mb-4">
        Upload a PCN/fine via the mobile portal. The Fines Agent extracts the details,
        matches the fine to an active hire, and pre-stages a Transfer of Liability pack.
      </p>

      <table className="w-full text-sm" aria-label="Fines">
        <thead>
          <tr className="text-left border-b border-slate-200">
            <th scope="col" className="p-2">PCN</th>
            <th scope="col" className="p-2">Authority</th>
            <th scope="col" className="p-2">Vehicle</th>
            <th scope="col" className="p-2">Customer</th>
            <th scope="col" className="p-2">Offence</th>
            <th scope="col" className="p-2">Amount</th>
            <th scope="col" className="p-2">Status</th>
            <th scope="col" className="p-2">Challenge</th>
          </tr>
        </thead>
        <tbody>
          {fines.map((f) => (
            <tr key={f.id} className="border-b border-slate-100">
              <td className="p-2 font-mono">{f.pcnNumber}</td>
              <td className="p-2">{f.issuingAuthority}</td>
              <td className="p-2">{f.vehicle.vrn}</td>
              <td className="p-2">{f.customer?.fullName ?? <span className="text-muted">unmatched</span>}</td>
              <td className="p-2">{shortDateTime(f.offenceAt)}</td>
              <td className="p-2">{gbp(f.amountPence)}</td>
              <td className="p-2">{f.status.replace("_", " ")}</td>
              <td className="p-2">
                {f.challengeUrl ? (
                  <a
                    href={f.challengeUrl}
                    target="_blank"
                    rel="noreferrer noopener"
                    className="underline"
                    aria-label={`Open ${f.issuingAuthority} PCN challenge portal for ${f.pcnNumber} in a new tab`}
                  >
                    Open portal
                  </a>
                ) : "—"}
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </>
  );
}
