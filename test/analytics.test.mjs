import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import {
  computeOrderBookImbalance,
  rankHyperliquidFundingExtremes,
  summariseCandles,
  summariseCrossExchangeSpread,
} from '../dist/analytics.js';

describe('computeOrderBookImbalance', () => {
  it('computes depth, signed imbalance, ratio and micro-price', () => {
    const book = {
      exchange: 'hyperliquid',
      market: 'ETH-PERP',
      symbol: 'ETH',
      bids: [
        { price: 2000, size: 3 },
        { price: 1999, size: 2 },
      ],
      asks: [
        { price: 2002, size: 1 },
        { price: 2003, size: 1 },
      ],
      spreadBps: 10,
      topBidDepthUsd: 9998,
      topAskDepthUsd: 4005,
      latencyMs: 42,
      timestampMs: 1700000000000,
    };

    const res = computeOrderBookImbalance(book);
    assert.equal(res.levelsUsed, 2);
    assert.equal(res.bidDepthUsd, 9998);
    assert.equal(res.askDepthUsd, 4005);
    assert.equal(res.totalDepthUsd, 14003);
    assert.ok(res.imbalance > 0.42 && res.imbalance < 0.43);
    assert.ok(res.bidAskRatio > 2.49 && res.bidAskRatio < 2.5);
    assert.equal(res.midPrice, 2001);
    assert.equal(res.microPrice, 2001.5);
    assert.equal(res.spreadBps, 10);
  });

  it('respects explicit level truncation and handles empty books', () => {
    const empty = {
      exchange: 'binance',
      market: 'BTCUSDT',
      symbol: 'BTC',
      bids: [],
      asks: [],
      spreadBps: null,
      topBidDepthUsd: 0,
      topAskDepthUsd: 0,
      latencyMs: 10,
      timestampMs: 1700000000000,
    };
    const res = computeOrderBookImbalance(empty, 5);
    assert.equal(res.levelsUsed, 0);
    assert.equal(res.imbalance, 0);
    assert.equal(res.bidAskRatio, null);
    assert.equal(res.microPrice, null);
    assert.equal(res.midPrice, null);
  });
});

describe('summariseCrossExchangeSpread', () => {
  it('identifies best buy/sell venues, gross arb bps, median and dispersion', () => {
    const summary = summariseCrossExchangeSpread({
      symbol: 'BTC',
      tickers: [
        { exchange: 'hyperliquid', market: 'BTC-PERP', symbol: 'BTC', bestBid: 99990, bestAsk: 100000, midPrice: 99995, spreadBps: 1, latencyMs: 30 },
        { exchange: 'binance', market: 'BTCUSDT', symbol: 'BTC', bestBid: 100020, bestAsk: 100030, midPrice: 100025, spreadBps: 1, latencyMs: 25 },
        { exchange: 'bybit', market: 'BTCUSDT', symbol: 'BTC', bestBid: 100005, bestAsk: 100015, midPrice: 100010, spreadBps: 1, latencyMs: 35 },
      ],
      errors: [{ exchange: 'htx', message: 'timeout' }],
      bestBidExchange: 'binance',
      bestBidPrice: 100020,
      bestAskExchange: 'hyperliquid',
      bestAskPrice: 100000,
      crossExchangeSpreadBps: 2,
      fetchedAt: '2026-12-21T22:00:00.000Z',
    });

    assert.equal(summary.venueCount, 3);
    assert.equal(summary.errorCount, 1);
    assert.equal(summary.bestBuyExchange, 'hyperliquid');
    assert.equal(summary.bestBuyAsk, 100000);
    assert.equal(summary.bestSellExchange, 'binance');
    assert.equal(summary.bestSellBid, 100020);
    assert.equal(summary.grossArbBps, 2);
    assert.equal(summary.medianMidPrice, 100010);
    assert.equal(summary.lowestMidExchange, 'hyperliquid');
    assert.equal(summary.highestMidExchange, 'binance');
    assert.equal(summary.averageVenueSpreadBps, 1);
  });

  it('handles empty ticker lists safely', () => {
    const summary = summariseCrossExchangeSpread({
      symbol: 'BTC',
      tickers: [],
      errors: [],
      bestBidExchange: null,
      bestBidPrice: null,
      bestAskExchange: null,
      bestAskPrice: null,
      crossExchangeSpreadBps: null,
      fetchedAt: '2026-12-21T22:00:00.000Z',
    });
    assert.equal(summary.venueCount, 0);
    assert.equal(summary.grossArbBps, null);
    assert.equal(summary.medianMidPrice, null);
  });
});

