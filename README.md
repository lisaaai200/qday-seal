# 🛡️ Q-Day Seal — a post-quantum notary on QoreChain

**Quantum Pass entry · Build Before Q-Day (QoreChain Developer Fest 2026)**

Q-Day Seal proves *"this exact file existed, and this account vouched for it, at this block"* —
in a way that survives Q-Day.

Classic "timestamp a hash on chain" tools rely on an ECDSA signature. Once a quantum computer can
recover a secp256k1 key from its public key, anyone can forge new "seals" from that account and the
whole history becomes deniable. On QoreChain every native transaction from a registered account must
carry a **hybrid signature: secp256k1 + ML-DSA-87 (FIPS 204)**. Q-Day Seal puts the file hash inside
such a transaction, so a seal stays attributable to its signer even when the classical half is broken.

- 🔒 The file never leaves your device — only its SHA-256 goes on chain.
- ✍️ Sealing is a hybrid-signed 1 uqor self-transfer whose memo is `qday-seal:v1:<sha256>[:<label>]`.
- 🔎 Anyone can verify a seal from the tx hash: committed, seal memo, `PQCHybridSignature` extension
  present in the critical `extension_options` slot, signer's ML-DSA-87 key registered on chain, and
  (optionally) that a given file matches the sealed hash.

Use cases: diplomas and certificates, research pre-registration, contract drafts, release artefacts,
evidence logs — anything that must stay provable for decades.

**Live app:** https://lisaaai200.github.io/qday-seal/ (testnet `qorechain-diana`)

## How it is made

| Part | Path | What it does |
| --- | --- | --- |
| Web dApp | [`apps/web`](apps/web) | Generated with **`npx create-qorechain-dapp web --template fullstack-web --network testnet --package-manager npm --yes`** (create-qorechain-dapp 0.14.0), structure kept, then turned into Q-Day Seal: **Connect QoreX** (`window.qorex.native.enable/getKey` on `qorechain-diana`), hash a file with WebCrypto, **seal through QoreX `signAndBroadcast`** (QoreX adds the ML-DSA-87 half and broadcasts), and a verifier that reads the tx over the public REST API. |
| CLI | [`cli`](cli) | Node scripts on **`@qorechain/sdk` 0.14**: `keygen`, `status`, `register` (`ensurePqcRegistered`, one-time ML-DSA-87 key registration), `seal` (`connectTx(signer, { pqcKeypair })` → hybrid-signed `bankSend` with the seal memo), `verify`. |
| Seal format + tests | `cli/src/seal-format.js`, `apps/web/src/seal.ts`, `cli/test/` | Memo build/parse, tx inspection rules, 7 unit tests (`npm test`). The web MsgSend protobuf encoder was checked byte-for-byte against `cosmjs-types`. |

Why a self-transfer with a memo? It is the smallest message QoreX can decode and show to the user in
full (QoreX refuses to blind-sign), needs no contract deployment, costs ~0.02 test QOR, and the memo
is shown on the QoreX approval sheet so the user sees exactly which hash they are sealing.

## Testnet addresses and transactions

Network: QoreChain testnet `qorechain-diana` (REST `https://api-testnet.qore.host`, RPC `https://rpc-testnet.qore.host`).
Explorer: https://explore.qore.network (switch the header toggle to **Testnet**).

| What | Value |
| --- | --- |
| Seal account (CLI, hybrid signer) | `qor1tqya5twywj8l9zzf8v3atafe0y2fldhv4kesuf` |
| ML-DSA-87 key registration tx | [`F3E610DA4AF167BE7439F0BB91DB6C5502EAF93687B965276C58A4F786F4CCD1`](https://explore.qore.network/tx/F3E610DA4AF167BE7439F0BB91DB6C5502EAF93687B965276C58A4F786F4CCD1) · [REST](https://api-testnet.qore.host/cosmos/tx/v1beta1/txs/F3E610DA4AF167BE7439F0BB91DB6C5502EAF93687B965276C58A4F786F4CCD1) |
| First hybrid-signed seal tx (this README's `demo/hello-qday.txt`) | [`A9668E6B85767816A2CAE74EC0F055037B32B97E68D4E33B923A8417BDDD674B`](https://explore.qore.network/tx/A9668E6B85767816A2CAE74EC0F055037B32B97E68D4E33B923A8417BDDD674B) · [REST](https://api-testnet.qore.host/cosmos/tx/v1beta1/txs/A9668E6B85767816A2CAE74EC0F055037B32B97E68D4E33B923A8417BDDD674B) · [verify in the app](https://lisaaai200.github.io/qday-seal/?tx=A9668E6B85767816A2CAE74EC0F055037B32B97E68D4E33B923A8417BDDD674B) |

Verify any of them yourself:

```sh
cd cli && npm install
npm run verify -- <txHash> ../demo/hello-qday.txt
```

## Run it

Web (Node 20+):

```sh
cd apps/web
npm install
npm run dev            # http://localhost:5173 — install QoreX, switch it to Testnet, Connect, seal a file
```

CLI (testnet only; the key file holds a throwaway testnet mnemonic and is git-ignored):

```sh
cd cli
npm install
QDAY_SEAL_KEYFILE=./.qday-seal-key.json npm run keygen     # prints a qor1... address
# fund it with test QOR at https://dashboard.qorechain.io/faucet (Testnet)
npm run register                                            # registers the ML-DSA-87 key once
npm run seal -- ../demo/hello-qday.txt hello-qday           # hybrid-signed seal
npm run verify -- <txHash> ../demo/hello-qday.txt           # VALID: hybrid-signed Q-Day Seal
npm test
```

## Credits

- [`create-qorechain-dapp`](https://www.npmjs.com/package/create-qorechain-dapp) (fullstack-web template) — scaffold of `apps/web`.
- [`@qorechain/sdk`](https://github.com/qorechain/qorechain-sdk) — client, hybrid TxClient, PQC key registration.
- QoreX dApp integration guide — https://docs.qorechain.io/qorex/dapp-integration
- React, Vite, TypeScript. `cosmjs-types` (dev check only).

AI usage is documented in [AI_USAGE.md](AI_USAGE.md).

## Licence

MIT — see [LICENSE](LICENSE). Testnet only: nothing here touches mainnet or real funds.
