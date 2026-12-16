// src/shared/api.ts
var ApiEndpoint = {
  Init: "/api/init",
  Save: "/api/save",
  Click: "/api/click",
  Join: "/api/join",
  MemberCount: "/api/member-count",
  Impression: "/api/impression",
  Analytics: "/api/analytics",
  Settings: "/api/settings",
  DeleteBoard: "/api/board",
  UploadImage: "/api/upload-image",
  Migrate: "/api/migrate",
  OnPostCreate: "/internal/menu/post-create",
  OnFormCreateDashboard: "/internal/form/create-dashboard",
  OnModAction: "/internal/triggers/mod-action",
  OnAppInstall: "/internal/triggers/app-install",
  OnAppUpgrade: "/internal/triggers/app-upgrade",
  CheckForUpdates: "/internal/scheduler/check-for-updates",
  CheckRemovedBoard: "/internal/scheduler/check-removed-board"
};

// src/client/api.ts
async function apiPost(endpoint, body) {
  const res = await fetch(endpoint, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(body)
  });
  if (!res.ok) throw new Error(`Request failed (${res.status})`);
  return res.json();
}
async function apiGet(endpoint) {
  const res = await fetch(endpoint);
  return res.json();
}

// src/client/dom.ts
var appEl = document.getElementById("app");
var pageBackgroundEl = document.getElementById("page-background");
var pageTitleEl = document.getElementById("page-title");
var pageTitlesEl = document.getElementById("page-titles");
var primaryTitlesEl = document.getElementById("primary-titles");
var morePagesEl = document.getElementById("more-pages");
var moreTitlesEl = document.getElementById("more-titles");
var editorPageEl = document.getElementById("editor-page");
var prevBtn = document.getElementById("prev-page");
var nextBtn = document.getElementById("next-page");
var editToggleBtn = document.getElementById("edit-toggle");
var editToolbarEl = document.getElementById("edit-toolbar");
var gridEl = document.getElementById("grid");
var emptyStateEl = document.getElementById("empty-state");
var modalOverlay = document.getElementById("modal-overlay");
var modalCard = document.getElementById("modal-card");
var modalTitle = document.getElementById("modal-title");
var modalCloseBtn = document.getElementById("modal-close-btn");
var modalBody = document.getElementById("modal-body");
var migrateBtnEl = document.getElementById("btn-migrate");
function showEmpty(msg) {
  prevBtn.hidden = nextBtn.hidden = true;
  gridEl.classList.add("hidden");
  emptyStateEl.classList.remove("hidden");
  document.getElementById("empty-msg").textContent = msg;
}

// node_modules/@devvit/protos/json/devvit/ui/effects/v1alpha/effect.js
var EffectType;
(function(EffectType2) {
  EffectType2[EffectType2["EFFECT_REALTIME_SUB"] = 0] = "EFFECT_REALTIME_SUB";
  EffectType2[EffectType2["EFFECT_RERENDER_UI"] = 1] = "EFFECT_RERENDER_UI";
  EffectType2[EffectType2["EFFECT_RELOAD_PART"] = 2] = "EFFECT_RELOAD_PART";
  EffectType2[EffectType2["EFFECT_SHOW_FORM"] = 3] = "EFFECT_SHOW_FORM";
  EffectType2[EffectType2["EFFECT_SHOW_TOAST"] = 4] = "EFFECT_SHOW_TOAST";
  EffectType2[EffectType2["EFFECT_NAVIGATE_TO_URL"] = 5] = "EFFECT_NAVIGATE_TO_URL";
  EffectType2[EffectType2["EFFECT_SET_INTERVALS"] = 7] = "EFFECT_SET_INTERVALS";
  EffectType2[EffectType2["EFFECT_CREATE_ORDER"] = 8] = "EFFECT_CREATE_ORDER";
  EffectType2[EffectType2["EFFECT_WEB_VIEW"] = 9] = "EFFECT_WEB_VIEW";
  EffectType2[EffectType2["EFFECT_CAN_RUN_AS_USER"] = 11] = "EFFECT_CAN_RUN_AS_USER";
  EffectType2[EffectType2["EFFECT_TELEMETRY"] = 12] = "EFFECT_TELEMETRY";
  EffectType2[EffectType2["EFFECT_UPDATE_REQUEST_CONTEXT"] = 13] = "EFFECT_UPDATE_REQUEST_CONTEXT";
  EffectType2[EffectType2["EFFECT_SCREENSHOT_RESPONSE"] = 14] = "EFFECT_SCREENSHOT_RESPONSE";
  EffectType2[EffectType2["EFFECT_LOGIN_PROMPT"] = 15] = "EFFECT_LOGIN_PROMPT";
  EffectType2[EffectType2["EFFECT_PROMOTED_TELEMETRY"] = 16] = "EFFECT_PROMOTED_TELEMETRY";
  EffectType2[EffectType2["EFFECT_EXPOSE_EXPERIMENT"] = 17] = "EFFECT_EXPOSE_EXPERIMENT";
  EffectType2[EffectType2["EFFECT_SHOW_WEB_VIEW"] = 18] = "EFFECT_SHOW_WEB_VIEW";
  EffectType2[EffectType2["UNRECOGNIZED"] = -1] = "UNRECOGNIZED";
})(EffectType || (EffectType = {}));

// node_modules/@devvit/protos/json/devvit/ui/effects/web_view/v1alpha/user_progress.js
var WebViewUserProgressEffect_State;
(function(WebViewUserProgressEffect_State2) {
  WebViewUserProgressEffect_State2[WebViewUserProgressEffect_State2["UNSPECIFIED"] = 0] = "UNSPECIFIED";
  WebViewUserProgressEffect_State2[WebViewUserProgressEffect_State2["STARTED"] = 1] = "STARTED";
  WebViewUserProgressEffect_State2[WebViewUserProgressEffect_State2["COMPLETED"] = 2] = "COMPLETED";
  WebViewUserProgressEffect_State2[WebViewUserProgressEffect_State2["UNRECOGNIZED"] = -1] = "UNRECOGNIZED";
})(WebViewUserProgressEffect_State || (WebViewUserProgressEffect_State = {}));

// node_modules/@devvit/protos/json/devvit/ui/effects/web_view/v1alpha/post_message.js
var WebViewInternalMessageScope;
(function(WebViewInternalMessageScope2) {
  WebViewInternalMessageScope2[WebViewInternalMessageScope2["CLIENT"] = 0] = "CLIENT";
  WebViewInternalMessageScope2[WebViewInternalMessageScope2["UNRECOGNIZED"] = -1] = "UNRECOGNIZED";
})(WebViewInternalMessageScope || (WebViewInternalMessageScope = {}));

// node_modules/@devvit/shared-types/client/emit-effect.js
var webViewInternalMessageType = "devvit-internal";
var emitEffect = (effect, requestId) => {
  const message = {
    ...effect,
    realtimeEffect: effect.realtime,
    // to-do: remove deprecated field.
    id: requestId,
    scope: WebViewInternalMessageScope.CLIENT,
    type: webViewInternalMessageType
  };
  if (effect.showToast || effect.navigateToUrl) {
    message.effect = effect;
  }
  parent.postMessage(message, "*");
};
var emitEffectWithResponse = (effect) => {
  return new Promise((resolve) => {
    const message = {
      ...effect,
      realtimeEffect: effect.realtime,
      // to-do: remove deprecated field.
      scope: WebViewInternalMessageScope.CLIENT,
      type: webViewInternalMessageType
    };
    if (effect.showForm || effect.type === EffectType.EFFECT_CAN_RUN_AS_USER) {
      message.effect = effect;
    }
    const id = crypto.randomUUID();
    message.id = id;
    const handleEffect = (event) => {
      if (event.data?.type === "devvit-message" && event.data?.data?.id === id) {
        resolve(event.data.data);
        removeEventListener("message", handleEffect);
      }
    };
    addEventListener("message", handleEffect);
    parent.postMessage(message, "*");
  });
};

// node_modules/@devvit/shared-types/user-progress.js
var userProgressStateHeader = "x-devvit-user-progress";

// node_modules/@devvit/client/effects/user-progress.js
var userProgressFetch = /* @__PURE__ */ Symbol.for("@devvit/client/user-progress");
function initUserProgress() {
  const fetch2 = globalThis.fetch;
  if (fetch2[userProgressFetch])
    return;
  const wrappedFetch = async (input, init2) => {
    const response = await fetch2(input, init2);
    const url = new URL(input instanceof Request ? input.url : input, location.href);
    if (url.origin === location.origin && url.pathname.startsWith("/api/") && !response.redirected) {
      try {
        notifyUserProgress(response);
      } catch (error) {
        console.error("Failed to deliver user progress notification", error);
      }
    }
    return response;
  };
  wrappedFetch[userProgressFetch] = true;
  globalThis.fetch = wrappedFetch;
}
function notifyUserProgress(response) {
  const progress = response.headers.get(userProgressStateHeader);
  const state2 = progress === "STARTED" ? WebViewUserProgressEffect_State.STARTED : progress === "COMPLETED" ? WebViewUserProgressEffect_State.COMPLETED : void 0;
  if (state2 !== void 0) {
    emitEffect({ type: EffectType.EFFECT_WEB_VIEW, userProgress: { state: state2 } });
  }
}

// node_modules/@devvit/protos/json/devvit/ui/effects/web_view/v1alpha/immersive_mode.js
var WebViewImmersiveMode;
(function(WebViewImmersiveMode2) {
  WebViewImmersiveMode2[WebViewImmersiveMode2["UNSPECIFIED"] = 0] = "UNSPECIFIED";
  WebViewImmersiveMode2[WebViewImmersiveMode2["INLINE_MODE"] = 1] = "INLINE_MODE";
  WebViewImmersiveMode2[WebViewImmersiveMode2["IMMERSIVE_MODE"] = 2] = "IMMERSIVE_MODE";
  WebViewImmersiveMode2[WebViewImmersiveMode2["UNRECOGNIZED"] = -1] = "UNRECOGNIZED";
})(WebViewImmersiveMode || (WebViewImmersiveMode = {}));

// node_modules/@devvit/client/effects/web-view-mode.js
var modeListeners = /* @__PURE__ */ new Set();
function getWebViewMode() {
  return webViewMode(devvit.webViewMode);
}
function initWebViewMode() {
  addEventListener("message", onWebViewMessage);
}
function onWebViewMessage(ev) {
  if (ev.data?.type !== "devvit-message")
    return;
  if (!ev.data?.data?.immersiveModeEvent)
    return;
  const mode = getWebViewMode();
  for (const listener of modeListeners)
    listener(mode);
}
function webViewMode(mode) {
  switch (mode) {
    case WebViewImmersiveMode.IMMERSIVE_MODE:
      return "expanded";
    case WebViewImmersiveMode.INLINE_MODE:
    case WebViewImmersiveMode.UNRECOGNIZED:
    case WebViewImmersiveMode.UNSPECIFIED:
    case void 0:
      return "inline";
    default:
      mode;
      throw Error(`${mode} not a WebViewImmersiveMode`);
  }
}

