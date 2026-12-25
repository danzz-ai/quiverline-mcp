// Quiverline MCP server — read-only tools for Robinhood Chain (4663) + Pons.
// Stateless Streamable HTTP (JSON-RPC 2.0). No auth: every tool is read-only.
// This server never accepts private keys or seeds, never signs, never sends
// transactions or approvals. Data comes from the Robinhood Chain RPC,
// GeckoTerminal / DexScreener indexers, and the Pons API (server-side).

const RPC = process.env.ROBINHOOD_RPC || "https://rpc.mainnet.chain.robinhood.com";
const CHAIN_ID = 4663;
const GECKO = "https://api.geckoterminal.com/api/v2";
const DEX = "https://api.dexscreener.com";
const PONS = "https://ponsfamily.com/api";
const PONS_DEXES = new Set(["pons-dot-family", "pons-v2", "pons-v2-dex", "pons-v3"]);
const PROTOCOLS = ["2025-06-18", "2025-03-26", "2024-11-05"];
const SERVER = { name: "quiverline", version: "1.0.0" };

// Canonical contracts for projects Quiverline tracks; same symbol at another
// address is treated as a copycat by guard_check / copycat_check.
const CANONICAL = {
  QUIVERLINE: "0xd3703995c9a75efc4b08523690b6610b3e1de704",
  PONS: "0x39dbed3a2bd333467115de45665cc57f813c4571",
  VERKS: "0x3a39dd40b48371fdf2075dbd04036f8f0aa5b6ae",
  FOLD: "0x3357f6df0a38e5d8274110139ce9fec8f92b044a",
  LATCH: "0xcc51ac7a00722fbf5ebf6d7f87f92c74a33c0ad1",
  VART: "0x666bd8fe506caa33a19fa25434c43b9b5df2f4d7",
  AUDRA: "0x6f749207211bc212e3d97aeba78b2e9bd6c35308",
  MIRA: "0x270c4c9e3c03fc2b9e5de5d8bd0cc5c42c3ac3e1",
  QUANTA: "0x976ef54d0127b32b107e35b4fc4f9c22fc58332d",
  PROME: "0x6160597758a98a44fedc0078dd290a9f1805274e",
  NUMIA: "0x656eacbb0e1bcc9a4fb914de59d33743febf09c4",
  CRAY: "0x1a28cd7e3692c8aee504ac3619c52646c741ca13",
  LUME: "0xd3afb3f578cafec037d1db4f176167b9fd931e32",
  QU0RUM: "0x0e74f8d8db7e7244656f7e0baa2a230366467065",
  ARCHER: "0x93793ee30312c3038b7d768ee3c508e764f7f6af",
  AUREQYN: "0xf3452cf533132e6b09c60cb07302772d6dfc499e",
  LYN0: "0xa3ac378a3158ac04f01651b581ad08dc54d2d5ef",
  QPROOF: "0x6cd48f8055ffa40e76f31751b8cb5c9056527bf2",
};

const ADDR = /^0x[0-9a-fA-F]{40}$/;
const cache = new Map();
const rate = new Map();

function now() { return new Date().toISOString(); }
function num(v) { const n = Number(v); return Number.isFinite(n) ? n : null; }
function round(v, d = 4) { return v == null ? null : Math.round(v * 10 ** d) / 10 ** d; }

async function fetchJson(url, opts = {}, ttlMs = 30000) {
  const key = (opts.method || "GET") + " " + url + (opts.body || "");
  if (ttlMs > 0) {
    const hit = cache.get(key);
    if (hit && Date.now() - hit.at < ttlMs) return hit.data;
  }
  const ctl = new AbortController();
  const timer = setTimeout(() => ctl.abort(), 12000);
  try {
    const res = await fetch(url, {
      ...opts,
      signal: ctl.signal,
      headers: { accept: "application/json", "user-agent": "quiverline-mcp/1.0", ...(opts.headers || {}) },
    });
    if (!res.ok) throw new Error(`upstream ${res.status} from ${new URL(url).hostname}`);
    const data = await res.json();
    if (ttlMs > 0) cache.set(key, { at: Date.now(), data });
    return data;
  } finally { clearTimeout(timer); }
}

