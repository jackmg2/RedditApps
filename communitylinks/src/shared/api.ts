export type LinkAppearance = {
  cellBackgroundColor: string;
  cellBackgroundOpacity: number;
  badgeTextColor: string;
  badgeBackgroundColor: string;
  titleOpacity: number;
  descriptionVisibility: "click" | "always";
  descriptionColor: string;
  descriptionOpacity: number;
  infoSize: "small" | "medium";
  infoBackgroundSize: "content" | "full";
};

export type CellTemplate = "classic" | "join";
export type MemberGoal = { floor: number; target: number };

export type LinkVariant = Partial<LinkAppearance> & {
  id: string;
  template?: CellTemplate; // Older variants use the Classic template.
  memberGoal?: MemberGoal;
  buttonText?: string;
  buttonBackgroundColor?: string;
  buttonTextColor?: string;
  uri: string;
  title: string;
  image: string;
  imageStill?: string; // first frame of an animated `image`, used for the blurred backdrop
  fillCell?: boolean; // absent = fit the whole image
  textColor: string;
  backgroundColor: string; // Information strip color, also used by older cells with blur disabled
  backgroundOpacity: number;
  noBlur?: boolean; // true = backgroundColor fills around the image instead of a blurred copy
  borderColor?: string; // absent = no border
  description: string;
  badge?: string;
  clickCount: number;
};

export type Cell = {
  id: string;
  displayName: string;
  rotationEnabled: boolean;
  impressionCount: number;
  variantImpressions: Record<string, number>;
  currentEditingIndex: number;
  links: LinkVariant[];
  weights: number[];
  rowSpan?: number; // absent = 1
  colSpan?: number; // absent = 1
};

export type PageType = "grid" | "calendar";

export type CalendarEvent = {
  id: string;
  title: string;
  description: string;
  link: string;
  dateBegin: string; // YYYY-MM-DD
  dateEnd: string; // YYYY-MM-DD
  hourBegin: string; // free text, e.g. "2:00 PM"
  hourEnd: string;
  timezone?: string; // IANA identifier, e.g. "America/New_York"; absent/"" = show times as written
  backgroundColor: string;
  foregroundColor: string;
};

export type Page = {
  id: string;
  title: string;
  backgroundColor: string;
  foregroundColor: string;
  backgroundImage: string;
  columns: number;
  cellIds: string[];
  type?: PageType; // absent = "grid" (legacy boards)
  events?: Record<string, CalendarEvent>; // only when type === "calendar"
};

export type HeaderTemplate = "current" | "all" | "none";
export type NavigationButtons = "header" | "centered" | "none";

export type Board = {
  id: string;
  postId: string;
  pageIds: string[];
  headerTemplate?: HeaderTemplate;
  navigationButtons?: NavigationButtons;
  // Older posts used individual header switches.
  hidePageCount?: boolean;
  hidePageTitles?: boolean;
  hideHeader?: boolean;
  arrowsInHeader?: boolean; // Defaults to true for existing and new boards.
};

export type BoardState = {
  board: Board;
  pages: Record<string, Page>;
  cells: Record<string, Cell>;
};

export type InitResponse = {
  type: "init";
  boardState: BoardState | null;
  username: string;
  isEditor: boolean;
  isModerator: boolean;
  subredditName: string;
  memberCount: number | null;
  needsMigration?: boolean;
};

export type MigrateResponse = {
  type: "migrate";
  boardState: BoardState;
};

export type SaveRequest = {
  boardState: BoardState;
};

export type SaveResponse = {
  type: "save";
};

export type ClickRequest = {
  cellId: string;
  linkId: string;
};

export type ClickResponse = {
  type: "click";
};

export type JoinResponse = { type: "joined"; memberCount: number | null };
export type MemberCountResponse = { memberCount: number | null };

export type ImpressionRequest = {
  cellIds: string[];
};

export type ImpressionResponse = {
  type: "impression";
};

export type PageAnalytics = {
  pageId: string;
  title: string;
  totalClicks: number;
  totalImpressions: number;
  ctr: number;
  activeCellCount: number;
  topCells: { cellId: string; clicks: number }[];
  heatmapRows: number[];
  heatmapCols: number[];
};

export type ABVariantInfo = {
  linkId: string;
  title: string;
  impressions: number;
  clicks: number;
  ctr: number;
  weight: number;
  weightRatio: number;
  actualShare: number;
  isBest: boolean;
};

export type ABTestInfo = {
  cellId: string;
  variants: ABVariantInfo[];
  isSignificant: boolean;
};

export type AnalyticsData = {
  totalClicks: number;
  totalImpressions: number;
  ctr: number;
  mostClickedPageTitle: string;
  mostClickedCellId: string;
  activeABTests: number;
  pages: PageAnalytics[];
};

export type AnalyticsResponse = {
  type: "analytics";
  data: AnalyticsData;
  abTests: ABTestInfo[];
};

export type SettingsResponse = {
  type: "settings";
  editWhitelist: string;
};

export type SettingsUpdateRequest = {
  editWhitelist: string;
};

export type DeleteResponse = {
  type: "delete";
};

export type UploadImageRequest = { dataUrl: string; type?: "image" | "gif" };
export type UploadImageResponse = { mediaUrl: string };

export const ApiEndpoint = {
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
  CheckRemovedBoard: "/internal/scheduler/check-removed-board",
} as const;

export type ApiEndpoint = (typeof ApiEndpoint)[keyof typeof ApiEndpoint];
