/**
 * UI Component Library Constants & Mathematical Helpers
 */

export const PHI = 1.618033988749895;

/**
 * Calculates golden ratio relative spatial value given power n and optional base in px/em
 * scale = base * phi^n
 */
export function goldenSpace(power: number, base: number = 1): number {
  return base * Math.pow(PHI, power);
}

export const UI_TAG_NAMES = {
  BUTTON: "ui-button",
  INPUT: "ui-input",
  NUMBER_INPUT: "ui-number-input",
  SLIDER: "ui-slider",
  SWITCH: "ui-switch",
  SELECT: "ui-select",
  COMBOBOX: "ui-combobox",
  FIELD: "ui-field",
  CARD: "ui-card",
  TABS: "ui-tabs",
  TAB: "ui-tab",
  ICON: "ui-icon",
  TOOLTIP: "ui-tooltip",
  DIALOG: "ui-dialog",
  TABLE: "ui-table",
  PAGINATION: "ui-pagination",
  LIST: "ui-list",
  PROGRESS: "ui-progress",
  DRAWER: "ui-drawer",
  SEGMENTED_CONTROL: "ui-segmented-control",
  SEGMENT_ITEM: "ui-segment-item",
  ALERT: "ui-alert",
  TOAST: "ui-toast",
  TOAST_CONTAINER: "ui-toast-container",
  MENU: "ui-menu",
  MENU_ITEM: "ui-menu-item",
  MENU_DIVIDER: "ui-menu-divider",
  ACCORDION: "ui-accordion",
  ACCORDION_ITEM: "ui-accordion-item",
  CHIP: "ui-chip",
  CHIP_GROUP: "ui-chip-group",
  POPOVER: "ui-popover",
  CONTEXT_MENU: "ui-context-menu",
  STEPPER: "ui-stepper",
  STEP: "ui-step",
} as const;

export type Variant =
  | "primary"
  | "secondary"
  | "outline"
  | "ghost"
  | "danger"
  | "accent"
  | "info"
  | "success"
  | "warning"
  | "neutral";

export type Size = "sm" | "md" | "lg";

export type TableAlign = "left" | "center" | "right";
export type DataSortDirection = "asc" | "desc" | null;
export type TableSortDirection = DataSortDirection;

export type ListLayout = "list" | "grid" | "auto-fit";

export interface TableColumn<T = Record<string, unknown>> {
  key: string;
  label?: string;
  align?: TableAlign;
  width?: string;
  sortable?: boolean;
  hidden?: boolean;
  resizable?: boolean;
  formatter?: (value: unknown, row: T, index: number) => unknown;
}

export {
  UI_EVENTS,
  type UIEventName,
  type DataSortEventDetail,
  type TableSortEventDetail,
  type ListSortEventDetail,
  type TableSelectionChangeEventDetail,
  type ListSelectionChangeEventDetail,
  type PageChangeEventDetail,
  type TablePageChangeEventDetail,
  type ListPageChangeEventDetail,
  type PageSizeChangeEventDetail,
  type TablePageSizeChangeEventDetail,
  type ListPageSizeChangeEventDetail,
  type DataPageRequestReason,
  type DataPageRequestParams,
  type TablePageRequestParams,
  type ListPageRequestParams,
  type DataPageRequestResult,
  type DataPageRequestEventDetail,
  type TablePageRequestEventDetail,
  type ListPageRequestEventDetail,
  type TableColumnsChangeEventDetail,
  type TableRowClickEventDetail,
  type ListItemClickEventDetail,
} from "./events.ts";