let rpcId = 0;
async function rpc(method, params = []) {
  const data = await fetchJson(RPC, {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify({ jsonrpc: "2.0", id: ++rpcId, method, params }),
  }, method === "eth_blockNumber" || method === "eth_gasPrice" ? 5000 : 15000);
  if (data.error) throw new Error(`RPC ${method}: ${data.error.message || "error"}`);
  return data.result;
}
const hexNum = (h) => (h == null ? null : Number(BigInt(h)));

async function ponsLaunch(address) {
  try { return await fetchJson(`${PONS}/launches/${address.toLowerCase()}`); }
  catch { return null; }
}

async function geckoPoolsForToken(address) {
  const data = await fetchJson(`${GECKO}/networks/robinhood/tokens/${address.toLowerCase()}/pools?include=dex,base_token,quote_token`);
  return { pools: data.data || [], included: data.included || [] };
}

function poolRow(pool, included = []) {
  const a = pool.attributes || {};
  const dexId = pool.relationships?.dex?.data?.id || null;
  const baseId = pool.relationships?.base_token?.data?.id || "";
  const base = included.find((i) => i.id === baseId);
  return {
    pool: a.address,
    name: a.name,
    dex: dexId,
    isPons: PONS_DEXES.has(dexId),
    baseToken: base?.attributes?.address || baseId.replace(/^robinhood_/, "") || null,
    symbol: base?.attributes?.symbol || (a.name || "").split("/")[0].trim() || null,
    priceUsd: num(a.base_token_price_usd),
    volume24hUsd: num(a.volume_usd?.h24),
    liquidityUsd: num(a.reserve_in_usd),
    fdvUsd: num(a.fdv_usd),
    marketCapUsd: num(a.market_cap_usd),
    change24hPct: num(a.price_change_percentage?.h24),
    change1hPct: num(a.price_change_percentage?.h1),
    txns24h: a.transactions?.h24 ? (a.transactions.h24.buys || 0) + (a.transactions.h24.sells || 0) : null,
    poolCreatedAt: a.pool_created_at || null,
  };
}

async function dexPairs(address) {
  try {
    const data = await fetchJson(`${DEX}/latest/dex/tokens/${address.toLowerCase()}`);
    return (data.pairs || []).filter((p) => p.chainId === "robinhood");
  } catch { return []; }
}

function requireAddress(args, field = "address") {
  const v = args?.[field];
  if (typeof v !== "string" || !ADDR.test(v)) throw new Error(`"${field}" must be a 0x-prefixed 40-hex address`);
  return v.toLowerCase();
}
function clampLimit(args, def = 10, max = 25) {
  const n = Math.floor(Number(args?.limit ?? def));
  return Number.isFinite(n) ? Math.min(max, Math.max(1, n)) : def;
}

// ---------------------------------------------------------------- tools ---

async function chainStatus() {
  const [chainId, block, gasPrice] = await Promise.all([
    rpc("eth_chainId"), rpc("eth_blockNumber"), rpc("eth_gasPrice"),
  ]);
  return {
    chain: "Robinhood Chain", chainId: hexNum(chainId), expectedChainId: CHAIN_ID,
    latestBlock: hexNum(block),
    gasPriceGwei: round(hexNum(gasPrice) / 1e9, 6),
    source: "Robinhood Chain RPC", timestamp: now(),
  };
}

