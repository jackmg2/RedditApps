import { ApiEndpoint, type CalendarEvent, type Cell, type CellTemplate, type HeaderTemplate, type LinkAppearance, type LinkVariant, type MemberCountResponse, type NavigationButtons, type Page, type UploadImageResponse } from "../shared/api.ts";
import { isMemberGoal, joinDefaults, newLink } from "../shared/links.ts";
import { apiGet, apiPost } from "./api.ts";
import { newCalendarEvent, validateEvent } from "./calendar.ts";
import { modalBody } from "./dom.ts";
import { resizeCell } from "./grid.ts";
import { currentPage, escHtml, getActiveLinks, getHeaderSettings, getLinkAppearance, newId } from "./helpers.ts";
import { computeLayout } from "./layout.ts";
import { closeModal, openModal } from "./modals.ts";
import { renderPage } from "./render.ts";
import { state } from "./state.ts";

// GIFs are uploaded as-is (a canvas would flatten them to one frame), so cap their size
const MAX_GIF_BYTES = 3 * 1024 * 1024;
// The still frame only feeds the blurred backdrop, so it can be tiny
const STILL_MAX_WIDTH = 200;

async function compressImage(file: File, maxWidth = 800): Promise<string> {
  return new Promise((resolve, reject) => {
    const img = new Image();
    const objectUrl = URL.createObjectURL(file);
    img.onload = () => {
      URL.revokeObjectURL(objectUrl);
      const scale = img.width > maxWidth ? maxWidth / img.width : 1;
      const canvas = document.createElement("canvas");
      canvas.width = Math.round(img.width * scale);
      canvas.height = Math.round(img.height * scale);
      canvas.getContext("2d")!.drawImage(img, 0, 0, canvas.width, canvas.height);
      resolve(canvas.toDataURL("image/jpeg", 0.8));
    };
    img.onerror = reject;
    img.src = objectUrl;
  });
}

function readAsDataUrl(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(reader.result as string);
    reader.onerror = reject;
    reader.readAsDataURL(file);
  });
}

async function uploadImage(dataUrl: string, type: "image" | "gif"): Promise<string> {
  const { mediaUrl } = await apiPost<UploadImageResponse>(
    ApiEndpoint.UploadImage,
    { dataUrl, type },
  );
  if (!mediaUrl) throw new Error("upload failed");
  return mediaUrl;
}

// stillInputId, when given, receives a still-frame URL for animated uploads ("" otherwise)
function pickAndUploadImage(urlInputId: string, statusId: string, stillInputId?: string, onUploading?: (busy: boolean) => void): void {
  const urlInput = document.getElementById(urlInputId) as HTMLInputElement;
  const statusEl = document.getElementById(statusId);
  const stillInput = stillInputId ? document.getElementById(stillInputId) as HTMLInputElement : null;
  const fileInput = document.createElement("input");
  fileInput.type = "file";
  fileInput.accept = "image/*";
  fileInput.style.display = "none";
  document.body.appendChild(fileInput);
  fileInput.addEventListener("cancel", () => fileInput.remove(), { once: true });

  fileInput.addEventListener("change", async () => {
    const file = fileInput.files?.[0];
    document.body.removeChild(fileInput);
    if (!file) return;

    const isGif = file.type === "image/gif";
    if (isGif && file.size > MAX_GIF_BYTES) {
      if (statusEl) statusEl.textContent = "GIF too large (max 3 MB)";
      return;
    }
    if (statusEl) statusEl.textContent = "Uploading…";
    onUploading?.(true);

    try {
      let mediaUrl: string;
      let stillUrl = "";
      if (isGif) {
        [mediaUrl, stillUrl] = await Promise.all([
          readAsDataUrl(file).then((dataUrl) => uploadImage(dataUrl, "gif")),
          stillInputId
            ? compressImage(file, STILL_MAX_WIDTH).then((dataUrl) => uploadImage(dataUrl, "image"))
            : "",
        ]);
      } else {
        mediaUrl = await uploadImage(await compressImage(file), "image");
      }
      urlInput.value = mediaUrl;
      if (stillInput) stillInput.value = stillUrl;
      if (statusEl) statusEl.textContent = "Done";
    } catch {
      if (statusEl) statusEl.textContent = "Upload failed";
    } finally {
      onUploading?.(false);
    }
  });

  fileInput.click();
}

