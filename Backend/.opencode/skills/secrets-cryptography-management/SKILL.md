---
name: secrets-cryptography-management
description: Manage secrets, environment validation, hashing, encryption, HMAC, key rotation, and secure randomness correctly. Use when configuring environment variables, storing credentials, encrypting data at rest, generating tokens, integrating a secret manager, or reviewing cryptographic code.
---

# Secrets and Cryptography Management

## Identity and purpose

Keep secrets out of code, logs, and client bundles, and use cryptographic primitives for their intended purpose. Hashing, signing, and encryption are not interchangeable.

## Scope and responsibilities

- Environment validation, secret injection, and secret-manager integration.
- Password hashing, token hashing, API key storage, and HMAC.
- Authenticated encryption at rest, key separation, rotation, and key IDs.
- Secure randomness, TLS, certificate handling, and timing-safe comparison.
- Not owned here: session/JWT design (`authentication-session-security`), database role permissions (`database-security-integrity`), or log redaction details (`logging-monitoring-audit`).

## When to activate

- Adding any credential, API key, encryption key, or signing key.
- Reading `process.env` or introducing a `.env` file.
- Encrypting stored data or generating random tokens/IDs.
- Rotating keys, responding to a leak, or reviewing crypto code.
- Configuring CI/CD or deployment secrets.

## Engineering principles

1. **No secrets in the repo.** Not in code, tests, fixtures, Dockerfiles, CI logs, or git history.
2. **Validate at startup.** Missing or malformed configuration must fail before serving traffic.
3. **Purpose-specific keys.** Encryption, signing, HMAC, and session keys are separate and labeled.
4. **Use vetted primitives.** `node:crypto` and maintained libraries; never invent algorithms or modes.
5. **Rotate with a plan.** Support versioned keys and dual-read during migration.
6. **Least exposure.** Secrets reach only the process that needs them; never the frontend.
7. **Assume compromise is possible.** Minimize blast radius, log access, and make rotation routine.

## Detailed implementation rules

### Environment and secret injection

```ts
import { z } from "zod";

const Env = z.object({
  NODE_ENV: z.enum(["development", "test", "production"]),
  DATABASE_URL: z.string().url(),
  SESSION_SECRET: z.string().min(32),
  ENCRYPTION_KEY_B64: z.string().regex(/^[A-Za-z0-9+/]{43}=$/), // 32 bytes
  REDIS_URL: z.string().url(),
});

export const env = Env.parse(process.env);
```

- Parse once at startup; do not scatter `process.env.X!` through the codebase.
- Do not put secrets in variables prefixed `VITE_`, `NEXT_PUBLIC_`, `PUBLIC_`, or otherwise bundled into client code.
- Use the platform secret manager (AWS Secrets Manager, GCP Secret Manager, Azure Key Vault, Vault, Doppler, etc.) or encrypted orchestration secrets in production. `.env` is for local development only and must be gitignored.
- Scope secrets per service/environment; do not share production and staging credentials.
- Avoid passing secrets as CLI arguments (visible in process lists) or build args baked into images.
- Redact secret values in startup errors; report the variable name, not the value.

### Password and token hashing

- Passwords: Argon2id with tuned parameters; unique salt is embedded in the encoded hash. Load `authentication-session-security`.
- High-entropy random tokens (session, reset, API keys): store a SHA-256 (or HMAC with a server key) digest, not the raw value. No slow KDF needed for 256-bit randomness.
- Low-entropy secrets (human-chosen): use a password KDF, never a bare hash.
- Compare secrets with `crypto.timingSafeEqual` on equal-length buffers; hash both sides first when lengths differ.
- Use `crypto.randomBytes(32)` (or `randomUUID` for non-secret IDs) from a CSPRNG. Never `Math.random()`.

```ts
import { createHash, randomBytes, timingSafeEqual } from "node:crypto";

const token = randomBytes(32).toString("base64url");
const stored = createHash("sha256").update(token).digest("hex");

function safeEqual(a: string, b: string): boolean {
  const left = Buffer.from(a);
  const right = Buffer.from(b);
  return left.length === right.length && timingSafeEqual(left, right);
}
```

