"use client";

import { useRef, KeyboardEvent, useState } from "react";
import { Check, X } from "lucide-react";
import { useAnnounce } from "./LiveRegion";

interface Props {
  id: string;
  kind: string;
  created: string;
  summary: string;
  reasoning: string;
  citations: { source: string; snippet: string }[];
}

export function ApprovalRow({ id, kind, created, summary, reasoning, citations }: Props) {
  const ref = useRef<HTMLLIElement>(null);
  const [status, setStatus] = useState<"PENDING" | "APPROVED" | "REJECTED">("PENDING");
  const announce = useAnnounce();

  async function decide(decision: "APPROVED" | "REJECTED") {
    const res = await fetch(`/api/approvals/${id}`, {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ decision }),
    });
    if (res.ok) {
      setStatus(decision);
      announce(`Approval ${decision.toLowerCase()}.`, "polite");
    } else {
      announce("Failed to record decision.", "assertive");
    }
  }

  const onKey = (e: KeyboardEvent<HTMLLIElement>) => {
    if (status !== "PENDING") return;
    if (e.key.toLowerCase() === "a") { e.preventDefault(); decide("APPROVED"); }
    else if (e.key.toLowerCase() === "r") { e.preventDefault(); decide("REJECTED"); }
  };

  if (status !== "PENDING") {
    return (
      <li className="rounded border border-slate-200 p-4 bg-slate-50">
        <p className="text-sm">Decision recorded: <strong>{status}</strong></p>
      </li>
    );
  }

  return (
    <li
      ref={ref}
      tabIndex={0}
      onKeyDown={onKey}
      className="rounded border border-slate-200 p-4"
      aria-labelledby={`approval-${id}-title`}
    >
      <div className="flex items-start justify-between gap-4">
        <div>
          <h2 id={`approval-${id}-title`} className="font-semibold">{kind.replace(/_/g, " ")}</h2>
          <p className="text-sm text-muted">Queued {created}</p>
          <p className="mt-2">{summary}</p>
          {reasoning ? <p className="mt-2 text-sm"><strong>Reasoning:</strong> {reasoning}</p> : null}
          {citations.length > 0 && (
            <details className="mt-2 text-sm">
              <summary>Citations ({citations.length})</summary>
              <ul role="list" className="mt-1 space-y-1">
                {citations.map((c, i) => (
                  <li key={i}><strong>{c.source}:</strong> {c.snippet}</li>
                ))}
              </ul>
            </details>
          )}
        </div>
        <div className="flex gap-2 shrink-0">
          <button
            type="button"
            onClick={() => decide("APPROVED")}
            className="inline-flex items-center gap-1 rounded bg-rag-green px-3 py-2 text-white"
          >
            <Check aria-hidden className="h-4 w-4" />Approve
          </button>
          <button
            type="button"
            onClick={() => decide("REJECTED")}
            className="inline-flex items-center gap-1 rounded bg-rag-red px-3 py-2 text-white"
          >
            <X aria-hidden className="h-4 w-4" />Reject
          </button>
        </div>
      </div>
    </li>
  );
}
