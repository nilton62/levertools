# Code smells

## En funciones

| Smell | Síntoma | Refactor |
| --- | --- | --- |
| Función larga | > 30 líneas, varios niveles | Extraer funciones |
| Muchos parámetros | > 3 | Objeto de entrada |
| Flag booleano | `doX(flag)` | Dividir en dos funciones |
| Anidación profunda | > 3 niveles | Guard clauses |
| Efecto oculto | Nombre no lo dice | Renombrar o separar |
| Retorno inconsistente | A veces valor, a veces void | Unificar contrato |

## En módulos

| Smell | Síntoma | Refactor |
| --- | --- | --- |
| Archivo dios | 1000 líneas, muchos exports | Dividir por responsabilidad |
| Cajón de sastre | `utils.ts` con todo | Mover al dominio |
| Ciclo de imports | A→B→A | Extraer contrato o mover |
| Capa innecesaria | Wrapper de una línea | Inline |
| Dependencia profunda | `../../../` | API pública/alias |

## En datos y tipos

| Smell | Síntoma | Refactor |
| --- | --- | --- |
| Primitive obsession | `string` para todo | Tipos de dominio |
| `any` | Sin seguridad | `unknown` + parseo |
| Estado imposible | Booleanos combinables | Unión discriminada |
| `as` para silenciar | Cast sin validar | Validar o refinar |

## En diseño

| Smell | Síntoma | Refactor |
| --- | --- | --- |
| Duplicación | Misma lógica 3+ veces | Extraer con cuidado |
| Abstracción prematura | Configuración para un caso | Volver a concreto |
| Feature envy | Función usa datos de otro módulo | Mover comportamiento |
| Clase dios | Sabe y hace todo | Dividir responsabilidades |
| Shotgun surgery | Un cambio toca 10 archivos | Agrupar concepto |
| Cambio divergente | Un archivo cambia por motivos distintos | Separar |
| Generalidad especulativa | Código “para el futuro” | YAGNI |
| Código muerto | No se usa | Eliminar |

## En comentarios

| Smell | Síntoma | Refactor |
| --- | --- | --- |
| Comentario compensatorio | Explica código malo | Renombrar/extraer |
| Comentario obvio | Repite el código | Borrar |
| Código comentado | Bloque viejo | Eliminar (git lo guarda) |
| TODO eterno | Sin dueño ni issue | Issue o borrar |

## Cómo priorizar

1. ¿Bloquea un cambio frecuente?
2. ¿Causa bugs?
3. ¿Dificulta testear?
4. ¿Solo molesta estéticamente?

Refactoriza primero lo que duele de verdad, no todo lo que se ve mal.

## Regla

Un smell no es un mandato. Evalúa contexto, riesgo y coste. No refactorices por moda.
