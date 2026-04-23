import Link from "next/link";

export default function Home() {
  return (
    <>
      <h1 className="text-2xl font-semibold mb-4">SalvageHire customer portal</h1>
      <ul className="space-y-2 list-disc pl-5">
        <li><Link className="underline" href="/onboard">Complete onboarding (identity + consent)</Link></li>
        <li><Link className="underline" href="/pcn">Upload a PCN / fine you've received</Link></li>
      </ul>
    </>
  );
}
