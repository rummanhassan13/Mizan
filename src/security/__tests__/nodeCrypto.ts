import type { CryptoBackend, CryptoDeps } from '../crypto/types';

/**
 * A CryptoDeps backed by Node's built-in crypto (scrypt, AES-256-GCM and a
 * CSPRNG), for Jest: much faster than pure-JS scrypt at real cost factors.
 * nobleBackend.test.ts checks that it agrees with the production @noble
 * backend. The project has no @types/node, so node:crypto is loaded through
 * process.getBuiltinModule and typed locally.
 */

interface NodeCipher {
  setAAD(aad: Uint8Array): void;
  update(data: Uint8Array): Uint8Array;
  final(): Uint8Array;
  getAuthTag(): Uint8Array;
}
interface NodeDecipher {
  setAAD(aad: Uint8Array): void;
  setAuthTag(tag: Uint8Array): void;
  update(data: Uint8Array): Uint8Array;
  final(): Uint8Array;
}
interface NodeCrypto {
  randomBytes(n: number): Uint8Array;
  scryptSync(password: Uint8Array, salt: Uint8Array, keylen: number, options: { N: number; r: number; p: number; maxmem: number }): Uint8Array;
  createCipheriv(algorithm: 'aes-256-gcm', key: Uint8Array, iv: Uint8Array): NodeCipher;
  createDecipheriv(algorithm: 'aes-256-gcm', key: Uint8Array, iv: Uint8Array): NodeDecipher;
}

type ProcessWithBuiltins = NodeJS.Process & { getBuiltinModule?: (id: string) => unknown };

function nodeCrypto(): NodeCrypto {
  const mod = (process as ProcessWithBuiltins).getBuiltinModule?.('node:crypto') as NodeCrypto | undefined;
  if (!mod) throw new Error('node:crypto is not available in this Node version');
  return mod;
}

const copy = (bytes: Uint8Array): Uint8Array => Uint8Array.from(bytes);
const concat = (a: Uint8Array, b: Uint8Array): Uint8Array => {
  const out = new Uint8Array(a.length + b.length);
  out.set(a, 0);
  out.set(b, a.length);
  return out;
};

export const nodeBackend: CryptoBackend = {
  async scrypt(password, salt, params, onProgress) {
    const c = nodeCrypto();
    const key = c.scryptSync(password, salt, params.dkLen, {
      N: params.N,
      r: params.r,
      p: params.p,
      maxmem: 256 * params.N * params.r + 1024 * 1024,
    });
    onProgress?.(1);
    return copy(key);
  },
  aesGcmEncrypt(key, iv, plaintext, aad) {
    const cipher = nodeCrypto().createCipheriv('aes-256-gcm', key, iv);
    cipher.setAAD(aad);
    const body = concat(cipher.update(plaintext), cipher.final());
    return concat(body, cipher.getAuthTag());
  },
  aesGcmDecrypt(key, iv, sealed, aad) {
    if (sealed.length < 16) throw new Error('too short');
    const decipher = nodeCrypto().createDecipheriv('aes-256-gcm', key, iv);
    decipher.setAAD(aad);
    decipher.setAuthTag(sealed.subarray(sealed.length - 16));
    return copy(concat(decipher.update(sealed.subarray(0, sealed.length - 16)), decipher.final()));
  },
};

export const nodeDeps: CryptoDeps = {
  backend: nodeBackend,
  randomBytes: (n) => copy(nodeCrypto().randomBytes(n)),
};

/** Cheap scrypt cost for tests (the production cost takes seconds). */
export const FAST_SCRYPT = { N: 2 ** 10, r: 8, p: 1 };
