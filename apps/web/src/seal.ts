// Q-Day Seal format and checks (browser build of cli/src/seal-format.js).
//   memo = "qday-seal:v1:<sha256 hex>[:<label>]"
export const SEAL_PREFIX = "qday-seal:v1:";
export const HYBRID_TYPE_URL = "/qorechain.pqc.v1.PQCHybridSignature";
export const CHAIN_ID = "qorechain-diana"; // QoreChain testnet
const HEX64 = /^[0-9a-f]{64}$/;
const LABEL = /^[A-Za-z0-9 ._\-]{0,64}$/;

export async function sha256Hex(data: ArrayBuffer): Promise<string> {
  const d = await crypto.subtle.digest("SHA-256", data);
  return [...new Uint8Array(d)].map((b) => b.toString(16).padStart(2, "0")).join("");
}

export function buildSealMemo(hash: string, label = ""): string {
  const h = hash.toLowerCase();
  if (!HEX64.test(h)) throw new Error("hash must be a SHA-256 hex digest");
  if (!LABEL.test(label)) throw new Error("label: up to 64 letters, digits, space . _ -");
  return label ? `${SEAL_PREFIX}${h}:${label}` : `${SEAL_PREFIX}${h}`;
}

export function parseSealMemo(memo: string): { hash: string; label: string } | null {
  if (!memo?.startsWith(SEAL_PREFIX)) return null;
  const rest = memo.slice(SEAL_PREFIX.length);
  const hash = rest.slice(0, 64);
  const tail = rest.slice(64);
  if (!HEX64.test(hash) || (tail && !tail.startsWith(":"))) return null;
  const label = tail.slice(1);
  return LABEL.test(label) ? { hash, label } : null;
}

// Minimal protobuf encoding of cosmos.bank.v1beta1.MsgSend, so the page sends
// QoreX the exact bytes it signs (QoreX does not re-encode messages).
function varint(n: number): number[] {
  const out: number[] = [];
  while (n > 0x7f) { out.push((n & 0x7f) | 0x80); n >>>= 7; }
  out.push(n);
  return out;
}
function field(num: number, bytes: Uint8Array): number[] {
  return [(num << 3) | 2, ...varint(bytes.length), ...bytes];
}
const utf8 = (s: string) => new TextEncoder().encode(s);
export function encodeMsgSend(from: string, to: string, denom: string, amount: string): Uint8Array {
  const coin = new Uint8Array([...field(1, utf8(denom)), ...field(2, utf8(amount))]);
  return new Uint8Array([...field(1, utf8(from)), ...field(2, utf8(to)), ...field(3, coin)]);
}

export interface SealReport {
  ok: boolean;
  checks: { committed: boolean; sealMemo: boolean; hybridSigned: boolean; hashMatches: boolean | null; signerPqcKeyRegistered?: boolean | null };
  hash?: string; label?: string; signer?: string; height?: string; time?: string;
}

// eslint-disable-next-line @typescript-eslint/no-explicit-any
export function inspectSealTx(resp: any, expectedHash?: string): SealReport {
  const body = resp?.tx?.body ?? {};
  const txr = resp?.tx_response ?? {};
  const seal = parseSealMemo(body.memo ?? "");
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const hybrid = (body.extension_options ?? []).some((e: any) => e?.["@type"] === HYBRID_TYPE_URL);
  const checks = {
    committed: txr.code === 0 && Number(txr.height ?? 0) > 0,
    sealMemo: seal !== null,
    hybridSigned: hybrid,
    hashMatches: expectedHash ? seal?.hash === expectedHash.toLowerCase() : null,
  };
  return {
    ok: checks.committed && checks.sealMemo && checks.hybridSigned && checks.hashMatches !== false,
    checks, hash: seal?.hash, label: seal?.label,
    signer: body.messages?.[0]?.from_address, height: txr.height, time: txr.timestamp,
  };
}
