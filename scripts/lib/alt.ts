// Address Lookup Table helpers: create once per match, extend with any missing addresses.
import {
  AddressLookupTableAccount,
  AddressLookupTableProgram,
  type Connection,
  type Keypair,
  PublicKey,
  Transaction,
  sendAndConfirmTransaction,
} from '@solana/web3.js';

const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));
/** Addresses per extend instruction (keeps each tx well under the size limit). */
const EXTEND_CHUNK = 20;

export async function fetchAlt(conn: Connection, address: PublicKey) {
  return (await conn.getAddressLookupTable(address)).value;
}

/**
 * Ensure a lookup table holding `addresses` exists. Reuses `existing` when given, appending only
 * missing entries, and waits until the new entries are usable (one slot after the extend).
 */
export async function ensureAlt(
  conn: Connection,
  payer: Keypair,
  addresses: PublicKey[],
  existing?: PublicKey,
): Promise<{
  address: PublicKey;
  table: AddressLookupTableAccount;
  created: boolean;
  added: number;
}> {
  let address = existing;
  let created = false;
  let current = address ? await fetchAlt(conn, address) : null;
  if (!current) {
    // Load-balanced RPC nodes can disagree on "recent" slots: retry with a fresh one.
    let alt: PublicKey | undefined;
    for (let attempt = 1; !alt; attempt++) {
      const slot = await conn.getSlot('confirmed');
      const [ix, addr] = AddressLookupTableProgram.createLookupTable({
        authority: payer.publicKey,
        payer: payer.publicKey,
        recentSlot: slot - 1,
      });
      try {
        await sendAndConfirmTransaction(conn, new Transaction().add(ix), [payer]);
        alt = addr;
      } catch (err) {
        if (
          attempt >= 5 ||
          !/not a recent slot/.test(
            String((err as { transactionLogs?: string[] }).transactionLogs ?? err),
          )
        )
          throw err;
        await sleep(1_000);
      }
    }
    address = alt;
    created = true;
    for (let i = 0; i < 30 && !current; i++) {
      current = await fetchAlt(conn, alt);
      if (!current) await sleep(500);
    }
    if (!current) throw new Error(`lookup table ${alt.toBase58()} not visible`);
  }
  const have = new Set(current.state.addresses.map((a) => a.toBase58()));
  const missing = addresses.filter((a, i) => {
    const k = a.toBase58();
    return !have.has(k) && addresses.findIndex((b) => b.toBase58() === k) === i;
  });
  for (let i = 0; i < missing.length; i += EXTEND_CHUNK) {
    const ix = AddressLookupTableProgram.extendLookupTable({
      lookupTable: address!,
      authority: payer.publicKey,
      payer: payer.publicKey,
      addresses: missing.slice(i, i + EXTEND_CHUNK),
    });
    await sendAndConfirmTransaction(conn, new Transaction().add(ix), [payer]);
  }
  // New entries become usable once the slot advances past the extend.
  const want = have.size + missing.length;
  for (let i = 0; i < 60; i++) {
    const t = await fetchAlt(conn, address!);
    const slot = await conn.getSlot('confirmed');
    if (t && t.state.addresses.length >= want && slot > Number(t.state.lastExtendedSlot)) {
      return { address: address!, table: t, created, added: missing.length };
    }
    await sleep(400);
  }
  throw new Error(`lookup table ${address!.toBase58()} did not activate`);
}
