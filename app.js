"use strict";
/* AfterSignal Watch — Solana × CoinGecko tokenized-stock inheritance monitor.
   CoinGecko: /coins/markets with verified tokenized-stock IDs (xStocks on Solana).
   Solana: Phantom connect, devnet balance/airdrop, Memo-program heartbeat tx. */

const CFG = window.AFTERSIGNAL_CONFIG || {};
const CG_BASE = CFG.coingeckoPlan === "pro"
  ? "https://pro-api.coingecko.com/api/v3"
  : "https://api.coingecko.com/api/v3";
const MEMO_PROGRAM_ID = "MemoSq4gqABAXKb96qnH8TysNcWxMyWCqXgDLGmfcHr";

/* Verified live on CoinGecko 2026-12-10 (search + /coins/markets).
   Solana mints shown where confirmed via /coins/{id} detail_platforms. */
const ASSETS = [
  { id: "nvidia-xstock",    symbol: "NVDAx", name: "NVIDIA xStock",    mint: "Xsc9qvGR1efVDFGLrVsmkzv3qi45LTBjeUKSPmx9qEh" },
  { id: "apple-xstock",     symbol: "AAPLx", name: "Apple xStock",     mint: "" },
  { id: "tesla-xstock",     symbol: "TSLAx", name: "Tesla xStock",     mint: "" },
  { id: "microsoft-xstock", symbol: "MSFTx", name: "Microsoft xStock", mint: "" },
  { id: "alphabet-xstock",  symbol: "GOOGLx",name: "Alphabet xStock",  mint: "" },
  { id: "amazon-xstock",    symbol: "AMZNx", name: "Amazon xStock",    mint: "" },
  { id: "meta-xstock",      symbol: "METAx", name: "Meta xStock",      mint: "" },
  { id: "coinbase-xstock",  symbol: "COINx", name: "Coinbase xStock",  mint: "" },
];

/* Fallback snapshot (CoinGecko values observed 2026-12-10) used ONLY if the API
   is unreachable/rate-limited. Clearly labeled in the UI as stale fallback. */
const FALLBACK = {
  "nvidia-xstock":    { price: 133.15, change24h: 3.57,  volume: 23179686 },
  "apple-xstock":     { price: 348.89, change24h: -1.28, volume: 6021440 },
  "tesla-xstock":     { price: 350.37, change24h: -1.91, volume: 9219889 },
  "microsoft-xstock": { price: 455.53, change24h: -3.52, volume: 824666 },
  "alphabet-xstock":  { price: 281.70, change24h: -0.78, volume: 7714386 },
  "amazon-xstock":    { price: 254.80, change24h: -1.02, volume: 3336184 },
  "meta-xstock":      { price: 650.85, change24h: -0.63, volume: 2933079 },
  "coinbase-xstock":  { price: 103.44, change24h: 3.33,  volume: 9942189 },
};

const store = {
  get(k, d) { try { const v = localStorage.getItem("asw:" + k); return v ? JSON.parse(v) : d; } catch { return d; } },
  set(k, v) { try { localStorage.setItem("asw:" + k, JSON.stringify(v)); } catch {} },
};

let market = {};           // id -> {price, change24h, volume, spark, image}
let holdings = store.get("holdings", { "nvidia-xstock": 10, "apple-xstock": 5 });
let refs = store.get("refs", {});          // id -> underlying reference price
let vault = store.get("vault", null);      // {beneficiary, days, note, lastHeartbeat}
let walletPubkey = null;

const $ = (id) => document.getElementById(id);
const fmtUSD = (n) => n == null || isNaN(n) ? "—" :
  n.toLocaleString("en-US", { style: "currency", currency: "USD", maximumFractionDigits: n < 10 ? 4 : 2 });
const fmtPct = (n) => (n == null || isNaN(n)) ? "—" : (n >= 0 ? "+" : "") + n.toFixed(2) + "%";
const short = (s) => s && s.length > 14 ? s.slice(0, 6) + "…" + s.slice(-4) : (s || "");

