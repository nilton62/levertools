import { EventEmitter } from "node:events";
import { PassThrough } from "node:stream";
import request from "supertest";
import { afterAll, afterEach, beforeAll, describe, expect, it, vi } from "vitest";
import { createApp } from "../../dist/app.js";
import { loadConfig } from "../../dist/config.js";
import { analyzeFreeformArtifact } from "../../dist/modules/ai/freeform.js";

const { httpsRequestMock } = vi.hoisted(() => ({ httpsRequestMock: vi.fn() }));
vi.mock("node:https", () => ({
  request: httpsRequestMock,
  default: { request: httpsRequestMock },
}));

let ctx: any;

type SentMail = {
  to: string;
  subject: string;
  text: string;
  html?: string;
  idempotencyKey?: string;
};
let sentMails: SentMail[] = [];
let failNextMail = false;

const testMailer = {
  async send(input: SentMail) {
    if (failNextMail) {
      failNextMail = false;
      throw new Error("simulated mail failure");
    }
    sentMails.push(input);
    return { providerMessageId: `test-mail-${sentMails.length}` };
  },
};

function codeFromMail(mail: SentMail) {
  const match = /Código:\s*(\d{6})/.exec(mail.text);
  if (!match?.[1]) throw new Error(`No code found in mail: ${mail.subject}`);
  return match[1];
}

function lastCodeFor(email: string, subjectIncludes?: string) {
  const mail = [...sentMails]
    .reverse()
    .find(
      (item) =>
        item.to === email.toLowerCase() &&
        (!subjectIncludes || item.subject.toLowerCase().includes(subjectIncludes.toLowerCase())),
    );
  if (!mail) throw new Error(`No mail found for ${email}`);
  return codeFromMail(mail);
}

beforeAll(async () => {
  const config = loadConfig({
    NODE_ENV: "test",
    DB_DRIVER: "pglite",
    PGLITE_DATA_DIR: "memory://",
    SEED_DEMO: "true",
    CSRF_ENABLED: "true",
    SESSION_SECRET: "test-session-secret-change-me-32-bytes-001",
    CSRF_SECRET: "test-csrf-secret-change-me-32-bytes-0002",
    LOG_LEVEL: "silent",
    AI_PROVIDER: "mock",
    INTEGRATION_MODE: "mock",
    DOMAIN_VERIFICATION_MODE: "mock",
    PUBLISH_DRIVER: "mock",
    PUBLIC_API_URL: "http://localhost:3000",
    CLOUDFRONT_ROUTING_ENDPOINT: "d2jaddnmqjwjus.cloudfront.net",
    CLOUDFRONT_PLATFORM_DOMAIN: "levertools-sand.website",
    REDIS_URL: undefined,
  });
  ctx = await createApp(config, { mailer: testMailer });
});

afterAll(async () => {
  await ctx.close();
});

afterEach(() => {
  vi.restoreAllMocks();
  httpsRequestMock.mockReset();
  sentMails = [];
  failNextMail = false;
});

function mockReferenceHtml(html: string) {
  httpsRequestMock.mockImplementation((url: any, options: any, callback: any) => {
    const request = new EventEmitter() as any;
    request.destroy = () => undefined;
    request.end = () => {
      process.nextTick(() => {
        const response = new PassThrough() as any;
        response.statusCode = 200;
        response.headers = { "content-type": "text/html; charset=utf-8" };
        callback(response);
        response.end(html);
      });
    };
    return request;
  });
  return httpsRequestMock;
}

const referenceFixtureHtml = `<!doctype html>
<html lang="es">
<head>
  <title>Matcha Ritual Premium</title>
  <meta name="description" content="Matcha ceremonial orgánico para tu ritual diario." />
  <meta property="og:image" content="/img/og.jpg" />
  <script type="application/ld+json">
  {
    "@context": "https://schema.org",
    "@type": "Product",
    "name": "Matcha Ritual Premium",
    "brand": { "@type": "Brand", "name": "Ritual Labs" },
    "description": "Matcha ceremonial orgánico para tu ritual diario.",
    "image": ["https://cdn.example.com/product.jpg"],
    "offers": { "@type": "Offer", "price": "49", "priceCurrency": "EUR", "availability": "https://schema.org/InStock" }
  }
  </script>
</head>
<body>
  <h1>Matcha Ritual Premium</h1>
  <p>Matcha ceremonial orgánico para tu ritual diario.</p>
  <ul><li>100% orgánico</li><li>Envío rápido</li></ul>
  <a class="btn" href="/comprar">Comprar ahora</a>
  <img src="/img/hero.jpg" alt="Matcha hero" width="800" height="600" />
  <form><label>Tu nombre</label><input name="name" placeholder="Nombre" /></form>
</body>
</html>`;

let demoSession: { agent: any; csrf: string } | null = null;

async function loginAsDemo() {
  if (demoSession) return demoSession;
  const agent = request.agent(ctx.app);
  const response = await agent
    .post("/api/auth/login")
    .send({ email: "ana@levertools.test", password: "lever12345678" })
    .expect(200);
  demoSession = { agent, csrf: response.body.csrfToken as string };
  return demoSession;
}

describe("health and auth", () => {
  it("serves health", async () => {
    const response = await request(ctx.app).get("/api/health").expect(200);
    expect(response.body.status).toBe("ok");
  });

  it("logs in, restores session and rejects bad credentials", async () => {
    const { agent } = await loginAsDemo();
    const me = await agent.get("/api/auth/me").expect(200);
    expect(me.body.user.email).toBe("ana@levertools.test");
    expect(me.body.workspace.name).toBe("Levertools");
    await request(ctx.app)
      .post("/api/auth/login")
      .send({ email: "ana@levertools.test", password: "wrong-password" })
      .expect(401);
  });

  it("blocks mutations without CSRF and allows them with CSRF", async () => {
    const { agent, csrf } = await loginAsDemo();
    await agent.post("/api/funnels").send({ name: "Sin token", method: "blank" }).expect(403);
    const created = await agent
      .post("/api/funnels")
      .set("X-CSRF-Token", csrf)
      .send({ name: "Con token", method: "template" })
      .expect(201);
    expect(created.body.steps).toHaveLength(3);
    const listed = await agent.get("/api/funnels").expect(200);
    expect(listed.body.some((funnel: { id: string }) => funnel.id === created.body.id)).toBe(true);
  });
});

describe("settings", () => {
  it("changes email only after verifying the current one, keeps workspace read-only and requires current password", async () => {
    const email = "settings-flow@example.com";
    const password = "settings-password-123";
    await request(ctx.app)
      .post("/api/auth/register")
      .send({ name: "Settings Flow", email, password })
      .expect(202);
    const code = lastCodeFor(email);
    const agent = request.agent(ctx.app);
    const verified = await agent
      .post("/api/auth/verify-email")
      .send({ email, code })
      .expect(200);
    const csrf = verified.body.csrfToken as string;
    const withCsrf = { "X-CSRF-Token": csrf };

    // Perfil: solo se actualiza el nombre; el email no se acepta en este endpoint.
    const renamed = await agent
      .patch("/api/settings/profile")
      .set(withCsrf)
      .send({ name: "Settings Renamed" })
      .expect(200);
    expect(renamed.body.profile).toEqual({ name: "Settings Renamed", email });
    await agent
      .patch("/api/settings/profile")
      .set(withCsrf)
      .send({ name: "Settings Renamed", email: "otro@example.com" })
      .expect(422);

    // Workspace: edición eliminada (sigue siendo solo lectura en GET /api/settings).
    await agent
      .patch("/api/settings/workspace")
      .set(withCsrf)
      .send({ name: "W", slug: "w-slug", timezone: "Europe/Madrid", language: "es" })
      .expect(404);
    const initial = await agent.get("/api/settings").expect(200);
    expect(initial.body.workspace).toBeTruthy();

    // Cambio de correo: el código va al correo ACTUAL, no al nuevo.
    const requested = await agent
      .post("/api/settings/email/request-code")
      .set(withCsrf)
      .send({})
      .expect(202);
    expect(requested.body).toMatchObject({
      status: "code_sent",
      expiresInSeconds: 600,
      resendAfterSeconds: 60,
    });
    expect(requested.body.sentTo).toContain("@example.com");
    expect(requested.body.sentTo).not.toBe(email);
    const lastMail = sentMails[sentMails.length - 1];
    expect(lastMail?.to).toBe(email);
    expect(lastMail?.subject.toLowerCase()).toContain("cambiar tu correo");
    const emailCode = lastCodeFor(email, "cambiar tu correo");
    expect(emailCode).toMatch(/^\d{6}$/);

    // Cooldown de reenvío.
    const cooldown = await agent
      .post("/api/settings/email/request-code")
      .set(withCsrf)
      .send({})
      .expect(429);
    expect(cooldown.body.code).toBe("code_cooldown");

    // Sin código verificado no se puede cambiar el correo.
    const noToken = await agent
      .patch("/api/settings/email")
      .set(withCsrf)
      .send({ email: "settings-new@example.com", token: "a".repeat(64) })
      .expect(400);
    expect(noToken.body.code).toBe("email_change_token_invalid");

    // Código incorrecto y luego correcto (un solo uso).
    const wrongCode = emailCode === "000000" ? "000001" : "000000";
    const failed = await agent
      .post("/api/settings/email/verify-code")
      .set(withCsrf)
      .send({ code: wrongCode })
      .expect(400);
    expect(failed.body.code).toBe("invalid_email_change_code");
    const codeVerified = await agent
      .post("/api/settings/email/verify-code")
      .set(withCsrf)
      .send({ code: emailCode })
      .expect(200);
    expect(codeVerified.body.changeToken).toMatch(/^[0-9a-f]{64}$/);
    expect(codeVerified.body.expiresInSeconds).toBe(900);
    await agent
      .post("/api/settings/email/verify-code")
      .set(withCsrf)
      .send({ code: emailCode })
      .expect(400);

    // Reglas del nuevo correo: distinto del actual y no usado por otra cuenta.
    await agent
      .patch("/api/settings/email")
      .set(withCsrf)
      .send({ email, token: codeVerified.body.changeToken })
      .expect(422);
    const takenEmail = await agent
      .patch("/api/settings/email")
      .set(withCsrf)
      .send({ email: "ana@levertools.test", token: codeVerified.body.changeToken })
      .expect(409);
    expect(takenEmail.body.code).toBe("email_taken");

    const newEmail = "settings-new@example.com";
    const changed = await agent
      .patch("/api/settings/email")
      .set(withCsrf)
      .send({ email: newEmail, token: codeVerified.body.changeToken })
      .expect(200);
    expect(changed.body.profile.email).toBe(newEmail);
    const reusedToken = await agent
      .patch("/api/settings/email")
      .set(withCsrf)
      .send({ email: "settings-other@example.com", token: codeVerified.body.changeToken })
      .expect(400);
    expect(reusedToken.body.code).toBe("email_change_token_invalid");

    // La sesión y el login usan el nuevo correo.
    const me = await agent.get("/api/auth/me").expect(200);
    expect(me.body.user.email).toBe(newEmail);
    await request(ctx.app).post("/api/auth/login").send({ email, password }).expect(401);
    await request(ctx.app).post("/api/auth/login").send({ email: newEmail, password }).expect(200);

    // Contraseña: exige la actual y una nueva válida; revoca otras sesiones.
    const wrongCurrent = await agent
      .post("/api/auth/change-password")
      .set(withCsrf)
      .send({ currentPassword: "wrong-password-123", newPassword: "settings-password-456" })
      .expect(422);
    expect(wrongCurrent.body.message).toContain("contraseña actual");
    const newPassword = "settings-password-456";
    await agent
      .post("/api/auth/change-password")
      .set(withCsrf)
      .send({ currentPassword: password, newPassword })
      .expect(204);
    await request(ctx.app).post("/api/auth/login").send({ email: newEmail, password }).expect(401);
    await request(ctx.app).post("/api/auth/login").send({ email: newEmail, password: newPassword }).expect(200);
  });
});

