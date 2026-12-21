import { Inject, Injectable } from '@nestjs/common';
import { publicClientCacheSize } from './clients.js';
import { EXCHANGE_INFOS, comparePrices, fetchOrderBook } from './exchanges.js';
import { CRYPTO_EXCHANGE_OPTIONS, type CryptoExchangeModuleOptions } from './options.js';
import {
  ALL_EXCHANGES,
  type ComparePricesResult,
  type ExchangeId,
  type ExchangeInfo,
  type NormalizedOrderBook,
} from './types.js';
import { dedupeExchanges } from './validation.js';

@Injectable()
export class ExchangeRegistryService {
  private readonly defaultExchanges: readonly ExchangeId[];

  constructor(
    @Inject(CRYPTO_EXCHANGE_OPTIONS) private readonly options: CryptoExchangeModuleOptions,
  ) {
    this.defaultExchanges = options.exchanges?.length
      ? dedupeExchanges(options.exchanges)
      : ALL_EXCHANGES;
  }

  listExchanges(): readonly ExchangeInfo[] {
    const enabled = new Set<ExchangeId>(this.defaultExchanges);
    return EXCHANGE_INFOS.filter((info) => enabled.has(info.id));
  }

  cachedClientCount(): number {
    return publicClientCacheSize();
  }

  comparePrices(
    symbol: string,
    exchanges?: readonly ExchangeId[],
  ): Promise<ComparePricesResult> {
    const targets = exchanges && exchanges.length > 0 ? exchanges : this.defaultExchanges;
    return comparePrices(symbol, targets, this.options.timeoutMs ?? 10_000);
  }

  getOrderbook(exchange: ExchangeId, symbol: string, depth = 10): Promise<NormalizedOrderBook> {
    return fetchOrderBook(exchange, symbol, depth);
  }
}
