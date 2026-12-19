# Buddy Pay • Offline fallback

Open **Buddy-Pay.html** in Chrome as a full webpage. The self-contained demo needs JavaScript and IndexedDB. A file preview may not run it. No npm install, network, login or bank credentials are needed. Use fictional data only. Each browser origin has an independent wallet. Use a new browser profile for a completely fresh trial.

## Two-minute demo

1. Link the fictional ₹1,000 bank. Add ₹500. No bank number or PIN is involved.
2. Select Import QR photo and choose buddy/Buddy-Demo-QR.png. Or photograph the QR with B and import through the B app, then select that photo. If no image is available choose Ramesh Auto in the test menu.
3. Enter ₹120. Review and choose Correct amount. Enter ₹110. Under Test a connection loss choose Approved · hide reply. Review again. Acknowledge the details, then confirm within 15 seconds.
4. Turn the top switch offline. Reload. The last confirmed balance is ₹500, the pending payment is ₹110 and the estimate is ₹390. Turn the switch online and check the original payment. The driver receipt appears once.
5. Order one milk in Shop. Enter “buy cable on amazon” in Ask Buddy and review. Expect ₹206 and a ₹6 daily allowance. A ₹7 fare must fail. Check matching references under Activity. Download the trace.
6. Use typed “balance”, “kitna bacha” or “order milk x2 from blinkit” for local commands. The optional speech setting reads back using an installed English voice when available. It may use the phone speaker.

## Run against new labelled data

From the Lenskart project root with Node 22 or newer, run the following command. No dependencies to install.

```sh
node outputs/Offline.nosync/buddy/check.mjs outputs/Offline.nosync/buddy/fresh.json
```

From the extracted bundle, use `node buddy/check.mjs buddy/fresh.json`. Replace the second path with your own JSON. The runner validates the scenario structure, runs the base tests plus the extra scenarios, writes a redacted step trace, reports deadline and score, then rebuilds the standalone HTML when the gate passes. It uses a fresh random fare on every run. Time left is calculated for 19 December 2026 at 15:45 Asia/Kolkata. Late runs remain available for reproduction.

Each case starts unlinked. Use the list format in buddy/fresh.json. Inputs use decimal rupee strings and expected balances use integer paise. Use a unique label, severity (blocker, major, minor), and a nonempty steps list. A step contains input and expect. Each expected field must match. Treat this as a local test harness, never an API. The actor and fault controls simulate trusted UI events and provider failures. A custom case may use new values, commands or event orders. The recipient and catalogue allowlists intentionally reject unknown IDs. The labelled base set is buddy/cases.json. Its cases are separate from the original 42 manual PRD cases.

For an optional headless browser run, use `python3 buddy/browser_test.py` in the bundle with Playwright for Python and Google Chrome installed. The test uses a fresh profile and a 390 × 844 viewport. It checks the static file, storage and UI. Physical phone, camera, Bluetooth audio and glasses controls require separate live tests.

## Interpreting evidence

- A case passes when all its step expectations and invariants pass. Stop each case on its first failure. Pass threshold 95% with zero blockers. Limits for the evaluation are 2 seconds per engine step, 5 seconds per case and zero metered operations. Delay simulation uses an injected clock. It does not measure real-time speech or physical QR latency.
- Wallet rules enforce a 15-second review, expanded phone review above ₹200, ₹300 per India calendar day and no auto-funding. The demo service stores a pending outcome on the same device. This is an offline simulator with a manual network switch. It has no remote source of settlement.
- Trace input is reduced to action, source, connection and amount-presence flags. The engine logs each tool, elapsed milliseconds, cost and verifier. Browser traces retain the latest 100 actions. They intentionally omit the original QR image, commands, merchant names, banking details and audio. The timing excludes actual audio playback and final storage commit. The browser check file measures assertion time and is separate from the in-app trace.
- Local IndexedDB is unencrypted. Only demo records belong here. Client-only guard code is separate from keyword interpretation but cannot defend a real wallet against a modified client. An independent authenticated service is required before any real credit or order. Distinct order tracking, provider refunds, biometric approval and tamper protection are outside this fallback.
- Browser network policy blocks external connections. There is no model, remote search, speech recognition, scheduled polling or continuous camera stream. The ₹0 figure covers cloud calls in this fallback only. Battery use and the full assistant's 15-turn cost need actual device measurements.
- See buddy/Reframe.md, buddy/research.md and DECISIONS.md. The vendor folder contains jsQR 1.4.0 and its license.
