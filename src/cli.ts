#!/usr/bin/env node
import { createApp } from './app.js';

async function main(): Promise<void> {
  const app = await createApp();
  const port = Number(process.env.PORT ?? 3000);
  await app.listen(port, process.env.HOST ?? '0.0.0.0');
  console.log(`nestjs-crypto-exchange listening on http://localhost:${port} (docs at /docs)`);
}

main().catch((err: unknown) => {
  console.error(err);
  process.exit(1);
});
