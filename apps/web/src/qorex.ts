// Thin typed wrapper over the QoreX wallet's native lane (window.qorex.native),
// as documented in "Integrate a dApp with QoreX". The page never holds the
// post-quantum key: QoreX adds the ML-DSA-87 half and broadcasts.
export interface QorexNative {
  capabilities?: string[];
  enable(chainId: string): Promise<void>;
  getKey(chainId: string): Promise<{ bech32Address: string; algo: string; name?: string }>;
  signAndBroadcast(req: {
    chainId: string;
    messages: { typeUrl: string; value: Uint8Array | number[] | string }[];
    memo?: string;
    gasLimit?: number;
  }): Promise<{ txHash: string; code: number; height?: number; shield?: string }>;
}

declare global {
  interface Window { qorex?: { native?: QorexNative } }
}

export function getQorex(): QorexNative | null {
  return window.qorex?.native ?? null;
}

export function canSignAndBroadcast(q: QorexNative): boolean {
  return q.capabilities?.includes("signAndBroadcast") === true || typeof q.signAndBroadcast === "function";
}