describe("funnels and tenancy", () => {
  it("returns the seeded funnels and dashboard", async () => {
    const { agent } = await loginAsDemo();
    const funnels = await agent.get("/api/funnels").expect(200);
    expect(funnels.body.length).toBeGreaterThanOrEqual(3);
    const dashboard = await agent.get("/api/dashboard").expect(200);
    expect(dashboard.body.kpis.funnels).toBeGreaterThanOrEqual(3);
    expect(dashboard.body.revenueCents).toBeUndefined();
    expect(dashboard.body.kpis.revenueCents).toBe(0);
  });

  it("does not allow cross-tenant access", async () => {
    const { agent } = await loginAsDemo();
    const other = request.agent(ctx.app);
    const email = "otra@example.com";
    const registered = await other
      .post("/api/auth/register")
      .send({ name: "Otra Persona", email, password: "otra-password-123" })
      .expect(202);
    expect(registered.body.status).toBe("verification_required");
    expect(registered.headers["set-cookie"]).toBeUndefined();
    const code = lastCodeFor(email);
    const verified = await other
      .post("/api/auth/verify-email")
      .send({ email, code })
      .expect(200);
    expect(verified.body.workspace.name).toContain("Otra Persona");
    await other
      .get("/api/funnels/33333333-3333-4333-8333-333333333331")
      .expect(404);
    const own = await other.get("/api/funnels").expect(200);
    expect(own.body).toHaveLength(0);
    expect(agent).toBeDefined();
  });

  it("requires email OTP verification and resets password with a code", async () => {
    const email = "verify-flow@example.com";
    const password = "verify-password-123";
    const registered = await request(ctx.app)
      .post("/api/auth/register")
      .send({ name: "Verify Flow", email, password })
      .expect(202);
    expect(registered.body).toMatchObject({
      status: "verification_required",
      email,
      expiresInSeconds: 600,
      resendAfterSeconds: 60,
    });
    expect(JSON.stringify(registered.body)).not.toContain("code");
    expect(registered.headers["set-cookie"]).toBeUndefined();

    const code = lastCodeFor(email);
    expect(code).toMatch(/^\d{6}$/);
    const user = await ctx.database.db
      .selectFrom("users")
      .select(["id", "email_verified_at"])
      .where("email", "=", email)
      .executeTakeFirstOrThrow();
    expect(user.email_verified_at).toBeNull();
    const codeRow = await ctx.database.db
      .selectFrom("auth_codes")
      .select(["code_hash", "purpose", "provider_message_id", "attempts"])
      .where("user_id", "=", user.id)
      .where("purpose", "=", "email_verification")
      .executeTakeFirstOrThrow();
    expect(codeRow.code_hash).not.toBe(code);
    expect(codeRow.code_hash).toMatch(/^[0-9a-f]{64}$/);
    expect(codeRow.provider_message_id).toBe("test-mail-1");

    const blocked = await request(ctx.app)
      .post("/api/auth/login")
      .send({ email, password })
      .expect(403);
    expect(blocked.body.code).toBe("email_not_verified");
    expect(blocked.headers["set-cookie"]).toBeUndefined();
    const wrongPassword = await request(ctx.app)
      .post("/api/auth/login")
      .send({ email, password: "wrong-password-123" })
      .expect(401);
    expect(wrongPassword.body.code).toBe("invalid_credentials");

    const purposeMismatch = await request(ctx.app)
      .post("/api/auth/reset-password")
      .send({ email, code, password: "new-password-123" })
      .expect(400);
    expect(purposeMismatch.body.code).toBe("invalid_reset_code");

    const unknownVerify = await request(ctx.app)
      .post("/api/auth/verify-email")
      .send({ email: "nadie@example.com", code: "123456" })
      .expect(400);
    expect(unknownVerify.body.code).toBe("invalid_verification_code");

    const wrongCode = code === "000000" ? "000001" : "000000";
    const failedVerify = await request(ctx.app)
      .post("/api/auth/verify-email")
      .send({ email, code: wrongCode })
      .expect(400);
    expect(failedVerify.body.code).toBe("invalid_verification_code");
    const afterFailure = await ctx.database.db
      .selectFrom("auth_codes")
      .select("attempts")
      .where("user_id", "=", user.id)
      .where("purpose", "=", "email_verification")
      .executeTakeFirstOrThrow();
    expect(Number(afterFailure.attempts)).toBe(1);

    const verifyAgent = request.agent(ctx.app);
    const verified = await verifyAgent
      .post("/api/auth/verify-email")
      .send({ email, code })
      .expect(200);
    expect(verified.body.user.email).toBe(email);
    expect(verified.body.workspace.name).toContain("Verify Flow");
    expect(verified.body.csrfToken).toBeTruthy();
    expect(String(verified.headers["set-cookie"]?.[0])).toContain("HttpOnly");
    const verifiedUser = await ctx.database.db
      .selectFrom("users")
      .select("email_verified_at")
      .where("id", "=", user.id)
      .executeTakeFirstOrThrow();
    expect(verifiedUser.email_verified_at).not.toBeNull();
    const consumed = await ctx.database.db
      .selectFrom("auth_codes")
      .select("consumed_at")
      .where("user_id", "=", user.id)
      .where("purpose", "=", "email_verification")
      .executeTakeFirstOrThrow();
    expect(consumed.consumed_at).not.toBeNull();
    const alreadyVerified = await request(ctx.app)
      .post("/api/auth/verify-email")
      .send({ email, code })
      .expect(409);
    expect(alreadyVerified.body.code).toBe("email_already_verified");

    const loggedIn = await request(ctx.app)
      .post("/api/auth/login")
      .send({ email, password })
      .expect(200);
    expect(loggedIn.body.user.email).toBe(email);

    const unknownForgot = await request(ctx.app)
      .post("/api/auth/forgot-password")
      .send({ email: "nadie@example.com" })
      .expect(202);
    expect(unknownForgot.body.message).toBeTruthy();
    expect(sentMails.filter((mail) => mail.to === "nadie@example.com")).toHaveLength(0);
    const forgot = await request(ctx.app)
      .post("/api/auth/forgot-password")
      .send({ email })
      .expect(202);
    expect(forgot.body.message).toContain("código");
    const resetCode = lastCodeFor(email, "restablecer");
    expect(resetCode).toMatch(/^\d{6}$/);
    expect(resetCode).not.toBe(code);

    const wrongReset = await request(ctx.app)
      .post("/api/auth/reset-password")
      .send({ email, code: resetCode === "000000" ? "000001" : "000000", password: "new-password-123" })
      .expect(400);
    expect(wrongReset.body.code).toBe("invalid_reset_code");
    const newPassword = "verify-password-456";
    await request(ctx.app)
      .post("/api/auth/reset-password")
      .send({ email, code: resetCode, password: newPassword })
      .expect(204);
    await verifyAgent.get("/api/auth/me").expect(401);
    await request(ctx.app)
      .post("/api/auth/login")
      .send({ email, password })
      .expect(401);
    const newLogin = await request(ctx.app)
      .post("/api/auth/login")
      .send({ email, password: newPassword })
      .expect(200);
    expect(newLogin.body.user.email).toBe(email);
    const reusedReset = await request(ctx.app)
      .post("/api/auth/reset-password")
      .send({ email, code: resetCode, password: "another-password-789" })
      .expect(400);
    expect(reusedReset.body.code).toBe("invalid_reset_code");
  });

  it("invalidates previous OTP on resend, expires codes and limits attempts", async () => {
    const email = "resend-flow@example.com";
    await request(ctx.app)
      .post("/api/auth/register")
      .send({ name: "Resend Flow", email, password: "resend-password-123" })
      .expect(202);
    const firstCode = lastCodeFor(email);
    const user = await ctx.database.db
      .selectFrom("users")
      .select("id")
      .where("email", "=", email)
      .executeTakeFirstOrThrow();
    const mailsFor = () => sentMails.filter((mail) => mail.to === email);
    expect(mailsFor()).toHaveLength(1);

    await request(ctx.app).post("/api/auth/verify-email/resend").send({ email }).expect(202);
    expect(mailsFor()).toHaveLength(1);

    await ctx.database.db
      .updateTable("auth_codes")
      .set({ created_at: new Date(Date.now() - 61_000) })
      .where("user_id", "=", user.id)
      .where("purpose", "=", "email_verification")
      .execute();
    await request(ctx.app).post("/api/auth/verify-email/resend").send({ email }).expect(202);
    expect(mailsFor()).toHaveLength(2);
    const secondCode = lastCodeFor(email);
    expect(secondCode).not.toBe(firstCode);

    const oldCode = await request(ctx.app)
      .post("/api/auth/verify-email")
      .send({ email, code: firstCode })
      .expect(400);
    expect(oldCode.body.code).toBe("invalid_verification_code");

    await ctx.database.db
      .updateTable("auth_codes")
      .set({ expires_at: new Date(Date.now() - 1000) })
      .where("user_id", "=", user.id)
      .where("purpose", "=", "email_verification")
      .where("consumed_at", "is", null)
      .execute();
    const expired = await request(ctx.app)
      .post("/api/auth/verify-email")
      .send({ email, code: secondCode })
      .expect(400);
    expect(expired.body.code).toBe("invalid_verification_code");

    await ctx.database.db
      .updateTable("auth_codes")
      .set({ created_at: new Date(Date.now() - 61_000) })
      .where("user_id", "=", user.id)
      .where("purpose", "=", "email_verification")
      .execute();
    await request(ctx.app).post("/api/auth/verify-email/resend").send({ email }).expect(202);
    expect(mailsFor()).toHaveLength(3);
    const thirdCode = lastCodeFor(email);
    const wrongCode = thirdCode === "000000" ? "000001" : "000000";
    for (let attempt = 0; attempt < 5; attempt += 1) {
      await request(ctx.app)
        .post("/api/auth/verify-email")
        .send({ email, code: wrongCode })
        .expect(400);
    }
    const exhausted = await request(ctx.app)
      .post("/api/auth/verify-email")
      .send({ email, code: thirdCode })
      .expect(400);
    expect(exhausted.body.code).toBe("invalid_verification_code");
    const latest = await ctx.database.db
      .selectFrom("auth_codes")
      .select(["attempts", "consumed_at"])
      .where("user_id", "=", user.id)
      .where("purpose", "=", "email_verification")
      .orderBy("created_at", "desc")
      .limit(1)
      .executeTakeFirstOrThrow();
    expect(Number(latest.attempts)).toBe(5);
    expect(latest.consumed_at).not.toBeNull();
  });

  it("rolls back registration when the verification email cannot be sent", async () => {
    const email = "fail-mail@example.com";
    failNextMail = true;
    const failed = await request(ctx.app)
      .post("/api/auth/register")
      .send({ name: "Fail Mail", email, password: "fail-mail-password-123" })
      .expect(503);
    expect(failed.body.code).toBe("email_delivery_failed");
    const user = await ctx.database.db
      .selectFrom("users")
      .select("id")
      .where("email", "=", email)
      .executeTakeFirst();
    expect(user).toBeUndefined();
    const workspace = await ctx.database.db
      .selectFrom("workspaces")
      .select("id")
      .where("slug", "=", "fail-mail")
      .executeTakeFirst();
    expect(workspace).toBeUndefined();
    expect(sentMails.filter((mail) => mail.to === email)).toHaveLength(0);
  });
});

