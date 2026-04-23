import { prisma, ApprovalStatus } from "@salvagehire/db";

export async function listPendingApprovals() {
  return prisma.approval.findMany({
    where: { status: ApprovalStatus.PENDING },
    orderBy: { createdAt: "asc" },
    include: { activity: true },
  });
}

export async function decide(
  approvalId: string,
  reviewerId: string,
  decision: "APPROVED" | "REJECTED",
  note?: string,
) {
  return prisma.approval.update({
    where: { id: approvalId },
    data: {
      status: decision === "APPROVED" ? ApprovalStatus.APPROVED : ApprovalStatus.REJECTED,
      reviewerId,
      decidedAt: new Date(),
      note: note ?? null,
    },
  });
}
