export default function PcnUpload() {
  return (
    <>
      <h1 className="text-2xl font-semibold mb-2">Received a fine?</h1>
      <p className="mb-4 text-sm">Upload a photo of the PCN. Our agent will extract the details and follow up.</p>
      <form action="/api/pcn" method="post" encType="multipart/form-data" className="space-y-4">
        <div>
          <label htmlFor="scan" className="block font-medium">PCN photo</label>
          <input id="scan" name="scan" type="file" accept="image/*" capture="environment" required />
        </div>
        <div>
          <label htmlFor="vrn" className="block font-medium">Vehicle VRN</label>
          <input id="vrn" name="vrn" type="text" className="border rounded px-2 py-1" required />
        </div>
        <button type="submit" className="rounded bg-slate-900 px-4 py-2 text-white">Upload</button>
      </form>
    </>
  );
}
