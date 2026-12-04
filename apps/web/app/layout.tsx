import type { Metadata, Viewport } from 'next';
import { Barlow_Condensed, Inter } from 'next/font/google';
import { Providers } from '@/components/Providers';
import { config } from '@/lib/config';
import './globals.css';

const display = Barlow_Condensed({
  subsets: ['latin'],
  weight: ['600', '800'],
  variable: '--font-display',
  display: 'swap',
});
const body = Inter({ subsets: ['latin'], variable: '--font-body', display: 'swap' });

export const metadata: Metadata = {
  metadataBase: new URL(config.siteUrl),
  title: "Possession — Don't bet on the match. Own it.",
  description:
    'Split your stake across live football micro-moments, watch every moment move your value, sell anytime. On Solana.',
  applicationName: 'Possession',
  appleWebApp: { capable: true, title: 'Possession', statusBarStyle: 'black-translucent' },
  icons: {
    icon: [{ url: '/icons/icon-192.png', sizes: '192x192', type: 'image/png' }],
    apple: '/icons/apple-touch-icon.png',
  },
  openGraph: {
    title: "Possession — Don't bet on the match. Own it.",
    images: ['/api/og?pnl=12.4&score=4-0'],
  },
};

export const viewport: Viewport = {
  width: 'device-width',
  initialScale: 1,
  viewportFit: 'cover',
  themeColor: '#070d0a',
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en" className={`${display.variable} ${body.variable}`}>
      <body className="min-h-dvh text-white antialiased">
        <Providers>{children}</Providers>
      </body>
    </html>
  );
}
