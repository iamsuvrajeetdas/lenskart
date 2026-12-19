# Provider decision | B Pay

**Choose Pine Labs Staq as the design reference.** The useful pattern is a funded spending boundary, agent consent, a purchase-specific credential and an approval outside the shopping agent. Keep the provider replaceable.

| Evidence on 19 December 2026 | Consequence for the prototype |
|---|---|
| [Pine Labs Staq](https://www.pinelabs.com/blog/introducing-pine-labs-staq-wallet-ai-agent-payments) describes a separate prepaid wallet, UPI funding, time and amount limits, a single-use checkout credential and approval inside its app. Access is phased through a waitlist. | Simulate a manual load, review and receipt. Do not give Buddy bank details or treat a glasses click as Staq authorization. |
| [Razorpay Agentic Payments](https://razorpay.com/agentic-payments/) highlights consent-based UPI Reserve Pay and agent commerce integration. | Consider it when merchant checkout and pre-authorized limits are the primary requirement. This page does not establish our own stored balance or a payer API for arbitrary street QRs. |

Neither reviewed page establishes direct Amazon or Blinkit ordering, personal QR coverage, glasses-only approval or offline settlement. Before real funds, verify onboarding, permitted recipients, identity lookup, confirmation, order APIs, status recovery and reversals with the provider. The standalone demo moves fictional credits within one browser. The provider, merchant and connected bank are simulations.

Earlier REA public-page evidence for Staq — ev_570c701352966d9b352bb94cfa79b1fca683c6961d9f29c47b5ae7d808f37892. No private backend or authenticated transaction was observed.