describe('rankHyperliquidFundingExtremes', () => {
  it('ranks positive and negative funding extremes and aggregates totals', () => {
    const perps = [
      { coin: 'BTC', markPrice: 100000, oraclePrice: 100000, fundingRateHourly: 0.0001, fundingAprPercent: 87.6, openInterestUsd: 500_000_000, dayVolumeUsd: 1_000_000_000 },
      { coin: 'SOL', markPrice: 200, oraclePrice: 200, fundingRateHourly: 0.0003, fundingAprPercent: 262.8, openInterestUsd: 100_000_000, dayVolumeUsd: 300_000_000 },
      { coin: 'DOGE', markPrice: 0.3, oraclePrice: 0.3, fundingRateHourly: -0.0002, fundingAprPercent: -175.2, openInterestUsd: 50_000_000, dayVolumeUsd: 120_000_000 },
      { coin: 'HYPE', markPrice: 25, oraclePrice: 25, fundingRateHourly: -0.00005, fundingAprPercent: -43.8, openInterestUsd: 80_000_000, dayVolumeUsd: 200_000_000 },
    ];
    const ranked = rankHyperliquidFundingExtremes(perps, 2);
    assert.equal(ranked.totalMarkets, 4);
    assert.deepEqual(ranked.topPositive.map((p) => p.coin), ['SOL', 'BTC']);
    assert.deepEqual(ranked.topNegative.map((p) => p.coin), ['DOGE', 'HYPE']);
    assert.equal(ranked.totalOpenInterestUsd, 730_000_000);
    assert.equal(ranked.totalDayVolumeUsd, 1_620_000_000);
    assert.equal(ranked.averageFundingAprPercent, 32.85);
  });

  it('handles empty market list', () => {
    const ranked = rankHyperliquidFundingExtremes([], 5);
    assert.equal(ranked.totalMarkets, 0);
    assert.equal(ranked.averageFundingAprPercent, null);
    assert.deepEqual(ranked.topPositive, []);
    assert.deepEqual(ranked.topNegative, []);
  });
});

describe('summariseCandles', () => {
  it('computes return, VWAP, high/low and average range bps', () => {
    const candles = [
      { openTime: 1000, closeTime: 2000, open: 100, high: 110, low: 95, close: 105, volume: 10, trades: 50 },
      { openTime: 2000, closeTime: 3000, open: 105, high: 120, low: 100, close: 115, volume: 20, trades: 80 },
    ];
    const res = summariseCandles(candles);
    assert.equal(res.count, 2);
    assert.equal(res.open, 100);
    assert.equal(res.high, 120);
    assert.equal(res.low, 95);
    assert.equal(res.close, 115);
    assert.equal(res.returnPercent, 15);
    assert.equal(res.totalVolume, 30);
    assert.equal(res.totalTrades, 130);
    assert.ok(res.vwap !== null && res.vwap > 108 && res.vwap < 110);
    assert.ok(res.averageRangeBps !== null && res.averageRangeBps > 1700);
  });

  it('handles empty candle array', () => {
    const res = summariseCandles([]);
    assert.equal(res.count, 0);
    assert.equal(res.vwap, null);
    assert.equal(res.returnPercent, null);
  });
});
