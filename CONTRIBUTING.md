# Contributing

Contributions that keep the NestJS module clean, strictly typed and idiomatic are welcome.

## Development

```bash
npm install
npm run typecheck
npm run build
npm run smoke
```

## Guidelines

- Keep all exchange REST and WebSocket traffic inside the Siebly TypeScript SDKs (`@siebly/hyperliquid-api`, `binance`, `bybit-api`, `okx-api`, `bitget-api`, `kucoin-api`, `gateio-api`, `coinbase-api`, `@siebly/kraken-api`, `@siebly/htx-api`). Never hardcode exchange URLs or raw `fetch` calls.
- Reuse exported SDK types rather than adding `as unknown as` casts.
- Run `npm run typecheck`, `npm run build` and `npm run smoke` before opening a pull request.
