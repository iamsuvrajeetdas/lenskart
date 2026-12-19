# B Pay backend • run the payment and shopping tests

Node 22.22 or later. From this folder run the following.

~~~sh
npm ci
npm test
npm run bench
node agent.mjs
~~~

The last command uses a synthetic cable image, category matching by fixture fingerprint and a fresh ₹500 in-memory wallet. Enter day for delivery, then 100 for the budget and PAY for the ₹99 test order. The CLI never spends real money. For unattended tests only, run `node agent.mjs --approved-fixture-test` to exercise that known fixture. No automatic approval is available in live image mode.

Run `npm start` for the original connected wallet plus backend endpoints. Select **Find a product & compare prices** for the phone companion. Read PHONE.md for the exact and similar search demo, optional Gemini configuration and verification. The CLI and JSON API also support shopping. Read ENGINEERING.md for the routing decisions, memory model and limits. The simulator stores local SQLite records. Keep it bound to loopback. No production user authentication, trusted device attestation or live payment integration is included.

## Optional live discovery

Only if you have a compatible Gemini key in the environment, run `node agent.mjs --send-product-to-gemini /path/to/product.jpg` and explicitly confirm the upload. The default model is gemini-3.6-flash, configurable with GEMINI_MODEL. Do not commit credentials. Google may bill vision and search. The live adapter has only been tested with simulated transport. The CLI invokes the same dispatcher in process. HTTP additionally requires BPAY_SEARCH_SECRET in the server environment and the matching x-search-secret header for Gemini requests. Keep these secrets out of the client application. Never transmit actual personal data in this prototype.

## API contract

POST JSON under /api/. All commands require a wallet UUID. Prices and budgets are integer paise. Only the mock merchant can fulfil a test order.

| Command | Additional inputs | Result |
|---|---|---|
| search | mode fixture or gemini, data as base64, budget, consent true for Gemini | ref, offers, trace, category, usage, sources |
| recall | ref, budget | Filtered mock offers without another model call |
| checkout | ref, sku, budget, window (asap or day) | Short-lived review containing price, fees, id and token |
| confirm | review fields including the bound quote plus approved true for shop, phone true if above the glasses cap | Debits a test wallet only after rechecking policy |
| status | original id | Retrieve the same transaction after lost responses |
| ask | text using fictional inputs only | Structured local context and wallet answer |
| forget | none | Clear assistant memory and remembered product references |
| state, prepare, fund | existing wallet protocol | QR proposal and simulated funding |

The phone proposes an order with product, plan, sku and window. The server selects from test identities only. See BUILD-MAP.md for current results and REFRAMED-PROMPT.md for the next sprint.

Run bench only with fictional inputs. It launches isolated local child servers, uses new temporary databases and writes results.json. The standalone stress.mjs expects a test wallet endpoint via URL. Model and web costs are unknown. The benchmark never sends external requests.
# B Pay | Vision Hack payment prototype

Use **Node 22.22 or newer**. From this directory run `node server.mjs`. Open http://127.0.0.1:4173 in a browser. After npm ci, no cloud account is needed for test mode. Use `PORT=4174 node server.mjs` if 4173 is occupied. Keep the same browser and origin to retain wallet history. Use a fresh private window for a new test wallet. The browser stores a random wallet identifier and a non-exportable encryption key. Clearing site data loses local access to that wallet.

## Demonstration

1. The simulated funding account starts with ₹1,000 equivalent. ₹500 is preloaded to save setup time. Use **Add credits** for a manual transfer from the remaining demo bank balance.
2. Pick **Ramesh Auto**. Type 180, review, change the fare to 160 and approve. Check both sides of the demo receipt and the ₹340 remaining. Use “एक सौ साठ” or “one sixty” for speech or typed input.
3. Go to **Demo lab** and enable **Lose next payment reply**. Select **Station Café**, approve ₹85 and reload. The server has committed once. The phone still shows ₹340 last confirmed, ₹85 pending and ₹255 estimated. Select **Reconnect** to retrieve the original receipt. No payment is replayed.
4. **Simulate offline** allows drafts, balance queries and history. Try **Ask Buddy** and “Aaj auto par kitna kharch hua?” Switch back online and review any draft from scratch. No payment is issued offline.
5. Test a ₹250 phone review on a fresh wallet. The ₹200 glasses limit escalates to a simulated phone approval. The ₹300 daily cap is mandatory across both flows. There is no automatic funding.
6. Open **Demo lab** on another screen and enlarge either QR, or open /auto.svg or /coffee.svg. Point the camera at it, or upload a PNG screenshot. The only supported identifiers are buddy-demo://merchant/auto-01 and buddy-demo://merchant/cafe with an optional positive integer ?paise= amount. Never use live bank codes.

