/**
 * Lightweight navigation metadata for the @collidor/ui component reference.
 *
 * Mirrors the `id` / `title` / `tag` / `group` fields of `SECTIONS` in
 * `sections.js` (which is lazy-loaded together with the live demos). A dev-time
 * check in `UiComponentPage.vue` warns when the two drift apart.
 */
export interface UiSectionMeta {
  id: string;
  title: string;
  tag: string;
  group: string;
  description: string;
}

export const UI_GROUP_ORDER = [
  "Foundation",
  "Display",
  "Actions",
  "Forms",
  "Feedback",
  "Navigation",
  "Layout",
  "Data",
  "Overlays",
];

export const UI_SECTIONS: UiSectionMeta[] = [
  {
    id: "button",
    title: "Button",
    tag: "ui-button",
    group: "Actions",
    description:
      "Interactive button element supporting multiple semantic variants, sizes, icon-only layout, loading and disabled states.",
  },
  {
    id: "badge",
    title: "Badge",
    tag: ".ui-badge",
    group: "Display",
    description:
      "Zero-JS pure CSS badge for statuses, counts, and tags. Supports all semantic colour variants and an optional status dot.",
  },
  {
    id: "alert",
    title: "Alert",
    tag: "ui-alert",
    group: "Feedback",
    description:
      "Contextual alert banners with coloured left-border accent. Optionally closable with a dismiss button.",
  },
  {
    id: "input",
    title: "Input",
    tag: "ui-input",
    group: "Forms",
    description:
      "Styled text input with prefix/suffix slots, clearable button, and all standard HTML input types.",
  },
  {
    id: "switch",
    title: "Switch",
    tag: "ui-switch",
    group: "Forms",
    description:
      "Toggle switch. Width ≈ 1.618× height (golden ratio). Fires ui-change with { checked }.",
  },
  {
    id: "chip",
    title: "Chip / Tag",
    tag: "ui-chip",
    group: "Display",
    description:
      "Compact selectable or closable tags with optional icon and avatar. Inside <code>&lt;ui-chip-group&gt;</code>, interactive chips use roving tabindex (single Tab stop, Arrow/Home/End navigation, Space/Enter toggle, Delete/Backspace dismiss).",
  },
  {
    id: "progress",
    title: "Progress",
    tag: "ui-progress",
    group: "Feedback",
    description:
      "Semantic progress bar with variants, sizes, striped & animated fill, buffer track, and optional value label.",
  },
  {
    id: "tabs",
    title: "Tabs",
    tag: "ui-tabs",
    group: "Navigation",
    description:
      "Tab strip (<code>&lt;ui-tabs&gt;</code>) hosting individual tab items (<code>&lt;ui-tab&gt;</code>). Emits <code>ui-change</code> with the new value on selection.",
  },
  {
    id: "accordion",
    title: "Accordion",
    tag: "ui-accordion",
    group: "Navigation",
    description:
      "Collapsible sections. By default single-open; add multiple to allow many open at once.",
  },
  {
    id: "card",
    title: "Card",
    tag: "ui-card",
    group: "Layout",
    description:
      "Surface container with optional header and footer slots. Supports elevated shadow, collapsible state, and header surface variants.",
  },
  {
    id: "breadcrumbs",
    title: "Breadcrumbs",
    tag: ".ui-breadcrumbs",
    group: "Navigation",
    description:
      "Semantic, accessible breadcrumb trail powered by standard <code>&lt;nav&gt;</code> and pure CSS separators.",
  },
  {
    id: "link",
    title: "Link",
    tag: ".ui-link",
    group: "Navigation",
    description:
      "Accessible, zero-JS pure CSS link styling with subtle and disabled modifiers plus hover and focus states.",
  },
  {
    id: "skeleton",
    title: "Skeleton",
    tag: ".ui-skeleton",
    group: "Feedback",
    description:
      "Zero-JS loading placeholder shapes with shimmer animation via pure CSS @keyframes.",
  },
  {
    id: "tooltip",
    title: "Tooltip",
    tag: "ui-tooltip",
    group: "Overlays",
    description:
      'Hover/focus tooltip rendered in the top layer via the native Popover API (<code>popover="manual"</code>) and positioned with JavaScript (auto-flip and viewport clamping). Pass text via the <code>content</code> attribute or use the <code>slot="content"</code> slot for rich markup.',
  },
  {
    id: "table",
    title: "Table",
    tag: "ui-table",
    group: "Data",
    description:
      "Generic data table (<code>UITable&lt;T&gt;</code>) with client or remote sorting &amp; pagination, row selection, column customization, virtualization, and strongly-typed events.",
  },
  {
    id: "events",
    title: "Events & Types",
    tag: "UI_EVENTS",
    group: "Foundation",
    description:
      "All public component events follow a strict ui-* convention, bubble and cross Shadow DOM (bubbles, composed, cancelable), and ship with exported TypeScript detail types, CustomEvent aliases, UI_EVENTS constants, and typed addEventListener overloads.",
  },
  {
    id: "design-tokens",
    title: "Design Tokens",
    tag: "tokens.css",
    group: "Foundation",
    description:
      "All spacing, colour, typography, shadow and geometry values are driven by CSS custom properties. Override any token to customise globally.",
  },
  {
    id: "themes",
    title: "Themes",
    tag: "data-theme",
    group: "Foundation",
    description:
      "Four theme presets (neumorphic, jewel-artnouveau, rpg-parchment, troy-strategy) ship alongside the default dark matte palette. Apply via class or data-theme attribute.",
  },
  {
    id: "header-surfaces",
    title: "Header Surfaces",
    tag: "header-surface",
    group: "Foundation",
    description:
      "Architectural visual hierarchy for card, dialog, drawer, list, table, progress and accordion-item headers. Supported by all components extending UIHeaderedElement (plus ui-accordion-item).",
  },
  {
    id: "segmented-control",
    title: "Segmented Control",
    tag: "ui-segmented-control",
    group: "Actions",
    description:
      'Linear toggle group (<code>role="radiogroup"</code>) for mutually exclusive options. The active <code>&lt;ui-segment-item&gt;</code> is highlighted as a pill and arrow keys move focus and selection together (roving tabindex).',
  },
  {
    id: "select",
    title: "Select",
    tag: "ui-select",
    group: "Forms",
    description:
      "Accessible styled dropdown select element supporting option items, placeholder, sizes, prefix slot, and error states.",
  },
  {
    id: "combobox",
    title: "Combobox",
    tag: "ui-combobox",
    group: "Forms",
    description:
      "Generic searchable select &amp; tag combobox (<code>UICombobox&lt;O&gt;</code>) supporting multi-select chips, creatable options, virtual scrolling, and remote search/infinite-scroll paging.",
  },
  {
    id: "number-input",
    title: "Number Input",
    tag: "ui-number-input",
    group: "Forms",
    description:
      "Precision numeric input with stepper increment/decrement controls, min/max limits, keyboard arrow stepping, and precision rounding.",
  },
  {
    id: "slider",
    title: "Slider",
    tag: "ui-slider",
    group: "Forms",
    description:
      "Range slider built on a native range input with an optional inline value readout, min/max limits, step ticks, vertical orientation, read-only mode, and optional prefix/suffix slots.",
  },
  {
    id: "field",
    title: "Field",
    tag: "ui-field",
    group: "Forms",
    description:
      "Light DOM layout wrapper providing accessible <code>&lt;label&gt;</code>, required indicator, helper text, and error validation linked via native <code>aria-describedby</code>.",
  },
  {
    id: "toast",
    title: "Toast",
    tag: "ui-toast",
    group: "Feedback",
    description:
      "Non-blocking floating notifications created with <code>&lt;ui-toast-container&gt;.notify()</code>, with auto-dismiss timers, custom icons, six placements, and live-region announcements (danger toasts are announced assertively).",
  },
  {
    id: "announcer",
    title: "Live Announcer",
    tag: "announceLive",
    group: "Feedback",
    description:
      "Accessible screen-reader live region announcer singleton. Bypasses Shadow DOM encapsulation to guarantee VoiceOver, NVDA, and JAWS catch notifications.",
  },
  {
    id: "icon",
    title: "Icon",
    tag: "ui-icon",
    group: "Display",
    description:
      "Inline SVG icon component providing built-in UI glyphs with customizable size and currentColor inheritance.",
  },
  {
    id: "pagination",
    title: "Pagination",
    tag: "ui-pagination",
    group: "Navigation",
    description:
      "Configurable pagination bar featuring discrete page numbering, stepper controls (-+ or arrows), and a composite combo button with roving tabindex (single Tab stop, arrow navigation, Space activation).",
  },
  {
    id: "stepper",
    title: "Stepper",
    tag: "ui-stepper",
    group: "Navigation",
    description:
      "Multi-step progress and wizard navigation (<code>&lt;ui-stepper&gt;</code> with <code>&lt;ui-step&gt;</code> children) with keyboard arrow navigation and completed step indicators.",
  },
  {
    id: "menu",
    title: "Menu",
    tag: "ui-menu",
    group: "Navigation",
    description:
      "Keyboard-accessible action menu with roving focus, shortcuts, icon support, dividers, and destructive item styling.",
  },
  {
    id: "list",
    title: "List",
    tag: "ui-list",
    group: "Data",
    description:
      "Data-driven list component featuring search filtering, sort ordering, single or multi-selection, layout switching, and pagination.",
  },
  {
    id: "dialog",
    title: "Dialog",
    tag: "ui-dialog",
    group: "Overlays",
    description:
      "Modal dialog surface powered by native <code>&lt;dialog&gt;</code> with backdrop blur, focus trapping, Escape key dismiss, and header surface styling.",
  },
  {
    id: "drawer",
    title: "Drawer",
    tag: "ui-drawer",
    group: "Overlays",
    description:
      "Off-canvas sliding drawer panel supporting left, right, top, and bottom placements with backdrop dismiss.",
  },
  {
    id: "popover",
    title: "Popover",
    tag: "ui-popover",
    group: "Overlays",
    description:
      "Floating anchored panel with light-dismiss, multiple placement anchors, and top-layer animation.",
  },
  {
    id: "context-menu",
    title: "Context Menu",
    tag: "ui-context-menu",
    group: "Overlays",
    description:
      "Custom right-click context menu bound to any DOM target element via CSS selector or element reference.",
  },
];

export function uiSectionById(id: string): UiSectionMeta | undefined {
  return UI_SECTIONS.find((s) => s.id === id);
}

export function formatUiTag(tag: string): string {
  return tag.startsWith("ui-") ? `<${tag}>` : tag;
}
