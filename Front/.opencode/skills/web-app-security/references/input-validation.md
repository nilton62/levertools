# Validación y sanitización

## Regla

El cliente valida para UX. El servidor valida por seguridad. Nunca confíes en `required`, `type=email`, `maxlength` ni en el estado de React.

## Esquemas

```ts
import { z } from "zod";

const registerSchema = z.object({
  email: z.string().email().max(254),
  password: z.string().min(12).max(128),
  name: z.string().trim().min(1).max(100),
});
```

- Valida en cliente y servidor con el mismo esquema cuando se pueda.
- Rechaza campos desconocidos (`.strict()`).
- Allowlist de valores para enums.

## Salida y XSS

- React escapa texto en JSX por defecto.
- No uses `dangerouslySetInnerHTML` con datos de usuario.
- Si necesitas HTML, sanitiza con DOMPurify y allowlist de tags/atributos.
- No construyas HTML con concatenación.
- Escapa en atributos, URLs y JSON embebido.

```tsx
import DOMPurify from "dompurify";

const clean = DOMPurify.sanitize(html, {
  ALLOWED_TAGS: ["b", "i", "em", "strong", "a", "p", "ul", "li"],
  ALLOWED_ATTR: ["href", "target", "rel"],
});
```

## URLs y redirects

- Allowlist de hosts/rutas internas.
- Bloquea `javascript:`, `data:`, `vbscript:`.
- No redirijas a parámetros sin validar.
- Codifica parámetros.

## Uploads

- Valida tamaño y tipo real (magic bytes), no solo extensión/MIME del cliente.
- Allowlist de extensiones.
- Renombra con UUID y guarda fuera del webroot.
- Sirve con `Content-Disposition` y tipo correcto.
- Escanea malware si el caso lo requiere.

## IDs y ownership

- No confíes en IDs del cliente para autorizar.
- Comprueba ownership/tenant en servidor.
- Evita IDs predecibles si son sensibles.

## Mass assignment

```ts
const allowed = {
  name: input.name,
  email: input.email,
};
await db.user.update({ where: { id }, data: allowed });
```

- Nunca pases el body completo a `update`.
- Whitelist de campos editables.

## Inyección

- SQL/NoSQL: queries parametrizadas y validación de tipos.
- No concatenes queries.
- No interpretes strings como operadores (`$gt`, etc.).
- En el frontend, no ejecutes código desde datos remotos.

## Errores

- Mensaje genérico al usuario.
- Detalle solo en logs internos sin PII.
- No devuelvas stack ni nombres de tablas.

## Checklist

- [ ] Validación server-side en todos los endpoints.
- [ ] Esquema/allowlist, no blocklist.
- [ ] XSS: sin HTML sin sanitizar.
- [ ] URLs/redirects validados.
- [ ] Uploads validados por tipo real.
- [ ] Ownership comprobado.
- [ ] Mass assignment evitado.
- [ ] Errores sin datos internos.
