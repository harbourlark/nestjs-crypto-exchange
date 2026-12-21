# Security Policy

## Scope

`nestjs-crypto-exchange` uses public, read-only exchange endpoints by default and does not require API keys or wallet private keys.

If you extend this project with authenticated endpoints:

- Always configure strict IP whitelists on every exchange API key.
- Grant only the minimum API key permissions needed and never enable withdrawal permissions.
- On Hyperliquid, use a scoped API wallet rather than your main wallet private key.
- Never commit credentials, `.env` files or private keys to version control.

## Reporting a Vulnerability

Please report security issues privately through GitHub Security Advisories on this repository rather than opening a public issue. Include reproduction steps and affected versions so the issue can be investigated and patched promptly.
