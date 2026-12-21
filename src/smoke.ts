import { execFileSync } from 'node:child_process';
import type { AddressInfo } from 'node:net';
import type { Server } from 'node:http';
import type {
  CrossExchangeSpreadSummary,
  FundingExtremesRanking,
  OrderBookImbalance,
} from './analytics.js';
import { createApp } from './app.js';
import { clearClientCache, publicClientCacheSize } from './clients.js';
import type {
  Candle,
  ComparePricesResult,
  ExchangeInfo,
  HyperliquidAccount,
  HyperliquidPerp,
  NormalizedOrderBook,
} from './types.js';

let passed = 0;
let failed = 0;

async function check(name: string, fn: () => Promise<string>): Promise<void> {
  try {
    const detail = await fn();
    passed += 1;
    console.log(`PASS ${name}: ${detail}`);
  } catch (err) {
    failed += 1;
    console.log(`FAIL ${name}: ${err instanceof Error ? err.message : String(err)}`);
  }
}

function assert(condition: unknown, message: string): asserts condition {
  if (!condition) throw new Error(message);
}

async function main(): Promise<void> {
  clearClientCache();
  assert(publicClientCacheSize() === 0, 'client cache should start empty');

  const app = await createApp({ logger: false, cors: true });
  await app.listen(0, '127.0.0.1');
  const server: Server = app.getHttpServer();
  const address: AddressInfo | string | null = server.address();
  assert(address && typeof address !== 'string', 'no port');
  const base = `http://127.0.0.1:${address.port}`;

  async function get<T>(path: string): Promise<T> {
    const res = await fetch(base + path);
    assert(res.ok, `${path} returned ${res.status}`);
    const body: T = await res.json();
    return body;
  }

  async function expectStatus(path: string, status: number): Promise<void> {
    const res = await fetch(base + path);
    assert(res.status === status, `${path} expected ${status}, got ${res.status}`);
  }

  await check('health (cold cache)', async () => {
    const h = await get<{ status: string; exchanges: number; cachedClients: number }>('/v1/health');
    assert(h.status === 'ok' && h.exchanges === 10 && h.cachedClients === 0, 'expected 10 exchanges, 0 cached');
    return `${h.status}, ${h.exchanges} exchanges, ${h.cachedClients} cached clients`;
  });

  await check('openapi', async () => {
    const spec = await get<{ openapi: string; info: { version: string }; paths: Record<string, unknown> }>('/docs-json');
    const v1 = Object.keys(spec.paths).filter((p) => p.startsWith('/v1/'));
    assert(spec.openapi.startsWith('3.') && spec.info.version === '0.2.0' && v1.length >= 11, 'spec check failed');
    return `OpenAPI ${spec.openapi} v${spec.info.version}, ${v1.length} v1 paths`;
  });

  await check('exchanges', async () => {
    const list = await get<ExchangeInfo[]>('/v1/exchanges');
    assert(list.length === 10, `got ${list.length}`);
    return `${list.length}/10: ${list.map((e) => e.id).join(', ')}`;
  });

  await check('prices BTC (10/10 exchanges)', async () => {
    const r = await get<ComparePricesResult>('/v1/prices/BTC');
    assert(r.tickers.length === 10 && r.errors.length === 0, `ok ${r.tickers.length}, errors ${JSON.stringify(r.errors)}`);
    const mids = r.tickers.map((t) => t.midPrice);
    const min = Math.min(...mids);
    const max = Math.max(...mids);
    return `${r.tickers.length}/10 ok, ${r.errors.length} errors, min ${min} max ${max} spread ${(((max - min) / min) * 10_000).toFixed(2)} bps`;
  });

  await check('prices ETH subset + deduplication', async () => {
    const r = await get<ComparePricesResult>('/v1/prices/ETH?exchanges=hyperliquid,binance,hyperliquid');
    assert(r.tickers.length === 2 && r.errors.length === 0, `expected 2 deduplicated tickers, got ${r.tickers.length}`);
    return `${r.tickers.map((t) => `${t.exchange}=${t.midPrice}`).join(', ')}`;
  });

  await check('warm client cache reuse', async () => {
    const h = await get<{ cachedClients: number }>('/v1/health');
    assert(h.cachedClients === 10 && publicClientCacheSize() === 10, `expected 10 cached clients, got ${h.cachedClients}`);
    return `${h.cachedClients}/10 Siebly SDK clients reused across requests`;
  });

  await check('orderbook hyperliquid ETH', async () => {
    const b = await get<NormalizedOrderBook>('/v1/orderbook/hyperliquid/ETH?depth=5');
    assert(b.bids.length === 5 && b.asks.length === 5, 'depth mismatch');
    return `bid ${b.bids[0]?.price} ask ${b.asks[0]?.price} spread ${b.spreadBps} bps, depth ${b.bids.length}/${b.asks.length}`;
  });

  await check('analytics spread BTC (10/10)', async () => {
    const s = await get<CrossExchangeSpreadSummary>('/v1/analytics/spread/BTC');
    assert(s.venueCount === 10 && s.errorCount === 0 && s.medianMidPrice !== null, 'spread summary failed');
    return `${s.venueCount}/10 venues, buy ${s.bestBuyExchange}@${s.bestBuyAsk}, sell ${s.bestSellExchange}@${s.bestSellBid}, dispersion ${s.midDispersionBps} bps`;
  });

  await check('analytics orderbook imbalance hyperliquid ETH', async () => {
    const ob = await get<OrderBookImbalance>('/v1/analytics/orderbook/hyperliquid/ETH?depth=10');
    assert(ob.levelsUsed === 10 && ob.totalDepthUsd > 0 && ob.imbalance >= -1 && ob.imbalance <= 1, 'imbalance failed');
    return `levels ${ob.levelsUsed}, bid $${Math.round(ob.bidDepthUsd)}, ask $${Math.round(ob.askDepthUsd)}, imbalance ${ob.imbalance}, micro ${ob.microPrice}`;
  });

  await check('analytics hyperliquid funding extremes', async () => {
    const f = await get<FundingExtremesRanking>('/v1/analytics/hyperliquid/funding?top=5');
    assert(f.totalMarkets > 50 && f.totalOpenInterestUsd > 0, `expected >50 markets, got ${f.totalMarkets}`);
    const topPos = f.topPositive[0];
    const topNeg = f.topNegative[0];
    return `${f.totalMarkets} markets, top+ ${topPos?.coin ?? 'none'}(${topPos?.fundingAprPercent ?? 0}%), top- ${topNeg?.coin ?? 'none'}(${topNeg?.fundingAprPercent ?? 0}%)`;
  });

  await check('hyperliquid perps', async () => {
    const rows = await get<HyperliquidPerp[]>('/v1/hyperliquid/perps?coins=BTC,ETH,SOL,HYPE,BTC');
    assert(rows.length === 4, `got ${rows.length}`);
    return rows
      .map((p) => `${p.coin} mark ${p.markPrice} fund1h ${p.fundingRateHourly} APR ${p.fundingAprPercent}% OI $${Math.round(p.openInterestUsd / 1e6)}M`)
      .join('; ');
  });

  await check('hyperliquid candles', async () => {
    const bars = await get<Candle[]>('/v1/hyperliquid/candles/BTC?interval=1h&limit=12');
    assert(bars.length === 12, `got ${bars.length}`);
    return `${bars.length} bars, last close ${bars[bars.length - 1]?.close}`;
  });

  await check('hyperliquid account (HLP)', async () => {
    const a = await get<HyperliquidAccount>('/v1/hyperliquid/account/0xdfc24b077bc1425ad1dea75bcb6f8158e10df303');
    assert(Number.isFinite(a.accountValue) && a.accountValue > 0, 'no account value');
    return `account value $${Math.round(a.accountValue).toLocaleString('en-GB')}, ${a.positions.length} positions`;
  });

  await check('HTTP 400 validation checks', async () => {
    const badPaths = [
      '/v1/prices/BTC$BAD',
      '/v1/prices/BTC?exchanges=unknownex',
      '/v1/orderbook/unknownex/BTC',
      '/v1/orderbook/hyperliquid/ETH?depth=0',
      '/v1/orderbook/hyperliquid/ETH?depth=999',
      '/v1/orderbook/hyperliquid/ETH?depth=abc',
      '/v1/analytics/spread/BTC?exchanges=badvenue',
      '/v1/analytics/orderbook/hyperliquid/ETH?depth=0',
      '/v1/analytics/hyperliquid/funding?top=999',
      '/v1/hyperliquid/perps?coins=BTC,BAD$COIN',
      '/v1/hyperliquid/candles/BTC?interval=99h',
      '/v1/hyperliquid/candles/BTC?limit=999',
      '/v1/hyperliquid/account/not-an-address',
    ];
    for (const p of badPaths) {
      await expectStatus(p, 400);
    }
    return `${badPaths.length}/${badPaths.length} rejected with HTTP 400`;
  });

  await check('CLI --help, --version and bad flag exit 2', async () => {
    const helpOut = execFileSync(process.execPath, ['dist/cli.js', '--help'], { encoding: 'utf8' });
    assert(helpOut.includes('Usage: nestjs-crypto-exchange'), 'missing usage text');
    const verOut = execFileSync(process.execPath, ['dist/cli.js', '--version'], { encoding: 'utf8' }).trim();
    assert(verOut === '0.2.0', `unexpected version ${verOut}`);
    let badExit = 0;
    try {
      execFileSync(process.execPath, ['dist/cli.js', '--not-a-flag'], { stdio: 'pipe' });
    } catch (err: unknown) {
      badExit = (err as { status?: number }).status ?? 0;
    }
    assert(badExit === 2, `expected exit 2, got ${badExit}`);
    return `help ok, version ${verOut}, unknown flag exit ${badExit}`;
  });

  await check('hyperliquid SSE mids', async () => {
    const controller = new AbortController();
    const res = await fetch(base + '/v1/hyperliquid/stream/mids?coins=BTC,ETH', { signal: controller.signal });
    assert(res.ok && res.body, 'no stream');
    const reader = res.body.getReader();
    const decoder = new TextDecoder();
    let buffer = '';
    let ticks = 0;
    const timer = setTimeout(() => controller.abort(), 45_000);
    try {
      while (ticks < 2) {
        const { value, done } = await reader.read();
        if (done) break;
        buffer += decoder.decode(value, { stream: true });
        ticks = (buffer.match(/event: mids/g) ?? []).length;
      }
    } catch {
      // Aborted by the timeout; ticks already counted are kept.
    } finally {
      clearTimeout(timer);
      controller.abort();
    }
    assert(ticks >= 1, `only ${ticks} ticks`);
    return `${ticks} live ticks, then disconnected`;
  });

  await app.close();
  console.log(`\n${passed}/${passed + failed} PASS`);
  process.exitCode = failed === 0 ? 0 : 1;
}

main().catch((err: unknown) => {
  console.error(err);
  process.exitCode = 1;
});