/* ---------------- CoinGecko ---------------- */
async function fetchMarkets() {
  const ids = ASSETS.map(a => a.id).join(",");
  const url = `${CG_BASE}/coins/markets?vs_currency=usd&ids=${ids}&sparkline=true&price_change_percentage=24h`;
  const headers = {};
  if (CFG.coingeckoApiKey) {
    headers[CFG.coingeckoPlan === "pro" ? "x-cg-pro-api-key" : "x-cg-demo-api-key"] = CFG.coingeckoApiKey;
  }
  const res = await fetch(url, { headers });
  if (!res.ok) throw new Error("CoinGecko HTTP " + res.status);
  const rows = await res.json();
  const out = {};
  for (const r of rows) {
    out[r.id] = {
      price: r.current_price,
      change24h: r.price_change_percentage_24h,
      volume: r.total_volume,
      spark: (r.sparkline_in_7d && r.sparkline_in_7d.price) || [],
      image: r.image,
    };
  }
  return out;
}

async function loadPrices() {
  $("lastUpdated").textContent = "Refreshing…";
  try {
    market = await fetchMarkets();
    $("dataSource").textContent = CFG.coingeckoApiKey ? "CoinGecko API (key)" : "CoinGecko API (public)";
    $("lastUpdated").textContent = "Updated " + new Date().toLocaleTimeString();
  } catch (e) {
    market = {};
    for (const a of ASSETS) market[a.id] = { ...FALLBACK[a.id], spark: [], image: "" };
    $("dataSource").textContent = "⚠ Fallback snapshot";
    $("lastUpdated").textContent = "API unreachable (" + e.message + ") — showing 2026-12-10 snapshot, not live";
  }
  render();
}

function sparkSVG(points, up) {
  if (!points || points.length < 2) return '<span class="muted">—</span>';
  const w = 110, h = 30, min = Math.min(...points), max = Math.max(...points), span = (max - min) || 1;
  const step = w / (points.length - 1);
  const d = points.map((p, i) => `${(i * step).toFixed(1)},${(h - 3 - ((p - min) / span) * (h - 6)).toFixed(1)}`).join(" ");
  return `<svg width="${w}" height="${h}"><polyline points="${d}" fill="none" stroke="${up ? "#34d399" : "#f87171"}" stroke-width="1.6"/></svg>`;
}

/* ---------------- Render ---------------- */
function render() {
  const threshold = parseFloat($("alertThreshold").value) || 3;
  let totalValue = 0, totalPrev = 0, premWeighted = 0, premBase = 0;
  const alerts = [];

  $("assetRows").innerHTML = ASSETS.map(a => {
    const m = market[a.id] || {};
    const qty = parseFloat(holdings[a.id]) || 0;
    const ref = parseFloat(refs[a.id]) || null;
    const premium = (ref && m.price) ? ((m.price - ref) / ref) * 100 : null;
    const value = qty * (m.price || 0);
    totalValue += value;
    if (m.change24h != null) totalPrev += value / (1 + m.change24h / 100);
    if (premium != null && value > 0) { premWeighted += premium * value; premBase += value; }

    if (qty > 0 && m.change24h != null && Math.abs(m.change24h) >= threshold) {
      alerts.push(`<div class="alert">⚠ <b>${a.symbol}</b> moved <b>${fmtPct(m.change24h)}</b> in 24h (threshold ${threshold}%). Your holding: ${qty} × ${fmtUSD(m.price)} = ${fmtUSD(value)}. Consider a heartbeat + beneficiary check-in.</div>`);
    }
    if (premium != null && Math.abs(premium) >= threshold) {
      alerts.push(`<div class="alert">⚠ <b>${a.symbol}</b> trades at <b>${fmtPct(premium)}</b> vs your underlying reference (${fmtUSD(ref)}). Premium/discount risk is elevated.</div>`);
    }

    const premPill = premium == null ? '<span class="muted">set ref →</span>'
      : `<span class="pill ${Math.abs(premium) >= threshold ? "warn" : premium >= 0 ? "pos" : "neg"}">${fmtPct(premium)}</span>`;

    return `<tr>
      <td><div class="asset">${m.image ? `<img src="${m.image}" alt="">` : ""}<div><b>${a.name}</b><small>${a.symbol}${a.mint ? " · " + short(a.mint) : ""}</small></div></div></td>
      <td><b>${fmtUSD(m.price)}</b></td>
      <td class="${(m.change24h || 0) >= 0 ? "pos" : "neg"}">${fmtPct(m.change24h)}</td>
      <td>${sparkSVG(m.spark, (m.change24h || 0) >= 0)}</td>
      <td><input class="ref" type="number" step="0.01" min="0" placeholder="NYSE close" value="${ref ?? ""}" data-ref="${a.id}"></td>
      <td>${premPill}</td>
      <td><input class="holding" type="number" step="0.01" min="0" value="${qty || ""}" placeholder="0" data-holding="${a.id}"></td>
      <td>${qty ? fmtUSD(value) : "—"}</td>
      <td class="muted">${m.volume ? fmtUSD(m.volume) : "—"}</td>
    </tr>`;
  }).join("");

  $("alerts").innerHTML = alerts.join("");
  $("vaultValue").textContent = totalValue ? fmtUSD(totalValue) : "—";
  const dayChange = totalPrev ? ((totalValue - totalPrev) / totalPrev) * 100 : null;
  $("vaultChange").innerHTML = dayChange == null ? "Add holdings below"
    : `<span class="${dayChange >= 0 ? "pos" : "neg"}">${fmtPct(dayChange)}</span> in the last 24h (CoinGecko)`;
  $("avgPremium").innerHTML = premBase
    ? `<span class="${(premWeighted / premBase) >= 0 ? "pos" : "neg"}">${fmtPct(premWeighted / premBase)}</span>`
    : "—";

  document.querySelectorAll("[data-holding]").forEach(el =>
    el.addEventListener("change", () => { holdings[el.dataset.holding] = parseFloat(el.value) || 0; store.set("holdings", holdings); render(); }));
  document.querySelectorAll("[data-ref]").forEach(el =>
    el.addEventListener("change", () => { refs[el.dataset.ref] = parseFloat(el.value) || null; store.set("refs", refs); render(); }));
}

