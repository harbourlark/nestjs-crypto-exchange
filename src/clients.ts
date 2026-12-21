import { RestClient as HyperliquidClient } from '@siebly/hyperliquid-api';
import { MainClient as BinanceClient } from 'binance';
import { RestClientV5 as BybitClient } from 'bybit-api';
import { RestClient as OkxClient } from 'okx-api';
import { RestClientV2 as BitgetClient } from 'bitget-api';
import { SpotClient as KucoinSpotClient } from 'kucoin-api';
import { RestClient as GateClient } from 'gateio-api';
import { CBAdvancedTradeClient } from 'coinbase-api';
import { SpotClient as KrakenSpotClient } from '@siebly/kraken-api';
import { SpotClient as HtxSpotClient } from '@siebly/htx-api';
import type { ExchangeId } from './types.js';

export interface PublicClientMap {
  hyperliquid: HyperliquidClient;
  binance: BinanceClient;
  bybit: BybitClient;
  okx: OkxClient;
  bitget: BitgetClient;
  kucoin: KucoinSpotClient;
  gateio: GateClient;
  coinbase: CBAdvancedTradeClient;
  kraken: KrakenSpotClient;
  htx: HtxSpotClient;
}

const clientCache = new Map<ExchangeId, PublicClientMap[ExchangeId]>();

function createPublicClient<K extends ExchangeId>(exchange: K): PublicClientMap[K] {
  switch (exchange) {
    case 'hyperliquid':
      return new HyperliquidClient() as PublicClientMap[K];
    case 'binance':
      return new BinanceClient() as PublicClientMap[K];
    case 'bybit':
      return new BybitClient() as PublicClientMap[K];
    case 'okx':
      return new OkxClient() as PublicClientMap[K];
    case 'bitget':
      return new BitgetClient() as PublicClientMap[K];
    case 'kucoin':
      return new KucoinSpotClient() as PublicClientMap[K];
    case 'gateio':
      return new GateClient() as PublicClientMap[K];
    case 'coinbase':
      return new CBAdvancedTradeClient() as PublicClientMap[K];
    case 'kraken':
      return new KrakenSpotClient() as PublicClientMap[K];
    case 'htx':
      return new HtxSpotClient() as PublicClientMap[K];
  }
}

/** Returns a cached public Siebly SDK REST client for the requested exchange. */
export function getPublicClient<K extends ExchangeId>(exchange: K): PublicClientMap[K] {
  const existing = clientCache.get(exchange);
  if (existing) {
    return existing as PublicClientMap[K];
  }
  const created = createPublicClient(exchange);
  clientCache.set(exchange, created);
  return created;
}

/** Returns the cached public Hyperliquid REST client. */
export function getHyperliquidClient(): HyperliquidClient {
  return getPublicClient('hyperliquid');
}

/** Returns the number of currently cached public Siebly SDK REST clients. */
export function publicClientCacheSize(): number {
  return clientCache.size;
}

/** Clears the cached public Siebly SDK REST clients. */
export function clearClientCache(): void {
  clientCache.clear();
}