async function tokenIntel(args) {
  const address = requireAddress(args);
  const [launch, gecko, pairs, code] = await Promise.all([
    ponsLaunch(address),
    geckoPoolsForToken(address).catch(() => ({ pools: [], included: [] })),
    dexPairs(address),
    rpc("eth_getCode", [address, "latest"]).catch(() => null),
  ]);
  const pools = gecko.pools.map((p) => poolRow(p, gecko.included))
    .sort((x, y) => (y.liquidityUsd || 0) - (x.liquidityUsd || 0));
  if (!launch && pools.length === 0 && pairs.length === 0 && code === "0x") {
    throw new Error("No Pons launch, pool, or contract found for this address on Robinhood Chain");
  }
  return {
    address,
    name: launch?.name || pools[0]?.name?.split("/")[0].trim() || pairs[0]?.baseToken?.name || null,
    symbol: launch?.symbol || pools[0]?.symbol || pairs[0]?.baseToken?.symbol || null,
    isContract: code == null ? null : code !== "0x",
    pons: launch ? {
      stage: launch.stage, protocol: launch.protocol, deployer: launch.deployer,
      creatorTaxBps: launch.creatorTaxBps, priceUsd: launch.priceUsd,
      marketCapUsd: launch.marketCapUsd, totalVolumeUsd: launch.volumeUsd,
      tradeCount: launch.tradeCount, feeRecipient: launch.fees?.creatorRecipient || null,
      payouts: launch.fees?.payouts ?? null,
      website: launch.socials?.website || null, twitter: launch.socials?.twitter || null,
    } : null,
    pools: pools.slice(0, 5),
    dexScreenerPairs: pairs.slice(0, 3).map((p) => ({
      dex: p.dexId, pair: p.pairAddress, priceUsd: num(p.priceUsd),
      volume24hUsd: p.volume?.h24 ?? null, liquidityUsd: p.liquidity?.usd ?? null,
      url: p.url,
    })),
    sources: ["Pons API", "GeckoTerminal", "DexScreener", "Robinhood Chain RPC"],
    timestamp: now(),
  };
}

function scoreToken({ launch, pools, isContract, symbol, address }) {
  const factors = [];
  const add = (factor, points, max, reason) => factors.push({ factor, points, max, reason });
  add("contract", isContract == null ? 5 : isContract ? 10 : 0, 10,
    isContract == null ? "RPC check unavailable; contract presence unverified"
      : isContract ? "Contract code exists on Robinhood Chain" : "No contract code at this address");
  add("pons_launch", launch ? 15 : 0, 15, launch ? `Pons launch found (stage: ${launch.stage})` : "Not a Pons launch");
  const liq = Math.max(0, ...pools.map((p) => p.liquidityUsd || 0));
  add("liquidity", liq >= 50000 ? 20 : liq >= 10000 ? 16 : liq >= 2000 ? 11 : liq >= 500 ? 6 : liq > 0 ? 3 : 0, 20,
    `Deepest pool liquidity $${Math.round(liq).toLocaleString("en-US")}`);
  const vol = Math.max(0, ...pools.map((p) => p.volume24hUsd || 0), launch?.volumeUsd || 0);
  add("volume", vol >= 50000 ? 15 : vol >= 10000 ? 12 : vol >= 1000 ? 8 : vol >= 100 ? 4 : vol > 0 ? 2 : 0, 15,
    `Volume signal $${Math.round(vol).toLocaleString("en-US")} (24h pool / total Pons, whichever is higher)`);
  const created = pools[0]?.poolCreatedAt ? Date.parse(pools[0].poolCreatedAt) : (launch?.createdAt ? launch.createdAt * 1000 : null);
  const ageDays = created ? (Date.now() - created) / 86400000 : null;
  add("age", ageDays == null ? 2 : ageDays >= 30 ? 10 : ageDays >= 7 ? 8 : ageDays >= 1 ? 5 : 2, 10,
    ageDays == null ? "Age unknown" : `Oldest pool/launch is ${ageDays.toFixed(1)} days old`);
  const chg = Math.abs(pools[0]?.change24hPct || 0);
  add("volatility", chg <= 25 ? 10 : chg <= 60 ? 7 : chg <= 150 ? 4 : 1, 10,
    `24h price change ${pools[0]?.change24hPct ?? "unknown"}%`);
  const socials = [launch?.socials?.website, launch?.socials?.twitter].filter(Boolean).length;
  add("identity", socials === 2 ? 10 : socials === 1 ? 6 : launch ? 3 : 0, 10,
    socials ? `Pons profile links ${socials} of website/X` : "No website/X on the Pons profile");
  const canonical = symbol ? CANONICAL[symbol.toUpperCase()] : null;
  const copycat = canonical && canonical.toLowerCase() !== address;
  add("canonical", copycat ? 0 : 10, 10,
    copycat ? `Symbol ${symbol} is a known project but this is NOT its canonical contract (${canonical})`
      : canonical ? "Matches the canonical contract Quiverline tracks for this symbol"
      : "No canonical conflict known for this symbol");
  const score = factors.reduce((s, f) => s + f.points, 0);
  const verdict = copycat || score < 35 ? "BLOCK" : score < 60 ? "WARN" : "PASS";
  return { score, verdict, factors, copycat: !!copycat, canonicalAddress: canonical || null };
}

