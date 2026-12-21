# Changelog

## 0.1.1 - 2026-12-21

- Added lazy per-exchange public Siebly REST client caching (`src/clients.ts`: `getPublicClient`, `getHyperliquidClient`, `publicClientCacheSize`, `clearClientCache`) and exposed `cachedClients` on `GET /v1/health`.
- Added strict input validation and exchange/coin deduplication (`src/validation.ts`) with automatic HTTP 400 `BadRequestException` mapping across all `/v1/*` endpoints.
- Added optional `?exchanges=` filtering on `GET /v1/prices/:symbol` and `cors` option on `createApp`.
- Hardened `src/cli.ts` with `--port`, `--host`, `--cors`, `--help`, `--version`, exit code 2 on invalid flags and `realpathSync` entrypoint guard.
- Expanded `npm run smoke` to verify cold/warm client caching, deduplication, HTTP 400 validation, CLI flags, all 10 live exchanges and Hyperliquid SSE.
- Expanded documentation (`README.md`, `SECURITY.md`, `CONTRIBUTING.md`, `CHANGELOG.md`).

## 0.1.0 - 2026-12-20

- Initial NestJS v11 module covering all 10 active Siebly SDKs, Hyperliquid perpetuals/candles/accounts/SSE and Swagger UI.
