export const authCodesSql = `
CREATE TABLE IF NOT EXISTS auth_codes (
  id uuid PRIMARY KEY,
  user_id uuid NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  purpose text NOT NULL CHECK (purpose IN ('email_verification', 'password_reset')),
  code_hash text NOT NULL,
  expires_at timestamptz NOT NULL,
  consumed_at timestamptz,
  attempts integer NOT NULL DEFAULT 0 CHECK (attempts >= 0),
  max_attempts integer NOT NULL DEFAULT 5 CHECK (max_attempts BETWEEN 1 AND 10),
  provider_message_id text,
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS auth_codes_user_purpose_idx
  ON auth_codes (user_id, purpose, created_at DESC);

CREATE UNIQUE INDEX IF NOT EXISTS auth_codes_one_active_idx
  ON auth_codes (user_id, purpose)
  WHERE consumed_at IS NULL;

-- Las cuentas existentes antes de OTP se consideran verificadas para no bloquear su acceso.
UPDATE users
SET email_verified_at = created_at
WHERE email_verified_at IS NULL;
`;