function fieldValue(id: string): string {
  return (document.getElementById(id) as HTMLInputElement | HTMLSelectElement | HTMLTextAreaElement).value;
}

function colorField(id: string, label: string, color: string): string {
  return `<div class="form-group">
    <label for="${id}">${label}</label>
    <input type="color" id="${id}" value="${escHtml(color)}">
  </div>`;
}

function opacityField(id: string, label: string, opacity: number): string {
  return `<div class="form-group">
    <label for="${id}">${label}</label>
    <input type="number" id="${id}" min="0" max="1" step="0.05" value="${opacity}">
  </div>`;
}

function readOpacity(id: string, fallback: number): number {
  const value = (document.getElementById(id) as HTMLInputElement).valueAsNumber;
  return Number.isFinite(value) ? Math.max(0, Math.min(1, value)) : fallback;
}

function selectField(id: string, label: string, value: string, choices: [string, string][]): string {
  const options = choices.map(([key, name]) =>
    `<option value="${key}"${key === value ? " selected" : ""}>${name}</option>`).join("");
  return `<div class="form-group">
    <label for="${id}">${label}</label><select id="${id}">${options}</select>
  </div>`;
}

export function chooseCellTemplate(cellId: string, linkIndex: number): void {
  openModal("Choose a cell template");
  modalBody.innerHTML = `
    ${selectField("cell-template", "Template", "classic", [["classic", "Default"], ["join", "Join action"]])}
    <div class="form-buttons">
      <button class="btn-cancel" id="template-cancel">Cancel</button>
      <button class="btn-primary" id="template-next">Continue</button>
    </div>`;
  document.getElementById("cell-template")!.focus();
  document.getElementById("template-cancel")!.addEventListener("click", closeModal);
  document.getElementById("template-next")!.addEventListener("click", () => {
    const template = fieldValue("cell-template") as CellTemplate;
    openCellForm(cellId, linkIndex, newLink(newId(), template));
  });
}

