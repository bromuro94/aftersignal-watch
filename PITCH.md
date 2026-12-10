# Long Tail submission pitch — AfterSignal Watch

**Track:** Trading & Financial Markets with CoinGecko Data
**Builder:** Ivan Ghisleni (@IvanGhisle84404 · github.com/bromuro94)
**One-liner:** A tokenized-stock inheritance monitor: CoinGecko-powered premium/discount tracking for xStocks on Solana, plus on-chain heartbeats that keep your dead man's switch alive.

## The problem
Tokenized stocks are becoming real portfolios — NVDAx alone did ~$23M volume in 24h (CoinGecko, 10 Dec 2026). But two risks are invisible to holders:
1. **Price risk vs the underlying** — tokenized shares can trade at a premium/discount to NYSE; holders see a price, not the gap.
2. **Inheritance risk** — if the holder disappears, the family can't even prove what exists or who should get it. Self-custody has no probate layer.

## The product (new feature built 10–15 Dec 2026 for Long Tail)
**AfterSignal Watch** — a working web app, no build step:
- Live CoinGecko `/coins/markets` data for 8 xStocks on Solana (NVDAx, AAPLx, TSLAx, MSFTx, GOOGLx, AMZNx, METAx, COINx — IDs verified against the API), with 7-day sparklines, 24h change and volume.
- **Premium/discount engine**: enter the underlying NYSE close, see each token's gap instantly, plus a holdings-weighted average premium.
- **Alerts** when a holding moves or its premium exceeds your threshold.
- **Solana heartbeat**: connect Phantom, save beneficiary + inactivity period, and sign a real Solana devnet transaction (Memo program) anchoring beneficiary, deadline and config hash. Each heartbeat resets the inheritance countdown. Liveness is proven by signature — no server, no keeper.
- Honest fallback: if CoinGecko is unreachable, a clearly-labeled snapshot is shown, never fake-live data.

## Why it fits this track
It's idea #5 from the listing — *tokenized-asset premium tracker with alerts* — extended with the one thing traders/treasuries actually lose sleep over: what happens to the position if the key-holder vanishes. The numbers are right (live CoinGecko data, verified IDs/mints), the risk is visible (premium, volume, alerts), and Solana use is meaningful (wallet, signed transactions, on-chain liveness record).

## Existing vs new (declared per rules)
AfterSignal already exists as an inheritance vault on Base Sepolia + Reactive Network (automatic release demonstrated live). **Everything in this repo is new for Long Tail**: the Solana + CoinGecko Watch layer, built 10–15 Dec 2026. The vault repo is linked for context only.

## Links
- Live app: _[deploy static folder — GitHub Pages/Vercel URL]_
- Repo: _[public GitHub repo URL]_
- Demo video (≤3 min): _[YouTube/Loom/X URL]_
- Existing vault: https://github.com/bromuro94/aftersignal

## Roadmap
Solana-native vault program (Anchor) so the heartbeat directly gates release of SPL tokenized stocks; CoinGecko onchain pool data for per-DEX premium; WebSocket streaming with the Analyst key; beneficiary claim flow with timelock.
