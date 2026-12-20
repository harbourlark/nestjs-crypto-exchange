# nestjs-crypto-exchange

A NestJS v11 module for live crypto market data across 10 exchanges, plus Hyperliquid perpetuals, candles, accounts and Server-Sent Events streams. Swagger UI and OpenAPI come built in, and every public endpoint works with zero API keys.

Every exchange call goes through the open-source [Siebly](https://siebly.io) TypeScript SDKs, so there are no hand-written REST clients, no hardcoded URLs and no request signing to maintain. Full SDK guides live at [docs.siebly.com](https://docs.siebly.com/), with a dedicated [Hyperliquid guide](https://docs.siebly.com/hyperliquid/).

## Exchanges and SDKs

| Exchange | npm package | Source |
| --- | --- | --- |
| Hyperliquid | `@siebly/hyperliquid-api` | [github.com/sieblyio/hyperliquid-api](https://github.com/sieblyio/hyperliquid-api) |
| Binance | `binance` | [github.com/sieblyio/binance](https://github.com/sieblyio/binance) |
| Bybit | `bybit-api` | [github.com/sieblyio/bybit-api](https://github.com/sieblyio/bybit-api) |
| OKX | `okx-api` | [github.com/sieblyio/okx-api](https://github.com/sieblyio/okx-api) |
| Bitget | `bitget-api` | [github.com/sieblyio/bitget-api](https://github.com/sieblyio/bitget-api) |
| KuCoin | `kucoin-api` | [github.com/sieblyio/kucoin-api](https://github.com/sieblyio/kucoin-api) |
| Gate | `gateio-api` | [github.com/sieblyio/gateio-api](https://github.com/sieblyio/gateio-api) |
| Coinbase | `coinbase-api` | [github.com/sieblyio/coinbase-api](https://github.com/sieblyio/coinbase-api) |
| Kraken | `@siebly/kraken-api` | [github.com/sieblyio/kraken-api](https://github.com/sieblyio/kraken-api) |
| HTX | `@siebly/htx-api` | [github.com/sieblyio/htx-api](https://github.com/sieblyio/htx-api) |

## Quick start

```bash
git clone https://github.com/harbourlark/nestjs-crypto-exchange.git
cd nestjs-crypto-exchange
npm install
npm run build
npm start
# open http://localhost:3000/docs
```

## Use it in your own NestJS app

```ts
import { Injectable, Module } from '@nestjs/common';
import {
  CryptoExchangeModule,
  ExchangeRegistryService,
  HyperliquidService,
} from 'nestjs-crypto-exchange';

@Module({
  imports: [
    CryptoExchangeModule.forRoot({
      exchanges: ['hyperliquid', 'binance', 'bybit', 'okx', 'coinbase', 'kraken'],
      timeoutMs: 8_000,
    }),
  ],
  providers: [PriceReporter],
})
export class AppModule {}

@Injectable()
export class PriceReporter {
  constructor(
    private readonly registry: ExchangeRegistryService,
    private readonly hyperliquid: HyperliquidService,
  ) {}

  async snapshot() {
    const btc = await this.registry.comparePrices('BTC');
    const perps = await this.hyperliquid.getPerps(['BTC', 'ETH']);
    return { btc, perps };
  }
}
```

Pass `controllers: false` to `forRoot()` if you only want the injectable services without the `/v1` routes.

## Endpoints

| Method | Path | Description |
| --- | --- | --- |
| GET | `/v1/health` | Health and configured exchanges |
| GET | `/v1/exchanges` | Supported exchanges and their SDKs |
| GET | `/v1/prices/:symbol` | Best bid, ask and mid across all exchanges |
| GET | `/v1/orderbook/:exchange/:symbol?depth=5` | Normalised order book |
| GET | `/v1/hyperliquid/perps?coins=BTC,ETH,SOL,HYPE` | Mark price, hourly funding, annualised rate, open interest |
| GET | `/v1/hyperliquid/candles/:coin?interval=1h&limit=24` | OHLCV candles |
| GET | `/v1/hyperliquid/account/:wallet` | Public account summary for a wallet or vault |
| GET (SSE) | `/v1/hyperliquid/stream/mids?coins=BTC,ETH,SOL` | Live mid prices over Server-Sent Events |

Swagger UI is served at `/docs` and the OpenAPI JSON at `/docs-json`.

```bash
curl http://localhost:3000/v1/prices/BTC
curl -N "http://localhost:3000/v1/hyperliquid/stream/mids?coins=BTC,ETH"
```

## Live smoke test

`npm run smoke` boots the app on an ephemeral port and checks all nine routes against mainnet, with no API keys. It requires every one of the 10 exchanges to answer, then closes the SSE stream and the app cleanly.

## Adding authenticated endpoints

Every Siebly SDK also supports private endpoints such as balances and order placement. If you extend this module with them:

- Lock each API key to a strict IP whitelist of your servers.
- Grant only the minimum permissions the feature needs (read only for dashboards, no withdrawal rights unless genuinely required).
- Load keys from environment variables or a secrets manager, never from source control.

## Learn more

- Siebly SDKs: [siebly.io](https://siebly.io) and [siebly.com](https://siebly.com)
- Documentation: [docs.siebly.com](https://docs.siebly.com/)
- Hyperliquid TypeScript guide: [docs.siebly.com/hyperliquid](https://docs.siebly.com/hyperliquid/)

## Licence

MIT
