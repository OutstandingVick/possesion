/** Pixel-art sprite from a text grid. Each character maps to a palette colour; '.' is empty. */
export type Sprite = { rows: string[]; palette: Record<string, string> };

export function Pixel({
  sprite,
  size = 64,
  className = '',
  title,
}: {
  sprite: Sprite;
  size?: number;
  className?: string;
  title?: string;
}) {
  const h = sprite.rows.length;
  const w = Math.max(...sprite.rows.map((r) => r.length));
  const rects: React.ReactNode[] = [];
  sprite.rows.forEach((row, y) => {
    // Merge horizontal runs of one colour into a single rect to keep the DOM small.
    let x = 0;
    while (x < row.length) {
      const c = row[x]!;
      let end = x + 1;
      while (end < row.length && row[end] === c) end++;
      const fill = sprite.palette[c];
      if (c !== '.' && fill)
        rects.push(<rect key={`${x}-${y}`} x={x} y={y} width={end - x} height={1} fill={fill} />);
      x = end;
    }
  });
  return (
    <svg
      viewBox={`0 0 ${w} ${h}`}
      width={size}
      height={(size * h) / w}
      shapeRendering="crispEdges"
      className={className}
      role={title ? 'img' : undefined}
      aria-label={title}
      aria-hidden={title ? undefined : true}
    >
      {rects}
    </svg>
  );
}
