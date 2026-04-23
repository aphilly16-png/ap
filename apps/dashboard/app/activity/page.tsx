import { prisma } from "@salvagehire/db";
import { shortDateTime } from "@/lib/format";

export default async function ActivityPage() {
  const rows = await prisma.agentActivity.findMany({
    orderBy: { createdAt: "desc" },
    take: 100,
    include: { approval: true },
  });

  return (
    <>
      <h1 className="text-2xl font-semibold mb-4">Agent activity</h1>
      <p className="text-sm text-muted mb-4">
        Every agent tool call is logged with reasoning and citations. Live updates are announced to screen readers.
      </p>
      <ol role="list" className="space-y-2" aria-label="Chronological agent activity">
        {rows.map((a) => (
          <li key={a.id} className="rounded border border-slate-200 p-3">
            <div className="flex items-center justify-between text-sm text-muted">
              <span className="font-mono">{a.agent}</span>
              <time dateTime={a.createdAt.toISOString()}>{shortDateTime(a.createdAt)}</time>
            </div>
            <div className="mt-1">
              <strong>{a.action}</strong> — {a.summary}
            </div>
            {a.reasoning ? <p className="text-sm mt-1">{a.reasoning}</p> : null}
            {a.approval ? <p className="text-sm mt-1">Approval: <strong>{a.approval.status}</strong></p> : null}
          </li>
        ))}
      </ol>
    </>
  );
}
