import { Inject, Injectable } from '@nestjs/common';
import { EXCHANGE_INFOS, comparePrices, fetchOrderBook } from './exchanges.js';
import { CRYPTO_EXCHANGE_OPTIONS, type CryptoExchangeModuleOptions } from './options.js';
import {
  ALL_EXCHANGES,
  type ComparePricesResult,
  type ExchangeId,
  type ExchangeInfo,
  type NormalizedOrderBook,
} from './types.js';

@Injectable()
export class ExchangeRegistryService {
  constructor(
    @Inject(CRYPTO_EXCHANGE_OPTIONS) private readonly options: CryptoExchangeModuleOptions,
  ) {}

  listExchanges(): readonly ExchangeInfo[] {
    const enabled = new Set<ExchangeId>(this.options.exchanges ?? ALL_EXCHANGES);
    return EXCHANGE_INFOS.filter((info) => enabled.has(info.id));
  }

  comparePrices(symbol: string): Promise<ComparePricesResult> {
    return comparePrices(symbol, this.options.exchanges ?? ALL_EXCHANGES, this.options.timeoutMs ?? 10_000);
  }

  getOrderbook(exchange: ExchangeId, symbol: string, depth = 10): Promise<NormalizedOrderBook> {
    return fetchOrderBook(exchange, symbol, depth);
  }
}
