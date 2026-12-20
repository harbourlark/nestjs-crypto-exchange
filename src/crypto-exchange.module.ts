import { type DynamicModule, Module } from '@nestjs/common';
import { ExchangeRegistryService } from './exchange-registry.service.js';
import { HyperliquidService } from './hyperliquid.service.js';
import { MarketController } from './market.controller.js';
import { CRYPTO_EXCHANGE_OPTIONS, type CryptoExchangeModuleOptions } from './options.js';

export interface CryptoExchangeForRootOptions extends CryptoExchangeModuleOptions {
  /** Mount MarketController under /v1. Defaults to true. */
  controllers?: boolean;
}

@Module({})
export class CryptoExchangeModule {
  static forRoot(options: CryptoExchangeForRootOptions = {}): DynamicModule {
    return {
      module: CryptoExchangeModule,
      global: true,
      controllers: options.controllers === false ? [] : [MarketController],
      providers: [
        { provide: CRYPTO_EXCHANGE_OPTIONS, useValue: options },
        ExchangeRegistryService,
        HyperliquidService,
      ],
      exports: [ExchangeRegistryService, HyperliquidService],
    };
  }
}