export function openCellForm(cellId: string, linkIndex: number, draft?: LinkVariant): void {
  if (!state) return;
  const cell = state.boardState.cells[cellId];
  if (!cell) return;

  const safeIdx = Math.max(0, Math.min(linkIndex, draft ? cell.links.length : cell.links.length - 1));
  const link = draft ?? { ...(cell.links[safeIdx] ?? newLink(newId())) };
  const variantCount = Math.max(safeIdx + 1, cell.links.length);
  openModal(`${draft ? "Add" : "Edit"} ${link.template === "join" ? "Join cell" : "Link"} (variant ${safeIdx + 1}/${variantCount})`);
  if (link.template === "join") {
    showJoinSettings(link, () => commitCellVariant(cell, safeIdx, link));
    return;
  }
  const appearance = getLinkAppearance(link);

  const totalClicks = cell.links.reduce((sum, l) => sum + (l.clickCount ?? 0), 0);
  const pctHtml = cell.links.length > 1
    ? `<div class="analytics-row">
        <span class="analytics-label">% des clics (cellule)</span>
        <span class="analytics-value">${totalClicks > 0 ? Math.round(((link.clickCount ?? 0) / totalClicks) * 100) : 0}%</span>
      </div>`
    : '';

  const page = currentPage();
  const layout = page ? computeLayout(page, state.boardState.cells) : null;
  const placement = layout?.placements.find((p) => p.cellId === cellId);
  const sizeHtml = page && layout && placement
    ? `<div class="form-row">
        <div class="form-group">
          <label for="fl-col-span">Width (columns)</label>
          <input type="number" id="fl-col-span" min="1" max="${page.columns - placement.col}" step="1" value="${placement.colSpan}">
        </div>
        <div class="form-group">
          <label for="fl-row-span">Height (rows)</label>
          <input type="number" id="fl-row-span" min="1" max="${layout.rows - placement.row}" step="1" value="${placement.rowSpan}">
        </div>
      </div>`
    : "";

  modalBody.innerHTML = `
    <fieldset class="settings-section">
      <legend>General</legend>
      <div class="form-group">
        <label for="fl-title">Title</label>
        <input type="text" id="fl-title" value="${escHtml(link.title)}">
      </div>
      <div class="form-group">
        <label for="fl-url">URL</label>
        <input type="text" id="fl-url" value="${escHtml(link.uri)}" placeholder="https://...">
      </div>
      <div class="form-group">
        <label for="fl-image">Image URL</label>
        <div class="input-with-action">
          <input type="text" id="fl-image" value="${escHtml(link.image)}" placeholder="https://...">
          <button type="button" id="fl-image-pick" class="btn-secondary">Choose file</button>
        </div>
        <input type="hidden" id="fl-image-still" value="${escHtml(link.imageStill ?? "")}">
        <span id="fl-image-status" class="input-status"></span>
      </div>
      <div class="form-group">
        <label for="fl-description">Description</label>
        <textarea id="fl-description">${escHtml(link.description)}</textarea>
      </div>
      <div class="form-group">
        <label for="fl-badge">Badge</label>
        <input type="text" id="fl-badge" value="${escHtml(link.badge ?? "")}">
      </div>
    </fieldset>
    <fieldset class="settings-section">
      <legend>Cell settings</legend>
      <div class="form-group">
        <label class="form-check"><input type="checkbox" id="fl-fill-cell" aria-describedby="fl-fill-hint"${link.fillCell ? " checked" : ""}> Fill cell</label>
        <span id="fl-fill-hint" class="input-status">Check to crop the edges as needed. Leave unchecked to show the whole image.</span>
      </div>
      <div class="form-group">
        <label class="form-check"><input type="checkbox" id="fl-blur"${link.noBlur ? "" : " checked"}> Blurred picture behind image</label>
      </div>
      <div class="form-row">
        ${colorField("fl-cell-bg", "Background color", appearance.cellBackgroundColor)}
        ${opacityField("fl-cell-opacity", "Background opacity", appearance.cellBackgroundOpacity)}
      </div>
      <div class="form-group">
        <label class="form-check"><input type="checkbox" id="fl-border"${link.borderColor ? " checked" : ""}> Border</label>
        <input type="color" id="fl-border-color" aria-label="Border color" value="${escHtml(link.borderColor ?? "#FFFFFF")}"${link.borderColor ? "" : " disabled"}>
      </div>
      ${sizeHtml}
    </fieldset>
    <fieldset class="settings-section">
      <legend>Badge settings</legend>
      <div class="form-row">
        ${colorField("fl-badge-text", "Text color", appearance.badgeTextColor)}
        ${colorField("fl-badge-bg", "BG color", appearance.badgeBackgroundColor)}
      </div>
    </fieldset>
    <fieldset class="settings-section">
      <legend>Title settings</legend>
      <div class="form-row">
        ${colorField("fl-text-color", "Text color", link.textColor)}
        ${opacityField("fl-title-opacity", "Text opacity", appearance.titleOpacity)}
      </div>
    </fieldset>
    <fieldset class="settings-section">
      <legend>Description settings</legend>
      ${selectField("fl-description-visibility", "Description visibility", appearance.descriptionVisibility, [
        ["click", "Display on click"], ["always", "Always displayed"],
      ])}
      <div class="form-row">
        ${colorField("fl-description-color", "Text color", appearance.descriptionColor)}
        ${opacityField("fl-description-opacity", "Text opacity", appearance.descriptionOpacity)}
      </div>
    </fieldset>
    <fieldset class="settings-section">
      <legend>Info settings</legend>
      ${selectField("fl-info-size", "Size", appearance.infoSize, [["small", "Small"], ["medium", "Medium"]])}
      <div class="form-row">
        ${colorField("fl-bg-color", "Background color", link.backgroundColor)}
        ${opacityField("fl-opacity", "Background opacity", link.backgroundOpacity)}
      </div>
      ${selectField("fl-info-bg-size", "Background size", appearance.infoBackgroundSize, [
        ["full", "Full cell"], ["content", "Only around cell info"],
      ])}
    </fieldset>
    <fieldset class="settings-section">
      <legend>Variant settings</legend>
      <div class="form-group">
        <label for="fl-weight">Variant weight</label>
        <input type="number" id="fl-weight" min="1" step="1" value="${cell.weights[safeIdx] ?? 1}">
      </div>
    </fieldset>
    <div class="form-stats">
      <div class="analytics-row">
        <span class="analytics-label">Clics</span>
        <span class="analytics-value">${link.clickCount ?? 0}</span>
      </div>
      ${pctHtml}
    </div>
    <div class="form-buttons">
      <button class="btn-cancel" id="fl-cancel">Cancel</button>
      <button class="btn-primary" id="fl-save">Save</button>
    </div>`;

  document.getElementById("fl-cancel")!.addEventListener("click", closeModal);
  document.getElementById("fl-save")!.addEventListener("click", () => {
    saveCellForm(cellId, safeIdx, link);
  });
  document.getElementById("fl-image-pick")!.addEventListener("click", () => {
    pickAndUploadImage("fl-image", "fl-image-status", "fl-image-still");
  });
  // A hand-edited URL no longer matches the uploaded still frame
  document.getElementById("fl-image")!.addEventListener("input", () => {
    (document.getElementById("fl-image-still") as HTMLInputElement).value = "";
  });
  const borderCheck = document.getElementById("fl-border") as HTMLInputElement;
  borderCheck.addEventListener("change", () => {
    (document.getElementById("fl-border-color") as HTMLInputElement).disabled = !borderCheck.checked;
  });
}