async function guardCheck(args) {
  const address = requireAddress(args);
  const intel = await tokenIntel({ address });
  const scored = scoreToken({
    launch: intel.pons ? { stage: intel.pons.stage, volumeUsd: intel.pons.totalVolumeUsd, socials: { website: intel.pons.website, twitter: intel.pons.twitter } } : null,
    pools: intel.pools, isContract: intel.isContract, symbol: intel.symbol, address,
  });
  return {
    address, name: intel.name, symbol: intel.symbol,
    verdict: scored.verdict, score: scored.score, maxScore: 100,
    copycat: scored.copycat, canonicalAddress: scored.canonicalAddress,
    factors: scored.factors,
    note: "Transparent heuristic from public indexer + RPC data, not financial advice. Verify the contract before signing anything.",
    sources: intel.sources, timestamp: now(),
  };
}

async function poolFeed(endpoint, args) {
  const limit = clampLimit(args);
  const pages = [1, 2, 3];
  const rows = [];
  for (const page of pages) {
    const data = await fetchJson(`${GECKO}/networks/robinhood/${endpoint}?page=${page}&include=dex,base_token,quote_token`);
    for (const pool of data.data || []) {
      const row = poolRow(pool, data.included || []);
      if (row.isPons) rows.push(row);
    }
    if (rows.length >= limit * 2) break;
  }
  if (rows.length === 0) throw new Error("Indexer returned no Pons pools right now; try again shortly");
  return rows;
}

async function mostTraded(args) {
  const limit = clampLimit(args);
  const rows = await poolFeed("trending_pools", args);
  const byToken = new Map();
  for (const r of rows) {
    const prev = byToken.get(r.baseToken);
    if (!prev || (r.volume24hUsd || 0) > (prev.volume24hUsd || 0)) byToken.set(r.baseToken, r);
  }
  const ranked = [...byToken.values()].sort((a, b) => (b.volume24hUsd || 0) - (a.volume24hUsd || 0)).slice(0, limit);
  return {
    ranking: "Pons pools on Robinhood Chain by 24h volume (public indexer; RPC does not provide volume aggregates)",
    tokens: ranked,
    source: "GeckoTerminal", timestamp: now(),
  };
}

async function launchesFeed(args) {
  const limit = clampLimit(args);
  const rows = await poolFeed("new_pools", args);
  const sorted = rows.sort((a, b) => Date.parse(b.poolCreatedAt || 0) - Date.parse(a.poolCreatedAt || 0)).slice(0, limit);
  return { launches: sorted, source: "GeckoTerminal (new Pons pools)", timestamp: now() };
}

function feeMath(volumeUsd, creatorTaxBps) {
  const tax = creatorTaxBps / 10000;
  return {
    volumeUsd: round(volumeUsd, 2),
    creatorTaxBps, creatorTaxPct: round(tax * 100, 2),
    traderTotalFeePct: round((0.01 + tax) * 100, 2),
    creatorTakePct: round((0.007 + tax) * 100, 2),
    ponsTakePct: 0.3,
    creatorUsd: round(volumeUsd * (0.007 + tax), 2),
    ponsUsd: round(volumeUsd * 0.003, 2),
    traderTotalUsd: round(volumeUsd * (0.01 + tax), 2),
    note: "1% base fee splits 0.7% creator / 0.3% Pons; creator tax goes 100% to the creator. Accrued fees can exceed the claimable (swept) amount.",
  };
}