## Phone and privacy

Use a secure browser origin. A phone's localhost refers to the phone itself. On a development Android phone already configured for USB debugging, use `adb reverse tcp:4173 tcp:4173` from the host then open http://127.0.0.1:4173 on the phone. Otherwise use a trusted HTTPS development environment. This demo binds to loopback by default. Do not expose the test service publicly. Load the page online once and allow the service worker to install before an offline reload.

The phone simulates the glasses. Use the on-screen controls for capture and approval. Actual B button events, Bluetooth and bank authentication are outside this prototype. Speech input requires a browser with on-device recognition and a local language pack. Audio review requires a compatible local voice. The no-audio path uses explicit screen review. Hindi and Hinglish are limited to supported phrases. Buddy's private questions use local patterns, with no external AI calls or search. Keep credentials out of all wallet and search inputs.

## Verification

- `node --test *.test.mjs` runs server, journal, assistant and speech parser checks. The journal test uses an IndexedDB double.
- With the server running, Python Playwright and Chromium available, run `python3 smoke.py`. Set URL to override the address. The browser script writes home.png, review.png and qr.png in the working directory. It creates disposable wallets and uses generated camera frames and speech events for hardware checks.
- Use Demo lab for the last session's elapsed timestamps. These are operational timings, not measured audio onset, battery use or a device benchmark.

SQLite stores test entries in demo.sqlite. A payment event represents both the wallet debit and merchant credit. No external merchant settlement takes place. The encrypted IndexedDB journal is a local cache and reservation log. It cannot protect against a compromised browser. The test UUID is an identifier, phone approval is a UI simulation and this is not a production authentication system. An unknown result stays blocked pending a definitive status. Use an isolated new browser profile for additional demonstrations if a test wallet cannot reconcile.

The design follows the separate spending balance and purchase-specific consent pattern described by [Pine Labs Staq](https://www.pinelabs.com/blog/introducing-pine-labs-staq-wallet-ai-agent-payments). No provider software, payment credentials or live ordering are used. jsQR 1.4.0 is bundled under its Apache license in public/LICENSE.

## Public carton experiment

Read SETUP.md and RESULTS.md first. For a local run use Python 3 with Playwright and Chromium plus the npm dependencies above. The reference is the public BigBasket product image listed in RESULTS.md. The harness checks its SHA-256 before running. If the merchant serves different bytes, stop and review the new sample before use.

~~~sh
curl --fail --location 'https://www.bbassets.com/media/uploads/p/l/306926_4-amul-homogenised-toned-milk.jpg' -o carton.png
CARTON_REFERENCE=carton.png npm test
python3 profile.py carton.png --control
~~~

The control runs 12 isolated wallets. The other flags each run one potentially billable trial. Use only after approving the provider and project. The test driver clicks the test-credit confirmation button automatically. This is separate from the interactive shopping CLI.

- --aws uses the AWS CLI hackathon profile, Amazon Nova Lite in us-east-1 and a saved two-item catalogue.
- --live requires GEMINI_API_KEY or GOOGLE_API_KEY. It sends the crop for label extraction, then a new Google Search request with the verified product name. Only a matching quote with a direct product citation can proceed. Redirect-only citations stop the test.
- --vertex uses BPAY_VERTEX_PROJECT, Google application default credentials, us-central1 and the same strict quote checks. Select a model supported by the event project through GEMINI_MODEL. No live Vertex run has been verified.

Run each from the unpacked folder. The profile JSON file for that mode is replaced when run again. The automatic approvals operate only on a fresh local SQLite database. The raw product image is not included in the archive.
