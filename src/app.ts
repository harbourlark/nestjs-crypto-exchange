import 'reflect-metadata';
import { type INestApplication, Module } from '@nestjs/common';
import { NestFactory } from '@nestjs/core';
import { DocumentBuilder, SwaggerModule } from '@nestjs/swagger';
import { CryptoExchangeModule } from './crypto-exchange.module.js';

@Module({ imports: [CryptoExchangeModule.forRoot()] })
export class AppModule {}

export interface CreateAppOptions {
  logger?: boolean;
}

export async function createApp(options: CreateAppOptions = {}): Promise<INestApplication> {
  const app = await NestFactory.create(AppModule, { logger: options.logger === false ? false : undefined });
  app.enableShutdownHooks();
  const config = new DocumentBuilder()
    .setTitle('nestjs-crypto-exchange')
    .setDescription('Live market data for 10 crypto exchanges and Hyperliquid perps, built on the Siebly TypeScript SDKs.')
    .setVersion('0.1.0')
    .build();
  const document = SwaggerModule.createDocument(app, config);
  SwaggerModule.setup('docs', app, document, { jsonDocumentUrl: 'docs-json' });
  return app;
}