### Authenticated encryption

Use AES-256-GCM (or XChaCha20-Poly1305 via libsodium) when reversible encryption is required:

```ts
import { createCipheriv, createDecipheriv, randomBytes } from "node:crypto";

export function encrypt(plaintext: Buffer, key: Buffer, aad: Buffer) {
  const iv = randomBytes(12);
  const cipher = createCipheriv("aes-256-gcm", key, iv);
  cipher.setAAD(aad);
  const ciphertext = Buffer.concat([cipher.update(plaintext), cipher.final()]);
  return { iv, tag: cipher.getAuthTag(), ciphertext };
}

export function decrypt(input: { iv: Buffer; tag: Buffer; ciphertext: Buffer }, key: Buffer, aad: Buffer) {
  const decipher = createDecipheriv("aes-256-gcm", key, input.iv);
  decipher.setAAD(aad);
  decipher.setAuthTag(input.tag);
  return Buffer.concat([decipher.update(input.ciphertext), decipher.final()]);
}
```

- Never reuse an IV/nonce with the same key. 96-bit random IVs are standard for GCM; track the risk of collision at very high volumes.
- Always authenticate associated data (tenant/resource ID) to prevent ciphertext swapping.
- Store key ID, IV, tag, and ciphertext; never store the key with the data.
- GCM tags must be verified; a decryption failure is an error, not "return empty".
- For large data or many records, use envelope encryption: a KEK encrypts per-record/per-tenant DEKs; rotate the KEK without re-encrypting everything immediately.

### Hashing vs signing vs encryption

| Need | Primitive |
| --- | --- |
| Verify a password | Argon2id |
| Detect tampering / integrity | HMAC-SHA-256 or AEAD tag |
| Prove authenticity of a message to a third party | Digital signature (Ed25519/ECDSA) |
| Recover plaintext | Authenticated encryption (AES-256-GCM) |
| Look up a token without storing it | SHA-256/HMAC digest |

- HMAC is not encryption; it does not hide content.
- A signature is not encryption; it does not hide content.
- A hash is not encryption and cannot be reversed.
- Use `crypto.createHmac` with a keyed secret for webhooks/API signatures. Load `secure-webhooks-integrations`.

### Key management and rotation

- Give each key a stable ID (`enc:v1`, `hmac:2026-01`) and use it in stored records.
- Encrypt with the current key, decrypt with any active key, and re-encrypt lazily or via a background job.
- Rotate on a schedule and immediately on suspected compromise; document who can read keys.
- Keep old keys only as long as needed to decrypt/verify, then destroy them.
- Use a KMS/HSM for high-value keys where available; do not keep root keys in the same database as ciphertext.
- Separate keys by environment, purpose, and tenant where the threat model warrants.

### TLS and certificates

- Enforce TLS 1.2+ and valid certificates; never disable verification in production.
- Automate certificate renewal and monitor expiry.
- Use pinning only with a rotation plan; it can cause outages.
- Do not invent custom certificate validation.

## Security requirements

- **Never hardcode secrets.**
- **Never commit real credentials.**
- **Validate environment variables during startup.**
- **Use Argon2id for passwords.**
- **Use authenticated encryption such as AES-256-GCM when reversible encryption is required.**
- **Separate encryption keys from signing keys.**
- **Never implement custom cryptographic algorithms.**
- **Do not confuse hashing, signing, and encryption.**
- Never log secrets, full tokens, keys, or decrypted payloads.
- Rotate any secret exposed in logs, screenshots, tickets, or git history; deleting the commit is not enough.

## Correct implementation patterns

**Startup validation with safe errors**

```ts
try {
  env = Env.parse(process.env);
} catch (error) {
  console.error("Invalid environment configuration", (error as z.ZodError).issues.map(i => i.path.join(".")));
  process.exit(1);
}
```

**Encrypt with context binding**

```ts
const aad = Buffer.from(`workspace:${workspaceId}:integration:${integrationId}`);
const sealed = encrypt(Buffer.from(secret), keyring.current(), aad);
```

Binding AAD prevents moving a ciphertext to another tenant/resource.

## Anti-patterns and forbidden practices