function saveCellForm(cellId: string, safeIdx: number, existing: LinkVariant): void {
  if (!state) return;
  const cell = state.boardState.cells[cellId];
  if (!cell) return;

  existing.uri = fieldValue("fl-url").trim();
  existing.title = fieldValue("fl-title").trim();
  existing.image = fieldValue("fl-image").trim();
  existing.description = fieldValue("fl-description").trim();
  existing.badge = fieldValue("fl-badge").trim();
  const imageStill = fieldValue("fl-image-still");
  if (existing.image && imageStill) existing.imageStill = imageStill;
  else delete existing.imageStill;
  if ((document.getElementById("fl-fill-cell") as HTMLInputElement).checked) existing.fillCell = true;
  else delete existing.fillCell;
  existing.cellBackgroundColor = fieldValue("fl-cell-bg");
  existing.cellBackgroundOpacity = readOpacity("fl-cell-opacity", 1);
  if ((document.getElementById("fl-blur") as HTMLInputElement).checked) delete existing.noBlur;
  else existing.noBlur = true;
  if ((document.getElementById("fl-border") as HTMLInputElement).checked) {
    existing.borderColor = (document.getElementById("fl-border-color") as HTMLInputElement).value;
  } else {
    delete existing.borderColor;
  }
  existing.badgeTextColor = fieldValue("fl-badge-text");
  existing.badgeBackgroundColor = fieldValue("fl-badge-bg");
  existing.textColor = fieldValue("fl-text-color");
  existing.titleOpacity = readOpacity("fl-title-opacity", 1);
  existing.descriptionVisibility = fieldValue("fl-description-visibility") as LinkAppearance["descriptionVisibility"];
  existing.descriptionColor = fieldValue("fl-description-color");
  existing.descriptionOpacity = readOpacity("fl-description-opacity", 0.75);
  existing.infoSize = fieldValue("fl-info-size") as LinkAppearance["infoSize"];
  existing.backgroundColor = fieldValue("fl-bg-color");
  existing.backgroundOpacity = readOpacity("fl-opacity", 0.5);
  existing.infoBackgroundSize = fieldValue("fl-info-bg-size") as LinkAppearance["infoBackgroundSize"];

  cell.weights[safeIdx] = Math.max(1, parseInt(fieldValue("fl-weight"), 10) || 1);

  const rowSpanInput = document.getElementById("fl-row-span") as HTMLInputElement | null;
  const colSpanInput = document.getElementById("fl-col-span") as HTMLInputElement | null;
  const rowSpan = rowSpanInput ? parseInt(rowSpanInput.value, 10) || 1 : null;
  const colSpan = colSpanInput ? parseInt(colSpanInput.value, 10) || 1 : null;

  commitCellVariant(cell, safeIdx, existing);
  // May open its own confirm dialog when the cell grows over other links.
  if (rowSpan !== null && colSpan !== null) resizeCell(cellId, rowSpan, colSpan);
}

function commitCellVariant(cell: Cell, index: number, link: LinkVariant): void {
  if (!state) return;
  cell.links[index] = link;
  cell.weights[index] ??= 1;
  cell.currentEditingIndex = index;
  cell.rotationEnabled = getActiveLinks(cell).length >= 2;
  state.isDirty = true;
  closeModal();
  renderPage();
}

