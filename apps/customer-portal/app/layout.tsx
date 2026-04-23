import "../styles/globals.css";

export const metadata = {
  title: "SalvageHire · Customer portal",
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en-GB">
      <body className="bg-white text-slate-900 antialiased">
        <a href="#main" className="sr-only focus:not-sr-only bg-slate-900 text-white p-2">Skip to main content</a>
        <main id="main" className="max-w-xl mx-auto p-6">{children}</main>
      </body>
    </html>
  );
}
