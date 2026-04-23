import { prisma } from "@salvagehire/db";
import { HireGantt } from "@/components/HireGantt";

export default async function HiresPage({ searchParams }: { searchParams: { q?: string; from?: string; to?: string } }) {
  const q = searchParams.q?.trim();
  const hires = await prisma.hire.findMany({
    where: {
      OR: q
        ? [
            { customer: { fullName: { contains: q, mode: "insensitive" } } },
            { vehicle: { vrn: { contains: q.toUpperCase() } } },
          ]
        : undefined,
    },
    include: { customer: true, vehicle: true },
    orderBy: { startAt: "asc" },
    take: 100,
  });
  const vehicles = await prisma.vehicle.findMany({ orderBy: { vrn: "asc" } });

  return (
    <>
      <h1 className="text-2xl font-semibold mb-4">Hires & Gantt</h1>

      <form role="search" className="mb-4 flex gap-2" aria-label="Search hires">
        <label htmlFor="q" className="sr-only">Customer name or VRN</label>
        <input
          id="q"
          name="q"
          defaultValue={q ?? ""}
          placeholder="Customer name or VRN…"
          className="flex-1 rounded border border-slate-300 px-3 py-2"
        />
        <button type="submit" className="rounded bg-brand px-4 py-2 text-brand-fg">Search</button>
      </form>

      <HireGantt
        vehicles={vehicles.map((v) => ({ id: v.id, label: `${v.vrn} · ${v.make} ${v.model}` }))}
        hires={hires.map((h) => ({
          id: h.id,
          vehicleId: h.vehicleId,
          customerName: h.customer.fullName,
          startAt: h.startAt.toISOString(),
          endAt: h.endAt.toISOString(),
          status: h.status,
        }))}
      />
    </>
  );
}
