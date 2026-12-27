import { randomUUID } from "node:crypto";
import type { BlockInput } from "./validation.js";

function block(
  type: BlockInput["type"],
  props: Record<string, unknown>,
  children?: BlockInput[],
): BlockInput {
  return {
    id: randomUUID(),
    type,
    order: 0,
    props,
    ...(children ? { children } : {}),
  };
}

export function defaultSteps(kind: "blank" | "template" | "ai", funnelId: string) {
  const landing = {
    id: randomUUID(),
    funnelId,
    type: "landing" as const,
    name: "Landing",
    order: 0,
    themeId: "aurora" as const,
    maxWidth: 1100,
    blocks: [
      block("hero", {
        kicker: "Tu próxima campaña",
        title: "Una landing pensada para convertir",
        subtitle: "Edita este bloque o pide una propuesta a la IA.",
        cta: "Empezar",
        url: "#",
      }),
      block("text", { text: "Explica el valor en una idea clara y deja que el diseño haga el resto." }),
      block("button", { label: "Empezar", url: "#" }),
    ],
  };

  if (kind === "blank") return [landing];

  const optIn = {
    id: randomUUID(),
    funnelId,
    type: "opt-in" as const,
    name: "Captura de leads",
    order: 1,
    themeId: "aurora" as const,
    maxWidth: 1100,
    blocks: [
      block("headline", { title: "Recibe novedades" }),
      block("text", { text: "Déjanos tu email y te escribimos." }),
      block("form", { title: "Tus datos", buttonLabel: "Enviar", placeholder: "tu@email.com" }),
    ],
  };
  const thankYou = {
    id: randomUUID(),
    funnelId,
    type: "thank-you" as const,
    name: "Gracias",
    order: 2,
    themeId: "aurora" as const,
    maxWidth: 1100,
    blocks: [
      block("headline", { title: "¡Gracias!" }),
      block("text", { text: "Revisa tu correo para continuar." }),
    ],
  };

  if (kind === "template") return [landing, optIn, thankYou];

  const sales = {
    id: randomUUID(),
    funnelId,
    type: "sales" as const,
    name: "Oferta",
    order: 2,
    themeId: "aurora" as const,
    maxWidth: 1100,
    blocks: [
      block("headline", { title: "Una oferta pensada para ti" }),
      block("text", { text: "Explica el valor, la prueba y el precio." }),
      block("pricing", { title: "Plan Pro", price: "29 €/mes" }),
      block("button", { label: "Quiero este plan", url: "#" }),
    ],
  };
  return [landing, optIn, sales, thankYou];
}
