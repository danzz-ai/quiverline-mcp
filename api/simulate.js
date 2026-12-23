// Quiverline launch simulator — read-only eth_call / eth_simulateV1 proxy.
// Only ever calls the Pons v3 factory with read/simulate selectors, so the
// launch page can show the real revert reason instead of a wallet's bare
// "execution reverted". Never signs, never sends a transaction.
const RPC = process.env.ROBINHOOD_RPC || "https://rpc.mainnet.chain.robinhood.com";
const FACTORY = "0x134216de473810945cd63d6c874e7a5c42e64ced";
const SELECTORS = new Set([
  "0xf7c32e02", // launchTokenInstant
  "0xcf3cf573", // launchFee
  "0x58373f04", // canLaunch
  "0xf718b78c", // previewLaunchEconomics
  "0x1cad862d", // getLaunchConfig
]);
const ADDR = /^0x[0-9a-fA-F]{40}$/;
const rate = new Map();

async function rpc(method, params) {
  const r = await fetch(RPC, {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify({ jsonrpc: "2.0", id: 1, method, params }),
  });
  return r.json();
}

export default async function handler(req, res) {
  res.setHeader("Access-Control-Allow-Origin", "*");
  res.setHeader("Access-Control-Allow-Methods", "POST, OPTIONS");
  res.setHeader("Access-Control-Allow-Headers", "content-type");
  if (req.method === "OPTIONS") return res.status(204).end();
  if (req.method !== "POST") return res.status(405).json({ ok: false, error: "POST only" });
  const ip = (req.headers["x-forwarded-for"] || "").split(",")[0] || "unknown";
  const now = Date.now();
  const hits = (rate.get(ip) || []).filter((t) => now - t < 60000);
  if (hits.length >= 30) return res.status(429).json({ ok: false, error: "rate limited" });
  hits.push(now); rate.set(ip, hits);

  let body = req.body;
  if (typeof body === "string") { try { body = JSON.parse(body); } catch { body = {}; } }
  const { from, data, value } = body || {};
  if (!ADDR.test(from || "")) return res.status(400).json({ ok: false, error: "bad from" });
  if (typeof data !== "string" || !/^0x[0-9a-fA-F]+$/.test(data) || data.length > 200000)
    return res.status(400).json({ ok: false, error: "bad data" });
  if (!SELECTORS.has(data.slice(0, 10).toLowerCase()))
    return res.status(400).json({ ok: false, error: "selector not allowed" });
  const val = typeof value === "string" && /^0x[0-9a-fA-F]+$/.test(value) ? value : "0x0";

  // eth_simulateV1 with a balance override so the exact-value check passes
  // even for a wallet that has not funded the launch yet. Falls back to
  // plain eth_call if the RPC does not support it.
  try {
    const sim = await rpc("eth_simulateV1", [
      {
        blockStateCalls: [{
          stateOverrides: { [from]: { balance: "0x3635c9adc5dea00000" } }, // 1000 ETH
          calls: [{ from, to: FACTORY, data, value: val }],
        }],
        traceTransfers: false,
        validation: false,
      },
      "latest",
    ]);
    const call = sim && sim.result && sim.result[0] && sim.result[0].calls && sim.result[0].calls[0];
    if (call) {
      if (call.status === "0x1") return res.json({ ok: true, result: call.returnData, gasUsed: call.gasUsed });
      return res.json({ ok: false, error: (call.error && call.error.message) || "execution reverted", data: call.returnData || null });
    }
    if (sim && sim.error && !/method|not.*support|invalid/i.test(sim.error.message || "")) {
      return res.json({ ok: false, error: sim.error.message, data: sim.error.data || null });
    }
  } catch (e) { /* fall through to eth_call */ }

  try {
    const out = await rpc("eth_call", [{ from, to: FACTORY, data, value: val }, "latest"]);
    if (out.result) return res.json({ ok: true, result: out.result });
    return res.json({ ok: false, error: (out.error && out.error.message) || "execution reverted", data: (out.error && out.error.data) || null });
  } catch (e) {
    return res.status(502).json({ ok: false, error: "RPC unreachable: " + e.message });
  }
}
