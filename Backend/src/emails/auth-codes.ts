function escapeHtml(value: string) {
  return value
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}

function codeEmail(input: {
  name: string;
  code: string;
  expiresInMinutes: number;
  subject: string;
  intro: string;
  action: string;
}) {
  const safeName = escapeHtml(input.name);
  const safeCode = escapeHtml(input.code);
  const text = [
    `Hola ${input.name}:`,
    "",
    `${input.intro}`,
    "",
    `Código: ${input.code}`,
    "",
    `El código expira en ${input.expiresInMinutes} minutos y solo puede usarse una vez.`,
    `${input.action}`,
    "",
    "Si no solicitaste este código, ignora este correo.",
    "",
    "Levertools",
  ].join("\n");
  const html = `<!doctype html>
<html lang="es">
<head><meta charset="utf-8" /><meta name="viewport" content="width=device-width, initial-scale=1" /></head>
<body style="margin:0;padding:32px 16px;background:#080908;color:#f4f6ee;font-family:Arial,Helvetica,sans-serif;line-height:1.55">
  <div style="max-width:520px;margin:0 auto;border:1px solid #30352e;border-radius:12px;background:#121512;padding:32px">
    <p style="margin:0 0 8px;color:#a8ada0;font-size:13px;letter-spacing:.08em;text-transform:uppercase">${escapeHtml(input.subject)}</p>
    <p style="margin:0 0 20px;font-size:16px">Hola ${safeName}:</p>
    <p style="margin:0 0 18px;font-size:15px;color:#d7dacf">${escapeHtml(input.intro)}</p>
    <div style="margin:0 0 18px;padding:16px 20px;border:1px solid #f6d66266;border-radius:8px;background:#0c0d0a;text-align:center;font-family:Consolas,Menlo,monospace;font-size:32px;font-weight:700;letter-spacing:.18em;color:#f6d662">${safeCode}</div>
    <p style="margin:0 0 10px;font-size:14px;color:#a8ada0">El código expira en ${input.expiresInMinutes} minutos y solo puede usarse una vez.</p>
    <p style="margin:0 0 18px;font-size:14px;color:#a8ada0">${escapeHtml(input.action)}</p>
    <p style="margin:24px 0 0;padding-top:16px;border-top:1px solid #30352e;font-size:12px;color:#84897c">Si no solicitaste este código, ignora este correo.</p>
    <p style="margin:8px 0 0;font-size:12px;color:#84897c">Levertools</p>
  </div>
</body>
</html>`;
  return { subject: input.subject, text, html };
}

export function verificationCodeEmail(input: { name: string; code: string; expiresInMinutes: number }) {
  return codeEmail({
    name: input.name,
    code: input.code,
    expiresInMinutes: input.expiresInMinutes,
    subject: "Tu código de verificación de Levertools",
    intro: "Usa este código para verificar tu correo y activar tu cuenta.",
    action: "Introduce el código en la pantalla de verificación.",
  });
}

export function passwordResetCodeEmail(input: { name: string; code: string; expiresInMinutes: number }) {
  return codeEmail({
    name: input.name,
    code: input.code,
    expiresInMinutes: input.expiresInMinutes,
    subject: "Código para restablecer tu contraseña",
    intro: "Recibimos una solicitud para restablecer la contraseña de tu cuenta.",
    action: "Introduce el código en la pantalla de recuperación para elegir una nueva contraseña.",
  });
}

export function emailChangeCodeEmail(input: { name: string; code: string; expiresInMinutes: number }) {
  return codeEmail({
    name: input.name,
    code: input.code,
    expiresInMinutes: input.expiresInMinutes,
    subject: "Código para cambiar tu correo en Levertools",
    intro: "Recibimos una solicitud para cambiar el correo de tu cuenta de Levertools.",
    action: "Introduce este código en Settings para confirmar el cambio antes de ingresar tu nuevo correo.",
  });
}
