import {
  createPrivateKey,
  createPublicKey,
  generateKeyPairSync,
  KeyObject,
  randomBytes,
} from 'crypto';

/**
 * T15 phase 2b (a): access tokens are signed by a key pair with a key id, never by a shared
 * secret. The API signs with one private key and checks with the public keys it still trusts;
 * a token whose key id is retired, unknown or missing is refused.
 *
 * Settings (names only; the values live in the server's environment, never in a file):
 *   JWT_SIGNING_KEY      the private key, PEM (EC P-256 → ES256, or RSA → RS256)
 *   JWT_SIGNING_KID      its key id, written into every token's header
 *   JWT_VERIFY_KEYS      JSON {"<kid>": "<public PEM>", …}: the keys still trusted. The signing
 *                        key's own public half is always trusted and need not be listed
 *   JWT_RETIRED_KIDS     comma-separated key ids that are refused even if still listed
 *
 * Rotation: add the new key as JWT_SIGNING_KEY/KID and keep the old public key in
 * JWT_VERIFY_KEYS for one access-token lifetime (JWT_ACCESS_TTL), then remove it or name it in
 * JWT_RETIRED_KIDS. Outside production with no key set, the process makes a throwaway key pair
 * at start (tests and local runs); production refuses to start without one (startup-guard.ts).
 */
export type TokenAlg = 'ES256' | 'RS256';

export interface TokenKeyRing {
  kid: string;
  alg: TokenAlg;
  privateKey: KeyObject;
  /** kid → public key, every key still trusted */
  verify: Map<string, { key: KeyObject; alg: TokenAlg }>;
  retired: Set<string>;
  ephemeral: boolean;
}

type Env = Record<string, string | undefined>;

function algOf(key: KeyObject): TokenAlg {
  if (key.asymmetricKeyType === 'ec') {
    const curve = key.asymmetricKeyDetails?.namedCurve;
    if (curve !== 'prime256v1' && curve !== 'P-256')
      throw new Error(`JWT key: EC keys must be P-256 (ES256), not ${curve}`);
    return 'ES256';
  }
  if (key.asymmetricKeyType === 'rsa') {
    const bits = key.asymmetricKeyDetails?.modulusLength ?? 0;
    if (bits < 2048) throw new Error(`JWT key: RSA keys must be 2048 bits or more, not ${bits}`);
    return 'RS256';
  }
  throw new Error(`JWT key: ${key.asymmetricKeyType} keys are not accepted (EC P-256 or RSA)`);
}

/** A PEM in an environment variable often arrives with literal "\n"; both forms are read. */
const pem = (v: string) => (v.includes('\\n') ? v.replace(/\\n/g, '\n') : v);

export function loadTokenKeys(env: Env = process.env): TokenKeyRing {
  const retired = new Set(
    (env.JWT_RETIRED_KIDS ?? '')
      .split(',')
      .map((s) => s.trim())
      .filter(Boolean),
  );
  let privateKey: KeyObject;
  let kid: string;
  let ephemeral = false;
  if (env.JWT_SIGNING_KEY) {
    if (!env.JWT_SIGNING_KID) throw new Error('JWT_SIGNING_KID must be set with JWT_SIGNING_KEY');
    privateKey = createPrivateKey(pem(env.JWT_SIGNING_KEY));
    kid = env.JWT_SIGNING_KID;
  } else {
    if (env.NODE_ENV === 'production') throw new Error('JWT_SIGNING_KEY is not set');
    privateKey = generateKeyPairSync('ec', { namedCurve: 'P-256' }).privateKey;
    kid = `ephemeral-${randomBytes(6).toString('hex')}`;
    ephemeral = true;
  }
  if (retired.has(kid)) throw new Error(`JWT_SIGNING_KID ${kid} is itself retired`);
  const alg = algOf(privateKey);
  const verify = new Map<string, { key: KeyObject; alg: TokenAlg }>();
  verify.set(kid, { key: createPublicKey(privateKey), alg });
  if (env.JWT_VERIFY_KEYS) {
    let listed: Record<string, string>;
    try {
      listed = JSON.parse(env.JWT_VERIFY_KEYS);
    } catch {
      throw new Error('JWT_VERIFY_KEYS is not JSON {"kid": "public PEM"}');
    }
    for (const [k, v] of Object.entries(listed)) {
      if (k === kid) continue;
      const key = createPublicKey(pem(v));
      verify.set(k, { key, alg: algOf(key) });
    }
  }
  return { kid, alg, privateKey, verify, retired, ephemeral };
}

/** The public key a token's header names, or a reason it is refused. */
export function keyForHeader(
  ring: TokenKeyRing,
  header: { kid?: unknown; alg?: unknown } | null | undefined,
): { key: KeyObject; alg: TokenAlg } | { refused: string } {
  const kid = typeof header?.kid === 'string' ? header.kid : null;
  if (!kid) return { refused: 'token has no key id' };
  if (ring.retired.has(kid)) return { refused: `key ${kid} is retired` };
  const k = ring.verify.get(kid);
  if (!k) return { refused: `key ${kid} is not trusted` };
  if (header?.alg !== k.alg)
    return { refused: `key ${kid} signs ${k.alg}, not ${String(header?.alg)}` };
  return k;
}

/** The ring, read once per process. */
let ring: TokenKeyRing | null = null;
export function tokenKeys(): TokenKeyRing {
  if (!ring) ring = loadTokenKeys();
  return ring;
}
/** The options every access token is signed with: this process's key, its algorithm and kid. */
export function accessSignOptions(expiresIn: string) {
  const r = tokenKeys();
  return { privateKey: r.privateKey, algorithm: r.alg, keyid: r.kid, expiresIn } as any;
}

/** Tests only: read the environment again. */
export function resetTokenKeysForTests() {
  ring = null;
}
