import { z } from "zod";
import { prisma, AgentName, FineStatus, HireStatus, ApprovalKind } from "@salvagehire/db";
import type { AgentDefinition, Tool } from "../types.js";

// Stub: in prod, use Textract/DocAI with a PCN template classifier.
async function ocrPcn(s3Key: string): Promise<{
  issuingAuthority: string;
  pcnNumber: string;
  vrn: string;
  offenceAt: string;
  location: string;
  amountPence: number;
}> {
  return {
    issuingAuthority: "Leeds City Council",
    pcnNumber: `LE${Math.floor(Math.random() * 1e8)}`,
    vrn: "LS19 ABC",
    offenceAt: new Date().toISOString(),
    location: "The Headrow, Leeds",
    amountPence: 7000,
  };
}

// Known UK PCN challenge portals. Extend as operator encounters new authorities.
const challengePortals: Record<string, string> = {
  "Leeds City Council": "https://pcnevidence.leeds.gov.uk/",
  "Transport for London": "https://tfl.gov.uk/modes/driving/red-routes/pay-or-challenge-a-pcn",
  "Manchester City Council": "https://secure.manchester.gov.uk/info/200047/parking/5437/challenge_a_parking_ticket",
};

const scanPcn: Tool = {
  name: "scan_pcn",
  description: "Run OCR on an uploaded PCN/fine image and extract structured fields.",
  input_schema: z.object({ s3Key: z.string() }),
  handler: async ({ s3Key }) => ocrPcn(s3Key),
};

const matchFine: Tool = {
  name: "match_fine_to_hire",
  description: "Match a scanned fine to the vehicle and the active hire at the offence timestamp.",
  input_schema: z.object({ scanS3Key: z.string(), ocr: z.object({
    issuingAuthority: z.string(), pcnNumber: z.string(), vrn: z.string(),
    offenceAt: z.string(), location: z.string(), amountPence: z.number(),
  })}),
  handler: async ({ scanS3Key, ocr }) => {
    const vehicle = await prisma.vehicle.findUnique({ where: { vrn: ocr.vrn.toUpperCase() } });
    if (!vehicle) throw new Error(`No vehicle for VRN ${ocr.vrn}`);
    const offenceAt = new Date(ocr.offenceAt);
    const hire = await prisma.hire.findFirst({
      where: {
        vehicleId: vehicle.id,
        status: { in: [HireStatus.ACTIVE, HireStatus.COMPLETED] },
        startAt: { lte: offenceAt },
        endAt: { gte: offenceAt },
      },
    });
    const fine = await prisma.fine.create({
      data: {
        vehicleId: vehicle.id,
        hireId: hire?.id,
        customerId: hire?.customerId,
        issuingAuthority: ocr.issuingAuthority,
        pcnNumber: ocr.pcnNumber,
        offenceAt,
        location: ocr.location,
        amountPence: ocr.amountPence,
        scanS3Key,
        status: hire ? FineStatus.MATCHED : FineStatus.RECEIVED,
        challengeUrl: challengePortals[ocr.issuingAuthority] ?? null,
        ocrJson: ocr as unknown as object,
      },
    });
    return { fineId: fine.id, matched: !!hire };
  },
};

const raiseAdminFee: Tool = {
  name: "raise_admin_fee_invoice",
  description: "Create an admin-fee invoice on the customer per hire T&Cs.",
  input_schema: z.object({ fineId: z.string(), adminFeePence: z.number().default(3000) }),
  handler: async ({ fineId, adminFeePence }) => {
    const fine = await prisma.fine.findUniqueOrThrow({ where: { id: fineId } });
    if (!fine.customerId || !fine.hireId) throw new Error("Fine not matched to a hire");
    return prisma.invoice.create({
      data: {
        customerId: fine.customerId,
        hireId: fine.hireId,
        amountPence: adminFeePence + fine.amountPence,
        description: `PCN admin fee + pass-through for ${fine.pcnNumber}`,
        dueAt: new Date(Date.now() + 14 * 86_400_000),
      },
    });
  },
};

const buildTolPack: Tool = {
  name: "build_tol_pack",
  description: "Build a Transfer of Liability PDF bundle (hire agreement + customer details + statement).",
  input_schema: z.object({ fineId: z.string() }),
  handler: async ({ fineId }) => {
    const key = `fines/tol/${fineId}.pdf`;
    await prisma.fine.update({
      where: { id: fineId },
      data: { status: FineStatus.TOL_PREPARED, tolPackS3Key: key },
    });
    return { s3Key: key };
  },
};

const submitChallenge: Tool = {
  name: "submit_pcn_challenge",
  description: "Mark the ToL as submitted to the council. Irreversible; requires operator approval — the operator visually confirms via the pre-staged portal tab.",
  requiresApproval: ApprovalKind.SUBMIT_PCN_CHALLENGE,
  input_schema: z.object({ fineId: z.string() }),
  handler: async ({ fineId }) => {
    return prisma.fine.update({ where: { id: fineId }, data: { status: FineStatus.TOL_SENT } });
  },
};

export const finesAgent: AgentDefinition = {
  name: AgentName.FINES,
  systemPrompt: [
    "You are the Fines & PCN Agent.",
    "Pipeline: scan_pcn → match_fine_to_hire → build_tol_pack → raise_admin_fee_invoice → submit_pcn_challenge.",
    "If no hire is matched, stop after match_fine_to_hire and flag for operator review.",
    "submit_pcn_challenge requires human approval: the operator clicks Send on the pre-staged council portal tab.",
    "Always cite the offence timestamp and the hire window in your summaries.",
  ].join(" "),
  tools: [scanPcn, matchFine, raiseAdminFee, buildTolPack, submitChallenge],
};
