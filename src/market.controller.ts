import {
  BadRequestException,
  Controller,
  Get,
  type MessageEvent,
  Param,
  Query,
  Sse,
} from '@nestjs/common';
import { ApiOperation, ApiParam, ApiProduces, ApiQuery, ApiTags } from '@nestjs/swagger';
import type { Observable } from 'rxjs';
import {
  computeOrderBookImbalance,
  rankHyperliquidFundingExtremes,
  summariseCrossExchangeSpread,
} from './analytics.js';
import { ExchangeRegistryService } from './exchange-registry.service.js';
import { HyperliquidService } from './hyperliquid.service.js';
import { ALL_EXCHANGES, VALID_CANDLE_INTERVALS } from './types.js';
import {
  ValidationError,
  parseStrictCoins,
  parseStrictExchanges,
  validateCandleInterval,
  validateEvmAddress,
  validateExchangeId,
  validateIntegerRange,
  validateSymbol,
} from './validation.js';

function runValidated<T>(fn: () => T): T {
  try {
    return fn();
  } catch (err) {
    if (err instanceof ValidationError) {
      throw new BadRequestException(err.message);
    }
    throw err;
  }
}

@Controller('v1')
export class MarketController {
  constructor(
    private readonly registry: ExchangeRegistryService,
    private readonly hyperliquid: HyperliquidService,
  ) {}

  @Get('health')
  @ApiTags('Meta')
  @ApiOperation({ summary: 'Service health, configured exchanges and cached Siebly SDK clients' })
  health() {
    const exchanges = this.registry.listExchanges().map((e) => e.id);
    return {
      status: 'ok',
      exchanges: exchanges.length,
      cachedClients: this.registry.cachedClientCount(),
      ids: exchanges,
      time: new Date().toISOString(),
    };
  }

  @Get('exchanges')
  @ApiTags('Markets')
  @ApiOperation({ summary: 'List supported exchanges and the Siebly SDK behind each one' })
  exchanges() {
    return this.registry.listExchanges();
  }

  @Get('prices/:symbol')
  @ApiTags('Markets')
  @ApiOperation({ summary: 'Compare best bid and ask for a base asset across configured or selected exchanges' })
  @ApiParam({ name: 'symbol', example: 'BTC' })
  @ApiQuery({ name: 'exchanges', required: false, example: 'hyperliquid,binance,bybit' })
  prices(@Param('symbol') symbol: string, @Query('exchanges') exchanges?: string) {
    const { cleanSymbol, selected } = runValidated(() => ({
      cleanSymbol: validateSymbol(symbol),
      selected: exchanges !== undefined
        ? parseStrictExchanges(exchanges, this.registry.listExchanges().map((e) => e.id))
        : undefined,
    }));
    return this.registry.comparePrices(cleanSymbol, selected);
  }

  @Get('orderbook/:exchange/:symbol')
  @ApiTags('Markets')
  @ApiOperation({ summary: 'Normalised order book for one exchange' })
  @ApiParam({ name: 'exchange', enum: ALL_EXCHANGES })
  @ApiParam({ name: 'symbol', example: 'ETH' })
  @ApiQuery({ name: 'depth', required: false, example: 5 })
  orderbook(
    @Param('exchange') exchange: string,
    @Param('symbol') symbol: string,
    @Query('depth') depth?: string,
  ) {
    const { cleanExchange, cleanSymbol, cleanDepth } = runValidated(() => ({
      cleanExchange: validateExchangeId(exchange),
      cleanSymbol: validateSymbol(symbol),
      cleanDepth: validateIntegerRange(depth, 5, 1, 50, 'depth'),
    }));
    return this.registry.getOrderbook(cleanExchange, cleanSymbol, cleanDepth);
  }

  @Get('analytics/spread/:symbol')
  @ApiTags('Analytics')
  @ApiOperation({ summary: 'Cross-exchange spread, dispersion and best buy/sell venue summary' })
  @ApiParam({ name: 'symbol', example: 'BTC' })
  @ApiQuery({ name: 'exchanges', required: false, example: 'hyperliquid,binance,bybit,okx' })
  async spreadAnalytics(@Param('symbol') symbol: string, @Query('exchanges') exchanges?: string) {
    const { cleanSymbol, selected } = runValidated(() => ({
      cleanSymbol: validateSymbol(symbol),
      selected: exchanges !== undefined
        ? parseStrictExchanges(exchanges, this.registry.listExchanges().map((e) => e.id))
        : undefined,
    }));
    const comparison = await this.registry.comparePrices(cleanSymbol, selected);
    return summariseCrossExchangeSpread(comparison);
  }

