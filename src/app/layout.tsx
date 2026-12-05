import type { Metadata } from 'next';
import { Great_Vibes, JetBrains_Mono, Plus_Jakarta_Sans } from 'next/font/google';
import './globals.css';

const jakartaSans = Plus_Jakarta_Sans({
  subsets: ['latin'],
  variable: '--font-sans',
  display: 'swap',
});

const jetbrainsMono = JetBrains_Mono({
  subsets: ['latin'],
  variable: '--font-mono',
  display: 'swap',
});

const greatVibes = Great_Vibes({
  weight: '400',
  subsets: ['latin'],
  variable: '--font-script',
  display: 'swap',
});

export const metadata: Metadata = {
  title: 'PDF Editor Online – Edit Dokumen PDF dengan Aman',
  description:
    'Edit PDF online dengan mudah, aman, dan tanpa batas. Gunakan berbagai fitur PDF editor untuk mengelola dokumen PDF tanpa ribet dan gratis.',
  icons: {
    icon: '/logoEditinPDF.png',
    shortcut: '/logoEditinPDF.png',
    apple: '/logoEditinPDF.png',
  },
};

export default function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <html
      lang="id"
      className={`${jakartaSans.variable} ${jetbrainsMono.variable} ${greatVibes.variable} scroll-smooth`}
    >
      <body className="font-sans antialiased bg-slate-50 text-slate-900">
        {children}
      </body>
    </html>
  );
}