/* ---------------- Countdown ---------------- */
function renderCountdown() {
  if (!vault || !vault.lastHeartbeat) {
    $("countdown").textContent = "—";
    $("deadlineInfo").textContent = vault ? "Send your first heartbeat to start the clock" : "Set beneficiary + inactivity period";
    return;
  }
  const deadline = vault.lastHeartbeat + vault.days * 86400e3;
  const ms = deadline - Date.now();
  if (ms <= 0) {
    $("countdown").innerHTML = '<span class="neg">EXPIRED</span>';
    $("deadlineInfo").textContent = "Inactivity deadline passed — beneficiary " + short(vault.beneficiary) + " is the recorded heir";
    return;
  }
  const d = Math.floor(ms / 86400e3), h = Math.floor(ms % 86400e3 / 3600e3),
        m = Math.floor(ms % 3600e3 / 60e3), s = Math.floor(ms % 60e3 / 1e3);
  $("countdown").textContent = `${d}d ${String(h).padStart(2, "0")}:${String(m).padStart(2, "0")}:${String(s).padStart(2, "0")}`;
  $("deadlineInfo").textContent = `Heir: ${short(vault.beneficiary)} · last heartbeat ${new Date(vault.lastHeartbeat).toLocaleString()}`;
}
setInterval(renderCountdown, 1000);

/* ---------------- Solana ---------------- */
function connection() {
  return new solanaWeb3.Connection(CFG.solanaRpc || "https://api.devnet.solana.com", "confirmed");
}
function phantom() {
  const p = window.phantom?.solana || window.solana;
  return p && p.isPhantom ? p : null;
}

async function refreshBalance() {
  if (!walletPubkey) return;
  try {
    const lamports = await connection().getBalance(new solanaWeb3.PublicKey(walletPubkey));
    $("walletStatus").textContent = `${short(walletPubkey)} · ${(lamports / 1e9).toFixed(4)} SOL (devnet)`;
  } catch { $("walletStatus").textContent = short(walletPubkey) + " · balance unavailable"; }
}

$("connectBtn").addEventListener("click", async () => {
  const p = phantom();
  if (!p) { alert("Phantom wallet not found. Install it from phantom.app, switch to Devnet, then reconnect. You can still explore prices and the vault config without a wallet."); return; }
  try {
    const resp = await p.connect();
    walletPubkey = resp.publicKey.toString();
    $("connectBtn").textContent = "Connected ✓";
    $("airdropBtn").disabled = false;
    $("heartbeatBtn").disabled = false;
    await refreshBalance();
  } catch (e) { alert("Connection rejected: " + e.message); }
});