// node_modules/@devvit/client/clientContext.js
var context = globalThis.devvit?.context;

// node_modules/@devvit/client/effects/login-prompt.js
function showLoginPrompt() {
  void emitEffect({
    type: EffectType.EFFECT_LOGIN_PROMPT,
    loginPrompt: {}
  });
}

// node_modules/@devvit/shared-types/thing-navigation.js
function resolveNavigationInput(thingOrUrl) {
  if (typeof thingOrUrl === "string") {
    return thingOrUrl;
  }
  const { url, permalink } = thingOrUrl;
  if (permalink === void 0) {
    return url;
  }
  try {
    if (new URL(url).pathname !== permalink) {
      return new URL(permalink, "https://www.reddit.com").toString();
    }
  } catch {
    return new URL(permalink, "https://www.reddit.com").toString();
  }
  return url;
}

// node_modules/@devvit/shared-types/web-view-scripts-constants.js
var devvitScriptFileName = "devvit.v1.min.js";
var devvitScriptUrl = `https://webview.devvit.net/scripts/${devvitScriptFileName}`;

// node_modules/@devvit/client/effects/navigate-to.js
function navigateTo(url) {
  const inputUrl = resolveNavigationInput(url);
  let normalizedUrl;
  try {
    normalizedUrl = new URL(inputUrl).toString();
  } catch {
    throw new TypeError(`Invalid URL: ${inputUrl}`);
  }
  emitNavigationEffect(normalizedUrl);
}
function emitNavigationEffect(url) {
  void emitEffect({
    navigateToUrl: { url },
    type: 5
  });
}

// node_modules/@devvit/protos/json/reddit/devvit/app_permission/v1/app_permission.js
var ConsentStatus;
(function(ConsentStatus2) {
  ConsentStatus2[ConsentStatus2["CONSENT_STATUS_UNKNOWN"] = 0] = "CONSENT_STATUS_UNKNOWN";
  ConsentStatus2[ConsentStatus2["REVOKED"] = 1] = "REVOKED";
  ConsentStatus2[ConsentStatus2["GRANTED"] = 2] = "GRANTED";
  ConsentStatus2[ConsentStatus2["UNRECOGNIZED"] = -1] = "UNRECOGNIZED";
})(ConsentStatus || (ConsentStatus = {}));
var Scope;
(function(Scope2) {
  Scope2[Scope2["SCOPE_UNKNOWN"] = 0] = "SCOPE_UNKNOWN";
  Scope2[Scope2["SUBMIT_POST"] = 1] = "SUBMIT_POST";
  Scope2[Scope2["SUBMIT_COMMENT"] = 2] = "SUBMIT_COMMENT";
  Scope2[Scope2["SUBSCRIBE_TO_SUBREDDIT"] = 3] = "SUBSCRIBE_TO_SUBREDDIT";
  Scope2[Scope2["UNRECOGNIZED"] = -1] = "UNRECOGNIZED";
})(Scope || (Scope = {}));

// node_modules/@devvit/protos/json/devvit/ui/effects/web_view/v1alpha/context.js
var Client;
(function(Client2) {
  Client2[Client2["CLIENT_UNSPECIFIED"] = 0] = "CLIENT_UNSPECIFIED";
  Client2[Client2["ANDROID"] = 1] = "ANDROID";
  Client2[Client2["IOS"] = 2] = "IOS";
  Client2[Client2["SHREDDIT"] = 3] = "SHREDDIT";
  Client2[Client2["UNRECOGNIZED"] = -1] = "UNRECOGNIZED";
})(Client || (Client = {}));
var Height;
(function(Height2) {
  Height2[Height2["HEIGHT_UNSPECIFIED"] = 0] = "HEIGHT_UNSPECIFIED";
  Height2[Height2["REGULAR"] = 1] = "REGULAR";
  Height2[Height2["TALL"] = 2] = "TALL";
  Height2[Height2["UNRECOGNIZED"] = -1] = "UNRECOGNIZED";
})(Height || (Height = {}));
var ShareParam_Presentation;
(function(ShareParam_Presentation2) {
  ShareParam_Presentation2[ShareParam_Presentation2["PRESENTATION_UNSPECIFIED"] = 0] = "PRESENTATION_UNSPECIFIED";
  ShareParam_Presentation2[ShareParam_Presentation2["EXPANDED"] = 1] = "EXPANDED";
  ShareParam_Presentation2[ShareParam_Presentation2["UNRECOGNIZED"] = -1] = "UNRECOGNIZED";
})(ShareParam_Presentation || (ShareParam_Presentation = {}));

// node_modules/@devvit/shared-types/tid.js
var T_PREFIX;
(function(T_PREFIX2) {
  T_PREFIX2["COMMENT"] = "t1_";
  T_PREFIX2["ACCOUNT"] = "t2_";
  T_PREFIX2["LINK"] = "t3_";
  T_PREFIX2["MESSAGE"] = "t4_";
  T_PREFIX2["SUBREDDIT"] = "t5_";
  T_PREFIX2["AWARD"] = "t6_";
})(T_PREFIX || (T_PREFIX = {}));

// node_modules/jwt-decode/build/esm/index.js
var InvalidTokenError = class extends Error {
};
InvalidTokenError.prototype.name = "InvalidTokenError";

// node_modules/@devvit/web-view-scripts/devvit-global.js
function updateConsentStatus(consentStatus) {
  if (!globalThis.devvit.appPermissionState)
    return;
  globalThis.devvit.appPermissionState.consentStatus = consentStatus;
}

// node_modules/@devvit/client/effects/run-as-user.js
var canRunAsUser = async (event) => {
  if (!event.isTrusted) {
    console.error("CanRunAsUser effect ignored due to untrusted event");
    throw new Error("Untrusted event");
  }
  const appPermissionState = devvit.appPermissionState;
  if (!appPermissionState) {
    return true;
  }
  if (appPermissionState.requestedScopes.length === 0) {
    return false;
  }
  switch (appPermissionState.consentStatus) {
    case ConsentStatus.REVOKED:
      return false;
    case ConsentStatus.GRANTED:
      if (appPermissionState.requestedScopes.every((scope) => appPermissionState.grantedScopes.includes(scope))) {
        return true;
      }
      break;
    case ConsentStatus.CONSENT_STATUS_UNKNOWN:
    case ConsentStatus.UNRECOGNIZED:
      break;
    default: {
      appPermissionState.consentStatus;
      break;
    }
  }
  const response = await emitEffectWithResponse({
    canRunAsUser: {
      postId: devvit.context.postId,
      appSlug: devvit.context.appName,
      subredditId: devvit.context.subredditId
    },
    type: 11
  });
  if (response?.consentStatus)
    updateConsentStatus(response.consentStatus.consentStatus);
  return response?.consentStatus?.consentStatus === ConsentStatus.GRANTED;
};

// node_modules/@devvit/protos/json/devvit/ui/form_builder/v1alpha/type.js
var FormFieldType;
(function(FormFieldType2) {
  FormFieldType2[FormFieldType2["STRING"] = 0] = "STRING";
  FormFieldType2[FormFieldType2["PARAGRAPH"] = 1] = "PARAGRAPH";
  FormFieldType2[FormFieldType2["NUMBER"] = 2] = "NUMBER";
  FormFieldType2[FormFieldType2["BOOLEAN"] = 3] = "BOOLEAN";
  FormFieldType2[FormFieldType2["LIST"] = 4] = "LIST";
  FormFieldType2[FormFieldType2["SELECTION"] = 5] = "SELECTION";
  FormFieldType2[FormFieldType2["GROUP"] = 6] = "GROUP";
  FormFieldType2[FormFieldType2["IMAGE"] = 7] = "IMAGE";
  FormFieldType2[FormFieldType2["UNRECOGNIZED"] = -1] = "UNRECOGNIZED";
})(FormFieldType || (FormFieldType = {}));

// node_modules/@devvit/client/effects/show-toast.js
function showToast(textOrToast) {
  let toast;
  if (textOrToast instanceof Object) {
    toast = {
      text: textOrToast.text,
      appearance: textOrToast.appearance === "success" ? 1 : 0
    };
  } else {
    toast = {
      text: textOrToast
    };
  }
  void emitEffect({
    showToast: {
      toast
    },
    type: 4
  });
}

// node_modules/@devvit/client/index.js
initWebViewMode();
initUserProgress();

// node_modules/@devvit/protos/json/devvit/ui/effect_types/v1alpha/create_order.js
var OrderResultStatus;
(function(OrderResultStatus2) {
  OrderResultStatus2[OrderResultStatus2["STATUS_CANCELLED"] = 0] = "STATUS_CANCELLED";
  OrderResultStatus2[OrderResultStatus2["STATUS_SUCCESS"] = 1] = "STATUS_SUCCESS";
  OrderResultStatus2[OrderResultStatus2["STATUS_ERROR"] = 2] = "STATUS_ERROR";
  OrderResultStatus2[OrderResultStatus2["UNRECOGNIZED"] = -1] = "UNRECOGNIZED";
})(OrderResultStatus || (OrderResultStatus = {}));

// node_modules/@devvit/protos/json/devvit/ui/effects/v1alpha/realtime_subscriptions.js
var RealtimeSubscriptionStatus;
(function(RealtimeSubscriptionStatus2) {
  RealtimeSubscriptionStatus2[RealtimeSubscriptionStatus2["REALTIME_SUBSCRIBED"] = 0] = "REALTIME_SUBSCRIBED";
  RealtimeSubscriptionStatus2[RealtimeSubscriptionStatus2["REALTIME_UNSUBSCRIBED"] = 1] = "REALTIME_UNSUBSCRIBED";
  RealtimeSubscriptionStatus2[RealtimeSubscriptionStatus2["UNRECOGNIZED"] = -1] = "UNRECOGNIZED";
})(RealtimeSubscriptionStatus || (RealtimeSubscriptionStatus = {}));

// src/shared/links.ts
var joinDefaults = {
  buttonText: "Join r/{subname}",
  cellBackgroundColor: "#163c38",
  buttonBackgroundColor: "#e4fff5",
  buttonTextColor: "#133a31"
};
function isMemberGoal(goal) {
  return !!goal && Number.isSafeInteger(goal.floor) && goal.floor >= 0 && Number.isSafeInteger(goal.target) && goal.target > goal.floor;
}
function newLink(id, template = "classic") {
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
    ...template === "join" && {
      template,
      ...joinDefaults
    }
  };
}
function isLinkEmpty(link) {
  return link.template !== "join" && !link.uri && !link.title && !link.image && !link.description && !link.badge;
}

