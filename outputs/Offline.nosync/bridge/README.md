# Two clicks with the phone in a pocket

This is a separate simulated event sequence using the existing fictional wallet. No glasses were connected. It accepts a decoded test QR, a final amount string and simulated hardware events. It does not record audio, decode a camera frame, replace the B companion or authorize real UPI. No changes to either application are needed to run it.

From the Lenskart project root with Node installed, try a new amount, then run both suites.

```sh
node outputs/Offline.nosync/bridge/replay.mjs 143.50
node outputs/Offline.nosync/bridge/evaluate.mjs && (cd outputs/Offline.nosync/buddy && node eval.mjs fresh.json)
```

## First ask the Lenskart hardware team

“Can we use the B companion’s internal payment or QR integration, or a partner SDK for our firmware? We need a fresh QR payload or one camera frame tied to a specific button press, a separate second press and release we can distinguish from capture, mic and speaker routing, and a disconnect callback with the phone locked. Can you show a working sample and let us test on one development pair?”

Their [UPI announcement](https://static1.lenskart.com/media/desktop/img/Oct25/oct10/Lenskart%20Announces%20UPI%20Integration_91025%20%281%29.pdf) describes a first-party flow. The [public FAQ](https://www.lenskart.com/b-faqs) documents photo sync through the B app. Neither establishes a third-party SDK or permissions on the retail pair.

## Prove access before wiring a wallet

1. Run a native companion test or a module inside B. Pair once, request permissions from the phone and enable a short demo session. On Android verify the [microphone foreground-service rules](https://developer.android.com/develop/background-work/services/fgs/restrictions-bg-start) on the actual OS. Do not assume the microphone can start from a locked, backgrounded webpage.
2. Put the locked phone in a pocket. Click once. Record only the device session, event sequence and monotonic time. Require proof of a fresh QR result from B while the phone camera is covered. Stop if the only path is a manual photo import.
3. Play a short ready cue when the microphone is live. Speak a new fare. Verify which mic actually captures it, use on-device recognition, reject uncertain amounts and release both sensors. Keep the QR, audio and full transcript out of telemetry.
4. Read the resolved directory name and amount into B. Observe actual playback completion, then release and press again. Verify B delivers a distinct second event, that it can be consumed by the payment interaction, and that a long hold is not mistaken for two clicks. Stop if the app gets only a generic media key or another photo. Repeat with the companion backgrounded. Do not attach payments to media keys.
5. Finally test interrupted audio, incoming calls and Bluetooth loss. Disarm immediately before submission. After submission query only the original reference. Verify that prompts do not leak to the phone speaker.

## Map the test to real callbacks

| Event in the fixture | Native implementation needed |
|---|---|
| down / up | Trusted paired-device input, a sequence number and timestamps normalized to the same monotonic phone clock. Create a new interaction ID for every attempt. |
| qr | Session-bound single-frame decode or scan result. Reject missing, stale, multiple and unknown codes. A real QR needs a provider-confirmed recipient. |
| fare | A reliably normalized spoken amount. If a correction begins, immediately suspend approval and cancel old audio. Revalidate and read the revised proposal from the start. |
| tick | Schedule the capture timeout at 5 seconds and a one-shot approval expiry at 15 seconds after readback. The harness evaluates elapsed time when events arrive. |
| done | Playback finished successfully for this proposal revision on the expected output. Never arm on speech start, interruption or error. |
| second down | Fresh press after release and after readback. Lock locally, then invoke the independent guard for that exact transaction. Require any separate provider authentication. |
| loss / cancel | Invalidate before submit. Keep a durable reference after submit and check it on reconnect. |

The simulator uses a single in-memory session with a typed fare and a JSON restart simulation. The fixture source tag is not authentication. Production needs a trusted hardware adapter, durable journal, authoritative server limits and provider-side authorization. The simulator's ₹200 quick limit, ₹300 daily cap and 15-second expiry are project choices. Each replay starts with ₹500 demo credits.

## Decision log

- Leave the working phone applications untouched. Isolate the missing hardware interface so a failed integration cannot affect the demo.
- Use a simulated signal sequence because no public B interface for direct button and frame access was verified. Never infer a confirmation from a new gallery image.
- Require a spoken amount in this experiment. Reject conflicting fixed codes. End ambiguous sessions rather than guessing. A second session needs a new fixture.
- Evaluate all hardware event rules as blockers. The 23 scenarios and redacted traces are stored in runs. A test pass demonstrates the controller only. Do not present it as a working hands-free payment.
