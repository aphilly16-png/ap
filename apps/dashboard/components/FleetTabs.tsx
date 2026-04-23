"use client";

import * as Tabs from "@radix-ui/react-tabs";
import { Copy, Phone, ExternalLink } from "lucide-react";
import { useAnnounce } from "./LiveRegion";

interface VehicleView {
  id: string;
  vrn: string;
  make: string;
  model: string;
  year: number;
  v5cRef: string | null;
  motExpiryLabel: string;
  taxStatus: string;
  taxDueDateLabel: string;
  mileage: number | null;
  rag: "GREEN" | "AMBER" | "RED";
  services: { id: string; kind: string; dueAt: string; dealer: string | null; phone: string | null }[];
}

export function FleetTabs({ vehicles }: { vehicles: VehicleView[] }) {
  const announce = useAnnounce();

  const copy = async (text: string, label: string) => {
    try {
      await navigator.clipboard.writeText(text);
      announce(`${label} copied to clipboard`);
    } catch {
      announce(`Could not copy ${label}`, "assertive");
    }
  };

  return (
    <Tabs.Root defaultValue="service" className="w-full">
      <Tabs.List aria-label="Fleet areas" className="flex gap-2 border-b border-slate-200 mb-4">
        {[
          ["service", "Book Service"],
          ["mot", "MOT"],
          ["tax", "Road Tax"],
        ].map(([v, label]) => (
          <Tabs.Trigger
            key={v}
            value={v}
            className="px-4 py-2 text-sm data-[state=active]:border-b-2 data-[state=active]:border-brand data-[state=active]:font-semibold"
          >
            {label}
          </Tabs.Trigger>
        ))}
      </Tabs.List>

      <Tabs.Content value="service">
        <ul role="list" className="space-y-2">
          {vehicles.map((v) => {
            const dealerSvc = v.services[0];
            return (
              <li key={v.id} className="rounded border border-slate-200 p-4">
                <h2 className="font-semibold">{v.vrn} · {v.make} {v.model} {v.year}</h2>
                <p className="text-sm text-muted">Mileage: {v.mileage?.toLocaleString() ?? "—"}</p>
                {dealerSvc?.dealer ? (
                  <div className="mt-2 flex items-center gap-3 text-sm">
                    <span>Nearest dealer: {dealerSvc.dealer}</span>
                    {dealerSvc.phone ? (
                      <a href={`tel:${dealerSvc.phone}`} className="inline-flex items-center gap-1 underline" aria-label={`Call ${dealerSvc.dealer}`}>
                        <Phone aria-hidden className="h-4 w-4" />
                        {dealerSvc.phone}
                      </a>
                    ) : null}
                  </div>
                ) : (
                  <p className="text-sm text-muted mt-2">No dealer lookup yet.</p>
                )}
              </li>
            );
          })}
        </ul>
      </Tabs.Content>

      <Tabs.Content value="mot">
        <table className="w-full text-sm" aria-label="MOT schedule">
          <thead>
            <tr className="text-left border-b border-slate-200">
              <th scope="col" className="p-2">VRN</th>
              <th scope="col" className="p-2">Vehicle</th>
              <th scope="col" className="p-2">MOT expires</th>
            </tr>
          </thead>
          <tbody>
            {vehicles.map((v) => (
              <tr key={v.id} className="border-b border-slate-100">
                <td className="p-2 font-mono">{v.vrn}</td>
                <td className="p-2">{v.make} {v.model}</td>
                <td className="p-2">{v.motExpiryLabel}</td>
              </tr>
            ))}
          </tbody>
        </table>
        <p className="mt-3 text-sm text-muted">
          A 7-day-before reminder is written to the operator's business calendar when MOT is synced.
        </p>
      </Tabs.Content>

      <Tabs.Content value="tax">
        <ul role="list" className="space-y-2">
          {vehicles.map((v) => (
            <li key={v.id} className="rounded border border-slate-200 p-4">
              <div className="flex items-center gap-3">
                <h2 className="font-semibold">{v.vrn}</h2>
                <span
                  className={
                    v.taxStatus === "Taxed" ? "text-rag-green" :
                    v.taxStatus === "SORN" ? "text-rag-red" :
                    "text-rag-amber"
                  }
                >
                  {v.taxStatus}
                </span>
                <span className="text-muted text-sm">Due: {v.taxDueDateLabel}</span>
              </div>

              <dl className="mt-2 grid grid-cols-1 sm:grid-cols-2 gap-2 text-sm">
                <div>
                  <dt className="text-muted">VRN (for quick copy)</dt>
                  <dd className="flex items-center gap-2">
                    <code>{v.vrn}</code>
                    <button
                      type="button"
                      onClick={() => copy(v.vrn, `VRN ${v.vrn}`)}
                      className="inline-flex items-center gap-1 rounded border border-slate-300 px-2 py-1 text-xs"
                      aria-label={`Copy VRN ${v.vrn}`}
                    >
                      <Copy aria-hidden className="h-3 w-3" />Copy
                    </button>
                  </dd>
                </div>
                <div>
                  <dt className="text-muted">V5C 11-digit reference</dt>
                  <dd className="flex items-center gap-2">
                    <code>{v.v5cRef ?? "not set"}</code>
                    {v.v5cRef ? (
                      <button
                        type="button"
                        onClick={() => copy(v.v5cRef!, "V5C reference")}
                        className="inline-flex items-center gap-1 rounded border border-slate-300 px-2 py-1 text-xs"
                        aria-label={`Copy V5C reference for ${v.vrn}`}
                      >
                        <Copy aria-hidden className="h-3 w-3" />Copy
                      </button>
                    ) : null}
                  </dd>
                </div>
              </dl>

              <a
                href="https://www.gov.uk/vehicle-tax"
                target="_blank"
                rel="noreferrer noopener"
                className="mt-3 inline-flex items-center gap-1 rounded bg-brand px-3 py-2 text-sm text-brand-fg"
                aria-label={`Tax ${v.vrn} on gov.uk (opens in a new tab)`}
              >
                Tax this vehicle
                <ExternalLink aria-hidden className="h-4 w-4" />
              </a>
            </li>
          ))}
        </ul>
      </Tabs.Content>
    </Tabs.Root>
  );
}
