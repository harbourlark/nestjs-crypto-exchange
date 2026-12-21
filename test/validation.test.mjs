import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { parseCliArgs, printHelp } from '../dist/cli.js';
import {
  ValidationError,
  parseStrictCoins,
  parseStrictExchanges,
  validateCandleInterval,
  validateEvmAddress,
  validateExchangeId,
  validateIntegerRange,
  validateSymbol,
} from '../dist/validation.js';

describe('validation helpers', () => {
  it('validates symbols, exchanges, intervals, ranges and EVM addresses', () => {
    assert.equal(validateSymbol('btc'), 'BTC');
    assert.equal(validateExchangeId('HYPERLIQUID'), 'hyperliquid');
    assert.deepEqual(parseStrictExchanges('hyperliquid,binance,hyperliquid'), ['hyperliquid', 'binance']);
    assert.deepEqual(parseStrictCoins('btc,eth,BTC'), ['BTC', 'ETH']);
    assert.equal(validateIntegerRange('12', 5, 1, 50, 'depth'), 12);
    assert.equal(validateCandleInterval('4h'), '4h');
    assert.equal(
      validateEvmAddress('0xdfc24b077bc1425ad1dea75bcb6f8158e10df303'),
      '0xdfc24b077bc1425ad1dea75bcb6f8158e10df303',
    );
  });

  it('rejects malformed parameters with ValidationError', () => {
    assert.throws(() => validateSymbol('BTC$BAD'), ValidationError);
    assert.throws(() => validateExchangeId('unknown'), ValidationError);
    assert.throws(() => parseStrictExchanges('binance,unknown'), ValidationError);
    assert.throws(() => validateIntegerRange('0', 5, 1, 50, 'depth'), ValidationError);
    assert.throws(() => validateIntegerRange('51', 5, 1, 50, 'depth'), ValidationError);
    assert.throws(() => validateCandleInterval('99h'), ValidationError);
    assert.throws(() => validateEvmAddress('0x1234'), ValidationError);
  });
});

describe('CLI arg parser', () => {
  it('parses flags and rejects invalid options', () => {
    const cfg = parseCliArgs(['--port', '4100', '--host', '127.0.0.1', '--cors'], {});
    assert.equal(cfg.port, 4100);
    assert.equal(cfg.host, '127.0.0.1');
    assert.equal(cfg.cors, true);
    assert.ok(printHelp().includes('nestjs-crypto-exchange'));
    assert.throws(() => parseCliArgs(['--unknown'], {}), /Unknown option/);
    assert.throws(() => parseCliArgs(['--port', '70000'], {}), /Invalid port/);
  });
});