function showJoinSettings(link: LinkVariant, commit: () => void): void {
  const savedGoal = isMemberGoal(link.memberGoal) ? link.memberGoal : undefined;
  modalBody.innerHTML = `
    <form id="join-settings">
      <fieldset class="settings-section">
        <div class="form-group">
          <label for="fj-title">Title</label>
          <input id="fj-title" type="text" value="${escHtml(link.title)}">
        </div>
        <div class="form-group">
          <label for="fj-goal">Member goal (optional)</label>
          <input id="fj-goal" type="number" min="1" step="1" value="${savedGoal?.target ?? ""}">
        </div>
        <div class="form-group">
          <label for="fj-description">Description</label>
          <textarea id="fj-description" aria-describedby="fj-variables" placeholder="Help us reach {goal} members!">${escHtml(link.description)}</textarea>
          <small class="input-status" id="fj-variables">Use {members} for the current count, {goal} for the target, and {remaining} for the number still needed.</small>
        </div>
        <div class="form-group">
          <label for="fj-button">Button text</label>
          <input id="fj-button" type="text" value="${escHtml(link.buttonText || joinDefaults.buttonText)}">
        </div>
        ${colorField("fj-background", "Background color", link.cellBackgroundColor ?? joinDefaults.cellBackgroundColor)}
        <div class="form-group">
          <label for="fj-picture">Background picture</label>
          <div class="input-with-action">
            <input id="fj-picture" type="text" value="${escHtml(link.image)}" placeholder="https://...">
            <button type="button" class="btn-secondary" id="fj-upload">Choose file</button>
          </div>
          <span class="input-status" id="fj-upload-status"></span>
        </div>
        <div class="form-row">
          ${colorField("fj-button-bg", "Button background color", link.buttonBackgroundColor ?? joinDefaults.buttonBackgroundColor)}
          ${colorField("fj-button-color", "Button text color", link.buttonTextColor ?? joinDefaults.buttonTextColor)}
        </div>
      </fieldset>
      <p class="form-error" id="fj-error" role="alert" hidden></p>
      <div class="form-buttons">
        <button type="button" class="btn-cancel" id="fj-cancel">Cancel</button>
        <button type="submit" class="btn-primary">Save</button>
      </div>
    </form>`;
  const form = modalBody.querySelector<HTMLFormElement>("#join-settings")!;
  const fields = form.querySelector("fieldset")!;
  const save = form.querySelector<HTMLButtonElement>('[type="submit"]')!;
  const goal = form.querySelector<HTMLInputElement>("#fj-goal")!;
  const error = form.querySelector<HTMLElement>("#fj-error")!;
  form.querySelector("#fj-cancel")!.addEventListener("click", closeModal);
  const upload = form.querySelector<HTMLButtonElement>("#fj-upload")!;
  upload.addEventListener("click", () => {
    pickAndUploadImage("fj-picture", "fj-upload-status", undefined, (busy) => {
      save.disabled = upload.disabled = busy;
    });
  });
  goal.addEventListener("input", () => { error.hidden = true; });
  form.addEventListener("submit", async (event) => {
    event.preventDefault();
    if (!state || save.disabled) return;
    error.hidden = true;
    const target = goal.valueAsNumber;
    if (goal.value && target !== savedGoal?.target) {
      save.disabled = fields.disabled = true;
      const count = await apiGet<MemberCountResponse>(ApiEndpoint.MemberCount)
        .then((result) => result.memberCount).catch(() => null);
      if (!form.isConnected) return;
      save.disabled = fields.disabled = false;
      if (count == null || !Number.isSafeInteger(target) || target <= count) {
        error.textContent = count == null ? "The member count is unavailable. Try saving again."
          : `Enter a whole-number goal above the current ${count.toLocaleString()} members.`;
        error.hidden = false;
        goal.focus();
        return;
      }
      state.memberCount = count;
      link.memberGoal = { floor: count, target };
    } else if (!goal.value) {
      delete link.memberGoal;
    }

    link.title = fieldValue("fj-title").trim();
    link.description = fieldValue("fj-description").trim();
    link.buttonText = fieldValue("fj-button").trim() || joinDefaults.buttonText;
    link.cellBackgroundColor = fieldValue("fj-background");
    link.image = fieldValue("fj-picture").trim();
    link.buttonBackgroundColor = fieldValue("fj-button-bg");
    link.buttonTextColor = fieldValue("fj-button-color");
    commit();
  });
}

