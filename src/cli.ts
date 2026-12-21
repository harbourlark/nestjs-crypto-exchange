#!/usr/bin/env node
import { realpathSync } from 'node:fs';
import { createRequire } from 'node:module';
import { pathToFileURL } from 'node:url';
import { createApp } from './app.js';

const require = createRequire(import.meta.url);
const pkg = require('../package.json') as { version: string };

export interface CliConfig {
  host: string;
  port: number;
  cors: boolean;
  help: boolean;
  version: boolean;
}

export function printHelp(): string {
  return [
    'Usage: nestjs-crypto-exchange [options]',
    '',
    'Options:',
    '  -p, --port <number>  Port to listen on (default: PORT env or 3000)',
    '  -H, --host <addr>    Host interface to bind (default: HOST env or 0.0.0.0)',
    '  --cors               Enable CORS headers',
    '  -v, --version        Print package version and exit',
    '  -h, --help           Show this help message and exit',
  ].join('\n');
}

export function parseCliArgs(
  argv: readonly string[],
  env: NodeJS.ProcessEnv = process.env,
): CliConfig {
  let host = env.HOST ?? '0.0.0.0';
  let port = env.PORT ? Number.parseInt(env.PORT, 10) : 3000;
  let cors = false;
  let help = false;
  let version = false;

  for (let i = 0; i < argv.length; i += 1) {
    const arg = argv[i];
    if (arg === '-h' || arg === '--help') {
      help = true;
    } else if (arg === '-v' || arg === '--version') {
      version = true;
    } else if (arg === '--cors') {
      cors = true;
    } else if (arg === '-p' || arg === '--port') {
      const next = argv[++i];
      if (!next || !/^\d+$/.test(next)) {
        throw new Error(`Invalid --port value: "${next ?? ''}". Expected an integer 0 to 65535.`);
      }
      port = Number.parseInt(next, 10);
    } else if (arg === '-H' || arg === '--host') {
      const next = argv[++i];
      if (!next) {
        throw new Error('Missing value for --host.');
      }
      host = next;
    } else {
      throw new Error(`Unknown option: ${arg}`);
    }
  }

  if (!Number.isSafeInteger(port) || port < 0 || port > 65535) {
    throw new Error(`Invalid port: ${port}. Expected an integer between 0 and 65535.`);
  }

  return { host, port, cors, help, version };
}

async function main(): Promise<void> {
  let config: CliConfig;
  try {
    config = parseCliArgs(process.argv.slice(2));
  } catch (err) {
    console.error(err instanceof Error ? err.message : String(err));
    console.error('Run with --help for usage.');
    process.exit(2);
  }

  if (config.help) {
    console.log(printHelp());
    return;
  }
  if (config.version) {
    console.log(pkg.version);
    return;
  }

  const app = await createApp({ cors: config.cors });
  await app.listen(config.port, config.host);
  console.log(`nestjs-crypto-exchange listening on http://${config.host}:${config.port} (docs at /docs)`);
}

function isDirectEntry(): boolean {
  const entry = process.argv[1];
  if (!entry) return false;
  try {
    return pathToFileURL(realpathSync(entry)).href === import.meta.url;
  } catch {
    return false;
  }
}

if (isDirectEntry()) {
  main().catch((err: unknown) => {
    console.error(err);
    process.exit(1);
  });
}
