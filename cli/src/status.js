import { fetchPqcStatus } from "@qorechain/sdk";
import { loadAccount, restGet, REST, addrUrl } from "./common.js";
const { address } = await loadAccount();
const bal = await restGet(`/cosmos/bank/v1beta1/balances/${address}`);
let pqc; try { pqc = await fetchPqcStatus({ rest: REST, address }); } catch (e) { pqc = { error: String(e.message ?? e) }; }
console.log(JSON.stringify({ address, explorer: addrUrl(address), balances: bal.json.balances ?? bal.json,
  pqcRegistered: pqc?.found ?? pqc?.registered ?? null, pqcAlgorithm: pqc?.algorithm ?? pqc?.algorithmId ?? null }, null, 2));
