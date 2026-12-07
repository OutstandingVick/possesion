/** The pixel mascot with a speech bubble: used for commentary and tips. */
import { Pixel } from './landing/Pixel';
import { MASCOT } from './landing/sprites';

export function MascotSays({ children, size = 44 }: { children: React.ReactNode; size?: number }) {
  return (
    <div className="flex items-end gap-2">
      <Pixel sprite={MASCOT} size={size} className="bob shrink-0" />
      <div className="glass cut-sm edge-lime flex-1 px-3 py-2 text-sm">{children}</div>
    </div>
  );
}
