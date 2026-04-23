import { prisma } from "@salvagehire/db";
import Link from "next/link";
import { shortDate } from "@/lib/format";

export default async function CustomersPage() {
  const customers = await prisma.customer.findMany({ orderBy: { createdAt: "desc" }, take: 100 });
  return (
    <>
      <h1 className="text-2xl font-semibold mb-4">Customers</h1>
      <table className="w-full text-sm border-collapse" aria-label="Customers">
        <caption className="sr-only">All onboarded customers, newest first.</caption>
        <thead>
          <tr className="border-b border-slate-200 text-left">
            <th scope="col" className="p-2">Name</th>
            <th scope="col" className="p-2">Email</th>
            <th scope="col" className="p-2">Postcode</th>
            <th scope="col" className="p-2">Onboarding</th>
            <th scope="col" className="p-2">OCR</th>
            <th scope="col" className="p-2">Created</th>
          </tr>
        </thead>
        <tbody>
          {customers.map((c) => (
            <tr key={c.id} className="border-b border-slate-100">
              <td className="p-2"><Link className="underline" href={`/customers/${c.id}`}>{c.fullName}</Link></td>
              <td className="p-2">{c.email}</td>
              <td className="p-2">{c.postcode}</td>
              <td className="p-2">
                <span
                  className={
                    c.onboardingStatus === "VERIFIED" ? "text-rag-green" :
                    c.onboardingStatus === "REJECTED" ? "text-rag-red" :
                    "text-rag-amber"
                  }
                >
                  {c.onboardingStatus}
                </span>
              </td>
              <td className="p-2">{c.ocrConfidence ? (c.ocrConfidence * 100).toFixed(0) + "%" : "—"}</td>
              <td className="p-2">{shortDate(c.createdAt)}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </>
  );
}