async function creatorFees(args) {
  const address = requireAddress(args);
  const launch = await ponsLaunch(address);
  if (!launch) throw new Error("Not a Pons launch; creator fee data is only available for Pons tokens");
  return {
    address, name: launch.name, symbol: launch.symbol, stage: launch.stage,
    deployer: launch.deployer, feeRecipient: launch.fees?.creatorRecipient || null,
    payouts: launch.fees?.payouts ?? null,
    totalVolumeUsd: launch.volumeUsd, tradeCount: launch.tradeCount,
    accruedEstimate: feeMath(launch.volumeUsd || 0, launch.creatorTaxBps ?? 0),
    claimNote: "Claiming requires connecting the fee-recipient wallet on Pons; Quiverline never signs or claims for you.",
    source: "Pons API", timestamp: now(),
  };
}

async function feeCalculator(args) {
  const volume = Number(args?.volume_usd);
  const taxBps = Number(args?.creator_tax_bps ?? 200);
  if (!Number.isFinite(volume) || volume < 0 || volume > 1e12) throw new Error('"volume_usd" must be a non-negative number');
  if (!Number.isFinite(taxBps) || taxBps < 0 || taxBps > 10000) throw new Error('"creator_tax_bps" must be between 0 and 10000');
  return { ...feeMath(volume, taxBps), source: "Pons fee rules (verified split)", timestamp: now() };
}

async function walletProfile(args) {
  const address = requireAddress(args);
  const [balance, nonce, code] = await Promise.all([
    rpc("eth_getBalance", [address, "latest"]),
    rpc("eth_getTransactionCount", [address, "latest"]),
    rpc("eth_getCode", [address, "latest"]),
  ]);
  return {
    address,
    nativeBalanceEth: round(Number(BigInt(balance)) / 1e18, 8),
    transactionCount: hexNum(nonce),
    isContract: !!code && code !== "0x",
    holdings: null,
    holdingsNote: "Token holdings need an indexer this read-only server does not query; balance/nonce/code are direct RPC reads.",
    source: "Robinhood Chain RPC", timestamp: now(),
  };
}

async function quoteSimulate(args) {
  const address = requireAddress(args);
  const side = args?.side === "sell" ? "sell" : "buy";
  const amountUsd = Number(args?.amount_usd);
  if (!Number.isFinite(amountUsd) || amountUsd <= 0 || amountUsd > 1e9) throw new Error('"amount_usd" must be a positive number');
  const intel = await tokenIntel({ address });
  const pool = intel.pools[0];
  if (!pool || !pool.priceUsd) throw new Error("No priced pool found; cannot estimate a quote");
  const liq = pool.liquidityUsd || 0;
  const impactPct = liq > 0 ? Math.min(90, (amountUsd / (liq / 2 + amountUsd)) * 100) : null;
  const tokens = amountUsd / pool.priceUsd;
  return {
    address, symbol: intel.symbol, side, amountUsd,
    poolPriceUsd: pool.priceUsd, poolLiquidityUsd: liq,
    estimatedTokens: side === "buy" ? round(tokens * (1 - (impactPct || 0) / 100), 4) : null,
    estimatedUsdOut: side === "sell" ? round(amountUsd * (1 - (impactPct || 0) / 100), 2) : null,
    estimatedPriceImpactPct: impactPct == null ? null : round(impactPct, 2),
    label: "ESTIMATE from current pool price/liquidity only. Not an executable quote; Quiverline does not trade or sign.",
    source: "GeckoTerminal pool data", timestamp: now(),
  };
}

