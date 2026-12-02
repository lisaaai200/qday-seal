# AI usage

Q-Day Seal was built with an AI coding assistant working under the author's direction.

- **What the AI did:** read the QoreChain docs (SDK quickstart, QoreX dApp integration, faucet,
  explorer), scaffolded `apps/web` with `create-qorechain-dapp`, wrote the seal format, the CLI
  scripts on `@qorechain/sdk`, the QoreX connect/seal/verify UI, the unit tests, this README and the
  demo video slides (rendered from real CLI output and app screenshots).
- **How it was checked:** `npm test` (7 tests), `tsc --noEmit` and `vite build`; the hand-written
  `MsgSend` protobuf encoder was compared byte-for-byte with `cosmjs-types`; the verifier was run
  against live testnet transactions; the seal and key-registration transactions in the README are real
  testnet transactions that anyone can re-verify with `npm run verify`.
- **Secrets:** the AI never saw or printed a private key; the throwaway testnet mnemonic lives in a
  git-ignored, mode-0600 key file outside the repository.
