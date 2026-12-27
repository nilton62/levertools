# Cobertura y CI

## Cobertura

- Es una señal, no un objetivo.
- Prioriza módulos críticos y líneas cambiadas.
- 100 % con tests frágiles es peor que 70 % con tests útiles.
- Revisa qué queda sin cubrir y por qué.

## Thresholds

- Global bajo y no bloqueante al inicio.
- Sube por módulo crítico (pagos, auth, billing).
- Changed-lines coverage en PR si el equipo lo soporta.
- Documenta excepciones.

## Suite rápida

- Unit/component en cada commit.
- Integration en pre-push/CI.
- E2E en CI y antes de release.
- No ejecutes E2E en cada guardado.

## CI

Pipeline mínimo:

1. Lint.
2. Typecheck.
3. Unit/component.
4. Integration.
5. E2E (en preview o servidor de test).
6. Build.

- Cachea dependencias.
- Sharding si E2E crece.
- Artefactos en fallo: trace, screenshot, reporte.
- Timeout y retries acotados.

## Reportes

- Salida legible en CI.
- Enlace al trace/screenshot.
- Cobertura como artefacto.
- No ocultes fallos con `|| true`.

## Gates

- Bloquea lint/typecheck/tests rotos.
- No bloquees por cobertura global si no se acordó.
- Un flaky debe tener dueño.
- Revisa el tiempo de la suite; si duele, se ignora.

## Local

- Comandos claros en README/package.json.
- Watch mode para desarrollo.
- Un comando para el test puntual.
- No obligues a levantar todo para un unit test.

## Anti-patrones

- Cobertura como única métrica.
- Retries globales.
- Tests E2E en cada commit.
- CI de 40 minutos.
- Artefactos que se pierden.
- `|| true` para “arreglar” CI.
