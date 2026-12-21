import type {
  Candle,
  ComparePricesResult,
  ExchangeId,
  HyperliquidPerp,
  NormalizedOrderBook,
} from './types.js';

export interface OrderBookImbalance {
  exchange: ExchangeId;
  market: string;
  symbol: string;
  levelsUsed: number;
  bestBid: number | null;
  bestAsk: number | null;
  midPrice: number | null;
  spreadBps: number | null;
  bidDepthUsd: number;
  askDepthUsd: number;
  totalDepthUsd: number;
  /** Signed book imbalance in [-1, 1]: (bidDepthUsd - askDepthUsd) / totalDepthUsd. */
  imbalance: number;
  /** Ratio of bid depth to ask depth, or null when ask depth is zero. */
  bidAskRatio: number | null;
  /** Size-weighted top-of-book micro-price, or null when either side is missing. */
  microPrice: number | null;
}

export interface CrossExchangeSpreadSummary {
  symbol: string;
  venueCount: number;
  errorCount: number;
  bestBuyExchange: ExchangeId | null;
  bestBuyAsk: number | null;
  bestSellExchange: ExchangeId | null;
  bestSellBid: number | null;
  /** Gross cross-venue edge in bps: ((bestSellBid - bestBuyAsk) / bestBuyAsk) * 10000. */
  grossArbBps: number | null;
  lowestMidExchange: ExchangeId | null;
  lowestMidPrice: number | null;
  highestMidExchange: ExchangeId | null;
  highestMidPrice: number | null;
  medianMidPrice: number | null;
  midDispersionBps: number | null;
  averageVenueSpreadBps: number | null;
  fetchedAt: string;
}

export interface FundingExtremesRanking {
  totalMarkets: number;
  topPositive: HyperliquidPerp[];
  topNegative: HyperliquidPerp[];
  averageFundingAprPercent: number | null;
  totalOpenInterestUsd: number;
  totalDayVolumeUsd: number;
}

export interface CandleSummary {
  count: number;
  firstOpenTime: number | null;
  lastCloseTime: number | null;
  open: number | null;
  high: number | null;
  low: number | null;
  close: number | null;
  returnPercent: number | null;
  totalVolume: number;
  totalTrades: number;
  vwap: number | null;
  averageRangeBps: number | null;
}

function round(value: number, decimals = 4): number {
  const factor = 10 ** decimals;
  return Math.round(value * factor) / factor;
}

export function computeOrderBookImbalance(
  book: NormalizedOrderBook,
  levels?: number,
): OrderBookImbalance {
  const maxLevels =
    levels !== undefined && Number.isInteger(levels) && levels > 0
      ? levels
      : Math.max(book.bids.length, book.asks.length);
  const bids = book.bids.slice(0, maxLevels);
  const asks = book.asks.slice(0, maxLevels);

  const bidDepthUsd = bids.reduce((acc, lvl) => acc + lvl.price * lvl.size, 0);
  const askDepthUsd = asks.reduce((acc, lvl) => acc + lvl.price * lvl.size, 0);
  const totalDepthUsd = bidDepthUsd + askDepthUsd;

  const topBid = bids[0];
  const topAsk = asks[0];
  const bestBid = topBid ? topBid.price : null;
  const bestAsk = topAsk ? topAsk.price : null;
  const midPrice = bestBid !== null && bestAsk !== null ? (bestBid + bestAsk) / 2 : null;
  const spreadBps =
    bestBid !== null && bestAsk !== null && bestBid > 0
      ? round(((bestAsk - bestBid) / bestBid) * 10_000, 2)
      : book.spreadBps;

  const imbalance = totalDepthUsd > 0 ? round((bidDepthUsd - askDepthUsd) / totalDepthUsd, 4) : 0;
  const bidAskRatio = askDepthUsd > 0 ? round(bidDepthUsd / askDepthUsd, 4) : null;

  let microPrice: number | null = null;
  if (topBid && topAsk && topBid.size + topAsk.size > 0) {
    microPrice = round(
      (topBid.price * topAsk.size + topAsk.price * topBid.size) / (topBid.size + topAsk.size),
      6,
    );
  }

  return {
    exchange: book.exchange,
    market: book.market,
    symbol: book.symbol,
    levelsUsed: Math.max(bids.length, asks.length),
    bestBid,
    bestAsk,
    midPrice,
    spreadBps,
    bidDepthUsd: round(bidDepthUsd, 2),
    askDepthUsd: round(askDepthUsd, 2),
    totalDepthUsd: round(totalDepthUsd, 2),
    imbalance,
    bidAskRatio,
    microPrice,
  };
}

