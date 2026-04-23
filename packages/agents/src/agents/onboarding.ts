import { z } from "zod";
import { prisma, AgentName, OnboardingStatus } from "@salvagehire/db";
import type { AgentDefinition, Tool } from "../types.js";

// ----- External integration stubs -----
// In production, replace with a real OCR provider (AWS Textract, Google DocAI).
async function ocrLicence(s3Key: string): Promise<{
  fullName: string;
  dateOfBirth: string;
  addressLine1: string;
  postcode: string;
  confidence: number;
}> {
  // Deterministic stub so tests can run offline.
  return {
    fullName: "Aisha Patel",
    dateOfBirth: "1992-04-11",
    addressLine1: "14 Kirkgate",
    postcode: "LS1 6BY",
    confidence: 0.94,
  };
}

async function livenessCheck(_selfieS3Key: string): Promise<number> {
  return 0.91;
}

function addressMatches(a: { addressLine1: string; postcode: string }, b: { addressLine1: string; postcode: string }): boolean {
  const norm = (s: string) => s.replace(/\s+/g, "").toLowerCase();
  return norm(a.addressLine1) === norm(b.addressLine1) && norm(a.postcode) === norm(b.postcode);
}

// ----- Tools -----

const ocrTool: Tool = {
  name: "run_licence_ocr",
  description: "Run OCR against a stored licence image (front) and return structured DVLA-style fields.",
  input_schema: z.object({ s3Key: z.string() }),
  handler: async ({ s3Key }) => ocrLicence(s3Key),
};

const verifyTool: Tool = {
  name: "verify_customer",
  description: "Compare OCR result against the submitted form; runs optional liveness; flags mismatches.",
  input_schema: z.object({
    customerId: z.string(),
    ocrFullName: z.string(),
    ocrAddressLine1: z.string(),
    ocrPostcode: z.string(),
    ocrConfidence: z.number(),
    selfieS3Key: z.string().optional(),
  }),
  handler: async (input) => {
    const customer = await prisma.customer.findUnique({ where: { id: input.customerId } });
    if (!customer) throw new Error("Customer not found");
    const addressMatch = addressMatches(
      { addressLine1: input.ocrAddressLine1, postcode: input.ocrPostcode },
      { addressLine1: customer.addressLine1, postcode: customer.postcode },
    );
    const liveness = input.selfieS3Key ? await livenessCheck(input.selfieS3Key) : null;
    const status: OnboardingStatus =
      input.ocrConfidence >= 0.85 && addressMatch && (liveness === null || liveness >= 0.8)
        ? OnboardingStatus.VERIFIED
        : OnboardingStatus.PENDING_REVIEW;

    return prisma.customer.update({
      where: { id: input.customerId },
      data: {
        ocrConfidence: input.ocrConfidence,
        addressMatch,
        livenessScore: liveness,
        onboardingStatus: status,
      },
    });
  },
};

const notifyOperator: Tool = {
  name: "notify_operator",
  description: "Notify the operator that a new customer onboarding is pending review.",
  input_schema: z.object({ customerId: z.string(), reason: z.string() }),
  handler: async ({ customerId, reason }) => ({ delivered: true, customerId, reason }),
};

export const onboardingAgent: AgentDefinition = {
  name: AgentName.ONBOARDING,
  systemPrompt: [
    "You are the Customer Onboarding Agent for a UK salvage vehicle hire firm.",
    "Goals: verify identity against the uploaded DVLA licence, check the submitted address matches,",
    "optionally run a selfie liveness match, and persist the verified customer.",
    "You MUST cite which OCR field you used for each decision (store citations in the tool call summary).",
    "If confidence < 0.85, address mismatch, or liveness < 0.8, flag for operator review rather than auto-verify.",
    "UK GDPR: never store raw licence pixels in a tool response — use S3 keys only.",
  ].join(" "),
  tools: [ocrTool, verifyTool, notifyOperator],
};
