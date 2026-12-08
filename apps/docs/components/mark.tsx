/** The Possession mark, inlined (same artwork as public/brand/mark.svg) so it paints with the HTML. */
const INNER = '<defs> <mask id="face"> <rect width="100" height="100" fill="#fff"/> <rect x="45" y="31" width="8" height="13" rx="1.5" fill="#000"/> <rect x="61" y="31" width="8" height="13" rx="1.5" fill="#000"/> <path d="M48 53h18v3a9 9 0 0 1-18 0z" fill="#000"/> </mask> </defs> <g mask="url(#face)"> <rect x="16" y="12" width="22" height="70" rx="6"/> <circle cx="54" cy="40" r="30"/> <rect x="16" y="76" width="36" height="12" rx="6"/> </g> <path fill-rule="evenodd" d="M77 75a10 10 0 1 1 0 20a10 10 0 0 1 0-20zm0 5.5l4 2.9-1.5 4.6h-5l-1.5-4.6z"/>';

export function Mark({ size = 24, className = '' }: { size?: number; className?: string }) {
  // Each instance gets its own mask id (the artwork uses url(#face)).
  const id = `face-${size}`;
  return (
    <svg
      xmlns="http://www.w3.org/2000/svg"
      viewBox="0 0 100 100"
      width={size}
      height={size}
      fill="#F2FF49"
      aria-hidden
      className={className}
      dangerouslySetInnerHTML={{ __html: INNER.replaceAll('id="face"', `id="${id}"`).replaceAll('url(#face)', `url(#${id})`) }}
    />
  );
}

export function Wordmark() {
  return (
    <span className="inline-flex items-center gap-2">
      <Mark size={24} />
      <span className="brand-logo text-[17px] text-brand-lime">Possession</span>
      <span className="rounded-full border border-fd-border px-1.5 py-0.5 font-mono text-[10px] uppercase tracking-wider text-fd-muted-foreground">
        Docs
      </span>
    </span>
  );
}
