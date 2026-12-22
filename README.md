<div align="center">

<img src="banner.png" alt="Quiverline" width="100%" />

### Aim before you sign.

**Hosted read-only MCP server for Base + Clanker.**

[![Website](https://img.shields.io/badge/website-quiverline.xyz-111827?style=flat-square)](https://quiverline.xyz)
[![MCP](https://img.shields.io/badge/MCP-Streamable_HTTP-a78bfa?style=flat-square)](https://quiverline.xyz/mcp)
![Tools](https://img.shields.io/badge/tools-12_read--only-5eeabe?style=flat-square)
![Chain](https://img.shields.io/badge/Base-8453-0052ff?style=flat-square)
![Keys](https://img.shields.io/badge/keys-never_held-f5c542?style=flat-square)

**[Website](https://quiverline.xyz)** · **[GitHub](https://github.com/quiverline)** · **[Website repo](https://github.com/quiverline/quiverline-site)**

</div>

---

This repo is the **Quiverline MCP server**: a stateless, read-only [Model Context Protocol](https://modelcontextprotocol.io) endpoint that gives any AI agent live Clanker market data, token risk checks, exact creator-fee math, and plain-words transaction verdicts on **Base (8453)**.

It holds **no keys**, signs nothing, and sends nothing. Your agent prepares and explains — you set the limits, you sign.

```
https://quiverline.xyz/mcp
```

No account. No API key. Nothing to install.

## Highlights

- **Guard before you buy** — transparent 0–100 risk score with per-factor reasons: canonical WETH/USDC match, liquidity, volume, age, copycat detection.
- **Live Clanker board** — most-traded tokens from the Clanker trending API and fresh Clanker launches, chain-verified against the Base RPC (GeckoTerminal/DexScreener Base fallbacks are labelled).
- **Plain-words verdicts** — `risk_check` answers **PASS / WARN / BLOCK** for approvals and transaction intents, e.g. an unlimited allowance is blocked with the reason spelled out.
- **Exact fee math (Clanker v5)** — creator sets a 1–10% buy/sell tax; Clanker takes max(10% of the tax, 0.5% of the trade) capped at 1%, the rest goes to the creator. A 2% tax means 1.5% to the creator and 0.5% to Clanker. Older v4 tokens use a different model.
- **Sourced answers** — every result names its source (Base RPC, Clanker API, GeckoTerminal, DexScreener) and timestamp. Estimates are labelled estimates.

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

> *Is this Clanker contract safe?* · *What is most-traded on Clanker right now?* · *How much has this creator earned in fees?* · *Is this approval dangerous?*

## Tools

Twelve read-only tools, grouped by job:

**Market**

| Tool | What it does |
| --- | --- |
| `most_traded` | Most-traded Clanker tokens by 24h volume (Clanker trending API) |
| `launches_feed` | Fresh Clanker launches, newest first |
| `token_search` | Find Clanker/Base tokens by name or symbol |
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
| `creator_fees` | Clanker buy/sell tax, fee recipients, v5 estimate on 24h volume |
| `fee_calculator` | Exact Clanker v5 fee math for any volume and creator tax (1–10%) |
| `wallet_profile` | Read-only balances and activity on Base (8453) |
| `chain_status` | Base block, gas, and RPC health |

## How it works

- **Transport** — MCP Streamable HTTP (JSON-RPC 2.0), stateless, CORS-open, no auth (read-only).
- **Runtime** — a single Vercel function at `/mcp`; the website at [quiverline.xyz](https://quiverline.xyz) is served from the same deployment.
- **Data** — Base RPC (`https://mainnet.base.org`), the public Clanker API called server-side, plus GeckoTerminal (network: base) and DexScreener (chain: base) fallbacks. Rankings come from Clanker/indexers because RPC does not provide aggregate volume.
- **Guardrails** — rate-limited (120 req/min/IP), 30-second cache, address validation, upstream timeouts. The server never accepts private keys or seed phrases.

## Networks

| Network | Chain ID | Gas | Focus |
| --- | --- | --- | --- |
| Base | 8453 | ETH | Clanker launches, Guard, live board, creator fees |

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
| 🪙 $QUIVERLINE | CA: none yet — anything claiming to be $QUIVERLINE today is not official |

## Security

Quiverline never holds keys and cannot send transactions. Scores and simulations are snapshots with visible factors — always verify in your wallet before signing. Never paste a private key or seed phrase into any tool, including this one.

## Contributing

Issues and pull requests are welcome. One hard rule: keep the read-only boundary. No tool may sign, send, or ask for secrets.

## Community

- Website: [quiverline.xyz](https://quiverline.xyz)
- GitHub: [@quiverline](https://github.com/quiverline)
- X: [@usequiverline](https://x.com/usequiverline)
- MCP endpoint: `https://quiverline.xyz/mcp`
- $QUIVERLINE: CA: none yet — verify by contract, never by symbol

## License

MIT © 2026 Quiverline
