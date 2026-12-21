import 'reflect-metadata';
import { type INestApplication, Module } from '@nestjs/common';
import { NestFactory } from '@nestjs/core';
import { DocumentBuilder, SwaggerModule } from '@nestjs/swagger';
import { CryptoExchangeModule } from './crypto-exchange.module.js';

@Module({ imports: [CryptoExchangeModule.forRoot()] })
export class AppModule {}

export interface CreateAppOptions {
  logger?: boolean;
  cors?: boolean;
}

export async function createApp(options: CreateAppOptions = {}): Promise<INestApplication> {
  const app = await NestFactory.create(AppModule, {
    logger: options.logger === false ? false : undefined,
  });
  if (options.cors) {
    app.enableCors();
  }
  app.enableShutdownHooks();
  const config = new DocumentBuilder()
    .setTitle('nestjs-crypto-exchange')
    .setDescription(
      'Live market data and analytics for 10 crypto exchanges and Hyperliquid perpetuals, built on the Siebly TypeScript SDKs.',
    )
    .setVersion('0.2.0')
    .build();
  const document = SwaggerModule.createDocument(app, config);
  SwaggerModule.setup('docs', app, document, { jsonDocumentUrl: 'docs-json' });
  return app;
}
