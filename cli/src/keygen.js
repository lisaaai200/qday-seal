// Create a fresh TESTNET-ONLY account. Writes the mnemonic to the keyfile with
// mode 0600 and prints only the public address.
import { writeFileSync, existsSync } from "node:fs";
import { generateMnemonic, deriveNativeAccount } from "@qorechain/sdk";
import { KEYFILE, addrUrl } from "./common.js";

if (existsSync(KEYFILE)) { console.error(`keyfile ${KEYFILE} already exists; refusing to overwrite`); process.exit(1); }
const mnemonic = generateMnemonic(256);
const acct = await deriveNativeAccount(mnemonic);
writeFileSync(KEYFILE, JSON.stringify({ network: "qorechain-diana", address: acct.address, mnemonic }), { mode: 0o600 });
console.log(`address: ${acct.address}`);
console.log(`explorer: ${addrUrl(acct.address)}`);
console.log(`keyfile: ${KEYFILE} (0600, never commit it)`);
console.log("next: fund it at https://dashboard.qorechain.io/faucet (testnet), then npm run register");
