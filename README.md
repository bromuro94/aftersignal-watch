# AfterSignal Watch — Tokenized-Stock Inheritance Monitor (Solana × CoinGecko)

**Long Tail: Trading & Financial Markets with CoinGecko Data** (Superteam Earn) entry by **Ivan Ghisleni**.

AfterSignal Watch tracks tokenized stocks trading on Solana (Backed **xStocks**: NVDAx, AAPLx, TSLAx, MSFTx, GOOGLx, AMZNx, METAx, COINx) with live CoinGecko market data, measures their **premium/discount vs the underlying share**, alerts you when your holdings move, and anchors an **inheritance heartbeat on Solana**: sign periodically to prove you're alive; if you go silent past your deadline, your recorded beneficiary is the heir.

![Dashboard](screenshots/01-dashboard.png)
![Heartbeat](screenshots/02-heartbeat.png)
*(Preview renders — replace with live browser screenshots before submitting if desired.)*

## What was built for Long Tail (new feature, 10–15 Dec 2026) vs the existing project

**Existing project (before 1 Dec 2026 hackathon window, declared per rules):**
[AfterSignal](https://github.com/bromuro94/aftersignal) — a dead man's switch inheritance vault for ETH + tokenized stocks on **Base Sepolia**, automated by a **Reactive Smart Contract** (Reactive Network Lasna) with CRON + callback. Live end-to-end demo completed 10 Dec 2026 (automatic release tx `0x62499578…ab91b`). That codebase is **not** part of this submission.

**New, separate feature built for Long Tail (this repo):**
- **AfterSignal Watch web app** (this folder): static HTML/CSS/JS, no build step.
- **CoinGecko integration**: live `/coins/markets` data for 8 verified tokenized-stock IDs, 7-day sparklines, 24h change/volume, premium/discount engine, threshold alerts, portfolio valuation.
- **Solana integration**: Phantom wallet connect, devnet balance + airdrop, and **on-chain heartbeat transactions** via the Solana Memo program carrying beneficiary, inactivity deadline and a SHA-256 config hash.
- Inheritance countdown UI + local persistence of holdings/references/vault config.

## How CoinGecko API is used

- Endpoint: `GET /coins/markets?vs_currency=usd&ids=…&sparkline=true&price_change_percentage=24h`
  on `api.coingecko.com` (public/demo) or `pro-api.coingecko.com` (Analyst key, `x-cg-pro-api-key` header).
- Coin IDs verified live against the API on 2026-12-10: `nvidia-xstock`, `apple-xstock`, `tesla-xstock`, `microsoft-xstock`, `alphabet-xstock`, `amazon-xstock`, `meta-xstock`, `coinbase-xstock`. NVDAx Solana mint confirmed via `/coins/nvidia-xstock` `detail_platforms`: `Xsc9qvGR1efVDFGLrVsmkzv3qi45LTBjeUKSPmx9qEh`.
- Data drives the product: prices, 24h moves, volume, sparklines, portfolio value, weighted premium, and alerts all come from CoinGecko. Attribution ("Prices by CoinGecko") is shown in the UI footer and table footnote.
- If the API is unreachable or rate-limited, the app falls back to a clearly-labeled 2026-12-10 snapshot (never presented as live).
- **No API key is committed.** Put your key in `config.js` locally (see `.env.example`); `config.js` ships with an empty placeholder.

### Claim the free Analyst key (hackathon builders, by 12 Dec 23:59 UTC)
Fill the access form linked from the Superteam Earn listing ("Claim your complimentary Analyst access"); CoinGecko emails an Analyst-plan key (500k calls, 500 RPM, free until 31 Dec 2026). Then set in `config.js`: `coingeckoApiKey: "CG-…"`, `coingeckoPlan: "pro"`. Do not commit the key.

## How Solana is used

- **Wallet**: Phantom connect (`window.phantom.solana`), public key + devnet SOL balance via JSON-RPC (`getBalance`).
- **Devnet funding**: built-in 1 SOL airdrop button (`requestAirdrop`), with faucet fallback note.
- **Heartbeat = real Solana transaction**: a Memo-program instruction (`MemoSq4gqABAXKb96qnH8TysNcWxMyWCqXgDLGmfcHr`, verified live on devnet) signed by the user's wallet, containing JSON: `{app, type:"heartbeat", beneficiary, inactivityDays, deadline, configHash}`. Confirmed via `confirmTransaction`, linked to Solana Explorer (devnet). Each heartbeat resets the inactivity countdown.
- Honest scope: this is a monitoring + liveness-anchoring layer. It does **not** custody or move funds on Solana; the automated release engine lives in the existing AfterSignal vault (Base × Reactive). A Solana-native vault program is the roadmap item the heartbeat format is designed for.

## Run it

```bash
cd aftersignal-solana
python3 -m http.server 8765
# open http://localhost:8765
```
Or open `index.html` directly / deploy the folder to any static host (GitHub Pages, Vercel, Netlify) for the live-demo link.

Demo flow: prices load → set underlying references (latest NYSE closes) → premium column lights up → enter holdings → alerts fire past your threshold → connect Phantom (Devnet) → airdrop → save vault config → **Send heartbeat** → Explorer link + countdown reset.

## Architecture

```
index.html   UI: stats, tokenized-stock table, inheritance watch
styles.css   dark theme
app.js       CoinGecko client, premium/alert engine, Solana wallet + Memo heartbeat
config.js    API key placeholder + RPC config (no secrets committed)
.env.example documented env vars
demo/        video script (≤3 min)
screenshots/ preview renders
```
Dependencies: `@solana/web3.js` via CDN only. No build step, no backend.

## Risks made visible (by design)
Tokenized stocks can trade away from the underlying (premium/discount), liquidity varies by venue, and issuer/custody risk exists. The dashboard surfaces premium, 24h moves and volume precisely so an heir or holder sees the real exit value — not a headline price. Not financial advice.
