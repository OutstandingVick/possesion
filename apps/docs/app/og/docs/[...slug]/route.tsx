import { source } from '@/lib/source';
import { notFound } from 'next/navigation';
import { ImageResponse } from 'next/og';
import { appName, getPageImageUrl, tagline } from '@/lib/shared';

export const revalidate = false;

/** Per-page OG image in the Possession palette: near-black, purple glow, lime accent. */
export async function GET(_req: Request, { params }: RouteContext<'/og/docs/[...slug]'>) {
  const { slug } = await params;
  const page = source.getPage(slug.slice(0, -1));
  if (!page) notFound();

  return new ImageResponse(
    (
      <div
        style={{
          width: '100%',
          height: '100%',
          display: 'flex',
          flexDirection: 'column',
          justifyContent: 'space-between',
          padding: 72,
          background:
            'radial-gradient(70% 60% at 50% 0%, rgba(99,49,216,0.55), rgba(8,7,11,0) 70%), #08070b',
          color: '#ece9f5',
          fontFamily: 'sans-serif',
        }}
      >
        <div style={{ display: 'flex', alignItems: 'center', gap: 16 }}>
          <div
            style={{
              width: 44,
              height: 44,
              borderRadius: 12,
              background: '#f2ff49',
              color: '#08070b',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              fontSize: 30,
              fontWeight: 800,
            }}
          >
            P
          </div>
          <div style={{ fontSize: 30, color: '#f2ff49', fontWeight: 700 }}>{appName}</div>
          <div
            style={{
              fontSize: 18,
              color: '#b3abc9',
              border: '1px solid rgba(166,140,245,0.4)',
              borderRadius: 999,
              padding: '4px 12px',
            }}
          >
            DOCS
          </div>
        </div>
        <div style={{ display: 'flex', flexDirection: 'column', gap: 20 }}>
          <div style={{ fontSize: 72, fontWeight: 800, textTransform: 'uppercase', lineHeight: 1.05 }}>
            {page.data.title}
          </div>
          {page.data.description && (
            <div style={{ fontSize: 30, color: '#b3abc9', lineHeight: 1.35 }}>{page.data.description}</div>
          )}
        </div>
        <div style={{ fontSize: 22, color: '#a68cf5' }}>{tagline}</div>
      </div>
    ),
    { width: 1200, height: 630 },
  );
}

export function generateStaticParams() {
  return source.getPages().map((page) => ({
    lang: page.locale,
    slug: getPageImageUrl(page).segments,
  }));
}
