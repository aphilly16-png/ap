import { prisma } from "@salvagehire/db";
import { shortDate } from "@/lib/format";
import { FleetTabs } from "@/components/FleetTabs";

export default async function FleetPage() {
  const vehicles = await prisma.vehicle.findMany({
    include: { serviceEvents: { orderBy: { dueAt: "asc" }, take: 3 } },
    orderBy: { vrn: "asc" },
  });
  return (
    <>
      <h1 className="text-2xl font-semibold mb-4">Fleet</h1>
      <FleetTabs
        vehicles={vehicles.map((v) => ({
          id: v.id,
          vrn: v.vrn,
          make: v.make,
          model: v.model,
          year: v.year,
          v5cRef: v.v5cRef,
          motExpiryLabel: v.motExpiry ? shortDate(v.motExpiry) : "—",
          taxStatus: v.taxStatus ?? "Unknown",
          taxDueDateLabel: v.taxDueDate ? shortDate(v.taxDueDate) : "—",
          mileage: v.mileage,
          rag: v.rag,
          services: v.serviceEvents.map((s) => ({ id: s.id, kind: s.kind, dueAt: shortDate(s.dueAt), dealer: s.dealer, phone: s.phone })),
        }))}
      />
    </>
  );
}