async function copycatCheck(args) {
  const address = requireAddress(args);
  const intel = await tokenIntel({ address }).catch(() => null);
  const symbol = (args?.symbol || intel?.symbol || "").toUpperCase();
  if (!symbol) throw new Error("Could not determine the token symbol; pass \"symbol\" explicitly");
  const canonical = CANONICAL[symbol] || null;
  let sameSymbol = [];
  try {
    const data = await fetchJson(`${DEX}/latest/dex/search?q=${encodeURIComponent(symbol)}`);
    sameSymbol = (data.pairs || [])
      .filter((p) => p.chainId === "robinhood" && (p.baseToken?.symbol || "").toUpperCase() === symbol)
      .map((p) => ({ address: p.baseToken.address, name: p.baseToken.name, dex: p.dexId, liquidityUsd: p.liquidity?.usd ?? null }))
      .filter((t, i, arr) => arr.findIndex((x) => x.address.toLowerCase() === t.address.toLowerCase()) === i)
      .slice(0, 10);
  } catch { /* indexer optional */ }
  const isCanonical = canonical && canonical.toLowerCase() === address;
  return {
    address, symbol,
    verdict: canonical ? (isCanonical ? "CANONICAL" : "COPYCAT") : "UNKNOWN",
    canonicalAddress: canonical,
    sameSymbolOnRobinhood: sameSymbol,
    note: canonical
      ? (isCanonical ? "This is the canonical contract Quiverline tracks." : "A known project uses this symbol at a different contract. Treat this address as a copycat unless the project itself says otherwise.")
      : "No canonical contract tracked for this symbol; compare same-symbol contracts and project channels yourself.",
    sources: ["Quiverline canonical registry", "DexScreener"], timestamp: now(),
  };
}

async function riskCheck(args) {
  const action = String(args?.action || "").toLowerCase();
  const amount = Number(args?.amount_usd ?? NaN);
  const unlimited = args?.unlimited_approval === true || /unlimited|infinite|max approval/.test(action);
  const reasons = [];
  let verdict = "PASS";
  if (unlimited) { verdict = "BLOCK"; reasons.push("Unlimited/infinite approval requested. Approve an exact amount instead."); }
  if (/private key|seed|mnemonic/.test(action)) { verdict = "BLOCK"; reasons.push("Action involves sharing a private key or seed phrase. Never share either."); }
  if (/send|transfer|bridge/.test(action) && Number.isFinite(amount) && amount >= 10000) {
    if (verdict !== "BLOCK") verdict = "WARN";
    reasons.push(`Large value movement ($${amount.toLocaleString("en-US")}). Re-verify recipient, chain, and amount before signing.`);
  }
  if (args?.contract) {
    const address = requireAddress(args, "contract");
    const guard = await guardCheck({ address }).catch((e) => ({ verdict: "WARN", score: null, factors: [], error: e.message }));
    reasons.push(`Contract guard verdict: ${guard.verdict}${guard.score != null ? ` (score ${guard.score}/100)` : ""}.`);
    if (guard.verdict === "BLOCK") verdict = "BLOCK";
    else if (guard.verdict === "WARN" && verdict === "PASS") verdict = "WARN";
  }
  if (reasons.length === 0) reasons.push("No policy violations detected. You still sign every transaction yourself.");
  return { verdict, reasons, policy: "Quiverline deterministic policy check; the user signs, Quiverline never does.", timestamp: now() };
}

async function tokenSearch(args) {
  const q = String(args?.query || "").trim();
  if (!q || q.length > 64) throw new Error('"query" must be 1-64 characters');
  if (ADDR.test(q)) return tokenIntel({ address: q });
  const limit = clampLimit(args);
  const data = await fetchJson(`${DEX}/latest/dex/search?q=${encodeURIComponent(q)}`);
  const pairs = (data.pairs || []).filter((p) => p.chainId === "robinhood")
    .sort((a, b) => (b.liquidity?.usd || 0) - (a.liquidity?.usd || 0)).slice(0, limit)
    .map((p) => ({
      name: p.baseToken?.name, symbol: p.baseToken?.symbol, address: p.baseToken?.address,
      dex: p.dexId, priceUsd: num(p.priceUsd), volume24hUsd: p.volume?.h24 ?? null,
      liquidityUsd: p.liquidity?.usd ?? null, url: p.url,
    }));
  if (pairs.length > 0) return { query: q, results: pairs, source: "DexScreener", timestamp: now() };
  const gecko = await fetchJson(`${GECKO}/search/pools?query=${encodeURIComponent(q)}&network=robinhood&include=dex,base_token,quote_token`);
  const rows = (gecko.data || []).map((p) => poolRow(p, gecko.included || []))
    .sort((a, b) => (b.liquidityUsd || 0) - (a.liquidityUsd || 0)).slice(0, limit);
  if (rows.length === 0) throw new Error(`No Robinhood Chain pairs found for "${q}"`);
  return { query: q, results: rows, source: "GeckoTerminal", timestamp: now() };
}

