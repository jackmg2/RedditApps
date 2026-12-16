import { ApiEndpoint, type Cell, type ImpressionRequest } from "../shared/api.ts";
import { apiPost } from "./api.ts";
import { isCalendarPage, renderCalendar } from "./calendar.ts";
import {
  appEl, editorPageEl, editToolbarEl, gridEl, morePagesEl, moreTitlesEl, nextBtn,
  pageBackgroundEl, pageTitleEl, pageTitlesEl, prevBtn, primaryTitlesEl,
} from "./dom.ts";
import { colorWithOpacity, currentPage, escHtml, getActiveLinks, getHeaderSettings, getLinkAppearance, getVariantIndex } from "./helpers.ts";
import { computeLayout, type Placement } from "./layout.ts";
import { renderJoinContent } from "./join.ts";
import { state } from "./state.ts";

export function renderPage(recordImpressions = true): void {
  if (!state) return;
  const page = currentPage();
  const { board, pages } = state.boardState;
  const total = board.pageIds.length;
  const { template, navigation } = getHeaderSettings(board);
  prevBtn.hidden = nextBtn.hidden = !page || total < 2 || navigation === "none";
  if (!page) return;

  appEl.classList.toggle("header-hidden", template === "none");
  appEl.classList.toggle("side-arrows", navigation === "centered");
  pageTitleEl.hidden = template !== "current";
  pageTitleEl.textContent = page.title;
  pageTitlesEl.hidden = template !== "all";
  morePagesEl.open = false;
  if (template === "all") {
    const buttons = board.pageIds.map((id, index) => {
      const title = escHtml(pages[id]?.title || `Page ${index + 1}`);
      return `<button type="button" class="page-tab" data-page-index="${index}" title="${title}"${id === page.id ? ' aria-current="page"' : ""}>${title}</button>`;
    });
    primaryTitlesEl.innerHTML = buttons.slice(0, 3).join("");
    morePagesEl.hidden = total <= 3;
    morePagesEl.classList.toggle("contains-current", state.currentPageIndex >= 3);
    moreTitlesEl.innerHTML = buttons.slice(3).join("");
  }
  editorPageEl.hidden = !state.isEditMode || total < 2 || navigation !== "none" || template === "all";
  if (!editorPageEl.hidden) {
    editorPageEl.innerHTML = board.pageIds.map((id, index) =>
      `<option value="${index}">${escHtml(pages[id]?.title || `Page ${index + 1}`)}</option>`).join("");
    editorPageEl.value = String(state.currentPageIndex);
  }
  prevBtn.disabled = state.currentPageIndex === 0;
  nextBtn.disabled = state.currentPageIndex === total - 1;

  pageBackgroundEl.style.backgroundColor = page.backgroundColor;
  pageBackgroundEl.style.backgroundImage = page.backgroundImage
    ? `url(${page.backgroundImage})`
    : "none";

  appEl.classList.toggle("edit-mode", state.isEditMode);
  editToolbarEl.classList.toggle("hidden", !state.isEditMode);

  gridEl.classList.toggle("calendar-view", isCalendarPage(page));
  if (isCalendarPage(page)) {
    renderCalendar(page);
    return;
  }

  const { cells } = state.boardState;
  const layout = computeLayout(page, cells);
  // In edit mode, track 1 of each axis holds the row/column action buttons.
  const offset = state.isEditMode ? 2 : 1;

  const colActionsHTML = state.isEditMode
    ? Array.from({ length: page.columns }, (_, colIdx) =>
        `<div class="col-actions" data-col="${colIdx}" style="grid-row:1;grid-column:${colIdx + offset}">
           <button class="col-action-btn" data-action="col-add-before" title="Add column before">+</button>
           <button class="col-action-btn col-action-remove" data-action="col-remove" title="Remove column">&minus;</button>
           <button class="col-action-btn" data-action="col-add-after" title="Add column after">+</button>
         </div>`).join("")
    : "";

  const rowActionsHTML = state.isEditMode
    ? Array.from({ length: layout.rows }, (_, rowIdx) =>
        `<div class="row-actions" data-row="${rowIdx}" style="grid-row:${rowIdx + offset};grid-column:1">
           <button class="row-action-btn" data-action="row-add-before" title="Add row before">+</button>
           <button class="row-action-btn row-action-remove" data-action="row-remove" title="Remove row">&minus;</button>
           <button class="row-action-btn" data-action="row-add-after" title="Add row after">+</button>
         </div>`).join("")
    : "";

  const cellsHTML = layout.placements
    .map((p) => renderCellHTML(cells[p.cellId], p, layout.rows, page.columns, offset))
    .join("");

  gridEl.innerHTML = `<div class="grid-layout" style="--grid-cols:${page.columns};--grid-rows:${layout.rows}">${colActionsHTML}${rowActionsHTML}${cellsHTML}</div>`;

  if (!state.isEditMode && recordImpressions) {
    const activeCellIds = layout.placements
      .map((p) => cells[p.cellId])
      .filter((c) => c && getActiveLinks(c).length > 0)
      .map((c) => c!.id);
    if (activeCellIds.length > 0) {
      apiPost<unknown>(ApiEndpoint.Impression, {
        cellIds: activeCellIds,
      } satisfies ImpressionRequest).catch(() => undefined);
    }
  }
}

