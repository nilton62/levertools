# Principios de movimiento

## Para qué sirve

- **Causalidad**: mostrar qué provocó qué.
- **Continuidad**: el objeto se transforma, no se reemplaza.
- **Feedback**: confirmar que la acción ocurrió.
- **Jerarquía**: guiar la atención hacia lo que cambió.
- **Estado**: comunicar selección, carga, error o éxito.

Si una animación no cumple una de estas funciones, probablemente sobra.

## Duración

- Área/distancia pequeña → corta.
- Distancia grande → más larga, pero < 400 ms.
- Acción repetida → acorta la animación.
- La percepción de rapidez manda sobre la física.

Regla práctica:

| Cambio | Duración |
| --- | --- |
| Color, borde, opacidad | 100–150 ms |
| Press, toggle | 80–150 ms |
| Input, card, tab | 150–250 ms |
| Modal, drawer | 200–300 ms |
| Página / shared element | 300–400 ms |

## Easing

- `standard` para la mayoría.
- `enter`: empieza rápido, termina suave.
- `exit`: empieza suave, termina rápido.
- `emphasized` para cambios de layout importantes.
- `linear` solo para progreso o loops.

No uses `ease-in-out` por defecto en todo; pierde intención.

## Distancia y escala

- Micro: 4–16 px.
- Press: escala 0.97–0.98.
- Entrada: 8–16 px + fade.
- Evita desplazamientos de 100 px en UI funcional.
- Rotaciones y rebotes: solo si aportan significado.

## Stagger

- 30–50 ms entre elementos.
- Máximo 5–7 elementos; el resto entra junto.
- Solo en entradas, no en cada actualización.
- En listas largas, anima el contenedor, no cada fila.

## Choreografía

- Un cambio principal; los secundarios acompañan.
- Orden: contenedor → contenido → detalle.
- No animes el mismo elemento desde dos fuentes (CSS + JS).
- Si el usuario interrumpe, la animación debe poder revertirse.

## 60 fps

- Anima `transform` y `opacity`.
- Evita `width`, `height`, `top`, `left`, `margin`.
- No leas layout dentro de la animación.
- Mide con DevTools Performance.
- Respeta `prefers-reduced-motion`.

## Anti-patrones

- Animar para “que se vea moderno”.
- Todo con bounce/spring.
- Animaciones encadenadas que retrasan la acción.
- Movimiento infinito en elementos de fondo.
- Cambios de layout animados en listas grandes.
