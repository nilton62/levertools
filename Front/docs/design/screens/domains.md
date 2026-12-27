# Domains

- **Ruta**: `/domains`
- **Objetivo**: conectar y verificar dominios propios para publicar funnels.
- **Prioridad**: media.

## Layout

- PageHeader: “Domains” + CTA “Conectar dominio”.
- Tabla/lista de dominios.
- Modal o página de instrucciones DNS.
- Estado vacío con explicación.

## Columnas

- Dominio.
- Estado: pending, verifying, active, error.
- Principal (sí/no).
- Última verificación.
- Acciones: verificar, marcar principal, eliminar.

## Flujo de conexión

1. Usuario escribe `app.sudominio.com`.
2. Se muestran registros DNS (CNAME/A).
3. Usuario copia los valores.
4. “Verificar” simula la comprobación.
5. Éxito → estado active; error → instrucciones y reintento.

## Estados

- **loading**.
- **empty**: “Aún no tienes dominios” + CTA.
- **verifying**: spinner y mensaje.
- **error**: DNS no encontrado, con pasos.
- **success**: dominio activo.
- **principal**: solo uno por workspace.

## Datos mock

- `app.levertools.com` activo y principal.
- `go.cliente.com` pendiente.
- Un dominio con error de verificación.

## Copy

- Título: “Domains”.
- CTA: “Conectar dominio”.
- Empty: “Conecta un dominio para publicar con tu marca”.
- Error DNS: “No encontramos el registro. Revisa el CNAME y vuelve a intentar”.

## Accesibilidad

- Instrucciones DNS copiables con botón y feedback.
- Tabla con estado textual, no solo color.
- Confirmación al eliminar dominio.

## Criterios de aceptación

- [ ] Se puede agregar un dominio mock.
- [ ] Se muestran instrucciones DNS.
- [ ] Verificar cambia el estado.
- [ ] Solo un dominio principal.
- [ ] Empty y error cubiertos.
