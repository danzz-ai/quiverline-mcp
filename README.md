<div align="center">

<img src="banner.png" alt="Quiverline" width="100%" />

### Aim before you sign.

**Hosted read-only MCP server for Robinhood Chain + Pons.**

[![Website](https://img.shields.io/badge/website-quiverline.xyz-111827?style=flat-square)](https://quiverline.xyz)
[![MCP](https://img.shields.io/badge/MCP-Streamable_HTTP-a78bfa?style=flat-square)](https://quiverline.xyz/mcp)
![Tools](https://img.shields.io/badge/tools-12_read--only-5eeabe?style=flat-square)
![Chain](https://img.shields.io/badge/Robinhood_Chain-4663-00c805?style=flat-square)
![Keys](https://img.shields.io/badge/keys-never_held-f5c542?style=flat-square)

**[Website](https://quiverline.xyz)** · **[GitHub](https://github.com/quiverline)** · **[Website repo](https://github.com/quiverline/quiverline-site)**

</div>

---

This repo is the **Quiverline MCP server**: a stateless, read-only [Model Context Protocol](https://modelcontextprotocol.io) endpoint that gives any AI agent live Pons market data, token risk checks, exact creator-fee math, and plain-words transaction verdicts on **Robinhood Chain (4663)**.

It holds **no keys**, signs nothing, and sends nothing. Your agent prepares and explains — you set the limits, you sign.

```
https://quiverline.xyz/mcp
```

No account. No API key. Nothing to install.

## Highlights

- **Guard before you buy** — transparent 0–100 risk score with per-factor reasons: canonical match, liquidity, holders, tax, copycat detection.
- **Live Pons board** — most-traded pools and fresh launches from public indexers, chain-verified against the Robinhood RPC.
- **Plain-words verdicts** — `risk_check` answers **PASS / WARN / BLOCK** for approvals and transaction intents, e.g. an unlimited allowance is blocked with the reason spelled out.
- **Exact fee math** — creator take is 0.7% of volume plus 100% of creator tax. A 2% tax means 2.7% of volume, never dressed up as 3%.
- **Sourced answers** — every result names its source (Robinhood RPC, GeckoTerminal, DexScreener, Pons API) and timestamp. Estimates are labelled estimates.

## Quick start

**Claude Code**

```bash
claude mcp add --transport http quiverline https://quiverline.xyz/mcp
```

**Cursor** — `.cursor/mcp.json`

```json
{ "mcpServers": { "quiverline": { "url": "https://quiverline.xyz/mcp" } } }
```

**VS Code** — `.vscode/mcp.json`

```json
{ "servers": { "quiverline": { "type": "http", "url": "https://quiverline.xyz/mcp" } } }
```

**Raw HTTP** — verify the endpoint yourself:

```bash
curl -s https://quiverline.xyz/mcp \
  -H 'Content-Type: application/json' \
  -d '{"jsonrpc":"2.0","id":1,"method":"tools/list"}'
```

Then just ask your agent:

> *Is this Pons contract safe?* · *What is most-traded on Pons right now?* · *How much has this creator earned in fees?* · *Is this approval dangerous?*

## Tools

Twelve read-only tools, grouped by job:

**Market**

| Tool | What it does |
| --- | --- |
| `most_traded` | Live ranking of Pons pools by 24h volume |
| `launches_feed` | Fresh Pons launches, newest first |
| `token_search` | Find Pons tokens by name or symbol |
| `token_intel` | Price, liquidity, volume, holders, tax, and pool data |

**Safety**

| Tool | What it does |
| --- | --- |
| `guard_check` | Transparent 0–100 risk score with per-factor reasons |
| `copycat_check` | Canonical contract, or a same-symbol copycat? |
| `risk_check` | PASS / WARN / BLOCK for an approval or transaction intent |
| `quote_simulate` | Estimated quote with price impact — labelled estimate |

**Creator & wallet**

| Tool | What it does |
| --- | --- |
| `creator_fees` | Creator tax, total volume, accrued fees, payout state, fee recipient |
| `fee_calculator` | Exact Pons fee math for any volume and creator tax |
| `wallet_profile` | Read-only balances and activity on chain 4663 |
| `chain_status` | Robinhood Chain block, gas, and RPC health |

## How it works

- **Transport** — MCP Streamable HTTP (JSON-RPC 2.0), stateless, CORS-open, no auth (read-only).
- **Runtime** — a single Vercel function at `/mcp`; the website at [quiverline.xyz](https://quiverline.xyz) is served from the same deployment.
- **Data** — Robinhood Chain RPC, GeckoTerminal, DexScreener, and the Pons API called server-side. Rankings come from public indexers because RPC does not provide aggregate volume.
- **Guardrails** — rate-limited (120 req/min/IP), 30-second cache, address validation, upstream timeouts. The server never accepts private keys or seed phrases.

## Networks

| Network | Chain ID | Gas | Focus |
| --- | --- | --- | --- |
| Robinhood Chain | 4663 | ETH | Pons launches, Guard, live board, creator fees |

One chain, done properly.

## Run your own

```bash
git clone https://github.com/quiverline/quiverline-mcp.git
cd quiverline-mcp
# deploy the api/ function to Vercel, or run it behind any Node host
```

No environment variables or secrets are required.

## Honest status

| Status | What |
| --- | --- |
| ✅ Live | This hosted read-only MCP server (12 tools), Guard, live board, safety tools, fee calculator |
| 🧪 Preview | Policy builder and agent templates on the website (local only — enforcement is not live yet) |
| 🗺️ Planned | Agent-wallet enforcement, autopilot, privacy relay, Safe execution, inheritance switch, tag-to-buy |
| 🪙 $QUIVERLINE | Live on Pons — CA: `0xd3703995c9a75efc4b08523690b6610b3e1de704` — any other $QUIVERLINE contract is fake |

## Security

Quiverline never holds keys and cannot send transactions. Scores and simulations are snapshots with visible factors — always verify in your wallet before signing. Never paste a private key or seed phrase into any tool, including this one.

## Contributing

Issues and pull requests are welcome. One hard rule: keep the read-only boundary. No tool may sign, send, or ask for secrets.

## Community

- Website: [quiverline.xyz](https://quiverline.xyz)
- GitHub: [@quiverline](https://github.com/quiverline)
- X: [@usequiverline](https://x.com/usequiverline)
- MCP endpoint: `https://quiverline.xyz/mcp`
- $QUIVERLINE: CA `0xd3703995c9a75efc4b08523690b6610b3e1de704` — verify by contract, never by symbol

## License

MIT © 2026 Quiverline
