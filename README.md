# Quiverline MCP

Read-only [Model Context Protocol](https://modelcontextprotocol.io) server for
**Robinhood Chain (4663) + Pons**. Your AI agent reads, risk-checks and
simulates inside rules you set — then stops with the arrow still in the
quiver. **Nothing signs without you.**

- Transport: Streamable HTTP (JSON-RPC 2.0), stateless, endpoint `POST /mcp`
- Auth: none — every tool is read-only
- The server never accepts private keys or seed phrases, never signs, and
  never sends transactions or approvals.

## Install

Replace `<ENDPOINT>` with the production deployment URL + `/mcp`
(for example `https://quiverline-mcp.vercel.app/mcp`).

### Claude Desktop / generic MCP client

```json
{
  "mcpServers": {
    "quiverline": {
      "url": "<ENDPOINT>"
    }
  }
}
```

### Cursor

Settings → MCP → Add new MCP server → Type: `streamable-http`, URL: `<ENDPOINT>`.

### Claude Code

```bash
claude mcp add --transport http quiverline <ENDPOINT>
```

## Tools (12, all live and read-only)

| Tool | What it does |
| --- | --- |
| `chain_status` | Latest Robinhood Chain block + gas price, direct from RPC |
| `guard_check` | Transparent 0–100 safety score, per-factor reasons, PASS/WARN/BLOCK |
| `token_intel` | Pons launch data, pools, price, volume, liquidity, socials |
| `most_traded` | Pons tokens ranked by 24h volume (public indexer) |
| `launches_feed` | Newest Pons pools/launches |
| `creator_fees` | Creator tax, total volume, accrued fee estimate, fee recipient, payouts |
| `fee_calculator` | Pons fee split: 0.7% creator base + 100% of creator tax; 0.3% Pons |
| `wallet_profile` | Native balance, transaction count, contract/EOA via RPC |
| `quote_simulate` | Estimate-only quote from pool price/liquidity — not executable |
| `copycat_check` | Canonical contract vs same-symbol copycat |
| `risk_check` | Policy check for a planned action; unlimited approvals are BLOCKed |
| `token_search` | Search Robinhood Chain tokens by name/symbol or contract |

Data sources are labelled in every result: Robinhood Chain RPC,
GeckoTerminal, DexScreener, and the Pons API. Rankings come from public
indexers because RPC does not provide volume aggregates. If a source is
down, the tool says so — no sample data, ever.

## Limits, honestly

- Read-only: no trading, signing, approvals, or claims.
- `quote_simulate` is an estimate from current pool data, not a quote you
  can execute against.
- `wallet_profile` does not list token holdings (that needs an indexer this
  server does not query).
- Guard scores are a transparent heuristic from public data, not financial
  advice. Always verify the contract yourself before signing.
- Agent-wallet enforcement, privacy relay, autopilot, Safe execution and
  similar Quiverline features are **planned**, not part of this server.

$QUIVERLINE is coming soon on Pons. There is no official CA yet.

## Run locally

```bash
npx vercel dev   # serves POST /mcp
```

Optional env: `ROBINHOOD_RPC` to override the default public RPC.