const TOOLS = [
  { name: "chain_status", description: "Robinhood Chain (4663) latest block and gas price, direct from RPC.", inputSchema: { type: "object", properties: {} }, run: chainStatus },
  { name: "guard_check", description: "Transparent 0-100 safety score with per-factor reasons and PASS/WARN/BLOCK verdict for a Robinhood Chain token contract.", inputSchema: { type: "object", properties: { address: { type: "string", description: "Token contract address (0x...)" } }, required: ["address"] }, run: guardCheck },
  { name: "token_intel", description: "Token profile: Pons launch data, pools, price, volume, liquidity, socials.", inputSchema: { type: "object", properties: { address: { type: "string" } }, required: ["address"] }, run: tokenIntel },
  { name: "most_traded", description: "Most-traded Pons tokens on Robinhood Chain ranked by 24h volume (public indexer).", inputSchema: { type: "object", properties: { limit: { type: "number", description: "1-25, default 10" } } }, run: mostTraded },
  { name: "launches_feed", description: "Newest Pons pools/launches on Robinhood Chain.", inputSchema: { type: "object", properties: { limit: { type: "number" } } }, run: launchesFeed },
  { name: "creator_fees", description: "Pons creator fee data for a token: creator tax, total volume, accrued fee estimate, fee recipient, payouts.", inputSchema: { type: "object", properties: { address: { type: "string" } }, required: ["address"] }, run: creatorFees },
  { name: "fee_calculator", description: "Pons fee split for a given volume and creator tax (0.7% creator base + 100% of creator tax; 0.3% Pons).", inputSchema: { type: "object", properties: { volume_usd: { type: "number" }, creator_tax_bps: { type: "number", description: "Default 200 = 2%" } }, required: ["volume_usd"] }, run: feeCalculator },
  { name: "wallet_profile", description: "Read-only wallet profile via RPC: native balance, transaction count, contract or EOA.", inputSchema: { type: "object", properties: { address: { type: "string" } }, required: ["address"] }, run: walletProfile },
  { name: "quote_simulate", description: "Estimate-only buy/sell quote from current pool price and liquidity. Not executable; Quiverline never trades.", inputSchema: { type: "object", properties: { address: { type: "string" }, side: { type: "string", enum: ["buy", "sell"] }, amount_usd: { type: "number" } }, required: ["address", "amount_usd"] }, run: quoteSimulate },
  { name: "copycat_check", description: "Check whether a contract is the canonical one for its symbol or a same-symbol copycat.", inputSchema: { type: "object", properties: { address: { type: "string" }, symbol: { type: "string" } }, required: ["address"] }, run: copycatCheck },
  { name: "risk_check", description: "Deterministic policy check for a planned action. Unlimited approvals and key/seed sharing are BLOCKed.", inputSchema: { type: "object", properties: { action: { type: "string", description: "What the agent plans to do" }, contract: { type: "string" }, amount_usd: { type: "number" }, unlimited_approval: { type: "boolean" } }, required: ["action"] }, run: riskCheck },
  { name: "token_search", description: "Search Robinhood Chain tokens by name/symbol, or pass a contract address for full intel.", inputSchema: { type: "object", properties: { query: { type: "string" }, limit: { type: "number" } }, required: ["query"] }, run: tokenSearch },
];

// ------------------------------------------------------------- protocol ---

function rpcResult(id, result) { return { jsonrpc: "2.0", id, result }; }
function rpcError(id, code, message) { return { jsonrpc: "2.0", id: id ?? null, error: { code, message } }; }

