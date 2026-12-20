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
import { ExchangeRegistryService } from './exchange-registry.service.js';
import { isCandleInterval, isExchangeId } from './exchanges.js';
import { HyperliquidService } from './hyperliquid.service.js';
import { ALL_EXCHANGES, VALID_CANDLE_INTERVALS } from './types.js';

function splitCoins(csv?: string): string[] | undefined {
  const list = csv?.split(',').map((c) => c.trim()).filter(Boolean);
  return list && list.length > 0 ? list : undefined;
}

function toInt(raw: string | undefined, fallback: number): number {
  const n = raw === undefined ? fallback : Number.parseInt(raw, 10);
  return Number.isFinite(n) ? n : fallback;
}

@Controller('v1')
export class MarketController {
  constructor(
    private readonly registry: ExchangeRegistryService,
    private readonly hyperliquid: HyperliquidService,
  ) {}

  @Get('health')
  @ApiTags('Meta')
  @ApiOperation({ summary: 'Service health and configured exchanges' })
  health() {
    const exchanges = this.registry.listExchanges().map((e) => e.id);
    return { status: 'ok', exchanges: exchanges.length, ids: exchanges, time: new Date().toISOString() };
  }

  @Get('exchanges')
  @ApiTags('Markets')
  @ApiOperation({ summary: 'List supported exchanges and the Siebly SDK behind each one' })
  exchanges() {
    return this.registry.listExchanges();
  }

  @Get('prices/:symbol')
  @ApiTags('Markets')
  @ApiOperation({ summary: 'Compare best bid and ask for a base asset across all exchanges' })
  @ApiParam({ name: 'symbol', example: 'BTC' })
  prices(@Param('symbol') symbol: string) {
    return this.registry.comparePrices(symbol);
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
    if (!isExchangeId(exchange)) throw new BadRequestException(`Unknown exchange: ${exchange}`);
    return this.registry.getOrderbook(exchange, symbol, toInt(depth, 5));
  }

  @Get('hyperliquid/perps')
  @ApiTags('Hyperliquid')
  @ApiOperation({ summary: 'Hyperliquid perps: mark price, hourly funding, APR and open interest' })
  @ApiQuery({ name: 'coins', required: false, example: 'BTC,ETH,SOL,HYPE' })
  perps(@Query('coins') coins?: string) {
    return this.hyperliquid.getPerps(splitCoins(coins));
  }

  @Get('hyperliquid/candles/:coin')
  @ApiTags('Hyperliquid')
  @ApiOperation({ summary: 'Hyperliquid OHLCV candles' })
  @ApiParam({ name: 'coin', example: 'BTC' })
  @ApiQuery({ name: 'interval', required: false, enum: VALID_CANDLE_INTERVALS })
  @ApiQuery({ name: 'limit', required: false, example: 24 })
  candles(
    @Param('coin') coin: string,
    @Query('interval') interval = '1h',
    @Query('limit') limit?: string,
  ) {
    if (!isCandleInterval(interval)) throw new BadRequestException(`Invalid interval: ${interval}`);
    return this.hyperliquid.getCandles(coin, interval, toInt(limit, 24));
  }

  @Get('hyperliquid/account/:wallet')
  @ApiTags('Hyperliquid')
  @ApiOperation({ summary: 'Public Hyperliquid perp account summary for any wallet or vault' })
  @ApiParam({ name: 'wallet', example: '0xdfc24b077bc1425ad1dea75bcb6f8158e10df303' })
  async account(@Param('wallet') wallet: string) {
    if (!/^0x[a-fA-F0-9]{40}$/.test(wallet)) throw new BadRequestException('Wallet must be a 0x EVM address');
    return this.hyperliquid.getAccount(wallet);
  }

  @Sse('hyperliquid/stream/mids')
  @ApiTags('Hyperliquid')
  @ApiOperation({ summary: 'Server-Sent Events stream of live Hyperliquid mid prices' })
  @ApiProduces('text/event-stream')
  @ApiQuery({ name: 'coins', required: false, example: 'BTC,ETH,SOL' })
  streamMids(@Query('coins') coins?: string): Observable<MessageEvent> {
    return this.hyperliquid.streamMids(splitCoins(coins));
  }
}