$("airdropBtn").addEventListener("click", async () => {
  if (!walletPubkey) return;
  $("airdropBtn").textContent = "Requesting…";
  try {
    const conn = connection();
    const sig = await conn.requestAirdrop(new solanaWeb3.PublicKey(walletPubkey), solanaWeb3.LAMPORTS_PER_SOL);
    await conn.confirmTransaction(sig, "confirmed");
    await refreshBalance();
  } catch (e) { alert("Airdrop failed (devnet faucet is rate-limited, try faucet.solana.com): " + e.message); }
  $("airdropBtn").textContent = "Devnet airdrop 1 SOL";
});

async function sha256Hex(text) {
  const buf = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(text));
  return [...new Uint8Array(buf)].map(b => b.toString(16).padStart(2, "0")).join("");
}

$("vaultForm").addEventListener("submit", (e) => {
  e.preventDefault();
  const beneficiary = $("beneficiary").value.trim();
  const days = parseInt($("inactivityDays").value, 10) || 90;
  const note = $("vaultNote").value.trim();
  if (!beneficiary) { alert("Enter the beneficiary Solana address."); return; }
  try { new solanaWeb3.PublicKey(beneficiary); }
  catch { alert("That beneficiary address is not a valid Solana public key."); return; }
  vault = { ...(vault || {}), beneficiary, days, note };
  store.set("vault", vault);
  renderCountdown();
  logHeartbeat(`Vault config saved locally. Heir ${short(beneficiary)}, inactivity ${days} days. Send a heartbeat to anchor it on Solana devnet.`);
});

function logHeartbeat(html) {
  const div = document.createElement("div");
  div.innerHTML = html;
  $("heartbeatLog").prepend(div);
}

$("heartbeatBtn").addEventListener("click", async () => {
  const p = phantom();
  if (!p || !walletPubkey) { alert("Connect Phantom first."); return; }
  if (!vault) { alert("Save the vault config first (beneficiary + inactivity period)."); return; }
  $("heartbeatBtn").disabled = true;
  $("heartbeatBtn").textContent = "Signing heartbeat…";
  try {
    const now = Date.now();
    const configHash = await sha256Hex(JSON.stringify({
      beneficiary: vault.beneficiary, days: vault.days, holdings, note: vault.note,
    }));
    const memo = JSON.stringify({
      app: "AfterSignalWatch", v: 1, type: "heartbeat",
      beneficiary: vault.beneficiary,
      inactivityDays: vault.days,
      deadline: new Date(now + vault.days * 86400e3).toISOString(),
      configHash: configHash.slice(0, 32),
      note: vault.note || "",
    });
    const conn = connection();
    const tx = new solanaWeb3.Transaction().add(new solanaWeb3.TransactionInstruction({
      keys: [{ pubkey: new solanaWeb3.PublicKey(walletPubkey), isSigner: true, isWritable: false }],
      programId: new solanaWeb3.PublicKey(MEMO_PROGRAM_ID),
      data: new TextEncoder().encode(memo),
    }));
    tx.feePayer = new solanaWeb3.PublicKey(walletPubkey);
    tx.recentBlockhash = (await conn.getLatestBlockhash()).blockhash;
    const { signature } = await p.signAndSendTransaction(tx);
    await conn.confirmTransaction(signature, "confirmed");
    vault.lastHeartbeat = now;
    store.set("vault", vault);
    renderCountdown();
    logHeartbeat(`♥ Heartbeat confirmed on Solana devnet.<br>Tx: <a href="https://explorer.solana.com/tx/${signature}?cluster=devnet" target="_blank" rel="noopener">${short(signature)}</a> · deadline reset to ${new Date(now + vault.days * 86400e3).toLocaleDateString()}`);
    await refreshBalance();
  } catch (e) {
    alert("Heartbeat failed: " + e.message + "\nMake sure Phantom is on Devnet and has devnet SOL (use the airdrop button).");
  }
  $("heartbeatBtn").disabled = false;
  $("heartbeatBtn").textContent = "♥ Send heartbeat on Solana devnet";
});

/* ---------------- Init ---------------- */
if (vault) {
  $("beneficiary").value = vault.beneficiary || "";
  $("inactivityDays").value = vault.days || 90;
  $("vaultNote").value = vault.note || "AfterSignal inheritance vault";
}
$("refreshBtn").addEventListener("click", loadPrices);
$("alertThreshold").addEventListener("change", render);
loadPrices();
renderCountdown();
setInterval(loadPrices, 120000); // gentle refresh; public API is rate-limited