async function handleMessage(msg) {
  if (!msg || typeof msg !== "object" || msg.jsonrpc !== "2.0" || typeof msg.method !== "string") {
    return rpcError(msg?.id, -32600, "Invalid Request");
  }
  const { id, method, params } = msg;
  const isNotification = id === undefined || id === null;
  try {
    switch (method) {
      case "initialize": {
        const wanted = params?.protocolVersion;
        return rpcResult(id, {
          protocolVersion: PROTOCOLS.includes(wanted) ? wanted : PROTOCOLS[0],
          capabilities: { tools: { listChanged: false } },
          serverInfo: SERVER,
          instructions: "Quiverline read-only MCP for Robinhood Chain (4663) + Pons. No auth needed. Tools never sign, send, or approve anything; the user signs every transaction themselves. Never send private keys or seed phrases to this server.",
        });
      }
      case "notifications/initialized":
      case "notifications/cancelled":
        return null;
      case "ping":
        return rpcResult(id, {});
      case "tools/list":
        return rpcResult(id, { tools: TOOLS.map(({ name, description, inputSchema }) => ({ name, description, inputSchema })) });
      case "tools/call": {
        const tool = TOOLS.find((t) => t.name === params?.name);
        if (!tool) return rpcError(id, -32602, `Unknown tool: ${params?.name}`);
        try {
          const data = await tool.run(params?.arguments || {});
          return rpcResult(id, {
            content: [{ type: "text", text: JSON.stringify(data, null, 2) }],
            structuredContent: data,
            isError: false,
          });
        } catch (e) {
          return rpcResult(id, {
            content: [{ type: "text", text: `Error: ${e.message}` }],
            isError: true,
          });
        }
      }
      default:
        return isNotification ? null : rpcError(id, -32601, `Method not found: ${method}`);
    }
  } catch (e) {
    return isNotification ? null : rpcError(id, -32603, `Internal error: ${e.message}`);
  }
}

function rateLimited(req) {
  const ip = (req.headers["x-forwarded-for"] || "").split(",")[0].trim() || "unknown";
  const bucket = Math.floor(Date.now() / 60000);
  const key = `${ip}:${bucket}`;
  const count = (rate.get(key) || 0) + 1;
  rate.set(key, count);
  if (rate.size > 5000) rate.clear();
  return count > 120;
}

export default async function handler(req, res) {
  res.setHeader("Access-Control-Allow-Origin", "*");
  res.setHeader("Access-Control-Allow-Methods", "GET, POST, OPTIONS");
  res.setHeader("Access-Control-Allow-Headers", "content-type, mcp-protocol-version, mcp-session-id, authorization");
  res.setHeader("Access-Control-Expose-Headers", "mcp-protocol-version, mcp-session-id");
  if (req.method === "OPTIONS") return res.status(204).end();
  if (req.method === "GET") {
    return res.status(200).json({
      name: "Quiverline MCP", transport: "streamable-http", endpoint: "/mcp",
      chain: "Robinhood Chain (4663)", auth: "none (read-only tools)",
      tools: TOOLS.map((t) => t.name),
      note: "POST JSON-RPC 2.0 MCP messages here. This server never signs or sends transactions.",
    });
  }
  if (req.method !== "POST") return res.status(405).json(rpcError(null, -32600, "Method not allowed"));
  if (rateLimited(req)) return res.status(429).json(rpcError(null, -32000, "Rate limit exceeded; retry in a minute"));

  let body = req.body;
  if (typeof body === "string") { try { body = JSON.parse(body); } catch { return res.status(400).json(rpcError(null, -32700, "Parse error")); } }
  if (!body) return res.status(400).json(rpcError(null, -32700, "Parse error: empty body"));

  if (Array.isArray(body)) {
    const out = [];
    for (const msg of body) { const r = await handleMessage(msg); if (r) out.push(r); }
    if (out.length === 0) return res.status(202).end();
    return res.status(200).json(out);
  }
  const out = await handleMessage(body);
  if (!out) return res.status(202).end();
  return res.status(200).json(out);
}
