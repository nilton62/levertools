# Matriz pantalla × estado

Completa una fila por pantalla clave. Si una celda queda vacía, es un hueco de diseño.

| Pantalla | Empty | Loading | Error | Success | Sin permiso |
| --- | --- | --- | --- | --- | --- |
| Dashboard | Sin datos: CTA crear | Skeletons de KPI | Reintentar + soporte | Datos | Solicitar acceso |
| Proyectos | CTA crear proyecto | Filas skeleton | Reintentar | Lista | Vista limitada |
| Factura | Sin borradores | Spinner en envío | Error de validación | Confirmación + siguiente | Solo lectura |

## Reglas

- Toda pantalla debe tener al menos empty, loading y error.
- Empty explica qué es y cuál es el siguiente paso.
- Error dice qué pasó y cómo resolverlo.
- Sin permiso explica cómo pedirlo, no solo “403”.
- Loading reserva altura para evitar saltos de layout.
- Success confirma y sugiere el siguiente paso.

## Cómo usarla

1. Lista las pantallas del flujo.
2. Marca las columnas que aplican.
3. Escribe el mensaje y la acción de cada estado.
4. Revisa que ningún estado quede sin copy ni CTA.
