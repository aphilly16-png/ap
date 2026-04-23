"use server";

import { prisma } from "@salvagehire/db";
import { createHash } from "node:crypto";

// Stub S3 uploader — in prod, call S3 PutObject with SSE-KMS and store the key + sha256.
async function putEncrypted(_key: string, buf: Buffer): Promise<{ s3Key: string; sha256: string; kmsKeyAlias: string }> {
  const sha = createHash("sha256").update(buf).digest("hex");
  const s3Key = `licences/${sha.slice(0, 2)}/${sha}.jpg`;
  return { s3Key, sha256: sha, kmsKeyAlias: process.env.KMS_KEY_ID ?? "alias/salvagehire-pii" };
}

export async function submitOnboarding(fd: FormData): Promise<{ customerId: string }> {
  const front = fd.get("licenceFront") as File;
  const back = fd.get("licenceBack") as File;
  const frontBuf = Buffer.from(await front.arrayBuffer());
  const backBuf = Buffer.from(await back.arrayBuffer());

  const f = await putEncrypted("front", frontBuf);
  const b = await putEncrypted("back", backBuf);

  const retainUntil = new Date();
  retainUntil.setFullYear(retainUntil.getFullYear() + 6); // 6y retention for hire records

  const customer = await prisma.customer.create({
    data: {
      fullName: String(fd.get("fullName")),
      dateOfBirth: new Date(String(fd.get("dateOfBirth"))),
      addressLine1: String(fd.get("addressLine1")),
      city: String(fd.get("city") ?? ""),
      postcode: String(fd.get("postcode")).toUpperCase(),
      phone: String(fd.get("phone")),
      email: String(fd.get("email")).toLowerCase(),
      consentGivenAt: new Date(),
      consentSig: String(fd.get("signature")),
      retainUntil,
      licences: { create: [
        { side: "front", s3Key: f.s3Key, sha256: f.sha256, kmsKeyAlias: f.kmsKeyAlias },
        { side: "back",  s3Key: b.s3Key, sha256: b.sha256, kmsKeyAlias: b.kmsKeyAlias },
      ]},
    },
  });

  // Seed an ONBOARDING agent activity so the operator sees it in the feed.
  await prisma.agentActivity.create({
    data: {
      agent: "ONBOARDING",
      action: "customer_submitted",
      summary: `New onboarding: ${customer.fullName} (${customer.email})`,
      reasoning: "Self-service portal submission; queued for OCR + verification.",
    },
  });

  return { customerId: customer.id };
}
