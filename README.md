# nestjs-crypto-exchange

[![npm version](https://img.shields.io/npm/v/nestjs-crypto-exchange.svg)](https://www.npmjs.com/package/nestjs-crypto-exchange)
[![TypeScript](https://img.shields.io/badge/TypeScript-5.9-3178C6?logo=typescript&logoColor=white)](https://www.typescriptlang.org/)
[![NestJS](https://img.shields.io/badge/NestJS-11-E0234E?logo=nestjs&logoColor=white)](https://nestjs.com/)
[![Node.js](https://img.shields.io/badge/Node.js-%3E%3D20-339933?logo=node.js&logoColor=white)](https://nodejs.org/)
[![License: MIT](https://img.shields.io/badge/License-MIT-blue.svg)](LICENSE)

A NestJS v11 module for live crypto market data and analytics across 10 exchanges, plus Hyperliquid perpetuals, OHLCV candles, public account summaries and Server-Sent Events (SSE) streams. OpenAPI 3 and Swagger UI come built in, and every public endpoint works with zero API keys.

All exchange calls go through the open-source [Siebly](https://siebly.io) TypeScript SDKs ([siebly.com](https://siebly.com)), so there are no hand-written REST clients, no hardcoded exchange URLs and no manual request signing to maintain. Full SDK documentation is at [docs.siebly.com](https://docs.siebly.com/), including the [Hyperliquid SDK guide](https://docs.siebly.com/hyperliquid/).

## Architecture

```text
HTTP / SSE Client (or Swagger UI at /docs)
        |
        v
MarketController (/v1/*)
  |-- Validation (src/validation.ts -> HTTP 400 on bad params)
  |-- Pure Analytics (src/analytics.ts -> subpath nestjs-crypto-exchange/analytics)
  |-- ExchangeRegistryService  ---> Lazy Siebly REST Client Cache (src/clients.ts)
  |                                   |-- @siebly/hyperliquid-api
  |                                   |-- binance, bybit-api, okx-api, bitget-api
  |                                   |-- kucoin-api, gateio-api, coinbase-api
  |                                   +-- @siebly/kraken-api, @siebly/htx-api
  +-- HyperliquidService       ---> @siebly/hyperliquid-api (REST + WebsocketClient allMids -> RxJS SSE)
```

## Supported Exchanges and Siebly SDKs

| Exchange | npm package | Source | Docs | Market format |
| --- | --- | --- | --- | --- |
| Hyperliquid | `@siebly/hyperliquid-api` | [github.com/sieblyio/hyperliquid-api](https://github.com/sieblyio/hyperliquid-api) | [docs.siebly.com/hyperliquid/](https://docs.siebly.com/hyperliquid/) | `BTC-PERP` |
| Binance | `binance` | [github.com/sieblyio/binance](https://github.com/sieblyio/binance) | [docs.siebly.com/binance/](https://docs.siebly.com/binance/) | `BTCUSDT` |
| Bybit | `bybit-api` | [github.com/sieblyio/bybit-api](https://github.com/sieblyio/bybit-api) | [docs.siebly.com/bybit/](https://docs.siebly.com/bybit/) | `BTCUSDT` |
| OKX | `okx-api` | [github.com/sieblyio/okx-api](https://github.com/sieblyio/okx-api) | [docs.siebly.com/okx/](https://docs.siebly.com/okx/) | `BTC-USDT` |
| Bitget | `bitget-api` | [github.com/sieblyio/bitget-api](https://github.com/sieblyio/bitget-api) | [docs.siebly.com/bitget/](https://docs.siebly.com/bitget/) | `BTCUSDT` |
| KuCoin | `kucoin-api` | [github.com/sieblyio/kucoin-api](https://github.com/sieblyio/kucoin-api) | [docs.siebly.com/kucoin/](https://docs.siebly.com/kucoin/) | `BTC-USDT` |
| Gate.io | `gateio-api` | [github.com/sieblyio/gateio-api](https://github.com/sieblyio/gateio-api) | [docs.siebly.com/gateio/](https://docs.siebly.com/gateio/) | `BTC_USDT` |
| Coinbase | `coinbase-api` | [github.com/sieblyio/coinbase-api](https://github.com/sieblyio/coinbase-api) | [docs.siebly.com/coinbase/](https://docs.siebly.com/coinbase/) | `BTC-USD` |
| Kraken | `@siebly/kraken-api` | [github.com/sieblyio/kraken-api](https://github.com/sieblyio/kraken-api) | [docs.siebly.com/kraken/](https://docs.siebly.com/kraken/) | `XBTUSD` |
| HTX | `@siebly/htx-api` | [github.com/sieblyio/htx-api](https://github.com/sieblyio/htx-api) | [docs.siebly.com/htx/](https://docs.siebly.com/htx/) | `btcusdt` |

## Quickstart

```bash
git clone https://github.com/harbourlark/nestjs-crypto-exchange.git
cd nestjs-crypto-exchange
npm install
npm run build
npm start
```

Open `http://localhost:3000/docs` for Swagger UI or `http://localhost:3000/docs-json` for the OpenAPI 3 specification.

CLI options:

```bash
node dist/cli.js --port 4000 --host 127.0.0.1 --cors
node dist/cli.js --help
node dist/cli.js --version
```

Run the zero-network unit test suite or the live mainnet smoke suite:

```bash
npm test
npm run smoke
```

## Endpoints

| Method | Path | Query params | Description |
| --- | --- | --- | --- |
| `GET` | `/v1/health` | None | Health status, configured exchanges and cached Siebly SDK client count |
| `GET` | `/v1/exchanges` | None | List supported exchanges and the Siebly SDK behind each one |
| `GET` | `/v1/prices/:symbol` | `exchanges` (optional CSV) | Best bid/ask, mid price and cross-exchange spread across all 10 or selected exchanges |
| `GET` | `/v1/orderbook/:exchange/:symbol` | `depth` (1 to 50, default 5) | Normalised bids, asks, spread in bps and top-of-book USD depth |
| `GET` | `/v1/analytics/spread/:symbol` | `exchanges` (optional CSV) | Best buy/sell venues, gross cross-venue spread bps, median mid and dispersion |
| `GET` | `/v1/analytics/orderbook/:exchange/:symbol` | `depth` (1 to 50, default 10) | Signed order book imbalance, bid/ask depth ratio and top-of-book micro-price |
| `GET` | `/v1/analytics/hyperliquid/funding` | `coins` (optional CSV), `top` (1 to 50, default 5) | Top positive and negative Hyperliquid funding rates, average APR and total OI |
| `GET` | `/v1/hyperliquid/perps` | `coins` (optional CSV) | Hyperliquid mark/oracle prices, hourly funding, APR, open interest and 24h volume |
| `GET` | `/v1/hyperliquid/candles/:coin` | `interval`, `limit` (1 to 500, default 24) | Hyperliquid OHLCV candles |
| `GET` | `/v1/hyperliquid/account/:wallet` | None | Public Hyperliquid perpetual account summary and open positions for any `0x` wallet or vault |
| `GET` | `/v1/hyperliquid/stream/mids` | `coins` (optional CSV) | Server-Sent Events stream backed by `@siebly/hyperliquid-api` `WebsocketClient` (`allMids`) |
| `GET` | `/docs` / `/docs-json` | None | Interactive Swagger UI and OpenAPI 3 JSON schema |

Invalid symbols, unknown exchange IDs, out-of-range `depth`, `limit` or `top` values, unsupported candle intervals and malformed EVM addresses return HTTP `400 Bad Request` with a clear message.

## Pure Analytics Subpath (`nestjs-crypto-exchange/analytics`)

Import the pure analytics helpers directly without booting a NestJS container:

```ts
import {
  computeOrderBookImbalance,
  rankHyperliquidFundingExtremes,
  summariseCandles,
  summariseCrossExchangeSpread,
} from 'nestjs-crypto-exchange/analytics';
```

## Using `CryptoExchangeModule` in your NestJS app

Import `CryptoExchangeModule.forRoot()` into any NestJS module. Set `controllers: false` if you only want the injectable services without mounting `/v1/*`.

```ts
import { Injectable, Module } from '@nestjs/common';
import {
  CryptoExchangeModule,
  ExchangeRegistryService,
  HyperliquidService,
  summariseCrossExchangeSpread,
} from 'nestjs-crypto-exchange';

@Module({
  imports: [
    CryptoExchangeModule.forRoot({
      exchanges: ['hyperliquid', 'binance', 'bybit', 'okx', 'coinbase'],
      timeoutMs: 8000,
      controllers: false,
    }),
  ],
})
export class TradingDataModule {}

@Injectable()
export class MarketSnapshotService {
  constructor(
    private readonly registry: ExchangeRegistryService,
    private readonly hyperliquid: HyperliquidService,
  ) {}

  async snapshot() {
    const [btc, perps] = await Promise.all([
      this.registry.comparePrices('BTC'),
      this.hyperliquid.getPerps(['BTC', 'ETH', 'SOL', 'HYPE']),
    ]);
    return { spread: summariseCrossExchangeSpread(btc), perps };
  }
}
```

## Security and API Keys

Every endpoint in this starter reads public market data and requires no API keys.

If you extend this NestJS module with private exchange endpoints (balances, account state or order placement), always:

- Restrict every exchange API key with a strict IP whitelist.
- Grant only the minimum permissions required (never enable withdrawals on an API key).
- On Hyperliquid, use a dedicated API wallet (agent wallet) rather than your main wallet private key, and keep credentials in environment variables or a secrets manager rather than source control.

## Troubleshooting

- **Port already in use**: pass `--port 3001` or set `PORT=3001`.
- **Single exchange timeout**: `GET /v1/prices/:symbol` uses `Promise.allSettled` with a per-exchange timeout (`timeoutMs`, default `10000`), so one slow venue appears in `errors` without blocking the other 9 exchanges.
- **SSE stream behind a reverse proxy**: disable response buffering (for example `proxy_buffering off;` in Nginx) so `event: mids` frames flush immediately.

## Related Flagship Starters

- [nextjs-crypto-dashboard](https://github.com/harbourlark/nextjs-crypto-dashboard): Next.js 15 App Router dashboard with 10-exchange prices and Hyperliquid SSE
- [hono-crypto-market-api](https://github.com/harbourlark/hono-crypto-market-api): Hono REST and SSE market data API with OpenAPI
- [trpc-crypto-market-api](https://github.com/harbourlark/trpc-crypto-market-api): End-to-end typed tRPC v11 crypto market API
- [hyperliquid-api-mcp](https://github.com/harbourlark/hyperliquid-api-mcp): Hyperliquid MCP server built on `@siebly/hyperliquid-api`
- [crypto-exchange-mcp-server](https://github.com/harbourlark/crypto-exchange-mcp-server): Multi-exchange MCP server across all 10 Siebly SDKs

## Licence

MIT