// src/shared/time.ts
function parseTimeToMinutes(s) {
  if (!s) return null;
  const t = s.trim();
  const colonMatch = /^(\d{1,2}):(\d{2})\s*(am|pm)?$/i.exec(t);
  if (colonMatch) {
    let h = parseInt(colonMatch[1] ?? "0", 10);
    const m = parseInt(colonMatch[2] ?? "0", 10);
    const meridiem = (colonMatch[3] ?? "").toLowerCase();
    if (meridiem === "pm" && h < 12) h += 12;
    if (meridiem === "am" && h === 12) h = 0;
    return h * 60 + m;
  }
  const hourMeridiemMatch = /^(\d{1,2})\s*(am|pm)$/i.exec(t);
  if (hourMeridiemMatch) {
    let h = parseInt(hourMeridiemMatch[1] ?? "0", 10);
    const meridiem = (hourMeridiemMatch[2] ?? "").toLowerCase();
    if (meridiem === "pm" && h < 12) h += 12;
    if (meridiem === "am" && h === 12) h = 0;
    return h * 60;
  }
  const hourOnlyMatch = /^(\d{1,2})$/.exec(t);
  if (hourOnlyMatch) {
    return parseInt(hourOnlyMatch[1] ?? "0", 10) * 60;
  }
  return null;
}
function isValidTimeZone(tz) {
  if (!tz) return false;
  try {
    new Intl.DateTimeFormat("en-US", { timeZone: tz });
    return true;
  } catch {
    return false;
  }
}
function todayStringInZone(tz, now = /* @__PURE__ */ new Date()) {
  try {
    return now.toLocaleDateString("sv-SE", tz ? { timeZone: tz } : {});
  } catch {
    return now.toLocaleDateString("sv-SE");
  }
}
function tzOffsetMinutes(epochMs, tz) {
  const dtf = new Intl.DateTimeFormat("en-US", {
    timeZone: tz,
    hour12: false,
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
    second: "2-digit"
  });
  const parts = dtf.formatToParts(epochMs);
  const num = (type) => Number(parts.find((p) => p.type === type)?.value ?? 0);
  let hour = num("hour");
  if (hour === 24) hour = 0;
  const asUTC = Date.UTC(
    num("year"),
    num("month") - 1,
    num("day"),
    hour,
    num("minute"),
    num("second")
  );
  return Math.round((asUTC - epochMs) / 6e4);
}
function zonedTimeToEpochMs(dateStr, minutes, tz) {
  const [y, m, d] = dateStr.split("-").map(Number);
  const wallAsUTC = Date.UTC(
    y ?? 1970,
    (m ?? 1) - 1,
    d ?? 1,
    Math.floor(minutes / 60),
    minutes % 60
  );
  const guess = wallAsUTC - tzOffsetMinutes(wallAsUTC, tz) * 6e4;
  return wallAsUTC - tzOffsetMinutes(guess, tz) * 6e4;
}
function resolveEventInstants(event) {
  const tz = event.timezone ?? "";
  if (!isValidTimeZone(tz)) return null;
  const beginMinutes = parseTimeToMinutes(event.hourBegin);
  if (beginMinutes === null) return null;
  const startMs = zonedTimeToEpochMs(event.dateBegin, beginMinutes, tz);
  const endMinutes = parseTimeToMinutes(event.hourEnd);
  if (endMinutes === null) {
    const endMs2 = event.dateEnd > event.dateBegin ? zonedTimeToEpochMs(event.dateEnd, 24 * 60, tz) - 1 : startMs + 60 * 6e4;
    return { startMs, endMs: endMs2 };
  }
  let endMs = zonedTimeToEpochMs(event.dateEnd, endMinutes, tz);
  if (endMs <= startMs) endMs += 24 * 60 * 6e4;
  return { startMs, endMs };
}
function isNowEvent(event, now = /* @__PURE__ */ new Date()) {
  const instants = resolveEventInstants(event);
  if (instants) {
    return now.getTime() >= instants.startMs && now.getTime() <= instants.endMs;
  }
  const today = todayStringInZone(event.timezone, now);
  if (today < event.dateBegin || today > event.dateEnd) return false;
  const start = parseTimeToMinutes(event.hourBegin);
  const minutes = now.getHours() * 60 + now.getMinutes();
  if (today === event.dateBegin && start !== null && minutes < start) return false;
  if (today !== event.dateEnd) return true;
  const end = parseTimeToMinutes(event.hourEnd);
  if (end === null) {
    return event.dateBegin !== event.dateEnd || start === null || minutes <= start + 60;
  }
  if (event.timezone && isValidTimeZone(event.timezone)) {
    return now.getTime() <= zonedTimeToEpochMs(event.dateEnd, end, event.timezone);
  }
  return minutes <= end;
}

// src/client/eventPager.ts
function createEventPager(container, buttonClass) {
  const list = document.createElement("div");
  list.className = "calendar-event-list";
  list.id = "calendar-event-list";
  const nav = document.createElement("nav");
  nav.className = "calendar-event-nav";
  nav.ariaLabel = "Calendar event pages";
  nav.hidden = true;
  const previous = document.createElement("button");
  previous.type = "button";
  previous.className = buttonClass;
  previous.textContent = "Previous";
  previous.ariaLabel = "Previous events";
  previous.setAttribute("aria-controls", list.id);
  const status = document.createElement("span");
  status.setAttribute("role", "status");
  const next = document.createElement("button");
  next.type = "button";
  next.className = buttonClass;
  next.textContent = "Next";
  next.ariaLabel = "Next events";
  next.setAttribute("aria-controls", list.id);
  nav.append(previous, status, next);
  container.append(list, nav);
  let rows = [];
  let pages = [];
  let pageIndex = 0;
  let firstVisible = 0;
  let calendarId;
  function pageNodes(start, end) {
    const nodes = [];
    let heading;
    for (const row of rows.slice(start, end)) {
      if (row.heading !== heading) {
        heading = row.heading;
        nodes.push(heading);
      }
      nodes.push(row.card);
    }
    return nodes;
  }
  function showPage() {
    const page = pages[pageIndex];
    if (!page) return;
    firstVisible = page.start;
    list.classList.toggle("oversized", page.oversized);
    list.replaceChildren(...pageNodes(page.start, page.end));
    previous.disabled = pageIndex === 0;
    next.disabled = pageIndex === pages.length - 1;
    status.textContent = `${page.start + 1}\u2013${page.end} of ${rows.length}`;
  }
  function measure() {
    if (rows.length === 0 || container.clientHeight === 0) return;
    const anchor = Math.min(firstVisible, rows.length - 1);
    list.classList.remove("oversized");
    list.replaceChildren(...pageNodes(0, rows.length));
    const gap = parseFloat(getComputedStyle(list).rowGap);
    const heights = new Map(
      Array.from(list.children, (child) => [child, child.getBoundingClientRect().height])
    );
    const fullHeight = Array.from(heights.values()).reduce((sum, height2) => sum + height2, 0) + gap * (heights.size - 1);
    nav.hidden = rows.length === 1 || fullHeight <= container.getBoundingClientRect().height;
    const availableHeight = list.getBoundingClientRect().height;
    pages = [];
    let start = 0;
    let height = 0;
    for (const [index, row] of rows.entries()) {
      const headingHeight = heights.get(row.heading) + gap;
      const cardHeight = heights.get(row.card);
      const startsSection = index === start || row.heading !== rows[index - 1]?.heading;
      const candidate = height + (index === start ? 0 : gap) + (startsSection ? headingHeight : 0) + cardHeight;
      if (index > start && candidate > availableHeight) {
        pages.push({ start, end: index, oversized: height > availableHeight });
        start = index;
        height = headingHeight + cardHeight;
      } else {
        height = candidate;
      }
    }
    pages.push({ start, end: rows.length, oversized: height > availableHeight });
    pageIndex = pages.findIndex((page) => anchor < page.end);
    showPage();
  }
  function move(delta, button, fallback) {
    const destination = pageIndex + delta;
    if (destination < 0 || destination >= pages.length) return;
    const hadFocus = document.activeElement === button;
    pageIndex = destination;
    showPage();
    if (hadFocus && button.disabled) fallback.focus();
  }
  previous.addEventListener("click", () => move(-1, previous, next));
  next.addEventListener("click", () => move(1, next, previous));
  new ResizeObserver(measure).observe(container);
  return {
    setSections(sections, id) {
      if (id !== calendarId) {
        calendarId = id;
        firstVisible = 0;
      }
      rows = sections.flatMap(({ title, cards }) => {
        const heading = document.createElement("div");
        heading.className = "calendar-event-section";
        heading.textContent = title;
        return cards.map((card) => ({ heading, card }));
      });
      if (rows.length === 0) {
        firstVisible = 0;
        pages = [];
        list.replaceChildren();
        nav.hidden = true;
        return;
      }
      measure();
    }
  };
}

// src/client/state.ts
var state = null;
function setState(s) {
  state = s;
}

// src/client/helpers.ts
function newId() {
  return crypto.randomUUID();
}
function getHeaderSettings(board) {
  const template = board.headerTemplate ?? (board.hideHeader || board.hidePageTitles ? "none" : "current");
  const preferred = board.navigationButtons ?? (board.arrowsInHeader === false ? "centered" : "header");
  const navigation = preferred === "header" && template !== "current" ? "centered" : preferred;
  return { template, navigation };
}
function getLinkAppearance(link) {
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
    infoBackgroundSize: link.infoBackgroundSize ?? "content"
  };
}
function getActiveLinks(cell) {
  return cell.links.filter((l) => !isLinkEmpty(l));
}
function weightedRandom(weights) {
  const total = weights.reduce((a, b) => a + b, 0);
  if (total <= 0) return 0;
  let r = Math.random() * total;
  for (let i = 0; i < weights.length; i++) {
    r -= weights[i] ?? 0;
    if (r <= 0) return i;
  }
  return weights.length - 1;
}
function newCell() {
  return {
    id: newId(),
    displayName: "",
    rotationEnabled: false,
    impressionCount: 0,
    variantImpressions: {},
    currentEditingIndex: 0,
    links: [newLink(newId())],
    weights: [1]
  };
}
function clearCell(cell) {
  Object.assign(cell, newCell(), { id: cell.id });
  delete cell.rowSpan;
  delete cell.colSpan;
  state?.variantSelections.delete(cell.id);
}
function setCellSpan(cell, rowSpan, colSpan) {
  if (rowSpan > 1) cell.rowSpan = rowSpan;
  else delete cell.rowSpan;
  if (colSpan > 1) cell.colSpan = colSpan;
  else delete cell.colSpan;
}
function currentPage() {
  if (!state) return null;
  const { board, pages } = state.boardState;
  const pageId = board.pageIds[state.currentPageIndex];
  return pageId ? pages[pageId] ?? null : null;
}
function getVariantIndex(cell) {
  if (!state) return 0;
  if (!state.variantSelections.has(cell.id)) {
    const activeIndices = cell.links.flatMap((link, index) => isLinkEmpty(link) ? [] : [index]);
    if (activeIndices.length < 2 || !cell.rotationEnabled) return activeIndices[0] ?? 0;
    const chosen = weightedRandom(activeIndices.map((index) => cell.weights[index] ?? 1));
    state.variantSelections.set(cell.id, activeIndices[chosen]);
  }
  return state.variantSelections.get(cell.id) ?? 0;
}
function colorWithOpacity(hex, opacity) {
  const r = parseInt(hex.slice(1, 3), 16) || 0;
  const g = parseInt(hex.slice(3, 5), 16) || 0;
  const b = parseInt(hex.slice(5, 7), 16) || 0;
  return `rgba(${r},${g},${b},${Math.max(0, Math.min(1, opacity))})`;
}
function escHtml(s) {
  return s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");
}

