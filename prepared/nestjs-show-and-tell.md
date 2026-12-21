# Show and Tell Draft for nestjs/nest (70k+ stars)

**Target**: https://github.com/nestjs/nest/discussions (Show and Tell category)
**Title**: `nestjs-crypto-exchange`: NestJS v11 module for live market data and analytics across 10 crypto exchanges + Hyperliquid SSE

**Body**:

Built a NestJS v11 dynamic module (`CryptoExchangeModule.forRoot()`) that exposes live crypto market data, order book analytics and Hyperliquid perpetual streams over REST, OpenAPI 3 / Swagger UI and RxJS `@Sse()`, with zero API keys required for public data.

**Repo**: https://github.com/harbourlark/nestjs-crypto-exchange
**npm**: `npm install nestjs-crypto-exchange`

### What it does

- **Dynamic module + DI**: Import `CryptoExchangeModule.forRoot({ exchanges, timeoutMs, controllers })` to inject `ExchangeRegistryService` and `HyperliquidService` into your own NestJS services, or run the built-in `/v1/*` controller and Swagger UI at `/docs`.
- **10 exchanges via typed Siebly SDKs**: Uses the open-source [Siebly](https://siebly.io) TypeScript SDKs ([siebly.com](https://siebly.com), docs at [docs.siebly.com](https://docs.siebly.com/)) with lazy per-exchange client caching and `Promise.allSettled` fan-out across Hyperliquid (`@siebly/hyperliquid-api`, [docs](https://docs.siebly.com/hyperliquid/)), Binance (`binance`), Bybit (`bybit-api`), OKX (`okx-api`), Bitget (`bitget-api`), KuCoin (`kucoin-api`), Gate.io (`gateio-api`), Coinbase (`coinbase-api`), Kraken (`@siebly/kraken-api`) and HTX (`@siebly/htx-api`).
- **Live RxJS `@Sse()` streaming**: `GET /v1/hyperliquid/stream/mids` bridges `@siebly/hyperliquid-api`'s `WebsocketClient` (`allMids`) into a NestJS `Observable<MessageEvent>` and tears down sockets cleanly on unsubscribe and `OnModuleDestroy`.
- **Pure analytics + REST endpoints (`v0.2.0`)**: `GET /v1/analytics/spread/:symbol`, `GET /v1/analytics/orderbook/:exchange/:symbol` and `GET /v1/analytics/hyperliquid/funding`, plus a tree-shakable `nestjs-crypto-exchange/analytics` subpath for order book imbalance, micro-price, cross-exchange spread dispersion and funding extremes.

All 13 unit tests run with zero network calls (`npm test`), and `npm run smoke` verifies 16 live mainnet checks across all 10 exchanges and SSE. If you extend the module with private trading endpoints, keep exchange API keys locked to a strict IP whitelist with minimum permissions only.

Feedback welcome, especially around NestJS v11 `forRootAsync` patterns or additional Swagger DTO decorators people would find useful.
