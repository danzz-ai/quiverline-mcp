<div align="center">

<img src="banner.png" alt="Quiverline — aim before you sign" width="100%" />

![MCP](https://img.shields.io/badge/MCP-Streamable_HTTP-a78bfa?style=flat-square) ![Tools](https://img.shields.io/badge/tools-12_read--only-5eeabe?style=flat-square) ![Chain](https://img.shields.io/badge/Robinhood_Chain-4663-00c805?style=flat-square) ![Pons](https://img.shields.io/badge/Pons-live_board-f5c542?style=flat-square) ![Keys](https://img.shields.io/badge/keys-never_held-111827?style=flat-square)

**[MCP server](https://github.com/quiverline/quiverline-mcp)** · **[Website repo](https://github.com/quiverline/quiverline-site)** · **[GitHub](https://github.com/quiverline)**

</div>

---

**Quiverline** is the MCP control layer for **Robinhood Chain (4663)** and **Pons**.

Your AI agent prepares and explains. You set the limits. You sign. Quiverline gives any MCP client live Pons market data, token risk checks, exact creator-fee math, and plain-words transaction verdicts — and holds **no keys**: every signature stays in your own wallet.

```
https://quiverline-mcp.vercel.app/mcp
```

No account. No API key. Nothing to install.

## Highlights

- **Guard before you buy** — paste a Pons contract, get a transparent 0–100 score: canonical match, liquidity, holders, tax, copycat detection.
- **Live Pons board** — most-traded pools, fresh launches, radar, and leaderboard from public indexers, chain-verified against the Robinhood RPC.
- **Safety tools** — Permit/Permit2 check, injection shield, approval checker, decode + simulate. Dangerous approvals explained in plain words.
- **Exact fee math** — creator take is 0.7% of volume plus 100% of creator tax. 2% tax ⇒ 2.7% of volume, never dressed up as 3%.
- **Zero custody** — read-only server, no private keys, no seed phrases, nothing signed or sent.

## Quick start

**Claude Code**

```bash
claude mcp add --transport http quiverline https://quiverline-mcp.vercel.app/mcp
```

**Cursor** — `.cursor/mcp.json`

```json
{ "mcpServers": { "quiverline": { "url": "https://quiverline-mcp.vercel.app/mcp" } } }
```

**VS Code** — `.vscode/mcp.json`

```json
{ "servers": { "quiverline": { "type": "http", "url": "https://quiverline-mcp.vercel.app/mcp" } } }
```

Then ask:

> *Is this Pons contract safe?* · *What are the most-traded Pons tokens right now?* · *How much has this creator earned in fees?* · *Is this approval dangerous?*

## See it work

An agent asks to approve a spender with an unlimited allowance. Quiverline simulates, explains, and answers **BLOCKED** — then the same flow with a limited allowance returns **PASS**. That walkthrough lives on the website's *See it work* section, and the same verdicts come from the `risk_check` tool.

## Tools

| Tool | What it does |
| --- | --- |
| `chain_status` | Robinhood Chain block, gas, and RPC health |
| `guard_check` | Transparent 0–100 risk score for a Pons contract, with per-factor reasons |
| `token_intel` | Price, liquidity, volume, holders, tax, and pool data for a token |
| `most_traded` | Live ranking of Pons pools by 24h volume |
| `launches_feed` | Fresh Pons launches, newest first |
| `creator_fees` | Creator tax, total volume, accrued fees, payout state, fee recipient |
| `fee_calculator` | Exact Pons fee math for any volume and creator tax |
| `wallet_profile` | Read-only wallet balances and activity on chain 4663 |
| `quote_simulate` | Estimated buy/sell quote with price impact — labelled estimate |
| `copycat_check` | Is this contract the canonical one, or a same-symbol copycat? |
| `risk_check` | PASS / WARN / BLOCK verdict for an approval or transaction intent |
| `token_search` | Find Pons tokens by name or symbol |

## Networks

| Network | Chain ID | Gas | Focus |
| --- | --- | --- | --- |
| Robinhood Chain | 4663 | ETH | Pons launches, Guard, live board, creator fees |

One chain, done properly — not five chains done thinly.

## The website

The Quiverline site is the control room: intro and install, *See it work*, live Pons board with radar and leaderboard, Guard, four safety tools, policy builder, portfolio X-ray, fee calculator, and a status strip that labels every feature **Live**, **Preview**, or **Planned**.

→ [quiverline/quiverline-site](https://github.com/quiverline/quiverline-site)

## How it works

A stateless MCP server (Streamable HTTP JSON-RPC) runs as a Vercel function at `/mcp`. Reads go to the Robinhood Chain RPC, GeckoTerminal, DexScreener, and the Pons API server-side. Rankings come from public indexers because RPC does not provide aggregate volume; every result names its source and timestamp. Rate-limited, cached, address-validated.

→ Server code: [quiverline/quiverline-mcp](https://github.com/quiverline/quiverline-mcp)

## Run your own

```bash
git clone https://github.com/quiverline/quiverline-mcp.git
cd quiverline-mcp
# deploy the api/ function to Vercel, or run it behind any Node host
```

## Honest status

- ✅ **Live** — hosted read-only MCP (12 tools), Guard, live board, safety tools, fee calculator
- 🧪 **Preview** — policy builder and agent templates (local only; enforcement not live yet)
- 🗺️ **Planned** — agent-wallet enforcement, autopilot, privacy relay, Safe execution, inheritance switch, tag-to-buy
- 🪙 **$QUIVERLINE** — coming soon on Pons. No contract address yet; anything claiming to be $QUIVERLINE today is not official.

## Security

Quiverline never holds keys and cannot send transactions. Scores and simulations are snapshots with visible factors — always verify in your wallet before signing. Never paste a private key or seed phrase into any tool, including this one.

## Contributing

Issues and pull requests are welcome. Keep the read-only boundary: no tool may sign, send, or ask for secrets.

## Community

- GitHub: [@quiverline](https://github.com/quiverline)
- MCP: `https://quiverline-mcp.vercel.app/mcp`
- $QUIVERLINE: coming soon on Pons — no official CA yet

## License

MIT © 2026 Quiverline
