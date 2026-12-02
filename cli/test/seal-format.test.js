import { test } from "node:test";
import assert from "node:assert/strict";
import { buildSealMemo, parseSealMemo, inspectSealTx, sha256HexOf, HYBRID_TYPE_URL } from "../src/seal-format.js";

const H = sha256HexOf(Buffer.from("hello q-day"));
const okTx = (memo, ext = [{ "@type": HYBRID_TYPE_URL }], code = 0) => ({
  tx: { body: { memo, messages: [{ from_address: "qor1abc" }], extension_options: ext } },
  tx_response: { code, height: "42", txhash: "AA" },
});

test("sha256 matches known vector", () => {
  assert.equal(sha256HexOf(Buffer.from("abc")), "ba7816bf8f01cfea414140de5dae2223b00361a396177a9cb410ff61f20015ad");
});
test("memo round-trip with and without label", () => {
  assert.deepEqual(parseSealMemo(buildSealMemo(H)), { version: 1, hash: H, label: "" });
  assert.deepEqual(parseSealMemo(buildSealMemo(H, "diploma-2026")), { version: 1, hash: H, label: "diploma-2026" });
});
test("rejects bad hashes and labels", () => {
  assert.throws(() => buildSealMemo("xyz"));
  assert.throws(() => buildSealMemo(H, "bad\nlabel"));
  assert.equal(parseSealMemo("hello"), null);
  assert.equal(parseSealMemo("qday-seal:v1:" + H + "junk"), null);
});
test("valid hybrid seal passes", () => {
  const r = inspectSealTx(okTx(buildSealMemo(H)), H);
  assert.equal(r.ok, true); assert.equal(r.signer, "qor1abc");
});
test("classical-only tx fails", () => {
  assert.equal(inspectSealTx(okTx(buildSealMemo(H), []), H).ok, false);
});
test("hybrid ext only in non-critical slot fails (chain ignores it)", () => {
  const t = okTx(buildSealMemo(H), []); t.tx.body.non_critical_extension_options = [{ "@type": HYBRID_TYPE_URL }];
  assert.equal(inspectSealTx(t, H).ok, false);
});
test("hash mismatch fails, failed tx fails", () => {
  assert.equal(inspectSealTx(okTx(buildSealMemo(H)), "0".repeat(64)).ok, false);
  assert.equal(inspectSealTx(okTx(buildSealMemo(H), undefined, 5), H).ok, false);
});
