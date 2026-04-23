import { NextResponse } from "next/server";
import { prisma } from "@salvagehire/db";
import { createHash } from "node:crypto";

export async function POST(req: Request) {
  const fd = await req.formData();
  const scan = fd.get("scan") as File | null;
  const vrn = String(fd.get("vrn") ?? "").toUpperCase();
  if (!scan || !vrn) return NextResponse.json({ error: "missing fields" }, { status: 400 });

  const buf = Buffer.from(await scan.arrayBuffer());
  const sha = createHash("sha256").update(buf).digest("hex");
  const s3Key = `fines/scans/${sha.slice(0, 2)}/${sha}.jpg`;

  await prisma.agentActivity.create({
    data: {
      agent: "FINES",
      action: "customer_uploaded_pcn",
      summary: `Customer uploaded a PCN scan for ${vrn}.`,
      reasoning: "Pending OCR + match_fine_to_hire.",
      toolInput: { vrn, s3Key },
    },
  });

  return NextResponse.redirect(new URL("/pcn?ok=1", req.url), 303);
}
