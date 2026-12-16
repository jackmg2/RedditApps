import { canRunAsUser, context, navigateTo, showLoginPrompt, showToast } from "@devvit/web/client";
import { ApiEndpoint, type ClickRequest, type JoinResponse, type SaveRequest } from "../shared/api.ts";
import { isLinkEmpty } from "../shared/links.ts";
import { apiPost } from "./api.ts";
import { isCalendarPage } from "./calendar.ts";
import { editorPageEl, editToggleBtn, editToolbarEl, gridEl, morePagesEl, nextBtn, pageBackgroundEl, pageTitlesEl, prevBtn } from "./dom.ts";
import { chooseCellTemplate, openCellForm, openEventForm } from "./forms.ts";
import { currentPage } from "./helpers.ts";
import { showConfirmDialog, showInfoPopup, showJoinFallback } from "./modals.ts";
import { renderPage } from "./render.ts";
import { state } from "./state.ts";
import { deleteCellVariant, rotateCellVariant } from "./variants.ts";
import { insertColumnAfter, insertColumnBefore, removeColumnAt, insertRowAfter, insertRowBefore, removeRowAt, resizeCell } from "./grid.ts";
import { computeLayout } from "./layout.ts";

// Cell resize buttons → [row span delta, column span delta]
const RESIZE_DELTAS: Record<string, [number, number]> = {
  "grow-right": [0, 1],
  "shrink-right": [0, -1],
  "grow-down": [1, 0],
  "shrink-down": [-1, 0],
};

export function setupGridEvents(): void {
  gridEl.addEventListener("click", (e: Event) => {
    if (!state) return;
    const target = e.target as HTMLElement;

    const page = currentPage();
    if (page && isCalendarPage(page)) {
      const action = (target.closest("[data-action]") as HTMLElement | null)?.dataset.action;
      const eventId = (target.closest("[data-event-id]") as HTMLElement | null)?.dataset.eventId;

      if (state.isEditMode) {
        if (action === "cal-add") {
          openEventForm(page);
        } else if (action === "cal-edit" && eventId) {
          openEventForm(page, eventId);
        } else if (action === "cal-del" && eventId) {
          showConfirmDialog("Remove this event?", () => {
            if (!state) return;
            delete page.events?.[eventId];
            state.isDirty = true;
            renderPage();
          });
        }
      } else {
        const card = target.closest(".cal-event-card") as HTMLElement | null;
        const uri = card?.dataset.uri ?? "";
        if (uri) navigateTo(uri);
      }
      return;
    }

    const colActionBtn = target.closest(".col-action-btn") as HTMLElement | null;
    if (colActionBtn && state.isEditMode) {
      e.stopPropagation();
      const colActionsEl = colActionBtn.closest(".col-actions") as HTMLElement | null;
      const colIndex = parseInt(colActionsEl?.dataset.col ?? "0");
      if (colActionBtn.dataset.action === "col-add-before") insertColumnBefore(colIndex);
      else if (colActionBtn.dataset.action === "col-remove") removeColumnAt(colIndex);
      else if (colActionBtn.dataset.action === "col-add-after") insertColumnAfter(colIndex);
      return;
    }

    const rowActionBtn = target.closest(".row-action-btn") as HTMLElement | null;
    if (rowActionBtn && state.isEditMode) {
      e.stopPropagation();
      const rowActionsEl = rowActionBtn.closest(".row-actions") as HTMLElement | null;
      const rowIndex = parseInt(rowActionsEl?.dataset.row ?? "0");
      if (rowActionBtn.dataset.action === "row-add-before") insertRowBefore(rowIndex);
      else if (rowActionBtn.dataset.action === "row-remove") removeRowAt(rowIndex);
      else if (rowActionBtn.dataset.action === "row-add-after") insertRowAfter(rowIndex);
      return;
    }

    const cellEl = target.closest(".cell") as HTMLElement | null;
    if (!cellEl) return;

    const cellId = cellEl.dataset.cellId;
    const action = (target.closest("[data-action]") as HTMLElement | null)?.dataset.action;

    if (!cellId) return;

    const cell = state.boardState.cells[cellId];
    if (!cell) return;
    const resizeDelta = action ? RESIZE_DELTAS[action] : undefined;

    if (state.isEditMode) {
      if (action === "rotate") {
        e.stopPropagation();
        rotateCellVariant(cellId);
      } else if (action === "add-variant") {
        e.stopPropagation();
        chooseCellTemplate(cellId, cell.links.length);
      } else if (action === "del-variant") {
        e.stopPropagation();
        deleteCellVariant(cellId);
      } else if (page && resizeDelta) {
        e.stopPropagation();
        const placement = computeLayout(page, state.boardState.cells).placements.find((p) => p.cellId === cellId);
        if (placement) {
          const [dRows, dCols] = resizeDelta;
          resizeCell(cellId, placement.rowSpan + dRows, placement.colSpan + dCols);
        }
      } else {
        const index = cell.currentEditingIndex;
        const link = cell.links[index];
        if (!link || isLinkEmpty(link)) chooseCellTemplate(cellId, index);
        else openCellForm(cellId, index);
      }
    } else {
      if (action === "info") {
        e.stopPropagation();
        const link = cell?.links.find((variant) => variant.id === cellEl.dataset.linkId);
        if (link) showInfoPopup(link);
      } else if (action === "join" && cellEl.dataset.linkId) {
        void joinCommunity(e, cellId, cellEl.dataset.linkId);
      } else {
        const uri = cellEl.dataset.uri ?? "";
        const linkId = cellEl.dataset.linkId ?? "";
        if (uri && linkId) {
          handleCellClick(cellId, linkId, uri);
        }
      }
    }
  });
}