  @Get('analytics/orderbook/:exchange/:symbol')
  @ApiTags('Analytics')
  @ApiOperation({ summary: 'Order book depth imbalance, bid/ask ratio and micro-price for one exchange' })
  @ApiParam({ name: 'exchange', enum: ALL_EXCHANGES })
  @ApiParam({ name: 'symbol', example: 'ETH' })
  @ApiQuery({ name: 'depth', required: false, example: 10 })
  async orderbookAnalytics(
    @Param('exchange') exchange: string,
    @Param('symbol') symbol: string,
    @Query('depth') depth?: string,
  ) {
    const { cleanExchange, cleanSymbol, cleanDepth } = runValidated(() => ({
      cleanExchange: validateExchangeId(exchange),
      cleanSymbol: validateSymbol(symbol),
      cleanDepth: validateIntegerRange(depth, 10, 1, 50, 'depth'),
    }));
    const book = await this.registry.getOrderbook(cleanExchange, cleanSymbol, cleanDepth);
    return computeOrderBookImbalance(book, cleanDepth);
  }

  @Get('analytics/hyperliquid/funding')
  @ApiTags('Analytics')
  @ApiOperation({ summary: 'Rank Hyperliquid perpetuals by highest positive and most negative funding rates' })
  @ApiQuery({ name: 'coins', required: false, example: 'BTC,ETH,SOL,HYPE' })
  @ApiQuery({ name: 'top', required: false, example: 5 })
  async hyperliquidFundingAnalytics(
    @Query('coins') coins?: string,
    @Query('top') top?: string,
  ) {
    const { cleanCoins, cleanTop } = runValidated(() => ({
      cleanCoins: parseStrictCoins(coins),
      cleanTop: validateIntegerRange(top, 5, 1, 50, 'top'),
    }));
    const perps = await this.hyperliquid.getPerps(cleanCoins ?? []);
    return rankHyperliquidFundingExtremes(perps, cleanTop);
  }

  @Get('hyperliquid/perps')
  @ApiTags('Hyperliquid')
  @ApiOperation({ summary: 'Hyperliquid perps: mark price, hourly funding, APR and open interest' })
  @ApiQuery({ name: 'coins', required: false, example: 'BTC,ETH,SOL,HYPE' })
  perps(@Query('coins') coins?: string) {
    const cleanCoins = runValidated(() => parseStrictCoins(coins));
    return this.hyperliquid.getPerps(cleanCoins);
  }

  @Get('hyperliquid/candles/:coin')
  @ApiTags('Hyperliquid')
  @ApiOperation({ summary: 'Hyperliquid OHLCV candles' })
  @ApiParam({ name: 'coin', example: 'BTC' })
  @ApiQuery({ name: 'interval', required: false, enum: VALID_CANDLE_INTERVALS })
  @ApiQuery({ name: 'limit', required: false, example: 24 })
  candles(
    @Param('coin') coin: string,
    @Query('interval') interval?: string,
    @Query('limit') limit?: string,
  ) {
    const { cleanCoin, cleanInterval, cleanLimit } = runValidated(() => ({
      cleanCoin: validateSymbol(coin, 'coin'),
      cleanInterval: validateCandleInterval(interval, '1h'),
      cleanLimit: validateIntegerRange(limit, 24, 1, 500, 'limit'),
    }));
    return this.hyperliquid.getCandles(cleanCoin, cleanInterval, cleanLimit);
  }

  @Get('hyperliquid/account/:wallet')
  @ApiTags('Hyperliquid')
  @ApiOperation({ summary: 'Public Hyperliquid perp account summary for any wallet or vault' })
  @ApiParam({ name: 'wallet', example: '0xdfc24b077bc1425ad1dea75bcb6f8158e10df303' })
  async account(@Param('wallet') wallet: string) {
    const cleanWallet = runValidated(() => validateEvmAddress(wallet));
    return this.hyperliquid.getAccount(cleanWallet);
  }

  @Sse('hyperliquid/stream/mids')
  @ApiTags('Hyperliquid')
  @ApiOperation({ summary: 'Server-Sent Events stream of live Hyperliquid mid prices' })
  @ApiProduces('text/event-stream')
  @ApiQuery({ name: 'coins', required: false, example: 'BTC,ETH,SOL' })
  streamMids(@Query('coins') coins?: string): Observable<MessageEvent> {
    const cleanCoins = runValidated(() => parseStrictCoins(coins));
    return this.hyperliquid.streamMids(cleanCoins);
  }
}
