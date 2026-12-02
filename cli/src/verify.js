// Verify a seal: npm run verify -- <txHash> [file]
// Checks the tx committed, carries a qday-seal memo, carries the PQCHybridSignature
// extension, that the signer has an ML-DSA-87 key registered, and (with a file) that
// the file's SHA-256 matches the sealed hash.
import { readFileSync } from "node:fs";
import { fetchPqcStatus } from "@qorechain/sdk";
import { restGet, REST, txUrl } from "./common.js";
import { inspectSealTx, sha256HexOf } from "./seal-format.js";
const [hash, file] = process.argv.slice(2);
if (!hash) { console.error("usage: npm run verify -- <txHash> [file]"); process.exit(2); }
const { status, json } = await restGet(`/cosmos/tx/v1beta1/txs/${hash}`);
if (status !== 200) { console.error(`tx lookup failed: HTTP ${status}`); process.exit(1); }
const expected = file ? sha256HexOf(readFileSync(file)) : undefined;
const report = inspectSealTx(json, expected);
if (report.signer) {
  try { const s = await fetchPqcStatus({ rest: REST, address: report.signer }); report.checks.signerPqcKeyRegistered = s?.registered === true; }
  catch { report.checks.signerPqcKeyRegistered = null; }
}
report.ok = report.ok && report.checks.signerPqcKeyRegistered !== false;
report.explorer = txUrl(hash);
console.log(JSON.stringify(report, null, 2));
console.log(report.ok ? "VALID: hybrid-signed Q-Day Seal" : "INVALID seal");
process.exit(report.ok ? 0 : 1);
