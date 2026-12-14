import './globals.css';
import OfflineInit from '../components/OfflineInit';

export const metadata = {
  title: 'ውሉደ ያሬድ ዘ-ጃቴ',
  description: 'የጃቴ ቅድስት ኪዳነ ምሕረት ካቴድራል ዲያቆናት ማኅበር',
};

export const viewport = {
  width: 'device-width',
  initialScale: 1,
  maximumScale: 1,
  themeColor: '#0F2042',
};

export default function RootLayout({ children }) {
  return (
    <html lang="am">
      <body className="min-h-screen bg-[#f6f4ee] text-slate-900 antialiased">
        <OfflineInit />
        {children}
      </body>
    </html>
  );
}
