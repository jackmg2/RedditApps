import type { Board, Cell, HeaderTemplate, LinkAppearance, LinkVariant, NavigationButtons, Page } from "../shared/api.ts";
import { isLinkEmpty, newLink } from "../shared/links.ts";
import { state } from "./state.ts";

export function newId(): string {
  return crypto.randomUUID();
}

export function getHeaderSettings(board: Board): { template: HeaderTemplate; navigation: NavigationButtons } {
  const template = board.headerTemplate ?? (board.hideHeader || board.hidePageTitles ? "none" : "current");
  const preferred = board.navigationButtons ?? (board.arrowsInHeader === false ? "centered" : "header");
  const navigation = preferred === "header" && template !== "current" ? "centered" : preferred;
  return { template, navigation };
}

export function getLinkAppearance(link: LinkVariant): LinkAppearance {
  return {
    cellBackgroundColor: link.cellBackgroundColor ?? (link.noBlur ? link.backgroundColor : "#333333"),
    cellBackgroundOpacity: link.cellBackgroundOpacity ?? 1,
    badgeTextColor: link.badgeTextColor ?? "#ffffff",
    badgeBackgroundColor: link.badgeBackgroundColor ?? "#d93900",
    titleOpacity: link.titleOpacity ?? 1,
    descriptionVisibility: link.descriptionVisibility ?? "click",
    descriptionColor: link.descriptionColor ?? "#ffffff",
    descriptionOpacity: link.descriptionOpacity ?? 0.75,
    infoSize: link.infoSize ?? "small",
    infoBackgroundSize: link.infoBackgroundSize ?? "content",
  };
}

export function getActiveLinks(cell: Cell): LinkVariant[] {
  return cell.links.filter((l) => !isLinkEmpty(l));
}

export function weightedRandom(weights: number[]): number {
  const total = weights.reduce((a, b) => a + b, 0);
  if (total <= 0) return 0;
  let r = Math.random() * total;
  for (let i = 0; i < weights.length; i++) {
    r -= weights[i] ?? 0;
    if (r <= 0) return i;
  }
  return weights.length - 1;
}

export function newCell(): Cell {
  return {
    id: newId(),
    displayName: "",
    rotationEnabled: false,
    impressionCount: 0,
    variantImpressions: {},
    currentEditingIndex: 0,
    links: [newLink(newId())],
    weights: [1],
  };
}

// Resets a cell to the empty state, keeping its id and slot.
export function clearCell(cell: Cell): void {
  Object.assign(cell, newCell(), { id: cell.id });
  delete cell.rowSpan;
  delete cell.colSpan;
  state?.variantSelections.delete(cell.id);
}

export function setCellSpan(cell: Cell, rowSpan: number, colSpan: number): void {
  if (rowSpan > 1) cell.rowSpan = rowSpan;
  else delete cell.rowSpan;
  if (colSpan > 1) cell.colSpan = colSpan;
  else delete cell.colSpan;
}

export function currentPage(): Page | null {
  if (!state) return null;
  const { board, pages } = state.boardState;
  const pageId = board.pageIds[state.currentPageIndex];
  return pageId ? (pages[pageId] ?? null) : null;
}

export function getVariantIndex(cell: Cell): number {
  if (!state) return 0;
  if (!state.variantSelections.has(cell.id)) {
    const activeIndices = cell.links.flatMap((link, index) => isLinkEmpty(link) ? [] : [index]);
    if (activeIndices.length < 2 || !cell.rotationEnabled) return activeIndices[0] ?? 0;
    const chosen = weightedRandom(activeIndices.map((index) => cell.weights[index] ?? 1));
    state.variantSelections.set(cell.id, activeIndices[chosen]!);
  }
  return state.variantSelections.get(cell.id) ?? 0;
}

export function colorWithOpacity(hex: string, opacity: number): string {
  const r = parseInt(hex.slice(1, 3), 16) || 0;
  const g = parseInt(hex.slice(3, 5), 16) || 0;
  const b = parseInt(hex.slice(5, 7), 16) || 0;
  return `rgba(${r},${g},${b},${Math.max(0, Math.min(1, opacity))})`;
}

export function escHtml(s: string): string {
  return s
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}