function timeZoneSelectHTML(value: string): string {
  // Fallback for environments without Intl.supportedValuesOf
  if (typeof Intl.supportedValuesOf !== "function") {
    return `<input type="text" id="fe-timezone" value="${escHtml(value)}" placeholder="e.g. America/New_York">`;
  }

  const zones = Intl.supportedValuesOf("timeZone");
  let found = !value;
  let html = `<select id="fe-timezone"><option value=""${value ? "" : " selected"}>None (show times as written)</option>`;

  let openRegion = "";
  for (const tz of zones) {
    const slash = tz.indexOf("/");
    const region = slash === -1 ? "Other" : tz.slice(0, slash);
    if (region !== openRegion) {
      if (openRegion) html += "</optgroup>";
      html += `<optgroup label="${escHtml(region)}">`;
      openRegion = region;
    }
    const label = slash === -1 ? tz : tz.slice(slash + 1).replace(/_/g, " ");
    const selected = tz === value ? " selected" : "";
    if (selected) found = true;
    html += `<option value="${escHtml(tz)}"${selected}>${escHtml(label)}</option>`;
  }
  if (openRegion) html += "</optgroup>";

  if (!found) {
    // Stored zone missing from the list (e.g. renamed) — keep it selectable
    html += `<option value="${escHtml(value)}" selected>${escHtml(value)}</option>`;
  }
  return html + "</select>";
}

export function openEventForm(page: Page, eventId?: string): void {
  const existing = eventId ? page.events?.[eventId] : undefined;
  const event: CalendarEvent = existing ?? newCalendarEvent();

  openModal(existing ? "Edit Event" : "Add Event");
  modalBody.innerHTML = `
    <div class="form-group">
      <label>Title</label>
      <input type="text" id="fe-title" value="${escHtml(event.title)}">
    </div>
    <div class="form-group">
      <label>Description</label>
      <textarea id="fe-description">${escHtml(event.description)}</textarea>
    </div>
    <div class="form-group">
      <label>Link (optional)</label>
      <input type="text" id="fe-link" value="${escHtml(event.link)}" placeholder="https://...">
    </div>
    <div class="form-row">
      <div class="form-group">
        <label>Start Date</label>
        <input type="date" id="fe-date-begin" value="${escHtml(event.dateBegin)}">
      </div>
      <div class="form-group">
        <label>End Date</label>
        <input type="date" id="fe-date-end" value="${escHtml(event.dateEnd)}">
      </div>
    </div>
    <div class="form-row">
      <div class="form-group">
        <label>Start Time (optional)</label>
        <input type="text" id="fe-hour-begin" value="${escHtml(event.hourBegin)}" placeholder="e.g. 2:00 PM">
      </div>
      <div class="form-group">
        <label>End Time (optional)</label>
        <input type="text" id="fe-hour-end" value="${escHtml(event.hourEnd)}" placeholder="e.g. 4:00 PM">
      </div>
    </div>
    <div class="form-group">
      <label>Time Zone</label>
      ${timeZoneSelectHTML(event.timezone ?? "")}
    </div>
    <div class="form-row">
      <div class="form-group">
        <label>BG Color</label>
        <input type="color" id="fe-bg-color" value="${event.backgroundColor}">
      </div>
      <div class="form-group">
        <label>Text Color</label>
        <input type="color" id="fe-fg-color" value="${event.foregroundColor}">
      </div>
    </div>
    <div class="form-error hidden" id="fe-error"></div>
    <div class="form-buttons">
      <button class="btn-cancel" id="fe-cancel">Cancel</button>
      <button class="btn-primary" id="fe-save">Save</button>
    </div>`;

  document.getElementById("fe-cancel")!.addEventListener("click", closeModal);
  document.getElementById("fe-save")!.addEventListener("click", () => {
    const draft: CalendarEvent = {
      id: event.id,
      title: (document.getElementById("fe-title") as HTMLInputElement).value.trim(),
      description: (document.getElementById("fe-description") as HTMLTextAreaElement).value.trim(),
      link: (document.getElementById("fe-link") as HTMLInputElement).value.trim(),
      dateBegin: (document.getElementById("fe-date-begin") as HTMLInputElement).value,
      dateEnd: (document.getElementById("fe-date-end") as HTMLInputElement).value,
      hourBegin: (document.getElementById("fe-hour-begin") as HTMLInputElement).value.trim(),
      hourEnd: (document.getElementById("fe-hour-end") as HTMLInputElement).value.trim(),
      timezone: (document.getElementById("fe-timezone") as HTMLSelectElement | HTMLInputElement).value.trim(),
      backgroundColor: (document.getElementById("fe-bg-color") as HTMLInputElement).value,
      foregroundColor: (document.getElementById("fe-fg-color") as HTMLInputElement).value,
    };

    const error = validateEvent(draft);
    const errorEl = document.getElementById("fe-error")!;
    if (error) {
      errorEl.textContent = error;
      errorEl.classList.remove("hidden");
      return;
    }

    page.events = page.events ?? {};
    page.events[draft.id] = draft;
    if (state) state.isDirty = true;
    closeModal();
    renderPage();
  });
}

