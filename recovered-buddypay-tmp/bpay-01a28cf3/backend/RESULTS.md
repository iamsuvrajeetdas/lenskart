# B Pay • Backend test record

Local Node 22.22, SQLite, one host. All payments used fictional credits. Test transport returned synthetic Gemini responses. No real product photos or payment details were sent externally.

| Check | Result |
|---|---|
| Node tests | 30 passed, 0 failed |
| Browser flow | 7 scenarios passed using generated camera frames and simulated speech |
| Wallet load | 1,640 HTTP requests, 88 wallets, peak 48 concurrent requests, 1,624 ledger snapshots checked, 0 invariant violations |
| Wallet latency | p50 2.38 ms, p95 5.97 ms, p99 10.55 ms |
| Conversation | 1,024 concurrent lookups in batches of 64. All 64 distinct budgets verified after process restart. |
| Product discovery | 40 synthetic images, 40 cheaper-item recalls, mocked Gemini with injected delays. No live latency measurement. |
| Checkout | 320 approval requests across 40 orders produced 40 debits, each verified after restart. |
| Long history | 250 one-paise payments, 100 returned in the recent window, ₹2.50 total confirmed across all 250. |
| Memory | Server started near 86.4 MiB RSS, highest sampled RSS 139.8 MiB. This includes SQLite, native image processing and the JS runtime. No conclusion on leaks or phone battery. |

Network drop simulation discarded an approved response and looked up its original ID. Failures checked include wrong SKU, price change, stock exhaustion, duplicate confirmation, expiry, cross-wallet reference, denied image consent, QR submitted to shopping, and provider failure. See results.json for latency distributions and memory snapshots. Tests are distinct from the manual PRD scorecard.

## Reproduce

Run npm ci, npm test, npm run bench and node agent.mjs. The last command uses a synthetic product image and asks for a budget and confirmation. For the phone controls run npm start. For the optional browser tests use python3 smoke.py with Python Playwright and Chromium available.
