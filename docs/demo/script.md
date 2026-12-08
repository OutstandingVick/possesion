# Possession: 2:30 pitch script

Timings are cumulative. Screen = what's showing; Say = voice-over.

## 0:00–0:15 Hook

**Screen:** phone, live match, slip value ticking up after a goal.
**Say:** "Eighty minutes. That's how long most fans sit there after their bet is already dead. A red card in the
tenth minute and you're a spectator. What if every moment of the match was something you could own?"

## 0:15–0:35 The idea

**Screen:** landing page, "Don't bet on the match. Own it."
**Say:** "Possession turns a football match into live, tradable moments: a red card, three-plus goals, who scores
next. You build a slip of up to five, and its value moves with every kick. Sell any pick, or cash out your whole slip, anytime
during the match. Or ride it to full time. It's a portfolio, not a ticket."

## 0:35–1:40 Demo beats

1. **0:35** Tap **Kick off**. "No wallet, no app store. A devnet wallet is created and funded in a couple of
   seconds."
2. **0:45** Lobby, kick-off countdown. "Every visitor gets a fresh match. Join late and you can still pick until
   fifteen minutes."
3. **0:55** Swipe: back, fade, back. "Swipe right to back a moment, left to fade it. My stake splits across the picks."
4. **1:05** **Lock slip**. "One tap, one Solana transaction for all the legs, at a price the program verifies."
5. **1:15** Live pitch: a goal lands, the ticker updates, value jumps. "That event was signed by the oracle and
   written on-chain. Tap it to open the transaction. The slip repriced in the same second."
6. **1:28** Sell a leg. "Want out? Cash out one player at the live price."
7. **1:35** Full time, **Claim**, share card. "Final whistle, claim from the vault, share the card."

## 1:40–2:10 Tech in 30 seconds

**Screen:** architecture diagram from the README.
**Say:** "Under the hood: an Anchor program holds the vault, the match state and every market. An oracle signs each
event, and the program checks that Ed25519 signature before anything resolves. Our house bot prices moments with
Poisson models plus LMSR, signs short-lived quotes, and the program rejects stale ones. Lookup tables fit a
five-leg slip into one transaction. All on devnet, RPC through OrbitFlare."

## 2:10–2:25 Roadmap: Nigeria and the Naira

**Say:** "Next: several independent oracle signers with a dispute window, LPs funding the vault instead of one house,
a live data feed, and settlement in cNGN. Nigeria has one of the world's most passionate football crowds. We want
them to own the match in Naira, from their phones, for cents per transaction."

## 2:25–2:30 Tagline

**Screen:** logo.
**Say:** "Possession. Don't bet on the match. Own it."
