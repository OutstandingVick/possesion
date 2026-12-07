/**
 * Renders the emoji keys used in data (commentary, markets, badges) as Tabler icons, so every
 * icon in the app comes from one set. Unknown keys fall back to the emoji itself.
 */
import {
  IconBallFootball,
  IconCards,
  IconChartLine,
  IconCircleCheck,
  IconCircleX,
  IconCrown,
  IconFlag,
  IconFlame,
  IconHandStop,
  IconLock,
  IconPaw,
  IconRepeat,
  IconSword,
  IconTarget,
  IconTie,
  IconTrophy,
  IconCash,
  IconDeviceGamepad2,
  type Icon,
} from '@tabler/icons-react';

/** Card colours stay meaningful: yellow card vs red card. */
const MAP: Record<string, { icon: Icon; color?: string }> = {
  '⚽': { icon: IconBallFootball },
  '🟨': { icon: IconCards, color: '#f5d90a' },
  '🟥': { icon: IconCards, color: '#ff5470' },
  '🚩': { icon: IconFlag },
  '🎯': { icon: IconTarget },
  '🏆': { icon: IconTrophy },
  '🔒': { icon: IconLock },
  '📈': { icon: IconChartLine },
  '💸': { icon: IconCash },
  '👾': { icon: IconDeviceGamepad2 },
  '🔥': { icon: IconFlame },
  '🦁': { icon: IconPaw },
  '👑': { icon: IconCrown },
  '🎩': { icon: IconTie },
  '🧤': { icon: IconHandStop },
  '🔁': { icon: IconRepeat },
  '🗡️': { icon: IconSword },
  '✅': { icon: IconCircleCheck, color: '#3dffa0' },
  '❌': { icon: IconCircleX, color: '#ff5470' },
};

export function Glyph({
  e,
  size = 18,
  className = '',
  stroke = 2,
}: {
  e: string;
  size?: number | string;
  className?: string;
  stroke?: number;
}) {
  const hit = MAP[e];
  if (!hit) return <span className={className}>{e}</span>;
  const I = hit.icon;
  return (
    <I
      size={size}
      stroke={stroke}
      className={`inline-block shrink-0 align-[-0.15em] ${className}`}
      style={hit.color ? { color: hit.color } : undefined}
      aria-hidden
    />
  );
}
