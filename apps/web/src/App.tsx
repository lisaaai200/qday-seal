import { useEffect, useMemo, useState } from "react";

import { createClient, type QoreChainClient } from "@qorechain/sdk";

import { canSignAndBroadcast, getQorex } from "./qorex";
import { buildSealMemo, CHAIN_ID, encodeMsgSend, inspectSealTx, sha256Hex, type SealReport } from "./seal";

// Endpoints come from Vite env vars. /lcd is the dev-server proxy; a static
// build (GitHub Pages) uses the public testnet REST, which allows any origin.
const REST_URL = import.meta.env.VITE_QORE_REST_URL ?? "/lcd";
const EVM_RPC_URL = import.meta.env.VITE_QORE_EVM_RPC_URL ?? "https://evm-testnet.qore.host";
const EXPLORER = "https://explore.qore.network";

const card: React.CSSProperties = { border: "1px solid #2a3550", borderRadius: 10, padding: "1rem 1.2rem", marginTop: "1.2rem", background: "#111a2e" };
const btn: React.CSSProperties = { background: "#5be0b3", color: "#04121f", border: 0, borderRadius: 6, padding: "0.5rem 0.9rem", fontWeight: 700, cursor: "pointer" };
const input: React.CSSProperties = { flex: 1, padding: "0.5rem", background: "#0b1222", color: "#e6edf7", border: "1px solid #2a3550", borderRadius: 6 };
const mono: React.CSSProperties = { fontFamily: "ui-monospace, monospace", wordBreak: "break-all" };

function Check({ label, v }: { label: string; v: boolean | null | undefined }): JSX.Element {
  const icon = v === true ? "✅" : v === false ? "❌" : "–";
  return <li>{icon} {label}</li>;
}

