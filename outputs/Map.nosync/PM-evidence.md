# Agentic Wallet · PM evidence and release decision

**19 December 2026 · 16:34 IST · Vision Hack · Track 01 · Local checkout build**

**Decision. supervised trials with fictional credits only.** A shopper carrying bags wants to pay once and check the original receipt if the cashier cannot confirm the payment. The browser prototype handles that flow with a demo merchant. Hands-free operation on B glasses and an iPhone remains unverified.

## Why the PM estimate stays at 64/100

The [AI PM rubric](https://growthx.club/docs/visionhack-builder-handbook#roles) assigns each criterion a level from 1 to 5. This estimate uses the six published weights. The additional browser and recovery tests strengthen the evidence. The main gaps remain real users, a physical phone and measured costs. Judges have not scored this estimate.

| Criterion | Estimate | Current evidence | What would change the estimate |
|---|---:|---|---|
| P1 · Customer insight | L2 × 4 = 8 | One firsthand account. The study file contains zero checkout trials. | Observe actual checkout. Count eligible QRs and time each phone touch for both methods. |
| P2 · Agent design | L4 × 4 = 16 | QR classification, corrections, expiry, transaction-specific passkeys and independent server checks. | Prove revocation, consent and recovery on real devices with an issuer sandbox. |
| P3 · Evaluation and launch | L4 × 4 = 16 | Four QR failures fixed, a local monitor, stop conditions, an operator pause and recovery rules. | Rehearse a complete incident with a named operator, a redacted regression test and a safe restart. |
| P4 · Business case | L3 × 4 = 12 | Working cost and break-even model using assumptions. | Measure usage and contribution with Finance. Compare ordinary payment and a receipt-only assistant. |
| P5 · Live prototype | L3 × 2 = 6 | Real screenshot preview, two desktop disconnects and a matched test debit and credit. | Complete a judge-selected payment and multilingual conversation on a physical phone. |
| P6 · Roadmap | L3 × 2 = 6 | Recovery first, supervised checkout next, then a partner pilot. | Secure sign-off from Product, Hardware, Risk, Payments and Finance with review dates. |

**Sensitivity.** ₹20,000 fixed plus 20,000 monthly attempts at ₹0.50 costs ₹30,000. With 18,000 successful outcomes, the cost is ₹1.67 each. At ₹250 in additional monthly contribution per customer, break-even requires 120 extra retained customers among 10,000 eligible wearers, a 1.2 percentage point lift. At ₹100 the lift is 3 points. No retention uplift has been observed. Scoring P4 at L2 would reduce the estimate to 60/100.

## Release evidence

The records below are in the local release's evidence directory. Counts overlap across evaluations and should be read separately.

| Evidence | Result | Scope |
|---|---|---|
| wallet-100.json | 692/692, zero blockers | 100 synthetic payments. The 372/372 regression suite contributes one check. |
| wallet-browser.json | 75/75 | Virtual passkey and simulated speech. Includes test bank linking, top-ups, unlinking, corrections and duplicate warnings. |
| offline-wallet.json | 24/24 | Two desktop disconnects. An unlock persisted. Reconnection did not debit funds. A fresh approval moved ₹160, leaving ₹340 and one matching test merchant credit. |
| qr-optical-before.json and qr-optical.json | 123/127 → 127/127 | Generated images. Median 6.9 ms, 95th percentile 26.3 ms. No transfers. |
| paytm-readonly.json | 12/12 | Five reads of one screenshot. Median 155.77 ms. Recipient remained unverified. |
| voice.json | 871/871 | 330 synthetic cases in English, Hindi and Hinglish. Live speech remains unproven. |
| track-live.json and track-offline.json | 17/17 each | 15 simulated turns plus poster and request checks. One live weather lookup at 15:30 IST. Saved weather at 16:34 IST. |
| wallet-restart.json and wallet-stress.json | 24/24 wallets recovered | 48 restart replays. Separate load run with 1,640 requests, zero ledger violations and 6.74 ms local 95th percentile latency. |
| field-example.json | 0 participants | No measured phone-free completion rate or paired time saving. |

The local and browser suites require 100% passing and zero blockers. A wrong, duplicate, unauthorised or falsely confirmed payment or a privacy leak stops the pilot. The merchant checker uses a separate read-only connection to the same local ledger. External settlement remains unverified.

## What to demonstrate next

1. Use a real iPhone. Present an unseen test amount, correct it, approve once, lose the reply and reconcile by the original reference. Count every phone touch. A touch for a passkey excludes a phone-free success.
2. Run 15 spoken turns in three languages across a disconnect. Recall a destination, refuse an unknown fact, keep a fictional secret private, ignore poster instructions and return a sourced weather answer after reconnecting. Measure first audible response and verify cloud costs under ₹1 including retries.
3. Verify the GitLab branch contains the intended release and that the video is accessible when signed out. The local checkout build is separate from the GitLab release.
4. Recruit five or more shoppers. Include both task orders and four or more valid timing pairs. Require positive median time savings and at least 80% unaided phone-free success among bagged attempts, with no critical incidents.

The Graphy compiler generated the capability and score bars for local evaluation. See the [Graphy licence](https://graphy.dev/license) for reuse terms.
