# Visual regression

## Cuándo usarla

- El repo ya tiene Storybook/Playwright visual.
- Hay componentes con muchos estados visuales.
- El diseño es crítico y cambia con frecuencia.

No la introduzcas solo por moda; tiene coste de mantenimiento.

## Herramientas

- Playwright `toHaveScreenshot`.
- Storybook test runner + Chromatic/similar.
- Percy u otra plataforma, si el equipo la usa.

## Estabilidad

- Desactiva animaciones (`animations: "disabled"`).
- Espera fuentes (`document.fonts.ready`).
- Datos fijos, sin fechas aleatorias.
- Mismo viewport/DPR.
- Oculta caret y scrollbars.

```ts
await expect(page).toHaveScreenshot("dashboard.png", {
  animations: "disabled",
  maxDiffPixelRatio: 0.01,
});
```

## Qué capturar

- Componentes con estados clave.
- Páginas principales en 1–3 viewports.
- No cada variante de color.

## Flujo de revisión

- El diff se revisa en el PR.
- No apruebes a ciegas.
- Actualiza baseline solo con intención.
- Documenta cambios visuales esperados.

## CI

- Artefactos con expected/actual/diff.
- Falla con umbral acordado.
- Evita falsos positivos por fuentes/OS.

## Anti-patrones

- Screenshots de toda la app.
- Aprobar sin mirar.
- Depender de fuentes del sistema.
- Ignorar diffs por “ruido”.
- Visual tests lentos en cada commit.