describe("integrations", () => {
  it("lists only Facebook Meta and Adcombo, encrypts API key and tests connection", async () => {
    const { agent, csrf } = await loginAsDemo();
    const listed = await agent.get("/api/integrations").expect(200);
    expect(listed.body).toHaveLength(2);
    expect(listed.body.map((integration: { key: string }) => integration.key).sort()).toEqual([
      "adcombo",
      "meta-pixel",
    ]);
    const meta = listed.body.find((integration: { key: string }) => integration.key === "meta-pixel");
    expect(meta.name).toBe("Facebook Meta");
    expect(meta.category).toBe("publicidad");
    const adcombo = listed.body.find((integration: { key: string }) => integration.key === "adcombo");
    expect(adcombo.name).toBe("Adcombo");
    expect(adcombo.category).toBe("cpa");

    const configured = await agent
      .put(`/api/integrations/${adcombo.id}/adcombo`)
      .set("X-CSRF-Token", csrf)
      .send({ apiKey: "test-adcombo-key-123" })
      .expect(200);
    expect(configured.body.status).toBe("connected");
    expect(configured.body.hasApiKey).toBe(true);
    expect(configured.body.offers).toEqual([]);
    expect(JSON.stringify(configured.body)).not.toContain("test-adcombo-key-123");

    const offerCreated = await agent
      .post(`/api/integrations/${adcombo.id}/adcombo/offers`)
      .set("X-CSRF-Token", csrf)
      .send({
        label: "Oferta Alemania",
        offerId: 11111,
        countryCode: "de",
        price: 29,
        currency: "eur",
        policyUrl: "https://landing.example.com/terminos",
      })
      .expect(201);
    expect(offerCreated.body.label).toBe("Oferta Alemania");
    expect(offerCreated.body.offerId).toBe(11111);
    expect(offerCreated.body.countryCode).toBe("DE");
    expect(offerCreated.body.currency).toBe("EUR");

    await agent
      .post(`/api/integrations/${adcombo.id}/adcombo/offers`)
      .set("X-CSRF-Token", csrf)
      .send({ offerId: 11111, countryCode: "DE", price: 29 })
      .expect(409);

    const offerUpdated = await agent
      .put(`/api/integrations/${adcombo.id}/adcombo/offers/${offerCreated.body.id}`)
      .set("X-CSRF-Token", csrf)
      .send({ label: "Oferta Alemania", offerId: 11111, countryCode: "DE", price: 35 })
      .expect(200);
    expect(offerUpdated.body.price).toBe(35);

    const offerToDelete = await agent
      .post(`/api/integrations/${adcombo.id}/adcombo/offers`)
      .set("X-CSRF-Token", csrf)
      .send({ offerId: 44444, countryCode: "ES", price: 19 })
      .expect(201);
    await agent
      .delete(`/api/integrations/${adcombo.id}/adcombo/offers/${offerToDelete.body.id}`)
      .set("X-CSRF-Token", csrf)
      .expect(204);

    const offers = await agent
      .get(`/api/integrations/${adcombo.id}/adcombo/offers`)
      .expect(200);
    expect(offers.body).toHaveLength(1);
    expect(offers.body[0].price).toBe(35);

    const credential = await ctx.database.db
      .selectFrom("integration_credentials")
      .selectAll()
      .where("integration_id", "=", adcombo.id)
      .executeTakeFirst();
    expect(credential).toBeTruthy();
    expect(Buffer.from(credential.ciphertext).toString("utf8")).not.toContain(
      "test-adcombo-key-123",
    );

    const fetchSpy = vi
      .spyOn(globalThis, "fetch")
      .mockResolvedValueOnce(
        new Response(JSON.stringify({ code: "error", error: "Wrong api key, go away stranger!" }), {
          status: 401,
          headers: { "content-type": "application/json" },
        }),
      );
    try {
      const invalid = await agent
        .post(`/api/integrations/${adcombo.id}/adcombo/test`)
        .set("X-CSRF-Token", csrf)
        .expect(422);
      expect(invalid.body.code).toBe("adcombo_invalid_api_key");
    } finally {
      fetchSpy.mockRestore();
    }

    const okSpy = vi.spyOn(globalThis, "fetch").mockResolvedValue(
      new Response(JSON.stringify({ code: "ok", data: [] }), {
        status: 200,
        headers: { "content-type": "application/json" },
      }),
    );
    try {
      const tested = await agent
        .post(`/api/integrations/${adcombo.id}/adcombo/test`)
        .set("X-CSRF-Token", csrf)
        .expect(200);
      expect(tested.body.ok).toBe(true);
      const calledUrl = new URL(String(okSpy.mock.calls[0]?.[0]));
      expect(calledUrl.pathname).toBe("/api/v2/order/status/");
      expect(calledUrl.searchParams.get("api_key")).toBe("test-adcombo-key-123");
    } finally {
      okSpy.mockRestore();
    }

    const disconnected = await agent
      .post(`/api/integrations/${adcombo.id}/disconnect`)
      .set("X-CSRF-Token", csrf)
      .expect(200);
    expect(disconnected.body.status).toBe("available");
    expect(disconnected.body.hasApiKey).toBe(false);
  });

  it("manages multiple Facebook Meta pixel IDs with CRUD", async () => {
    const { agent, csrf } = await loginAsDemo();
    const listed = await agent.get("/api/integrations").expect(200);
    const meta = listed.body.find(
      (integration: { key: string }) => integration.key === "meta-pixel",
    );
    expect(meta.pixels).toEqual([]);

    const created = await agent
      .post(`/api/integrations/${meta.id}/meta/pixels`)
      .set("X-CSRF-Token", csrf)
      .send({ label: "Píxel web", pixelId: "123456789012345" })
      .expect(201);
    expect(created.body.label).toBe("Píxel web");
    expect(created.body.pixelId).toBe("123456789012345");

    const connectedList = await agent.get("/api/integrations").expect(200);
    const connectedMeta = connectedList.body.find(
      (integration: { key: string }) => integration.key === "meta-pixel",
    );
    expect(connectedMeta.status).toBe("connected");

    await agent
      .post(`/api/integrations/${meta.id}/meta/pixels`)
      .set("X-CSRF-Token", csrf)
      .send({ pixelId: "123456789012345" })
      .expect(409);

    const second = await agent
      .post(`/api/integrations/${meta.id}/meta/pixels`)
      .set("X-CSRF-Token", csrf)
      .send({ label: "Píxel campañas", pixelId: "987654321098765" })
      .expect(201);

    const updated = await agent
      .put(`/api/integrations/${meta.id}/meta/pixels/${created.body.id}`)
      .set("X-CSRF-Token", csrf)
      .send({ label: "Píxel principal", pixelId: "111222333444555" })
      .expect(200);
    expect(updated.body.label).toBe("Píxel principal");
    expect(updated.body.pixelId).toBe("111222333444555");

    const pixels = await agent.get(`/api/integrations/${meta.id}/meta/pixels`).expect(200);
    expect(pixels.body).toHaveLength(2);

    await agent
      .delete(`/api/integrations/${meta.id}/meta/pixels/${second.body.id}`)
      .set("X-CSRF-Token", csrf)
      .expect(204);

    const afterDelete = await agent
      .get(`/api/integrations/${meta.id}/meta/pixels`)
      .expect(200);
    expect(afterDelete.body).toHaveLength(1);
    expect(afterDelete.body[0].pixelId).toBe("111222333444555");

    const refreshed = await agent.get("/api/integrations").expect(200);
    const refreshedMeta = refreshed.body.find(
      (integration: { key: string }) => integration.key === "meta-pixel",
    );
    expect(refreshedMeta.pixels).toHaveLength(1);

    await agent
      .delete(`/api/integrations/${meta.id}/meta/pixels/${created.body.id}`)
      .set("X-CSRF-Token", csrf)
      .expect(204);
    const emptyList = await agent.get("/api/integrations").expect(200);
    const emptyMeta = emptyList.body.find(
      (integration: { key: string }) => integration.key === "meta-pixel",
    );
    expect(emptyMeta.pixels).toHaveLength(0);
    expect(emptyMeta.status).toBe("available");
  });

  it("creates, checks duplicate, updates and syncs Adcombo orders through the public API", async () => {
    const { agent, csrf } = await loginAsDemo();
    const listed = await agent.get("/api/integrations").expect(200);
    const adcombo = listed.body.find(
      (integration: { key: string }) => integration.key === "adcombo",
    );
    await agent
      .put(`/api/integrations/${adcombo.id}/adcombo`)
      .set("X-CSRF-Token", csrf)
      .send({ apiKey: "test-adcombo-key-123" })
      .expect(200);
    const offer = await agent
      .post(`/api/integrations/${adcombo.id}/adcombo/offers`)
      .set("X-CSRF-Token", csrf)
      .send({
        label: "Oferta Alemania",
        offerId: 21777,
        countryCode: "DE",
        price: 49,
        currency: "EUR",
        variantId: "var-1",
        shipmentPrice: 5,
        policyUrl: "https://landing.example.com/terminos",
      })
      .expect(201);
    await agent
      .post(`/api/integrations/${adcombo.id}/adcombo/offers`)
      .set("X-CSRF-Token", csrf)
      .send({ label: "Oferta Francia", offerId: 33333, countryCode: "FR", price: 39 })
      .expect(201);

    const funnels = await agent.get("/api/funnels").expect(200);
    const funnel = funnels.body.find(
      (item: { status: string; steps?: unknown[] }) =>
        item.status === "published" && Array.isArray(item.steps) && item.steps.length > 0,
    );
    expect(funnel).toBeTruthy();
    const step = funnel.steps[0];

    const calls: Array<{ url: URL; init?: RequestInit }> = [];
    let createResponse: Record<string, unknown> = {
      code: "ok",
      msg: "Order saved",
      order_id: 128000041,
      is_double: false,
      warning: ["Need to add terms & conditions."],
      async_save: false,
    };
    const fetchSpy = vi
      .spyOn(globalThis, "fetch")
      .mockImplementation(async (input: RequestInfo | URL, init?: RequestInit) => {
        const url = new URL(String(input));
        calls.push({ url, init });
        const json = (body: unknown, status = 200) =>
          new Response(JSON.stringify(body), {
            status,
            headers: { "content-type": "application/json" },
          });
        if (url.pathname === "/api/v2/order/create/") {
          return json(createResponse, createResponse.code === "error" ? 400 : 200);
        }
        if (url.pathname === "/order/check_for_duplicate/") {
          return json({ is_duplicate: true });
        }
        if (url.pathname === "/api/v2/order/update/") {
          return json({ code: "ok" });
        }
        if (url.pathname === "/api/v2/order/status/") {
          return json({
            code: "ok",
            data: [
              {
                order_id: 128000041,
                status: "confirmed",
                price: 22,
                currency_code: "USD",
                click_id: "abc123",
              },
            ],
          });
        }
        return json({ code: "error", error: "not found" }, 404);
      });

    try {
      const created = await request(ctx.app)
        .post("/api/public/adcombo/orders")
        .send({
          funnelId: funnel.id,
          stepId: step.id,
          offerId: offer.body.id,
          phone: "+49 151 23456789",
          name: "John Smith",
          email: "john@example.com",
          address: "Calle 1",
          click_id: "abc123",
          utm_source: "meta",
          offer_id: 999,
          price: 1,
          ip: "203.0.113.25",
        })
        .expect(200);
      expect(created.body.ok).toBe(true);
      expect(created.body.orderId).toBe(128000041);
      expect(created.body.isDouble).toBe(false);
      expect(created.body.warnings).toEqual(["Need to add terms & conditions."]);
      expect(created.body.internalOrderId).toMatch(/^[0-9a-f-]{36}$/);

      const createCall = calls.find((call) => call.url.pathname === "/api/v2/order/create/");
      expect(createCall).toBeTruthy();
      const params = createCall!.url.searchParams;
      expect(params.get("api_key")).toBe("test-adcombo-key-123");
      expect(params.get("offer_id")).toBe("21777");
      expect(params.get("country_code")).toBe("DE");
      expect(params.get("price")).toBe("49");
      expect(params.get("currency")).toBe("EUR");
      expect(params.get("variant_id")).toBe("var-1");
      expect(params.get("shipment_price")).toBe("5");
      expect(params.get("phone")).toBe("+49 151 23456789");
      expect(params.get("name")).toBe("John Smith");
      expect(params.get("email")).toBe("john@example.com");
      expect(params.get("ext_in_id")).toBe(created.body.internalOrderId);
      expect(params.get("click_id")).toBe("abc123");
      expect(params.get("utm_source")).toBe("meta");
      expect(params.get("price")).not.toBe("1");

      const orderRow = await ctx.database.db
        .selectFrom("adcombo_orders")
        .selectAll()
        .where("id", "=", created.body.internalOrderId)
        .executeTakeFirst();
      expect(orderRow.adcombo_order_id).toBe("128000041");
      expect(orderRow.status).toBe("created");
      expect(orderRow.offer_id).toBe(offer.body.id);

      const missingOffer = await request(ctx.app)
        .post("/api/public/adcombo/orders")
        .send({
          funnelId: funnel.id,
          stepId: step.id,
          phone: "+49 151 23456789",
          name: "John Smith",
        })
        .expect(422);
      expect(missingOffer.body.code).toBe("adcombo_offer_required");

      const duplicate = await request(ctx.app)
        .post("/api/public/adcombo/check-duplicate")
        .send({
          funnelId: funnel.id,
          offerId: offer.body.id,
          phone: "+49 151 23456789",
        })
        .expect(200);
      expect(duplicate.body.isDuplicate).toBe(true);
      const duplicateCall = calls.find(
        (call) => call.url.pathname === "/order/check_for_duplicate/",
      );
      expect(duplicateCall?.init?.method).toBe("POST");
      const duplicateBody = new URLSearchParams(String(duplicateCall?.init?.body));
      expect(duplicateBody.get("api_key")).toBe("test-adcombo-key-123");
      expect(duplicateBody.get("offer_id")).toBe("21777");

      createResponse = { code: "error", error: "Error creating order: wrong_phone" };
      const failed = await request(ctx.app)
        .post("/api/public/adcombo/orders")
        .send({
          funnelId: funnel.id,
          stepId: step.id,
          offerId: offer.body.id,
          phone: "4915123456789",
          name: "John Smith",
        })
        .expect(422);
      expect(failed.body.code).toBe("adcombo_wrong_phone");
      expect(failed.body.message).toContain("teléfono");

      const updated = await request(ctx.app)
        .post(`/api/public/adcombo/orders/${created.body.internalOrderId}/update`)
        .send({
          funnelId: funnel.id,
          email: "nuevo@example.com",
          address: "Nueva 2",
          cc: { cc_city: "Berlin" },
        })
        .expect(200);
      expect(updated.body.ok).toBe(true);
      const updateCall = calls.find((call) => call.url.pathname === "/api/v2/order/update/");
      expect(updateCall?.init?.method).toBe("PUT");
      const updateBody = new URLSearchParams(String(updateCall?.init?.body));
      expect(updateBody.get("order_id")).toBe("128000041");
      expect(updateBody.get("email")).toBe("nuevo@example.com");
      expect(updateBody.get("cc_city")).toBe("Berlin");

      const synced = await agent
        .post(`/api/integrations/${adcombo.id}/adcombo/status`)
        .set("X-CSRF-Token", csrf)
        .send({ orders: ["128000041"], extraArgs: ["click_id"] })
        .expect(200);
      expect(synced.body.orders[0].status).toBe("confirmed");
      const syncedRow = await ctx.database.db
        .selectFrom("adcombo_orders")
        .selectAll()
        .where("id", "=", created.body.internalOrderId)
        .executeTakeFirst();
      expect(syncedRow.provider_status).toBe("confirmed");

      const orders = await agent
        .get(`/api/integrations/${adcombo.id}/adcombo/orders`)
        .expect(200);
      expect(orders.body.length).toBeGreaterThanOrEqual(2);
      expect(
        orders.body.some(
          (order: { adcomboOrderId?: string | null; offerLabel?: string | null }) =>
            order.adcomboOrderId === "128000041" && order.offerLabel === "Oferta Alemania",
        ),
      ).toBe(true);
      expect(
        orders.body.some(
          (order: { status: string; errorCode?: string | null }) =>
            order.status === "error" && order.errorCode === "adcombo_wrong_phone",
        ),
      ).toBe(true);
    } finally {
      fetchSpy.mockRestore();
    }
  });
});

