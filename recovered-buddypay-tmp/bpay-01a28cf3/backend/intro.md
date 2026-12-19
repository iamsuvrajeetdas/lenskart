# B Pay backend • run the payment and shopping tests

Node 22.22 or later. From this folder run the following.

~~~sh
npm ci
npm test
npm run bench
node agent.mjs
~~~

The last command uses a synthetic cable image, category matching by fixture fingerprint and a fresh ₹500 in-memory wallet. Enter 100 for the budget and PAY for the ₹99 test order. The CLI never spends real money. For unattended tests only, run `node agent.mjs --approved-fixture-test` to exercise that known fixture. No automatic approval is available in live image mode.

Run `npm start` for the original connected wallet plus backend endpoints. The shopping flow runs through the CLI and JSON API. There is no shopping screen. Read ENGINEERING.md for the routing decisions, memory model and limits. The simulator stores local SQLite records. Keep it bound to loopback. No production user authentication, trusted device attestation or live payment integration is included.

## Optional live discovery

Only if you have a compatible Gemini key in the environment, run `node agent.mjs --send-product-to-gemini /path/to/product.jpg` and explicitly confirm the upload. The default model is gemini-3.6-flash, configurable with GEMINI_MODEL. Do not commit credentials. Google may bill vision and search. The live adapter has only been tested with simulated transport. The CLI invokes the same dispatcher in process. HTTP additionally requires BPAY_SEARCH_SECRET in the server environment and the matching x-search-secret header for Gemini requests. Keep these secrets out of the client application. Never transmit actual personal data in this prototype.

## API contract

POST JSON under /api/. All commands require a wallet UUID. Prices and budgets are integer paise. Only the mock merchant can fulfil a test order.

| Command | Additional inputs | Result |
|---|---|---|
| search | mode fixture or gemini, data as base64, budget, consent true for Gemini | ref, offers, trace, category, usage, sources |
| recall | ref, budget | Filtered mock offers without another model call |
| checkout | ref, sku, budget | Short-lived review containing price, fees, id and token |
| confirm | review fields plus approved true for shop, phone true if above the glasses cap | Debits a test wallet only after rechecking policy |
| status | original id | Retrieve the same transaction after lost responses |
| ask | text using fictional inputs only | Structured local context and wallet answer |
| forget | none | Clear assistant memory and remembered product references |
| state, prepare, fund | existing wallet protocol | QR proposal and simulated funding |

Run bench only with fictional inputs. It launches isolated local child servers, uses new temporary databases and writes results.json. The standalone stress.mjs expects a test wallet endpoint via URL. Model and web costs are unknown. The benchmark never sends external requests.
