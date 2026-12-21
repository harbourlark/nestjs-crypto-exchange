# Changelog

## 0.2.0 - 2026-12-21

- Added pure zero-network market analytics module (`src/analytics.ts`, subpath export `nestjs-crypto-exchange/analytics`): `computeOrderBookImbalance`, `summariseCrossExchangeSpread`, `rankHyperliquidFundingExtremes` and `summariseCandles`.
- Added 3 Swagger-documented NestJS analytics endpoints under `/v1/analytics/*`: `GET /v1/analytics/spread/:symbol`, `GET /v1/analytics/orderbook/:exchange/:symbol` and `GET /v1/analytics/hyperliquid/funding`.
- Added a 13-test zero-network `node:test` suite (`test/analytics.test.mjs`, `test/validation.test.mjs`, `test/controller.test.mjs`) wired into `npm test`, `prepublishOnly` and GitHub Actions CI (Node 20 and 22).
- Expanded `npm run smoke` to 16 live mainnet checks covering the new analytics routes and HTTP 400 validation, and updated OpenAPI spec version to `0.2.0`.
- Added per-exchange `https://docs.siebly.com/<exchange>/` documentation links across all 10 active Siebly SDKs in `README.md`.

## 0.1.1 - 2026-12-21

- Added lazy per-exchange public Siebly REST client caching (`src/clients.ts`: `getPublicClient`, `getHyperliquidClient`, `publicClientCacheSize`, `clearClientCache`) and exposed `cachedClients` on `GET /v1/health`.
- Added strict input validation and exchange/coin deduplication (`src/validation.ts`) with automatic HTTP 400 `BadRequestException` mapping across all `/v1/*` endpoints.
- Added optional `?exchanges=` filtering on `GET /v1/prices/:symbol` and `cors` option on `createApp`.
- Hardened `src/cli.ts` with `--port`, `--host`, `--cors`, `--help`, `--version`, exit code 2 on invalid flags and `realpathSync` entrypoint guard.
- Expanded `npm run smoke` to verify cold/warm client caching, deduplication, HTTP 400 validation, CLI flags, all 10 live exchanges and Hyperliquid SSE.
- Expanded documentation (`README.md`, `SECURITY.md`, `CONTRIBUTING.md`, `CHANGELOG.md`).

## 0.1.0 - 2026-12-20

- Initial NestJS v11 module covering all 10 active Siebly SDKs, Hyperliquid perpetuals/candles/accounts/SSE and Swagger UI.
