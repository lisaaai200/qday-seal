// Seal a file: SHA-256 it locally, then send a hybrid-signed (secp256k1 + ML-DSA-87)
// 1 uqor self-transfer whose memo carries the hash. Usage: npm run seal -- <file> [label]
import { readFileSync } from "node:fs";
import { client, loadAccount, txUrl } from "./common.js";
import { sha256HexOf, buildSealMemo } from "./seal-format.js";
const [file, label = ""] = process.argv.slice(2);
if (!file) { console.error("usage: npm run seal -- <file> [label]"); process.exit(2); }
const hash = sha256HexOf(readFileSync(file));
const memo = buildSealMemo(hash, label);
const { address, signer, pqcKeypair } = await loadAccount();
const tx = await client().connectTx(signer, { pqcKeypair });
const res = await tx.bankSend(address, [{ denom: "uqor", amount: "1" }], { memo });
console.log(JSON.stringify({ file, sha256: hash, memo, signer: address, txHash: res.transactionHash,
  code: res.code, height: res.height, explorer: txUrl(res.transactionHash) }, null, 2));
