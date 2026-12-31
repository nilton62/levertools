---
name: UI/UX Design
description: Diseña experiencias SaaS claras con arquitectura de información, navegación intuitiva, flujos de trabajo eficientes, microcopy y accesibilidad. Úsala para definir pantallas, recorridos, menús, onboarding, formularios y auditorías de usabilidad.
---

# UI/UX Design

Guía para diseñar la experiencia de producto: qué pantallas existen, cómo se navega, qué pasos sigue el usuario y cómo se recupera de errores. No define estética ni implementación.

## Cuándo usar

- Definir arquitectura de información, menús y navegación.
- Diseñar flujos de trabajo, onboarding y formularios multi-paso.
- Auditar usabilidad, accesibilidad de experiencia y microcopy.
- No la uses para elegir colores/tokens (usa `frontend-design`) ni para implementar componentes (usa `react-best-practices`).
- Para restricciones de seguridad en auth, sesiones y validación, usa `web-app-security`.

## Principios

- Claridad antes que densidad: una tarea principal por pantalla.
- Reconocer antes que recordar: opciones visibles y contexto persistente.
- Prevención de errores antes que mensajes de error.
- Feedback inmediato y estados explícitos.
- Consistencia: mismos patrones para mismas acciones.
- Divulgación progresiva: lo avanzado, bajo demanda.
- Menos pasos, no más: cada campo y clic debe justificarse.

## Descubrimiento

Antes de dibujar pantallas:

1. Job story: “Cuando [situación], quiero [motivación], para [resultado]”.
2. Usuario y contexto: rol, frecuencia, experiencia, dispositivo.
3. Tarea principal y métrica de éxito (task success, tiempo, pasos).
4. Restricciones: negocio, datos, permisos, técnico.

Si existen bocetos en `docs/design/`, lee el README y el boceto del flujo antes de proponer pantallas; úsalos como input y valida con esta guía.

## Arquitectura de información

- Agrupa por tareas del usuario, no por áreas internas.
- Sitemap de 2–3 niveles; evita profundidad mayor a 3.
- Etiquetas con el vocabulario del usuario, no jerga interna.
- URLs/deep links estables para cada vista clave.

Detalle en `references/information-architecture.md`.

## Navegación

- Modelo global (sidebar/topbar) + local (tabs/subnav) + contextual (breadcrumbs, acciones).
- Estado activo siempre visible; el usuario debe saber dónde está.
- Máximo 7 ± 2 ítems por nivel; agrupa el resto.
- Búsqueda para catálogos grandes; filtros persistentes.
- En móvil, la navegación primaria debe ser alcanzable; el patrón responsive se define en `responsive-design`.

Detalle en `references/navigation.md`.

## Flujos de trabajo

- Define camino feliz + edge cases + errores + recuperación.
- Reduce pasos: elimina lo que se pueda inferir o pedir después.
- Divulgación progresiva en formularios largos.
- Onboarding orientado a la primera tarea valiosa, no a un tour.
- Acciones destructivas: confirmación solo si es irreversible; si no, undo.

Detalle y plantilla en `references/user-flows.md` y `assets/flow-template.md`.

## Estados

Cada pantalla y componente debe definir:

- `empty`, `loading`, `error`, `success`, `sin permiso`.
- Mensajes accionables, no solo “algo salió mal”.
- Skeletons para carga inicial; spinners para acciones puntuales.
- Deshabilitado con motivo visible.

Usa `assets/screen-state-matrix.md` para detectar huecos. La transición visual entre estados se define en `microinteractions`.

## UX writing

- Verbos de acción en botones: “Guardar cambios”, no “Aceptar”.
- Errores que digan qué pasó y cómo resolverlo.
- Empty states que expliquen el siguiente paso.
- Tono directo, sin culpar al usuario.

Detalle en `references/ux-writing.md`.

## Accesibilidad de experiencia

- Orden de foco lógico y navegación completa por teclado.
- No depender solo del color para estados.
- Formularios con labels visibles y errores junto al campo.
- Contenido dinámico anunciado (toasts, errores, carga).
- Movimiento y `prefers-reduced-motion`: ver `microinteractions`.

El contraste visual y los specs de foco se definen en `frontend-design`. La semántica/ARIA se implementa con `react-best-practices`.

Detalle en `references/accessibility.md`.

## Validación

- Usability test moderado con 5 usuarios por tarea.
- Métricas: task success, tiempo, errores, pasos.
- SUS para satisfacción percibida.
- Analytics para embudos; A/B solo con hipótesis y muestra suficiente.
- No valides solo con opiniones del equipo.

## Anti-patrones

- Menús profundos o inconsistentes entre secciones.
- Jerga interna en labels.
- Pasos y campos que no cambian la decisión del usuario.
- Confirmaciones para todo o acciones destructivas sin protección.
- Estados faltantes o mensajes genéricos.
- Onboarding que explica la UI en vez de llevar a la primera acción.

## Flujo de trabajo

1. Definir job story y métrica.
2. Mapear flujo y estados (`assets/flow-template.md`).
3. Definir IA y navegación.
4. Escribir copy y errores.
5. Revisar `references/ux-checklist.md`.
6. Validar con usuarios o datos.

## Referencias

- `references/information-architecture.md`
- `references/navigation.md`
- `references/user-flows.md`
- `references/usability-heuristics.md`
- `references/ux-writing.md`
- `references/accessibility.md`
- `references/ux-checklist.md`
- `assets/flow-template.md`
- `assets/screen-state-matrix.md`