- Secrets in `docker-compose.yml`, CI YAML, tests, or committed `.env` files.
- `VITE_*`/`NEXT_PUBLIC_*` variables containing API keys or database URLs.
- AES-ECB, static IVs, reused nonces, unauthenticated CBC, or `createCipher`.
- `Math.random()` for tokens, passwords, salts, or IDs with security impact.
- `==` comparison for secrets/tokens.
- A single key reused for sessions, encryption, HMAC, and signing.
- Rolling custom JWT, password hashing, or "encryption" using base64/XOR.
- Logging `process.env` or error objects that contain connection strings.
- Deleting a leaked secret from the latest commit without rotating it.

## Step-by-step workflow

### Phase 1 — Inspection
Inventory secrets, environment variables, key material, crypto calls, storage of ciphertext, and rotation mechanisms. Check git history and client bundles for leaks.

### Phase 2 — Threat analysis
Identify who can read each secret, what happens if it leaks, how long it is valid, and whether rotation is possible without downtime. Model insider and backup exposure.

### Phase 3 — Design
Choose the secret store, key hierarchy, algorithms, rotation schedule, and migration path. Define which data must be encrypted vs merely access-controlled.

### Phase 4 — Implementation
Add startup validation, secret-manager loading, Argon2id, AEAD with AAD, key IDs, timing-safe comparisons, and redaction.

### Phase 5 — Testing
Test missing/invalid env, encryption round-trip and tamper detection, rotation/dual-read, token hashing, and constant-time behavior. Never test with production secrets.

### Phase 6 — Audit
Run secret scanning, inspect bundles and logs, review crypto usage, and verify old keys are retired. Check CI logs and build artifacts.

### Phase 7 — Delivery
Document secret locations, rotation runbook, ownership, and incident steps. State residual risks and rotation status.

## Validation checklist

- [ ] No secret exists in source, tests, CI config, or client bundle.
- [ ] Environment is validated at startup and fails closed.
- [ ] Passwords use Argon2id; tokens are stored hashed.
- [ ] Reversible encryption uses AEAD with unique nonces and AAD.
- [ ] Keys are purpose-specific and versioned.
- [ ] Randomness comes from a CSPRNG.
- [ ] Secret comparisons are timing-safe.
- [ ] A rotation and revocation procedure exists.
- [ ] Logs and errors redact secrets.

## Testing requirements

- Startup failure tests for missing/malformed env vars.
- Encryption/decryption round-trip and tampered-ciphertext rejection.
- Key rotation dual-read tests.
- Token hash lookup and timing-safe comparison tests.
- Secret-scanning in CI (for example gitleaks/trufflehog) with no false-positive suppressions for real secrets.
- Bundle scan proving no server secrets ship to the client.

## Common mistakes

- Believing base64 is encryption.
- Using a 16-byte "AES key" or a passphrase directly as a key; derive/parse correctly.
- Reusing a GCM nonce during retries.
- Encrypting without AAD, allowing ciphertext swaps across tenants.
- Storing an API key raw because "it is already random".
- Validating only `NODE_ENV` and letting other config fail at first request.
- Rotating the key but leaving old ciphertext undecryptable.
- Committing `.env.example` with real values.

## Acceptance criteria

- Secrets are injected from a managed store and never bundled.
- Configuration fails fast and safely.
- Every cryptographic operation uses a vetted primitive for the right purpose.
- Compromise has a documented, tested rotation path.
- No secret appears in logs, errors, or client assets.

## References

- Node.js crypto docs: https://nodejs.org/api/crypto.html
- OWASP Cryptographic Storage Cheat Sheet: https://cheatsheetseries.owasp.org/cheatsheets/Cryptographic_Storage_Cheat_Sheet.html
- OWASP Secrets Management Cheat Sheet: https://cheatsheetseries.owasp.org/cheatsheets/Secrets_Management_Cheat_Sheet.html
- NIST SP 800-57 key management: https://csrc.nist.gov/pubs/sp/800/57/pt1/r5/final
- Cross-reference: `authentication-session-security`, `logging-monitoring-audit`, `secure-webhooks-integrations`, `dependency-supply-chain-security`.
