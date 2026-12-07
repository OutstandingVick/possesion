'use client';
/** Pixel QR code as an SVG (one rect per dark run), so it matches the arcade art. */
import qrcode from 'qrcode-generator';
import { useMemo } from 'react';

export function QrCode({ value, className = '' }: { value: string; className?: string }) {
  const { n, rects } = useMemo(() => {
    const qr = qrcode(0, 'M');
    qr.addData(value);
    qr.make();
    const n = qr.getModuleCount();
    const rects: { x: number; y: number; w: number }[] = [];
    for (let y = 0; y < n; y++) {
      let x = 0;
      while (x < n) {
        if (!qr.isDark(y, x)) {
          x++;
          continue;
        }
        let end = x + 1;
        while (end < n && qr.isDark(y, end)) end++;
        rects.push({ x, y, w: end - x });
        x = end;
      }
    }
    return { n, rects };
  }, [value]);
  return (
    <svg
      viewBox={`-2 -2 ${n + 4} ${n + 4}`}
      shapeRendering="crispEdges"
      role="img"
      aria-label={`QR code for ${value}`}
      className={className}
    >
      <rect x={-2} y={-2} width={n + 4} height={n + 4} fill="#fff" />
      {rects.map((r) => (
        <rect key={`${r.x}-${r.y}`} x={r.x} y={r.y} width={r.w} height={1} fill="#0a0a0c" />
      ))}
    </svg>
  );
}
