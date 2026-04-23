export default function Privacy() {
  return (
    <>
      <h1 className="text-2xl font-semibold mb-4">Privacy notice</h1>
      <p className="mb-3">SalvageHire processes personal data under UK GDPR. This notice summarises the key points; a full DPIA is available on request.</p>
      <h2 className="text-xl font-semibold mt-4 mb-2">What we collect</h2>
      <ul className="list-disc pl-6 space-y-1">
        <li>Name, date of birth, address, phone, email.</li>
        <li>Front and back images of your UK driving licence.</li>
        <li>Electronic signature (your typed name) and the timestamp we received your consent.</li>
        <li>Records related to any hires, fines and invoices.</li>
      </ul>
      <h2 className="text-xl font-semibold mt-4 mb-2">Retention</h2>
      <p>We keep hire-related records for 6 years to meet HMRC and insurance obligations. After that, records are erased or anonymised.</p>
      <h2 className="text-xl font-semibold mt-4 mb-2">Your rights</h2>
      <ul className="list-disc pl-6 space-y-1">
        <li>Access a copy of your data.</li>
        <li>Correct inaccurate data.</li>
        <li>Ask for erasure (we verify there are no outstanding legal retention obligations first).</li>
        <li>Restrict or object to certain processing.</li>
        <li>Complain to the ICO.</li>
      </ul>
    </>
  );
}
