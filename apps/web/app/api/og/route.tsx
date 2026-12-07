import { ImageResponse } from 'next/og';

export const runtime = 'edge';

const SLOTS: Record<number, [number, number][]> = {
  0: [],
  1: [[50, 50]],
  2: [
    [30, 50],
    [70, 50],
  ],
  3: [
    [50, 28],
    [25, 70],
    [75, 70],
  ],
  4: [
    [30, 28],
    [70, 28],
    [30, 72],
    [70, 72],
  ],
  5: [
    [50, 20],
    [22, 48],
    [78, 48],
    [33, 80],
    [67, 80],
  ],
};

/** Share card: "Possession · LIV 4–0 MUN · My squad +X%" with the pitch. 1200x630. */
/** TTF from Google Fonts (satori can't read woff2); a non-browser UA gets one truetype file. */
async function googleFont(family: string, weight: number): Promise<ArrayBuffer | null> {
  try {
    const css = await (
      await fetch(`https://fonts.googleapis.com/css2?family=${family}:wght@${weight}`, {
        cache: 'force-cache',
      })
    ).text();
    const url = css.match(/src: url\((.+?)\) format\('(?:truetype|opentype)'\)/)?.[1];
    if (!url) return null;
    return await (await fetch(url, { cache: 'force-cache' })).arrayBuffer();
  } catch {
    return null;
  }
}

let fonts:
  Promise<{ name: string; data: ArrayBuffer; weight: 400 | 700 | 800 | 900 }[]> | undefined;
function loadFonts() {
  fonts ??= Promise.all([
    googleFont('Barlow+Condensed', 800).then(
      (d) => d && { name: 'Barlow Condensed', data: d, weight: 800 as const },
    ),
    googleFont('Barlow+Condensed', 900).then(
      (d) => d && { name: 'Barlow Condensed', data: d, weight: 900 as const },
    ),
    googleFont('Inter', 400).then((d) => d && { name: 'Inter', data: d, weight: 400 as const }),
    googleFont('Inter', 700).then((d) => d && { name: 'Inter', data: d, weight: 700 as const }),
  ]).then((all) => all.filter((f): f is NonNullable<typeof f> => !!f));
  return fonts;
}

