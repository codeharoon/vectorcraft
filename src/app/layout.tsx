import type { Metadata } from 'next';
import { Instrument_Sans, JetBrains_Mono } from 'next/font/google';
import { SiteFooter } from '@/components/SiteFooter';
import { SiteNav } from '@/components/SiteNav';
import { TransferProvider } from '@/context/TransferContext';
import { SITE_URL } from '@/lib/seo';
import './globals.css';

const instrumentSans = Instrument_Sans({
  subsets: ['latin'],
  weight: ['500', '600', '700'],
  variable: '--font-sans',
  display: 'swap',
});

const jetbrainsMono = JetBrains_Mono({
  subsets: ['latin'],
  weight: ['400', '500'],
  variable: '--font-mono',
  display: 'swap',
});

export const metadata: Metadata = {
  metadataBase: new URL(SITE_URL),
  title: {
    default: 'VectorCraft — Free Image to Vector Converter (SVG, DXF, EPS, Vector PDF)',
    template: '%s',
  },
  description:
    'Convert PNG, JPG, WebP, GIF, and BMP images into crisp shared-boundary SVG, AutoCAD DXF, PostScript EPS, and native Vector PDF graphics for free—no signup required.',
  icons: {
    icon: "data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 32 32'%3E%3Crect width='32' height='32' rx='8' fill='%23171614'/%3E%3Cpath d='M9 23L22 10M15 9l8 8-6 6-8-8 6-6z' stroke='%23ffffff' stroke-width='2.2' fill='none' stroke-linecap='round' stroke-linejoin='round'/%3E%3Ccircle cx='10' cy='22' r='2.2' fill='%23d44726'/%3E%3C/svg%3E",
  },
  robots: {
    index: true,
    follow: true,
  },
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html
      lang="en"
      className={`${instrumentSans.variable} ${jetbrainsMono.variable}`}
      suppressHydrationWarning
    >
      <body suppressHydrationWarning>
        <TransferProvider>
          <div className="app-frame">
            <SiteNav />
            <div className="app-content">{children}</div>
            <SiteFooter />
          </div>
        </TransferProvider>
      </body>
    </html>
  );
}
