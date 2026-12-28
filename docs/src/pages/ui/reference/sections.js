/**
 * @collidor/ui component reference content.
 *
 * Ported from the former `ui/docs-site/src/main.js`. Every component section
 * is described by a `build()` function that returns DOM nodes (live demos,
 * code snippets, props/events tables). The page component mounts one section
 * per route; `sections-meta.ts` holds the lightweight nav metadata.
 */
import { announceLive } from "@collidor/ui";
import { highlightCode } from "../../../utils/highlight";
import { buildApiExample } from "./api-examples.js";

// ── Helpers ─────────────────────────────────────────────────────────────────

/** Escape HTML for safe display inside <code> blocks */
function esc(str) {
  return str
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}

const PRISM_LANG = { html: "markup", htm: "markup", js: "javascript", ts: "typescript" };

/** Build a code block element with a copy button */
function codeBlock(raw, lang = "html") {
  const key = String(lang || "html").toLowerCase();
  const wrapper = document.createElement("div");
  wrapper.className = "code-block";

  const header = document.createElement("div");
  header.className = "code-header";
  header.innerHTML = `
    <div class="header-tag"><span class="lang-dot" aria-hidden="true"></span><span>${esc(key)}</span></div>
    <button type="button" class="copy-btn" title="Copy to clipboard">Copy</button>
  `;
  wrapper.appendChild(header);

  const pre = document.createElement("pre");
  pre.className = "code-pre";
  pre.spellcheck = false;
  const code = document.createElement("code");
  code.innerHTML = highlightCode(raw, PRISM_LANG[key] ?? key);
  pre.appendChild(code);
  wrapper.appendChild(pre);

  header.querySelector(".copy-btn").addEventListener("click", (e) => {
    const btn = e.currentTarget;
    if (!navigator.clipboard?.writeText) return;
    navigator.clipboard
      .writeText(raw)
      .then(() => {
        btn.textContent = "Copied!";
        setTimeout(() => {
          btn.textContent = "Copy";
        }, 2000);
      })
      .catch(() => {});
  });

  return wrapper;
}

/** Build a live demo block */
function demoBlock({ label = "", html: innerHtml, className = "", setup }) {
  const block = document.createElement("div");
  block.className = "demo-block";

  if (label) {
    const lbl = document.createElement("div");
    lbl.className = "demo-label";
    lbl.textContent = label;
    block.appendChild(lbl);
  }

  const preview = document.createElement("div");
  preview.className = `demo-preview${className ? " " + className : ""}`;
  preview.innerHTML = innerHtml;
  block.appendChild(preview);

  if (setup) setup(preview);
  return block;
}

/** Build a props table */
function propsTable(rows) {
  const wrap = document.createElement("div");
  wrap.className = "props-table-wrap";
  const table = document.createElement("table");
  table.className = "props-table";
  table.innerHTML = `
    <thead>
      <tr>
        <th>Attribute</th>
        <th>Type</th>
        <th>Default</th>
        <th>Description</th>
      </tr>
    </thead>
    <tbody>
      ${rows
        .map(
          ([name, type, def, desc]) => `
        <tr>
          <td class="prop-name">${esc(name)}</td>
          <td class="prop-type">${esc(type)}</td>
          <td class="prop-default">${esc(def)}</td>
          <td class="prop-desc">${esc(desc)}</td>
        </tr>`,
        )
        .join("")}
    </tbody>
  `;
  wrap.appendChild(table);
  return wrap;
}

/** Build an events table */
function eventsTable(rows) {
  const wrap = document.createElement("div");
  wrap.className = "props-table-wrap";
  const table = document.createElement("table");
  table.className = "props-table";
  table.innerHTML = `
    <thead>
      <tr>
        <th>Event</th>
        <th>Type</th>
        <th>Detail</th>
        <th>Description</th>
      </tr>
    </thead>
    <tbody>
      ${rows
        .map(
          ([name, type, detail, desc]) => `
        <tr>
          <td class="prop-name">${esc(name)}</td>
          <td class="prop-type">${esc(type)}</td>
          <td class="prop-default">${esc(detail)}</td>
          <td class="prop-desc">${esc(desc)}</td>
        </tr>`,
        )
        .join("")}
    </tbody>
  `;
  wrap.appendChild(table);
  return wrap;
}

function formatTagLabel(tag) {
  if (tag.startsWith("ui-")) return `&lt;${esc(tag)}&gt;`;
  return esc(tag);
}

const API_SUBTITLE_RE =
  /^(Properties|Events|CSS Modifier Classes|Modifiers|API Parameters|Supported Components)\b/i;

/** Build a section container with Examples | API tabs for components */
function section({ id, title, tag, group, description, children }) {
  const el = document.createElement("section");
  el.className = "doc-section";
  el.id = id;
  el.setAttribute("data-section", id);

  el.innerHTML = `
    <div class="section-header">
      <h2 class="section-title">${title}</h2>
      <code class="section-tag">${formatTagLabel(tag)}</code>
    </div>
    <p class="section-description">${description}</p>
  `;

  const validChildren = children.filter(Boolean);

  // Partition component sections into Examples and API tabs
  if (group !== "Foundation") {
    const splitIdx = validChildren.findIndex(
      (node) =>
        node.classList?.contains("subsection-title") &&
        API_SUBTITLE_RE.test(node.textContent.trim()),
    );

    const exampleNodes = splitIdx === -1 ? validChildren : validChildren.slice(0, splitIdx);
    const apiNodes = splitIdx === -1 ? [] : validChildren.slice(splitIdx);
    const liveApiNodes = buildApiExample(id, { codeBlock, subTitle, esc });
    const allApiNodes = [...apiNodes, ...liveApiNodes];

    if (allApiNodes.length > 0) {
      const tabs = document.createElement("ui-tabs");
      tabs.className = "section-tabs";
      tabs.value = "examples";
      tabs.setAttribute("aria-label", `${title} documentation`);

      const examplesTab = document.createElement("ui-tab");
      examplesTab.id = `${id}-tab-examples`;
      examplesTab.value = "examples";
      examplesTab.controls = `${id}-panel-examples`;
      examplesTab.textContent = "Examples";

      const apiTab = document.createElement("ui-tab");
      apiTab.id = `${id}-tab-api`;
      apiTab.value = "api";
      apiTab.controls = `${id}-panel-api`;
      apiTab.textContent = "API";

      tabs.append(examplesTab, apiTab);

      const examplesPanel = document.createElement("div");
      examplesPanel.id = `${id}-panel-examples`;
      examplesPanel.className = "section-tab-panel";
      examplesPanel.setAttribute("role", "tabpanel");
      examplesPanel.setAttribute("aria-labelledby", examplesTab.id);
      examplesPanel.setAttribute("data-panel", "examples");
      for (const child of exampleNodes) examplesPanel.appendChild(child);

      const apiPanel = document.createElement("div");
      apiPanel.id = `${id}-panel-api`;
      apiPanel.className = "section-tab-panel";
      apiPanel.setAttribute("role", "tabpanel");
      apiPanel.setAttribute("aria-labelledby", apiTab.id);
      apiPanel.setAttribute("data-panel", "api");
      apiPanel.hidden = true;
      for (const child of allApiNodes) apiPanel.appendChild(child);

      tabs.addEventListener("ui-change", (e) => {
        e.stopPropagation();
        const showApi = e.detail.value === "api";
        examplesPanel.hidden = showApi;
        apiPanel.hidden = !showApi;
      });

      el.append(tabs, examplesPanel, apiPanel);
      return el;
    }
  }

  for (const child of validChildren) {
    el.appendChild(child);
  }

  return el;
}

function subTitle(text) {
  const h = document.createElement("p");
  h.className = "subsection-title";
  h.textContent = text;
  return h;
}

// ── Section definitions ───────────────────────────────────────────────────