// src/client/calendar.ts
function todayString() {
  return (/* @__PURE__ */ new Date()).toLocaleDateString("sv-SE");
}
function sortEvents(events) {
  return [...events].sort((a, b) => {
    const aInstants = resolveEventInstants(a);
    const bInstants = resolveEventInstants(b);
    if (aInstants && bInstants) return aInstants.startMs - bInstants.startMs;
    if (a.dateBegin < b.dateBegin) return -1;
    if (a.dateBegin > b.dateBegin) return 1;
    return (parseTimeToMinutes(a.hourBegin) ?? 0) - (parseTimeToMinutes(b.hourBegin) ?? 0);
  });
}
function formatDate(dateStr) {
  const d = /* @__PURE__ */ new Date(`${dateStr}T00:00`);
  return d.toLocaleDateString(void 0, {
    month: "numeric",
    day: "numeric",
    year: "numeric"
  });
}
function formatDateRange(dateBegin, dateEnd) {
  if (dateBegin === dateEnd) return formatDate(dateBegin);
  return `${formatDate(dateBegin)} \u2013 ${formatDate(dateEnd)}`;
}
function formatEventWhen(event) {
  const instants = resolveEventInstants(event);
  if (!instants) {
    let text2 = formatDateRange(event.dateBegin, event.dateEnd);
    if (event.hourBegin) {
      text2 += ` \xB7 ${event.hourBegin}`;
      if (event.hourEnd) text2 += ` \u2013 ${event.hourEnd}`;
    }
    return { text: text2 };
  }
  const start = new Date(instants.startMs);
  const end = new Date(instants.endMs);
  const dateOptions = {
    month: "numeric",
    day: "numeric",
    year: "numeric"
  };
  const timeOptions = { hour: "numeric", minute: "2-digit" };
  const hasEnd = parseTimeToMinutes(event.hourEnd) !== null;
  const startDate = start.toLocaleDateString(void 0, dateOptions);
  const endDate = end.toLocaleDateString(void 0, dateOptions);
  let text = hasEnd && startDate !== endDate ? `${startDate} \u2013 ${endDate}` : startDate;
  text += ` \xB7 ${start.toLocaleTimeString(void 0, timeOptions)}`;
  if (hasEnd) text += ` \u2013 ${end.toLocaleTimeString(void 0, timeOptions)}`;
  text += " \xB7 your time";
  let tooltip = `${event.hourBegin}`;
  if (event.hourEnd) tooltip += ` \u2013 ${event.hourEnd}`;
  tooltip += ` ${event.timezone}`;
  return { text, tooltip };
}
function isValidDate(s) {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(s)) return false;
  const d = /* @__PURE__ */ new Date(`${s}T00:00`);
  return !isNaN(d.getTime());
}
function validateEvent(data) {
  if (!data.title?.trim()) return "Title is required.";
  if (!isValidDate(data.dateBegin ?? ""))
    return "Start date must be a valid YYYY-MM-DD date.";
  if (!isValidDate(data.dateEnd ?? ""))
    return "End date must be a valid YYYY-MM-DD date.";
  if ((data.dateEnd ?? "") < (data.dateBegin ?? ""))
    return "End date must be on or after start date.";
  if (data.timezone && !isValidTimeZone(data.timezone))
    return "Time zone must be a valid time zone.";
  if (data.timezone && data.hourBegin && parseTimeToMinutes(data.hourBegin) === null)
    return "Start time not recognized \u2014 use a format like 2:00 PM.";
  if (data.link && !data.link.startsWith("https://"))
    return "Link must start with https:// or be empty.";
  return null;
}
function isCalendarPage(page) {
  return (page.type ?? "grid") === "calendar";
}
function getPageEvents(page) {
  return Object.values(page.events ?? {});
}
function newCalendarEvent() {
  const today = todayString();
  return {
    id: newId(),
    title: "",
    description: "",
    link: "",
    dateBegin: today,
    dateEnd: today,
    hourBegin: "",
    hourEnd: "",
    timezone: Intl.DateTimeFormat().resolvedOptions().timeZone,
    backgroundColor: "#101720",
    foregroundColor: "#F0FFF0"
  };
}
function isExpired(event) {
  return event.dateEnd < todayStringInZone(event.timezone);
}
function renderEventCardHTML(event, isEditMode, isLive) {
  const clickable = !!event.link && !isEditMode;
  const liveBadge = isLive ? `<span class="cal-live-badge"><span class="cal-live-dot"></span>LIVE</span>` : "";
  const expiredTag = isEditMode && isExpired(event) ? `<span class="cal-expired-tag">Expired</span>` : "";
  const when = formatEventWhen(event);
  const metaTitle = when.tooltip ? ` title="${escHtml(when.tooltip)}"` : "";
  const description = event.description ? `<div class="cal-event-description">${escHtml(event.description)}</div>` : "";
  const actions = isEditMode ? `<div class="cal-event-actions">
         <button class="btn-secondary" data-action="cal-edit" data-event-id="${escHtml(event.id)}">Edit</button>
         <button class="btn-primary danger" data-action="cal-del" data-event-id="${escHtml(event.id)}">Remove</button>
       </div>` : "";
  return `<div class="cal-event-card${clickable ? " clickable" : ""}" data-event-id="${escHtml(event.id)}" data-uri="${escHtml(event.link)}" style="background-color:${escHtml(event.backgroundColor || "#101720")};color:${escHtml(event.foregroundColor || "#F0FFF0")}">
    <div class="cal-event-card-header">
      <div class="cal-event-title-row">${liveBadge}${expiredTag}<span class="cal-event-title">${escHtml(event.title)}</span></div>
    </div>
    <div class="cal-event-meta"${metaTitle}>${escHtml(when.text)}</div>
    ${description}
    ${actions}
  </div>`;
}
var calendarPages = document.createElement("div");
calendarPages.className = "calendar-event-pages";
var eventPager = createEventPager(calendarPages, "btn-secondary");
function renderCalendar(page) {
  const isEditMode = state?.isEditMode ?? false;
  const events = sortEvents(getPageEvents(page)).filter((event) => isEditMode || !isExpired(event));
  const nowCards = [];
  const upcomingCards = [];
  const template = document.createElement("template");
  for (const event of events) {
    const isLive = isNowEvent(event);
    template.innerHTML = renderEventCardHTML(event, isEditMode, isLive);
    const card = template.content.firstElementChild;
    (isLive ? nowCards : upcomingCards).push(card);
  }
  const addBtn = isEditMode ? `<button type="button" class="btn-secondary cal-add-event-btn" data-action="cal-add">+ Add event</button>` : "";
  gridEl.innerHTML = addBtn + (events.length === 0 ? '<p class="cal-empty">No upcoming events.</p>' : "");
  if (events.length > 0) gridEl.append(calendarPages);
  eventPager.setSections([
    { title: "Happening now", cards: nowCards },
    { title: "Upcoming", cards: upcomingCards }
  ], page.id);
}

// src/client/layout.ts
function computeLayout(page, cells) {
  const cols = page.columns;
  const rows = Math.ceil(page.cellIds.length / cols);
  const placements = [];
  const coveredBy = /* @__PURE__ */ new Map();
  const taken = /* @__PURE__ */ new Set();
  for (let index = 0; index < page.cellIds.length; index++) {
    if (taken.has(index)) continue;
    const cellId = page.cellIds[index];
    const cell = cells[cellId];
    const row = Math.floor(index / cols);
    const col = index % cols;
    let rowSpan = clampSpan(cell?.rowSpan, rows - row);
    let colSpan = clampSpan(cell?.colSpan, cols - col);
    const rect = slotsIn(page, row, col, rowSpan, colSpan);
    if (rect.some((i) => taken.has(i) || i >= page.cellIds.length)) {
      rowSpan = 1;
      colSpan = 1;
    }
    for (const i of slotsIn(page, row, col, rowSpan, colSpan)) {
      taken.add(i);
      if (i !== index) coveredBy.set(i, cellId);
    }
    placements.push({ cellId, index, row, col, rowSpan, colSpan });
  }
  return { rows, placements, coveredBy };
}
function slotsIn(page, row, col, rowSpan, colSpan) {
  const slots = [];
  for (let r = row; r < row + rowSpan; r++) {
    for (let c = col; c < col + colSpan; c++) {
      slots.push(r * page.columns + c);
    }
  }
  return slots;
}
function clampSpan(span, max) {
  return Math.max(1, Math.min(Math.floor(span ?? 1) || 1, max));
}

// src/client/modals.ts
function openModal(title) {
  modalTitle.textContent = title;
  modalBody.innerHTML = "";
  modalOverlay.classList.remove("hidden");
  modalBody.scrollTop = 0;
}
function closeModal() {
  modalOverlay.classList.add("hidden");
  modalBody.innerHTML = "";
}
function setupModalOverlay() {
  let pressedBackdrop = false;
  modalOverlay.addEventListener("pointerdown", (e) => {
    pressedBackdrop = e.target === modalOverlay;
  });
  modalOverlay.addEventListener("click", (e) => {
    if (pressedBackdrop && e.target === modalOverlay && document.elementFromPoint(e.clientX, e.clientY) === modalOverlay) {
      closeModal();
    }
  });
  modalCloseBtn.addEventListener("click", closeModal);
}
function showConfirmDialog(message, onConfirm) {
  openModal("Confirm");
  modalBody.innerHTML = `
    <p class="confirm-msg">${escHtml(message)}</p>
    <div class="form-buttons">
      <button class="btn-cancel" id="confirm-cancel">Cancel</button>
      <button class="btn-primary danger" id="confirm-ok">Confirm</button>
    </div>`;
  document.getElementById("confirm-cancel").addEventListener("click", closeModal);
  document.getElementById("confirm-ok").addEventListener("click", () => {
    closeModal();
    onConfirm();
  });
}
function showAddPageDialog(onCreate) {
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
  document.getElementById("ap-cancel").addEventListener("click", closeModal);
  document.getElementById("ap-create").addEventListener("click", () => {
    const title = document.getElementById("ap-title").value.trim() || "New Page";
    const type = document.getElementById("ap-type").value;
    closeModal();
    onCreate(title, type);
  });
}
function showInfoPopup(link) {
  const { descriptionColor, descriptionOpacity } = getLinkAppearance(link);
  openModal("Info");
  modalBody.innerHTML = `
    <p class="info-popup-text" style="color:${colorWithOpacity(descriptionColor, descriptionOpacity)}">${escHtml(link.description)}</p>
    <div class="form-buttons">
      <button class="btn-primary" id="info-close">Close</button>
    </div>`;
  document.getElementById("info-close").addEventListener("click", closeModal);
}
function showJoinFallback(subredditName) {
  const name = escHtml(subredditName);
  openModal(`Join r/${subredditName}`);
  modalBody.innerHTML = `
    <p class="confirm-msg">Joining from this cell was unavailable. You can join from the community page.</p>
    <div class="form-buttons">
      <button class="btn-cancel" id="join-close">Close</button>
      <button class="btn-primary" id="join-open">Open r/${name}</button>
    </div>`;
  document.getElementById("join-close").addEventListener("click", closeModal);
  document.getElementById("join-open").addEventListener("click", () => {
    closeModal();
    navigateTo(`https://www.reddit.com/r/${encodeURIComponent(subredditName)}/`);
  });
}

