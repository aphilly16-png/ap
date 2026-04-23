import Link from "next/link";
import { Users, Calendar, FileWarning, Wrench, ShoppingBag, BarChart3, ShieldCheck, Activity } from "lucide-react";

const items = [
  { href: "/",               label: "Overview",         icon: BarChart3 },
  { href: "/hires",          label: "Hires & Gantt",    icon: Calendar },
  { href: "/customers",      label: "Customers",        icon: Users },
  { href: "/fines",          label: "Fines & PCNs",     icon: FileWarning },
  { href: "/fleet",          label: "Fleet",            icon: Wrench },
  { href: "/procurement",    label: "Procurement",      icon: ShoppingBag },
  { href: "/approvals",      label: "Approval queue",   icon: ShieldCheck },
  { href: "/activity",       label: "Agent activity",   icon: Activity },
];

export function SidebarNav() {
  return (
    <nav aria-label="Primary" className="w-56 shrink-0 border-r border-slate-200 p-4">
      <div className="mb-4 font-semibold text-lg">
        <span aria-hidden>🚗 </span>
        SalvageHire
      </div>
      <ul className="flex flex-col gap-1">
        {items.map(({ href, label, icon: Icon }) => (
          <li key={href}>
            <Link
              href={href}
              className="flex items-center gap-2 rounded px-3 py-2 text-sm text-ink hover:bg-slate-100 focus-visible:bg-slate-100"
            >
              <Icon aria-hidden className="h-4 w-4" />
              <span>{label}</span>
            </Link>
          </li>
        ))}
      </ul>
    </nav>
  );
}
