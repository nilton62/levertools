# Testing responsive

## Matriz mínima

| Ancho | Representa | Qué revisar |
| --- | --- | --- |
| `320px` | Móvil pequeño | Desbordes, texto, targets |
| `360px` | Android común | Layout base |
| `390px` | iPhone común | Safe areas, inputs |
| `414px` | Móvil grande | Densidad |
| `768px` | Tablet portrait | Sidebar, grid 2 |
| `820px` | Tablet landscape | Tabs, tablas |
| `1024px` | Laptop | Sidebar visible |
| `1280px` | Desktop | Layout completo |
| `1440px` | Wide | Max-width |
| `1920px` | Monitor grande | No estirar de más |

Prueba también portrait y landscape en tablet y móvil.

## Qué revisar en cada ancho

- No hay scroll horizontal.
- El contenido principal no queda oculto.
- La navegación es alcanzable y el estado activo se ve.
- Tablas, formularios y modales siguen siendo usables.
- Texto e inputs son legibles sin zoom.
- Los targets táctiles miden ≥ 44 px.
- El layout no salta al cargar (CLS).

## Playwright

```ts
import { test, expect } from '@playwright/test';

const viewports = [
  { name: 'mobile', width: 390, height: 844 },
  { name: 'tablet', width: 820, height: 1180 },
  { name: 'desktop', width: 1280, height: 800 },
];

for (const viewport of viewports) {
  test(`layout ${viewport.name}`, async ({ page }) => {
    await page.setViewportSize(viewport);
    await page.goto('/dashboard');

    await expect(page.getByRole('main')).toBeVisible();
    const hasHorizontalScroll = await page.evaluate(
      () => document.documentElement.scrollWidth > window.innerWidth,
    );
    expect(hasHorizontalScroll).toBe(false);
  });
}
```

- Añade capturas solo si el proyecto ya usa snapshots visuales.
- No testees píxeles exactos; testea ausencia de desborde y visibilidad de acciones.

## Zoom y texto

- Navegador al 200 %: sin pérdida de contenido ni scroll horizontal.
- Aumenta el tamaño de fuente del sistema al 125–150 %.
- Verifica que los botones no se corten.

## Dispositivos reales

- Al menos un iOS y un Android.
- Revisa safe areas, teclado virtual y gestos.
- Comprueba orientación y regreso desde background.

## Red y rendimiento

- Simula 3G/4G lenta; revisa skeletons y layout shift.
- Comprueba que las imágenes responsive cargan el tamaño correcto.
- Evita cargar la versión desktop de una imagen en móvil.

## Accesibilidad responsive

- Teclado en todos los breakpoints.
- Foco visible al abrir/cerrar drawer y sheets.
- Sin contenido solo-hover.
- `prefers-reduced-motion` respetado.

## Señales de alarma

- `overflow-x: hidden` global para tapar un desborde.
- Alturas fijas que cortan texto al cambiar tamaño.
- Componentes que se re-montan al cruzar un breakpoint.
- Funciones críticas ocultas en móvil sin alternativa.
