// Q-Day Seal memo format. Pure functions, no network: shared by the CLI and tests.
//
//   qday-seal:v1:<sha256 hex, 64 chars>[:<label>]
//
// The memo rides inside a hybrid-signed (secp256k1 + ML-DSA-87) QoreChain
// transaction, so the seal stays attributable to its signer even after a
// quantum computer can forge the classical half.
import { createHash } from "node:crypto";

export const SEAL_PREFIX = "qday-seal:v1:";
export const MAX_MEMO = 256;
const HEX64 = /^[0-9a-f]{64}$/;
const LABEL = /^[A-Za-z0-9 ._\-]{0,64}$/;

export function sha256HexOf(bytes) {
  return createHash("sha256").update(bytes).digest("hex");
}

export function buildSealMemo(hashHex, label = "") {
  const h = String(hashHex).toLowerCase();
  if (!HEX64.test(h)) throw new Error("hash must be 64 hex chars (SHA-256)");
  if (!LABEL.test(label)) throw new Error("label: up to 64 chars of letters, digits, space . _ -");
  const memo = label ? `${SEAL_PREFIX}${h}:${label}` : `${SEAL_PREFIX}${h}`;
  if (Buffer.byteLength(memo) > MAX_MEMO) throw new Error("memo too long");
  return memo;
}

export function parseSealMemo(memo) {
  if (typeof memo !== "string" || !memo.startsWith(SEAL_PREFIX)) return null;
  const rest = memo.slice(SEAL_PREFIX.length);
  const hash = rest.slice(0, 64);
  if (!HEX64.test(hash)) return null;
  const tail = rest.slice(64);
  if (tail !== "" && !tail.startsWith(":")) return null;
  const label = tail.slice(1);
  if (!LABEL.test(label)) return null;
  return { version: 1, hash, label };
}

// Inspect a REST tx response (cosmos/tx/v1beta1/txs/{hash}) and decide whether
// it is a valid hybrid-signed seal. Returns a report object; never throws on
// bad input, so a verifier can print why a seal failed.
export const HYBRID_TYPE_URL = "/qorechain.pqc.v1.PQCHybridSignature";
export function inspectSealTx(resp, expectedHash) {
  const tx = resp?.tx ?? {};
  const txr = resp?.tx_response ?? {};
  const body = tx.body ?? {};
  const exts = [...(body.extension_options ?? []), ...(body.non_critical_extension_options ?? [])];
  const hybrid = (body.extension_options ?? []).some((e) => e?.["@type"] === HYBRID_TYPE_URL);
  const seal = parseSealMemo(body.memo ?? "");
  const msgs = body.messages ?? [];
  const signer = msgs[0]?.from_address ?? msgs[0]?.sender ?? null;
  const checks = {
    committed: txr.code === 0 && Number(txr.height ?? 0) > 0,
    sealMemo: seal !== null,
    hashMatches: expectedHash ? seal?.hash === String(expectedHash).toLowerCase() : null,
    hybridSigned: hybrid,
  };
  const ok = checks.committed && checks.sealMemo && checks.hybridSigned && checks.hashMatches !== false;
  return {
    ok, checks, seal, signer,
    txHash: txr.txhash ?? null, height: txr.height ?? null, time: txr.timestamp ?? null,
    extensionTypes: exts.map((e) => e?.["@type"]),
  };
}