export async function GET(req: Request) {
  const loaded = await loadFonts();
  const q = new URL(req.url).searchParams;
  const pnl = Number(q.get('pnl') ?? 0);
  const score = (q.get('score') ?? '0-0').replace('-', '–');
  const rank = q.get('rank');
  const legs = (q.get('legs') ?? '')
    .split('|')
    .filter(Boolean)
    .slice(0, 5)
    .map((s) => {
      const [label = '', side = 'yes', status = 'open'] = s.split('~');
      return { label, side, status };
    });
  const badges = (q.get('badges') ?? '').split(',').filter(Boolean);
  const BADGE: Record<string, string> = {
    'hat-trick': 'HAT-TRICK',
    'clean-sheet': 'CLEAN SHEET',
    'super-sub': 'SUPER SUB',
    'giant-killer': 'GIANT KILLER',
  };
  const up = pnl >= 0;
  const slots = SLOTS[legs.length] ?? [];

  return new ImageResponse(
    <div
      style={{
        width: '100%',
        height: '100%',
        display: 'flex',
        background: '#070d0a',
        color: 'white',
        fontFamily: loaded.length ? 'Inter, "Barlow Condensed"' : 'sans-serif',
      }}
    >
      <div
        style={{
          display: 'flex',
          flexDirection: 'column',
          justifyContent: 'space-between',
          padding: 56,
          width: 640,
        }}
      >
        <div
          style={{
            display: 'flex',
            fontSize: 34,
            fontWeight: 800,
            letterSpacing: 4,
            fontFamily: 'Barlow Condensed',
          }}
        >
          POSSESSION<span style={{ color: '#f2ff49' }}>.</span>
        </div>
        <div style={{ display: 'flex', flexDirection: 'column' }}>
          <div
            style={{
              display: 'flex',
              fontSize: 44,
              fontWeight: 700,
              color: 'rgba(255,255,255,0.75)',
            }}
          >
            LIV {score} MUN
          </div>
          <div
            style={{ display: 'flex', fontSize: 40, marginTop: 18, color: 'rgba(255,255,255,0.7)' }}
          >
            My squad
          </div>
          <div
            style={{
              display: 'flex',
              fontSize: 150,
              fontWeight: 900,
              fontFamily: 'Barlow Condensed',
              lineHeight: 1,
              color: up ? '#3dffa0' : '#ff5470',
            }}
          >
            {`${up ? '+' : ''}${pnl.toFixed(1)}%`}
          </div>
          {rank && (
            <div
              style={{ display: 'flex', fontSize: 30, marginTop: 12, color: '#f2ff49' }}
            >{`#${rank} on the leaderboard`}</div>
          )}
        </div>
        <div style={{ display: 'flex', gap: 12, flexWrap: 'wrap' }}>
          {badges.map((b) => (
            <div
              key={b}
              style={{
                display: 'flex',
                fontSize: 24,
                padding: '8px 16px',
                borderRadius: 999,
                background: 'rgba(198,255,61,0.15)',
                color: '#f2ff49',
              }}
            >
              {BADGE[b] ?? b}
            </div>
          ))}
          {!badges.length && (
            <div style={{ display: 'flex', fontSize: 26, color: 'rgba(255,255,255,0.6)' }}>
              Don&apos;t bet on the match. Own it.
            </div>
          )}
        </div>
      </div>
      <div
        style={{
          display: 'flex',
          position: 'relative',
          margin: 40,
          marginLeft: 0,
          flex: 1,
          borderRadius: 36,
          border: '4px solid rgba(255,255,255,0.18)',
          background: 'linear-gradient(180deg, #1d6b43 0%, #0a2b1c 100%)',
        }}
      >
        <div
          style={{
            display: 'flex',
            position: 'absolute',
            left: 0,
            right: 0,
            top: '50%',
            borderTop: '4px solid rgba(255,255,255,0.18)',
          }}
        />
        <div
          style={{
            display: 'flex',
            position: 'absolute',
            left: 170,
            top: 205,
            width: 140,
            height: 140,
            borderRadius: 999,
            border: '4px solid rgba(255,255,255,0.18)',
          }}
        />
        {legs.map((l, i) => {
          const [x, y] = slots[i]!;
          return (
            <div
              key={i}
              style={{
                display: 'flex',
                flexDirection: 'column',
                alignItems: 'center',
                position: 'absolute',
                left: `${x}%`,
                top: `${y}%`,
                transform: 'translate(-50%, -50%)',
              }}
            >
              <div
                style={{
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  width: 84,
                  height: 84,
                  borderRadius: 20,
                  fontSize: 40,
                  fontWeight: 900,
                  fontFamily: 'Barlow Condensed',
                  color: '#070d0a',
                  background: l.side === 'yes' ? '#f2ff49' : '#ffffff',
                  opacity: l.status === 'lost' ? 0.45 : 1,
                }}
              >
                {String(i + 1)}
              </div>
              <div
                style={{
                  display: 'flex',
                  marginTop: 8,
                  fontSize: 22,
                  fontWeight: 800,
                  fontFamily: 'Barlow Condensed',
                  padding: '2px 10px',
                  borderRadius: 8,
                  background: 'rgba(7,13,10,0.8)',
                }}
              >
                {l.label.replace(/[^\x20-\x7E]/g, '').trim() || 'LEG'}
              </div>
              {l.status !== 'open' && (
                <div
                  style={{
                    display: 'flex',
                    marginTop: 4,
                    fontSize: 18,
                    fontWeight: 900,
                    fontFamily: 'Barlow Condensed',
                    padding: '1px 8px',
                    borderRadius: 6,
                    color:
                      l.status === 'won' ? '#3dffa0' : l.status === 'lost' ? '#ff5470' : '#ffffff',
                    border: `2px solid ${l.status === 'won' ? '#3dffa0' : l.status === 'lost' ? '#ff5470' : '#ffffff'}`,
                  }}
                >
                  {l.status.toUpperCase()}
                </div>
              )}
            </div>
          );
        })}
      </div>
    </div>,
    { width: 1200, height: 630, fonts: loaded.length ? loaded : undefined },
  );
}
