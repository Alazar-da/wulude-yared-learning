import "./globals.css";

export const metadata = { title: "ውሉደ ያሬድ" };

export default function RootLayout({ children }) {
  return (
    <html lang="am">
      <body className="min-h-screen bg-stone-50 text-stone-900">{children}</body>
    </html>
  );
}