// src/client/join.ts
function progressHTML(goal, members) {
  const { floor, target } = goal;
  const now = members === null ? null : Math.max(floor, Math.min(target, members));
  const percent = now === null ? 0 : (now - floor) / (target - floor) * 100;
  const label = members === null ? `Goal of ${target.toLocaleString()} members` : `${members.toLocaleString()} of ${target.toLocaleString()} members`;
  return `<div class="join-meter" role="progressbar" aria-label="Member goal" aria-valuemin="${floor}" aria-valuemax="${target}"
    ${now === null ? "" : `aria-valuenow="${now}"`} aria-valuetext="${label}" title="${label}">
    <div class="join-fill" style="width:${percent}%"></div></div>`;
}
function textOnBackground(hex) {
  const linear = (start) => {
    const channel = parseInt(hex.slice(start, start + 2), 16) / 255;
    return channel <= 0.04045 ? channel / 12.92 : ((channel + 0.055) / 1.055) ** 2.4;
  };
  const luminance = 0.2126 * linear(1) + 0.7152 * linear(3) + 0.0722 * linear(5);
  return luminance > 0.179 ? "#000" : "#fff";
}
function renderJoinContent(link, view) {
  const goal = isMemberGoal(link.memberGoal) ? link.memberGoal : void 0;
  const { memberCount, subredditName } = view;
  const numbers = {
    goal: goal?.target,
    members: memberCount,
    remaining: goal && memberCount !== null ? Math.max(0, goal.target - memberCount) : null
  };
  const description = link.description.replace(
    /\{(goal|members|remaining)\}/g,
    (_, key) => numbers[key]?.toLocaleString() ?? "\u2014"
  );
  const background = link.cellBackgroundColor ?? joinDefaults.cellBackgroundColor;
  const buttonBg = link.buttonBackgroundColor ?? joinDefaults.buttonBackgroundColor;
  const buttonColor = link.buttonTextColor ?? joinDefaults.buttonTextColor;
  const buttonStyle = `background-color:${colorWithOpacity(buttonBg, 1)};color:${colorWithOpacity(buttonColor, 1)}`;
  const status = view.isEditMode ? "ready" : view.joinStatus;
  const label = status === "joined" ? "Joined" : status === "pending" ? "Joining\u2026" : (link.buttonText || joinDefaults.buttonText).replaceAll("{subname}", () => subredditName);
  const button = view.isEditMode ? `<span class="join-button" style="${buttonStyle}">${escHtml(label)}</span>` : `<button class="join-button" type="button" style="${buttonStyle}" data-action="join"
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

// src/client/render.ts
function renderPage(recordImpressions = true) {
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
    editorPageEl.innerHTML = board.pageIds.map((id, index) => `<option value="${index}">${escHtml(pages[id]?.title || `Page ${index + 1}`)}</option>`).join("");
    editorPageEl.value = String(state.currentPageIndex);
  }
  prevBtn.disabled = state.currentPageIndex === 0;
  nextBtn.disabled = state.currentPageIndex === total - 1;
  pageBackgroundEl.style.backgroundColor = page.backgroundColor;
  pageBackgroundEl.style.backgroundImage = page.backgroundImage ? `url(${page.backgroundImage})` : "none";
  appEl.classList.toggle("edit-mode", state.isEditMode);
  editToolbarEl.classList.toggle("hidden", !state.isEditMode);
  gridEl.classList.toggle("calendar-view", isCalendarPage(page));
  if (isCalendarPage(page)) {
    renderCalendar(page);
    return;
  }
  const { cells } = state.boardState;
  const layout = computeLayout(page, cells);
  const offset = state.isEditMode ? 2 : 1;
  const colActionsHTML = state.isEditMode ? Array.from({ length: page.columns }, (_, colIdx) => `<div class="col-actions" data-col="${colIdx}" style="grid-row:1;grid-column:${colIdx + offset}">
           <button class="col-action-btn" data-action="col-add-before" title="Add column before">+</button>
           <button class="col-action-btn col-action-remove" data-action="col-remove" title="Remove column">&minus;</button>
           <button class="col-action-btn" data-action="col-add-after" title="Add column after">+</button>
         </div>`).join("") : "";
  const rowActionsHTML = state.isEditMode ? Array.from({ length: layout.rows }, (_, rowIdx) => `<div class="row-actions" data-row="${rowIdx}" style="grid-row:${rowIdx + offset};grid-column:1">
           <button class="row-action-btn" data-action="row-add-before" title="Add row before">+</button>
           <button class="row-action-btn row-action-remove" data-action="row-remove" title="Remove row">&minus;</button>
           <button class="row-action-btn" data-action="row-add-after" title="Add row after">+</button>
         </div>`).join("") : "";
  const cellsHTML = layout.placements.map((p) => renderCellHTML(cells[p.cellId], p, layout.rows, page.columns, offset)).join("");
  gridEl.innerHTML = `<div class="grid-layout" style="--grid-cols:${page.columns};--grid-rows:${layout.rows}">${colActionsHTML}${rowActionsHTML}${cellsHTML}</div>`;
  if (!state.isEditMode && recordImpressions) {
    const activeCellIds = layout.placements.map((p) => cells[p.cellId]).filter((c) => c && getActiveLinks(c).length > 0).map((c) => c.id);
    if (activeCellIds.length > 0) {
      apiPost(ApiEndpoint.Impression, {
        cellIds: activeCellIds
      }).catch(() => void 0);
    }
  }
}
function resizeControlsHTML(p, rows, cols) {
  const buttons = [
    p.colSpan > 1 ? `<button class="cell-resize-btn" data-action="shrink-right" title="Narrower">&larr;</button>` : "",
    p.col + p.colSpan < cols ? `<button class="cell-resize-btn" data-action="grow-right" title="Wider">&rarr;</button>` : "",
    p.rowSpan > 1 ? `<button class="cell-resize-btn" data-action="shrink-down" title="Shorter">&uarr;</button>` : "",
    p.row + p.rowSpan < rows ? `<button class="cell-resize-btn" data-action="grow-down" title="Taller">&darr;</button>` : ""
  ].join("");
  return buttons ? `<div class="cell-resize-controls">${buttons}</div>` : "";
}
function renderCellHTML(cell, p, rows, cols, offset) {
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
  let linkIdx;
  if (state?.isEditMode) {
    linkIdx = cell.currentEditingIndex;
  } else {
    linkIdx = getVariantIndex(cell);
  }
  const safeIdx = Math.min(linkIdx, cell.links.length - 1);
  const link = cell.links[safeIdx] ?? activeLinks[0];
  const variantCount = cell.links.length;
  const variantLabel = state?.isEditMode && variantCount > 1 ? `<span class="variant-badge">${safeIdx + 1}/${variantCount}</span>` : "";
  const editControls = state?.isEditMode ? `<div class="cell-edit-controls">
         <button class="cell-edit-btn rotate" data-action="rotate" title="Next variant">&#8635;</button>
         <button class="cell-edit-btn add-variant" data-action="add-variant" title="Add variant">+</button>
         <button class="cell-edit-btn del-variant" data-action="del-variant" title="Delete variant">&times;</button>
       </div>` : "";
  if (state && link.template === "join") {
    return `<div class="cell active join-cell${state.isEditMode ? "" : " no-link"}" ${area} data-cell-id="${cell.id}" data-link-id="${link.id}">
      ${renderJoinContent(link, state)}
      <div class="cell-topline">${variantLabel}</div>${editControls}${resizeControls}
    </div>`;
  }
  const appearance = getLinkAppearance(link);
  const img = link.image ? `<img class="cell-bg${link.fillCell ? " cell-bg-fill" : ""}" src="${escHtml(link.image)}" alt="" loading="lazy">` : "";
  const blur = link.image && !link.noBlur ? `<img class="cell-bg-blur" src="${escHtml(link.imageStill || link.image)}" alt="" loading="lazy">` : "";
  const bg = `<div class="cell-color-bg" aria-hidden="true" style="background-color:${colorWithOpacity(appearance.cellBackgroundColor, 1)};opacity:${Number(appearance.cellBackgroundOpacity)}">${blur}</div>`;
  const activeArea = link.borderColor ? `style="${gridArea};border:2px solid ${escHtml(link.borderColor)}"` : area;
  const title = link.title ? `<span class="cell-title-text" style="color:${colorWithOpacity(link.textColor, appearance.titleOpacity)}">${escHtml(link.title)}</span>` : "";
  const description = link.description && appearance.descriptionVisibility === "always" ? `<span class="cell-description" style="color:${colorWithOpacity(appearance.descriptionColor, appearance.descriptionOpacity)}">${escHtml(link.description)}</span>` : "";
  const info = title || description ? `<div class="cell-info${appearance.infoSize === "medium" ? " medium" : ""}${appearance.infoBackgroundSize === "full" ? " full" : ""}" style="background-color:${colorWithOpacity(link.backgroundColor, link.backgroundOpacity)}">
         ${title}${description}</div>` : "";
  const infoBtn = link.description && appearance.descriptionVisibility === "click" ? `<button class="info-btn" data-action="info" aria-label="Show description" title="Show description">i</button>` : "";
  const badge = link.badge ? `<span class="cell-badge" style="color:${colorWithOpacity(appearance.badgeTextColor, 1)};background-color:${colorWithOpacity(appearance.badgeBackgroundColor, 1)}">${escHtml(link.badge)}</span>` : "";
  const uri = link.uri;
  const noLink = !uri && !state?.isEditMode ? " no-link" : "";
  return `<div class="cell active${noLink}" ${activeArea} data-cell-id="${cell.id}" data-link-id="${link.id}" data-uri="${escHtml(uri)}">
    ${bg}${img}
    ${info}
    <div class="cell-topline">${infoBtn}${variantLabel}${badge}</div>
    ${editControls}
    ${resizeControls}
  </div>`;
}

// src/client/grid.ts
function insertRowBefore(rowIndex) {
  if (!state) return;
  const page = currentPage();
  if (!page) return;
  const { cells } = state.boardState;
  for (const p of computeLayout(page, cells).placements) {
    if (p.row < rowIndex && p.row + p.rowSpan > rowIndex) {
      setCellSpan(cells[p.cellId], p.rowSpan + 1, p.colSpan);
    }
  }
  const newCells = Array.from({ length: page.columns }, () => newCell());
  for (const cell of newCells) cells[cell.id] = cell;
  page.cellIds.splice(rowIndex * page.columns, 0, ...newCells.map((c) => c.id));
  state.isDirty = true;
  renderPage();
}
function removeRowAt(rowIndex) {
  if (!state) return;
  const page = currentPage();
  if (!page || page.cellIds.length <= page.columns) return;
  const { cells } = state.boardState;
  for (const p of computeLayout(page, cells).placements) {
    if (p.row < rowIndex && p.row + p.rowSpan > rowIndex) {
      setCellSpan(cells[p.cellId], p.rowSpan - 1, p.colSpan);
    } else if (p.row === rowIndex && p.rowSpan > 1) {
      const below = p.index + page.columns;
      [page.cellIds[p.index], page.cellIds[below]] = [page.cellIds[below], p.cellId];
      setCellSpan(cells[p.cellId], p.rowSpan - 1, p.colSpan);
    }
  }
  const removed = page.cellIds.splice(rowIndex * page.columns, page.columns);
  for (const id of removed) delete cells[id];
  state.isDirty = true;
  renderPage();
}
function insertRowAfter(rowIndex) {
  insertRowBefore(rowIndex + 1);
}
function insertColumnBefore(colIndex) {
  if (!state) return;
  const page = currentPage();
  if (!page) return;
  const { cells } = state.boardState;
  for (const p of computeLayout(page, cells).placements) {
    if (p.col < colIndex && p.col + p.colSpan > colIndex) {
      setCellSpan(cells[p.cellId], p.rowSpan, p.colSpan + 1);
    }
  }
  const oldCols = page.columns;
  const numRows = Math.ceil(page.cellIds.length / oldCols);
  const newCellIds = [];
  for (let row = 0; row < numRows; row++) {
    const rowCells = page.cellIds.slice(row * oldCols, (row + 1) * oldCols);
    const cell = newCell();
    cells[cell.id] = cell;
    rowCells.splice(colIndex, 0, cell.id);
    newCellIds.push(...rowCells);
  }
  page.cellIds = newCellIds;
  page.columns = oldCols + 1;
  state.isDirty = true;
  renderPage();
}
function removeColumnAt(colIndex) {
  if (!state) return;
  const page = currentPage();
  if (!page || page.columns <= 1) return;
  const { cells } = state.boardState;
  for (const p of computeLayout(page, cells).placements) {
    if (p.col < colIndex && p.col + p.colSpan > colIndex) {
      setCellSpan(cells[p.cellId], p.rowSpan, p.colSpan - 1);
    } else if (p.col === colIndex && p.colSpan > 1) {
      const right = p.index + 1;
      [page.cellIds[p.index], page.cellIds[right]] = [page.cellIds[right], p.cellId];
      setCellSpan(cells[p.cellId], p.rowSpan, p.colSpan - 1);
    }
  }
  const oldCols = page.columns;
  const numRows = Math.ceil(page.cellIds.length / oldCols);
  const newCellIds = [];
  for (let row = 0; row < numRows; row++) {
    const rowCells = page.cellIds.slice(row * oldCols, (row + 1) * oldCols);
    const [removed] = rowCells.splice(colIndex, 1);
    if (removed) delete cells[removed];
    newCellIds.push(...rowCells);
  }
  page.cellIds = newCellIds;
  page.columns = oldCols - 1;
  state.isDirty = true;
  renderPage();
}
function insertColumnAfter(colIndex) {
  insertColumnBefore(colIndex + 1);
}
function resizeCell(cellId, rowSpan, colSpan) {
  if (!state) return;
  const page = currentPage();
  if (!page) return;
  const { cells } = state.boardState;
  const cell = cells[cellId];
  const layout = computeLayout(page, cells);
  const placement = layout.placements.find((p) => p.cellId === cellId);
  if (!cell || !placement) return;
  const newRowSpan = Math.max(1, Math.min(rowSpan, layout.rows - placement.row));
  const newColSpan = Math.max(1, Math.min(colSpan, page.columns - placement.col));
  if (newRowSpan === placement.rowSpan && newColSpan === placement.colSpan) return;
  const victimIds = /* @__PURE__ */ new Set();
  for (const i of slotsIn(page, placement.row, placement.col, newRowSpan, newColSpan)) {
    const id = page.cellIds[i];
    if (id) victimIds.add(id);
    const anchor = layout.coveredBy.get(i);
    if (anchor) victimIds.add(anchor);
  }
  victimIds.delete(cellId);
  const victims = [...victimIds].map((id) => cells[id]).filter((c) => !!c);
  const apply = () => {
    if (!state) return;
    for (const victim of victims) clearCell(victim);
    setCellSpan(cell, newRowSpan, newColSpan);
    state.isDirty = true;
    renderPage();
  };
  const lostLinks = victims.reduce((sum, c) => sum + getActiveLinks(c).length, 0);
  if (lostLinks > 0) {
    showConfirmDialog(
      `This will delete ${lostLinks} link${lostLinks > 1 ? "s" : ""} in the cells it covers.`,
      apply
    );
  } else {
    apply();
  }
}
function addPage(position) {
  showAddPageDialog((title, type) => createPage(position, title, type));
}
function createPage(position, title, type) {
  if (!state) return;
  const cells = type === "grid" ? Array.from({ length: 16 }, () => newCell()) : [];
  const page = {
    id: newId(),
    title,
    backgroundColor: "#000000",
    foregroundColor: "#FFFFFF",
    backgroundImage: "",
    columns: type === "grid" ? 4 : 1,
    cellIds: cells.map((c) => c.id),
    type,
    ...type === "calendar" ? { events: {} } : {}
  };
  for (const cell of cells) {
    state.boardState.cells[cell.id] = cell;
  }
  state.boardState.pages[page.id] = page;
  const insertAt = position === "before" ? state.currentPageIndex : state.currentPageIndex + 1;
  state.boardState.board.pageIds.splice(insertAt, 0, page.id);
  if (position === "after") state.currentPageIndex++;
  state.isDirty = true;
  renderPage();
}
function removePage() {
  if (!state) return;
  const { board } = state.boardState;
  if (board.pageIds.length <= 1) {
    alert("Cannot remove the only page.");
    return;
  }
  showConfirmDialog("Remove this page and all its content?", () => {
    if (!state) return;
    const pageId = board.pageIds[state.currentPageIndex];
    if (!pageId) return;
    const page = state.boardState.pages[pageId];
    if (page) {
      for (const cellId of page.cellIds) {
        delete state.boardState.cells[cellId];
      }
    }
    delete state.boardState.pages[pageId];
    board.pageIds.splice(state.currentPageIndex, 1);
    state.currentPageIndex = Math.min(
      state.currentPageIndex,
      board.pageIds.length - 1
    );
    state.isDirty = true;
    renderPage();
  });
}

// src/client/forms.ts
var MAX_GIF_BYTES = 3 * 1024 * 1024;
var STILL_MAX_WIDTH = 200;
async function compressImage(file, maxWidth = 800) {
  return new Promise((resolve, reject) => {
    const img = new Image();
    const objectUrl = URL.createObjectURL(file);
    img.onload = () => {
      URL.revokeObjectURL(objectUrl);
      const scale = img.width > maxWidth ? maxWidth / img.width : 1;
      const canvas = document.createElement("canvas");
      canvas.width = Math.round(img.width * scale);
      canvas.height = Math.round(img.height * scale);
      canvas.getContext("2d").drawImage(img, 0, 0, canvas.width, canvas.height);
      resolve(canvas.toDataURL("image/jpeg", 0.8));
    };
    img.onerror = reject;
    img.src = objectUrl;
  });
}
function readAsDataUrl(file) {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(reader.result);
    reader.onerror = reject;
    reader.readAsDataURL(file);
  });
}
async function uploadImage(dataUrl, type) {
  const { mediaUrl } = await apiPost(
    ApiEndpoint.UploadImage,
    { dataUrl, type }
  );
  if (!mediaUrl) throw new Error("upload failed");
  return mediaUrl;
}
function pickAndUploadImage(urlInputId, statusId, stillInputId, onUploading) {
  const urlInput = document.getElementById(urlInputId);
  const statusEl = document.getElementById(statusId);
  const stillInput = stillInputId ? document.getElementById(stillInputId) : null;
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
    if (statusEl) statusEl.textContent = "Uploading\u2026";
    onUploading?.(true);
    try {
      let mediaUrl;
      let stillUrl = "";
      if (isGif) {
        [mediaUrl, stillUrl] = await Promise.all([
          readAsDataUrl(file).then((dataUrl) => uploadImage(dataUrl, "gif")),
          stillInputId ? compressImage(file, STILL_MAX_WIDTH).then((dataUrl) => uploadImage(dataUrl, "image")) : ""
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
function fieldValue(id) {
  return document.getElementById(id).value;
}
function colorField(id, label, color) {
  return `<div class="form-group">
    <label for="${id}">${label}</label>
    <input type="color" id="${id}" value="${escHtml(color)}">
  </div>`;
}
function opacityField(id, label, opacity) {
  return `<div class="form-group">
    <label for="${id}">${label}</label>
    <input type="number" id="${id}" min="0" max="1" step="0.05" value="${opacity}">
  </div>`;
}
function readOpacity(id, fallback) {
  const value = document.getElementById(id).valueAsNumber;
  return Number.isFinite(value) ? Math.max(0, Math.min(1, value)) : fallback;
}
function selectField(id, label, value, choices) {
  const options = choices.map(([key, name]) => `<option value="${key}"${key === value ? " selected" : ""}>${name}</option>`).join("");
  return `<div class="form-group">
    <label for="${id}">${label}</label><select id="${id}">${options}</select>
  </div>`;
}
function chooseCellTemplate(cellId, linkIndex) {
  openModal("Choose a cell template");
  modalBody.innerHTML = `
    ${selectField("cell-template", "Template", "classic", [["classic", "Default"], ["join", "Join action"]])}
    <div class="form-buttons">
      <button class="btn-cancel" id="template-cancel">Cancel</button>
      <button class="btn-primary" id="template-next">Continue</button>
    </div>`;
  document.getElementById("cell-template").focus();
  document.getElementById("template-cancel").addEventListener("click", closeModal);
  document.getElementById("template-next").addEventListener("click", () => {
    const template = fieldValue("cell-template");
    openCellForm(cellId, linkIndex, newLink(newId(), template));
  });
}
function openCellForm(cellId, linkIndex, draft) {
  if (!state) return;
  const cell = state.boardState.cells[cellId];
  if (!cell) return;
  const safeIdx = Math.max(0, Math.min(linkIndex, draft ? cell.links.length : cell.links.length - 1));
  const link = draft ?? { ...cell.links[safeIdx] ?? newLink(newId()) };
  const variantCount = Math.max(safeIdx + 1, cell.links.length);
  openModal(`${draft ? "Add" : "Edit"} ${link.template === "join" ? "Join cell" : "Link"} (variant ${safeIdx + 1}/${variantCount})`);
  if (link.template === "join") {
    showJoinSettings(link, () => commitCellVariant(cell, safeIdx, link));
    return;
  }
  const appearance = getLinkAppearance(link);
  const totalClicks = cell.links.reduce((sum, l) => sum + (l.clickCount ?? 0), 0);
  const pctHtml = cell.links.length > 1 ? `<div class="analytics-row">
        <span class="analytics-label">% des clics (cellule)</span>
        <span class="analytics-value">${totalClicks > 0 ? Math.round((link.clickCount ?? 0) / totalClicks * 100) : 0}%</span>
      </div>` : "";
  const page = currentPage();
  const layout = page ? computeLayout(page, state.boardState.cells) : null;
  const placement = layout?.placements.find((p) => p.cellId === cellId);
  const sizeHtml = page && layout && placement ? `<div class="form-row">
        <div class="form-group">
          <label for="fl-col-span">Width (columns)</label>
          <input type="number" id="fl-col-span" min="1" max="${page.columns - placement.col}" step="1" value="${placement.colSpan}">
        </div>
        <div class="form-group">
          <label for="fl-row-span">Height (rows)</label>
          <input type="number" id="fl-row-span" min="1" max="${layout.rows - placement.row}" step="1" value="${placement.rowSpan}">
        </div>
      </div>` : "";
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
    ["click", "Display on click"],
    ["always", "Always displayed"]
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
    ["full", "Full cell"],
    ["content", "Only around cell info"]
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
  document.getElementById("fl-cancel").addEventListener("click", closeModal);
  document.getElementById("fl-save").addEventListener("click", () => {
    saveCellForm(cellId, safeIdx, link);
  });
  document.getElementById("fl-image-pick").addEventListener("click", () => {
    pickAndUploadImage("fl-image", "fl-image-status", "fl-image-still");
  });
  document.getElementById("fl-image").addEventListener("input", () => {
    document.getElementById("fl-image-still").value = "";
  });
  const borderCheck = document.getElementById("fl-border");
  borderCheck.addEventListener("change", () => {
    document.getElementById("fl-border-color").disabled = !borderCheck.checked;
  });
}
function saveCellForm(cellId, safeIdx, existing) {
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
  if (document.getElementById("fl-fill-cell").checked) existing.fillCell = true;
  else delete existing.fillCell;
  existing.cellBackgroundColor = fieldValue("fl-cell-bg");
  existing.cellBackgroundOpacity = readOpacity("fl-cell-opacity", 1);
  if (document.getElementById("fl-blur").checked) delete existing.noBlur;
  else existing.noBlur = true;
  if (document.getElementById("fl-border").checked) {
    existing.borderColor = document.getElementById("fl-border-color").value;
  } else {
    delete existing.borderColor;
  }
  existing.badgeTextColor = fieldValue("fl-badge-text");
  existing.badgeBackgroundColor = fieldValue("fl-badge-bg");
  existing.textColor = fieldValue("fl-text-color");
  existing.titleOpacity = readOpacity("fl-title-opacity", 1);
  existing.descriptionVisibility = fieldValue("fl-description-visibility");
  existing.descriptionColor = fieldValue("fl-description-color");
  existing.descriptionOpacity = readOpacity("fl-description-opacity", 0.75);
  existing.infoSize = fieldValue("fl-info-size");
  existing.backgroundColor = fieldValue("fl-bg-color");
  existing.backgroundOpacity = readOpacity("fl-opacity", 0.5);
  existing.infoBackgroundSize = fieldValue("fl-info-bg-size");
  cell.weights[safeIdx] = Math.max(1, parseInt(fieldValue("fl-weight"), 10) || 1);
  const rowSpanInput = document.getElementById("fl-row-span");
  const colSpanInput = document.getElementById("fl-col-span");
  const rowSpan = rowSpanInput ? parseInt(rowSpanInput.value, 10) || 1 : null;
  const colSpan = colSpanInput ? parseInt(colSpanInput.value, 10) || 1 : null;
  commitCellVariant(cell, safeIdx, existing);
  if (rowSpan !== null && colSpan !== null) resizeCell(cellId, rowSpan, colSpan);
}
function commitCellVariant(cell, index, link) {
  if (!state) return;
  cell.links[index] = link;
  cell.weights[index] ??= 1;
  cell.currentEditingIndex = index;
  cell.rotationEnabled = getActiveLinks(cell).length >= 2;
  state.isDirty = true;
  closeModal();
  renderPage();
}
function showJoinSettings(link, commit) {
  const savedGoal = isMemberGoal(link.memberGoal) ? link.memberGoal : void 0;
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
  const form = modalBody.querySelector("#join-settings");
  const fields = form.querySelector("fieldset");
  const save = form.querySelector('[type="submit"]');
  const goal = form.querySelector("#fj-goal");
  const error = form.querySelector("#fj-error");
  form.querySelector("#fj-cancel").addEventListener("click", closeModal);
  const upload = form.querySelector("#fj-upload");
  upload.addEventListener("click", () => {
    pickAndUploadImage("fj-picture", "fj-upload-status", void 0, (busy) => {
      save.disabled = upload.disabled = busy;
    });
  });
  goal.addEventListener("input", () => {
    error.hidden = true;
  });
  form.addEventListener("submit", async (event) => {
    event.preventDefault();
    if (!state || save.disabled) return;
    error.hidden = true;
    const target = goal.valueAsNumber;
    if (goal.value && target !== savedGoal?.target) {
      save.disabled = fields.disabled = true;
      const count = await apiGet(ApiEndpoint.MemberCount).then((result) => result.memberCount).catch(() => null);
      if (!form.isConnected) return;
      save.disabled = fields.disabled = false;
      if (count == null || !Number.isSafeInteger(target) || target <= count) {
        error.textContent = count == null ? "The member count is unavailable. Try saving again." : `Enter a whole-number goal above the current ${count.toLocaleString()} members.`;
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
function timeZoneSelectHTML(value) {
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
    html += `<option value="${escHtml(value)}" selected>${escHtml(value)}</option>`;
  }
  return html + "</select>";
}
function openEventForm(page, eventId) {
  const existing = eventId ? page.events?.[eventId] : void 0;
  const event = existing ?? newCalendarEvent();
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
  document.getElementById("fe-cancel").addEventListener("click", closeModal);
  document.getElementById("fe-save").addEventListener("click", () => {
    const draft = {
      id: event.id,
      title: document.getElementById("fe-title").value.trim(),
      description: document.getElementById("fe-description").value.trim(),
      link: document.getElementById("fe-link").value.trim(),
      dateBegin: document.getElementById("fe-date-begin").value,
      dateEnd: document.getElementById("fe-date-end").value,
      hourBegin: document.getElementById("fe-hour-begin").value.trim(),
      hourEnd: document.getElementById("fe-hour-end").value.trim(),
      timezone: document.getElementById("fe-timezone").value.trim(),
      backgroundColor: document.getElementById("fe-bg-color").value,
      foregroundColor: document.getElementById("fe-fg-color").value
    };
    const error = validateEvent(draft);
    const errorEl = document.getElementById("fe-error");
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
function openPageForm(page) {
  if (!state) return;
  const { board } = state.boardState;
  const { template, navigation } = getHeaderSettings(board);
  openModal("Settings");
  modalBody.innerHTML = `
    <fieldset class="settings-section">
      <legend>Header settings</legend>
      ${selectField("fp-header-template", "Header template", template, [
    ["current", "Only current page title"],
    ["all", "All titles"],
    ["none", "No header"]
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
  const templateSelect = document.getElementById("fp-header-template");
  const radios = modalBody.querySelectorAll('[name="fp-navigation"]');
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
    preferred = radio.value;
  }));
  updateNavigation();
  templateSelect.addEventListener("change", updateNavigation);
  document.getElementById("fp-cancel").addEventListener("click", closeModal);
  document.getElementById("fp-bg-image-pick").addEventListener("click", () => {
    pickAndUploadImage("fp-bg-image", "fp-bg-image-status");
  });
  document.getElementById("fp-save").addEventListener("click", () => {
    board.headerTemplate = templateSelect.value;
    board.navigationButtons = modalBody.querySelector('[name="fp-navigation"]:checked').value;
    delete board.hidePageCount;
    delete board.hidePageTitles;
    delete board.hideHeader;
    delete board.arrowsInHeader;
    page.title = document.getElementById("fp-title").value.trim() || page.title;
    page.backgroundColor = document.getElementById("fp-bg").value;
    page.foregroundColor = document.getElementById("fp-fg").value;
    page.backgroundImage = document.getElementById("fp-bg-image").value.trim();
    if (state) state.isDirty = true;
    closeModal();
    renderPage();
  });
}