describe("AI skills", () => {
  it("serves the skill catalog without exposing system content", async () => {
    const { agent } = await loginAsDemo();
    const catalog = await agent.get("/api/ai/skills").expect(200);
    expect(catalog.body.skills).toHaveLength(10);
    expect(catalog.body.bundles.length).toBeGreaterThanOrEqual(4);
    const craftBundle = catalog.body.bundles.find(
      (bundle: { slug: string }) => bundle.slug === "craft-premium",
    );
    expect(craftBundle.skillIds).toEqual(
      expect.arrayContaining([
        "taste-frontend",
        "impeccable-design",
        "emil-design-eng",
        "iconography-system",
      ]),
    );
    const required = catalog.body.skills.filter((skill: { required: boolean }) => skill.required);
    expect(required.map((skill: { slug: string }) => skill.slug)).toEqual(
      expect.arrayContaining(["lever-landing-composition", "landing-conversion-audit"]),
    );
    expect(catalog.body.skills[0]).not.toHaveProperty("contentMd");
    expect(catalog.body.skills[0]).not.toHaveProperty("content_md");
  });

  it("accepts bundleId and skillIds and records the selected versions", async () => {
    const { agent, csrf } = await loginAsDemo();
    const response = await agent
      .post("/api/ai/landing")
      .set("X-CSRF-Token", csrf)
      .send({
        prompt: "Landing para vender un curso de matcha con pack inicial y garant?a de 30 d?as.",
        goal: "ventas",
        tone: "cercano",
        bundleId: "editorial-premium",
        skillIds: ["funnel-landing-structure"],
      })
      .expect(200);
    expect(response.body.provider).toBe("mock");
    expect(response.body.skillsUsed.map((skill: { slug: string }) => skill.slug)).toEqual(
      expect.arrayContaining([
        "landing-art-direction",
        "sales-landing-copywriting",
        "funnel-landing-structure",
        "lever-landing-composition",
        "landing-conversion-audit",
      ]),
    );
    expect(response.body.blocks.length).toBeGreaterThan(0);
  });

  it("rejects unknown skills", async () => {
    const { agent, csrf } = await loginAsDemo();
    await agent
      .post("/api/ai/landing")
      .set("X-CSRF-Token", csrf)
      .send({
        prompt: "Landing para vender un curso de matcha con pack inicial y garant?a de 30 d?as.",
        goal: "ventas",
        tone: "cercano",
        skillIds: ["does-not-exist"],
      })
      .expect(422);
  });
});

