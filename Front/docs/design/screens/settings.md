# Settings

- **Ruta**: `/settings`
- **Objetivo**: administrar perfil, workspace, notificaciones, billing y seguridad.
- **Prioridad**: media.

## Layout

- PageHeader: “Settings”.
- Tabs: Perfil, Workspace, Notificaciones, Billing, Seguridad.
- Contenido `max-width: 720px`.
- Móvil: tabs scrollables, formulario en 1 columna, submit sticky al fondo.

## Tabs

### Perfil

- Nombre, email, avatar.
- Guardar cambios.
- Estado de guardado.

### Workspace

- Nombre y slug.
- Plan actual.
- Zona horaria/idioma.
- Peligro: eliminar workspace (confirmación).

### Notificaciones

- Toggles: publicaciones, errores, resumen semanal.
- Guardado inmediato o botón.

### Billing

- Placeholder de plan y facturas.
- “Gestionar plan” deshabilitado o mock.

### Seguridad

- Cambiar contraseña.
- Sesiones activas (mock).
- Cerrar todas las sesiones.
- MFA (placeholder).

## Estados

- **loading**.
- **dirty**: cambios sin guardar.
- **saving**.
- **success**: toast.
- **error**: mensaje y datos conservados.
- **sin permiso**: solo lectura para member.

## Datos mock

- Usuario owner.
- Workspace Levertools, plan pro.
- Notificaciones activas.
- Sesiones: actual y otra.

## Copy

- Título: “Settings”.
- Guardar: “Guardar cambios”.
- Error: “No pudimos guardar los cambios”.
- Peligro: “Esta acción no se puede deshacer”.

## Accesibilidad

- Tabs con roles y teclado.
- Labels visibles.
- Errores junto al campo.
- Confirmaciones con foco atrapado.

## Criterios de aceptación

- [ ] Cambiar de tab actualiza la URL.
- [ ] Guardar muestra estado.
- [ ] Formularios validan.
- [ ] Acción destructiva confirma.
- [ ] Responsive y teclado.
