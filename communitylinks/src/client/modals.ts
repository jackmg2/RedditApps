import { navigateTo } from "@devvit/web/client";
import type { LinkVariant, PageType } from "../shared/api.ts";
import { modalBody, modalCloseBtn, modalOverlay, modalTitle } from "./dom.ts";
import { colorWithOpacity, escHtml, getLinkAppearance } from "./helpers.ts";

export function openModal(title: string): void {
  modalTitle.textContent = title;
  modalBody.innerHTML = "";
  modalOverlay.classList.remove("hidden");
  // Body keeps its scroll offset while hidden (display:none), so reset it on every open.
  modalBody.scrollTop = 0;
}

export function closeModal(): void {
  modalOverlay.classList.add("hidden");
  modalBody.innerHTML = "";
}

export function setupModalOverlay(): void {
  // A drag across the card edge can dispatch its click to the overlay in either direction.
  let pressedBackdrop = false;
  modalOverlay.addEventListener("pointerdown", (e) => {
    pressedBackdrop = e.target === modalOverlay;
  });
  modalOverlay.addEventListener("click", (e) => {
    if (
      pressedBackdrop && e.target === modalOverlay &&
      document.elementFromPoint(e.clientX, e.clientY) === modalOverlay
    ) {
      closeModal();
    }
  });
  modalCloseBtn.addEventListener("click", closeModal);
}

export function showConfirmDialog(message: string, onConfirm: () => void): void {
  openModal("Confirm");
  modalBody.innerHTML = `
    <p class="confirm-msg">${escHtml(message)}</p>
    <div class="form-buttons">
      <button class="btn-cancel" id="confirm-cancel">Cancel</button>
      <button class="btn-primary danger" id="confirm-ok">Confirm</button>
    </div>`;

  document.getElementById("confirm-cancel")!.addEventListener("click", closeModal);
  document.getElementById("confirm-ok")!.addEventListener("click", () => {
    closeModal();
    onConfirm();
  });
}

export function showAddPageDialog(
  onCreate: (title: string, type: PageType) => void,
): void {
  openModal("Add Page");
  modalBody.innerHTML = `
    <div class="form-group">
      <label>Title</label>
      <input type="text" id="ap-title" value="New Page">
    </div>
    <div class="form-group">
      <label>Page Type</label>
      <select id="ap-type">
        <option value="grid" selected>Link grid</option>
        <option value="calendar">Event calendar</option>
      </select>
    </div>
    <div class="form-buttons">
      <button class="btn-cancel" id="ap-cancel">Cancel</button>
      <button class="btn-primary" id="ap-create">Create</button>
    </div>`;

  document.getElementById("ap-cancel")!.addEventListener("click", closeModal);
  document.getElementById("ap-create")!.addEventListener("click", () => {
    const title =
      (document.getElementById("ap-title") as HTMLInputElement).value.trim() ||
      "New Page";
    const type = (document.getElementById("ap-type") as HTMLSelectElement)
      .value as PageType;
    closeModal();
    onCreate(title, type);
  });
}

export function showInfoPopup(link: LinkVariant): void {
  const { descriptionColor, descriptionOpacity } = getLinkAppearance(link);
  openModal("Info");
  modalBody.innerHTML = `
    <p class="info-popup-text" style="color:${colorWithOpacity(descriptionColor, descriptionOpacity)}">${escHtml(link.description)}</p>
    <div class="form-buttons">
      <button class="btn-primary" id="info-close">Close</button>
    </div>`;
  document.getElementById("info-close")!.addEventListener("click", closeModal);
}

export function showJoinFallback(subredditName: string): void {
  const name = escHtml(subredditName);
  openModal(`Join r/${subredditName}`);
  modalBody.innerHTML = `
    <p class="confirm-msg">Joining from this cell was unavailable. You can join from the community page.</p>
    <div class="form-buttons">
      <button class="btn-cancel" id="join-close">Close</button>
      <button class="btn-primary" id="join-open">Open r/${name}</button>
    </div>`;
  document.getElementById("join-close")!.addEventListener("click", closeModal);
  document.getElementById("join-open")!.addEventListener("click", () => {
    closeModal();
    navigateTo(`https://www.reddit.com/r/${encodeURIComponent(subredditName)}/`);
  });
}
