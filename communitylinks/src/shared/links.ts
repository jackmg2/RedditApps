import type { CellTemplate, LinkVariant, MemberGoal } from "./api.ts";

export const joinDefaults = {
  buttonText: "Join r/{subname}",
  cellBackgroundColor: "#163c38",
  buttonBackgroundColor: "#e4fff5",
  buttonTextColor: "#133a31",
} as const;

export function isMemberGoal(goal: MemberGoal | undefined): goal is MemberGoal {
  return !!goal && Number.isSafeInteger(goal.floor) && goal.floor >= 0 &&
    Number.isSafeInteger(goal.target) && goal.target > goal.floor;
}

export function newLink(id: string, template: CellTemplate = "classic"): LinkVariant {
  return {
    id,
    uri: "",
    title: "",
    image: "",
    textColor: "#FFFFFF",
    backgroundColor: "#000000",
    backgroundOpacity: 0.5,
    description: "",
    clickCount: 0,
    ...(template === "join" && {
      template,
      ...joinDefaults,
    }),
  };
}

export function isLinkEmpty(link: LinkVariant): boolean {
  return link.template !== "join" && !link.uri && !link.title && !link.image && !link.description && !link.badge;
}