// src/client/variants.ts
function rotateCellVariant(cellId) {
  if (!state) return;
  const cell = state.boardState.cells[cellId];
  if (!cell) return;
  const count = cell.links.length;
  cell.currentEditingIndex = (cell.currentEditingIndex + 1) % count;
  state.isDirty = true;
  renderPage();
}
function deleteCellVariant(cellId) {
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

// src/client/events.ts
var RESIZE_DELTAS = {
  "grow-right": [0, 1],
  "shrink-right": [0, -1],
  "grow-down": [1, 0],
  "shrink-down": [-1, 0]
};
function setupGridEvents() {
  gridEl.addEventListener("click", (e) => {
    if (!state) return;
    const target = e.target;
    const page = currentPage();
    if (page && isCalendarPage(page)) {
      const action2 = target.closest("[data-action]")?.dataset.action;
      const eventId = target.closest("[data-event-id]")?.dataset.eventId;
      if (state.isEditMode) {
        if (action2 === "cal-add") {
          openEventForm(page);
        } else if (action2 === "cal-edit" && eventId) {
          openEventForm(page, eventId);
        } else if (action2 === "cal-del" && eventId) {
          showConfirmDialog("Remove this event?", () => {
            if (!state) return;
            delete page.events?.[eventId];
            state.isDirty = true;
            renderPage();
          });
        }
      } else {
        const card = target.closest(".cal-event-card");
        const uri = card?.dataset.uri ?? "";
        if (uri) navigateTo(uri);
      }
      return;
    }
    const colActionBtn = target.closest(".col-action-btn");
    if (colActionBtn && state.isEditMode) {
      e.stopPropagation();
      const colActionsEl = colActionBtn.closest(".col-actions");
      const colIndex = parseInt(colActionsEl?.dataset.col ?? "0");
      if (colActionBtn.dataset.action === "col-add-before") insertColumnBefore(colIndex);
      else if (colActionBtn.dataset.action === "col-remove") removeColumnAt(colIndex);
      else if (colActionBtn.dataset.action === "col-add-after") insertColumnAfter(colIndex);
      return;
    }
    const rowActionBtn = target.closest(".row-action-btn");
    if (rowActionBtn && state.isEditMode) {
      e.stopPropagation();
      const rowActionsEl = rowActionBtn.closest(".row-actions");
      const rowIndex = parseInt(rowActionsEl?.dataset.row ?? "0");
      if (rowActionBtn.dataset.action === "row-add-before") insertRowBefore(rowIndex);
      else if (rowActionBtn.dataset.action === "row-remove") removeRowAt(rowIndex);
      else if (rowActionBtn.dataset.action === "row-add-after") insertRowAfter(rowIndex);
      return;
    }
    const cellEl = target.closest(".cell");
    if (!cellEl) return;
    const cellId = cellEl.dataset.cellId;
    const action = target.closest("[data-action]")?.dataset.action;
    if (!cellId) return;
    const cell = state.boardState.cells[cellId];
    if (!cell) return;
    const resizeDelta = action ? RESIZE_DELTAS[action] : void 0;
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
async function slidePage(from, to, easing) {
  const frames = [
    { transform: `translateX(${from}%)` },
    { transform: `translateX(${to}%)` }
  ];
  await Promise.all([pageBackgroundEl, gridEl].map(
    (element) => element.animate(frames, { duration: 160, easing, fill: "backwards" }).finished.catch(() => void 0)
  ));
}
async function moveToPage(destination) {
  if (!state || gridEl.inert || state.currentPageIndex === destination) return;
  if (!state.boardState.board.pageIds[destination]) return;
  const direction = Math.sign(destination - state.currentPageIndex);
  const animate = typeof gridEl.animate === "function" && !window.matchMedia("(prefers-reduced-motion: reduce)").matches;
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
function setupNavigation() {
  prevBtn.addEventListener("click", () => state && moveToPage(state.currentPageIndex - 1));
  nextBtn.addEventListener("click", () => state && moveToPage(state.currentPageIndex + 1));
  editorPageEl.addEventListener("change", () => moveToPage(Number(editorPageEl.value)));
  const moreToggle = morePagesEl.querySelector("summary");
  pageTitlesEl.addEventListener("click", async (event) => {
    const tab = event.target.closest("[data-page-index]");
    if (!tab || gridEl.inert) return;
    const index = Number(tab.dataset.pageIndex);
    morePagesEl.open = false;
    await moveToPage(index);
    const focusTarget = index >= 3 ? moreToggle : pageTitlesEl.querySelector('[aria-current="page"]');
    focusTarget?.focus({ preventScroll: true });
  });
  document.addEventListener("click", (event) => {
    if (!morePagesEl.contains(event.target)) morePagesEl.open = false;
  });
  morePagesEl.addEventListener("keydown", (event) => {
    if (event.key === "Escape" && morePagesEl.open) {
      morePagesEl.open = false;
      moreToggle.focus();
    }
  });
}
function setupEditToggle() {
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
function trackClick(cellId, linkId) {
  apiPost(ApiEndpoint.Click, {
    cellId,
    linkId
  }).catch(() => void 0);
}
function handleCellClick(cellId, linkId, uri) {
  trackClick(cellId, linkId);
  navigateTo(uri);
}
async function joinCommunity(event, cellId, linkId) {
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
    if (!await canRunAsUser(event)) {
      console.warn("[Join] canRunAsUser returned false. Stopped before POST /api/join.");
      showJoinFallback(state.subredditName);
      return;
    }
    stage = "POST /api/join";
    const result = await apiPost(ApiEndpoint.Join, { cellId, linkId });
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
async function exitEditMode() {
  if (!state) return;
  if (state.isDirty) {
    try {
      await apiPost(ApiEndpoint.Save, {
        boardState: state.boardState
      });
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

// src/client/analytics.ts
async function openAnalyticsModal() {
  openModal("Analytics");
  modalBody.innerHTML = `<p style="text-align:center;color:#8b949e;font-size:0.85em">Loading analytics\u2026</p>`;
  try {
    const data = await apiGet(ApiEndpoint.Analytics);
    if (data.type !== "analytics") {
      modalBody.innerHTML = `<p style="color:#f85149">Failed to load analytics.</p>`;
      return;
    }
    const { data: analytics, abTests } = data;
    const fmt = (n) => n.toFixed(1);
    modalBody.innerHTML = `
      <div class="tab-bar">
        <button class="tab-btn active" data-tab="overview">Overview</button>
        <button class="tab-btn" data-tab="abtests">A/B Tests</button>
        <button class="tab-btn" data-tab="pages">Pages</button>
      </div>

      <!-- Overview tab -->
      <div class="tab-panel active" id="tab-overview">
        <div class="analytics-row"><span class="analytics-label">Total Clicks</span><span class="analytics-value">${analytics.totalClicks}</span></div>
        <div class="analytics-row"><span class="analytics-label">Total Impressions</span><span class="analytics-value">${analytics.totalImpressions}</span></div>
        <div class="analytics-row"><span class="analytics-label">Overall CTR</span><span class="analytics-value">${fmt(analytics.ctr)}%</span></div>
        <div class="analytics-row"><span class="analytics-label">Active A/B Tests</span><span class="analytics-value">${analytics.activeABTests}</span></div>
        ${analytics.mostClickedPageTitle ? `<div class="analytics-row"><span class="analytics-label">Most Clicked Page</span><span class="analytics-value">${escHtml(analytics.mostClickedPageTitle)}</span></div>` : ""}
      </div>

      <!-- A/B Tests tab -->
      <div class="tab-panel" id="tab-abtests">
        ${abTests.length === 0 ? '<p style="color:#8b949e;font-size:0.85em;padding:8px 0">No active A/B tests.</p>' : abTests.map((test) => `
          <div class="ab-test-item">
            ${test.isSignificant ? '<span class="significant-badge">Significant</span>' : ""}
            ${test.variants.map((v) => `
              <div class="ab-variant-row ${v.isBest ? "best" : ""}">
                <span>${escHtml(v.title) || "(untitled)"}</span>
                <span>${v.clicks} clicks / ${fmt(v.ctr)}% CTR</span>
              </div>`).join("")}
          </div>`).join("")}
      </div>

      <!-- Pages tab -->
      <div class="tab-panel" id="tab-pages">
        ${analytics.pages.map((p) => `
          <div style="margin-bottom:10px">
            <strong style="font-size:0.85em">${escHtml(p.title)}</strong>
            <div class="analytics-row"><span class="analytics-label">Clicks</span><span class="analytics-value">${p.totalClicks}</span></div>
            <div class="analytics-row"><span class="analytics-label">Impressions</span><span class="analytics-value">${p.totalImpressions}</span></div>
            <div class="analytics-row"><span class="analytics-label">CTR</span><span class="analytics-value">${fmt(p.ctr)}%</span></div>
            <div class="analytics-row"><span class="analytics-label">Active Cells</span><span class="analytics-value">${p.activeCellCount}</span></div>
          </div>`).join("")}
      </div>

      <div class="form-buttons">
        <button class="btn-primary" id="analytics-close">Close</button>
      </div>`;
    document.getElementById("analytics-close").addEventListener("click", closeModal);
    modalBody.querySelectorAll(".tab-btn").forEach((btn) => {
      btn.addEventListener("click", () => {
        modalBody.querySelectorAll(".tab-btn").forEach((b) => b.classList.remove("active"));
        modalBody.querySelectorAll(".tab-panel").forEach((p) => p.classList.remove("active"));
        btn.classList.add("active");
        const tabId = `tab-${btn.dataset.tab}`;
        document.getElementById(tabId)?.classList.add("active");
      });
    });
  } catch {
    modalBody.innerHTML = `<p style="color:#f85149">Failed to load analytics.</p>`;
  }
}

// src/client/toolbar.ts
function setupToolbar() {
  document.getElementById("btn-edit-page").addEventListener("click", () => {
    const page = currentPage();
    if (page) openPageForm(page);
  });
  document.getElementById("btn-add-page-before").addEventListener("click", () => {
    addPage("before");
  });
  document.getElementById("btn-add-page-after").addEventListener("click", () => {
    addPage("after");
  });
  document.getElementById("btn-remove-page").addEventListener("click", () => {
    removePage();
  });
  document.getElementById("btn-analytics").addEventListener("click", () => {
    openAnalyticsModal();
  });
}

// src/client/main.ts
async function init() {
  try {
    const data = await apiGet(ApiEndpoint.Init);
    if (data.needsMigration && data.isEditor) {
      showEmpty("This post uses the legacy data format.");
      migrateBtnEl.classList.remove("hidden");
      migrateBtnEl.addEventListener("click", async () => {
        migrateBtnEl.disabled = true;
        migrateBtnEl.textContent = "Migrating\u2026";
        try {
          const result = await apiPost(ApiEndpoint.Migrate, {});
          migrateBtnEl.classList.add("hidden");
          emptyStateEl.classList.add("hidden");
          gridEl.classList.remove("hidden");
          setState({
            boardState: result.boardState,
            currentPageIndex: 0,
            isEditMode: false,
            username: data.username,
            subredditName: data.subredditName,
            memberCount: data.memberCount,
            joinStatus: "ready",
            isEditor: data.isEditor,
            isModerator: data.isModerator,
            isDirty: false,
            variantSelections: /* @__PURE__ */ new Map()
          });
          editToggleBtn.classList.remove("hidden");
          setupToolbar();
          renderPage();
        } catch (e) {
          migrateBtnEl.disabled = false;
          migrateBtnEl.textContent = "Migrate Legacy Data";
          console.error("Migration failed", e);
        }
      }, { once: true });
      return;
    }
    if (data.type !== "init" || !data.boardState) {
      showEmpty("No board found for this post.");
      return;
    }
    setState({
      boardState: data.boardState,
      currentPageIndex: 0,
      isEditMode: false,
      username: data.username,
      subredditName: data.subredditName,
      memberCount: data.memberCount,
      joinStatus: "ready",
      isEditor: data.isEditor,
      isModerator: data.isModerator,
      isDirty: false,
      variantSelections: /* @__PURE__ */ new Map()
    });
    if (data.isEditor) {
      editToggleBtn.classList.remove("hidden");
    }
    setupToolbar();
    renderPage();
  } catch (e) {
    console.error("Init failed", e);
    showEmpty("Failed to load board.");
  }
}
setupGridEvents();
setupNavigation();
setupEditToggle();
setupModalOverlay();
init();
//# sourceMappingURL=main.js.map
