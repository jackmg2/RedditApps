import { newLink } from "../shared/links.ts";
import { getActiveLinks, newId } from "./helpers.ts";
import { renderPage } from "./render.ts";
import { state } from "./state.ts";

export function rotateCellVariant(cellId: string): void {
  if (!state) return;
  const cell = state.boardState.cells[cellId];
  if (!cell) return;
  const count = cell.links.length;
  cell.currentEditingIndex = (cell.currentEditingIndex + 1) % count;
  state.isDirty = true;
  renderPage();
}

export function deleteCellVariant(cellId: string): void {
  if (!state) return;
  const cell = state.boardState.cells[cellId];
  if (!cell) return;

  const idx = cell.currentEditingIndex;
  if (cell.links.length <= 1) {
    cell.links[0] = newLink(newId());
    cell.weights[0] = 1;
    cell.rotationEnabled = false;
    cell.currentEditingIndex = 0;
  } else {
    cell.links.splice(idx, 1);
    cell.weights.splice(idx, 1);
    cell.currentEditingIndex = Math.min(idx, cell.links.length - 1);
    const activeLinks = getActiveLinks(cell);
    cell.rotationEnabled = activeLinks.length >= 2;
  }
  state.isDirty = true;
  renderPage();
}
