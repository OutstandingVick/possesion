'use client';
/** Single client store: wallet, match, markets, squad, feed, toasts. Fed by the oracle + house bot sockets. */
import { create } from 'zustand';
import { persist } from 'zustand/middleware';
import {
  api,
  type CashoutResponse,
  type DemoMatch,
  type FeedEvent,
  type SquadView,
} from '@/lib/api';
import { eventLine, impactLine } from '@/lib/commentary';
import { explorerTx } from '@/lib/config';
import { marketCopy, type Market, type Side } from '@/lib/markets';
import { errorText } from '@/lib/errors';

/** web3.js stays out of the first-load bundle: loaded on the first balance read or signature. */
const tx = () => import('@/lib/tx');

export type WalletKind = 'burner' | 'wallet';

export interface Counts {
  goals: number;
  cards: number;
  corners: number;
  shotsOnTarget: number;
}

export interface Pick {
  market: string;
  marketId: number;
  side: Side;
  /** USD (pUSDC) on this leg. */
  stake: number;
}

export interface FeedItem {
  id: string;
  seq: number;
  minute: number;
  emoji: string;
  text: string;
  impact?: string;
  txSig?: string;
}

export interface Toast {
  id: number;
  kind: 'pending' | 'success' | 'error' | 'info';
  text: string;
  href?: string;
}

export interface TimelineRow {
  key: string;
  seq: number;
  minute: number;
  label: string;
  value: number;
  pnl: number;
}

interface PendingImpact {
  seq: number;
  before: Record<number, number>;
}

interface State {
  // wallet
  walletKind: WalletKind | null;
  pubkey: string | null;
  funded: boolean;
  sol: number;
  usdc: number;
  usdcMint: string | null;
  // match
  demo: DemoMatch | null;
  clockSkew: number;
  minute: number;
  status: 'scheduled' | 'live' | 'fullTime';
  home: Counts;
  away: Counts;
  markets: Market[];
  marketsRun: string | null;
  feed: FeedItem[];
  conn: { oracle: boolean; bot: boolean };
  /** Bumped by "Retry" to force a fresh socket. */
  connNonce: number;
  // build
  stakeUsd: number;
  picks: Pick[];
  skipped: string[];
  // squad
  run: string | null;
  squad: string | null;
  view: SquadView | null;
  deltas: Record<number, { d: number; at: number }>;
  timeline: TimelineRow[];
  pending: PendingImpact[];
  sold: Record<number, { usdc: number; sig: string }>;
  selling: Record<number, boolean>;
  buying: boolean;
  claim: { sig: string; payout: number } | null;
  /** The finished match an unclaimed squad belongs to, kept when a new run starts. */
  lastMatch: { run: string; home: Counts; away: Counts; markets: Market[] } | null;
  claiming: boolean;
  /** Whole-slip cash out: the open confirm sheet and its signed quote. */
  cashout: {
    open: boolean;
    quote: CashoutResponse | null;
    loading: boolean;
    sending: boolean;
    /** The price changed since the user last saw it (new match event or expired quote). */
    repriced: boolean;
    error: string | null;
  };
  /** Set once the slip was cashed out in one tx (drives the Walked Away badge). */
  cashedOut: { sig: string; total: number } | null;
  toasts: Toast[];
}

interface Actions {
  setWallet: (kind: WalletKind | null, pubkey: string | null) => void;
  refreshBalances: () => Promise<void>;
  setFunded: (v: boolean) => void;
  setDemo: (d: DemoMatch) => void;
  setUsdcMint: (m: string) => void;
  onPrices: (snap: {
    run?: string | null;
    minute: number;
    status: State['status'];
    counts: { home: Counts; away: Counts } | null;
    markets: Market[];
  }) => void;
  onOracle: (msg: {
    type: string;
    minute?: number;
    status?: string;
    event?: FeedEvent;
    txSig?: string;
    counts?: { home: Counts; away: Counts };
  }) => void;
  onSquad: (view: SquadView) => void;
  setConn: (k: 'oracle' | 'bot', v: boolean) => void;
  retryConn: () => void;
  setStake: (usd: number) => void;
  addPick: (m: Market, side: Side) => void;
  skip: (market: string) => void;
  removePick: (market: string) => void;
  setPickStake: (market: string, usd: number) => void;
  resetDeck: () => void;
  lockSquad: () => Promise<boolean>;
  sellLeg: (leg: number) => Promise<void>;
  claimSquad: () => Promise<void>;
  openCashout: () => Promise<void>;
  refreshCashout: (repriced: boolean) => Promise<void>;
  confirmCashout: () => Promise<void>;
  closeCashout: () => void;
  restoreSquad: () => Promise<void>;
  toast: (t: Omit<Toast, 'id'>, ttlMs?: number) => number;
  updateToast: (id: number, t: Partial<Toast>, ttlMs?: number) => void;
  dismiss: (id: number) => void;
}

