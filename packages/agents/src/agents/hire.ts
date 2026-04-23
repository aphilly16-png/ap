import { z } from "zod";
import { prisma, AgentName, HireStatus, ApprovalKind } from "@salvagehire/db";
import type { AgentDefinition, Tool } from "../types.js";
import { lookupCustomerByEmail, lookupVehicleByVrn } from "../tools/shared.js";

// ----- Integration stubs -----
async function generateAgreementPdf(hireId: string): Promise<{ s3Key: string }> {
  return { s3Key: `agreements/draft/${hireId}.pdf` };
}

async function sendToAdobeSign(s3Key: string, email: string): Promise<{ adobeAgreementId: string }> {
  return { adobeAgreementId: `adobe_${Date.now()}` };
}

// ----- Tools -----

const detectCollision: Tool = {
  name: "detect_hire_collision",
  description: "Check whether a vehicle has overlapping hires during [startAt, endAt].",
  input_schema: z.object({ vehicleId: z.string(), startAt: z.string(), endAt: z.string(), ignoreHireId: z.string().optional() }),
  handler: async ({ vehicleId, startAt, endAt, ignoreHireId }) => {
    const rows = await prisma.hire.findMany({
      where: {
        vehicleId,
        status: { in: [HireStatus.ACTIVE, HireStatus.SENT_FOR_SIGNATURE, HireStatus.DRAFT] },
        NOT: ignoreHireId ? { id: ignoreHireId } : undefined,
        AND: [
          { startAt: { lt: new Date(endAt) } },
          { endAt: { gt: new Date(startAt) } },
        ],
      },
    });
    return { collides: rows.length > 0, conflicts: rows.map((r) => r.id) };
  },
};

const createHireDraft: Tool = {
  name: "create_hire_draft",
  description: "Create a DRAFT hire for an existing customer + vehicle.",
  input_schema: z.object({
    customerId: z.string(),
    vehicleId: z.string(),
    startAt: z.string(),
    endAt: z.string(),
    dailyRatePence: z.number(),
  }),
  handler: async (i) =>
    prisma.hire.create({
      data: { ...i, startAt: new Date(i.startAt), endAt: new Date(i.endAt), status: HireStatus.DRAFT },
    }),
};

const prepareAgreement: Tool = {
  name: "prepare_hire_agreement",
  description: "Generate a hire agreement PDF draft and attach it to the hire.",
  input_schema: z.object({ hireId: z.string() }),
  handler: async ({ hireId }) => {
    const { s3Key } = await generateAgreementPdf(hireId);
    const agreement = await prisma.agreement.create({ data: { s3KeyDraft: s3Key } });
    await prisma.hire.update({ where: { id: hireId }, data: { agreementId: agreement.id } });
    return agreement;
  },
};

const sendAgreement: Tool = {
  name: "send_hire_agreement",
  description: "Send the hire agreement to the customer for e-signature via Adobe Sign. Irreversible.",
  requiresApproval: ApprovalKind.SEND_CONTRACT,
  input_schema: z.object({ hireId: z.string() }),
  handler: async ({ hireId }) => {
    const hire = await prisma.hire.findUniqueOrThrow({
      where: { id: hireId },
      include: { customer: true, agreement: true },
    });
    if (!hire.agreement) throw new Error("No draft agreement to send");
    const { adobeAgreementId } = await sendToAdobeSign(hire.agreement.s3KeyDraft, hire.customer.email);
    await prisma.agreement.update({
      where: { id: hire.agreement.id },
      data: { adobeAgreementId, sentAt: new Date() },
    });
    await prisma.hire.update({ where: { id: hireId }, data: { status: HireStatus.SENT_FOR_SIGNATURE } });
    return { adobeAgreementId };
  },
};

const searchAgreements: Tool = {
  name: "search_agreements",
  description: "Search signed/sent agreements by customer name, VRN, or date range.",
  input_schema: z.object({
    customerName: z.string().optional(),
    vrn: z.string().optional(),
    from: z.string().optional(),
    to: z.string().optional(),
  }),
  handler: async (q) =>
    prisma.hire.findMany({
      where: {
        customer: q.customerName ? { fullName: { contains: q.customerName, mode: "insensitive" } } : undefined,
        vehicle: q.vrn ? { vrn: q.vrn.toUpperCase() } : undefined,
        startAt: q.from ? { gte: new Date(q.from) } : undefined,
        endAt: q.to ? { lte: new Date(q.to) } : undefined,
      },
      include: { customer: true, vehicle: true, agreement: true },
      take: 50,
    }),
};

export const hireAgent: AgentDefinition = {
  name: AgentName.HIRE,
  systemPrompt: [
    "You are the Hire & Agreement Agent.",
    "Create and manage hires on a shared Gantt — before creating or rescheduling, you MUST call detect_hire_collision.",
    "Only call send_hire_agreement after prepare_hire_agreement succeeded AND the customer is VERIFIED.",
    "send_hire_agreement is irreversible and will be gated by a human approval. Phrase the approval summary clearly.",
    "Never re-upload licence photos; customers are already onboarded — look them up via lookup_customer_by_email.",
  ].join(" "),
  tools: [lookupCustomerByEmail, lookupVehicleByVrn, detectCollision, createHireDraft, prepareAgreement, sendAgreement, searchAgreements],
};
