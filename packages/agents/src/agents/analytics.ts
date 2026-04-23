import { z } from "zod";
import { prisma, AgentName, RagStatus, ApprovalKind } from "@salvagehire/db";
import type { AgentDefinition, Tool } from "../types.js";

// ----- Integration stubs -----
async function telematicsMileage(vrn: string): Promise<number> {
  const v = await prisma.vehicle.findUnique({ where: { vrn: vrn.toUpperCase() } });
  return (v?.mileage ?? 0) + 250; // mock: 250 miles since last sync
}

async function valuation(make: string, model: string, year: number, mileage: number): Promise<{ marketPence: number; salvagePence: number }> {
  // Simple deterministic model: £8k base, -£500/yr age, -£0.05/mile, salvage factor 0.7
  const age = new Date().getFullYear() - year;
  const base = 800_000 - age * 50_000 - mileage * 5;
  const market = Math.max(50_000, base);
  return { marketPence: market, salvagePence: Math.round(market * 0.7) };
}

async function ocrRepairInvoice(s3Key: string): Promise<{ vrn: string; amountPence: number; invoiceDate: string }> {
  return { vrn: "LS19 ABC", amountPence: 42_000, invoiceDate: new Date().toISOString() };
}

// ----- Tools -----

const syncMileage: Tool = {
  name: "sync_mileage",
  description: "Pull current mileage from telematics for a VRN.",
  input_schema: z.object({ vrn: z.string() }),
  handler: async ({ vrn }) => {
    const miles = await telematicsMileage(vrn);
    const v = await prisma.vehicle.update({ where: { vrn: vrn.toUpperCase() }, data: { mileage: miles } });
    return { vrn, mileage: v.mileage };
  },
};

const ingestRepairInvoice: Tool = {
  name: "ingest_repair_invoice",
  description: "OCR an uploaded repair invoice, match to VRN, and attach.",
  input_schema: z.object({ s3Key: z.string() }),
  handler: async ({ s3Key }) => {
    const ocr = await ocrRepairInvoice(s3Key);
    const vehicle = await prisma.vehicle.findUniqueOrThrow({ where: { vrn: ocr.vrn.toUpperCase() } });
    return prisma.repairInvoice.create({
      data: {
        vehicleId: vehicle.id,
        s3Key,
        amountPence: ocr.amountPence,
        invoiceDate: new Date(ocr.invoiceDate),
        ocrJson: ocr as unknown as object,
      },
    });
  },
};

const revalueVehicle: Tool = {
  name: "revalue_vehicle",
  description: "Revalue a vehicle using the configured pricing API and update the RAG status.",
  input_schema: z.object({ vrn: z.string() }),
  handler: async ({ vrn }) => {
    const v = await prisma.vehicle.findUniqueOrThrow({ where: { vrn: vrn.toUpperCase() } });
    const val = await valuation(v.make, v.model, v.year, v.mileage ?? 0);
    // Aggregate repair cost to influence RAG
    const repairs = await prisma.repairInvoice.aggregate({
      where: { vehicleId: v.id }, _sum: { amountPence: true },
    });
    const repairSpend = repairs._sum.amountPence ?? 0;
    const ratio = repairSpend / Math.max(1, val.marketPence);

    let rag: RagStatus = RagStatus.GREEN;
    if (ratio > 0.35 || (v.motExpiry && v.motExpiry < new Date())) rag = RagStatus.RED;
    else if (ratio > 0.15) rag = RagStatus.AMBER;

    return prisma.vehicle.update({
      where: { id: v.id },
      data: { marketValue: val.marketPence, salvageValue: val.salvagePence, rag },
    });
  },
};

const fleetValuationSummary: Tool = {
  name: "fleet_valuation_summary",
  description: "Return total fleet market value vs salvage-adjusted listing value and per-RAG counts.",
  input_schema: z.object({}),
  handler: async () => {
    const agg = await prisma.vehicle.aggregate({ _sum: { marketValue: true, salvageValue: true } });
    const byRag = await prisma.vehicle.groupBy({ by: ["rag"], _count: { _all: true } });
    return {
      marketPence: agg._sum.marketValue ?? 0,
      salvagePence: agg._sum.salvageValue ?? 0,
      byRag: Object.fromEntries(byRag.map((r) => [r.rag, r._count._all])),
    };
  },
};

const defleet: Tool = {
  name: "defleet_vehicle",
  description: "Mark a vehicle for defleet (sale). Irreversible; requires operator approval.",
  requiresApproval: ApprovalKind.DEFLEET_VEHICLE,
  input_schema: z.object({ vrn: z.string(), reason: z.string() }),
  handler: async ({ vrn }) => {
    return prisma.vehicle.update({ where: { vrn: vrn.toUpperCase() }, data: { rag: RagStatus.RED } });
  },
};

export const analyticsAgent: AgentDefinition = {
  name: AgentName.ANALYTICS,
  systemPrompt: [
    "You are the Analytics & Defleet Agent.",
    "Produce RAG status per vehicle (red = risk asset — defleet; amber = consider; green = infleet).",
    "Inputs: telematics mileage, aggregated repair spend, pricing API valuation with salvage adjustment.",
    "Trigger 'Sell Now' recommendation when RED — propose defleet_vehicle, which is operator-gated.",
  ].join(" "),
  tools: [syncMileage, ingestRepairInvoice, revalueVehicle, fleetValuationSummary, defleet],
};
