import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { BadRequestException } from '@nestjs/common';
import { MarketController } from '../dist/market.controller.js';

function createStubController() {
  const registry = {
    listExchanges: () => [
      { id: 'hyperliquid', name: 'Hyperliquid', sdk: '@siebly/hyperliquid-api', marketFormat: 'BTC-PERP' },
      { id: 'binance', name: 'Binance', sdk: 'binance', marketFormat: 'BTCUSDT' },
    ],
    cachedClientCount: () => 2,
    comparePrices: async (symbol, selected) => ({
      symbol,
      tickers: (selected ?? ['hyperliquid', 'binance']).map((exchange, idx) => ({
        exchange,
        market: exchange === 'hyperliquid' ? `${symbol}-PERP` : `${symbol}USDT`,
        symbol,
        bestBid: 100000 + idx * 10,
        bestAsk: 100005 + idx * 10,
        midPrice: 100002.5 + idx * 10,
        spreadBps: 0.5,
        latencyMs: 20,
      })),
      errors: [],
      bestBidExchange: 'binance',
      bestBidPrice: 100010,
      bestAskExchange: 'hyperliquid',
      bestAskPrice: 100005,
      crossExchangeSpreadBps: 0.5,
      fetchedAt: '2026-12-21T22:00:00.000Z',
    }),
    getOrderbook: async (exchange, symbol, depth) => ({
      exchange,
      market: `${symbol}-PERP`,
      symbol,
      bids: Array.from({ length: depth }, (_, i) => ({ price: 2000 - i, size: 2 })),
      asks: Array.from({ length: depth }, (_, i) => ({ price: 2001 + i, size: 1 })),
      spreadBps: 5,
      topBidDepthUsd: depth * 4000,
      topAskDepthUsd: depth * 2001,
      latencyMs: 15,
      timestampMs: 1700000000000,
    }),
  };

  const hyperliquid = {
    getPerps: async () => [
      { coin: 'SOL', markPrice: 200, oraclePrice: 200, fundingRateHourly: 0.0002, fundingAprPercent: 175.2, openInterestUsd: 100_000_000, dayVolumeUsd: 250_000_000 },
      { coin: 'DOGE', markPrice: 0.3, oraclePrice: 0.3, fundingRateHourly: -0.0001, fundingAprPercent: -87.6, openInterestUsd: 50_000_000, dayVolumeUsd: 120_000_000 },
    ],
    getCandles: async () => [],
    getAccount: async (address) => ({ address, accountValue: 1000, totalNotional: 0, withdrawable: 1000, positions: [] }),
    streamMids: () => {
      throw new Error('not used in unit test');
    },
  };

  return new MarketController(registry, hyperliquid);
}

describe('MarketController analytics and validation', () => {
  it('delegates spread, orderbook and funding analytics endpoints cleanly', async () => {
    const ctrl = createStubController();

    const spread = await ctrl.spreadAnalytics('btc', 'hyperliquid,binance');
    assert.equal(spread.symbol, 'BTC');
    assert.equal(spread.venueCount, 2);
    assert.equal(spread.bestBuyExchange, 'hyperliquid');
    assert.equal(spread.bestSellExchange, 'binance');

    const ob = await ctrl.orderbookAnalytics('hyperliquid', 'eth', '4');
    assert.equal(ob.levelsUsed, 4);
    assert.ok(ob.imbalance > 0);

    const funding = await ctrl.hyperliquidFundingAnalytics(undefined, '3');
    assert.equal(funding.totalMarkets, 2);
    assert.equal(funding.topPositive[0].coin, 'SOL');
    assert.equal(funding.topNegative[0].coin, 'DOGE');
  });

  it('maps ValidationError to NestJS BadRequestException on analytics routes', async () => {
    const ctrl = createStubController();
    await assert.rejects(() => ctrl.spreadAnalytics('BTC$BAD'), BadRequestException);
    await assert.rejects(() => ctrl.orderbookAnalytics('badvenue', 'ETH', '5'), BadRequestException);
    await assert.rejects(() => ctrl.hyperliquidFundingAnalytics(undefined, '999'), BadRequestException);
  });
});
