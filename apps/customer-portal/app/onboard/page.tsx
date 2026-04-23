import { OnboardForm } from "@/components/OnboardForm";

export default function Onboard() {
  return (
    <>
      <h1 className="text-2xl font-semibold mb-2">Identity & consent</h1>
      <p className="mb-4 text-sm">
        We need your driving licence and a few details so we can verify you before handing over a vehicle.
        Your data is processed under UK GDPR — see our{" "}
        <a className="underline" href="/privacy">privacy notice</a> for retention and your rights.
      </p>
      <OnboardForm />
    </>
  );
}
