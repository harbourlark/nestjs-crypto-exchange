import type { ExchangeId } from './types.js';

export interface CryptoExchangeModuleOptions {
  /** Exchanges used by comparePrices. Defaults to all 10. */
  exchanges?: readonly ExchangeId[];
  /** Per exchange timeout in milliseconds. Defaults to 10000. */
  timeoutMs?: number;
}

export const CRYPTO_EXCHANGE_OPTIONS = Symbol('CRYPTO_EXCHANGE_OPTIONS');
