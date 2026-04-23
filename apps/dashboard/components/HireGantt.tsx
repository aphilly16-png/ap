"use client";

import { useMemo, useState, useRef, KeyboardEvent } from "react";
import { useAnnounce } from "./LiveRegion";
import { shortDate } from "@/lib/format";

export interface GanttRow { id: string; label: string }
export interface GanttBar {
  id: string;
  vehicleId: string;
  customerName: string;
  startAt: string;
  endAt: string;
  status: string;
}

const DAY_MS = 86_400_000;
const PX_PER_DAY = 28;
const ROW_HEIGHT = 40;

/**
 * Accessible Gantt:
 * - Each bar is a focusable listitem with arrow-key resize/move (Shift = resize end, Alt = move).
 * - Drag with pointer + keyboard both announce changes via the shared live region.
 * - Collision detection runs on every move and is announced assertively.
 */
export function HireGantt({ vehicles, hires }: { vehicles: GanttRow[]; hires: GanttBar[] }) {
  const announce = useAnnounce();
  const [bars, setBars] = useState(hires);

  // Compute window: [minStart - 2d, maxEnd + 2d]
  const { start, days } = useMemo(() => {
    if (bars.length === 0) {
      const now = Date.now();
      return { start: now - 7 * DAY_MS, days: 28 };
    }
    const minStart = Math.min(...bars.map((b) => +new Date(b.startAt)));
    const maxEnd = Math.max(...bars.map((b) => +new Date(b.endAt)));
    const start = minStart - 2 * DAY_MS;
    const days = Math.ceil((maxEnd - start) / DAY_MS) + 2;
    return { start, days: Math.max(14, days) };
  }, [bars]);

  const collides = (candidate: GanttBar): boolean =>
    bars.some(
      (b) =>
        b.id !== candidate.id &&
        b.vehicleId === candidate.vehicleId &&
        +new Date(b.startAt) < +new Date(candidate.endAt) &&
        +new Date(b.endAt) > +new Date(candidate.startAt),
    );

  const nudge = (id: string, mode: "moveStart" | "moveEnd" | "moveBoth", delta: number) => {
    setBars((prev) => {
      const next = prev.map((b) => {
        if (b.id !== id) return b;
        const s = new Date(b.startAt);
        const e = new Date(b.endAt);
        if (mode === "moveStart" || mode === "moveBoth") s.setDate(s.getDate() + delta);
        if (mode === "moveEnd" || mode === "moveBoth") e.setDate(e.getDate() + delta);
        return { ...b, startAt: s.toISOString(), endAt: e.toISOString() };
      });
      const moved = next.find((b) => b.id === id)!;
      if (collides(moved)) {
        announce(`Collision detected on ${vehicles.find((v) => v.id === moved.vehicleId)?.label ?? ""}. Change not recommended.`, "assertive");
      } else {
        announce(`${moved.customerName}: ${shortDate(moved.startAt)} to ${shortDate(moved.endAt)}`);
      }
      return next;
    });
  };

  return (
    <div role="region" aria-label="Hire schedule Gantt" className="overflow-x-auto border border-slate-200 rounded">
      <div style={{ minWidth: days * PX_PER_DAY + 220 }}>
        <div className="grid" style={{ gridTemplateColumns: `220px repeat(${days}, ${PX_PER_DAY}px)` }}>
          <div className="sticky left-0 z-10 bg-slate-50 border-b border-r border-slate-200 p-2 text-sm font-semibold">Vehicle</div>
          {Array.from({ length: days }).map((_, i) => {
            const d = new Date(start + i * DAY_MS);
            return (
              <div key={i} className="border-b border-slate-200 text-center text-xs py-1" aria-hidden>
                {d.getDate()}
                {d.getDate() === 1 ? <div className="text-[10px] text-muted">{d.toLocaleString("en-GB", { month: "short" })}</div> : null}
              </div>
            );
          })}
        </div>

        <ul role="list" aria-label="Vehicles">
          {vehicles.map((v) => (
            <li key={v.id} className="grid" style={{ gridTemplateColumns: `220px 1fr`, minHeight: ROW_HEIGHT }}>
              <div className="sticky left-0 z-10 bg-white border-r border-b border-slate-200 p-2 text-sm">{v.label}</div>
              <div className="relative border-b border-slate-200" style={{ height: ROW_HEIGHT }}>
                {bars
                  .filter((b) => b.vehicleId === v.id)
                  .map((b) => {
                    const offset = (+new Date(b.startAt) - start) / DAY_MS;
                    const width = (+new Date(b.endAt) - +new Date(b.startAt)) / DAY_MS;
                    return (
                      <GanttBarEl
                        key={b.id}
                        bar={b}
                        left={offset * PX_PER_DAY}
                        width={Math.max(PX_PER_DAY, width * PX_PER_DAY)}
                        onNudge={nudge}
                        collides={collides(b)}
                      />
                    );
                  })}
              </div>
            </li>
          ))}
        </ul>
      </div>
      <p className="p-2 text-xs text-muted">
        Keyboard: focus a hire, then <kbd>←</kbd>/<kbd>→</kbd> to move, <kbd>Shift</kbd>+<kbd>←</kbd>/<kbd>→</kbd> to resize end,
        <kbd>Alt</kbd>+<kbd>←</kbd>/<kbd>→</kbd> to resize start. Collisions are announced.
      </p>
    </div>
  );
}

function GanttBarEl({
  bar, left, width, onNudge, collides,
}: {
  bar: GanttBar; left: number; width: number;
  onNudge: (id: string, mode: "moveStart" | "moveEnd" | "moveBoth", delta: number) => void;
  collides: boolean;
}) {
  const ref = useRef<HTMLButtonElement>(null);

  const onKey = (e: KeyboardEvent<HTMLButtonElement>) => {
    if (e.key !== "ArrowLeft" && e.key !== "ArrowRight") return;
    e.preventDefault();
    const delta = e.key === "ArrowRight" ? 1 : -1;
    const mode: "moveStart" | "moveEnd" | "moveBoth" =
      e.shiftKey ? "moveEnd" : e.altKey ? "moveStart" : "moveBoth";
    onNudge(bar.id, mode, delta);
  };

  const tone =
    bar.status === "ACTIVE" ? "bg-emerald-100 border-rag-green text-rag-green"
    : bar.status === "SENT_FOR_SIGNATURE" ? "bg-amber-100 border-rag-amber text-rag-amber"
    : "bg-slate-100 border-slate-400 text-ink";

  return (
    <button
      ref={ref}
      type="button"
      onKeyDown={onKey}
      style={{ left, width }}
      className={`absolute top-1 h-8 rounded border px-2 text-xs text-left overflow-hidden whitespace-nowrap ${tone} ${collides ? "ring-2 ring-rag-red" : ""}`}
      aria-label={`Hire for ${bar.customerName}, ${shortDate(bar.startAt)} to ${shortDate(bar.endAt)}, status ${bar.status}${collides ? ", collision" : ""}`}
    >
      {bar.customerName}
    </button>
  );
}
