import type { LinkVariant, MemberGoal } from "../shared/api.ts";
import { isMemberGoal, joinDefaults } from "../shared/links.ts";
import { colorWithOpacity, escHtml } from "./helpers.ts";
import type { AppState } from "./state.ts";

type JoinView = Pick<AppState, "memberCount" | "subredditName" | "isEditMode" | "joinStatus">;

function progressHTML(goal: MemberGoal, members: number | null): string {
  const { floor, target } = goal;
  const now = members === null ? null : Math.max(floor, Math.min(target, members));
  const percent = now === null ? 0 : (now - floor) / (target - floor) * 100;
  const label = members === null ? `Goal of ${target.toLocaleString()} members`
    : `${members.toLocaleString()} of ${target.toLocaleString()} members`;
  return `<div class="join-meter" role="progressbar" aria-label="Member goal" aria-valuemin="${floor}" aria-valuemax="${target}"
    ${now === null ? "" : `aria-valuenow="${now}"`} aria-valuetext="${label}" title="${label}">
    <div class="join-fill" style="width:${percent}%"></div></div>`;
}

function textOnBackground(hex: string): string {
  const linear = (start: number) => {
    const channel = parseInt(hex.slice(start, start + 2), 16) / 255;
    return channel <= 0.04045 ? channel / 12.92 : ((channel + 0.055) / 1.055) ** 2.4;
  };
  const luminance = 0.2126 * linear(1) + 0.7152 * linear(3) + 0.0722 * linear(5);
  return luminance > 0.179 ? "#000" : "#fff";
}

export function renderJoinContent(link: LinkVariant, view: JoinView): string {
  const goal = isMemberGoal(link.memberGoal) ? link.memberGoal : undefined;
  const { memberCount, subredditName } = view;
  const numbers = {
    goal: goal?.target,
    members: memberCount,
    remaining: goal && memberCount !== null ? Math.max(0, goal.target - memberCount) : null,
  };
  const description = link.description.replace(/\{(goal|members|remaining)\}/g,
    (_, key: keyof typeof numbers) => numbers[key]?.toLocaleString() ?? "—");
  const background = link.cellBackgroundColor ?? joinDefaults.cellBackgroundColor;
  const buttonBg = link.buttonBackgroundColor ?? joinDefaults.buttonBackgroundColor;
  const buttonColor = link.buttonTextColor ?? joinDefaults.buttonTextColor;
  const buttonStyle = `background-color:${colorWithOpacity(buttonBg, 1)};color:${colorWithOpacity(buttonColor, 1)}`;
  const status = view.isEditMode ? "ready" : view.joinStatus;
  const label = status === "joined" ? "Joined" : status === "pending" ? "Joining…"
    : (link.buttonText || joinDefaults.buttonText).replaceAll("{subname}", () => subredditName);
  const button = view.isEditMode
    ? `<span class="join-button" style="${buttonStyle}">${escHtml(label)}</span>`
    : `<button class="join-button" type="button" style="${buttonStyle}" data-action="join"
        title="${status === "ready" ? "Join" : label} r/${escHtml(subredditName)}"${status === "ready" ? "" : " disabled"}>${escHtml(label)}</button>`;
  return `<div class="join-surface" style="background-color:${colorWithOpacity(background, 1)};color:${link.image ? "#fff" : textOnBackground(background)}">
    ${link.image ? `<div class="join-picture"><img src="${escHtml(link.image)}" alt="" loading="lazy"></div>` : ""}
    ${goal ? progressHTML(goal, memberCount) : ""}
    <div class="join-content">
      ${link.title ? `<div class="join-title">${escHtml(link.title)}</div>` : ""}
      ${description ? `<div class="join-description">${escHtml(description)}</div>` : ""}
      ${button}
    </div>
  </div>`;
}
