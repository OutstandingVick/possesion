'use client';
/** The Possession mascot mark: a P with a face, kicking a ball. Paints in currentColor. */
import { useId } from 'react';

export function Mark({
  size = 28,
  className = '',
  title,
}: {
  size?: number;
  className?: string;
  title?: string;
}) {
  const id = `face-${useId().replace(/:/g, '')}`;
  return (
    <svg
      viewBox="0 0 100 100"
      width={size}
      height={size}
      fill="currentColor"
      className={className}
      role={title ? 'img' : undefined}
      aria-label={title}
      aria-hidden={title ? undefined : true}
    >
      <defs>
        <mask id={id}>
          <rect width="100" height="100" fill="#fff" />
          <rect x="45" y="31" width="8" height="13" rx="1.5" fill="#000" />
          <rect x="61" y="31" width="8" height="13" rx="1.5" fill="#000" />
          <path d="M48 53h18v3a9 9 0 0 1-18 0z" fill="#000" />
        </mask>
      </defs>
      <g mask={`url(#${id})`}>
        <rect x="16" y="12" width="22" height="70" rx="6" />
        <circle cx="54" cy="40" r="30" />
        <rect x="16" y="76" width="36" height="12" rx="6" />
      </g>
      <path
        fillRule="evenodd"
        d="M77 75a10 10 0 1 1 0 20a10 10 0 0 1 0-20zm0 5.5l4 2.9-1.5 4.6h-5l-1.5-4.6z"
      />
    </svg>
  );
}
