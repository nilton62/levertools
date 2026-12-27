export type ContainerDirection = "horizontal" | "vertical";

export const CONTAINER_DEFAULTS = {
  marginTop: 0,
  marginRight: 0,
  marginBottom: 0,
  marginLeft: 0,
  paddingTop: 56,
  paddingRight: 24,
  paddingBottom: 56,
  paddingLeft: 24,
};

export type ContainerDefaults = typeof CONTAINER_DEFAULTS;

const CONTAINER_BLOCK_TYPES = new Set(["section", "columns", "feature-grid"]);

export function isContainerBlockType(type: string): boolean {
  return CONTAINER_BLOCK_TYPES.has(type);
}

/**
 * La sección coloca sus hijos en fila por defecto; las columnas y el grid
 * apilan sus hijos hasta que el usuario elige horizontal.
 */
const containerDirectionDefaults: Record<string, ContainerDirection> = {
  section: "horizontal",
  columns: "vertical",
  "feature-grid": "vertical",
};

export function defaultContainerDirection(type: string): ContainerDirection {
  return containerDirectionDefaults[type] ?? "horizontal";
}
