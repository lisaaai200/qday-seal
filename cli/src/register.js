// One-time: register the account's ML-DSA-87 key on chain (the only classical-signed
// tx the chain accepts from an account without a key). Skips if already registered.
import { ensurePqcRegistered } from "@qorechain/sdk";
import { client, loadAccount, REST, txUrl } from "./common.js";
const { address, signer, pqcKeypair } = await loadAccount();
const c = client();
const tx = await c.connectTx(signer, { pqcKeypair });
const res = await ensurePqcRegistered(tx, {
  pqcKeypair, rest: REST,
  fee: { amount: [{ denom: "uqor", amount: "90000" }], gas: "600000" },
});
if (res.alreadyRegistered) console.log(`${address}: ML-DSA-87 key already registered`);
else console.log(`registered ML-DSA-87 key for ${address}\ntx: ${res.txHash}\n${txUrl(res.txHash)}`);
