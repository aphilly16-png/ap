import { z } from "zod";
import { prisma, AgentName, ServiceKind } from "@salvagehire/db";
import type { AgentDefinition, Tool } from "../types.js";

// ----- Stubs for DVSA MOT / DVLA VES / dealer lookup / calendar -----
async function dvsaMotLookup(vrn: string): Promise<{ expiryDate: string }> {
  const v = await prisma.vehicle.findUnique({ where: { vrn: vrn.toUpperCase() } });
  return { expiryDate: (v?.motExpiry ?? new Date()).toISOString() };
}

async function dvlaVesLookup(vrn: string): Promise<{ taxStatus: string; taxDueDate: string | null }> {
  const v = await prisma.vehicle.findUnique({ where: { vrn: vrn.toUpperCase() } });
  return { taxStatus: v?.taxStatus ?? "Unknown", taxDueDate: v?.taxDueDate?.toISOString() ?? null };
}

async function findDealer(make: string, _postcode: string): Promise<{ name: string; phone: string; hours: string }> {
  const dealers: Record<string, { name: string; phone: string; hours: string }> = {
    Ford:     { name: "Evans Halshaw Ford Leeds", phone: "+441132000000", hours: "Mon–Fri 8–18, Sat 9–17" },
    Vauxhall: { name: "Arnold Clark Vauxhall Leeds", phone: "+441132100000", hours: "Mon–Fri 8–18" },
    BMW:      { name: "Sytner BMW Leeds", phone: "+441133000000", hours: "Mon–Fri 8–19, Sat 9–17" },
  };
  return dealers[make] ?? { name: "Generic Main Dealer", phone: "+441130000000", hours: "Mon–Fri 9–17" };
}

async function addCalendarReminder(_iso: string, _summary: string): Promise<{ eventId: string }> {
  return { eventId: `cal_${Date.now()}` };
}

// ----- Tools -----

const bookServiceLookup: Tool = {
  name: "lookup_service_dealer",
  description: "Find nearest main dealer for the vehicle's make and return name, phone, opening hours.",
  input_schema: z.object({ vrn: z.string(), postcode: z.string() }),
  handler: async ({ vrn, postcode }) => {
    const v = await prisma.vehicle.findUniqueOrThrow({ where: { vrn: vrn.toUpperCase() } });
    return findDealer(v.make, postcode);
  },
};

const motSync: Tool = {
  name: "sync_mot",
  description: "Pull MOT expiry from DVSA and write a 7-days-before calendar reminder.",
  input_schema: z.object({ vrn: z.string() }),
  handler: async ({ vrn }) => {
    const { expiryDate } = await dvsaMotLookup(vrn);
    const vehicle = await prisma.vehicle.findUniqueOrThrow({ where: { vrn: vrn.toUpperCase() } });
    await prisma.vehicle.update({ where: { id: vehicle.id }, data: { motExpiry: new Date(expiryDate) } });
    await prisma.serviceEvent.create({
      data: {
        vehicleId: vehicle.id, kind: ServiceKind.MOT,
        dueAt: new Date(expiryDate),
      },
    });
    const reminderIso = new Date(new Date(expiryDate).getTime() - 7 * 86_400_000).toISOString();
    const cal = await addCalendarReminder(reminderIso, `MOT due for ${vrn}`);
    return { expiryDate, reminder: cal };
  },
};

const taxSync: Tool = {
  name: "sync_tax_status",
  description: "Pull road tax status from DVLA VES and return status + direct gov.uk tax link.",
  input_schema: z.object({ vrn: z.string() }),
  handler: async ({ vrn }) => {
    const tax = await dvlaVesLookup(vrn);
    const v = await prisma.vehicle.findUniqueOrThrow({ where: { vrn: vrn.toUpperCase() } });
    await prisma.vehicle.update({
      where: { id: v.id },
      data: { taxStatus: tax.taxStatus, taxDueDate: tax.taxDueDate ? new Date(tax.taxDueDate) : null },
    });
    return {
      ...tax,
      vrn,
      v5cRef: v.v5cRef,
      payUrl: "https://www.gov.uk/vehicle-tax",
    };
  },
};

export const fleetAgent: AgentDefinition = {
  name: AgentName.FLEET,
  systemPrompt: [
    "You are the Fleet Maintenance Agent.",
    "Three tabs: Service (dealer lookup + click-to-call), MOT (DVSA + 7-day calendar reminder), Road Tax (DVLA VES + gov.uk deep link + V5C/VRN for quick copy).",
    "Never expose the V5C number to the customer portal; it is operator-only.",
  ].join(" "),
  tools: [bookServiceLookup, motSync, taxSync],
};