async function slidePage(from: number, to: number, easing: string): Promise<void> {
  const frames = [
    { transform: `translateX(${from}%)` },
    { transform: `translateX(${to}%)` },
  ];
  await Promise.all([pageBackgroundEl, gridEl].map((element) =>
    element.animate(frames, { duration: 160, easing, fill: "backwards" }).finished.catch(() => undefined)
  ));
}

async function moveToPage(destination: number): Promise<void> {
  if (!state || gridEl.inert || state.currentPageIndex === destination) return;
  if (!state.boardState.board.pageIds[destination]) return;

  const direction = Math.sign(destination - state.currentPageIndex);
  const animate = typeof gridEl.animate === "function" &&
    !window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  gridEl.inert = editToolbarEl.inert = true;
  try {
    if (animate) await slidePage(0, -100 * direction, "ease-in");
    state.currentPageIndex = destination;
    state.variantSelections.clear();
    renderPage();
    if (animate) await slidePage(100 * direction, 0, "ease-out");
  } finally {
    gridEl.inert = editToolbarEl.inert = false;
  }
}

export function setupNavigation(): void {
  prevBtn.addEventListener("click", () => state && moveToPage(state.currentPageIndex - 1));
  nextBtn.addEventListener("click", () => state && moveToPage(state.currentPageIndex + 1));
  editorPageEl.addEventListener("change", () => moveToPage(Number(editorPageEl.value)));
  const moreToggle = morePagesEl.querySelector("summary")!;
  pageTitlesEl.addEventListener("click", async (event) => {
    const tab = (event.target as HTMLElement).closest<HTMLButtonElement>("[data-page-index]");
    if (!tab || gridEl.inert) return;
    const index = Number(tab.dataset.pageIndex);
    morePagesEl.open = false;
    await moveToPage(index);
    const focusTarget = index >= 3 ? moreToggle : pageTitlesEl.querySelector<HTMLButtonElement>('[aria-current="page"]');
    focusTarget?.focus({ preventScroll: true });
  });
  document.addEventListener("click", (event) => {
    if (!morePagesEl.contains(event.target as Node)) morePagesEl.open = false;
  });
  morePagesEl.addEventListener("keydown", (event) => {
    if (event.key === "Escape" && morePagesEl.open) {
      morePagesEl.open = false;
      moreToggle.focus();
    }
  });
}

export function setupEditToggle(): void {
  editToggleBtn.addEventListener("click", () => {
    if (!state) return;
    if (state.isEditMode) {
      exitEditMode();
    } else {
      state.isEditMode = true;
      editToggleBtn.classList.add("active");
      editToggleBtn.innerHTML = "&#10003;";
      editToggleBtn.title = "Save and exit edit mode";
      renderPage();
    }
  });
}

function trackClick(cellId: string, linkId: string): void {
  apiPost<unknown>(ApiEndpoint.Click, {
    cellId,
    linkId,
  } satisfies ClickRequest).catch(() => undefined);
}

export function handleCellClick(cellId: string, linkId: string, uri: string): void {
  trackClick(cellId, linkId);
  navigateTo(uri);
}

async function joinCommunity(event: Event, cellId: string, linkId: string): Promise<void> {
  if (!state || state.joinStatus !== "ready") return;
  trackClick(cellId, linkId);
  if (!context.userId) {
    showLoginPrompt();
    return;
  }
  state.joinStatus = "pending";
  renderPage(false);
  let stage = "canRunAsUser";
  try {
    if (!(await canRunAsUser(event))) {
      console.warn("[Join] canRunAsUser returned false. Stopped before POST /api/join.");
      showJoinFallback(state.subredditName);
      return;
    }
    stage = "POST /api/join";
    const result = await apiPost<JoinResponse>(ApiEndpoint.Join, { cellId, linkId } satisfies ClickRequest);
    if (result.type !== "joined") throw new Error("Unexpected response from the Join endpoint");
    state.joinStatus = "joined";
    if (result.memberCount !== null) state.memberCount = result.memberCount;
  } catch (err) {
    console.error(`[Join] ${stage} failed`, err instanceof Error ? err.message : err);
    showJoinFallback(state.subredditName);
    return;
  } finally {
    if (state.joinStatus === "pending") state.joinStatus = "ready";
    renderPage(false);
  }
  showToast(`Joined r/${state.subredditName}`);
}

export async function exitEditMode(): Promise<void> {
  if (!state) return;
  if (state.isDirty) {
    try {
      await apiPost<unknown>(ApiEndpoint.Save, {
        boardState: state.boardState,
      } satisfies SaveRequest);
    } catch {
      alert("Failed to save changes. Please try again.");
      return;
    }
    state.isDirty = false;
  }
  state.isEditMode = false;
  state.variantSelections.clear();
  editToggleBtn.classList.remove("active");
  editToggleBtn.innerHTML = "&#9998;";
  editToggleBtn.title = "Edit board";
  renderPage();
}
