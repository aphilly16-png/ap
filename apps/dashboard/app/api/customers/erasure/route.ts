import { NextResponse } from "next/server";
import { prisma } from "@salvagehire/db";

/**
 * UK GDPR Article 17: Right to erasure.
 * This endpoint queues a customer for erasure; actual deletion is gated by
 * an ERASE_CUSTOMER approval so the operator can verify legal retention obligations
 * (e.g. outstanding invoices, tax records) before it runs.
 */
export async function POST(req: Request) {
  const body = (await req.json()) as { email: string };
  const customer = await prisma.customer.findUnique({ where: { email: body.email } });
  if (!customer) return NextResponse.json({ error: "not found" }, { status: 404 });

  const activity = await prisma.agentActivity.create({
    data: {
      agent: "ONBOARDING",
      action: "erase_customer",
      summary: `Customer requested erasure: ${customer.email}`,
      reasoning: "Triggered via /api/customers/erasure; requires ERASE_CUSTOMER approval.",
    },
  });

  const approval = await prisma.approval.create({
    data: { kind: "ERASE_CUSTOMER", activityId: activity.id },
  });

  return NextResponse.json({ queued: true, approvalId: approval.id });
}
