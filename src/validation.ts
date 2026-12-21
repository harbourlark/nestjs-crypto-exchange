import type { CandleInterval } from '@siebly/hyperliquid-api';
import { ALL_EXCHANGES, VALID_CANDLE_INTERVALS, type ExchangeId } from './types.js';

const EXCHANGE_SET = new Set<string>(ALL_EXCHANGES);
const INTERVAL_SET = new Set<string>(VALID_CANDLE_INTERVALS);
const SYMBOL_RE = /^[A-Z0-9]{1,20}$/;
const EVM_ADDRESS_RE = /^0x[a-fA-F0-9]{40}$/;

export class ValidationError extends Error {
  constructor(message: string) {
    super(message);
    this.name = 'ValidationError';
  }
}

export function normalizeBase(symbol: string): string {
  return symbol
    .trim()
    .toUpperCase()
    .replace(/[-/_]?(USDT|USDC|USD|PERP)$/, '');
}

export function isExchangeId(value: string): value is ExchangeId {
  return EXCHANGE_SET.has(value);
}

export function isCandleInterval(value: string): value is CandleInterval {
  return INTERVAL_SET.has(value);
}

export function validateSymbol(raw: string, fieldName = 'symbol'): string {
  const base = normalizeBase(raw);
  if (!SYMBOL_RE.test(base)) {
    throw new ValidationError(
      `Invalid ${fieldName}: "${raw}". Expected 1 to 20 alphanumeric characters (for example BTC, ETH or SOL).`,
    );
  }
  return base;
}

export function validateExchangeId(raw: string): ExchangeId {
  const id = raw.trim().toLowerCase();
  if (!isExchangeId(id)) {
    throw new ValidationError(
      `Unknown exchange: "${raw}". Supported exchanges: ${ALL_EXCHANGES.join(', ')}.`,
    );
  }
  return id;
}

export function dedupeExchanges(exchanges: readonly ExchangeId[]): ExchangeId[] {
  const seen = new Set<ExchangeId>();
  const out: ExchangeId[] = [];
  for (const raw of exchanges) {
    const id = validateExchangeId(raw);
    if (!seen.has(id)) {
      seen.add(id);
      out.push(id);
    }
  }
  return out;
}

export function parseStrictExchanges(
  csv: string | undefined,
  fallback: readonly ExchangeId[] = ALL_EXCHANGES,
): ExchangeId[] {
  if (csv === undefined || csv.trim() === '') {
    return dedupeExchanges(fallback);
  }
  const parts = csv.split(',').map((p) => p.trim()).filter((p) => p.length > 0);
  if (parts.length === 0) {
    throw new ValidationError('Query parameter "exchanges" must contain at least one exchange id.');
  }
  const seen = new Set<ExchangeId>();
  const out: ExchangeId[] = [];
  for (const part of parts) {
    const id = validateExchangeId(part);
    if (!seen.has(id)) {
      seen.add(id);
      out.push(id);
    }
  }
  return out;
}

export function parseStrictCoins(
  csv: string | undefined,
  fallback?: readonly string[],
): string[] | undefined {
  if (csv === undefined || csv.trim() === '') {
    return fallback ? [...fallback] : undefined;
  }
  const parts = csv.split(',').map((p) => p.trim()).filter((p) => p.length > 0);
  if (parts.length === 0) {
    throw new ValidationError('Query parameter "coins" must contain at least one coin symbol.');
  }
  const seen = new Set<string>();
  const out: string[] = [];
  for (const part of parts) {
    const coin = validateSymbol(part, 'coin');
    if (!seen.has(coin)) {
      seen.add(coin);
      out.push(coin);
    }
  }
  return out;
}

export function validateIntegerRange(
  raw: string | undefined,
  fallback: number,
  min: number,
  max: number,
  fieldName: string,
): number {
  if (raw === undefined || raw.trim() === '') return fallback;
  const cleaned = raw.trim();
  if (!/^\d+$/.test(cleaned)) {
    throw new ValidationError(
      `Invalid ${fieldName}: "${raw}". Expected an integer between ${min} and ${max}.`,
    );
  }
  const n = Number.parseInt(cleaned, 10);
  if (!Number.isSafeInteger(n) || n < min || n > max) {
    throw new ValidationError(
      `Invalid ${fieldName}: ${n}. Expected an integer between ${min} and ${max}.`,
    );
  }
  return n;
}

export function validateCandleInterval(
  raw: string | undefined,
  fallback: CandleInterval = '1h',
): CandleInterval {
  if (raw === undefined || raw.trim() === '') return fallback;
  const cleaned = raw.trim();
  if (!isCandleInterval(cleaned)) {
    throw new ValidationError(
      `Invalid interval: "${raw}". Supported intervals: ${VALID_CANDLE_INTERVALS.join(', ')}.`,
    );
  }
  return cleaned;
}

export function validateEvmAddress(raw: string): string {
  const cleaned = raw.trim();
  if (!EVM_ADDRESS_RE.test(cleaned)) {
    throw new ValidationError('Wallet must be a 42-character 0x EVM address.');
  }
  return cleaned;
}
