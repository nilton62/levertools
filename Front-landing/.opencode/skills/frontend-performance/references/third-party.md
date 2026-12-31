# Terceros

## Qué revisar

- Analytics y tag managers.
- Chat de soporte.
- A/B testing y feature flags.
- Widgets sociales, mapas, pagos, video.
- Scripts de marketing y píxeles.

## Regla

Ningún tercero en el critical path salvo que sea imprescindible para la tarea principal.

## Estrategias

- Cargar después de `load` o tras la primera interacción.
- `defer`/`async` y `preconnect` solo al origen necesario.
- Self-host o proxy si el tercero añade latencia.
- Cargar el SDK solo cuando el usuario abre la función.
- Usar versiones ligeras (sin jQuery, sin SDK completo).
- Revisar `document.write` y scripts que bloquean el parser.

## Medición

- Compara Lighthouse/WebPageTest con y sin el tercero.
- Revisa el coste en main thread, no solo KB.
- Mide el impacto en INP y LCP.
- Audita scripts que se cargan en todas las rutas aunque no se usen.

## Tag managers

- No conviertas el tag manager en un bundle paralelo.
- Limita etiquetas a las necesarias por entorno.
- Revisa triggers que disparan en cada scroll/click.
- Documenta qué script carga cada herramienta.

## Seguridad y privacidad

- Carga por HTTPS y desde dominios confiables.
- Revisa `integrity`/`crossorigin` cuando aplique.
- No expongas datos sensibles en query params de terceros.
- Considera consentimiento antes de cargar tracking.

## Anti-patrones

- Chat y analytics bloqueando el primer render.
- Cargar el SDK de pagos en el home.
- Múltiples librerías de A/B en la misma página.
- Píxeles duplicados por copy/paste.
- Scripts que se cargan en dev y producción sin necesidad.

## Checklist

- [ ] ¿El tercero es necesario en esta ruta?
- [ ] ¿Puede cargarse tras interacción o idle?
- [ ] ¿Se midió su impacto en LCP/INP?
- [ ] ¿Está limitado por entorno?
- [ ] ¿Hay un responsable de revisarlo?
