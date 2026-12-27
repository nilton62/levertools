# Checklist UX — previa a entregar

## Tarea y flujo

- [ ] Existe una job story y una métrica de éxito.
- [ ] El camino feliz tiene los pasos mínimos.
- [ ] Están cubiertas las ramas, permisos y errores.
- [ ] El usuario puede volver sin perder datos.
- [ ] Hay un estado final claro y un siguiente paso.
- [ ] No hay callejones sin salida.

## Arquitectura y navegación

- [ ] El menú está agrupado por tareas, no por áreas internas.
- [ ] Máximo 3 niveles de profundidad.
- [ ] Máximo 7 ± 2 ítems por nivel.
- [ ] El estado activo se distingue sin depender solo del color.
- [ ] El título de página coincide con el label de navegación.
- [ ] “Atrás” se comporta como el usuario espera.
- [ ] Los filtros/tabs importantes tienen deep link.

## Estados

- [ ] Empty state explica qué es y qué hacer.
- [ ] Loading no rompe el layout (skeleton o altura reservada).
- [ ] Error dice qué pasó y cómo resolverlo.
- [ ] Success confirma sin interrumpir.
- [ ] Sin permiso explica cómo solicitar acceso.
- [ ] Deshabilitado muestra el motivo.

## Formularios

- [ ] Labels visibles; no solo placeholder.
- [ ] Errores junto al campo y accionables.
- [ ] Validación temprana sin ser molesta.
- [ ] Datos conservados ante error.
- [ ] Un objetivo por paso en flujos largos.
- [ ] Progreso visible en multi-paso.

## Copy

- [ ] Botones con verbos específicos.
- [ ] Sin jerga interna ni códigos de error crudos.
- [ ] Empty states con CTA.
- [ ] Confirmaciones explican la consecuencia.
- [ ] Tono consistente.

## Accesibilidad

- [ ] Tarea completa solo con teclado.
- [ ] Foco visible y lógico.
- [ ] Modales atrapan y devuelven el foco.
- [ ] Formularios anuncian labels y errores.
- [ ] Estados no dependen solo del color.
- [ ] `prefers-reduced-motion` respetado.

## Validación

- [ ] Probado con 5 usuarios o datos reales.
- [ ] Se midió task success y tiempo.
- [ ] Se identificaron puntos de abandono.
- [ ] Los cambios se validaron después de iterar.
