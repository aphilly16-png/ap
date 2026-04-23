import { prisma } from "@salvagehire/db";
import { shortDateTime } from "@/lib/format";
import { ApprovalRow } from "@/components/ApprovalRow";

export default async function ApprovalsPage() {
  const pending = await prisma.approval.findMany({
    where: { status: "PENDING" },
    include: { activity: true },
    orderBy: { createdAt: "asc" },
  });

  return (
    <>
      <h1 className="text-2xl font-semibold mb-1">Approval queue</h1>
      <p className="text-sm text-muted mb-4" id="queue-help">
        Irreversible agent actions wait here for operator review. Press <kbd>A</kbd> to approve or <kbd>R</kbd> to reject the focused row.
      </p>
      {pending.length === 0 ? (
        <p>No pending approvals. 🎉</p>
      ) : (
        <ul role="list" aria-describedby="queue-help" className="space-y-3">
          {pending.map((a) => (
            <ApprovalRow
              key={a.id}
              id={a.id}
              kind={a.kind}
              created={shortDateTime(a.createdAt)}
              summary={a.activity.summary}
              reasoning={a.activity.reasoning ?? ""}
              citations={(a.activity.citations as { source: string; snippet: string }[] | null) ?? []}
            />
          ))}
        </ul>
      )}
    </>
  );
}