const SECTIONS = [
  // ── Buttons ──────────────────────────────────────────────────────────────
  {
    id: "button",
    title: "Button",
    tag: "ui-button",
    group: "Actions",
    description:
      "Interactive button element supporting multiple semantic variants, sizes, icon-only layout, loading and disabled states.",
    build() {
      return [
        subTitle("Variants"),
        demoBlock({
          label: "All Variants",
          html: `
            <ui-button variant="primary">Primary</ui-button>
            <ui-button variant="secondary">Secondary</ui-button>
            <ui-button variant="outline">Outline</ui-button>
            <ui-button variant="ghost">Ghost</ui-button>
            <ui-button variant="accent">Accent</ui-button>
            <ui-button variant="danger">Danger</ui-button>
            <ui-button variant="success">Success</ui-button>
          `,
        }),
        codeBlock(`<ui-button variant="primary">Primary</ui-button>
<ui-button variant="secondary">Secondary</ui-button>
<ui-button variant="outline">Outline</ui-button>
<ui-button variant="ghost">Ghost</ui-button>
<ui-button variant="accent">Accent</ui-button>
<ui-button variant="danger">Danger</ui-button>
<ui-button variant="success">Success</ui-button>`),

        subTitle("Sizes"),
        demoBlock({
          label: "sm / md / lg",
          html: `
            <ui-button size="sm">Small</ui-button>
            <ui-button size="md">Medium</ui-button>
            <ui-button size="lg">Large</ui-button>
          `,
        }),

        subTitle("States"),
        demoBlock({
          label: "Loading & Disabled",
          html: `
            <ui-button loading>Loading…</ui-button>
            <ui-button disabled>Disabled</ui-button>
            <ui-button variant="outline" disabled>Disabled Outline</ui-button>
          `,
        }),

        subTitle("Slots"),
        demoBlock({
          label: "Prefix / Suffix icons",
          html: `
            <ui-button variant="primary">
              <span slot="prefix">⬆</span>
              Upload
            </ui-button>
            <ui-button variant="outline">
              Download
              <span slot="suffix">⬇</span>
            </ui-button>
          `,
        }),

        subTitle("Properties"),
        propsTable([
          [
            "variant",
            "'primary'|'secondary'|'outline'|'ghost'|'accent'|'danger'|'success'",
            "'primary'",
            "Visual style variant",
          ],
          ["size", "'sm'|'md'|'lg'", "'md'", "Size of the button"],
          ["disabled", "boolean", "false", "Disables interaction"],
          ["loading", "boolean", "false", "Shows a spinner and blocks clicks"],
          ["icon-only", "boolean", "false", "Square aspect-ratio — no text label"],
          [
            "type",
            "'button'|'submit'|'reset'|'menu'",
            "'button'",
            "Native button type. 'submit' calls requestSubmit() and 'reset' calls reset() on the closest <form>",
          ],
          ["aria-label", "string | null", "null", "Accessible name — set it on icon-only buttons"],
        ]),

        subTitle("Slots, Parts & Methods"),
        propsTable([
          ["(default slot)", "slot", "—", 'Button label (rendered inside part "content")'],
          [
            "prefix / suffix",
            "slot",
            "—",
            'Content before / after the label (parts "prefix" and "suffix")',
          ],
          ["::part(button)", "part", "—", "The inner native <button>"],
          ["::part(spinner)", "part", "—", "Loading spinner (rendered while loading)"],
          ["focus() / blur()", "method", "—", "Forward focus / blur to the inner native <button>"],
        ]),

        subTitle("CSS Custom Properties"),
        propsTable([
          [
            "--ui-btn-bg / --ui-btn-text-color / --ui-btn-border-color",
            "color",
            "per variant",
            "Override the background, text and border colour of the filled variants",
          ],
          [
            "--ui-btn-hover-bg / --ui-btn-hover-color / --ui-btn-active-bg / --ui-btn-active-color",
            "color",
            "per variant",
            "Hover and pressed state colours",
          ],
          [
            "--ui-btn-secondary-* / --ui-btn-outline-*",
            "color",
            "per variant",
            "Colour hooks for the secondary (-bg, -text-color, -border-color, -hover-bg, -active-bg) and outline (-color, -hover-bg, -active-bg) variants",
          ],
          [
            "--ui-btn-radius / --ui-btn-shadow",
            "length / shadow",
            "token",
            "Corner radius and resting shadow (defaults come from tokens.css)",
          ],
          [
            "--ui-btn-padding / --ui-btn-min-height",
            "length",
            "per size",
            "Override padding and minimum height",
          ],
        ]),

        subTitle("Events"),
        eventsTable([
          [
            "click",
            "MouseEvent",
            "native",
            "Standard click event; automatically suppressed (stopImmediatePropagation) while disabled or loading",
          ],
        ]),
      ];
    },
  },

  // ── Badge ─────────────────────────────────────────────────────────────────
  {
    id: "badge",
    title: "Badge",
    tag: ".ui-badge",
    group: "Display",
    description:
      "Zero-JS pure CSS badge for statuses, counts, and tags. Supports all semantic colour variants and an optional status dot.",
    build() {
      return [
        demoBlock({
          label: "Variants",
          html: `
            <span class="ui-badge ui-badge--primary">Primary</span>
            <span class="ui-badge ui-badge--accent">Accent</span>
            <span class="ui-badge ui-badge--success">Success</span>
            <span class="ui-badge ui-badge--warning">Warning</span>
            <span class="ui-badge ui-badge--danger">Danger</span>
            <span class="ui-badge ui-badge--info">Info</span>
            <span class="ui-badge ui-badge--neutral">Neutral</span>
          `,
        }),
        demoBlock({
          label: "With status dot",
          html: `
            <span class="ui-badge ui-badge--success ui-badge--dot">Online</span>
            <span class="ui-badge ui-badge--warning ui-badge--dot">Busy</span>
            <span class="ui-badge ui-badge--danger ui-badge--dot">Offline</span>
          `,
        }),
        codeBlock(`<span class="ui-badge ui-badge--primary">Primary</span>
<span class="ui-badge ui-badge--success ui-badge--dot">Online</span>
<span class="ui-badge ui-badge--sm ui-badge--warning">Small</span>`),

        subTitle("CSS Modifier Classes"),
        propsTable([
          [
            ".ui-badge--primary/accent/...",
            "Modifier",
            ".ui-badge--neutral",
            "Color variant (primary, accent, success, warning, danger, info, neutral). A badge without a variant modifier renders neutral",
          ],
          [
            ".ui-badge--sm / .ui-badge--md",
            "Modifier",
            ".ui-badge--md",
            "Size modifiers based on Golden Ratio (md is also the base size)",
          ],
          [".ui-badge--dot", "Modifier", "—", "Prepends a status dot via ::before"],
          [
            ".ui-badge__dot",
            "Element",
            "—",
            'Alternative: place an explicit <span class="ui-badge__dot"></span> inside the badge',
          ],
          [
            ".variant-* / .size-*",
            "Alias",
            "—",
            "Aliases for the --* modifiers (e.g. .ui-badge.variant-success.size-sm) so badges can share class names with the web components",
          ],
        ]),

        subTitle("CSS Custom Properties"),
        propsTable([
          [
            "--ui-badge-{variant}-bg / -color / -border",
            "color",
            "token-derived",
            "Per-variant overrides; {variant} is primary, accent, success, warning, danger, info or neutral",
          ],
          ["--ui-badge-radius", "length", "--ui-radius-full", "Badge corner radius"],
          [
            "--ui-badge-font-family",
            "font",
            "inherit",
            "Badge font (tokens.css sets inherit; without it the badge falls back to --ui-font-mono). Text is always uppercase",
          ],
        ]),
      ];
    },
  },

  // ── Alert ─────────────────────────────────────────────────────────────────
  {
    id: "alert",
    title: "Alert",
    tag: "ui-alert",
    group: "Feedback",
    description:
      "Contextual alert banners with coloured left-border accent. Optionally closable with a dismiss button.",
    build() {
      return [
        demoBlock({
          label: "Variants",
          className: "column",
          html: `
            <ui-alert variant="info" title="Info">This is an informational message.</ui-alert>
            <ui-alert variant="success" title="Success">Action completed successfully.</ui-alert>
            <ui-alert variant="warning" title="Warning">Please review before continuing.</ui-alert>
            <ui-alert variant="danger" title="Error">Something went wrong. Please retry.</ui-alert>
          `,
        }),
        demoBlock({
          label: "Closable",
          className: "column",
          html: `<ui-alert variant="info" title="Dismissible" closable>Click the × to dismiss this alert.</ui-alert>`,
        }),
        codeBlock(
          `<ui-alert variant="danger" title="Error" closable>Something went wrong.</ui-alert>`,
        ),

        subTitle("Properties"),
        propsTable([
          [
            "variant",
            "Variant",
            "'info'",
            "Colour/semantic variant. Default icons exist for info, success, warning, danger and accent; any other Variant uses its colour with the info icon",
          ],
          ["title", "string", "''", "Bold heading displayed above the body slot"],
          ["icon", "string", "auto", "Override the default icon character (ℹ ✓ ⚠ ✕ ✦ by variant)"],
          ["closable", "boolean", "false", "Renders a dismiss × button"],
        ]),

        subTitle("Slots, Parts, Methods & Accessibility"),
        propsTable([
          ["(default slot)", "slot", "—", "Alert body content"],
          [
            "::part(box | icon | content | title | close-button)",
            "part",
            "—",
            "Styling hooks for the alert internals",
          ],
          [
            "dismiss()",
            "method",
            "—",
            "Emits ui-dismiss, then removes the element from the DOM (there is no automatic timeout)",
          ],
          [
            "role",
            "a11y",
            "—",
            'variant \'danger\' renders role="alert"; other variants role="status". The title + text are announced through the shared live region when the alert is connected',
          ],
          [
            "--ui-alert-accent",
            "css var",
            "from variant",
            "Accent colour of the left border/icon (set from the variant; override on the element)",
          ],
        ]),

        subTitle("Events"),
        eventsTable([
          [
            "ui-dismiss",
            "UIAlertDismissEvent",
            "{}",
            "Fired when the alert is dismissed via button or dismiss(); the element is removed immediately afterwards",
          ],
        ]),
      ];
    },
  },

  // ── Input ─────────────────────────────────────────────────────────────────
  {
    id: "input",
    title: "Input",
    tag: "ui-input",
    group: "Forms",
    description:
      "Styled text input with prefix/suffix slots, clearable button, and all standard HTML input types.",
    build() {
      return [
        demoBlock({
          label: "Sizes",
          className: "column",
          html: `
            <ui-input size="sm" placeholder="Small input" style="max-width:320px"></ui-input>
            <ui-input size="md" placeholder="Medium input" style="max-width:320px"></ui-input>
            <ui-input size="lg" placeholder="Large input" style="max-width:320px"></ui-input>
          `,
        }),
        demoBlock({
          label: "With prefix & suffix slots",
          className: "column",
          html: `
            <ui-input placeholder="Search…" style="max-width:320px">
              <span slot="prefix">🔍</span>
            </ui-input>
            <ui-input placeholder="Amount" style="max-width:320px">
              <span slot="prefix">$</span>
              <span slot="suffix">.00</span>
            </ui-input>
          `,
        }),
        demoBlock({
          label: "Clearable",
          html: `<ui-input value="Clear me!" clearable style="max-width:320px"></ui-input>`,
        }),
        codeBlock(`<ui-input placeholder="Search…" clearable>
  <span slot="prefix">🔍</span>
</ui-input>`),

        subTitle("Properties"),
        propsTable([
          ["value", "string", "''", "Current value"],
          ["type", "string", "'text'", "Native input type (text, email, password, …)"],
          ["placeholder", "string", "''", "Placeholder text"],
          ["size", "'sm'|'md'|'lg'", "'md'", "Visual size"],
          ["disabled", "boolean", "false", "Disables the input"],
          ["readonly", "boolean", "false", "Makes the input read-only"],
          [
            "clearable",
            "boolean",
            "false",
            "Shows a × clear button when value is non-empty (hidden while disabled or readonly)",
          ],
          [
            "label",
            "string",
            "''",
            "Accessible name for the inner <input> (used as aria-label when aria-label is not set)",
          ],
          ["aria-label", "string", "''", "Accessible name; takes precedence over label"],
          ["aria-labelledby", "string", "''", "ID reference forwarded to the inner <input>"],
          ["aria-describedby", "string", "''", "ID reference forwarded to the inner <input>"],
          ["required", "boolean", "false", "Sets required + aria-required on the inner <input>"],
          ["invalid", "boolean", "false", 'Error styling and aria-invalid="true"'],
        ]),

        subTitle("Slots, Parts & Methods"),
        propsTable([
          [
            "prefix / suffix",
            "slot",
            "—",
            'Content before / after the native input (parts "prefix" and "suffix")',
          ],
          [
            "::part(wrapper | input | clear-button)",
            "part",
            "—",
            "Styling hooks for the wrapper, native <input> and clear button",
          ],
          ["focus()", "method", "—", "Focus the inner native <input>"],
          [
            "--ui-input-bg / --ui-input-border / --ui-input-color / --ui-input-placeholder-color / --ui-input-radius / --ui-input-shadow",
            "css var",
            "token-derived",
            "Surface, border, text, placeholder, radius and shadow overrides",
          ],
        ]),

        subTitle("Events"),
        eventsTable([
          [
            "ui-input",
            "UIInputEvent",
            "{ value: string }",
            "Fired on every keystroke and when the clear button is pressed (native input/change events are stopped and re-emitted as these)",
          ],
          [
            "ui-change",
            "UIInputChangeEvent",
            "{ value: string }",
            "Fired when the browser commits the value (blur or Enter) and when the clear button is pressed",
          ],
        ]),
      ];
    },
  },

  // ── Switch ────────────────────────────────────────────────────────────────
  {
    id: "switch",
    title: "Switch",
    tag: "ui-switch",
    group: "Forms",
    description:
      "Toggle switch. Width ≈ 1.618× height (golden ratio). Fires ui-change with { checked }.",
    build() {
      return [
        demoBlock({
          label: "Sizes & States",
          html: `
            <ui-switch size="sm">Small</ui-switch>
            <ui-switch size="md" checked>Medium (on)</ui-switch>
            <ui-switch size="lg">Large</ui-switch>
            <ui-switch disabled>Disabled</ui-switch>
            <ui-switch checked disabled>Disabled on</ui-switch>
          `,
        }),
        codeBlock(`<ui-switch size="md" checked>Dark mode</ui-switch>`),

        subTitle("Properties, Slots & Methods"),
        propsTable([
          ["checked", "boolean", "false", "Whether the switch is on"],
          ["size", "'sm'|'md'|'lg'", "'md'", "Visual size"],
          [
            "label",
            "string",
            "''",
            "Text label (fallback of the default slot) and accessible name (aria-label)",
          ],
          [
            "disabled",
            "boolean",
            "false",
            "Disables interaction and removes it from the tab order",
          ],
          [
            "readonly",
            "boolean",
            "false",
            "Stays focusable and announced as read-only, but does not toggle",
          ],
          [
            "aria-label",
            "string",
            "''",
            "Accessible name set on the host (takes precedence over label)",
          ],
          ["aria-labelledby", "string", "''", "Forwarded to the host element"],
          ["aria-describedby", "string", "''", "Forwarded to the host element"],
          ["(default)", "slot", "—", "Label content, shown next to the track"],
          [
            "toggle()",
            "method",
            "—",
            "Flips checked and emits ui-change (no-op while disabled or readonly)",
          ],
          ["track, thumb, label", "CSS parts", "—", "Styleable via ::part()"],
          [
            "--ui-switch-bg, --ui-switch-border, --ui-switch-radius, --ui-switch-thumb-bg, --ui-switch-thumb-radius",
            "CSS vars",
            "—",
            "Off-state track background/border/radius and thumb colour/radius (track padding: --ui-switch-padding, -sm, -md, -lg)",
          ],
          [
            "--ui-switch-bg-checked, --ui-switch-border-checked, --ui-switch-thumb-bg-checked",
            "CSS vars",
            "—",
            "On-state track background, border and thumb colour",
          ],
          [
            "Space / Enter",
            "keyboard",
            "—",
            'Toggle the focused switch (host has role="switch" and tabindex 0)',
          ],
        ]),

        subTitle("Events"),
        eventsTable([
          [
            "ui-change",
            "UISwitchChangeEvent",
            "{ checked: boolean }",
            "Fired when toggled by click, keyboard, or toggle()",
          ],
        ]),
      ];
    },
  },

  // ── Chip ──────────────────────────────────────────────────────────────────
  {
    id: "chip",
    title: "Chip / Tag",
    tag: "ui-chip",
    group: "Display",
    description:
      "Compact selectable or closable tags with optional icon and avatar. Inside <code>&lt;ui-chip-group&gt;</code>, interactive chips use roving tabindex (single Tab stop, Arrow/Home/End navigation, Space/Enter toggle, Delete/Backspace dismiss).",
    build() {
      return [
        demoBlock({
          label: "Basic chips",
          html: `
            <ui-chip>TypeScript</ui-chip>
            <ui-chip icon="🎨">Design</ui-chip>
            <ui-chip variant="accent" selectable selected>Selected</ui-chip>
            <ui-chip closable>Closable</ui-chip>
          `,
        }),
        demoBlock({
          label: "Chip group — selectable",
          html: `
            <ui-chip-group wrap>
              <ui-chip selectable>Fire</ui-chip>
              <ui-chip selectable>Water</ui-chip>
              <ui-chip selectable selected>Earth</ui-chip>
              <ui-chip selectable>Air</ui-chip>
              <ui-chip selectable>Lightning</ui-chip>
            </ui-chip-group>
          `,
        }),
        codeBlock(`<ui-chip-group wrap>
  <ui-chip selectable>Fire</ui-chip>
  <ui-chip selectable selected>Earth</ui-chip>
  <ui-chip closable>Closable</ui-chip>
</ui-chip-group>`),

        subTitle("Properties — ui-chip"),
        propsTable([
          ["value", "string", "''", "Value emitted in events"],
          ["variant", "Variant", "'secondary'", "Colour variant for selected state accent"],
          ["size", "'sm'|'md'|'lg'", "'md'", "Size"],
          ["selectable", "boolean", "false", "Allows toggling selected state"],
          ["selected", "boolean", "false", "Currently selected"],
          ["closable", "boolean", "false", "Shows a × remove button"],
          ["icon", "string", "''", "Emoji / character icon prepended to label"],
          ["avatar", "string", "''", "URL for a circular avatar image"],
        ]),

        subTitle("Properties — ui-chip-group"),
        propsTable([
          [
            "wrap",
            "boolean",
            "true",
            'Chips wrap onto multiple rows. Omitting the attribute wraps; wrap="false" keeps a single horizontally-scrolling row',
          ],
        ]),

        subTitle("Slots, Parts, Methods & Keyboard"),
        propsTable([
          [
            "(default slot)",
            "slot",
            "—",
            'Chip label (ui-chip) or the chips themselves (ui-chip-group, role="group")',
          ],
          ["::part(avatar | icon | label | close-button)", "part", "—", "ui-chip styling hooks"],
          [
            "--ui-chip-accent",
            "css var",
            "from variant",
            "Accent colour used by the selected state (set from variant; override on the element)",
          ],
          [
            "toggle()",
            "method",
            "—",
            "ui-chip: flip selected and emit ui-select (no-op unless selectable)",
          ],
          ["close()", "method", "—", "ui-chip: emit ui-dismiss, then remove the chip from the DOM"],
          [
            "Space / Enter",
            "keyboard",
            "—",
            'Toggle a selectable chip (selectable chips get role="checkbox" + aria-checked)',
          ],
          ["Delete / Backspace", "keyboard", "—", "Dismiss a closable chip"],
          [
            "Arrow keys / Home / End",
            "keyboard",
            "—",
            "Inside a ui-chip-group: move between interactive chips (roving tabindex, single Tab stop)",
          ],
        ]),

        subTitle("Events — ui-chip / ui-chip-group"),
        eventsTable([
          [
            "ui-select",
            "UIChipSelectEvent",
            "{ value: string; selected: boolean }",
            "Fired when a selectable chip is toggled (bubbles to the group)",
          ],
          [
            "ui-dismiss",
            "UIChipDismissEvent",
            "{ value: string }",
            "Fired when a closable chip is removed (bubbles to the group)",
          ],
        ]),
      ];
    },
  },

  // ── Progress ──────────────────────────────────────────────────────────────
  {
    id: "progress",
    title: "Progress",
    tag: "ui-progress",
    group: "Feedback",
    description:
      "Semantic progress bar with variants, sizes, striped & animated fill, buffer track, and optional value label.",
    build() {
      return [
        demoBlock({
          label: "Variants",
          className: "column",
          html: `
            <ui-progress value="72" label="Primary" show-value></ui-progress>
            <ui-progress value="48" variant="accent" label="Accent" show-value></ui-progress>
            <ui-progress value="65" variant="success" label="Success" show-value></ui-progress>
            <ui-progress value="33" variant="danger" label="Danger" show-value></ui-progress>
            <ui-progress value="90" variant="warning" label="Warning" show-value></ui-progress>
          `,
        }),
        demoBlock({
          label: "Striped & animated",
          className: "column",
          html: `
            <ui-progress value="55" striped label="Striped"></ui-progress>
            <ui-progress value="75" striped animated label="Animated"></ui-progress>
          `,
        }),
        demoBlock({
          label: "Sizes",
          className: "column",
          html: `
            <ui-progress value="60" size="sm" label="sm"></ui-progress>
            <ui-progress value="60" size="md" label="md"></ui-progress>
            <ui-progress value="60" size="lg" label="lg"></ui-progress>
          `,
        }),
        codeBlock(
          `<ui-progress value="72" label="Uploading" show-value striped animated></ui-progress>`,
        ),

        demoBlock({
          label: "Buffer track & collapsible header",
          className: "column",
          html: `
            <ui-progress value="30" buffer="60" label="Streaming (buffer: 60)" show-value></ui-progress>
            <ui-progress value="45" label="Collapsible" show-value collapsible header-surface="raised"></ui-progress>
          `,
        }),

        subTitle("Properties"),
        propsTable([
          ["value", "number", "0", "Current value (clamped between min and max)"],
          ["min", "number", "0", "Minimum value"],
          ["max", "number", "100", "Maximum value"],
          ["buffer", "number|null", "null", "Secondary buffer track value"],
          [
            "variant",
            "Variant",
            "'primary'",
            "Colour variant. Uses --ui-color-<variant> (primary, accent, success, danger, warning, info, neutral); variants without a colour token fall back to primary",
          ],
          ["size", "'sm'|'md'|'lg'", "'md'", "Track height"],
          ["label", "string", "''", "Label shown above the track; also names the progressbar"],
          ["show-value", "boolean", "false", 'Shows "value/max (percent%)" text in the header'],
          [
            "value-text",
            "string",
            "undefined",
            "Overrides the aria-valuetext (defaults to the percentage)",
          ],
          [
            "aria-label",
            "string",
            "null",
            "Accessible name for the progressbar. Falls back to the label, then 'Progress'",
          ],
          ["aria-labelledby", "string", "undefined", "ID of an element naming the progressbar"],
          ["striped", "boolean", "false", "Diagonal stripe pattern on fill"],
          ["animated", "boolean", "false", "Animates the stripes (requires striped)"],
          [
            "collapsible",
            "boolean",
            "false",
            "Makes the header a toggle (Enter / Space) that hides the track; emits ui-collapse-change",
          ],
          ["collapsed", "boolean", "false", "Collapsed state of a collapsible progress"],
          [
            "header-surface",
            "'flat'|'raised'|'sunken'|'banner'|'accent'",
            "''",
            "Header surface styling (see Header Surfaces)",
          ],
          [
            "toggleCollapse()",
            "method",
            "—",
            "Toggles collapsed (no-op unless collapsible) and emits ui-collapse-change",
          ],
          [
            "header, label, value, collapse, track, buffer, fill",
            "CSS parts",
            "—",
            "Styleable via ::part()",
          ],
          [
            "--ui-progress-track-bg",
            "CSS var",
            "—",
            "Track background (fill colour is driven by variant)",
          ],
        ]),

        subTitle("Events"),
        eventsTable([
          [
            "ui-collapse-change",
            "UICollapseChangeEvent",
            "{ collapsed: boolean }",
            "Fired when a collapsible progress header is toggled",
          ],
        ]),
      ];
    },
  },

  // ── Tabs ──────────────────────────────────────────────────────────────────
  {
    id: "tabs",
    title: "Tabs",
    tag: "ui-tabs",
    group: "Navigation",
    description:
      "Tab strip (<code>&lt;ui-tabs&gt;</code>) hosting individual tab items (<code>&lt;ui-tab&gt;</code>). Emits <code>ui-change</code> with the new value on selection.",
    build() {
      return [
        demoBlock({
          label: "Basic tabs",
          html: `
            <div style="width:100%">
              <ui-tabs id="demo-tabs" value="overview">
                <ui-tab value="overview">Overview</ui-tab>
                <ui-tab value="stats">Stats</ui-tab>
                <ui-tab value="settings">Settings</ui-tab>
                <ui-tab value="disabled" disabled>Disabled</ui-tab>
              </ui-tabs>
              <div id="demo-tab-content" style="padding:12px 0; font-size:0.85rem; color: oklch(0.68 0.018 260)">
                Showing: <strong>Overview</strong>
              </div>
            </div>
          `,
          setup(preview) {
            const tabs = preview.querySelector("#demo-tabs");
            const content = preview.querySelector("#demo-tab-content");
            tabs.addEventListener("ui-change", (e) => {
              content.innerHTML = `Showing: <strong>${esc(String(e.detail.value ?? ""))}</strong>`;
            });
          },
        }),
        codeBlock(`<ui-tabs value="overview">
  <ui-tab value="overview">Overview</ui-tab>
  <ui-tab value="stats">Stats</ui-tab>
  <ui-tab value="settings">Settings</ui-tab>
  <ui-tab value="disabled" disabled>Disabled</ui-tab>
</ui-tabs>`),

        subTitle("Properties — ui-tabs"),
        propsTable([
          [
            "value",
            "string",
            "''",
            "Currently active tab value. A tab without a value is identified by its zero-based index (as a string)",
          ],
          [
            "(default)",
            "slot",
            "—",
            '<ui-tab> children. Host has role="tablist"; panels are not managed — show/hide your own content on ui-change',
          ],
          [
            "ArrowLeft / ArrowRight / Home / End",
            "keyboard",
            "—",
            "Move focus between enabled tabs (wrapping) and activate the focused tab",
          ],
        ]),

        subTitle("Properties — ui-tab"),
        propsTable([
          ["value", "string", "''", "Unique identifier for this tab"],
          ["active", "boolean", "false", "Managed by ui-tabs; do not set manually"],
          [
            "disabled",
            "boolean",
            "false",
            "Prevents selection and skips the tab in keyboard navigation",
          ],
          [
            "aria-controls (property: controls)",
            "string",
            "''",
            "ID of the panel this tab controls (set as aria-controls on the tab)",
          ],
          [
            "Space / Enter",
            "keyboard",
            "—",
            'Activate the focused tab (role="tab", roving tabindex on the active tab)',
          ],
          [
            "--ui-tab-text-color, --ui-tab-active-color, --ui-tab-active-bg, --ui-tab-active-border",
            "CSS vars",
            "—",
            "Tab text colour, active tab text colour / background, and active underline colour",
          ],
        ]),

        subTitle("Events — ui-tabs"),
        eventsTable([
          [
            "ui-change",
            "UITabsChangeEvent",
            "{ value: string }",
            "Fired when the active tab changes via click or arrow keys",
          ],
        ]),
      ];
    },
  },

  // ── Accordion ─────────────────────────────────────────────────────────────
  {
    id: "accordion",
    title: "Accordion",
    tag: "ui-accordion",
    group: "Navigation",
    description:
      "Collapsible sections. By default single-open; add multiple to allow many open at once.",
    build() {
      return [
        demoBlock({
          label: "Single-open (default)",
          html: `
            <ui-accordion style="width:100%">
              <ui-accordion-item title="What is Golden Ratio spacing?" open>
                All spacing tokens are computed from powers of φ ≈ 1.618, ensuring
                harmonious proportions across the entire component surface.
              </ui-accordion-item>
              <ui-accordion-item title="What colour space is used?" icon="🎨">
                Components use OKLCH throughout — perceptually uniform so
                colours of different hues look equally bright at the same L value.
              </ui-accordion-item>
              <ui-accordion-item title="Can I customise components?" icon="⚙">
                Yes. Every component exposes CSS custom properties (hooks) that
                cascade from the containing element.
              </ui-accordion-item>
            </ui-accordion>
          `,
        }),
        codeBlock(`<ui-accordion>
  <ui-accordion-item title="First section" open>Content…</ui-accordion-item>
  <ui-accordion-item title="Second section">Content…</ui-accordion-item>
</ui-accordion>

<!-- Allow multiple open at once -->
<ui-accordion multiple>…</ui-accordion>`),

        subTitle("Properties — ui-accordion"),
        propsTable([
          [
            "multiple",
            "boolean",
            "false",
            "Allow more than one item open simultaneously. Without it, opening an item closes the others (silently — only the opened item emits ui-toggle)",
          ],
          ["(default)", "slot", "—", "<ui-accordion-item> children"],
          [
            "ArrowDown / ArrowUp / Home / End",
            "keyboard",
            "—",
            "Move focus between the (enabled) item headers, wrapping at the ends. Enter / Space toggles the focused header",
          ],
        ]),

        subTitle("Properties — ui-accordion-item"),
        propsTable([
          ["title", "string", "''", "Header text (or use the title slot for rich content)"],
          ["open", "boolean", "false", "Whether this item is expanded"],
          ["icon", "string", "''", "Emoji/character displayed before the title"],
          ["disabled", "boolean", "false", "Prevents toggling"],
          [
            "header-surface",
            "'flat'|'raised'|'sunken'|'banner'|'accent'",
            "''",
            "Header surface styling (see Header Surfaces). Unrecognised values are ignored",
          ],
          ["(default)", "slot", "—", 'Panel content (part "content", role="region")'],
          ["title", "slot", "—", "Rich header content that replaces the title text"],
          [
            "::part(heading | header | icon | title | chevron | content)",
            "part",
            "—",
            "Styling hooks for the item internals",
          ],
          ["toggle()", "method", "—", "Flip open and emit ui-toggle (no-op while disabled)"],
          ["focus()", "method", "—", "Focus the item header button"],
        ]),

        subTitle("Events — ui-accordion / ui-accordion-item"),
        eventsTable([
          [
            "ui-toggle",
            "UIAccordionToggleEvent",
            "{ item: UIAccordionItem; open: boolean }",
            "Fired when an accordion item is expanded or collapsed by the user or toggle(); bubbles from the item to the accordion",
          ],
        ]),
      ];
    },
  },

  // ── Card ──────────────────────────────────────────────────────────────────
  {
    id: "card",
    title: "Card",
    tag: "ui-card",
    group: "Layout",
    description:
      "Surface container with optional header and footer slots. Supports elevated shadow, collapsible state, and header surface variants.",
    build() {
      return [
        demoBlock({
          label: "Basic card",
          html: `
            <ui-card style="max-width:320px; width:100%">
              <span slot="header">Card Header</span>
              <p style="margin:0; font-size:0.85rem">
                Cards are bordered by default. Add the <code>elevated</code> attribute
                for a drop-shadow.
              </p>
              <span slot="footer">Footer text</span>
            </ui-card>
          `,
        }),
        demoBlock({
          label: "Elevated & collapsible",
          html: `
            <ui-card elevated collapsible style="max-width:320px; width:100%">
              <span slot="header">Collapsible Elevated Card</span>
              <p style="margin:0; font-size:0.85rem">
                Click the header to collapse this card.
              </p>
            </ui-card>
          `,
        }),
        codeBlock(`<ui-card elevated collapsible>
  <span slot="header">Section Title</span>
  <p>Card body content goes here.</p>
  <span slot="footer">Last updated: now</span>
</ui-card>`),

        subTitle("Properties"),
        propsTable([
          ["bordered", "boolean", "true", "Renders a 1px border"],
          ["elevated", "boolean", "false", "Applies a diffuse drop-shadow"],
          ["collapsible", "boolean", "false", "Makes the header a toggle button"],
          [
            "collapsed",
            "boolean",
            "false",
            "Collapsed state (hides the body; only takes effect when collapsible)",
          ],
          [
            "header-surface",
            "'flat'|'raised'|'sunken'|'banner'|'accent'",
            "''",
            "Header surface styling (see Header Surfaces). Unrecognised values are ignored",
          ],
        ]),

        subTitle("Slots, Parts, Methods & Keyboard"),
        propsTable([
          ["(default)", "slot", "—", "Card body"],
          ["header", "slot", "—", "Header content. The header is hidden when empty"],
          [
            "footer",
            "slot",
            "—",
            'Footer content. Only rendered when a direct child with slot="footer" exists when the card renders',
          ],
          [
            "::part(card | header | body | footer | collapse)",
            "part",
            "—",
            "Styling hooks (collapse is the ▼ toggle icon)",
          ],
          [
            "toggleCollapse()",
            "method",
            "—",
            "Toggles collapsed (no-op unless collapsible) and emits ui-collapse-change",
          ],
          [
            "Enter / Space on header",
            "keyboard",
            "—",
            'Toggle a collapsible card (header gets role="button", tabindex 0, aria-expanded). Clicks on buttons/links/inputs inside the header do not toggle',
          ],
          [
            "--ui-card-bg / --ui-card-color / --ui-card-border / --ui-card-radius / --ui-card-shadow",
            "css var",
            "token-derived",
            "Surface background, text colour, border, radius and shadow",
          ],
          [
            "--ui-card-header-bg / -color / -border, --ui-card-footer-bg / -color / -border",
            "css var",
            "token-derived",
            "Header and footer colours (the header values feed the banner header surface)",
          ],
        ]),

        subTitle("Events"),
        eventsTable([
          [
            "ui-collapse-change",
            "UICollapseChangeEvent",
            "{ collapsed: boolean }",
            "Fired when a collapsible card is collapsed or expanded",
          ],
        ]),
      ];
    },
  },

  // ── Breadcrumbs ───────────────────────────────────────────────────────────
  {
    id: "breadcrumbs",
    title: "Breadcrumbs",
    tag: ".ui-breadcrumbs",
    group: "Navigation",
    description:
      "Semantic, accessible breadcrumb trail powered by standard <code>&lt;nav&gt;</code> and pure CSS separators.",
    build() {
      return [
        demoBlock({
          label: "Standard breadcrumb",
          html: `
            <nav aria-label="Breadcrumb">
              <ol class="ui-breadcrumbs">
                <li><a href="#">Home</a></li>
                <li><a href="#">Library</a></li>
                <li><a href="#">Data</a></li>
                <li><span aria-current="page">Components</span></li>
              </ol>
            </nav>
          `,
        }),
        codeBlock(`<nav aria-label="Breadcrumb">
  <ol class="ui-breadcrumbs">
    <li><a href="/">Home</a></li>
    <li><a href="/library">Library</a></li>
    <li><span aria-current="page">Components</span></li>
  </ol>
</nav>`),

        subTitle("CSS Modifier Classes"),
        propsTable([
          [
            ".ui-breadcrumbs",
            "Base class",
            "—",
            'Horizontal breadcrumb list with automatic "/" separators',
          ],
          [
            '[aria-current="page"] / .active',
            "Attribute / class",
            "—",
            "Highlights the current page item (full text colour, bold)",
          ],
          [
            ".ui-breadcrumb-item",
            "Element class",
            "—",
            "Alternative to <li> for the items (separators are drawn between consecutive items)",
          ],
          [
            "--ui-breadcrumbs-separator",
            "CSS var",
            "'/'",
            "Separator character, e.g. --ui-breadcrumbs-separator: '›'",
          ],
        ]),
      ];
    },
  },

  // ── Link ──────────────────────────────────────────────────────────────────
  {
    id: "link",
    title: "Link",
    tag: ".ui-link",
    group: "Navigation",
    description:
      "Accessible, zero-JS pure CSS link styling with subtle and disabled modifiers plus hover and focus states.",
    build() {
      return [
        subTitle("Variants"),
        demoBlock({
          label: "Default, Subtle, and Disabled links",
          html: `
            <div style="display: flex; gap: 20px; align-items: center; flex-wrap: wrap;">
              <a href="#link" class="ui-link">Standard Link</a>
              <a href="#link" class="ui-link ui-link--subtle">Subtle Link</a>
              <a href="#link" class="ui-link" aria-disabled="true">Disabled Link</a>
              <a href="#link" class="ui-link">
                <span>External Link</span>
                <span style="font-size: 0.75em;">↗</span>
              </a>
            </div>
          `,
        }),
        codeBlock(`<a href="/dashboard" class="ui-link">Standard Link</a>
<a href="/settings" class="ui-link ui-link--subtle">Subtle Link</a>
<a href="#" class="ui-link" aria-disabled="true">Disabled Link</a>
<a href="https://example.com" class="ui-link" target="_blank" rel="noopener">
  <span>External Docs</span>
  <span>↗</span>
</a>`),

        subTitle("Modifiers"),
        propsTable([
          [
            ".ui-link",
            "class",
            "—",
            "Base link style with primary color, focus ring, and underline on hover",
          ],
          [
            ".ui-link--subtle",
            "modifier",
            "—",
            "Muted text color that brightens to full text color on hover",
          ],
          [
            ".ui-link--disabled",
            "modifier",
            "—",
            "Opacity 0.5, pointer-events: none, cursor: not-allowed",
          ],
          ['[aria-disabled="true"]', "attribute", "—", "Accessible disabled link state"],
        ]),
      ];
    },
  },

  // ── Skeleton ──────────────────────────────────────────────────────────────
  {
    id: "skeleton",
    title: "Skeleton",
    tag: ".ui-skeleton",
    group: "Feedback",
    description:
      "Zero-JS loading placeholder shapes with shimmer animation via pure CSS @keyframes.",
    build() {
      return [
        demoBlock({
          label: "Variants",
          className: "column",
          html: `
            <div class="ui-skeleton" style="width:60%"></div>
            <div class="ui-skeleton" style="width:80%"></div>
            <div class="ui-skeleton" style="width:40%"></div>
            <div style="display:flex; gap:12px; align-items:center">
              <div class="ui-skeleton ui-skeleton--circle" style="width:48px; height:48px; flex-shrink:0"></div>
              <div style="flex:1; display:flex; flex-direction:column; gap:8px">
                <div class="ui-skeleton" style="width:70%"></div>
                <div class="ui-skeleton" style="width:45%"></div>
              </div>
            </div>
            <div class="ui-skeleton ui-skeleton--rect" style="width:100%; height:120px"></div>
          `,
        }),
        codeBlock(`<div class="ui-skeleton ui-skeleton--circle" style="width:48px; height:48px"></div>
<div class="ui-skeleton" style="width:60%"></div>
<div class="ui-skeleton ui-skeleton--rect" style="height:120px"></div>`),

        subTitle("CSS Modifier Classes"),
        propsTable([
          [
            ".ui-skeleton",
            "Base class",
            "—",
            "Base shimmer block with Golden Ratio rounded corners",
          ],
          [".ui-skeleton--circle", "Modifier", "—", "50% border radius for avatar placeholders"],
          [".ui-skeleton--rounded", "Modifier", "—", "Medium curvature for cards/buttons"],
          [
            ".ui-skeleton--rect",
            "Modifier",
            "—",
            "Flat rectangle placeholder (80px tall by default, square corners)",
          ],
          [
            ".ui-skeleton--card",
            "Modifier",
            "—",
            "Card-sized placeholder (140px tall by default, medium radius)",
          ],
          [
            "--ui-skeleton-width, --ui-skeleton-height",
            "CSS vars",
            "—",
            "Override the default size of the block or of any modifier (defaults: 100% × 1em; circle 40px; rounded 36px; rect 80px; card 140px tall)",
          ],
          [
            "prefers-reduced-motion",
            "Behaviour",
            "—",
            "The shimmer animation is disabled and hidden when reduced motion is requested",
          ],
        ]),
      ];
    },
  },

  // ── Tooltip ───────────────────────────────────────────────────────────────
  {
    id: "tooltip",
    title: "Tooltip",
    tag: "ui-tooltip",
    group: "Overlays",
    description:
      'Hover/focus tooltip rendered in the top layer via the native Popover API (<code>popover="manual"</code>) and positioned with JavaScript (auto-flip and viewport clamping). Pass text via the <code>content</code> attribute or use the <code>slot="content"</code> slot for rich markup.',
    build() {
      return [
        demoBlock({
          label: "content attribute",
          className: "center",
          html: `
            <ui-tooltip content="A simple tooltip">
              <ui-button variant="outline">Hover me</ui-button>
            </ui-tooltip>
          `,
        }),
        demoBlock({
          label: 'slot="content" — rich markup',
          className: "center",
          html: `
            <ui-tooltip>
              <ui-button variant="primary">Rich tooltip</ui-button>
              <span slot="content">
                Supports <strong>HTML</strong> content
              </span>
            </ui-tooltip>
          `,
        }),
        demoBlock({
          label: "Positions",
          className: "center",
          html: `
            <ui-tooltip content="Top (default)" position="top">
              <ui-button size="sm" variant="secondary">Top</ui-button>
            </ui-tooltip>
            <ui-tooltip content="Bottom" position="bottom">
              <ui-button size="sm" variant="secondary">Bottom</ui-button>
            </ui-tooltip>
            <ui-tooltip content="Left" position="left">
              <ui-button size="sm" variant="secondary">Left</ui-button>
            </ui-tooltip>
            <ui-tooltip content="Right" position="right">
              <ui-button size="sm" variant="secondary">Right</ui-button>
            </ui-tooltip>
          `,
        }),
        codeBlock(`<!-- Via attribute -->
<ui-tooltip content="Helpful info">
  <ui-button>Hover me</ui-button>
</ui-tooltip>

<!-- Via slot (rich content) -->
<ui-tooltip position="bottom">
  <ui-button>Hover me</ui-button>
  <span slot="content">Supports <strong>HTML</strong></span>
</ui-tooltip>`),

        subTitle("Properties & Slots"),
        propsTable([
          [
            "content",
            "string",
            "''",
            'Tooltip text (plain). Use slot="content" for rich HTML. Also set as aria-description on the trigger',
          ],
          [
            "position",
            "'top'|'bottom'|'left'|'right'",
            "'top'",
            "Preferred placement. Flips to the opposite side when it would overflow the viewport and is clamped to 8px from the edges",
          ],
          [
            "(default)",
            "slot",
            "—",
            "Trigger element. The first element child gets aria-describedby pointing at the bubble and is the positioning anchor",
          ],
          ["content", "slot", "—", "Rich tooltip markup (replaces the content attribute text)"],
          [
            "bubble",
            "CSS part",
            "—",
            'The tooltip bubble (role="tooltip"), styleable via ::part(bubble)',
          ],
          [
            "--ui-tooltip-bg, --ui-tooltip-color",
            "CSS vars",
            "—",
            "Bubble background and text colour",
          ],
          [
            "Hover / focus / Escape",
            "interaction",
            "—",
            "Shown on hover and keyboard focus within the host; Escape dismisses it until the pointer or focus leaves",
          ],
        ]),
      ];
    },
  },

  // ── Table ─────────────────────────────────────────────────────────────────
  {
    id: "table",
    title: "Table",
    tag: "ui-table",
    group: "Data",
    description:
      "Generic data table (<code>UITable&lt;T&gt;</code>) with client or remote sorting &amp; pagination, row selection, column customization, virtualization, and strongly-typed events.",
    build() {
      // ── Fake dataset ─────────────────────────────────────────────────────
      const ALL_ROWS = [
        { id: 1, name: "Aboleth", type: "Aberration", cr: "10", hp: 135, align: "Lawful Evil" },
        { id: 2, name: "Banshee", type: "Undead", cr: "4", hp: 58, align: "Chaotic Evil" },
        { id: 3, name: "Basilisk", type: "Monstrosity", cr: "3", hp: 52, align: "Unaligned" },
        { id: 4, name: "Beholder", type: "Aberration", cr: "13", hp: 180, align: "Lawful Evil" },
        { id: 5, name: "Black Dragon", type: "Dragon", cr: "17", hp: 195, align: "Chaotic Evil" },
        { id: 6, name: "Bugbear", type: "Humanoid", cr: "1", hp: 27, align: "Chaotic Evil" },
        { id: 7, name: "Centaur", type: "Monstrosity", cr: "2", hp: 45, align: "Neutral Good" },
        { id: 8, name: "Chimera", type: "Monstrosity", cr: "6", hp: 114, align: "Chaotic Evil" },
        { id: 9, name: "Cyclops", type: "Giant", cr: "6", hp: 138, align: "Chaotic Neutral" },
        {
          id: 10,
          name: "Displacer Beast",
          type: "Monstrosity",
          cr: "3",
          hp: 85,
          align: "Lawful Evil",
        },
        { id: 11, name: "Drow", type: "Humanoid", cr: "1/4", hp: 13, align: "Neutral Evil" },
        { id: 12, name: "Ettin", type: "Giant", cr: "4", hp: 85, align: "Chaotic Evil" },
        { id: 13, name: "Flumph", type: "Aberration", cr: "1/8", hp: 7, align: "Lawful Good" },
        { id: 14, name: "Gelatinous Cube", type: "Ooze", cr: "2", hp: 84, align: "Unaligned" },
        { id: 15, name: "Githyanki", type: "Humanoid", cr: "3", hp: 49, align: "Lawful Evil" },
        { id: 16, name: "Golem (Iron)", type: "Construct", cr: "16", hp: 210, align: "Unaligned" },
        { id: 17, name: "Harpy", type: "Monstrosity", cr: "1", hp: 38, align: "Chaotic Evil" },
        { id: 18, name: "Hydra", type: "Monstrosity", cr: "8", hp: 172, align: "Unaligned" },
        { id: 19, name: "Kobold", type: "Humanoid", cr: "1/8", hp: 5, align: "Lawful Evil" },
        { id: 20, name: "Kraken", type: "Monstrosity", cr: "23", hp: 472, align: "Chaotic Evil" },
        { id: 21, name: "Lich", type: "Undead", cr: "21", hp: 135, align: "Neutral Evil" },
        { id: 22, name: "Manticore", type: "Monstrosity", cr: "3", hp: 68, align: "Lawful Evil" },
        { id: 23, name: "Medusa", type: "Monstrosity", cr: "6", hp: 127, align: "Lawful Evil" },
        { id: 24, name: "Mind Flayer", type: "Aberration", cr: "7", hp: 71, align: "Lawful Evil" },
        { id: 25, name: "Minotaur", type: "Monstrosity", cr: "3", hp: 114, align: "Chaotic Evil" },
        {
          id: 26,
          name: "Naga (Spirit)",
          type: "Monstrosity",
          cr: "8",
          hp: 75,
          align: "Lawful Good",
        },
        { id: 27, name: "Nightmare", type: "Fiend", cr: "3", hp: 68, align: "Neutral Evil" },
        { id: 28, name: "Ogre", type: "Giant", cr: "2", hp: 59, align: "Chaotic Evil" },
        { id: 29, name: "Owlbear", type: "Monstrosity", cr: "3", hp: 59, align: "Unaligned" },
        { id: 30, name: "Roc", type: "Monstrosity", cr: "11", hp: 248, align: "Unaligned" },
        {
          id: 31,
          name: "Rust Monster",
          type: "Monstrosity",
          cr: "1/2",
          hp: 27,
          align: "Unaligned",
        },
        { id: 32, name: "Salamander", type: "Elemental", cr: "5", hp: 90, align: "Neutral Evil" },
        { id: 33, name: "Tarrasque", type: "Monstrosity", cr: "30", hp: 676, align: "Unaligned" },
        { id: 34, name: "Troll", type: "Giant", cr: "5", hp: 84, align: "Chaotic Evil" },
        { id: 35, name: "Unicorn", type: "Celestial", cr: "5", hp: 67, align: "Lawful Good" },
        { id: 36, name: "Vampire", type: "Undead", cr: "13", hp: 144, align: "Lawful Evil" },
        { id: 37, name: "Werewolf", type: "Humanoid", cr: "3", hp: 58, align: "Chaotic Evil" },
        { id: 38, name: "Wight", type: "Undead", cr: "3", hp: 45, align: "Neutral Evil" },
        { id: 39, name: "Wraith", type: "Undead", cr: "5", hp: 67, align: "Neutral Evil" },
        { id: 40, name: "Xorn", type: "Elemental", cr: "5", hp: 73, align: "Neutral" },
      ];

      const COLUMNS = JSON.stringify([
        { key: "name", label: "Creature", sortable: true },
        { key: "type", label: "Type", sortable: true },
        { key: "cr", label: "CR", sortable: true, align: "center" },
        { key: "hp", label: "HP", sortable: true, align: "right" },
        { key: "align", label: "Alignment", sortable: true },
      ]);

      const PAGE_SIZE = 8;

      function makeTable(id, extraAttrs = "") {
        return `
          <ui-table
            id="${id}"
            row-key="id"
            columns='${COLUMNS}'
            pagination
            page-size="${PAGE_SIZE}"
            ${extraAttrs}
            style="height:auto"
          ></ui-table>
        `;
      }

      // ── Client-side ────────────────────────────────────────────────────────
      // Pass the full dataset as table.data — do NOT set table.total.
      // The component sorts and paginates internally and emits ui-sort / ui-page-change.
      function setupClientTable(preview, id, rows) {
        const table = preview.querySelector(`#${id}`);
        table.pageSizeOptions = [5, 8, 10, 25];
        table.data = rows;
      }

      // ── Async / remote ─────────────────────────────────────────────────────
      // Simulates a server: each page fires a "fetch" (300ms), returns a slice.
      // table.remote = true delegates sorting/paging to ui-page-request, and
      // e.detail.resolve({ data, total }) updates the table and clears loading.
      function parseSortableValue(v) {
        if (typeof v === "number") return v;
        if (typeof v === "string") {
          const frac = /^(\d+)\/(\d+)$/.exec(v.trim());
          if (frac) return Number(frac[1]) / Number(frac[2]);
          const num = Number(v);
          if (!Number.isNaN(num) && v.trim() !== "") return num;
        }
        return null;
      }

      function setupAsyncTable(preview, id, rows) {
        const table = preview.querySelector(`#${id}`);
        const SERVER_TOTAL = rows.length;
        table.pageSizeOptions = [5, 8, 10, 25];
        table.remote = true;

        function sorted(sortBy, sortDir) {
          if (!sortBy || !sortDir) return rows;
          return [...rows].sort((a, b) => {
            const av = a[sortBy],
              bv = b[sortBy];
            const an = parseSortableValue(av),
              bn = parseSortableValue(bv);
            const cmp = an === null || bn === null ? String(av).localeCompare(String(bv)) : an - bn;
            return sortDir === "desc" ? -cmp : cmp;
          });
        }

        let pendingTimer = null;
        table.addEventListener("ui-page-request", (e) => {
          if (pendingTimer) clearTimeout(pendingTimer);
          const { page, pageSize, sortBy, sortDirection, resolve } = e.detail;
          table.loading = true;
          pendingTimer = setTimeout(() => {
            pendingTimer = null;
            const all = sorted(sortBy, sortDirection);
            const start = (page - 1) * pageSize;
            resolve({
              data: all.slice(start, start + pageSize),
              total: SERVER_TOTAL,
            });
          }, 300);
        });

        table.getPage({ page: 1 });
      }

      return [
        subTitle("Client-side pagination"),
        demoBlock({
          label: "Striped + hoverable — full data, component paginates internally",
          html: makeTable("demo-table-1", "striped hoverable"),
          setup(preview) {
            setupClientTable(preview, "demo-table-1", ALL_ROWS);
          },
        }),

        subTitle("Async / remote pagination (simulated 300ms fetch)"),
        demoBlock({
          label: 'Bordered — page slices from "server", loading overlay between pages',
          html: makeTable("demo-table-2", "bordered hoverable"),
          setup(preview) {
            setupAsyncTable(preview, "demo-table-2", ALL_ROWS);
          },
        }),

        subTitle("Compact bordered"),
        demoBlock({
          label: "Dense grid",
          html: makeTable("demo-table-3", "bordered compact"),
          setup(preview) {
            setupClientTable(preview, "demo-table-3", ALL_ROWS);
          },
        }),

        codeBlock(`<!-- CLIENT-SIDE: pass all rows, component sorts & paginates internally -->
<ui-table row-key="id" columns='[...]' striped hoverable pagination page-size="8"></ui-table>
<script>
  const table = document.querySelector('ui-table')
  table.data = allRows       // full dataset — component sorts & slices internally

  table.addEventListener('ui-sort', (e) => {
    console.log(e.detail.sortBy, e.detail.sortDirection)
  })
  table.addEventListener('ui-row-click', (e) => {
    console.log(e.detail.row, e.detail.key, e.detail.selected)
  })
<\/script>

<!-- ASYNC / REMOTE: set remote, handle unified ui-page-request -->
<ui-table remote pagination page-size="8"></ui-table>
<script>
  table.addEventListener('ui-page-request', async (e) => {
    const { page, pageSize, sortBy, sortDirection, resolve } = e.detail
    table.loading = true
    const res = await api.getMonsters({ page, pageSize, sortBy, sortDirection })
    resolve({ data: res.rows, total: res.total })
  })
  table.getPage({ page: 1 })
<\/script>`),

        subTitle("Properties, Slots & Methods"),
        propsTable([
          [
            "data",
            "T[]",
            "[]",
            "Row data — pass full array (client) or current page slice (remote). Also accepts a JSON array in the data attribute",
          ],
          [
            "columns",
            "TableColumn<T>[]",
            "[]",
            'Column defs: { key, label?, sortable?, align?: "left"|"center"|"right", width?, hidden?, formatter?(value, row, index) }. When empty, columns are inferred from the keys of the first row (all sortable). Also accepts a JSON array in the columns attribute',
          ],
          ["row-key", "string", "'id'", "Unique key field per row (falls back to the row index)"],
          ["pagination", "boolean", "false", "Show footer pagination bar (a ui-pagination)"],
          ["page", "number", "1", "Current page (1-indexed)"],
          ["page-size", "number", "10", "Rows per page"],
          [
            "pageSizeOptions",
            "number[]",
            "[5, 10, 25, 50]",
            "Choices in the footer page-size selector (property only)",
          ],
          [
            "total",
            "number",
            "data.length",
            "Total row count for remote paging — omit for client-side",
          ],
          [
            "pagination-mode",
            "'full'|'stepper'|'discrete'|'-+'",
            "'full'",
            "Forwarded to the footer ui-pagination mode",
          ],
          [
            "stepper-format",
            "'arrows'|'-+'",
            "'arrows'",
            "Forwarded to the footer ui-pagination stepper-format",
          ],
          [
            "discrete-pages",
            "boolean",
            "true",
            "Forwarded to the footer ui-pagination discrete-pages",
          ],
          [
            "remote",
            "boolean",
            "false",
            "Delegates sorting, paging, and infinite scroll to ui-page-request",
          ],
          [
            "fetchPage",
            "(params: TablePageRequestParams) => Promise<{ data: T[]; total?: number }> | void",
            "undefined",
            "Optional async page loader invoked alongside ui-page-request (sets loading while pending)",
          ],
          ["selectable", "boolean", "false", "Enables row selection checkboxes"],
          ["selection-mode", "'single'|'multiple'", "'multiple'", "Single or multi-row selection"],
          ["selectedKeys", "string[]", "[]", "Selected row keys (property only)"],
          [
            "selectedRows",
            "T[]",
            "[]",
            "Selected rows of the current data (property only; setting it selects by row-key)",
          ],
          [
            "column-customization",
            "boolean",
            "false",
            "Shows column visibility & reorder popover in the header bar (alias: customizable-columns)",
          ],
          [
            "virtual",
            "boolean | VirtualScrollConfig",
            "false",
            'Windowed virtual scrolling once the row count reaches the threshold. Config: { enabled?, itemHeight? (40), viewportHeight? ("400px"), overscan? (5), threshold? (100) }',
          ],
          ["striped", "boolean", "false", "Alternating row background"],
          ["hoverable", "boolean", "false", "Highlight row on hover"],
          ["bordered", "boolean", "false", "Column separator borders"],
          ["compact", "boolean", "false", "Reduced padding"],
          [
            "size",
            "'sm'|'md'|'lg'",
            "'md'",
            "Cell font size and padding (compact behaves like sm)",
          ],
          [
            "sticky-header",
            "boolean",
            "false",
            "Keeps the column header row pinned while the body scrolls",
          ],
          [
            "hide-header",
            "boolean",
            "false",
            'Hides the header bar above the table (show-header="false" is equivalent)',
          ],
          [
            "collapsible",
            "boolean",
            "false",
            "Makes the header bar a toggle (Enter / Space) that hides the table body; emits ui-collapse-change",
          ],
          ["collapsed", "boolean", "false", "Collapsed state of a collapsible table"],
          [
            "header-surface",
            "'flat'|'raised'|'sunken'|'banner'|'accent'",
            "''",
            "Header surface styling (see Header Surfaces)",
          ],
          ["sort-by", "string", "''", "Active sort column key"],
          ["sort-direction", 'null|"asc"|"desc"', "null", "Sort direction"],
          ["loading", "boolean", "false", "Loading overlay spinner"],
          ["empty-text", "string", "'No data available'", "Empty state message"],
          ["header", "slot", "—", "Content of the header bar (left side)"],
          ["footer", "slot", "—", "Footer content, shown when pagination is off"],
          [
            "sort(key, dir?)",
            "method",
            "—",
            "Sorts by column: cycles asc → desc → none when dir is omitted; resets to page 1",
          ],
          [
            "getPage(opts?)",
            "method",
            "—",
            "Emits ui-page-request (and calls fetchPage) with the optional { page, pageSize, sortBy, sortDirection, reason, append } overrides",
          ],
          [
            "setPage(n) / setPageSize(n) / nextPage() / prevPage()",
            "method",
            "—",
            "Programmatic paging; emit ui-page-change / ui-page-size-change",
          ],
          [
            "toggleRowSelection(key, row?, index?) / selectAllRows() / clearSelection()",
            "method",
            "—",
            "Selection helpers (no-op unless selectable; selectAllRows is ignored in single mode)",
          ],
          [
            "openCustomizer() / closeCustomizer() / toggleCustomizer()",
            "method",
            "—",
            "Controls the column customizer popover",
          ],
          [
            "toggleColumnVisibility(key) / setColumnVisibility(key, visible) / reorderColumn(from, to) / resetColumns()",
            "method",
            "—",
            "Column helpers; each emits ui-columns-change",
          ],
          [
            "toggleCollapse()",
            "method",
            "—",
            "Toggles collapsed (no-op unless collapsible) and emits ui-collapse-change",
          ],
          [
            "root, header, scroll-container, table, thead, th, tbody, td, empty, loading, footer, pagination, select-all-header, select-cell, checkbox, panel-body, column-customizer-btn, column-customizer-popover, collapse",
            "CSS parts",
            "—",
            "Styleable via ::part()",
          ],
          [
            "--ui-table-bg, --ui-table-color, --ui-table-border, --ui-table-radius, --ui-table-shadow, --ui-table-height",
            "CSS vars",
            "—",
            "Surface, text colour, border, radius, shadow and height of the table",
          ],
          [
            "--ui-table-header-bg, --ui-table-header-color, --ui-table-border-color, --ui-table-row-stripe, --ui-table-row-hover, --ui-table-row-selected-bg, --ui-table-loading-bg",
            "CSS vars",
            "—",
            "Column-header, border, striped/hover/selected row and loading-overlay colours",
          ],
          [
            "--ui-table-header-bar-bg, --ui-table-header-border, --ui-table-footer-bar-bg, --ui-table-footer-border, --ui-table-footer-color",
            "CSS vars",
            "—",
            "Header bar and footer bar backgrounds, borders and text colour",
          ],
          [
            "--ui-table-page-btn-bg / -border / -color, --ui-table-page-btn-hover-bg / -border, --ui-table-page-btn-active-bg / -border / -color",
            "CSS vars",
            "—",
            "Footer pagination button colours (mapped onto --ui-pagination-btn-*)",
          ],
          [
            "Enter / Space on a header cell",
            "keyboard",
            "—",
            "Sortable column headers are focusable (tabindex 0, aria-sort) and sort on Enter or Space",
          ],
        ]),

        subTitle("Events"),
        eventsTable([
          [
            "ui-sort",
            "UITableSortEvent<T>",
            "{ sortBy, sortDirection, data }",
            "Fired when a sortable header is activated or sort() is called",
          ],
          [
            "ui-page-change",
            "UITablePageChangeEvent",
            "{ page, pageSize, totalPages, total }",
            "Fired when the active page changes",
          ],
          [
            "ui-page-size-change",
            "UITablePageSizeChangeEvent",
            "{ page, pageSize, totalPages, total }",
            "Fired when rows per page changes (resets page to 1)",
          ],
          [
            "ui-page-request",
            "UITablePageRequestEvent<T>",
            "{ page, pageSize, sortBy, sortDirection, reason, append, resolve }",
            "Fired when remote/fetchPage is enabled (or getPage() is called). Call resolve({ data, total }) to update or append rows",
          ],
          [
            "ui-selection-change",
            "UITableSelectionChangeEvent<T>",
            "{ selectedKeys, selectedRows, row?, index? }",
            "Fired when row selection changes",
          ],
          [
            "ui-row-click",
            "UITableRowClickEvent<T>",
            "{ row, index, key, selected }",
            "Fired when a row is clicked (ignores clicks inside nested buttons/links/inputs)",
          ],
          [
            "ui-columns-change",
            "UITableColumnsChangeEvent<T>",
            "{ columns }",
            "Fired when columns are shown, hidden, reordered, or reset",
          ],
          [
            "ui-collapse-change",
            "UICollapseChangeEvent",
            "{ collapsed }",
            "Fired when a collapsible table header is toggled",
          ],
        ]),
      ];
    },
  },

  // ── Events & Types ────────────────────────────────────────────────────────
  {
    id: "events",
    title: "Events & Types",
    tag: "UI_EVENTS",
    group: "Foundation",
    description:
      "All public component events follow a strict ui-* convention, bubble and cross Shadow DOM (bubbles, composed, cancelable), and ship with exported TypeScript detail types, CustomEvent aliases, UI_EVENTS constants, and typed addEventListener overloads.",
    build() {
      return [
        subTitle("Typed Listeners & Generic Components"),
        codeBlock(
          `import {
  UI_EVENTS,
  type UITable,
  type UIList,
  type UICombobox,
} from '@collidor/ui'

interface User {
  id: string
  name: string
  role: string
}

// Generic components infer event payloads automatically — no casts needed
const table = document.querySelector('ui-table') as UITable<User>

table.addEventListener(UI_EVENTS.ROW_CLICK, (e) => {
  console.log(e.detail.row.name, e.detail.key, e.detail.selected)
})

table.addEventListener(UI_EVENTS.PAGE_REQUEST, async (e) => {
  const { page, pageSize, sortBy, sortDirection, reason, append, resolve } = e.detail
  table.loading = true
  const res = await fetchUsers({ page, pageSize, sortBy, sortDirection })
  // Replaces rows on page/sort/page-size, appends rows on infinite scroll (append: true)
  resolve({ data: res.items, total: res.total })
})`,
          "ts",
        ),

        subTitle("Standard Event Vocabulary (UI_EVENTS)"),
        eventsTable([
          [
            "ui-input",
            "UI_EVENTS.INPUT",
            "{ value }",
            "Live edit on ui-input, ui-number-input, ui-slider",
          ],
          [
            "ui-change",
            "UI_EVENTS.CHANGE",
            "{ value } / { checked } / { activeStep } / { value, selectedOptions }",
            "Committed value change on inputs, selects, switch, tabs, stepper, segmented control, combobox",
          ],
          [
            "ui-create",
            "UI_EVENTS.CREATE",
            "{ value, label }",
            "New option created in a creatable ui-combobox",
          ],
          [
            "ui-open / ui-close",
            "UI_EVENTS.OPEN / CLOSE",
            "{ presentation } / { placement } / { x, y } / {}",
            "Unified overlay lifecycle across ui-dialog, ui-drawer, ui-popover, ui-menu, ui-context-menu",
          ],
          [
            "ui-dismiss",
            "UI_EVENTS.DISMISS",
            "{} / { value }",
            "Dismissal on ui-alert, ui-toast, and closable ui-chip",
          ],
          [
            "ui-select",
            "UI_EVENTS.SELECT",
            "{ value, item } / { value, selected }",
            "Selection on ui-menu, ui-context-menu, and selectable ui-chip",
          ],
          [
            "ui-toggle",
            "UI_EVENTS.TOGGLE",
            "{ item, open }",
            "Disclosure toggle on ui-accordion-item / ui-accordion",
          ],
          [
            "ui-collapse-change",
            "UI_EVENTS.COLLAPSE_CHANGE",
            "{ collapsed }",
            "Collapsible header toggle on UIHeaderedElement (ui-card, ui-table, ui-list, ui-dialog, ui-drawer, ui-progress)",
          ],
          [
            "ui-sort",
            "UI_EVENTS.SORT",
            "{ sortBy, sortDirection, data }",
            "Sort change on ui-table and ui-list",
          ],
          [
            "ui-page-change / ui-page-size-change",
            "UI_EVENTS.PAGE_CHANGE / PAGE_SIZE_CHANGE",
            "{ page, pageSize, totalPages, total }",
            "Pagination state updates on ui-pagination, ui-table, and ui-list",
          ],
          [
            "ui-page-request",
            "UI_EVENTS.PAGE_REQUEST",
            "{ page, pageSize, ..., reason, append, resolve }",
            "Unified remote data request on ui-table, ui-list, and ui-combobox",
          ],
          [
            "ui-selection-change",
            "UI_EVENTS.SELECTION_CHANGE",
            "{ selectedKeys, selectedRows | selectedItems, ... }",
            "Row/item selection change on ui-table and ui-list",
          ],
          [
            "ui-row-click / ui-item-click",
            "UI_EVENTS.ROW_CLICK / ITEM_CLICK",
            "{ row | item, index, key, selected }",
            "Row or item activation on ui-table and ui-list",
          ],
          [
            "ui-columns-change",
            "UI_EVENTS.COLUMNS_CHANGE",
            "{ columns }",
            "Column visibility or order update on ui-table",
          ],
        ]),
      ];
    },
  },

  // ── Design Tokens ─────────────────────────────────────────────────────────
  {
    id: "design-tokens",
    title: "Design Tokens",
    tag: "tokens.css",
    group: "Foundation",
    description:
      "All spacing, colour, typography, shadow and geometry values are driven by CSS custom properties. Override any token to customise globally.",
    build() {
      const spacingVars = [
        ["--ui-space-4xs", "phi^-4 ≈ 0.146em", "Micro nudge"],
        ["--ui-space-3xs", "phi^-3 ≈ 0.236em", "Fine gap"],
        ["--ui-space-2xs", "phi^-2 ≈ 0.382em", "Small gap"],
        ["--ui-space-xs", "phi^-1 ≈ 0.618em", "Compact padding"],
        ["--ui-space-sm", "phi^0 = 1.000em", "Base unit"],
        ["--ui-space-md", "phi^1 ≈ 1.618em", "Standard gap"],
        ["--ui-space-lg", "phi^2 ≈ 2.618em", "Section gap"],
        ["--ui-space-xl", "phi^3 ≈ 4.236em", "Large break"],
        ["--ui-space-2xl", "phi^4 ≈ 6.854em", "Section break"],
      ];

      const colorRows = [
        ["--ui-color-surface", "oklch(0.14 0.02 260)", "Deep slate canvas"],
        ["--ui-color-primary", "oklch(0.62 0.2 260)", "Vibrant indigo accent"],
        ["--ui-color-accent", "oklch(0.68 0.18 160)", "Vibrant emerald accent"],
        ["--ui-color-success", "oklch(0.68 0.18 145)", "Green success"],
        ["--ui-color-danger", "oklch(0.65 0.22 25)", "Red danger"],
        ["--ui-color-warning", "oklch(0.75 0.18 70)", "Amber warning"],
        ["--ui-color-info", "oklch(0.7 0.16 225)", "Sky blue info"],
        ["--ui-color-text", "oklch(0.96 0.005 260)", "Crisp white text"],
        ["--ui-color-text-muted", "oklch(0.78 0.02 260)", "Readable muted text"],
        ["--ui-color-text-subtle", "oklch(0.62 0.02 260)", "Subtle / placeholder text"],
        [
          "--ui-color-surface-elevated / -raised / -sunken",
          "oklch(0.18 0.025 260) / oklch(0.2 0.025 260) / oklch(0.1 0.015 260)",
          "Elevated, raised and sunken surfaces (-hover and -active states also exist)",
        ],
        [
          "--ui-color-border / -border-subtle / -border-hover",
          "oklch(0.28 0.025 260) / oklch(0.2 0.02 260) / oklch(0.48 0.04 260)",
          "Default, subtle and hover borders",
        ],
        ["--ui-color-neutral", "oklch(0.25 0.02 260)", "Neutral variant colour"],
        [
          "--ui-color-{primary|accent|success|danger|warning|info}-{hover|active|subtle|border|text}",
          "derived from the base colour",
          "State, 15%-alpha tint, 40%-alpha border and on-colour text tokens for each semantic colour",
        ],
        [
          "--ui-color-focus-ring",
          "oklch(0.62 0.2 260 / 0.5)",
          "Focus ring colour (see also --ui-focus-outline, --ui-focus-offset)",
        ],
      ];

      const geometryRows = [
        [
          "--ui-radius-sm / md / lg / xl",
          "0.236em / 0.382em / 0.618em / 1em",
          "Border radii taken from the spacing scale",
        ],
        ["--ui-radius-full", "9999px", "Pill / circle radius"],
        [
          "--ui-shadow-sm / md / lg",
          "diffuse drop-shadows",
          "Elevation shadows (also --ui-shadow-soft, --ui-shadow-inset, --ui-shadow-glow)",
        ],
        [
          "--ui-glass-bg / --ui-glass-border / --ui-backdrop-filter",
          "frosted glass values",
          "Frosted overlay surface (also --ui-backdrop-blur)",
        ],
        [
          "--ui-transition-fast / base / slow",
          "146ms / 236ms / 382ms",
          "Motion durations + easing; forced to 0ms under prefers-reduced-motion",
        ],
        ["--ui-line-height-tight / normal", "1.236 / 1.618", "Golden-ratio line heights"],
        [
          "--ui-font-family / -heading / -serif / -mono",
          "system sans / sans / Georgia / SF Mono",
          "Font stacks (--ui-font-weight-normal|medium|bold and --ui-letter-spacing also exist)",
        ],
        [
          "--ui-btn-*, --ui-card-*, --ui-input-*, --ui-badge-*, --ui-table-*, --ui-list-*, --ui-tab-*, --ui-switch-*, --ui-tooltip-*",
          "component hooks",
          "Per-component hook defaults (see each component's API tab); themes override these",
        ],
        [
          "--ui-header-surface-{flat|raised|sunken|banner|accent}-{bg|color|color-muted|border}",
          "derived from surface tokens",
          "Header surface palette (see Header Surfaces)",
        ],
        [
          "--ui-scrollbar-width / -thumb / -thumb-hover / -thumb-active / -track / -radius",
          "6px / slate / indigo / …",
          "Global sleek scrollbar styling applied by tokens.css",
        ],
      ];

      const spacingTable = document.createElement("table");
      spacingTable.className = "props-table";
      spacingTable.innerHTML = `
        <thead><tr><th>Token</th><th>Formula</th><th>Use</th></tr></thead>
        <tbody>
          ${spacingVars
            .map(
              ([t, f, u]) => `<tr>
            <td class="prop-name">${t}</td>
            <td class="prop-type">${f}</td>
            <td class="prop-desc">${u}</td>
          </tr>`,
            )
            .join("")}
        </tbody>
      `;

      const colorTable = document.createElement("table");
      colorTable.className = "props-table";
      colorTable.innerHTML = `
        <thead><tr><th>Token</th><th>Default value</th><th>Role</th></tr></thead>
        <tbody>
          ${colorRows
            .map(
              ([t, v, r]) => `<tr>
            <td class="prop-name">${t}</td>
            <td class="prop-type">${v}</td>
            <td class="prop-desc">${r}</td>
          </tr>`,
            )
            .join("")}
        </tbody>
      `;

      const geometryTable = document.createElement("table");
      geometryTable.className = "props-table";
      geometryTable.innerHTML = `
        <thead><tr><th>Token</th><th>Default value</th><th>Role</th></tr></thead>
        <tbody>
          ${geometryRows
            .map(
              ([t, v, r]) => `<tr>
            <td class="prop-name">${t}</td>
            <td class="prop-type">${v}</td>
            <td class="prop-desc">${r}</td>
          </tr>`,
            )
            .join("")}
        </tbody>
      `;

      return [
        subTitle("Golden Ratio Spacing Scale"),
        spacingTable,
        subTitle("Colour Tokens"),
        colorTable,
        subTitle("Geometry, Shadow, Motion & Component Hooks"),
        geometryTable,
        codeBlock(
          `/* Tokens ship in @collidor/ui/tokens.css (import it once in your app entry) */
/* Override tokens to customise globally */
:root {
  --ui-color-primary: oklch(0.65 0.22 310); /* Purple */
  --ui-btn-radius: var(--ui-radius-full);   /* Pill buttons */
}`,
          "css",
        ),
      ];
    },
  },

  // ── Themes ────────────────────────────────────────────────────────────────
  {
    id: "themes",
    title: "Themes",
    tag: "data-theme",
    group: "Foundation",
    description:
      "Four theme presets (neumorphic, jewel-artnouveau, rpg-parchment, troy-strategy) ship alongside the default dark matte palette. Apply via class or data-theme attribute.",
    build() {
      const themes = [
        { name: "Default (dark)", attr: "", desc: "Deep matte slate studio — the library base." },
        {
          name: "Neumorphic",
          attr: "neumorphic",
          desc: "Soft-matte light surfaces with frosted glass overlays.",
        },
        {
          name: "Jewel Art Nouveau",
          attr: "jewel-artnouveau",
          desc: 'Jadeite and antique-gold accents on dark obsidian surfaces. Also matched by data-theme="jewel" / "jade" and the .theme-jade class.',
        },
        {
          name: "RPG Parchment",
          attr: "rpg-parchment",
          desc: "Light vellum canvas, burgundy headers and near-zero radii (D&D bestiary stat-block look).",
        },
        {
          name: "Troy Strategy",
          attr: "troy-strategy",
          desc: "Bronze-age strategy HUD: basalt, bronze and terracotta with gold accents.",
        },
      ];

      const grid = document.createElement("div");
      grid.className = "demo-grid";

      themes.forEach(({ name, attr, desc }) => {
        const card = document.createElement("div");
        card.style.cssText = `
          padding: 14px;
          border: 1px solid var(--docs-border);
          border-radius: 10px;
          background: var(--docs-card-bg);
          font-size: 0.8rem;
        `;
        card.innerHTML = `
          <div style="font-weight:600; margin-bottom:4px; color: var(--docs-text)">${name}</div>
          <div style="color: var(--docs-text-muted); margin-bottom:10px; font-size:0.75rem">${desc}</div>
          ${attr ? `<code class="prop-name" style="font-size:0.7rem">data-theme="${attr}"</code>` : `<code class="prop-name" style="font-size:0.7rem">(base)</code>`}
        `;
        grid.appendChild(card);
      });

      return [
        grid,
        codeBlock(
          `<!-- Apply neumorphic theme to a subtree -->
<div data-theme="neumorphic">
  <ui-button>Neumorphic Button</ui-button>
  <ui-card>…</ui-card>
</div>

<!-- Or via class -->
<div class="theme-neumorphic">…</div>

<!-- Whole app: put it on <html> -->
<html data-theme="rpg-parchment">`,
          "html",
        ),
        subTitle("Theme note"),
        (() => {
          const p = document.createElement("p");
          p.className = "section-description";
          p.style.marginTop = "0";
          p.textContent =
            'Themes ship as CSS files (src/themes/*.css) that override the token variables for a [data-theme] / .theme-* selector, so they can scope a subtree or the whole page. Load tokens.css first, then the theme files you need. The theme switcher in this site header applies them live to <html>. Only tokens.css is listed in the package "exports" map; the theme files and components.css ship under src/ (published "files") but must be reached by file path or a bundler alias (this site aliases @collidor/ui/src/*). prefers-reduced-motion zeroes the transition tokens in every theme.';
          return p;
        })(),
      ];
    },
  },

  // ── Header Surfaces ───────────────────────────────────────────────────────
  {
    id: "header-surfaces",
    title: "Header Surfaces",
    tag: "header-surface",
    group: "Foundation",
    description:
      "Architectural visual hierarchy for card, dialog, drawer, list, table, progress and accordion-item headers. Supported by all components extending UIHeaderedElement (plus ui-accordion-item).",
    build() {
      const surfaces = ["flat", "raised", "sunken", "banner", "accent"];
      return [
        subTitle("All Header Surfaces"),
        demoBlock({
          label: "flat · raised · sunken · banner · accent",
          html: `
            <div style="display: grid; grid-template-columns: repeat(auto-fit, minmax(200px, 1fr)); gap: 16px;">
              ${surfaces
                .map(
                  (surface) => `
                <ui-card header-surface="${surface}">
                  <span slot="header">${surface.charAt(0).toUpperCase() + surface.slice(1)} Surface</span>
                  <div style="font-size: 0.8rem; color: var(--docs-text-muted);">
                    <code>header-surface="${surface}"</code> provides distinct background, border, and text contrast.
                  </div>
                </ui-card>
              `,
                )
                .join("")}
            </div>
          `,
        }),
        codeBlock(`<!-- Apply header-surface to any UIHeaderedElement: ui-card, ui-dialog, ui-drawer, ui-table, ui-list, ui-progress (and ui-accordion-item) -->
<ui-card header-surface="flat">
  <span slot="header">Flat Header</span>
  Card body…
</ui-card>

<ui-card header-surface="raised">
  <span slot="header">Raised Header</span>
  Card body…
</ui-card>

<ui-card header-surface="sunken">
  <span slot="header">Sunken Header</span>
  Card body…
</ui-card>

<ui-card header-surface="banner">
  <span slot="header">Banner Header</span>
  Card body…
</ui-card>

<ui-card header-surface="accent">
  <span slot="header">Accent Header</span>
  Card body…
</ui-card>`),

        subTitle("Supported Components"),
        propsTable([
          ["ui-card", "Component", "''", "Card surface header"],
          ["ui-dialog", "Component", "''", "Modal dialog header banner"],
          ["ui-drawer", "Component", "''", "Drawer slide-out top header"],
          ["ui-list", "Component", "''", "List collection title header"],
          ["ui-table", "Component", "''", "Data table title header"],
          ["ui-progress", "Component", "''", "Progress header surface"],
          [
            "ui-accordion-item",
            "Component",
            "''",
            "Accordion item header (header-surface only; it is not collapsible via UIHeaderedElement)",
          ],
        ]),

        subTitle("Properties (UIHeaderedElement)"),
        propsTable([
          [
            "header-surface",
            "'flat'|'raised'|'sunken'|'banner'|'accent'",
            "''",
            "Selects the header palette. Unset or unrecognised values leave the component's own header styling untouched",
          ],
          [
            "collapsible",
            "boolean",
            "false",
            'Makes the header a toggle (role="button", Enter / Space) that hides the body',
          ],
          ["collapsed", "boolean", "false", "Collapsed state of a collapsible element"],
          [
            "toggleCollapse()",
            "method",
            "—",
            "Toggles collapsed (no-op unless collapsible) and emits ui-collapse-change",
          ],
          [
            "--ui-header-surface-{surface}-{bg|color|color-muted|border}",
            "css var",
            "from tokens.css",
            "Per-surface palette hooks that themes override; banner follows --ui-card-header-*",
          ],
          [
            "--ui-header-bg / --ui-header-color / --ui-header-color-muted / --ui-header-border",
            "css var",
            "from surface",
            "Resolved values the header renders with (set on the host from header-surface)",
          ],
        ]),

        subTitle("Events (UIHeaderedElement)"),
        eventsTable([
          [
            "ui-collapse-change",
            "UICollapseChangeEvent",
            "{ collapsed: boolean }",
            "Fired when any collapsible headered surface is toggled",
          ],
        ]),
      ];
    },
  },

  // ── Segmented Control ─────────────────────────────────────────────────────
  {
    id: "segmented-control",
    title: "Segmented Control",
    tag: "ui-segmented-control",
    group: "Actions",
    description:
      'Linear toggle group (<code>role="radiogroup"</code>) for mutually exclusive options. The active <code>&lt;ui-segment-item&gt;</code> is highlighted as a pill and arrow keys move focus and selection together (roving tabindex).',
    build() {
      return [
        subTitle("Standard Segmented Control"),
        demoBlock({
          label: "Day / Week / Month / Year",
          html: `
            <ui-segmented-control value="week">
              <ui-segment-item value="day">Day</ui-segment-item>
              <ui-segment-item value="week">Week</ui-segment-item>
              <ui-segment-item value="month">Month</ui-segment-item>
              <ui-segment-item value="year">Year</ui-segment-item>
            </ui-segmented-control>
          `,
          setup(preview) {
            const ctrl = preview.querySelector("ui-segmented-control");
            const log = document.createElement("div");
            log.style.cssText =
              "margin-top: 8px; font-size: 0.8rem; color: var(--docs-text-muted);";
            log.textContent = "Selected: week";
            preview.appendChild(log);
            ctrl.addEventListener("ui-change", (e) => {
              log.textContent = `Selected: ${e.detail.value}`;
            });
          },
        }),
        codeBlock(`<ui-segmented-control value="week">
  <ui-segment-item value="day">Day</ui-segment-item>
  <ui-segment-item value="week">Week</ui-segment-item>
  <ui-segment-item value="month">Month</ui-segment-item>
  <ui-segment-item value="year">Year</ui-segment-item>
</ui-segmented-control>`),

        subTitle("Sizes & Disabled Item"),
        demoBlock({
          label: "Small and Large variants with disabled item",
          html: `
            <div style="display: flex; flex-direction: column; gap: 16px;">
              <ui-segmented-control size="sm" value="list">
                <ui-segment-item value="grid">Grid</ui-segment-item>
                <ui-segment-item value="list">List</ui-segment-item>
                <ui-segment-item value="table" disabled>Table</ui-segment-item>
              </ui-segmented-control>
              <ui-segmented-control size="lg" value="code">
                <ui-segment-item value="preview">Preview</ui-segment-item>
                <ui-segment-item value="code">Code</ui-segment-item>
              </ui-segmented-control>
            </div>
          `,
        }),

        subTitle("Properties — ui-segmented-control"),
        propsTable([
          ["value", "string", "''", "Currently selected segment value"],
          ["size", "'sm'|'md'|'lg'", "'md'", "Size of the segmented control (track padding)"],
          ["full-width", "boolean", "false", "Stretches control across container width"],
          ["aria-label", "string", "null", "Accessible name of the radiogroup"],
          ["aria-labelledby", "string", "undefined", "ID of an element naming the radiogroup"],
          ["(default)", "slot", "—", "<ui-segment-item> children"],
          [
            "setValue(value)",
            "method",
            "—",
            "Selects a segment programmatically and emits ui-change (no-op if unchanged)",
          ],
          ["track", "CSS part", "—", "The segment track, styleable via ::part(track)"],
          [
            "ArrowLeft/Right/Up/Down, Home, End, Space",
            "keyboard",
            "—",
            "Arrows (wrapping) and Home/End move focus and select the segment; Space selects the focused segment. Disabled segments are skipped",
          ],
        ]),

        subTitle("Properties — ui-segment-item"),
        propsTable([
          ["value", "string", "''", "Value reported by the parent ui-change event"],
          [
            "disabled",
            "boolean",
            "false",
            "Prevents selection and removes the item from keyboard navigation",
          ],
        ]),

        subTitle("Events"),
        eventsTable([
          [
            "ui-change",
            "UISegmentedControlChangeEvent",
            "{ value: string }",
            "Fired when the selected segment changes",
          ],
        ]),
      ];
    },
  },

  // ── Select ────────────────────────────────────────────────────────────────
  {
    id: "select",
    title: "Select",
    tag: "ui-select",
    group: "Forms",
    description:
      "Accessible styled dropdown select element supporting option items, placeholder, sizes, prefix slot, and error states.",
    build() {
      return [
        subTitle("Basic Select"),
        demoBlock({
          label: "Select with placeholder",
          html: `
            <div style="max-width: 320px;">
              <ui-select placeholder="Choose a region…" value="">
                <option value="us-east">US East (N. Virginia)</option>
                <option value="us-west">US West (Oregon)</option>
                <option value="eu-central">EU Central (Frankfurt)</option>
                <option value="ap-southeast">AP Southeast (Tokyo)</option>
              </ui-select>
            </div>
          `,
        }),
        codeBlock(`<ui-select placeholder="Choose a region…" value="us-east">
  <option value="us-east">US East (N. Virginia)</option>
  <option value="us-west">US West (Oregon)</option>
  <option value="eu-central">EU Central (Frankfurt)</option>
</ui-select>`),

        subTitle("Sizes & States"),
        demoBlock({
          label: "Small, Disabled, and Invalid",
          html: `
            <div style="display: flex; flex-direction: column; gap: 12px; max-width: 320px;">
              <ui-select size="sm" value="low">
                <option value="low">Low Priority</option>
                <option value="medium">Medium Priority</option>
                <option value="high">High Priority</option>
              </ui-select>
              <ui-select disabled value="archived">
                <option value="archived">Archived State</option>
              </ui-select>
              <ui-select invalid value="">
                <option value="" disabled selected>Required selection missing</option>
                <option value="valid">Valid Option</option>
              </ui-select>
            </div>
          `,
        }),

        subTitle("Properties, Slots & Methods"),
        propsTable([
          [
            "value",
            "string",
            "''",
            "Selected option value. Without a placeholder an empty value resolves to the first enabled option",
          ],
          [
            "placeholder",
            "string",
            "''",
            "Placeholder text when no option is selected (rendered as a disabled empty option)",
          ],
          ["size", "'sm'|'md'|'lg'", "'md'", "Size of the select input"],
          ["disabled", "boolean", "false", "Disables user interaction"],
          ["loading", "boolean", "false", "Shows a spinner, sets aria-busy and blocks interaction"],
          ["invalid", "boolean", "false", "Applies error border and outline"],
          ["required", "boolean", "false", "Marks field as required"],
          ["readonly", "boolean", "false", "Stays focusable but never opens or changes"],
          [
            "options",
            "Array<{ value: string | number, label, disabled?, description? }>",
            "[]",
            "Options, used when there are no <option> children. A description is a second line in the picker (a tooltip on browsers without customizable selects)",
          ],
          [
            "label",
            "string",
            "''",
            "Accessible name for the inner select (aria-label takes precedence)",
          ],
          ["aria-label", "string", "''", "Accessible name for the inner select"],
          ["aria-labelledby", "string", "''", "Forwarded to the inner select"],
          ["aria-describedby", "string", "''", "Forwarded to the inner select"],
          [
            "(default)",
            "slot",
            "—",
            "Light DOM <option> and <optgroup> children (observed for changes; data-description gives an option a description)",
          ],
          ["prefix", "slot", "—", "Content before the select (icon…)"],
          ["focus()", "method", "—", "Focuses the inner select"],
          ["wrapper, prefix, select, spinner, chevron", "CSS parts", "—", "Styleable via ::part()"],
          [
            "--ui-input-bg, --ui-input-border, --ui-input-shadow, --ui-input-radius, --ui-input-color, --ui-input-icon-color",
            "CSS vars",
            "—",
            "Shared with ui-input: background, border, shadow, radius, text colour and picker icon colour",
          ],
          [
            "--ui-select-menu-bg, --ui-select-menu-radius",
            "CSS vars",
            "—",
            "Background and corner radius of the dropdown picker",
          ],
        ]),

        subTitle("Option descriptions"),
        demoBlock({
          label:
            "A description is a second line in the picker; the closed select shows the label only",
          html: `
            <div style="max-width: 320px;">
              <ui-select value="pro">
                <option value="free" data-description="For trying it out">Free</option>
                <option value="pro" data-description="For teams that ship every week">Pro</option>
                <option value="enterprise" data-description="Single sign-on and audit logs">Enterprise</option>
              </ui-select>
            </div>
          `,
        }),
        codeBlock(`<ui-select value="pro">
  <option value="free" data-description="For trying it out">Free</option>
  <option value="pro" data-description="For teams that ship every week">Pro</option>
</ui-select>

<!-- or: select.options = [{ value: 'free', label: 'Free', description: 'For trying it out' }] -->`),

        subTitle("Events"),
        eventsTable([
          [
            "ui-change",
            "UISelectChangeEvent",
            "{ value: string }",
            "Fired when the selected option changes",
          ],
        ]),
      ];
    },
  },

  // ── Combobox ──────────────────────────────────────────────────────────────
  {
    id: "combobox",
    title: "Combobox",
    tag: "ui-combobox",
    group: "Forms",
    description:
      "Generic searchable select &amp; tag combobox (<code>UICombobox&lt;O&gt;</code>) supporting multi-select chips, creatable options, virtual scrolling, and remote search/infinite-scroll paging.",
    build() {
      return [
        subTitle("Searchable Multi-Select & Creatable"),
        demoBlock({
          label: "Type to filter, select multiple tags, or create a new tag",
          html: `
            <div style="max-width: 380px;">
              <ui-combobox id="demo-combobox" multiple creatable placeholder="Select or create tags…"></ui-combobox>
              <div id="demo-combobox-log" style="margin-top: 8px; font-size: 0.8rem; color: var(--docs-text-muted);">Selected: []</div>
            </div>
          `,
          setup(preview) {
            const combo = preview.querySelector("#demo-combobox");
            const log = preview.querySelector("#demo-combobox-log");
            combo.options = [
              { value: "ts", label: "TypeScript", description: "Typed JavaScript" },
              { value: "lit", label: "Lit", description: "Fast Web Components" },
              { value: "oklch", label: "OKLCH", description: "Perceptual colour space" },
              { value: "a11y", label: "Accessibility", description: "WCAG AAA contrast & ARIA" },
            ];
            combo.addEventListener("ui-change", (e) => {
              log.textContent = `Selected: ${JSON.stringify(e.detail.value)}`;
            });
          },
        }),
        codeBlock(
          `const combo = document.querySelector('ui-combobox')
combo.options = [
  { value: 'us-east', label: 'US East' },
  { value: 'eu-west', label: 'EU West' },
]
combo.addEventListener('ui-change', (e) => {
  console.log(e.detail.value, e.detail.selectedOptions)
})
combo.addEventListener('ui-page-request', async (e) => {
  const { page, search, append, resolve } = e.detail
  const res = await fetchOptions({ page, search })
  resolve({ options: res.options, total: res.total })
})`,
          "ts",
        ),

        subTitle("Properties"),
        propsTable([
          [
            "options",
            "O[]",
            "[]",
            "Array of option objects ({ value, label, description?, disabled? })",
          ],
          [
            "value",
            "O['value'] | O['value'][] | ''",
            "''",
            "Selected value or array of values (in multiple mode)",
          ],
          ["multiple", "boolean", "false", "Enables multi-select chip tags"],
          ["searchable", "boolean", "true", "Allows filtering options by typing"],
          [
            "creatable",
            "boolean",
            "false",
            "Allows creating a new option when no exact match exists",
          ],
          ["remote", "boolean", "false", "Emits debounced ui-page-request on search and scroll"],
          [
            "virtual",
            "boolean | ComboboxVirtualConfig",
            "false",
            "Windowed virtual list for large option sets",
          ],
          ["debounce-ms", "number", "250", "Debounce delay in ms for remote search"],
          [
            "loading",
            "boolean",
            "false",
            "Shows a loading state in the dropdown; reset automatically when a page request is resolved",
          ],
          [
            "total",
            "number",
            "0",
            "Total number of remote options. Scroll paging only fires while total is greater than options.length",
          ],
          ["page", "number", "1", "Current remote page (reset to 1 on every new search)"],
          ["page-size", "number", "50", "Page size sent with ui-page-request"],
          [
            "placeholder",
            "string",
            "''",
            "Placeholder of the search input (falls back to 'Select...' / 'Select options...' in multiple mode)",
          ],
          ["label", "string", "''", "Accessible name (aria-label) of the search input"],
          ["disabled", "boolean", "false", "Disables the control"],
          [
            "required",
            "boolean",
            "false",
            "Declared for form wiring; currently has no visual or ARIA effect on the control",
          ],
          ["invalid", "boolean", "false", "Danger border / error styling"],
          ["size", "'sm'|'md'|'lg'", "'md'", "Control size"],
          ["open", "boolean", "false", "Whether the dropdown is open (reflected; settable)"],
          ["focus()", "method", "—", "Focuses the search input"],
          [
            "virtual config",
            "ComboboxVirtualConfig",
            "—",
            "{ enabled: boolean; itemHeight?: number; overscan?: number; viewportHeight?: string; threshold?: number } — pass as the virtual property, or as a JSON attribute value",
          ],
          [
            "ArrowDown / ArrowUp",
            "keyboard",
            "—",
            'Open the dropdown and move the highlight over enabled options (including the "create" row)',
          ],
          [
            "Enter",
            "keyboard",
            "—",
            "Open when closed; otherwise select the highlighted option (or create the typed one when creatable)",
          ],
          ["Escape / Tab", "keyboard", "—", "Close the dropdown and clear the search text"],
        ]),

        subTitle("Events"),
        eventsTable([
          [
            "ui-change",
            "UIComboboxChangeEvent<O>",
            "{ value, selectedOptions }",
            "Fired when selection changes",
          ],
          [
            "ui-create",
            "UIComboboxCreateEvent",
            "{ value, label }",
            "Fired when a new option is created in creatable mode",
          ],
          [
            "ui-page-request",
            "UIComboboxPageRequestEvent<O>",
            "{ page, pageSize, search, reason, append, resolve }",
            "Fired on remote search or dropdown infinite scroll; call resolve({ options, total })",
          ],
        ]),
      ];
    },
  },

  // ── Number Input ──────────────────────────────────────────────────────────
  {
    id: "number-input",
    title: "Number Input",
    tag: "ui-number-input",
    group: "Forms",
    description:
      "Precision numeric input with stepper increment/decrement controls, min/max limits, keyboard arrow stepping, and precision rounding.",
    build() {
      return [
        subTitle("Standard Stepper"),
        demoBlock({
          label: "Integer Stepper (min: 0, max: 100, step: 5)",
          html: `
            <div style="max-width: 240px;">
              <ui-number-input value="25" min="0" max="100" step="5"></ui-number-input>
            </div>
          `,
          setup(preview) {
            const input = preview.querySelector("ui-number-input");
            const log = document.createElement("div");
            log.style.cssText =
              "margin-top: 8px; font-size: 0.8rem; color: var(--docs-text-muted);";
            log.textContent = "Current value: 25";
            preview.appendChild(log);
            input.addEventListener("ui-change", (e) => {
              log.textContent = `Current value: ${e.detail.value}`;
            });
          },
        }),
        codeBlock(`<ui-number-input value="25" min="0" max="100" step="5"></ui-number-input>`),

        subTitle("Precision & Sizes"),
        demoBlock({
          label: "Decimal precision (step: 0.25, precision: 2) and Small variant",
          html: `
            <div style="display: flex; flex-direction: column; gap: 12px; max-width: 240px;">
              <ui-number-input value="19.99" step="0.25" precision="2"></ui-number-input>
              <ui-number-input size="sm" value="3" min="1" max="10"></ui-number-input>
              <ui-number-input size="lg" value="50"></ui-number-input>
            </div>
          `,
        }),

        subTitle("Properties, Slots & Methods"),
        propsTable([
          [
            "value",
            "number",
            "0",
            "Current numeric value. Clamped to min/max (and rounded to precision) whenever it changes",
          ],
          ["min", "number", "-Infinity", "Minimum allowed value"],
          ["max", "number", "Infinity", "Maximum allowed value"],
          [
            "step",
            "number",
            "1",
            "Amount to increment/decrement per step (also the native input step)",
          ],
          [
            "precision",
            "number | null",
            "null",
            "Number of decimal places the value is rounded and displayed with",
          ],
          ["size", "'sm'|'md'|'lg'", "'md'", "Size of input and buttons"],
          ["disabled", "boolean", "false", "Disables interaction"],
          [
            "readonly",
            "boolean",
            "false",
            "Native read-only: focusable and selectable, but not editable or steppable",
          ],
          ["placeholder", "string", "''", "Shown while the field is empty (see nullable)"],
          [
            "controls",
            "boolean",
            "true",
            'Show the step buttons. Use controls="false" to hide them',
          ],
          [
            "nullable",
            "boolean",
            "false",
            "Allow an empty field. The empty value is NaN, as with valueAsNumber. Without it, empty means 0",
          ],
          ["required", "boolean", "false", "Sets aria-required on the inner input"],
          ["invalid", "boolean", "false", "Danger border and aria-invalid on the inner input"],
          [
            "label",
            "string",
            "''",
            "Accessible name for the inner input (aria-label takes precedence)",
          ],
          ["aria-label", "string", "''", "Accessible name for the inner input"],
          ["aria-labelledby", "string", "''", "Forwarded to the inner input"],
          ["aria-describedby", "string", "''", "Forwarded to the inner input"],
          ["prefix", "slot", "—", "Content before the input (icon, unit…)"],
          ["suffix", "slot", "—", "Content after the step buttons"],
          [
            "stepUp()",
            "method",
            "—",
            "Increments by step (clamped) and emits ui-input + ui-change. No-op while disabled or readonly",
          ],
          [
            "stepDown()",
            "method",
            "—",
            "Decrements by step (clamped) and emits ui-input + ui-change. No-op while disabled or readonly",
          ],
          ["focus()", "method", "—", "Focuses the inner number input"],
          [
            "wrapper, input, steppers, step-up, step-down, prefix, suffix",
            "CSS parts",
            "—",
            "Styleable via ::part()",
          ],
          [
            "--ui-input-bg, --ui-input-border, --ui-input-shadow, --ui-input-radius, --ui-input-color, --ui-input-stepper-color",
            "CSS vars",
            "—",
            "Override background, border, shadow, radius, text colour and step-button colour",
          ],
          [
            "ArrowUp / ArrowDown",
            "keyboard",
            "—",
            "Step the value by step while the input is focused",
          ],
        ]),

        subTitle("Events"),
        eventsTable([
          ["ui-input", "UINumberInputEvent", "{ value: number }", "Fired while typing or stepping"],
          [
            "ui-change",
            "UINumberInputChangeEvent",
            "{ value: number }",
            "Fired when committed or stepped",
          ],
        ]),
      ];
    },
  },

  // ── Slider ────────────────────────────────────────────────────────────────
  {
    id: "slider",
    title: "Slider",
    tag: "ui-slider",
    group: "Forms",
    description:
      "Range slider built on a native range input with an optional inline value readout, min/max limits, step ticks, vertical orientation, read-only mode, and optional prefix/suffix slots.",
    build() {
      return [
        subTitle("Range Slider with Value Badge"),
        demoBlock({
          label: "Volume level (0 to 100 with show-value)",
          html: `
            <div style="max-width: 360px;">
              <ui-slider value="65" min="0" max="100" show-value></ui-slider>
            </div>
          `,
        }),
        codeBlock(`<ui-slider value="65" min="0" max="100" show-value></ui-slider>`),

        subTitle("Prefix & Suffix Slots"),
        demoBlock({
          label: "Brightness with icon prefix & suffix",
          html: `
            <div style="max-width: 360px;">
              <ui-slider value="40" min="0" max="100">
                <span slot="prefix" style="font-size: 0.9rem;">🌑</span>
                <span slot="suffix" style="font-size: 0.9rem;">🌕</span>
              </ui-slider>
            </div>
          `,
        }),

        subTitle("Ticks, Vertical & Read-only"),
        demoBlock({
          label: 'show-ticks (step 10), orientation="vertical", and readonly',
          html: `
            <div style="display: flex; flex-direction: column; gap: 16px; max-width: 360px; width: 100%;">
              <ui-slider value="30" min="0" max="100" step="10" show-ticks show-value></ui-slider>
              <ui-slider value="50" readonly show-value aria-label="Read-only slider"></ui-slider>
            </div>
            <ui-slider orientation="vertical" value="60" show-value aria-label="Vertical slider"></ui-slider>
          `,
        }),

        subTitle("Properties, Slots & Methods"),
        propsTable([
          ["value", "number", "0", "Current value of the slider"],
          ["min", "number", "0", "Minimum slider value"],
          ["max", "number", "100", "Maximum slider value"],
          ["step", "number", "1", "Step increment"],
          ["show-value", "boolean", "false", "Displays current value badge alongside track"],
          [
            "show-ticks",
            "boolean",
            "false",
            "Draws a tick mark for each step (thinned to at most 100)",
          ],
          [
            "orientation",
            "'horizontal'|'vertical'",
            "'horizontal'",
            "A vertical slider runs from min at the bottom to max at the top. Its length is --ui-slider-length (10em)",
          ],
          ["disabled", "boolean", "false", "Disables slider interaction"],
          [
            "readonly",
            "boolean",
            "false",
            "Stays focusable and announced as read-only, but does not move",
          ],
          [
            "label",
            "string",
            "''",
            "Accessible name for the inner range input (aria-label takes precedence)",
          ],
          ["aria-label", "string", "''", "Accessible name for the inner range input"],
          ["aria-labelledby", "string", "''", "Forwarded to the inner range input"],
          ["aria-describedby", "string", "''", "Forwarded to the inner range input"],
          ["prefix", "slot", "—", "Content before the track (icon, label…)"],
          ["suffix", "slot", "—", "Content after the track and value readout"],
          ["focus()", "method", "—", "Focuses the inner range input"],
          [
            "container, track-wrapper, range, ticks, value, prefix, suffix",
            "CSS parts",
            "—",
            "Styleable via ::part()",
          ],
          ["--ui-slider-length", "CSS var", "10em", "Track length of a vertical slider"],
          [
            "Arrow keys / PageUp / PageDown / Home / End",
            "keyboard",
            "—",
            "Native range-input keyboard behaviour (ignored while readonly)",
          ],
        ]),

        subTitle("Events"),
        eventsTable([
          [
            "ui-input",
            "UISliderInputEvent",
            "{ value: number }",
            "Fired continuously while dragging the thumb",
          ],
          [
            "ui-change",
            "UISliderChangeEvent",
            "{ value: number }",
            "Fired when the slider value is committed",
          ],
        ]),
      ];
    },
  },

  // ── Field ─────────────────────────────────────────────────────────────────
  {
    id: "field",
    title: "Field",
    tag: "ui-field",
    group: "Forms",
    description:
      "Light DOM layout wrapper providing accessible <code>&lt;label&gt;</code>, required indicator, helper text, and error validation linked via native <code>aria-describedby</code>.",
    build() {
      return [
        subTitle("Standard Field"),
        demoBlock({
          label: "Field with label, helper, and required marker",
          html: `
            <div style="max-width: 360px;">
              <ui-field label="Workspace Name" required helper="Must be unique across your organization.">
                <ui-input placeholder="e.g. quantum-lab"></ui-input>
              </ui-field>
            </div>
          `,
        }),
        codeBlock(`<ui-field label="Workspace Name" required helper="Must be unique across your organization.">
  <ui-input placeholder="e.g. quantum-lab"></ui-input>
</ui-field>`),

        subTitle("Validation Error State"),
        demoBlock({
          label: "Field with error message",
          html: `
            <div style="max-width: 360px;">
              <ui-field label="Email Address" required error="Please enter a valid work email.">
                <ui-input value="invalid-email@" invalid></ui-input>
              </ui-field>
            </div>
          `,
        }),

        subTitle("Properties"),
        propsTable([
          ["label", "string", "''", "Field label text"],
          ["required", "boolean", "false", "Appends a required asterisk to label"],
          ["helper", "string", "''", "Descriptive helper text beneath input"],
          ["error", "string", "''", "Validation error message (replaces helper text in red)"],
          [
            "orientation",
            "'vertical'|'horizontal'",
            "'vertical'",
            "Layout orientation of label and control (horizontal puts the label in a left column)",
          ],
          [
            "loading",
            "boolean",
            "false",
            'Shows a small spinner next to the label and sets aria-busy="true" on the field',
          ],
          [
            "(default)",
            "slot",
            "—",
            "The control. The first native input/select/textarea/button or ui-input, ui-select, ui-combobox, ui-number-input, ui-slider or ui-switch (also when nested) is wired up automatically",
          ],
          [
            "label",
            "slot",
            "—",
            'Rich label markup (<span slot="label">…</span>) that replaces the label text',
          ],
        ]),

        subTitle("Automatic control wiring"),
        propsTable([
          [
            "Native controls",
            "behaviour",
            "—",
            "The <label for> points at the control (an id is generated if missing) and the helper/error message is linked through aria-describedby",
          ],
          [
            "ui-* controls",
            "behaviour",
            "—",
            "The field label becomes the control's aria-label unless the control already has its own label / aria-label; clicking the label focuses the control",
          ],
          [
            "required",
            "behaviour",
            "—",
            "Sets aria-required (and the control's required property) on the control and shows a * marker",
          ],
          [
            "error",
            "behaviour",
            "—",
            'Sets aria-invalid (and the control\'s invalid property) on the control; the error message (role="alert") replaces the helper text',
          ],
          [
            "Light DOM",
            "note",
            "—",
            "ui-field has no shadow root: it injects its own label/message wrapper elements and light-DOM styles, so the surrounding page can style it directly",
          ],
        ]),
      ];
    },
  },

  // ── Toast ─────────────────────────────────────────────────────────────────
  {
    id: "toast",
    title: "Toast",
    tag: "ui-toast",
    group: "Feedback",
    description:
      "Non-blocking floating notifications created with <code>&lt;ui-toast-container&gt;.notify()</code>, with auto-dismiss timers, custom icons, six placements, and live-region announcements (danger toasts are announced assertively).",
    build() {
      return [
        subTitle("Dispatch Toasts"),
        demoBlock({
          label: "Click buttons to spawn toast notifications in the bottom-right corner",
          html: `
            <div style="display: flex; gap: 8px; flex-wrap: wrap;">
              <ui-button variant="success" id="btn-toast-success">Success Toast</ui-button>
              <ui-button variant="danger" id="btn-toast-danger">Danger Toast</ui-button>
              <ui-button variant="accent" id="btn-toast-accent">Accent Toast</ui-button>
              <ui-button variant="outline" id="btn-toast-info">Info Toast</ui-button>
            </div>
          `,
          setup(preview) {
            const container = document.getElementById("docs-toast-container");
            preview.querySelector("#btn-toast-success").addEventListener("click", () => {
              container?.notify({
                title: "Build Succeeded",
                message: "Project compiled into dist/ in 120ms.",
                variant: "success",
                duration: 4000,
              });
            });
            preview.querySelector("#btn-toast-danger").addEventListener("click", () => {
              container?.notify({
                title: "Connection Refused",
                message: "Failed to reach API gateway socket.",
                variant: "danger",
                duration: 4000,
              });
            });
            preview.querySelector("#btn-toast-accent").addEventListener("click", () => {
              container?.notify({
                title: "New Release",
                message: "Version 0.2.0 is ready for deployment.",
                variant: "accent",
                duration: 4000,
              });
            });
            preview.querySelector("#btn-toast-info").addEventListener("click", () => {
              container?.notify({
                title: "Indexing Started",
                message: "Scanning 1,420 graph nodes…",
                variant: "info",
                duration: 3000,
              });
            });
          },
        }),
        codeBlock(
          `const container = document.querySelector('ui-toast-container')
container.notify({
  title: 'Build Succeeded',
  message: 'Compiled bundle in 120ms',
  variant: 'success',
  duration: 4000
})`,
          "js",
        ),

        subTitle("Properties — ui-toast"),
        propsTable([
          [
            "variant",
            "Variant",
            "'info'",
            'Colour variant; sets the accent bar and icon colour (unknown values fall back to info). Default icons: info ℹ, success ✓, warning ⚠, danger ✕, accent ✦. danger toasts use role="alert", others role="status"',
          ],
          ["title", "string", "''", "Bold title header"],
          [
            "duration",
            "number",
            "4000",
            "Auto-dismiss timeout in ms, started when the toast is connected (0 for persistent)",
          ],
          ["closable", "boolean", "true", 'Shows close X button (closable="false" hides it)'],
          ["icon", "string", "''", "Custom icon text/emoji overriding the variant default"],
          ["(default)", "slot", "—", "Message content"],
          [
            "dismiss()",
            "method",
            "—",
            "Emits ui-dismiss, fades the toast out and removes it after 250ms",
          ],
          ["box, icon, content, title, close-button", "CSS parts", "—", "Styleable via ::part()"],
        ]),

        subTitle("Properties — ui-toast-container"),
        propsTable([
          [
            "placement",
            "'top-right'|'top-left'|'top-center'|'bottom-right'|'bottom-left'|'bottom-center'",
            "'bottom-right'",
            "Fixed screen position of the stack",
          ],
          ["(default)", "slot", "—", "<ui-toast> children"],
          [
            "notify(options)",
            "method",
            "—",
            "Creates and appends a <ui-toast> from { message, title?, variant?, duration?, icon? } and returns it",
          ],
        ]),

        subTitle("Events — ui-toast / ui-toast-container"),
        eventsTable([
          [
            "ui-dismiss",
            "UIToastDismissEvent",
            "{}",
            "Fired when a toast is dismissed by button, timer, or dismiss()",
          ],
        ]),
      ];
    },
  },

  // ── Live Announcer ────────────────────────────────────────────────────────
  {
    id: "announcer",
    title: "Live Announcer",
    tag: "announceLive",
    group: "Feedback",
    description:
      "Accessible screen-reader live region announcer singleton. Bypasses Shadow DOM encapsulation to guarantee VoiceOver, NVDA, and JAWS catch notifications.",
    build() {
      return [
        subTitle("Screen Reader Trigger"),
        demoBlock({
          label: "Trigger polite or assertive announcement",
          html: `
            <div style="display: flex; gap: 12px; align-items: center; flex-wrap: wrap;">
              <ui-button variant="primary" id="announce-polite-btn">Announce Polite</ui-button>
              <ui-button variant="danger" id="announce-assertive-btn">Announce Assertive</ui-button>
              <span id="announce-status" style="font-size: 0.8rem; color: var(--docs-text-muted);">Click a button to test</span>
            </div>
          `,
          setup(preview) {
            const status = preview.querySelector("#announce-status");
            preview.querySelector("#announce-polite-btn").addEventListener("click", () => {
              announceLive("Filter applied: showing 42 results", "polite");
              status.textContent =
                'Polite announcement broadcast: "Filter applied: showing 42 results"';
            });
            preview.querySelector("#announce-assertive-btn").addEventListener("click", () => {
              announceLive("Network connection lost! Please reconnect.", "assertive");
              status.textContent =
                'Assertive announcement broadcast: "Network connection lost! Please reconnect."';
            });
          },
        }),
        codeBlock(
          `import { announceLive } from '@collidor/ui'

// Polite announcement (waits until speech queue finishes)
announceLive('Search returned 14 matches', 'polite')

// Assertive announcement (interrupts current speech immediately)
announceLive('Network connection lost! Please reconnect.', 'assertive')`,
          "ts",
        ),

        subTitle("API Parameters"),
        propsTable([
          ["message", "string", "—", "The text string broadcast to assistive technology"],
          [
            "priority",
            "'polite' | 'assertive'",
            "'polite'",
            "aria-live: polite queues speech, assertive interrupts",
          ],
          [
            "(behaviour)",
            "note",
            "—",
            "Lazily creates one visually-hidden live region per priority in document.body (#ui-live-announcer-polite / -assertive, aria-atomic). The text is cleared and re-set on the next animation frame so repeated identical messages are re-announced. Blank messages and non-DOM environments (SSR) are ignored. ui-alert and ui-toast call it for you",
          ],
        ]),
      ];
    },
  },

  // ── Icon ──────────────────────────────────────────────────────────────────
  {
    id: "icon",
    title: "Icon",
    tag: "ui-icon",
    group: "Display",
    description:
      "Inline SVG icon component providing built-in UI glyphs with customizable size and currentColor inheritance.",
    build() {
      const iconNames = [
        "check",
        "close",
        "plus",
        "minus",
        "play",
        "pause",
        "stop",
        "settings",
        "refresh",
        "trash",
        "info",
        "warning",
        "help",
        "chevron-down",
        "chevron-right",
        "chevron-up",
        "chevron-left",
        "grid",
        "link",
        "eye",
        "eye-off",
      ];
      return [
        subTitle("Built-in Glyphs"),
        demoBlock({
          label: "Available icons in Collidor UI",
          html: `
            <div style="display: grid; grid-template-columns: repeat(auto-fill, minmax(90px, 1fr)); gap: 10px;">
              ${iconNames
                .map(
                  (name) => `
                <div style="display: flex; flex-direction: column; align-items: center; justify-content: center; padding: 12px 6px; border: 1px solid var(--docs-border); border-radius: 8px; background: var(--docs-card-bg); font-size: 0.72rem; gap: 6px;">
                  <ui-icon name="${name}" size="20px"></ui-icon>
                  <span style="color: var(--docs-text-muted);">${name}</span>
                </div>
              `,
                )
                .join("")}
            </div>
          `,
        }),
        codeBlock(`<ui-icon name="check" size="18px"></ui-icon>
<ui-icon name="settings" size="24px" style="color: var(--ui-color-accent);"></ui-icon>`),

        subTitle("Properties"),
        propsTable([
          [
            "name",
            "string",
            "''",
            "Built-in glyph identifier (the 21 names above). Unknown names fall back to rendering the default slot, so you can supply your own <svg> or text",
          ],
          [
            "size",
            "string",
            "'1em'",
            "Any CSS length, applied to both width and height of the host",
          ],
          [
            "label",
            "string",
            "''",
            'Accessible label. When set (or aria-label is set) the icon gets role="img" + aria-label; otherwise it is aria-hidden="true"',
          ],
          ["aria-label", "string", "null", "Same effect as label and takes precedence"],
          [
            "(default)",
            "slot",
            "—",
            "Fallback content shown when name does not match a built-in glyph",
          ],
          [
            "::part(svg)",
            "part",
            "—",
            "The rendered <svg> (viewBox 0 0 24 24, fill: currentColor, so the icon inherits the text colour)",
          ],
        ]),
      ];
    },
  },

  // ── Pagination ────────────────────────────────────────────────────────────
  {
    id: "pagination",
    title: "Pagination",
    tag: "ui-pagination",
    group: "Navigation",
    description:
      "Configurable pagination bar featuring discrete page numbering, stepper controls (-+ or arrows), and a composite combo button with roving tabindex (single Tab stop, arrow navigation, Space activation).",
    build() {
      return [
        subTitle("Discrete Pages with Combo Button"),
        demoBlock({
          label: "Discrete numbering (page 3 of 12, total 120 items)",
          html: `
            <ui-pagination page="3" page-size="10" total="120" discrete-pages></ui-pagination>
          `,
          setup(preview) {
            const pager = preview.querySelector("ui-pagination");
            const log = document.createElement("div");
            log.style.cssText =
              "margin-top: 8px; font-size: 0.8rem; color: var(--docs-text-muted);";
            log.textContent = "Current page: 3";
            preview.appendChild(log);
            pager.addEventListener("ui-page-change", (e) => {
              log.textContent = `Page changed to: ${e.detail.page} of ${e.detail.totalPages}`;
            });
            pager.addEventListener("ui-page-size-change", (e) => {
              log.textContent = `Page size changed to: ${e.detail.pageSize} (page ${e.detail.page} of ${e.detail.totalPages})`;
            });
          },
        }),
        codeBlock(
          `<ui-pagination page="3" page-size="10" total="120" discrete-pages></ui-pagination>`,
        ),

        subTitle("Stepper Format (-+ Mode) & Small Size"),
        demoBlock({
          label: "Stepper mode with -+ controls and compact sizing",
          html: `
            <div style="display: flex; flex-direction: column; gap: 16px;">
              <ui-pagination page="5" page-size="10" total="80" mode="stepper" stepper-format="-+"></ui-pagination>
              <ui-pagination size="sm" page="2" page-size="20" total="200" discrete-pages></ui-pagination>
            </div>
          `,
        }),

        subTitle("Properties & Methods"),
        propsTable([
          ["page", "number", "1", "Current active page number (1-indexed)"],
          ["page-size", "number", "10", "Number of items per page"],
          ["total", "number", "0", "Total number of items in dataset"],
          [
            "pageSizeOptions",
            "number[]",
            "[10, 25, 50, 100]",
            "Choices in the page-size selector (property only, no attribute)",
          ],
          [
            "mode",
            "'full'|'stepper'|'discrete'|'-+'",
            "'full'",
            'Preset that sets stepper, first-last, discrete-pages and stepper-format when it changes: full = all controls; stepper = prev/next with "Page x of y" text; discrete = numbered pages only; -+ = − / + buttons without first/last',
          ],
          ["stepper", "boolean", "true", "Shows previous/next buttons"],
          [
            "stepper-format",
            "'arrows'|'-+'",
            "'arrows'",
            "Icon format for stepper controls (‹ › or − +). The -+ format hides first/last buttons",
          ],
          [
            "discrete-pages",
            "boolean",
            "true",
            'Shows numbered discrete page buttons. When false, a "Page x of y" status is shown instead',
          ],
          ["first-last", "boolean", "true", "Shows jump-to-first and jump-to-last buttons"],
          ["show-info", "boolean", "true", 'Shows the "Showing x–y of total" summary'],
          ["show-page-size", "boolean", "true", "Shows the rows-per-page selector"],
          ["disabled", "boolean", "false", "Disables all buttons and the page-size selector"],
          ["size", "'sm'|'md'|'lg'", "'md'", "Size of pagination bar and buttons"],
          [
            "aria-label",
            "string",
            "'Pagination Navigation'",
            "Accessible name of the <nav> landmark",
          ],
          ["totalPages", "number (read-only)", "—", "Math.max(1, ceil(total / pageSize))"],
          [
            "setPage(n)",
            "method",
            "—",
            "Clamps n to 1…totalPages and emits ui-page-change if the page changed",
          ],
          [
            "setPageSize(n)",
            "method",
            "—",
            "Sets the page size, clamps the current page, and emits ui-page-size-change",
          ],
          [
            "nextPage() / prevPage() / firstPage() / lastPage()",
            "method",
            "—",
            "Convenience navigation built on setPage()",
          ],
          [
            "focus()",
            "method",
            "—",
            "Focuses the roving-tabindex button (active page or first enabled button)",
          ],
          [
            "container, left, info, page-size-selector, page-size-select, controls, combo-btn, page-btn, page-first, page-prev, page-next",
            "CSS parts",
            "—",
            "Styleable via ::part()",
          ],
          [
            "--ui-pagination-text-color, --ui-pagination-btn-bg / -border / -color, --ui-pagination-btn-hover-bg / -border / -color, --ui-pagination-btn-active-bg / -border / -color, --ui-pagination-select-bg / -border / -color",
            "CSS vars",
            "—",
            "Theme the info text, page buttons (default, hover, active) and the page-size select",
          ],
          [
            "Tab / Arrow keys / Home / End / Space",
            "keyboard",
            "—",
            "Single Tab stop on the button group; Left/Right/Up/Down move between enabled buttons (wrapping), Home/End jump to the ends, Space activates (Enter via native button)",
          ],
        ]),

        subTitle("Events"),
        eventsTable([
          [
            "ui-page-change",
            "UIPageChangeEvent",
            "{ page, pageSize, totalPages, total }",
            "Fired when navigating to a different page",
          ],
          [
            "ui-page-size-change",
            "UIPageSizeChangeEvent",
            "{ page, pageSize, totalPages, total }",
            "Fired when the page size selector changes (does not duplicate ui-page-change)",
          ],
        ]),
      ];
    },
  },

  // ── Stepper ───────────────────────────────────────────────────────────────
  {
    id: "stepper",
    title: "Stepper",
    tag: "ui-stepper",
    group: "Navigation",
    description:
      "Multi-step progress and wizard navigation (<code>&lt;ui-stepper&gt;</code> with <code>&lt;ui-step&gt;</code> children) with keyboard arrow navigation and completed step indicators.",
    build() {
      return [
        subTitle("Interactive Stepper"),
        demoBlock({
          label: "Click steps or use arrow keys to navigate",
          html: `
            <div style="width: 100%;">
              <ui-stepper id="demo-stepper" active-step="1">
                <ui-step step="1" label="Account" description="Basic details"></ui-step>
                <ui-step step="2" label="Workspace" description="Region & plan"></ui-step>
                <ui-step step="3" label="Confirm" description="Review & launch"></ui-step>
              </ui-stepper>
              <div id="demo-stepper-log" style="margin-top: 8px; font-size: 0.8rem; color: var(--docs-text-muted);">Active step index: 1</div>
            </div>
          `,
          setup(preview) {
            const stepper = preview.querySelector("#demo-stepper");
            const log = preview.querySelector("#demo-stepper-log");
            stepper.addEventListener("ui-change", (e) => {
              log.textContent = `Active step index: ${e.detail.activeStep}`;
            });
          },
        }),
        codeBlock(`<ui-stepper active-step="0">
  <ui-step step="1" label="Account" description="Basic details"></ui-step>
  <ui-step step="2" label="Workspace" description="Region & plan"></ui-step>
  <ui-step step="3" label="Confirm" description="Review & launch"></ui-step>
</ui-stepper>`),

        subTitle("Properties — ui-stepper"),
        propsTable([
          [
            "active-step",
            "number",
            "0",
            "Zero-based index of the active step. Earlier steps are marked completed",
          ],
          [
            "orientation",
            "'horizontal'|'vertical'",
            "'horizontal'",
            "Layout orientation of step items (also sets aria-orientation)",
          ],
          ["(default)", "slot", "—", "<ui-step> children"],
          [
            "ArrowLeft / ArrowRight / Home / End",
            "keyboard",
            "—",
            'Move focus between enabled steps (wrapping) and activate the focused step. Host has role="tablist"',
          ],
        ]),

        subTitle("Properties — ui-step"),
        propsTable([
          [
            "step",
            "number",
            "1",
            "Number shown in the badge. Defaults to the position in the stepper when the attribute is omitted",
          ],
          ["label", "string", "''", "Step title (falls back to 'Step N')"],
          ["description", "string", "''", "Secondary text under the label"],
          ["active", "boolean", "false", "Managed by ui-stepper from active-step"],
          [
            "completed",
            "boolean",
            "false",
            "Managed by ui-stepper (steps before the active one); shows a check mark",
          ],
          [
            "disabled",
            "boolean",
            "false",
            "Prevents selection and skips the step in keyboard navigation",
          ],
          ["badge, text, label, description", "CSS parts", "—", "Styleable via ::part()"],
          [
            "Space / Enter",
            "keyboard",
            "—",
            'Activate the focused step (role="tab", roving tabindex on the active step)',
          ],
        ]),

        subTitle("Events — ui-stepper"),
        eventsTable([
          [
            "ui-change",
            "UIStepperChangeEvent",
            "{ activeStep: number }",
            "Fired when the active step changes via click or keyboard",
          ],
        ]),
      ];
    },
  },

  // ── Menu ──────────────────────────────────────────────────────────────────
  {
    id: "menu",
    title: "Menu",
    tag: "ui-menu",
    group: "Navigation",
    description:
      "Keyboard-accessible action menu with roving focus, shortcuts, icon support, dividers, and destructive item styling.",
    build() {
      return [
        subTitle("Standard Menu"),
        demoBlock({
          label: "Interactive action menu",
          html: `
            <div style="max-width: 240px; border: 1px solid var(--docs-border); border-radius: 8px; padding: 4px; background: var(--docs-card-bg);">
              <ui-menu id="demo-menu">
                <ui-menu-item value="cut" icon="✂️" shortcut="⌘X">Cut</ui-menu-item>
                <ui-menu-item value="copy" icon="📄" shortcut="⌘C">Copy</ui-menu-item>
                <ui-menu-item value="paste" icon="📋" shortcut="⌘V">Paste</ui-menu-item>
                <ui-menu-divider></ui-menu-divider>
                <ui-menu-item value="archive" icon="📦">Archive</ui-menu-item>
                <ui-menu-item value="delete" icon="🗑️" danger shortcut="⌫">Delete</ui-menu-item>
              </ui-menu>
            </div>
            <div id="menu-selection-log" style="margin-top: 8px; font-size: 0.8rem; color: var(--docs-text-muted);">Click an item to see selection</div>
          `,
          setup(preview) {
            const menu = preview.querySelector("#demo-menu");
            const log = preview.querySelector("#menu-selection-log");
            menu.addEventListener("ui-select", (e) => {
              log.textContent = `Selected action: ${e.detail.value}`;
            });
          },
        }),

        subTitle("Dropdown Menu via Trigger Button"),
        demoBlock({
          label: "Button with anchored dropdown menu",
          html: `
            <div style="display: flex; gap: 12px; align-items: center;">
              <ui-button variant="primary" id="btn-menu-dropdown">Options ▾</ui-button>
              <ui-menu trigger="#btn-menu-dropdown">
                <ui-menu-item value="profile" icon="👤">View Profile</ui-menu-item>
                <ui-menu-item value="settings" icon="⚙️">Settings</ui-menu-item>
                <ui-menu-divider></ui-menu-divider>
                <ui-menu-item value="logout" icon="🚪" danger>Sign Out</ui-menu-item>
              </ui-menu>
              <span id="dropdown-menu-log" style="font-size: 0.8rem; color: var(--docs-text-muted);">Click Options to open dropdown</span>
            </div>
          `,
          setup(preview) {
            const menu = preview.querySelector("ui-menu[trigger]");
            const log = preview.querySelector("#dropdown-menu-log");
            menu.addEventListener("ui-select", (e) => {
              log.textContent = `Dropdown selected: ${e.detail.value}`;
            });
          },
        }),
        codeBlock(`<!-- Inline Action Menu -->
<ui-menu>
  <ui-menu-item value="cut" icon="✂️" shortcut="⌘X">Cut</ui-menu-item>
  <ui-menu-item value="copy" icon="📄" shortcut="⌘C">Copy</ui-menu-item>
  <ui-menu-divider></ui-menu-divider>
  <ui-menu-item value="delete" icon="🗑️" danger>Delete</ui-menu-item>
</ui-menu>

<!-- Dropdown Menu attached to button -->
<ui-button id="btn-options">Options ▾</ui-button>
<ui-menu trigger="#btn-options">
  <ui-menu-item value="profile">Profile</ui-menu-item>
  <ui-menu-item value="logout" danger>Logout</ui-menu-item>
</ui-menu>`),

        subTitle("Properties — ui-menu"),
        propsTable([
          [
            "trigger",
            "string",
            "''",
            "CSS selector of an element whose click toggles the menu; turns the menu into an anchored dropdown (popover) that opens below the trigger",
          ],
          [
            "dropdown",
            "boolean",
            "false",
            "Renders as a dropdown popover even without a trigger (open it with show() / open)",
          ],
          [
            "open",
            "boolean",
            "false",
            "Whether the dropdown is open. Opening focuses the first enabled item",
          ],
          ["(default)", "slot", "—", "<ui-menu-item> and <ui-menu-divider> children"],
          [
            "show(x?, y?)",
            "method",
            "—",
            "Opens as a dropdown; with x/y viewport coordinates it opens at that point, otherwise below the trigger / active element",
          ],
          [
            "close()",
            "method",
            "—",
            "Closes a dropdown menu and returns focus to the trigger (no-op for inline menus)",
          ],
          ["toggle()", "method", "—", "Toggles a dropdown menu"],
          ["::part(panel)", "part", "—", 'The role="menu" panel'],
          [
            "Arrow Up / Down / Home / End",
            "keyboard",
            "—",
            "Move focus between enabled items (wraps). Active while the menu is open",
          ],
          [
            "Enter / Space",
            "keyboard",
            "—",
            "Activate the focused item (emits ui-select, then closes)",
          ],
          ["Escape / Tab / outside pointer-down", "keyboard", "—", "Close the dropdown"],
        ]),

        subTitle("Properties — ui-menu-item"),
        propsTable([
          ["value", "string", "''", "Value emitted on menu item selection"],
          ["icon", "string", "''", "Emoji or glyph shown on the left"],
          [
            "shortcut",
            "string",
            "''",
            "Keyboard shortcut badge on the right (also exposed as aria-keyshortcuts; display only — it does not bind the key)",
          ],
          ["danger", "boolean", "false", "Styles item in semantic red for destructive actions"],
          [
            "disabled",
            "boolean",
            "false",
            "Disables item from selection and keyboard focus (aria-disabled)",
          ],
          [
            "::part(icon | label | shortcut)",
            "part",
            "—",
            'ui-menu-item styling hooks (items get role="menuitem")',
          ],
        ]),

        subTitle("Events"),
        eventsTable([
          [
            "ui-select",
            "UIMenuSelectEvent",
            "{ value: string; item: UIMenuItem }",
            "Fired when a menu item is activated by click or keyboard (dropdown menus close afterwards)",
          ],
          [
            "ui-open",
            "UIMenuOpenEvent",
            "{}",
            "Fired when a dropdown menu opens (not for inline menus)",
          ],
          [
            "ui-close",
            "UIMenuCloseEvent",
            "{}",
            "Fired when a dropdown menu closes (not for inline menus)",
          ],
        ]),
      ];
    },
  },

  // ── List ──────────────────────────────────────────────────────────────────
  {
    id: "list",
    title: "List",
    tag: "ui-list",
    group: "Data",
    description:
      "Data-driven list component featuring sort ordering, single or multi-selection, layout switching (list, grid, auto-fit), client or remote pagination, and virtual scrolling.",
    build() {
      return [
        subTitle("Interactive Data List"),
        demoBlock({
          label: "Selectable, paginated list with badges and metadata",
          html: `
            <ui-list id="demo-data-list" selectable pagination page-size="4"></ui-list>
          `,
          setup(preview) {
            const list = preview.querySelector("#demo-data-list");
            list.data = [
              {
                id: "1",
                title: "Auth Gateway",
                subtitle: "OAuth2 / OpenID Connect provider",
                badge: "Active",
                latency: "4ms",
                version: "v2.4",
              },
              {
                id: "2",
                title: "Payment Processing",
                subtitle: "Stripe webhook receiver & billing engine",
                badge: "Active",
                latency: "12ms",
                version: "v1.8",
              },
              {
                id: "3",
                title: "Image Optimizer",
                subtitle: "WebP / AVIF on-the-fly transcoder",
                badge: "Idle",
                latency: "24ms",
                version: "v3.1",
              },
              {
                id: "4",
                title: "Event Broker",
                subtitle: "Distributed Kafka streaming bridge",
                badge: "Warning",
                latency: "82ms",
                version: "v0.9",
              },
              {
                id: "5",
                title: "Telemetry Ingest",
                subtitle: "OpenTelemetry collector and log scraper",
                badge: "Active",
                latency: "8ms",
                version: "v2.1",
              },
              {
                id: "6",
                title: "Email Dispatcher",
                subtitle: "Transactional email queue worker",
                badge: "Active",
                latency: "15ms",
                version: "v1.2",
              },
            ];
          },
        }),
        codeBlock(
          `const list = document.querySelector('ui-list')
list.data = [
  { id: '1', title: 'Auth Gateway', subtitle: 'OAuth2 provider', badge: 'Active' },
  { id: '2', title: 'Event Broker', subtitle: 'Kafka pipeline', badge: 'Warning' }
]`,
          "js",
        ),

        subTitle("Properties"),
        propsTable([
          [
            "data",
            "T[]",
            "[]",
            "Array of data items to display (generic via UIList<T>). Also accepts a JSON array attribute",
          ],
          [
            "item-key (row-key)",
            "string",
            "'id'",
            "Property used as the stable item key for selection (falls back to the index). row-key is an alias",
          ],
          [
            "selectable",
            "boolean",
            "false",
            "Enables item click selection (checkbox for multiple, radio for single)",
          ],
          ["selection-mode", "'single'|'multiple'", "'multiple'", "Selection mode"],
          [
            "selectedKeys",
            "string[]",
            "[]",
            "JS property: get / set the selected item keys (setting emits ui-selection-change)",
          ],
          ["pagination", "boolean", "false", "Enables pagination controls"],
          ["page", "number", "1", "Current page (1-based)"],
          ["page-size", "number", "10", "Items per page"],
          [
            "pageSizeOptions",
            "number[]",
            "[5, 10, 25, 50]",
            "JS property: options in the page-size selector",
          ],
          ["total", "number", "data.length", "Total item count (set it for remote data)"],
          [
            "remote",
            "boolean",
            "false",
            "Delegates sorting, paging, and infinite scroll to ui-page-request",
          ],
          [
            "fetchPage",
            "(params) => Promise<{ data, total? }>",
            "undefined",
            "JS property: async page loader; alternative to answering ui-page-request via resolve()",
          ],
          [
            "virtual",
            "boolean | VirtualScrollConfig",
            "false",
            "Enables windowed virtual scrolling; active once the data length reaches virtual.threshold (default 100)",
          ],
          ["layout", "'list'|'grid'|'auto-fit'", "'auto-fit'", "List display layout"],
          ["columns", "number", "3", "Column count when layout is grid"],
          [
            "min-item-width",
            "string",
            "'240px'",
            "Minimum item width for the auto-fit layout (CSS length)",
          ],
          ["gap", "string", "''", "Gap between items (CSS length); empty uses the token default"],
          ["size", "'sm'|'md'|'lg'", "'md'", "Density of the list"],
          ["bordered", "boolean", "false", "Draws a border around the list"],
          ["sort-by", "string", "''", "Property to sort by (client-side unless remote)"],
          ["sort-direction", "'asc'|'desc'|null", "null", "Sort direction"],
          ["loading", "boolean", "false", 'Shows the loading overlay (role="status")'],
          [
            "empty-text",
            "string",
            "'No items found'",
            "Text shown when there is no data (or provide the empty slot)",
          ],
          [
            "renderItem",
            "(item, index, selected) => HTMLElement | string",
            "null",
            "JS property: custom item renderer; default items show title/name/label, subtitle/description, badge/status, icon and up to 4 extra properties as pills",
          ],
          [
            "collapsible / collapsed / header-surface",
            "boolean / boolean / string",
            "false / false / ''",
            "Header options shared with other header components (see Header Surfaces)",
          ],
        ]),

        subTitle("Slots, Parts & Methods"),
        propsTable([
          [
            "header / footer / empty",
            "slot",
            "—",
            "Header content, footer content, and empty-state content",
          ],
          [
            "::part(root | header | content | item | item-selected | empty | footer | loading | pagination | pagination-controls | page-size-select | page-first | page-prev | page-next | page-last | page-num)",
            "part",
            "—",
            "Styling hooks",
          ],
          [
            "sort(key, direction?)",
            "method",
            "—",
            "Sort by key; calling it again on the same key cycles asc → desc → unsorted. Emits ui-sort",
          ],
          [
            "getPage(params?)",
            "method",
            "—",
            "Request a page (emits ui-page-request and calls fetchPage if set)",
          ],
          [
            "selectAll() / clearSelection() / toggleItemSelection(item, idx)",
            "method",
            "—",
            "Selection helpers (selectAll is ignored in single mode); each emits ui-selection-change",
          ],
          ["selectedItems", "T[]", "[]", "Read-only getter for the selected items"],
          [
            "Arrow keys / Home / End / Space",
            "keyboard",
            "—",
            "Roving focus across the pagination buttons",
          ],
        ]),

        subTitle("Events"),
        eventsTable([
          [
            "ui-sort",
            "UIListSortEvent<T>",
            "{ sortBy, sortDirection, data }",
            "Fired when sort() changes ordering",
          ],
          [
            "ui-page-change",
            "UIListPageChangeEvent",
            "{ page, pageSize, totalPages, total }",
            "Fired when the active page changes",
          ],
          [
            "ui-page-size-change",
            "UIListPageSizeChangeEvent",
            "{ page, pageSize, totalPages, total }",
            "Fired when items per page changes (resets page to 1)",
          ],
          [
            "ui-page-request",
            "UIListPageRequestEvent<T>",
            "{ page, pageSize, sortBy, sortDirection, reason, append, resolve }",
            "Fired when remote/fetchPage is enabled (or getPage() is called). Call resolve({ data, total })",
          ],
          [
            "ui-selection-change",
            "UIListSelectionChangeEvent<T>",
            "{ selectedKeys, selectedItems, item?, index? }",
            "Fired when item selection changes",
          ],
          [
            "ui-item-click",
            "UIListItemClickEvent<T>",
            "{ item, index, key, selected }",
            "Fired when a list item is clicked",
          ],
          [
            "ui-collapse-change",
            "UICollapseChangeEvent",
            "{ collapsed }",
            "Fired when a collapsible list header is toggled",
          ],
        ]),
      ];
    },
  },

  // ── Dialog ────────────────────────────────────────────────────────────────
  {
    id: "dialog",
    title: "Dialog",
    tag: "ui-dialog",
    group: "Overlays",
    description:
      "Modal dialog surface powered by native <code>&lt;dialog&gt;</code> with backdrop blur, focus trapping, Escape key dismiss, and header surface styling.",
    build() {
      return [
        subTitle("Modal Dialog"),
        demoBlock({
          label: "Click button to open modal dialog",
          html: `
            <ui-button variant="primary" id="btn-open-dialog">Open Confirm Dialog</ui-button>
            <ui-dialog id="demo-modal-dialog" title="Confirm Project Deletion">
              <p style="margin: 0; line-height: 1.6;">Are you sure you want to permanently delete this project? All associated deployments, tokens, and storage buckets will be eradicated.</p>
              <div slot="footer" style="display: flex; justify-content: flex-end; gap: 8px;">
                <ui-button variant="outline" id="btn-dialog-cancel">Cancel</ui-button>
                <ui-button variant="danger" id="btn-dialog-confirm">Delete Project</ui-button>
              </div>
            </ui-dialog>
          `,
          setup(preview) {
            const dialog = preview.querySelector("#demo-modal-dialog");
            preview.querySelector("#btn-open-dialog").addEventListener("click", () => {
              dialog.showModal();
            });
            preview.querySelector("#btn-dialog-cancel").addEventListener("click", () => {
              dialog.close();
            });
            preview.querySelector("#btn-dialog-confirm").addEventListener("click", () => {
              dialog.close();
            });
          },
        }),
        codeBlock(`<ui-dialog title="Confirm Action">
  <p>Are you sure you want to proceed?</p>
  <div slot="footer">
    <ui-button variant="outline">Cancel</ui-button>
    <ui-button variant="danger">Confirm</ui-button>
  </div>
</ui-dialog>

// In JavaScript:
document.querySelector('ui-dialog').showModal()`),

        subTitle("Properties & Methods"),
        propsTable([
          [
            "title",
            "string",
            "''",
            "Dialog header title text (rendered in an <h2>; the dialog is labelled by it unless aria-label / aria-labelledby is set)",
          ],
          [
            "open",
            "boolean",
            "false",
            "Reflects visibility. Setting it opens the dialog as a modal; the open state follows native close (Escape) too",
          ],
          ["aria-label", "string", "null", "Accessible name used instead of the title"],
          [
            "aria-labelledby",
            "string",
            "undefined",
            "ID of an element that labels the dialog (overrides the title reference)",
          ],
          [
            "collapsible",
            "boolean",
            "false",
            "Makes the header a toggle that hides the body (see Header Surfaces)",
          ],
          ["collapsed", "boolean", "false", "Collapsed state of a collapsible dialog"],
          [
            "header-surface",
            "'flat'|'raised'|'sunken'|'banner'|'accent'",
            "''",
            "Header surface styling (see Header Surfaces)",
          ],
          ["(default)", "slot", "—", "Dialog body"],
          ["title", "slot", "—", "Rich title content replacing the title text"],
          ["footer", "slot", "—", "Footer actions"],
          [
            "::part(dialog | header | body | footer | close-btn)",
            "part",
            "—",
            "Styling hooks. The header always includes a ✕ close button",
          ],
          [
            "--ui-dialog-bg / --ui-dialog-color / --ui-dialog-header-bg / --ui-dialog-header-color / --ui-dialog-footer-bg / --ui-dialog-footer-color",
            "css var",
            "token-derived",
            "Surface colour overrides (fall back to --ui-card-* values)",
          ],
          ["showModal()", "method", "—", "Opens the dialog as a modal with backdrop"],
          [
            "show()",
            "method",
            "—",
            "Opens the dialog modelessly (no backdrop, page stays interactive)",
          ],
          ["close()", "method", "—", "Closes the dialog"],
          [
            "Escape / backdrop click / ✕",
            "behaviour",
            "—",
            "Close a modal dialog (a click only counts as a backdrop click if the press also started outside the dialog box)",
          ],
        ]),

        subTitle("Events"),
        eventsTable([
          [
            "ui-open",
            "UIDialogOpenEvent",
            "{ presentation: 'modal' | 'modeless' }",
            "Fired when the dialog opens",
          ],
          ["ui-close", "UIDialogCloseEvent", "{}", "Fired when the dialog closes"],
          [
            "ui-collapse-change",
            "UICollapseChangeEvent",
            "{ collapsed: boolean }",
            "Fired when a collapsible dialog header is toggled",
          ],
        ]),
      ];
    },
  },

  // ── Drawer ────────────────────────────────────────────────────────────────
  {
    id: "drawer",
    title: "Drawer",
    tag: "ui-drawer",
    group: "Overlays",
    description:
      "Off-canvas sliding drawer panel supporting left, right, top, and bottom placements with backdrop dismiss.",
    build() {
      return [
        subTitle("Slide-out Drawer"),
        demoBlock({
          label: "Open slide-out drawer panels from left or right",
          html: `
            <div style="display: flex; gap: 10px;">
              <ui-button variant="primary" id="btn-open-right-drawer">Open Right Drawer</ui-button>
              <ui-button variant="outline" id="btn-open-left-drawer">Open Left Drawer</ui-button>
            </div>
            <ui-drawer id="demo-right-drawer" title="Project Details" placement="right" closable>
              <div style="padding: 16px;">
                <p>Configure project settings, view recent activities, and manage team member access roles.</p>
                <ui-field label="Environment"><ui-input value="production"></ui-input></ui-field>
                <ui-field label="Region"><ui-input value="us-east-1"></ui-input></ui-field>
              </div>
            </ui-drawer>
            <ui-drawer id="demo-left-drawer" title="Navigation Panel" placement="left" closable>
              <div style="padding: 16px;">
                <p>Quick navigation links and workspace switcher.</p>
              </div>
            </ui-drawer>
          `,
          setup(preview) {
            const rightDrawer = preview.querySelector("#demo-right-drawer");
            const leftDrawer = preview.querySelector("#demo-left-drawer");
            preview.querySelector("#btn-open-right-drawer").addEventListener("click", () => {
              rightDrawer.open = true;
            });
            preview.querySelector("#btn-open-left-drawer").addEventListener("click", () => {
              leftDrawer.open = true;
            });
          },
        }),
        codeBlock(`<ui-drawer title="Details" placement="right" closable>
  <div class="content">Drawer content here…</div>
</ui-drawer>

// Open drawer:
document.querySelector('ui-drawer').open = true`),

        subTitle("Properties"),
        propsTable([
          [
            "placement",
            "'left'|'right'|'top'|'bottom'",
            "'right'",
            "Side of the viewport the drawer slides from",
          ],
          ["title", "string", "''", "Drawer header title"],
          ["open", "boolean", "false", "Controls drawer visibility"],
          [
            "closable",
            "boolean",
            "true",
            'Shows close button in header (closable="false" hides it)',
          ],
          [
            "size",
            "'sm'|'md'|'lg'|string",
            "'md'",
            "Panel width (left/right) or height (top/bottom): sm 260px, md 380px, lg 560px, or any CSS length. Exposed as --ui-drawer-size",
          ],
          [
            "collapsible",
            "boolean",
            "false",
            "Makes the header a toggle that hides the body (see Header Surfaces)",
          ],
          ["collapsed", "boolean", "false", "Collapsed state of a collapsible drawer"],
          [
            "header-surface",
            "'flat'|'raised'|'sunken'|'banner'|'accent'",
            "''",
            "Header surface styling (see Header Surfaces)",
          ],
          ["(default)", "slot", "—", "Drawer body"],
          ["title", "slot", "—", "Rich title content replacing the title text"],
          ["footer", "slot", "—", "Footer actions"],
          [
            "::part(backdrop | panel | header | body | footer | close-button)",
            "part",
            "—",
            'Styling hooks (the panel has role="dialog" aria-modal="true")',
          ],
          [
            "show() / close() / toggle()",
            "method",
            "—",
            "Open, close or toggle the drawer. Focus moves into the drawer on open and returns to the previously focused element on close",
          ],
          [
            "Escape / backdrop click / ✕",
            "behaviour",
            "—",
            "Close the drawer. Tab / Shift+Tab are trapped inside the panel while it is open",
          ],
        ]),

        subTitle("Events"),
        eventsTable([
          [
            "ui-open",
            "UIDrawerOpenEvent",
            "{ placement: DrawerPlacement }",
            "Fired when the drawer opens via show() or open = true",
          ],
          [
            "ui-close",
            "UIDrawerCloseEvent",
            "{}",
            "Fired when the drawer closes via close(), Escape, backdrop, or open = false",
          ],
          [
            "ui-collapse-change",
            "UICollapseChangeEvent",
            "{ collapsed: boolean }",
            "Fired when a collapsible drawer header is toggled",
          ],
        ]),
      ];
    },
  },

  // ── Popover ───────────────────────────────────────────────────────────────
  {
    id: "popover",
    title: "Popover",
    tag: "ui-popover",
    group: "Overlays",
    description:
      "Floating anchored panel with light-dismiss, multiple placement anchors, and top-layer animation.",
    build() {
      return [
        subTitle("Anchored Popover"),
        demoBlock({
          label: "Click button to toggle anchored popover",
          html: `
            <ui-button variant="primary" id="btn-toggle-popover">Toggle Info Popover</ui-button>
            <ui-popover id="demo-popover" placement="bottom-start">
              <div style="padding: 12px; max-width: 240px; font-size: 0.85rem;">
                <div style="font-weight: 600; margin-bottom: 4px;">Quick Actions</div>
                <div style="color: var(--docs-text-muted); margin-bottom: 8px;">Floating popover surfaces support rich custom content.</div>
                <ui-button size="sm" variant="accent" style="width: 100%;">View Changelog</ui-button>
              </div>
            </ui-popover>
          `,
          setup(preview) {
            const btn = preview.querySelector("#btn-toggle-popover");
            const popover = preview.querySelector("#demo-popover");
            btn.addEventListener("click", () => {
              popover.toggle(btn);
            });
          },
        }),
        codeBlock(
          `const popover = document.querySelector('ui-popover')
const button = document.querySelector('ui-button')

button.addEventListener('click', () => {
  popover.toggle(button)
})`,
          "js",
        ),

        subTitle("Properties, Slots & Methods"),
        propsTable([
          [
            "placement",
            "'top'|'bottom'|'left'|'right'|...-start|...-end|'center'",
            "'bottom'",
            "Placement position relative to anchor (applied when an anchor element is used)",
          ],
          ["open", "boolean", "false", "Controls visibility state"],
          [
            "offset",
            "number",
            "6",
            "Gap in pixels between anchor and popover surface (anchor elements only, not points)",
          ],
          [
            "trigger",
            "string",
            "''",
            "CSS selector of trigger element to automatically bind clicks",
          ],
          [
            "type",
            "'auto'|'manual'",
            "'auto'",
            "Native popover dismiss behavior: auto = light-dismiss (outside click / Escape), manual = stays open until hide()",
          ],
          ["backdrop", "boolean", "false", "Dims and blurs the page behind the popover"],
          [
            "aria-label",
            "string",
            "null",
            'When set (or aria-labelledby), the surface gets role="region" and this accessible name',
          ],
          [
            "aria-labelledby",
            "string",
            "undefined",
            'ID of the element labelling the surface (role="region")',
          ],
          ["(default)", "slot", "—", "Popover content"],
          [
            "show(anchorOrPoint?)",
            "method",
            "—",
            "Opens the popover, optionally anchored to an element or an { x, y } viewport point",
          ],
          ["hide()", "method", "—", "Closes the popover"],
          ["toggle(anchorOrPoint?)", "method", "—", "Toggles visibility"],
          [
            "anchor(elOrSelector)",
            "method",
            "—",
            "Sets the anchor element (or CSS selector) used by the next show(); returns this",
          ],
          ["isOpen()", "method", "—", "Returns true when the native popover surface is open"],
          [
            "positionAtPoint(x, y, placement?)",
            "method",
            "—",
            "Positions the open surface at viewport coordinates, clamped to the viewport",
          ],
          [
            "positionAtElement(el)",
            "method",
            "—",
            "Positions the open surface relative to an element using placement and offset",
          ],
          ["surface", "CSS part", "—", "The popover panel, styleable via ::part(surface)"],
          [
            "--ui-popover-bg, --ui-popover-border, --ui-popover-radius, --ui-popover-color, --ui-popover-shadow",
            "CSS vars",
            "—",
            "Override panel background, border, radius, text colour and shadow (fall back to --ui-menu-* values)",
          ],
        ]),

        subTitle("Events"),
        eventsTable([
          [
            "ui-open",
            "UIPopoverOpenEvent",
            "{ placement: PopoverPlacement }",
            "Fired when the popover opens",
          ],
          ["ui-close", "UIPopoverCloseEvent", "{}", "Fired when the popover closes"],
        ]),
      ];
    },
  },

  // ── Context Menu ──────────────────────────────────────────────────────────
  {
    id: "context-menu",
    title: "Context Menu",
    tag: "ui-context-menu",
    group: "Overlays",
    description:
      "Custom right-click context menu bound to any DOM target element via CSS selector or element reference.",
    build() {
      return [
        subTitle("Right-Click Trigger Zone"),
        demoBlock({
          label: "Right-click inside the dashed box below",
          html: `
            <div id="context-target-box" style="padding: 28px; border: 2px dashed var(--docs-border); border-radius: 10px; text-align: center; background: var(--docs-card-bg); user-select: none; cursor: context-menu;">
              <span style="font-size: 1.4rem;">🖱️</span>
              <div style="font-weight: 600; margin-top: 6px;">Right-click anywhere inside this container</div>
              <div style="font-size: 0.75rem; color: var(--docs-text-muted);">A custom context menu will appear at your cursor position</div>
            </div>
            <div id="context-selection-log" style="margin-top: 8px; font-size: 0.8rem; color: var(--docs-text-muted);">Right-click box to open menu</div>
            <ui-context-menu target="#context-target-box">
              <ui-menu-item value="inspect" icon="🔍">Inspect Node</ui-menu-item>
              <ui-menu-item value="clone" icon="📋">Clone Configuration</ui-menu-item>
              <ui-menu-divider></ui-menu-divider>
              <ui-menu-item value="restart" icon="🔄">Restart Service</ui-menu-item>
              <ui-menu-item value="terminate" icon="🛑" danger>Terminate</ui-menu-item>
            </ui-context-menu>
          `,
          setup(preview) {
            const menu = preview.querySelector("ui-context-menu");
            const log = preview.querySelector("#context-selection-log");
            menu.addEventListener("ui-select", (e) => {
              log.textContent = `Executed context action: ${e.detail.value}`;
            });
          },
        }),
        codeBlock(`<div id="target-element">Right-click here</div>

<ui-context-menu target="#target-element">
  <ui-menu-item value="edit" icon="✏️">Edit</ui-menu-item>
  <ui-menu-item value="clone" icon="📋">Clone</ui-menu-item>
  <ui-menu-divider></ui-menu-divider>
  <ui-menu-item value="delete" icon="🗑️" danger>Delete</ui-menu-item>
</ui-context-menu>`),

        subTitle("Properties"),
        propsTable([
          [
            "target",
            "string",
            "''",
            "CSS selector of the element(s) whose native contextmenu event is intercepted (also matches elements added later). Only a selector string is supported, not an element reference — use showAt() for programmatic placement",
          ],
          ["open", "boolean", "false", "Visibility state of the context menu"],
          [
            "disabled",
            "boolean",
            "false",
            "Disables context menu interception (showAt() is a no-op while disabled)",
          ],
          ["(default)", "slot", "—", "<ui-menu-item> and <ui-menu-divider> children"],
          ["::part(panel)", "part", "—", "The menu panel"],
          [
            "showAt(x, y)",
            "method",
            "—",
            "Opens the menu at viewport coordinates (clamped to the viewport) and emits ui-open",
          ],
          ["close()", "method", "—", "Closes the menu"],
          ["isOpen()", "method", "—", "Returns true while the menu is visible"],
          ["Arrow Up / Down / Home / End", "keyboard", "—", "Move focus between enabled items"],
          ["Enter / Space", "keyboard", "—", "Activate the focused item (emits ui-select)"],
          ["Escape / Tab / outside click", "keyboard", "—", "Close the menu"],
        ]),

        subTitle("Events"),
        eventsTable([
          [
            "ui-open",
            "UIContextMenuOpenEvent",
            "{ x: number; y: number }",
            "Fired when the context menu opens at pointer coordinates",
          ],
          ["ui-close", "UIContextMenuCloseEvent", "{}", "Fired when the context menu closes"],
          [
            "ui-select",
            "UIMenuSelectEvent",
            "{ value: string; item: UIMenuItem }",
            "Fired when a menu item is selected",
          ],
        ]),
      ];
    },
  },
];

// ── Public API ──────────────────────────────────────────────────────────────

export { SECTIONS };

/** Ensure a toast container exists (some demos push toasts into it). */
export function ensureToastContainer() {
  if (!document.getElementById("docs-toast-container")) {
    const toastContainer = document.createElement("ui-toast-container");
    toastContainer.id = "docs-toast-container";
    toastContainer.setAttribute("placement", "bottom-right");
    document.body.appendChild(toastContainer);
  }
}

/** Build the DOM for one component section, or `null` for an unknown id. */
export function buildSection(id) {
  const def = SECTIONS.find((s) => s.id === id);
  if (!def) return null;
  ensureToastContainer();
  return section({ ...def, children: def.build() });
}