function resizeControlsHTML(p: Placement, rows: number, cols: number): string {
  const buttons = [
    p.colSpan > 1 ? `<button class="cell-resize-btn" data-action="shrink-right" title="Narrower">&larr;</button>` : "",
    p.col + p.colSpan < cols ? `<button class="cell-resize-btn" data-action="grow-right" title="Wider">&rarr;</button>` : "",
    p.rowSpan > 1 ? `<button class="cell-resize-btn" data-action="shrink-down" title="Shorter">&uarr;</button>` : "",
    p.row + p.rowSpan < rows ? `<button class="cell-resize-btn" data-action="grow-down" title="Taller">&darr;</button>` : "",
  ].join("");
  return buttons ? `<div class="cell-resize-controls">${buttons}</div>` : "";
}

export function renderCellHTML(
  cell: Cell | undefined,
  p: Placement,
  rows: number,
  cols: number,
  offset: number,
): string {
  const gridArea = `grid-row:${p.row + offset} / span ${p.rowSpan};grid-column:${p.col + offset} / span ${p.colSpan}`;
  const area = `style="${gridArea}"`;
  if (!cell) return `<div class="cell empty" ${area}></div>`;

  const activeLinks = getActiveLinks(cell);
  const resizeControls = state?.isEditMode ? resizeControlsHTML(p, rows, cols) : "";

  if (activeLinks.length === 0) {
    if (state?.isEditMode) {
      return `<div class="cell empty" ${area} data-cell-id="${cell.id}" data-action="edit-cell"><button type="button" class="empty-add" aria-label="Add cell" title="Add cell">+</button>${resizeControls}</div>`;
    }
    return `<div class="cell empty" ${area}></div>`;
  }

  let linkIdx: number;
  if (state?.isEditMode) {
    linkIdx = cell.currentEditingIndex;
  } else {
    linkIdx = getVariantIndex(cell);
  }

  const safeIdx = Math.min(linkIdx, cell.links.length - 1);
  const link = cell.links[safeIdx] ?? activeLinks[0]!;
  const variantCount = cell.links.length;
  const variantLabel =
    state?.isEditMode && variantCount > 1
      ? `<span class="variant-badge">${safeIdx + 1}/${variantCount}</span>`
      : "";

  const editControls = state?.isEditMode
    ? `<div class="cell-edit-controls">
         <button class="cell-edit-btn rotate" data-action="rotate" title="Next variant">&#8635;</button>
         <button class="cell-edit-btn add-variant" data-action="add-variant" title="Add variant">+</button>
         <button class="cell-edit-btn del-variant" data-action="del-variant" title="Delete variant">&times;</button>
       </div>`
    : "";
  if (state && link.template === "join") {
    return `<div class="cell active join-cell${state.isEditMode ? "" : " no-link"}" ${area} data-cell-id="${cell.id}" data-link-id="${link.id}">
      ${renderJoinContent(link, state)}
      <div class="cell-topline">${variantLabel}</div>${editControls}${resizeControls}
    </div>`;
  }
  const appearance = getLinkAppearance(link);
  const img = link.image
    ? `<img class="cell-bg${link.fillCell ? " cell-bg-fill" : ""}" src="${escHtml(link.image)}" alt="" loading="lazy">`
    : "";
  const blur = link.image && !link.noBlur
    ? `<img class="cell-bg-blur" src="${escHtml(link.imageStill || link.image)}" alt="" loading="lazy">`
    : "";
  const bg = `<div class="cell-color-bg" aria-hidden="true" style="background-color:${colorWithOpacity(appearance.cellBackgroundColor, 1)};opacity:${Number(appearance.cellBackgroundOpacity)}">${blur}</div>`;

  // The inline border also replaces the edit-mode outline, so editors preview the real look.
  const activeArea = link.borderColor
    ? `style="${gridArea};border:2px solid ${escHtml(link.borderColor)}"`
    : area;

  const title = link.title
    ? `<span class="cell-title-text" style="color:${colorWithOpacity(link.textColor, appearance.titleOpacity)}">${escHtml(link.title)}</span>`
    : "";
  const description = link.description && appearance.descriptionVisibility === "always"
    ? `<span class="cell-description" style="color:${colorWithOpacity(appearance.descriptionColor, appearance.descriptionOpacity)}">${escHtml(link.description)}</span>`
    : "";
  const info = title || description
    ? `<div class="cell-info${appearance.infoSize === "medium" ? " medium" : ""}${appearance.infoBackgroundSize === "full" ? " full" : ""}" style="background-color:${colorWithOpacity(link.backgroundColor, link.backgroundOpacity)}">
         ${title}${description}</div>`
    : "";

  const infoBtn = link.description && appearance.descriptionVisibility === "click"
    ? `<button class="info-btn" data-action="info" aria-label="Show description" title="Show description">i</button>`
    : "";
  const badge = link.badge
    ? `<span class="cell-badge" style="color:${colorWithOpacity(appearance.badgeTextColor, 1)};background-color:${colorWithOpacity(appearance.badgeBackgroundColor, 1)}">${escHtml(link.badge)}</span>`
    : "";

  const uri = link.uri;
  // Viewers only get the link cursor when clicking actually opens something.
  const noLink = !uri && !state?.isEditMode ? " no-link" : "";
  return `<div class="cell active${noLink}" ${activeArea} data-cell-id="${cell.id}" data-link-id="${link.id}" data-uri="${escHtml(uri)}">
    ${bg}${img}
    ${info}
    <div class="cell-topline">${infoBtn}${variantLabel}${badge}</div>
    ${editControls}
    ${resizeControls}
  </div>`;
}
