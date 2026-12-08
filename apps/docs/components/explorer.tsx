import { explorer, PROGRAM_ID } from '@/lib/shared';

/** Link to Solana Explorer (devnet). <Explorer tx="..." /> or <Explorer address="..." /> (defaults to the program). */
export function Explorer({
  tx,
  address,
  children,
}: {
  tx?: string;
  address?: string;
  children?: React.ReactNode;
}) {
  const id = tx ?? address ?? PROGRAM_ID;
  const label = children ?? `${id.slice(0, 6)}…${id.slice(-6)}`;
  return (
    <a
      href={explorer(tx ? 'tx' : 'address', id)}
      target="_blank"
      rel="noreferrer"
      className="font-mono text-[0.9em] text-brand-purple-soft underline decoration-dotted underline-offset-4 hover:text-brand-lime"
    >
      {label} ↗
    </a>
  );
}
