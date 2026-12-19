# Build and scoring decisions • 19 December 2026 IST

| Time | Evidence | Decision and reason |
|---|---|---|
| 12:27 | Baseline 0/42, 38 blockers | Wrote the evaluator first. Selected a pure JS state machine to run in Node and a phone browser without two implementations. The separate original PRD test set includes actual speech and hardware checks. |
| 12:28 | 40/42, 2 blockers | Overdraft returned an invalid-input reason and a blocked order advanced the outstanding revision. Kept the threshold unchanged and fixed both before expanding scope. |
| 12:28 | 42/42, 0 blockers | Iteration 0 passed the simulated link → load → review → pay → order → recovery flow. Kept bank and merchant identity fictional because no live partner API is verified. |
| 12:29 | 52/52, 0 blockers | Added ten scenarios, including commands and storage failure. Restricted keywords to exact grammar. The model path cannot authorize a write. No refund or Rx interfaces exist. |
| 12:29–12:30 | 52/52 after layout, 52/52 after UI wiring | Used the installed browser and local IndexedDB for the standalone secondary demo. Used an explicit text review or optional local readback. The official B app handles photo import. Deferred live BLE controls and voice capture because public access and offline languages are unverified. |
| 12:31 | 16/16 browser checks | Verified a QR image, correction, pending restart, shared wallet and daily cap in headless Chrome. The fallback uses one simulated merchant record for each successful debit. Live fulfilment and independent order status belong in the connected build. |
| 12:32–12:34 | Recovered build 52/52 and browser 16/16 | iCloud evicted local files under disk pressure. Reconstituted the same source from build commands and generated a separate local bundle. Kept the connected project untouched. |
| 12:34 | 53/53 including one external case | Added a one-command evaluation of an unseen ₹137.42 payment with a lost reply. It recovers ₹300.78 and one corresponding merchant credit. Retain this as the fallback, with no further feature expansion. |

**Next evidence to collect** — On the real phone, import a photo from B, correct the amount, restart with a hold and recover. Time the interaction, including photo import. A browser result cannot establish hands-free use, battery savings or a hardware latency percentile.
