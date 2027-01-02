export const emailChangeSql = `
-- Cambio de correo desde Settings: codigo OTP al correo actual + prueba de un solo uso
-- emitida tras verificar el codigo (email_change_verified).
ALTER TABLE auth_codes DROP CONSTRAINT IF EXISTS auth_codes_purpose_check;
ALTER TABLE auth_codes ADD CONSTRAINT auth_codes_purpose_check
  CHECK (purpose IN ('email_verification', 'password_reset', 'email_change', 'email_change_verified'));
`;
