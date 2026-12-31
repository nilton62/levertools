# Accesibilidad de experiencia

La accesibilidad visual (contraste, tokens, foco) se especifica en `frontend-design`. La implementación (semántica, ARIA, focus management) se hace con `react-best-practices`. Esta guía cubre la experiencia y la auditoría.

## Teclado

- Toda acción disponible con ratón debe funcionar con teclado.
- Orden de tabulación lógico, siguiendo el orden visual.
- Sin trampas de foco; los modales atrapan el foco y lo devuelven al cerrar.
- `Escape` cierra modales/menús.
- Atajos documentados y sin conflicto con el navegador.

## Foco

- Visible en todo momento.
- Al abrir un modal o cambiar de vista, mueve el foco al título o al primer control.
- Al cerrar, devuélvelo al elemento que lo abrió.
- No uses `outline: none` sin reemplazo.

## Lectores de pantalla

- Títulos jerárquicos (`h1` → `h2`) sin saltos.
- Landmarks: `header`, `nav`, `main`, `footer`.
- Formularios con label asociado y errores anunciados.
- Iconos decorativos ocultos; iconos con acción con nombre accesible.
- Contenido dinámico (toasts, errores, carga) con `aria-live` adecuado.

## Formularios

- Label visible, no solo placeholder.
- Errores junto al campo con `aria-invalid` y `aria-describedby`.
- Agrupa campos relacionados con `fieldset`/`legend`.
- No valides solo al enviar.
- Indica campos obligatorios y formatos esperados.

## Color y estado

- No comuniques estado solo con color: añade icono, texto o patrón.
- Enlaces distinguibles del texto, no solo por color.
- Gráficos con labels o tabla alternativa.

## Movimiento

- Respeta `prefers-reduced-motion`.
- Evita animaciones automáticas > 5 s.
- Nada que parpadee más de 3 veces por segundo.

## Auditoría

- [ ] Navegar toda la tarea solo con teclado.
- [ ] Revisar con un lector de pantalla (NVDA/VoiceOver) al menos el flujo principal.
- [ ] Verificar foco al abrir/cerrar modales.
- [ ] Probar formularios con errores.
- [ ] Revisar contraste con `frontend-design`.
- [ ] Probar zoom 200 % sin pérdida de contenido.

## Anti-patrones

- `div` clickeable sin rol ni teclado.
- Modal sin foco atrapado.
- Error solo rojo, sin texto.
- Placeholder como único label.
- Carrusel automático sin pausa.
