import { Injectable, type MessageEvent, type OnModuleDestroy } from '@nestjs/common';
import {
  WebsocketClient,
  type CandleInterval,
  type DefaultLogger,
  type WebsocketMessageEvent,
} from '@siebly/hyperliquid-api';
import { Observable } from 'rxjs';
import {
  fetchHyperliquidAccount,
  fetchHyperliquidCandles,
  fetchHyperliquidPerps,
} from './exchanges.js';
import type { Candle, HyperliquidAccount, HyperliquidPerp, MidPriceUpdate } from './types.js';
import { validateSymbol } from './validation.js';

const quietLogger: DefaultLogger = {
  trace: () => undefined,
  info: () => undefined,
  error: () => undefined,
};

@Injectable()
export class HyperliquidService implements OnModuleDestroy {
  private readonly clients = new Set<WebsocketClient>();

  getPerps(coins?: readonly string[]): Promise<HyperliquidPerp[]> {
    return fetchHyperliquidPerps(coins);
  }

  getCandles(coin: string, interval: CandleInterval = '1h', limit = 24): Promise<Candle[]> {
    return fetchHyperliquidCandles(coin, interval, limit);
  }

  getAccount(wallet: string): Promise<HyperliquidAccount> {
    return fetchHyperliquidAccount(wallet);
  }

  /** Live mid prices from the Hyperliquid allMids channel. Unsubscribing closes the socket. */
  streamMids(coins: readonly string[] = ['BTC', 'ETH', 'SOL', 'HYPE']): Observable<MessageEvent> {
    const seen = new Set<string>();
    const wanted: string[] = [];
    for (const raw of coins) {
      const coin = validateSymbol(raw, 'coin');
      if (!seen.has(coin)) {
        seen.add(coin);
        wanted.push(coin);
      }
    }
    return new Observable<MessageEvent>((subscriber) => {
      const client = new WebsocketClient({ connectionTimeout: 10_000 }, quietLogger);
      this.clients.add(client);

      client.on('message', (event: WebsocketMessageEvent) => {
        if (event.channel !== 'allMids') return;
        const updatedAt = new Date().toISOString();
        const updates: MidPriceUpdate[] = [];
        for (const coin of wanted) {
          const mid = Number(event.data.mids[coin]);
          if (Number.isFinite(mid) && mid > 0) updates.push({ coin, mid, updatedAt });
        }
        if (updates.length > 0) subscriber.next({ type: 'mids', data: { updates } });
      });
      client.on('exception', (err: unknown) => {
        subscriber.next({
          type: 'error',
          data: { message: err instanceof Error ? err.message : String(err) },
        });
      });
      client.subscribe({ type: 'allMids' }).catch((err: unknown) => subscriber.error(err));

      return () => {
        client.removeAllListeners();
        client.closeAll();
        this.clients.delete(client);
      };
    });
  }

  onModuleDestroy(): void {
    for (const client of this.clients) {
      client.removeAllListeners();
      client.closeAll();
    }
    this.clients.clear();
  }
}
