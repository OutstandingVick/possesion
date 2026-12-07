/** Content for the main-menu tiles and the pinned feature carousel. */
export type Feature = {
  key: string;
  tab: string;
  icon: string;
  title: string;
  sub: string;
  body: string;
  note: string;
};

export const FEATURES: Feature[] = [
  {
    key: 'pick',
    tab: 'Pick',
    icon: '⚽',
    title: 'Swipe your squad',
    sub: 'Back it or fade it',
    body: 'Every moment of the match is a card: a red card, 3+ goals, who scores next. Swipe right to back it, left to fade it. Your stake splits across up to five picks.',
    note: 'Moments are priced live by the house market maker.',
  },
  {
    key: 'lock',
    tab: 'Lock',
    icon: '🔒',
    title: 'One tap, one transaction',
    sub: 'The whole squad, on-chain',
    body: 'Lock buys every leg at the quoted price in a single Solana transaction. The program checks the signed quote, so nobody can slip you a worse price.',
    note: 'Lookup tables fit five legs into one signature.',
  },
  {
    key: 'live',
    tab: 'Live',
    icon: '📈',
    title: 'Watch it move',
    sub: 'Every goal, card and minute',
    body: 'A signed oracle feed writes each event on-chain. Prices re-anchor on every event and every minute, so your squad value ticks with the match.',
    note: 'Tap any event to open its transaction.',
  },
  {
    key: 'sell',
    tab: 'Sell',
    icon: '💸',
    title: 'Cash out mid-match',
    sub: 'Your players, your call',
    body: 'Up after an early goal? Sell one leg at the live price and keep the rest riding. No waiting for full time to bank a good call.',
    note: 'Sell any leg until it resolves.',
  },
  {
    key: 'claim',
    tab: 'Claim',
    icon: '🏆',
    title: 'Claim at full time',
    sub: 'Straight from the vault',
    body: 'When the whistle goes, markets resolve from the recorded events and winners claim from the house vault. Then share your squad card.',
    note: 'Only the squad owner can claim.',
  },
  {
    key: 'board',
    tab: 'Board',
    icon: '👾',
    title: 'High scores',
    sub: 'Everyone in the room, ranked',
    body: 'Everyone plays the same match, so the leaderboard is a real contest. Initials, profit and loss, live from the match server.',
    note: 'A new match starts every few minutes.',
  },
];
