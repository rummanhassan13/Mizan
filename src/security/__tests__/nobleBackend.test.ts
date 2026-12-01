import { nobleBackend } from '../crypto/nobleBackend';
import { nodeBackend } from './nodeCrypto';

/**
 * The production backend (@noble, pure JS) and the Node backend the other
 * tests use must agree byte for byte, or a backup made on a phone would not
 * match what the tests check.
 */
const bytes = (...xs: number[]) => Uint8Array.from(xs);
const text = (s: string) => new TextEncoder().encode(s);

describe('nobleBackend agrees with Node crypto', () => {
  const params = { N: 1024, r: 8, p: 1, dkLen: 32 };

  it('derives the same scrypt key', async () => {
    const password = text('correct horse battery staple');
    const salt = bytes(1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12, 13, 14, 15, 16);
    const a = await nobleBackend.scrypt(password, salt, params);
    const b = await nodeBackend.scrypt(password, salt, params);
    expect(Array.from(a)).toEqual(Array.from(b));
  });

  it('encrypts identically and each decrypts the other', () => {
    const key = new Uint8Array(32).map((_, i) => i * 7);
    const iv = new Uint8Array(12).map((_, i) => 255 - i);
    const aad = text('mizan-backup:v1');
    const plain = text('{"format":"mizan-backup"}');
    const sealedNoble = nobleBackend.aesGcmEncrypt(key, iv, plain, aad);
    const sealedNode = nodeBackend.aesGcmEncrypt(key, iv, plain, aad);
    expect(Array.from(sealedNoble)).toEqual(Array.from(sealedNode));
    expect(Array.from(nodeBackend.aesGcmDecrypt(key, iv, sealedNoble, aad))).toEqual(Array.from(plain));
    expect(Array.from(nobleBackend.aesGcmDecrypt(key, iv, sealedNode, aad))).toEqual(Array.from(plain));
  });

  it('rejects tampered ciphertext', () => {
    const key = new Uint8Array(32).fill(9);
    const iv = new Uint8Array(12).fill(3);
    const sealed = nobleBackend.aesGcmEncrypt(key, iv, text('secret'), new Uint8Array(0));
    sealed[0] ^= 1;
    expect(() => nobleBackend.aesGcmDecrypt(key, iv, sealed, new Uint8Array(0))).toThrow();
  });
});