describe("freeform landing", () => {
  it("generates freeform HTML, detects editable blocks and saves/publishes patches", async () => {
    const { agent, csrf } = await loginAsDemo();
    const generated = await agent
      .post("/api/ai/landing/freeform")
      .set("X-CSRF-Token", csrf)
      .send({
        prompt: "Landing libre para vender un curso de matcha con oferta inicial.",
        goal: "ventas",
        tone: "profesional",
        bundleId: "craft-premium",
      })
      .expect(200);
    expect(generated.body.format).toBe("freeform");
    expect(generated.body.artifact.manifest.blocks.length).toBeGreaterThan(0);
    const offerBlock = generated.body.artifact.manifest.blocks.find(
      (block: { id: string }) => block.id === "offer-1",
    );
    expect(offerBlock.anchorId).toBe("oferta");
    expect(offerBlock.fields.map((field: { kind: string }) => field.kind)).toEqual(
      expect.arrayContaining(["text", "image", "video", "form"]),
    );
    const palette = generated.body.artifact.manifest.palette;
    expect(palette.map((entry: { key: string }) => entry.key)).toEqual(
      expect.arrayContaining(["#7dd3fc", "#080b12"]),
    );
    const primaryColor = palette.find((entry: { variable?: string }) => entry.variable === "--lt-primary");
    expect(primaryColor.label).toBe("Principal");
    expect(generated.body.skillsUsed.map((skill: { slug: string }) => skill.slug)).toEqual(
      expect.arrayContaining([
        "freeform-landing-contract",
        "landing-conversion-audit",
        "taste-frontend",
        "impeccable-design",
        "emil-design-eng",
        "iconography-system",
      ]),
    );
    expect(generated.body.artifact.html).toContain("<svg");
    expect(generated.body.artifact.html).toContain('viewBox="0 0 24 24"');
    expect(generated.body.artifact.html).toContain('stroke="currentColor"');
    expect(generated.body.artifact.html).toContain('focusable="false"');

    const created = await agent
      .post("/api/funnels")
      .set("X-CSRF-Token", csrf)
      .send({ name: "Freeform test", method: "blank" })
      .expect(201);
    const funnel = created.body;
    const firstStep = funnel.steps[0];
    const patches = [
      { nodeId: "hero-1-headline", field: "text", value: "Titular libre editado" },
      {
        nodeId: "offer-1-img",
        field: "image",
        value: { src: "https://example.com/nueva-imagen.jpg", alt: "Nueva imagen" },
      },
      {
        nodeId: "offer-1-video",
        field: "video",
        value: "https://example.com/nuevo-video.mp4",
      },
      {
        nodeId: "hero-1-cta",
        field: "link",
        value: { href: "#cta-1", text: "Ir al cierre" },
      },
      { nodeId: "offer-1-form", field: "form", value: "#cta-1" },
      {
        nodeId: "__palette__",
        field: "palette",
        value: { "#7dd3fc": "#ff6600", "#080b12": "#111111" },
      },
    ];
    const updated = await agent
      .patch(`/api/funnels/${funnel.id}`)
      .set("X-CSRF-Token", csrf)
      .send({
        steps: [
          {
            ...firstStep,
            blocks: [],
            renderMode: "freeform",
            artifactId: generated.body.artifact.id,
            artifactPatches: patches,
            freeform: generated.body.artifact,
          },
        ],
      })
      .expect(200);
    expect(updated.body.steps[0].renderMode).toBe("freeform");
    expect(updated.body.steps[0].freeform.html).toContain("data-lt-block");

    const published = await agent
      .post(`/api/funnels/${funnel.id}/publish`)
      .set("X-CSRF-Token", csrf)
      .expect(200);
    const page = await request(ctx.app)
      .get(`/p/${published.body.slug}`)
      .expect(200);
    expect(page.text).toContain("Titular libre editado");
    expect(page.text).toContain('src="https://example.com/nueva-imagen.jpg"');
    expect(page.text).toContain('alt="Nueva imagen"');
    expect(page.text).toContain('src="https://example.com/nuevo-video.mp4"');
    expect(page.text).toContain('href="#cta-1"');
    expect(page.text).toContain("Ir al cierre");
    expect(page.text).toContain('action="#cta-1"');
    expect(page.text).toContain('data-lt-scroll="true"');
    expect(page.text).toContain("scrollToAnchor");
    expect(page.text).toMatch(/--lt-primary\s*:\s*#ff6600/i);
    expect(page.text).toMatch(/--lt-bg\s*:\s*#111111/i);
    expect(page.text).not.toContain("#7dd3fc");
    expect(String(page.headers["content-security-policy"])).toContain("sandbox");

    const redirectPatches = patches.map((patch) =>
      patch.nodeId === "offer-1-form"
        ? { ...patch, value: "https://example.com/gracias" }
        : patch,
    );
    await agent
      .patch(`/api/funnels/${funnel.id}`)
      .set("X-CSRF-Token", csrf)
      .send({
        steps: [
          {
            ...firstStep,
            blocks: [],
            renderMode: "freeform",
            artifactId: generated.body.artifact.id,
            artifactPatches: redirectPatches,
            freeform: generated.body.artifact,
          },
        ],
      })
      .expect(200);
    const republished = await agent
      .post(`/api/funnels/${funnel.id}/publish`)
      .set("X-CSRF-Token", csrf)
      .expect(200);
    const redirectPage = await request(ctx.app)
      .get(`/p/${republished.body.slug}`)
      .expect(200);
    expect(redirectPage.text).toContain('action="https://example.com/gracias"');
    expect(redirectPage.text).not.toMatch(/<form[^>]*data-lt-scroll/);
  });

  it("inserts, improves, duplicates, moves and deletes freeform blocks", async () => {
    const { agent, csrf } = await loginAsDemo();
    const generated = await agent
      .post("/api/ai/landing/freeform")
      .set("X-CSRF-Token", csrf)
      .send({
        prompt: "Landing libre para vender un curso de matcha con oferta inicial.",
        goal: "ventas",
        tone: "profesional",
      })
      .expect(200);
    const base = generated.body.artifact;

    const inserted = await agent
      .post("/api/ai/landing/freeform/block")
      .set("X-CSRF-Token", csrf)
      .send({
        action: "insert",
        artifactId: base.id,
        blockId: "hero-1",
        position: "after",
        prompt: "Agrega una sección de beneficios con CTA.",
        patches: [
          { nodeId: "hero-1-headline", field: "text", value: "Titular antes de insertar" },
        ],
      })
      .expect(200);
    expect(inserted.body.artifact.id).not.toBe(base.id);
    expect(inserted.body.artifact.patches).toEqual([]);
    expect(inserted.body.artifact.html).toContain("Titular antes de insertar");
    expect(inserted.body.artifact.html).toContain("Nueva sección generada con IA");
    expect(inserted.body.artifact.html).toContain("<svg");
    expect(inserted.body.artifact.css).toContain(".lt-inserted");
    const insertedId = inserted.body.blockId as string;
    expect(typeof insertedId).toBe("string");
    expect(inserted.body.artifact.manifest.blocks.map((block: { id: string }) => block.id)).toEqual([
      "hero-1",
      insertedId,
      "offer-1",
      "cta-1",
    ]);

    const improved = await agent
      .post("/api/ai/landing/freeform/block")
      .set("X-CSRF-Token", csrf)
      .send({
        action: "improve",
        artifactId: inserted.body.artifact.id,
        blockId: "offer-1",
        prompt: "Hazla más clara y directa.",
      })
      .expect(200);
    expect(improved.body.artifact.html).toContain("Sección mejorada con IA");
    expect(improved.body.artifact.html).toContain("<svg");
    expect(improved.body.artifact.css).toContain(".lt-improved");
    expect(improved.body.blockId).toBe("offer-1");
    expect(improved.body.artifact.manifest.blocks.map((block: { id: string }) => block.id)).toEqual([
      "hero-1",
      insertedId,
      "offer-1",
      "cta-1",
    ]);
    const improvedOffer = improved.body.artifact.manifest.blocks.find(
      (block: { id: string }) => block.id === "offer-1",
    );
    expect(improvedOffer.anchorId).toBe("oferta");

    const duplicated = await agent
      .post("/api/ai/landing/freeform/block")
      .set("X-CSRF-Token", csrf)
      .send({
        action: "duplicate",
        artifactId: improved.body.artifact.id,
        blockId: "hero-1",
      })
      .expect(200);
    const copyId = duplicated.body.blockId as string;
    expect(copyId).not.toBe("hero-1");
    expect(duplicated.body.artifact.manifest.blocks.map((block: { id: string }) => block.id)).toEqual([
      "hero-1",
      copyId,
      insertedId,
      "offer-1",
      "cta-1",
    ]);
    const allIds = [...duplicated.body.artifact.html.matchAll(/data-lt-id="([^"]+)"/g)].map(
      (match) => match[1],
    );
    expect(new Set(allIds).size).toBe(allIds.length);
    const copyBlock = duplicated.body.artifact.manifest.blocks.find(
      (block: { id: string }) => block.id === copyId,
    );
    expect(copyBlock.anchorId).not.toBe("hero");

    const moved = await agent
      .post("/api/ai/landing/freeform/block")
      .set("X-CSRF-Token", csrf)
      .send({
        action: "move",
        artifactId: duplicated.body.artifact.id,
        blockId: copyId,
        direction: "down",
      })
      .expect(200);
    expect(moved.body.blockId).toBe(copyId);
    expect(moved.body.artifact.manifest.blocks.map((block: { id: string }) => block.id)).toEqual([
      "hero-1",
      insertedId,
      copyId,
      "offer-1",
      "cta-1",
    ]);

    const deleted = await agent
      .post("/api/ai/landing/freeform/block")
      .set("X-CSRF-Token", csrf)
      .send({
        action: "delete",
        artifactId: moved.body.artifact.id,
        blockId: copyId,
      })
      .expect(200);
    expect(deleted.body.blockId).toBeNull();
    expect(deleted.body.artifact.manifest.blocks.map((block: { id: string }) => block.id)).toEqual([
      "hero-1",
      insertedId,
      "offer-1",
      "cta-1",
    ]);
  });

  it("preserves original inline SVG icons and sanitizes unsafe SVG markup", () => {
    const analyzed = analyzeFreeformArtifact(
      `<section data-lt-block data-lt-id="custom-1" data-lt-type="custom" id="custom">
  <svg viewBox="0 0 24 24" onload="alert(1)" data-lt-icon="leaf">
    <script>alert(1)</script>
    <foreignObject><div>x</div></foreignObject>
    <path d="M12 3c3.5 2.2 5.5 5.2 5.5 8.6A5.5 5.5 0 0 1 12 17" stroke="currentColor" />
  </svg>
</section>`,
      { title: "", description: "" },
      "",
    );
    expect(analyzed.html).toContain("<svg");
    expect(analyzed.html).toContain('data-lt-icon="leaf"');
    expect(analyzed.html).toContain("<path");
    expect(analyzed.html).toContain('focusable="false"');
    expect(analyzed.html).not.toContain("<script");
    expect(analyzed.html).not.toContain("onload");
    expect(analyzed.html).not.toContain("foreignObject");
    expect(analyzed.manifest.blocks[0]?.id).toBe("custom-1");
  });
});

describe("AI funnel generation", () => {
  it("generates a 3-step Adcombo prelanding funnel with Meta Pixel and publishes steps", async () => {
    const { agent, csrf } = await loginAsDemo();
    const integrations = await agent.get("/api/integrations").expect(200);
    const adcombo = integrations.body.find(
      (integration: { key: string }) => integration.key === "adcombo",
    );
    const meta = integrations.body.find(
      (integration: { key: string }) => integration.key === "meta-pixel",
    );
    await agent
      .put(`/api/integrations/${adcombo.id}/adcombo`)
      .set("X-CSRF-Token", csrf)
      .send({ apiKey: "test-adcombo-key-123" })
      .expect(200);
    const offer = await agent
      .post(`/api/integrations/${adcombo.id}/adcombo/offers`)
      .set("X-CSRF-Token", csrf)
      .send({
        label: "Oferta Funnel",
        offerId: 55555,
        countryCode: "DE",
        price: 59,
        currency: "EUR",
      })
      .expect(201);
    const pixel = await agent
      .post(`/api/integrations/${meta.id}/meta/pixels`)
      .set("X-CSRF-Token", csrf)
      .send({ label: "Píxel Funnel", pixelId: "123123123123123" })
      .expect(201);

    mockReferenceHtml(referenceFixtureHtml);
    const preview = await agent
      .post("/api/ai/reference/preview")
      .set("X-CSRF-Token", csrf)
      .send({
        urls: [{ url: "https://8.8.8.8/referencia", role: "landing" }],
      })
      .expect(200);
    expect(preview.body.references[0].ok).toBe(true);
    expect(preview.body.references[0].title).toBe("Matcha Ritual Premium");
    expect(preview.body.references[0].product).toMatchObject({
      name: "Matcha Ritual Premium",
      brand: "Ritual Labs",
      price: "49",
      currency: "EUR",
    });
    expect(
      preview.body.references[0].images.map((image: { url: string }) => image.url),
    ).toEqual(
      expect.arrayContaining([
        "https://cdn.example.com/product.jpg",
        "https://8.8.8.8/img/og.jpg",
        "https://8.8.8.8/img/hero.jpg",
      ]),
    );

    const blockedPreview = await agent
      .post("/api/ai/reference/preview")
      .set("X-CSRF-Token", csrf)
      .send({ urls: [{ url: "https://127.0.0.1/privado", role: "general" }] })
      .expect(200);
    expect(blockedPreview.body.references[0].ok).toBe(false);
    expect(blockedPreview.body.references[0].error).toContain("privada");

    const generated = await agent
      .post("/api/ai/funnel")
      .set("X-CSRF-Token", csrf)
      .send({
        prompt:
          "Crea un funnel completo para vender un curso de matcha con oferta inicial y garantía de 30 días.",
        goal: "ventas",
        tone: "cercano",
        name: "Funnel matcha IA",
        adcombo: {
          integrationId: adcombo.id,
          offerId: offer.body.id,
          mode: "prelanding",
        },
        metaPixelId: pixel.body.pixelId,
        references: [{ url: "https://8.8.8.8/referencia", role: "landing" }],
      })
      .expect(201);

    const funnel = generated.body.funnel;
    expect(funnel.name).toBe("Funnel matcha IA");
    expect(funnel.metaPixelId).toBe("123123123123123");
    expect(funnel.steps).toHaveLength(3);
    expect(funnel.steps.map((step: { type: string; name: string }) => `${step.type}:${step.name}`)).toEqual([
      "landing:Prelanding",
      "sales:Landing de ventas",
      "thank-you:Página de gracias",
    ]);
    for (const step of funnel.steps) {
      expect(step.renderMode).toBe("freeform");
      expect(step.freeform?.id).toBeTruthy();
    }
    expect(funnel.steps[0].freeform.html).toContain("?step=2");
    expect(funnel.steps[0].freeform.html).toContain("Matcha Ritual Premium");
    expect(funnel.steps[0].freeform.html).toContain("https://cdn.example.com/product.jpg");
    expect(funnel.steps[0].artifactPatches).toEqual(
      expect.arrayContaining([
        expect.objectContaining({
          field: "link",
          value: expect.objectContaining({ href: "?step=2" }),
        }),
      ]),
    );
    expect(funnel.steps[1].artifactPatches).toEqual(
      expect.arrayContaining([
        expect.objectContaining({
          field: "form",
          value: expect.objectContaining({
            integration: "adcombo",
            offerId: offer.body.id,
          }),
        }),
      ]),
    );
    expect(funnel.steps[1].freeform.html).toContain('name="phone"');

    const published = await agent
      .post(`/api/funnels/${funnel.id}/publish`)
      .set("X-CSRF-Token", csrf)
      .expect(200);
    const slug = published.body.slug as string;
    const stepSlugs = published.body.steps.map((step: any) => step.slug);
    expect(stepSlugs).toEqual([slug, `${slug}-paso-2`, `${slug}-paso-3`]);
    const staticStep1 = ctx.publisher.getSiteFile(funnel.siteId, "funnels", "index.html");
    expect(staticStep1.body).toContain(`href="/${slug}-paso-2/"`);
    expect(staticStep1.body).not.toContain("?step=2");
    const staticStep2 = ctx.publisher.getSiteFile(
      funnel.siteId,
      "funnels",
      `${slug}-paso-2/index.html`,
    );
    expect(staticStep2.body).toContain(`"nextStepUrl":"/${slug}-paso-3/"`);

    const prelandingPage = await request(ctx.app).get(`/p/${slug}`).expect(200);
    expect(prelandingPage.text).toContain("Antes de decidir");
    expect(prelandingPage.text).toContain("fbq('init','123123123123123')");
    expect(prelandingPage.text).toContain("https://connect.facebook.net/en_US/fbevents.js");

    const salesPage = await request(ctx.app).get(`/p/${slug}?step=2`).expect(200);
    expect(salesPage.text).toContain("Matcha Ritual Premium");
    expect(salesPage.text).toContain('data-lt-integration="adcombo"');
    expect(salesPage.text).toContain(`data-lt-adcombo-offer="${offer.body.id}"`);
    expect(salesPage.text).toContain(`action="/api/public/adcombo/orders?offer=${offer.body.id}"`);
    expect(salesPage.text).toContain('name="phone"');
    expect(salesPage.text).toContain('"nextStepUrl":"?step=3"');

    const thanksPage = await request(ctx.app).get(`/p/${slug}?step=3`).expect(200);
    expect(thanksPage.text).toContain("¡Gracias!");
    expect(thanksPage.text).toContain("fbq('init','123123123123123')");
  });
});

describe("static publishing and custom domains", () => {
  it("publishes a multi-step funnel to the mock S3 and platform tenant", async () => {
    const { agent, csrf } = await loginAsDemo();
    const created = await agent
      .post("/api/funnels")
      .set("X-CSRF-Token", csrf)
      .send({ name: "Publicacion estatica mock", method: "template" })
      .expect(201);
    const funnel = created.body;
    expect(funnel.siteId).toMatch(/^site_fun_/);

    const published = await agent
      .post(`/api/funnels/${funnel.id}/publish`)
      .set("X-CSRF-Token", csrf)
      .expect(200);
    expect(published.body.status).toBe("published");
    expect(published.body.publicUrl).toBe(
      `https://${funnel.slug}.levertools-sand.website`,
    );

    expect(funnel.steps.map((step: any) => step.slug)).toEqual([
      funnel.slug,
      `${funnel.slug}-paso-2`,
      `${funnel.slug}-paso-3`,
    ]);

    expect(funnel.steps[0].isRoot).toBe(true);
    expect(funnel.steps[1].isRoot).toBe(false);

    const publisher = ctx.publisher;
    const keys = publisher.listSiteKeys(funnel.siteId);
    expect(keys).toContain("funnels:index.html");
    expect(keys).not.toContain(`funnels:${funnel.slug}/index.html`);
    expect(keys).toContain(`funnels:${funnel.slug}-paso-2/index.html`);
    expect(keys).toContain(`funnels:${funnel.slug}-paso-3/index.html`);
    expect(keys).not.toContain("funnels:step-2/index.html");
    const cssKey = keys.find((key: string) => /^assets:assets\/app\.[a-f0-9]+\.css$/.test(key));
    const jsKey = keys.find((key: string) => /^assets:assets\/runtime\.[a-f0-9]+\.js$/.test(key));
    expect(cssKey).toBeTruthy();
    expect(jsKey).toBeTruthy();

    const notFoundPage = publisher.getSiteFile(funnel.siteId, "funnels", "404.html");
    expect(notFoundPage.body).toContain("Esta página no existe");
    expect(notFoundPage.body).not.toContain("Levertools");
    expect(notFoundPage.contentType).toBe("text/html; charset=utf-8");
    expect(publisher.getSiteFile(funnel.siteId, "assets", "404.html")).toBeTruthy();

    const indexFile = publisher.getSiteFile(funnel.siteId, "funnels", "index.html");
    expect(indexFile.body).toContain(`https://${funnel.slug}.levertools-sand.website/`);
    expect(indexFile.body).toContain('rel="canonical"');
    expect(indexFile.body).toContain("Una landing pensada para convertir");
    expect(indexFile.cacheControl).toBe("public, max-age=60");

    const step2 = publisher.getSiteFile(
      funnel.siteId,
      "funnels",
      `${funnel.slug}-paso-2/index.html`,
    );
    expect(step2.body).toContain("http://localhost:3000/api/public/leads");
    expect(step2.body).toContain("data-lt-lead-form");
    const runtimeFile = publisher.getSiteFile(
      funnel.siteId,
      "assets",
      String(jsKey).replace(/^assets:/, ""),
    );
    expect(runtimeFile.body).toContain("/api/public/events");
    expect(runtimeFile.body).toContain("/api/public/leads");

    const tenant = [...publisher.tenants.values()].find((item: any) =>
      item.domains.some((entry: any) => entry.domain === `${funnel.slug}.levertools-sand.website`),
    );
    expect(tenant).toBeTruthy();
    expect(tenant.domains.map((item: { domain: string }) => item.domain)).toEqual([
      `${funnel.slug}.levertools-sand.website`,
    ]);

    // Republicar actualiza contenido e invalida rutas HTML del tenant.
    const current = await agent.get(`/api/funnels/${funnel.id}`).expect(200);
    const payload = {
      ...current.body,
      status: undefined,
      steps: current.body.steps.map((step: any, index: number) => ({
        ...step,
        isRoot: false,
        slug: `paso${index + 1}`,
        freeform: undefined,
        blocks:
          step.order === 0
            ? [
                {
                  ...step.blocks[0],
                  props: { ...step.blocks[0].props, title: "Titular actualizado v2" },
                },
              ]
            : step.blocks,
      })),
    };
    await agent
      .patch(`/api/funnels/${funnel.id}`)
      .set("X-CSRF-Token", csrf)
      .send(payload)
      .expect(200);
    const republished = await agent
      .post(`/api/funnels/${funnel.id}/publish`)
      .set("X-CSRF-Token", csrf)
      .expect(200);
    expect(republished.body.publicUrl).toBe(
      `https://${funnel.slug}.levertools-sand.website/paso1/`,
    );
    const updatedIndex = publisher.getSiteFile(funnel.siteId, "funnels", "paso1/index.html");
    expect(updatedIndex.body).toContain("Titular actualizado v2");
    expect(updatedIndex.body).toContain(
      `https://${funnel.slug}.levertools-sand.website/paso1/`,
    );
    expect(publisher.getSiteFile(funnel.siteId, "funnels", "paso2/index.html")).toBeTruthy();
    expect(publisher.getSiteFile(funnel.siteId, "funnels", "paso3/index.html")).toBeTruthy();
    const republishedKeys = publisher.listSiteKeys(funnel.siteId);
    expect(republishedKeys).not.toContain(`funnels:${funnel.slug}-paso-2/index.html`);
    expect(republishedKeys).not.toContain("funnels:index.html");
    const invalidations = publisher.invalidations.get(tenant.id) ?? [];
    expect(invalidations.some((paths: string[]) => paths.includes("/paso2/index.html"))).toBe(
      true,
    );

    // Puede ser principal cualquier paso, no solo el primero.
    const reroot = await agent.get(`/api/funnels/${funnel.id}`).expect(200);
    await agent
      .patch(`/api/funnels/${funnel.id}`)
      .set("X-CSRF-Token", csrf)
      .send({
        steps: reroot.body.steps.map((step: any, index: number) => ({
          ...step,
          isRoot: index === 1,
          freeform: undefined,
        })),
      })
      .expect(200);
    const rerooted = await agent
      .post(`/api/funnels/${funnel.id}/publish`)
      .set("X-CSRF-Token", csrf)
      .expect(200);
    expect(rerooted.body.publicUrl).toBe(`https://${funnel.slug}.levertools-sand.website`);
    const rootPage = publisher.getSiteFile(funnel.siteId, "funnels", "index.html");
    expect(rootPage.body).toContain("Recibe novedades");
    expect(rootPage.body).toContain(
      `https://${funnel.slug}.levertools-sand.website/`,
    );
    expect(publisher.getSiteFile(funnel.siteId, "funnels", "paso1/index.html")).toBeTruthy();
  });

  it("connects, verifies, publishes and deletes a custom domain with apex redirect", async () => {
    const { agent, csrf } = await loginAsDemo();
    const created = await agent
      .post("/api/domains")
      .set("X-CSRF-Token", csrf)
      .send({ hostname: "https://Cliente-Ejemplo.com/landing", redirectApex: true })
      .expect(201);
    const domain = created.body;
    expect(domain.hostname).toBe("www.cliente-ejemplo.com");
    expect(domain.redirectHostname).toBe("cliente-ejemplo.com");
    expect(domain.status).toBe("pending");
    expect(domain.siteId).toMatch(/^site_dom_/);
    expect(domain.dnsRecords).toEqual(
      expect.arrayContaining([
        expect.objectContaining({
          type: "CNAME",
          name: "www",
          value: "d2jaddnmqjwjus.cloudfront.net",
        }),
        expect.objectContaining({
          type: "ALIAS",
          name: "@",
          value: "d2jaddnmqjwjus.cloudfront.net",
        }),
        expect.objectContaining({
          type: "TXT",
          name: "_cf-challenge",
          fqdn: "_cf-challenge.cliente-ejemplo.com",
          value: "d2jaddnmqjwjus.cloudfront.net",
        }),
        expect.objectContaining({
          type: "TXT",
          name: "_levertools",
          fqdn: "_levertools.cliente-ejemplo.com",
        }),
      ]),
    );

    await agent
      .post("/api/domains")
      .set("X-CSRF-Token", csrf)
      .send({ hostname: "www.cliente-ejemplo.com" })
      .expect(409);
    await agent
      .post("/api/domains")
      .set("X-CSRF-Token", csrf)
      .send({ hostname: "sub.dominio-cliente.com" })
      .expect(422);
    await agent
      .post("/api/domains")
      .set("X-CSRF-Token", csrf)
      .send({ hostname: "malo.levertools-sand.website" })
      .expect(422);

    const verified = await agent
      .post(`/api/domains/${domain.id}/verify`)
      .set("X-CSRF-Token", csrf)
      .expect(200);
    expect(verified.body.status).toBe("active");
    expect(verified.body.verifiedAt).toBeTruthy();
    const publisher = ctx.publisher;
    const domainTenant = [...publisher.tenants.values()].find((tenant: any) =>
      tenant.domains.some((item: any) => item.domain === "www.cliente-ejemplo.com"),
    );
    expect(domainTenant).toBeTruthy();
    expect(domainTenant.domains.map((item: any) => item.domain).sort()).toEqual([
      "cliente-ejemplo.com",
      "www.cliente-ejemplo.com",
    ]);

    const funnelCreated = await agent
      .post("/api/funnels")
      .set("X-CSRF-Token", csrf)
      .send({ name: "Funnel dominio cliente", method: "blank" })
      .expect(201);
    const funnel = funnelCreated.body;
    await agent
      .patch(`/api/funnels/${funnel.id}`)
      .set("X-CSRF-Token", csrf)
      .send({ domainId: domain.id })
      .expect(200);
    const second = await agent
      .post("/api/funnels")
      .set("X-CSRF-Token", csrf)
      .send({ name: "Funnel segundo dominio", method: "blank" })
      .expect(201);
    await agent
      .patch(`/api/funnels/${second.body.id}`)
      .set("X-CSRF-Token", csrf)
      .send({ domainId: domain.id })
      .expect(200);

    const published = await agent
      .post(`/api/funnels/${funnel.id}/publish`)
      .set("X-CSRF-Token", csrf)
      .expect(200);
    expect(published.body.publicUrl).toBe("https://www.cliente-ejemplo.com/");
    const domainIndex = publisher.getSiteFile(domain.siteId, "funnels", "index.html");
    expect(domainIndex.body).toContain("https://www.cliente-ejemplo.com/");
    expect(domainIndex.body).toContain("Una landing pensada para convertir");

    // Ya hay un paso principal en el dominio: otro funnel no puede publicar otro root.
    const rootConflictPublish = await agent
      .post(`/api/funnels/${second.body.id}/publish`)
      .set("X-CSRF-Token", csrf)
      .expect(409);
    expect(rootConflictPublish.body.code).toBe("root_step_conflict");

    const secondCurrent = await agent.get(`/api/funnels/${second.body.id}`).expect(200);
    await agent
      .patch(`/api/funnels/${second.body.id}`)
      .set("X-CSRF-Token", csrf)
      .send({
        steps: secondCurrent.body.steps.map((step: any) => ({
          ...step,
          isRoot: false,
          slug: "paso-segundo",
          freeform: undefined,
        })),
      })
      .expect(200);
    const publishedSecond = await agent
      .post(`/api/funnels/${second.body.id}/publish`)
      .set("X-CSRF-Token", csrf)
      .expect(200);
    expect(publishedSecond.body.publicUrl).toBe(
      "https://www.cliente-ejemplo.com/paso-segundo/",
    );
    const secondIndex = publisher.getSiteFile(
      domain.siteId,
      "funnels",
      "paso-segundo/index.html",
    );
    expect(secondIndex.body).toContain("https://www.cliente-ejemplo.com/paso-segundo/");

    await agent
      .delete(`/api/domains/${domain.id}`)
      .set("X-CSRF-Token", csrf)
      .expect(204);
    expect(publisher.tenants.has(domainTenant.id)).toBe(false);
    expect(publisher.listSiteKeys(domain.siteId)).toEqual([]);
    const funnelAfter = await agent.get(`/api/funnels/${funnel.id}`).expect(200);
    expect(funnelAfter.body.status).toBe("published");
    expect(funnelAfter.body.domainId).toBeUndefined();
    expect(funnelAfter.body.publicUrl).toBe(
      `https://${funnel.slug}.levertools-sand.website`,
    );
    expect(publisher.getSiteFile(funnel.siteId, "funnels", "index.html")).toBeTruthy();
    const secondAfter = await agent.get(`/api/funnels/${second.body.id}`).expect(200);
    expect(secondAfter.body.status).toBe("published");
    expect(secondAfter.body.publicUrl).toBe(
      `https://${second.body.slug}.levertools-sand.website/paso-segundo/`,
    );
    expect(
      publisher.getSiteFile(second.body.siteId, "funnels", "paso-segundo/index.html"),
    ).toBeTruthy();
    const autoTenant = [...publisher.tenants.values()].find((item: any) =>
      item.domains.some(
        (entry: any) => entry.domain === `${funnel.slug}.levertools-sand.website`,
      ),
    );
    expect(autoTenant).toBeTruthy();
  });

  it("creates a platform subdomain and publishes a funnel on it", async () => {
    const { agent, csrf } = await loginAsDemo();
    const created = await agent
      .post("/api/domains")
      .set("X-CSRF-Token", csrf)
      .send({ hostname: "promo-lanzamiento", domainType: "platform" })
      .expect(201);
    const domain = created.body;
    expect(domain.hostname).toBe("promo-lanzamiento.levertools-sand.website");
    expect(domain.domainType).toBe("platform");
    expect(domain.status).toBe("active");
    expect(domain.dnsRecords).toEqual([]);
    expect(domain.siteId).toMatch(/^site_dom_/);

    await agent
      .post("/api/domains")
      .set("X-CSRF-Token", csrf)
      .send({ hostname: "promo-lanzamiento", domainType: "platform" })
      .expect(409);
    await agent
      .post("/api/domains")
      .set("X-CSRF-Token", csrf)
      .send({ hostname: "www", domainType: "platform" })
      .expect(422);

    const verified = await agent
      .post(`/api/domains/${domain.id}/verify`)
      .set("X-CSRF-Token", csrf)
      .expect(200);
    expect(verified.body.status).toBe("active");

    // El slug de un funnel nuevo evita colisionar con el subdominio de plataforma existente.
    const colliding = await agent
      .post("/api/funnels")
      .set("X-CSRF-Token", csrf)
      .send({ name: "Promo Lanzamiento", method: "blank" })
      .expect(201);
    expect(colliding.body.slug).not.toBe("promo-lanzamiento");

    const funnelCreated = await agent
      .post("/api/funnels")
      .set("X-CSRF-Token", csrf)
      .send({ name: "Funnel subdominio plataforma", method: "template" })
      .expect(201);
    const funnel = funnelCreated.body;
    await agent
      .patch(`/api/funnels/${funnel.id}`)
      .set("X-CSRF-Token", csrf)
      .send({ domainId: domain.id })
      .expect(200);
    const published = await agent
      .post(`/api/funnels/${funnel.id}/publish`)
      .set("X-CSRF-Token", csrf)
      .expect(200);
    expect(published.body.publicUrl).toBe(
      "https://promo-lanzamiento.levertools-sand.website/",
    );
    const publisher = ctx.publisher;
    const indexFile = publisher.getSiteFile(domain.siteId, "funnels", "index.html");
    expect(indexFile.body).toContain("https://promo-lanzamiento.levertools-sand.website/");
    expect(indexFile.body).toContain("Una landing pensada para convertir");
    const secondFunnel = await agent
      .post("/api/funnels")
      .set("X-CSRF-Token", csrf)
      .send({ name: "Segundo funnel subdominio plataforma", method: "blank" })
      .expect(201);
    await agent
      .patch(`/api/funnels/${secondFunnel.body.id}`)
      .set("X-CSRF-Token", csrf)
      .send({ domainId: domain.id })
      .expect(200);
    const secondRootConflict = await agent
      .post(`/api/funnels/${secondFunnel.body.id}/publish`)
      .set("X-CSRF-Token", csrf)
      .expect(409);
    expect(secondRootConflict.body.code).toBe("root_step_conflict");
    const secondCurrent = await agent.get(`/api/funnels/${secondFunnel.body.id}`).expect(200);
    await agent
      .patch(`/api/funnels/${secondFunnel.body.id}`)
      .set("X-CSRF-Token", csrf)
      .send({
        steps: secondCurrent.body.steps.map((step: any) => ({
          ...step,
          isRoot: false,
          slug: `${funnel.slug}-paso-2`,
          freeform: undefined,
        })),
      })
      .expect(200);
    const secondSlugConflict = await agent
      .post(`/api/funnels/${secondFunnel.body.id}/publish`)
      .set("X-CSRF-Token", csrf)
      .expect(409);
    expect(secondSlugConflict.body.code).toBe("step_slug_conflict");
    await agent
      .patch(`/api/funnels/${secondFunnel.body.id}`)
      .set("X-CSRF-Token", csrf)
      .send({
        steps: secondCurrent.body.steps.map((step: any) => ({
          ...step,
          isRoot: false,
          slug: "paso-segundo",
          freeform: undefined,
        })),
      })
      .expect(200);
    const publishedSecond = await agent
      .post(`/api/funnels/${secondFunnel.body.id}/publish`)
      .set("X-CSRF-Token", csrf)
      .expect(200);
    expect(publishedSecond.body.publicUrl).toBe(
      "https://promo-lanzamiento.levertools-sand.website/paso-segundo/",
    );
    expect(
      publisher.getSiteFile(
        domain.siteId,
        "funnels",
        "paso-segundo/index.html",
      ),
    ).toBeTruthy();
    const tenant = [...publisher.tenants.values()].find((item: any) =>
      item.domains.some((entry: any) => entry.domain === "promo-lanzamiento.levertools-sand.website"),
    );
    expect(tenant).toBeTruthy();

    await agent
      .delete(`/api/domains/${domain.id}`)
      .set("X-CSRF-Token", csrf)
      .expect(204);
    expect(publisher.listSiteKeys(domain.siteId)).toEqual([]);
    expect(publisher.tenants.has(tenant.id)).toBe(false);
    const funnelAfter = await agent.get(`/api/funnels/${funnel.id}`).expect(200);
    expect(funnelAfter.body.status).toBe("published");
    expect(funnelAfter.body.domainId).toBeUndefined();
    expect(funnelAfter.body.publicUrl).toBe(
      `https://${funnel.slug}.levertools-sand.website`,
    );
    expect(publisher.getSiteFile(funnel.siteId, "funnels", "index.html")).toBeTruthy();
    const secondAfter = await agent.get(`/api/funnels/${secondFunnel.body.id}`).expect(200);
    expect(secondAfter.body.status).toBe("published");
    expect(secondAfter.body.publicUrl).toBe(
      `https://${secondFunnel.body.slug}.levertools-sand.website/paso-segundo/`,
    );
    expect(
      publisher.getSiteFile(
        secondFunnel.body.siteId,
        "funnels",
        "paso-segundo/index.html",
      ),
    ).toBeTruthy();
  });

  it("supports domains without apex redirect and only creates the www tenant", async () => {
    const { agent, csrf } = await loginAsDemo();
    const created = await agent
      .post("/api/domains")
      .set("X-CSRF-Token", csrf)
      .send({ hostname: "www.sin-apex-demo.com", redirectApex: false })
      .expect(201);
    const domain = created.body;
    expect(domain.redirectApex).toBe(false);
    expect(
      domain.dnsRecords.some((record: { type: string; name: string }) => record.type === "ALIAS"),
    ).toBe(false);
    expect(
      domain.dnsRecords.some((record: { name: string }) => record.name === "_cf-challenge"),
    ).toBe(false);
    const verified = await agent
      .post(`/api/domains/${domain.id}/verify`)
      .set("X-CSRF-Token", csrf)
      .expect(200);
    expect(verified.body.status).toBe("active");
    const tenant = [...ctx.publisher.tenants.values()].find((item: any) =>
      item.domains.some((entry: any) => entry.domain === "www.sin-apex-demo.com"),
    );
    expect(tenant.domains.map((item: any) => item.domain)).toEqual(["www.sin-apex-demo.com"]);
    await agent
      .delete(`/api/domains/${domain.id}`)
      .set("X-CSRF-Token", csrf)
      .expect(204);
  });
});

describe("public delivery", () => {
  it("serves a published page and captures a lead", async () => {
    const page = await request(ctx.app).get("/p/funnels-10-matcha").expect(200);
    expect(page.text).toContain("Descubre el matcha");
    const { agent } = await loginAsDemo();
    const funnel = await agent
      .get("/api/funnels/33333333-3333-4333-8333-333333333332")
      .expect(200);
    const lead = await request(ctx.app)
      .post("/api/public/leads")
      .send({
        funnelId: funnel.body.id,
        stepId: funnel.body.steps[1].id,
        email: "lead@example.com",
        consent: true,
      })
      .expect(201);
    expect(lead.body.id).toMatch(/^[0-9a-f-]{36}$/);
  });
});
