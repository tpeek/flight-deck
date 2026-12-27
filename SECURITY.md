# Security

[Report a vulnerability privately](https://github.com/tpeek/flight-deck/security/advisories/new). Include steps to reproduce with fictional data. Omit private chats, credentials and personal files.

## Local use

Flight Deck binds to loopback and sends prompts to local Ollama. History is unencrypted browser storage. Avoid shared profiles. Exported files are plain text.

## Mac preview

The native client only contacts Ollama on the IPv4 loopback address, with proxies and redirects disabled. Use a trusted Ollama installation. The SQLite file and JSON transfers contain private material in plain text. Keep them outside the repository. The development disk image has an ad hoc signature and has not been notarized by Apple.
