# B Pay | Scope the wallet before the assistant

| Possible problem | What distinguishes it |
|---|---|
| Prepaid wallet | You load a finite balance and every debit competes for it. |
| Payment initiation | Another provider holds the money and Buddy routes the user to it. |
| Agentic commerce | The hard part is choosing a product and completing an order across merchants. |

The request to “feed the wallet”, add and deduct funds and keep a “laser” points to a **prepaid wallet with an offline ledger**. The glasses are one input. A fare and a cart must obey the same balance and limits. I interpreted “keywords” as local commands for approved stores. The assistant never sees bank credentials.

## The eight terms that change the build most

| Rank and reference | Meaning in your brief | What to ask a builder for |
|---|---|---|
| 1 · [Prepaid wallet](https://www.pinelabs.com/blog/introducing-pine-labs-staq-wallet-ai-agent-payments) | Your bank funds a distinct pool and purchases can use only that pool. | Reject an ₹81 fare from an ₹80 wallet even if the bank has ₹1,000. |
| 2 · [Transaction authorization](https://cheatsheetseries.owasp.org/cheatsheets/Transaction_Authorization_Cheat_Sheet.html) | Approval covers the exact recipient, amount and action the user reviewed. | Void the prior review after any correction and require a fresh tap. |
| 3 · [Two-phase transfer](https://docs.tigerbeetle.com/coding/two-phase-transfers/) | An unresolved payment reserves money until it is posted or voided. | Separate pending, confirmed and estimated amounts on restart. |
| 4 · [Idempotency key](https://docs.stripe.com/api/idempotent_requests) | A stable request identity lets the provider recognize retries of the same operation. | Store one reference before sending and query it after a lost response. |
| 5 · [Atomicity](https://www.sqlite.org/transactional.html) | All changes for one transfer commit together or none do. | Persist the debit and merchant credit as two views of one record. |
| 6 · [Offline-first reads](https://developer.android.com/topic/architecture/data-layer/offline-first) | Buddy can answer from local data even without the network. | Show which balance is last confirmed and block new settlement until online. |
| 7 · [GATT](https://developer.android.com/develop/connectivity/bluetooth/ble/ble-overview) | This Bluetooth profile can carry short device attributes such as a supported control event. | Ask Lenskart for a documented button event before designing around it. |
| 8 · [Trace spans](https://opentelemetry.io/docs/concepts/signals/traces/) | Each measured operation explains part of the time a user spends waiting. | Time QR lookup, policy, storage and readback separately. |

## Borrow from nearby fields

- **Database transactions** give us atomicity and a consistent journal. A phone commit cannot prove an external store received funds. That requires provider confirmation.
- **Distributed services** give us idempotency and traces for ambiguous requests. A safe repeat of a status read does not give permission for another purchase.
- **Wearable controls** give us short, event-driven interactions through interfaces such as GATT. A paired button alone cannot establish who approved the transaction.

## Important omissions

Test shared devices, a forgotten pending payment, simultaneous tabs, public speaker leakage and changes in price or delivery. Define a refund owner and a dispute reference before real orders. Measure phone and glasses battery separately. Count the extra taps needed to import a B photo before claiming a hands-free experience.

## Rewritten build prompt

Build a phone-first prepaid demo wallet for B by Lenskart. Start with a labelled evaluation harness and measure each change. Link a fictional bank, load an explicit amount and let the owner spend from that balance through an enrolled QR or a merchant and SKU allowlist. Interpret local commands only as proposals. Use an independent transaction authorization guard with a short-lived review and deterministic limits. Persist balanced transfers atomically, show pending reservations offline, and reconcile by original reference after a lost response. Keep all photos, wallet data and commands on device. Trigger the camera only on request and avoid background polling. Demonstrate a corrected fare, a rejected over-limit purchase and one recovered payment with a matching merchant receipt. Record measurements and mark untested hardware, voice, cloud and merchant integrations explicitly.