export function openPageForm(page: Page): void {
  if (!state) return;
  const { board } = state.boardState;
  const { template, navigation } = getHeaderSettings(board);
  openModal("Settings");
  modalBody.innerHTML = `
    <fieldset class="settings-section">
      <legend>Header settings</legend>
      ${selectField("fp-header-template", "Header template", template, [
        ["current", "Only current page title"], ["all", "All titles"], ["none", "No header"],
      ])}
    </fieldset>
    <fieldset class="settings-section">
      <legend>Navigation buttons</legend>
      <div class="form-group">
        <label class="form-check"><input type="radio" name="fp-navigation" value="header"> Navigation in header</label>
        <label class="form-check"><input type="radio" name="fp-navigation" value="centered"> Centered</label>
        <label class="form-check"><input type="radio" name="fp-navigation" value="none"> No navigation button</label>
      </div>
    </fieldset>
    <fieldset class="settings-section">
      <legend>Current page settings</legend>
      <div class="form-group">
        <label for="fp-title">Title</label>
        <input type="text" id="fp-title" value="${escHtml(page.title)}">
      </div>
      <div class="form-row">
        <div class="form-group">
          <label for="fp-bg">Background Color</label>
          <input type="color" id="fp-bg" value="${escHtml(page.backgroundColor)}">
        </div>
        <div class="form-group">
          <label for="fp-fg">Foreground Color</label>
          <input type="color" id="fp-fg" value="${escHtml(page.foregroundColor)}">
        </div>
      </div>
      <div class="form-group">
        <label for="fp-bg-image">Background Image (leave empty to clear)</label>
        <div class="input-with-action">
          <input type="text" id="fp-bg-image" value="${escHtml(page.backgroundImage)}" placeholder="https://...">
          <button type="button" id="fp-bg-image-pick" class="btn-secondary">Choose file</button>
        </div>
        <span id="fp-bg-image-status" class="input-status"></span>
      </div>
    </fieldset>
    <div class="form-buttons">
      <button class="btn-cancel" id="fp-cancel">Cancel</button>
      <button class="btn-primary" id="fp-save">Save</button>
    </div>`;

  const templateSelect = document.getElementById("fp-header-template") as HTMLSelectElement;
  const radios = modalBody.querySelectorAll<HTMLInputElement>('[name="fp-navigation"]');
  let preferred = navigation;
  const updateNavigation = () => {
    const allowHeader = templateSelect.value === "current";
    const selected = !allowHeader && preferred === "header" ? "centered" : preferred;
    radios.forEach((radio) => {
      radio.disabled = radio.value === "header" && !allowHeader;
      radio.checked = radio.value === selected;
    });
  };
  radios.forEach((radio) => radio.addEventListener("change", () => {
    preferred = radio.value as NavigationButtons;
  }));
  updateNavigation();
  templateSelect.addEventListener("change", updateNavigation);

  document.getElementById("fp-cancel")!.addEventListener("click", closeModal);
  document.getElementById("fp-bg-image-pick")!.addEventListener("click", () => {
    pickAndUploadImage("fp-bg-image", "fp-bg-image-status");
  });
  document.getElementById("fp-save")!.addEventListener("click", () => {
    board.headerTemplate = templateSelect.value as HeaderTemplate;
    board.navigationButtons = modalBody.querySelector<HTMLInputElement>('[name="fp-navigation"]:checked')!.value as NavigationButtons;
    delete board.hidePageCount;
    delete board.hidePageTitles;
    delete board.hideHeader;
    delete board.arrowsInHeader;
    page.title = (document.getElementById("fp-title") as HTMLInputElement).value.trim() || page.title;
    page.backgroundColor = (document.getElementById("fp-bg") as HTMLInputElement).value;
    page.foregroundColor = (document.getElementById("fp-fg") as HTMLInputElement).value;
    page.backgroundImage = (document.getElementById("fp-bg-image") as HTMLInputElement).value.trim();
    if (state) state.isDirty = true;
    closeModal();
    renderPage();
  });
}
