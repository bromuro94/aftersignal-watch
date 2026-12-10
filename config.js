// AfterSignal Watch configuration.
// Paste your CoinGecko API key here for higher limits (Analyst plan key from the
// Long Tail hackathon claim). NEVER commit a real key to a public repo:
// keep this file out of git or use a local copy. See .env.example.
window.AFTERSIGNAL_CONFIG = {
  coingeckoApiKey: "",            // e.g. "CG-xxxxxxxxxxxxxxxxxxxx"
  coingeckoPlan: "demo",          // "demo" (api.coingecko.com) or "pro" (pro-api.coingecko.com)
  solanaRpc: "https://api.devnet.solana.com",
  solanaCluster: "devnet",
};