export function summariseCrossExchangeSpread(
  comparison: ComparePricesResult,
): CrossExchangeSpreadSummary {
  const { tickers, errors } = comparison;
  if (tickers.length === 0) {
    return {
      symbol: comparison.symbol,
      venueCount: 0,
      errorCount: errors.length,
      bestBuyExchange: null,
      bestBuyAsk: null,
      bestSellExchange: null,
      bestSellBid: null,
      grossArbBps: null,
      lowestMidExchange: null,
      lowestMidPrice: null,
      highestMidExchange: null,
      highestMidPrice: null,
      medianMidPrice: null,
      midDispersionBps: null,
      averageVenueSpreadBps: null,
      fetchedAt: comparison.fetchedAt,
    };
  }

  let bestBuy = tickers[0];
  let bestSell = tickers[0];
  let lowestMid = tickers[0];
  let highestMid = tickers[0];

  for (const t of tickers) {
    if (t.bestAsk < bestBuy.bestAsk) bestBuy = t;
    if (t.bestBid > bestSell.bestBid) bestSell = t;
    if (t.midPrice < lowestMid.midPrice) lowestMid = t;
    if (t.midPrice > highestMid.midPrice) highestMid = t;
  }

  const sortedMids = [...tickers].map((t) => t.midPrice).sort((a, b) => a - b);
  const midIdx = Math.floor(sortedMids.length / 2);
  const medianMidPrice =
    sortedMids.length % 2 === 1
      ? sortedMids[midIdx]
      : round((sortedMids[midIdx - 1] + sortedMids[midIdx]) / 2, 6);

  const grossArbBps =
    bestBuy.bestAsk > 0
      ? round(((bestSell.bestBid - bestBuy.bestAsk) / bestBuy.bestAsk) * 10_000, 2)
      : null;

  const midDispersionBps =
    lowestMid.midPrice > 0
      ? round(((highestMid.midPrice - lowestMid.midPrice) / lowestMid.midPrice) * 10_000, 2)
      : null;

  const averageVenueSpreadBps = round(
    tickers.reduce((acc, t) => acc + t.spreadBps, 0) / tickers.length,
    2,
  );

  return {
    symbol: comparison.symbol,
    venueCount: tickers.length,
    errorCount: errors.length,
    bestBuyExchange: bestBuy.exchange,
    bestBuyAsk: bestBuy.bestAsk,
    bestSellExchange: bestSell.exchange,
    bestSellBid: bestSell.bestBid,
    grossArbBps,
    lowestMidExchange: lowestMid.exchange,
    lowestMidPrice: lowestMid.midPrice,
    highestMidExchange: highestMid.exchange,
    highestMidPrice: highestMid.midPrice,
    medianMidPrice,
    midDispersionBps,
    averageVenueSpreadBps,
    fetchedAt: comparison.fetchedAt,
  };
}

export function rankHyperliquidFundingExtremes(
  perps: readonly HyperliquidPerp[],
  topN = 5,
): FundingExtremesRanking {
  const limit = Math.max(1, Math.floor(topN));
  if (perps.length === 0) {
    return {
      totalMarkets: 0,
      topPositive: [],
      topNegative: [],
      averageFundingAprPercent: null,
      totalOpenInterestUsd: 0,
      totalDayVolumeUsd: 0,
    };
  }

  const positive = perps
    .filter((p) => p.fundingRateHourly > 0)
    .sort((a, b) => b.fundingRateHourly - a.fundingRateHourly)
    .slice(0, limit);

  const negative = perps
    .filter((p) => p.fundingRateHourly < 0)
    .sort((a, b) => a.fundingRateHourly - b.fundingRateHourly)
    .slice(0, limit);

  const averageFundingAprPercent = round(
    perps.reduce((acc, p) => acc + p.fundingAprPercent, 0) / perps.length,
    2,
  );
  const totalOpenInterestUsd = round(
    perps.reduce((acc, p) => acc + p.openInterestUsd, 0),
    2,
  );
  const totalDayVolumeUsd = round(
    perps.reduce((acc, p) => acc + p.dayVolumeUsd, 0),
    2,
  );

  return {
    totalMarkets: perps.length,
    topPositive: positive,
    topNegative: negative,
    averageFundingAprPercent,
    totalOpenInterestUsd,
    totalDayVolumeUsd,
  };
}

export function summariseCandles(candles: readonly Candle[]): CandleSummary {
  if (candles.length === 0) {
    return {
      count: 0,
      firstOpenTime: null,
      lastCloseTime: null,
      open: null,
      high: null,
      low: null,
      close: null,
      returnPercent: null,
      totalVolume: 0,
      totalTrades: 0,
      vwap: null,
      averageRangeBps: null,
    };
  }

  const first = candles[0];
  const last = candles[candles.length - 1];
  let high = first.high;
  let low = first.low;
  let totalVolume = 0;
  let totalTrades = 0;
  let typicalPriceVolume = 0;
  let rangeBpsSum = 0;
  let validRangeCount = 0;

  for (const c of candles) {
    if (c.high > high) high = c.high;
    if (c.low < low) low = c.low;
    totalVolume += c.volume;
    totalTrades += c.trades;
    const typical = (c.high + c.low + c.close) / 3;
    typicalPriceVolume += typical * c.volume;
    if (c.low > 0) {
      rangeBpsSum += ((c.high - c.low) / c.low) * 10_000;
      validRangeCount += 1;
    }
  }

  const returnPercent =
    first.open > 0 ? round(((last.close - first.open) / first.open) * 100, 4) : null;
  const vwap = totalVolume > 0 ? round(typicalPriceVolume / totalVolume, 6) : null;
  const averageRangeBps =
    validRangeCount > 0 ? round(rangeBpsSum / validRangeCount, 2) : null;

  return {
    count: candles.length,
    firstOpenTime: first.openTime,
    lastCloseTime: last.closeTime,
    open: first.open,
    high,
    low,
    close: last.close,
    returnPercent,
    totalVolume: round(totalVolume, 6),
    totalTrades,
    vwap,
    averageRangeBps,
  };
}