export function App(): JSX.Element {
  const client: QoreChainClient = useMemo(
    () => createClient({ network: "testnet", endpoints: { rest: REST_URL, evmRpc: EVM_RPC_URL } }),
    [],
  );

  const [address, setAddress] = useState("");
  const [fileName, setFileName] = useState("");
  const [hash, setHash] = useState("");
  const [label, setLabel] = useState("");
  const [sealTx, setSealTx] = useState<{ txHash: string; code: number; shield?: string } | null>(null);
  const [verifyHash, setVerifyHash] = useState(new URLSearchParams(location.search).get("tx") ?? "");
  const [verifyFileHash, setVerifyFileHash] = useState("");
  const [report, setReport] = useState<SealReport | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  async function run(fn: () => Promise<void>): Promise<void> {
    setError(null); setBusy(true);
    try { await fn(); } catch (e) { setError(e instanceof Error ? e.message : String(e)); } finally { setBusy(false); }
  }

  const connect = () => run(async () => {
    const q = getQorex();
    if (!q) throw new Error("QoreX not found. Install the QoreX extension (qorechain.io/qorex) and switch it to Testnet.");
    await q.enable(CHAIN_ID);
    const key = await q.getKey(CHAIN_ID);
    setAddress(key.bech32Address);
  });

  async function onFile(f: File | undefined, set: (h: string) => void): Promise<void> {
    if (!f) return;
    setFileName(f.name);
    set(await sha256Hex(await f.arrayBuffer()));
  }

  const seal = () => run(async () => {
    const q = getQorex();
    if (!q || !address) throw new Error("Connect QoreX first.");
    if (!canSignAndBroadcast(q)) throw new Error("Please update QoreX (signAndBroadcast missing).");
    const memo = buildSealMemo(hash, label.trim());
    // 1 uqor self-transfer whose memo carries the seal. QoreX shows it decoded,
    // adds the ML-DSA-87 signature next to secp256k1, and broadcasts.
    const res = await q.signAndBroadcast({
      chainId: CHAIN_ID,
      messages: [{ typeUrl: "/cosmos.bank.v1beta1.MsgSend", value: encodeMsgSend(address, address, "uqor", "1") }],
      memo,
      gasLimit: 400000,
    });
    setSealTx(res);
    setVerifyHash(res.txHash);
  });

  const verify = () => run(async () => {
    setReport(null);
    const h = verifyHash.trim().replace(/^0x/i, "").toUpperCase();
    if (!/^[0-9A-F]{64}$/.test(h)) throw new Error("Enter a 64-hex transaction hash.");
    const r = await fetch(`${REST_URL}/cosmos/tx/v1beta1/txs/${h}`);
    if (!r.ok) throw new Error(`Transaction not found on testnet (HTTP ${r.status}).`);
    const rep = inspectSealTx(await r.json(), verifyFileHash || undefined);
    if (rep.signer) {
      const p = await fetch(`${REST_URL}/qorechain/pqc/v1/account/${rep.signer}`).then((x) => x.json()).catch(() => null);
      rep.checks.signerPqcKeyRegistered = p ? p.found === true : null;
      rep.ok = rep.ok && rep.checks.signerPqcKeyRegistered !== false;
    }
    setReport(rep);
  });

  // Deep link: ?tx=<hash> verifies that seal on load, so a seal can be shared as a URL.
  useEffect(() => { if (verifyHash) void verify(); }, []); // eslint-disable-line react-hooks/exhaustive-deps

  return (
    <main style={{ fontFamily: "system-ui, sans-serif", maxWidth: 760, margin: "0 auto", padding: "1.5rem 1rem 3rem", lineHeight: 1.5, color: "#e6edf7" }}>
      <h1 style={{ marginBottom: 0 }}>🛡️ Q-Day Seal</h1>
      <p style={{ color: "#9fb0cc", marginTop: 4 }}>
        Post-quantum notary on QoreChain. Hash a file in your browser, seal the hash in a
        <b> hybrid-signed</b> (secp256k1 + ML-DSA-87) transaction through QoreX, and let anyone verify it,
        even after Q-Day breaks the classical key.
      </p>
      <p style={{ color: "#6f81a3", fontSize: 13 }}>
        Network: <code>{client.network.name}</code> (<code>{CHAIN_ID}</code>) · REST: <code>{REST_URL}</code>
      </p>

      <section style={card}>
        <h2 style={{ marginTop: 0 }}>1 · Connect QoreX</h2>
        {address ? <p>Connected: <span style={mono}>{address}</span></p>
          : <button style={btn} onClick={connect} disabled={busy}>Connect QoreX (testnet)</button>}
      </section>

      <section style={card}>
        <h2 style={{ marginTop: 0 }}>2 · Seal a file</h2>
        <p style={{ color: "#9fb0cc", marginTop: 0 }}>The file never leaves your browser; only its SHA-256 goes on chain.</p>
        <input type="file" onChange={(e) => onFile(e.target.files?.[0], setHash)} aria-label="file to seal" />
        {hash && <p>SHA-256 of <b>{fileName}</b>: <span style={mono}>{hash}</span></p>}
        <div style={{ display: "flex", gap: 8, marginTop: 8 }}>
          <input style={input} value={label} onChange={(e) => setLabel(e.target.value)} placeholder="optional label, e.g. thesis-v3" />
          <button style={btn} onClick={seal} disabled={busy || !hash || !address}>Seal with QoreX</button>
        </div>
        {sealTx && (
          <p>Sealed ✅ tx <a style={{ ...mono, color: "#5be0b3" }} href={`${EXPLORER}/tx/${sealTx.txHash}`} target="_blank" rel="noreferrer">{sealTx.txHash}</a>
            {sealTx.shield && <> · shield: <b>{sealTx.shield}</b></>}</p>
        )}
      </section>

      <section style={card}>
        <h2 style={{ marginTop: 0 }}>3 · Verify a seal</h2>
        <div style={{ display: "flex", gap: 8 }}>
          <input style={input} value={verifyHash} onChange={(e) => setVerifyHash(e.target.value)} placeholder="seal transaction hash" />
          <button style={btn} onClick={verify} disabled={busy}>Verify</button>
        </div>
        <p style={{ fontSize: 14 }}>Optional: pick the original file to check it matches →{" "}
          <input type="file" onChange={(e) => onFile(e.target.files?.[0], setVerifyFileHash)} aria-label="file to check" /></p>
        {report && (
          <div>
            <h3 style={{ color: report.ok ? "#5be0b3" : "#ff7a90" }}>{report.ok ? "VALID hybrid-signed Q-Day Seal" : "NOT a valid seal"}</h3>
            <ul style={{ listStyle: "none", paddingLeft: 0 }}>
              <Check label="committed on testnet (code 0)" v={report.checks.committed} />
              <Check label="memo is a qday-seal:v1 record" v={report.checks.sealMemo} />
              <Check label="carries PQCHybridSignature (ML-DSA-87) extension" v={report.checks.hybridSigned} />
              <Check label="signer's ML-DSA-87 key registered on chain" v={report.checks.signerPqcKeyRegistered} />
              <Check label="file SHA-256 matches sealed hash" v={report.checks.hashMatches} />
            </ul>
            {report.hash && <p>Sealed hash: <span style={mono}>{report.hash}</span>{report.label && <> · label <b>{report.label}</b></>}</p>}
            {report.signer && <p>Signer: <span style={mono}>{report.signer}</span> · block {report.height} · {report.time}</p>}
          </div>
        )}
      </section>

      {error && <p style={{ color: "#ff7a90", marginTop: "1rem" }} role="alert">{error}</p>}
      <p style={{ color: "#6f81a3", fontSize: 12, marginTop: 24 }}>
        Testnet only (qorechain-diana). Built with create-qorechain-dapp (fullstack-web) and @qorechain/sdk. MIT.
      </p>
    </main>
  );
}
