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
  metadataBase: new URL('https://www.editinpdf.my.id'),
  title: 'editinPDF - PDF Editor Online Gratis & Aman',
  description:
    'Edit PDF online dengan mudah, aman, dan tanpa batas langsung di browser tanpa unggah ke server. Ubah teks, tambah tanda tangan digital, stempel, gambar, hingga coret revisi secara gratis.',
  keywords: [
    'editinPDF',
    'edit pdf online',
    'pdf editor online',
    'edit pdf gratis',
    'ubah teks pdf',
    'tanda tangan pdf online',
    'stempel pdf',
    'edit pdf aman',
  ],
  authors: [{ name: 'Bayu Herlambang' }],
  creator: 'Bayu Herlambang',
  alternates: {
    canonical: 'https://www.editinpdf.my.id',
  },
  robots: {
    index: true,
    follow: true,
    googleBot: {
      index: true,
      follow: true,
      'max-snippet': -1,
      'max-image-preview': 'large',
    },
  },
  icons: {
    icon: '/logoEditinPDF.png',
    shortcut: '/logoEditinPDF.png',
    apple: '/logoEditinPDF.png',
  },
  openGraph: {
    title: 'editinPDF - PDF Editor Online Gratis & Aman',
    description:
      'Edit dokumen PDF langsung di browser tanpa instal aplikasi dan tanpa unggah ke server. Praktis, cepat, dan 100% privat.',
    url: 'https://www.editinpdf.my.id',
    siteName: 'editinPDF',
    images: [
      {
        url: '/logoEditinPDF.png',
        width: 512,
        height: 512,
        alt: 'Logo editinPDF',
      },
    ],
    locale: 'id_ID',
    type: 'website',
  },
  twitter: {
    card: 'summary',
    title: 'editinPDF - PDF Editor Online Gratis & Aman',
    description:
      'Edit dokumen PDF langsung di browser tanpa unggah ke server. Ubah teks, tanda tangan, stempel, hingga coret revisi.',
    images: ['/logoEditinPDF.png'],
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