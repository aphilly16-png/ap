import { NextResponse } from "next/server";
import { approvals } from "@salvagehire/agents";

// In production this resolves the authenticated operator via Auth.js/Clerk.
async function requireReviewer(): Promise<string> {
  return "seed-owner";
}

export async function POST(req: Request, { params }: { params: { id: string } }) {
  const body = (await req.json()) as { decision: "APPROVED" | "REJECTED"; note?: string };
  if (body.decision !== "APPROVED" && body.decision !== "REJECTED") {
    return NextResponse.json({ error: "invalid decision" }, { status: 400 });
  }
  const reviewerId = await requireReviewer();
  const row = await approvals.decide(params.id, reviewerId, body.decision, body.note);
  return NextResponse.json(row);
}