export const MAX_LEGS = 5;
const zero: Counts = { goals: 0, cards: 0, corners: 0, shotsOnTarget: 0 };
let toastId = 1;

const splitEven = (picks: Pick[], total: number): Pick[] => {
  if (!picks.length) return picks;
  const each = Math.floor((total / picks.length) * 100) / 100;
  return picks.map((p) => ({ ...p, stake: each }));
};

export const useGame = create<State & Actions>()(
  persist(
    (set, get) => ({
      walletKind: null,
      pubkey: null,
      funded: false,
      sol: 0,
      usdc: 0,
      usdcMint: null,
      demo: null,
      clockSkew: 0,
      minute: 0,
      status: 'scheduled',
      home: zero,
      away: zero,
      markets: [],
      marketsRun: null,
      feed: [],
      conn: { oracle: false, bot: false },
      connNonce: 0,
      stakeUsd: 50,
      picks: [],
      skipped: [],
      run: null,
      squad: null,
      view: null,
      deltas: {},
      timeline: [],
      pending: [],
      sold: {},
      selling: {},
      buying: false,
      claim: null,
      lastMatch: null,
      claiming: false,
      cashout: {
        open: false,
        quote: null,
        loading: false,
        sending: false,
        repriced: false,
        error: null,
      },
      cashedOut: null,
      toasts: [],

      setWallet: (walletKind, pubkey) => {
        if (pubkey !== get().pubkey)
          set({
            squad: null,
            view: null,
            timeline: [],
            sold: {},
            cashedOut: null,
            claim: null,
            funded: false,
          });
        set({ walletKind, pubkey });
      },
      refreshBalances: async () => {
        const { pubkey, usdcMint } = get();
        if (!pubkey) return;
        try {
          const b = await (await tx()).balances(pubkey, usdcMint ?? undefined);
          set({ sol: b.sol, usdc: b.usdc, funded: get().funded || b.usdc > 0 });
        } catch {
          /* RPC hiccup: keep last values */
        }
      },
      setFunded: (funded) => set({ funded }),
      setUsdcMint: (usdcMint) => set({ usdcMint }),

      setDemo: (d) => {
        const run = d.run ?? d.runId;
        const s = get();
        // A new run means a new match: clear everything bound to the old one.
        if (run && s.run && run !== s.run) {
          // An unclaimed squad from the finished match survives, so its result and Claim stay
          // reachable. Everything else about the old match is cleared.
          const keep = !!s.squad && s.view?.status !== 'settled';
          set({
            ...(keep
              ? {
                  lastMatch: {
                    run: s.run,
                    home: s.home,
                    away: s.away,
                    markets: s.markets.length ? s.markets : (s.lastMatch?.markets ?? []),
                  },
                }
              : {
                  squad: null,
                  view: null,
                  timeline: [],
                  sold: {},
                  cashedOut: null,
                  claim: null,
                  lastMatch: null,
                }),
            picks: [],
            skipped: [],
            feed: [],
            pending: [],
            deltas: {},
            // Old run's clock and markets must not leak into the new match.
            markets: [],
            marketsRun: null,
            minute: 0,
            status: 'scheduled',
            home: { goals: 0, cards: 0, corners: 0, shotsOnTarget: 0 },
            away: { goals: 0, cards: 0, corners: 0, shotsOnTarget: 0 },
          });
          // Pull the new run's markets now rather than waiting for the next price push.
          void api
            .markets()
            .then((m) =>
              get().onPrices({ ...m, status: m.status as 'live', counts: null, run: m.run }),
            )
            .catch(() => {});
        }
        const feed = get().feed;
        const known = new Set(feed.map((f) => f.seq));
        const missing = d.events
          .filter((e) => !known.has(e.seq))
          .map((e) => ({
            id: `e${e.seq}`,
            seq: e.seq,
            minute: e.minute,
            txSig: e.txSig,
            ...eventLine(e),
          }));
        const view = get().view;
        const before: Record<number, number> = {};
        view?.legs.forEach((l, i) => (before[i] = l.value));
        const pending =
          view && missing.length
            ? [
                ...get().pending,
                ...missing.filter((m) => m.seq > view.seq).map((m) => ({ seq: m.seq, before })),
              ]
            : get().pending;
        set({
          pending,
          demo: d,
          run: run ?? s.run,
          clockSkew: d.now - Date.now(),
          minute: Math.max(get().minute, d.phase === 'fullTime' ? 90 : d.minute),
          feed: missing.length ? [...missing, ...feed].sort((a, b) => b.seq - a.seq) : feed,
        });
      },

      onPrices: (snap) => {
        const s = get();
        if (snap.run !== undefined && s.run && snap.run !== s.run) return; // stale run
        // New run's markets: picks/skips from the old list point at markets that no longer exist.
        const ids = new Set(snap.markets.map((m) => m.market));
        const picks = s.picks.filter((p) => ids.has(p.market));
        const skipped = s.skipped.filter((m) => ids.has(m));
        set({
          picks: picks.length === s.picks.length ? s.picks : picks,
          skipped: skipped.length === s.skipped.length ? s.skipped : skipped,
          markets: snap.markets,
          marketsRun: snap.run ?? null,
          minute:
            snap.status === 'fullTime'
              ? 90
              : Math.max(snap.status === 'live' ? s.minute : 0, snap.minute),
          status: snap.status,
          home: snap.counts?.home ?? s.home,
          away: snap.counts?.away ?? s.away,
        });
      },

      onOracle: (msg) => {
        const s = get();
        if (msg.type === 'tick' && typeof msg.minute === 'number') {
          if (s.status !== 'fullTime') set({ minute: Math.max(s.minute, msg.minute) });
          return;
        }
        if (msg.type === 'status') {
          if (msg.status === 'live') set({ status: 'live' });
          if (msg.status === 'fullTime') set({ status: 'fullTime', minute: 90 });
          return;
        }
        if (msg.type === 'event' && msg.event) {
          const e = msg.event;
          if (s.feed.some((f) => f.seq === e.seq)) return;
          const before: Record<number, number> = {};
          s.view?.legs.forEach((l, i) => (before[i] = l.value));
          set({
            feed: [
              { id: `e${e.seq}`, seq: e.seq, minute: e.minute, txSig: msg.txSig, ...eventLine(e) },
              ...s.feed,
            ],
            minute: Math.max(s.minute, e.minute),
            home: msg.counts?.home ?? s.home,
            away: msg.counts?.away ?? s.away,
            pending: s.view ? [...s.pending, { seq: e.seq, before }] : s.pending,
          });
        }
      },

      onSquad: (incoming) => {
        const s = get();
        if (s.squad && incoming.squad !== s.squad) return;
        const co = s.cashout;
        if (
          co.open &&
          co.quote &&
          !co.loading &&
          !co.sending &&
          incoming.seq > co.quote.matchLastSeq
        )
          void get().refreshCashout(true);
        // A claimed squad comes back with its legs zeroed out: keep the resolved legs we showed.
        const view =
          incoming.status === 'settled' && s.view?.legs.length
            ? { ...incoming, legs: s.view.legs }
            : incoming;
        const now = Date.now();
        const deltas = { ...s.deltas };
        view.legs.forEach((l, i) => {
          const prev = s.view?.legs[i];
          if (prev && Math.abs(l.value - prev.value) >= 0.005)
            deltas[i] = { d: l.value - prev.value, at: now };
        });
        // Frozen timeline: one row per event seq, first value wins.
        const timeline = [...s.timeline];
        const key =
          view.status === 'settled' ? 'settled' : view.minute >= 90 ? 'ft' : `seq:${view.seq}`;
        if (!timeline.some((r) => r.key === key)) {
          const ev = s.feed.find((f) => f.seq === view.seq);
          timeline.push({
            key,
            seq: view.seq,
            minute: view.minute,
            label:
              key === 'settled'
                ? 'Claimed'
                : key === 'ft'
                  ? 'Full time'
                  : ev
                    ? ev.text.replace(/^\d+' /, '')
                    : 'Kick-off',
            value: view.markValue,
            pnl: view.pnlPct,
          });
        }
        // Resolve "what it did to you" for events this update reflects.
        let feed = s.feed;
        const still: PendingImpact[] = [];
        for (const p of s.pending) {
          if (view.seq < p.seq) {
            still.push(p);
            continue;
          }
          const moves = view.legs.map((l, i) => {
            const m = s.markets.find((x) => x.market === l.market);
            return {
              title: m ? marketCopy(m).title : 'leg',
              before: p.before[i] ?? l.value,
              after: l.value,
              status: l.status,
            };
          });
          const impact = impactLine(moves);
          if (impact) feed = feed.map((f) => (f.seq === p.seq ? { ...f, impact } : f));
        }
        set({ view, squad: view.squad, deltas, timeline, pending: still, feed });
      },

      setConn: (k, v) => set({ conn: { ...get().conn, [k]: v } }),
      retryConn: () => set({ connNonce: get().connNonce + 1 }),

      setStake: (usd) => set({ stakeUsd: usd, picks: splitEven(get().picks, usd) }),
      addPick: (m, side) => {
        const s = get();
        if (s.picks.length >= MAX_LEGS || s.picks.some((p) => p.market === m.market)) return;
        const picks = splitEven(
          [...s.picks, { market: m.market, marketId: m.marketId, side, stake: 0 }],
          s.stakeUsd,
        );
        set({ picks });
      },
      skip: (market) => set({ skipped: [...get().skipped, market] }),
      removePick: (market) =>
        set({
          picks: splitEven(
            get().picks.filter((p) => p.market !== market),
            get().stakeUsd,
          ),
        }),
      setPickStake: (market, usd) => {
        const picks = get().picks.map((p) =>
          p.market === market ? { ...p, stake: Math.max(1, usd) } : p,
        );
        set({ picks, stakeUsd: Math.round(picks.reduce((a, p) => a + p.stake, 0) * 100) / 100 });
      },
      resetDeck: () => set({ skipped: [] }),

      lockSquad: async () => {
        const s = get();
        if (!s.pubkey || !s.walletKind || !s.picks.length || s.buying) return false;
        set({ buying: true });
        const { signAndSend, withRetry } = await tx();
        const t = get().toast({ kind: 'pending', text: `Locking ${s.picks.length}-leg slip…` }, 0);
        try {
          const { sig, res } = await withRetry(async () => {
            const res = await api.buySquad(
              s.pubkey!,
              get().picks.map((p) => ({ market: p.market, side: p.side, usdc: p.stake })),
            );
            const sig = await signAndSend(s.walletKind!, res);
            return { sig, res };
          });
          // Optimistic view until the bot streams the real one.
          const optimistic: SquadView = {
            squad: res.squad,
            owner: s.pubkey,
            squadId: res.squadId,
            status: 'active',
            totalStake: res.totalUsdc,
            payout: null,
            minute: get().minute,
            seq: Math.max(0, ...get().feed.map((f) => f.seq)),
            markValue: res.legs.reduce((a, l) => a + l.shares * l.avg * 0.98, 0),
            cashOutValue: 0,
            pnlPct: -2,
            legs: res.legs.map((l) => ({
              market: l.market,
              side: l.side,
              shares: l.shares,
              price: l.avg,
              value: l.shares * l.avg * 0.98,
              cashOut: 0,
              costUsdc: l.usdc,
              status: 'open',
            })),
          };
          set({
            squad: res.squad,
            view: optimistic,
            timeline: [],
            sold: {},
            cashedOut: null,
            claim: null,
            lastMatch: null,
          });
          get().updateToast(
            t,
            {
              kind: 'success',
              text: `Slip locked in ONE tx (${res.txBytes} bytes)`,
              href: explorerTx(sig),
            },
            6000,
          );
          void get().refreshBalances();
          return true;
        } catch (err) {
          get().updateToast(t, { kind: 'error', text: errorText(err) }, 6000);
          return false;
        } finally {
          set({ buying: false });
        }
      },

      sellLeg: async (leg) => {
        const s = get();
        if (!s.pubkey || !s.walletKind || !s.squad || s.selling[leg]) return;
        set({ selling: { ...s.selling, [leg]: true } });
        const { signAndSend, withRetry } = await tx();
        const t = get().toast({ kind: 'pending', text: `Selling leg ${leg + 1}…` }, 0);
        try {
          const { sig, res } = await withRetry(async () => {
            const res = await api.sellLeg(s.pubkey!, s.squad!, leg);
            return { sig: await signAndSend(s.walletKind!, res), res };
          });
          const view = get().view;
          if (view) {
            const legs = view.legs.map((l, i) =>
              i === leg ? { ...l, status: 'sold' as const, value: res.usdc, cashOut: res.usdc } : l,
            );
            set({ view: { ...view, legs } });
          }
          set({ sold: { ...get().sold, [leg]: { usdc: res.usdc, sig } } });
          get().updateToast(
            t,
            { kind: 'success', text: `Sold for $${res.usdc.toFixed(2)}`, href: explorerTx(sig) },
            6000,
          );
          void get().refreshBalances();
        } catch (err) {
          get().updateToast(t, { kind: 'error', text: errorText(err) }, 6000);
        } finally {
          set({ selling: { ...get().selling, [leg]: false } });
        }
      },

      claimSquad: async () => {
        const s = get();
        if (!s.pubkey || !s.walletKind || !s.squad || s.claiming || s.claim) return;
        set({ claiming: true });
        const { signAndSend, withRetry } = await tx();
        const t = get().toast({ kind: 'pending', text: 'Claiming…' }, 0);
        try {
          const before = get().usdc;
          const sig = await withRetry(async () =>
            signAndSend(s.walletKind!, await api.claimSquad(s.pubkey!, s.squad!)),
          );
          await get().refreshBalances();
          const unsold = (get().view?.legs ?? [])
            .filter((l) => l.status === 'won')
            .reduce((a, l) => a + l.shares, 0);
          const payout = get().usdc > before ? get().usdc - before : unsold;
          set({ claim: { sig, payout } });
          get().updateToast(
            t,
            { kind: 'success', text: `Claimed $${payout.toFixed(2)}`, href: explorerTx(sig) },
            6000,
          );
        } catch (err) {
          get().updateToast(t, { kind: 'error', text: errorText(err) }, 6000);
        } finally {
          set({ claiming: false });
        }
      },

      openCashout: async () => {
        const s = get();
        if (!s.pubkey || !s.squad) return;
        set({
          cashout: {
            open: true,
            quote: null,
            loading: false,
            sending: false,
            repriced: false,
            error: null,
          },
        });
        await get().refreshCashout(false);
      },

      refreshCashout: async (repriced) => {
        const s = get();
        if (!s.pubkey || !s.squad || !s.cashout.open) return;
        set({ cashout: { ...get().cashout, loading: true, error: null } });
        try {
          const quote = await api.cashoutSquad(s.pubkey, s.squad);
          // A first quote is never "repriced"; a refresh only is if the total actually moved.
          const prev = get().cashout.quote;
          const moved = repriced && (!prev || Math.abs(prev.totalUsdc - quote.totalUsdc) >= 0.005);
          set({
            cashout: {
              ...get().cashout,
              quote,
              loading: false,
              repriced: moved || get().cashout.repriced,
            },
          });
        } catch (err) {
          set({
            cashout: { ...get().cashout, quote: null, loading: false, error: errorText(err) },
          });
        }
      },

      confirmCashout: async () => {
        const s = get();
        const quote = s.cashout.quote;
        if (!s.pubkey || !s.walletKind || !s.squad || !quote || s.cashout.sending) return;
        // Expired (or about to) before the user tapped: re-price and ask again.
        if (Date.now() / 1000 > quote.expiresAt - 2) {
          await get().refreshCashout(true);
          return;
        }
        set({ cashout: { ...s.cashout, sending: true, error: null, repriced: false } });
        const { signAndSend } = await tx();
        const t = get().toast(
          { kind: 'pending', text: `Cashing out ${quote.legs.length} picks…` },
          0,
        );
        try {
          const sig = await signAndSend(s.walletKind, quote);
          const view = get().view;
          const byLeg = new Map(quote.legs.map((l) => [l.leg, l.usdc]));
          if (view) {
            const legs = view.legs.map((l, i) =>
              byLeg.has(i)
                ? { ...l, status: 'sold' as const, value: byLeg.get(i)!, cashOut: byLeg.get(i)! }
                : l,
            );
            set({ view: { ...view, legs, cashOutNow: 0, cashOutLegs: 0 } });
          }
          const sold = { ...get().sold };
          for (const l of quote.legs) sold[l.leg] = { usdc: l.usdc, sig };
          set({
            sold,
            cashedOut: { sig, total: quote.totalUsdc },
            cashout: {
              open: false,
              quote: null,
              loading: false,
              sending: false,
              repriced: false,
              error: null,
            },
          });
          get().updateToast(
            t,
            {
              kind: 'success',
              text: `Cashed out $${quote.totalUsdc.toFixed(2)}`,
              href: explorerTx(sig),
            },
            7000,
          );
          void get().refreshBalances();
        } catch (err) {
          const msg = String((err as Error)?.message ?? err);
          set({ cashout: { ...get().cashout, sending: false } });
          if (/StaleQuote|0x17|expired|blockhash|block height/i.test(msg)) {
            // The match moved under us: show the new price and let the user confirm again.
            get().dismiss(t);
            await get().refreshCashout(true);
          } else {
            get().updateToast(t, { kind: 'error', text: errorText(err) }, 6000);
            set({ cashout: { ...get().cashout, error: errorText(err) } });
          }
        }
      },

      closeCashout: () =>
        set({
          cashout: {
            open: false,
            quote: null,
            loading: false,
            sending: false,
            repriced: false,
            error: null,
          },
        }),

      restoreSquad: async () => {
        const { pubkey, squad } = get();
        if (!pubkey) return;
        try {
          if (squad) {
            get().onSquad(await api.squad(squad));
            return;
          }
          const { squads } = await api.squads(pubkey);
          const latest = squads.sort((a, b) => b.squadId - a.squadId)[0];
          if (latest) get().onSquad(latest);
        } catch {
          /* not tracked yet */
        }
      },

      toast: (t, ttlMs = 4000) => {
        const id = toastId++;
        set({ toasts: [...get().toasts, { ...t, id }].slice(-4) });
        if (ttlMs > 0) setTimeout(() => get().dismiss(id), ttlMs);
        return id;
      },
      updateToast: (id, t, ttlMs = 4000) => {
        set({ toasts: get().toasts.map((x) => (x.id === id ? { ...x, ...t } : x)) });
        if (ttlMs > 0) setTimeout(() => get().dismiss(id), ttlMs);
      },
      dismiss: (id) => set({ toasts: get().toasts.filter((x) => x.id !== id) }),
    }),
    {
      name: 'possession:game',
      version: 1,
      partialize: (s) => ({
        walletKind: s.walletKind,
        pubkey: s.pubkey,
        funded: s.funded,
        stakeUsd: s.stakeUsd,
        picks: s.picks,
        run: s.run,
        squad: s.squad,
        timeline: s.timeline,
        sold: s.sold,
        cashedOut: s.cashedOut,
        claim: s.claim,
        lastMatch: s.lastMatch,
      }),
    },
  ),
);

/** Server-synced "now" for countdowns. */
export const serverNow = () => Date.now() + useGame.getState().clockSkew;
