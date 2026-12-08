import { RootProvider } from 'fumadocs-ui/provider/next';
import type { Metadata, Viewport } from 'next';
import 'katex/dist/katex.min.css';
import './global.css';
import { brandFontVars } from '@/lib/fonts';
import { appName, siteUrl, tagline } from '@/lib/shared';

export const metadata: Metadata = {
  metadataBase: new URL(siteUrl),
  title: { default: `${appName} Docs`, template: `%s · ${appName} Docs` },
  description: `${tagline} Live football prediction slips on Solana: how it works, architecture, program and API reference.`,
  icons: { icon: '/docs-static/brand/mark.svg' },
};

export const viewport: Viewport = { themeColor: '#08070b' };

export default function Layout({ children }: LayoutProps<'/'>) {
  return (
    <html lang="en" className={`${brandFontVars} dark`} suppressHydrationWarning>
      <body className="flex min-h-screen flex-col">
        <RootProvider theme={{ defaultTheme: 'dark' }}>{children}</RootProvider>
      </body>
    </html>
  );
}
