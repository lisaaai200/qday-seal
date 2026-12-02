import { readFileSync, existsSync } from "node:fs";
import {
  createClient, deriveNativeAccount, directSignerFromPrivateKey, derivePqcCanonical,
} from "@qorechain/sdk";

export const REST = process.env.QORE_REST ?? "https://api-testnet.qore.host";
export const RPC = process.env.QORE_RPC ?? "https://rpc-testnet.qore.host";
export const CHAIN_ID = "qorechain-diana"; // testnet only, on purpose
export const EXPLORER = process.env.QORE_EXPLORER ?? "https://explore.qore.network";
export const KEYFILE = process.env.QDAY_SEAL_KEYFILE ?? ".qday-seal-key.json";

// explore.qore.network picks the network with its header toggle (switch it to Testnet);
// the REST link is network-unambiguous.
export const txUrl = (h) => `${EXPLORER}/tx/${h}  (raw: ${REST}/cosmos/tx/v1beta1/txs/${h})`;
export const addrUrl = (a) => `${EXPLORER}/address/${a}`;

export function client() {
  return createClient({ network: "testnet", endpoints: { rest: REST, rpc: RPC } });
}

// The keyfile holds a testnet-only mnemonic. It is never printed and never committed.
export async function loadAccount() {
  if (!existsSync(KEYFILE)) throw new Error(`no keyfile at ${KEYFILE} - run: npm run keygen`);
  const { mnemonic } = JSON.parse(readFileSync(KEYFILE, "utf8"));
  const account = await deriveNativeAccount(mnemonic);
  const signer = await directSignerFromPrivateKey(account.privateKey, "qor");
  const pqcKeypair = derivePqcCanonical(account.address, mnemonic);
  return { address: account.address, signer, pqcKeypair };
}

export async function restGet(path) {
  const r = await fetch(`${REST}${path}`);
  const text = await r.text();
  let json; try { json = JSON.parse(text); } catch { json = { raw: text }; }
  return { status: r.status, json };
}
