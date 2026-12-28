/** Light-DOM styles of <ui-struct-form>, adopted once per document by the element. */
export const STRUCT_FORM_LIGHT_STYLES = /*css*/ `
ui-struct-form {
  display: block;
  box-sizing: border-box;
  font-family: var(--ui-font-family, ui-sans-serif, system-ui);
  width: 100%;
}

ui-struct-form[hidden] {
  display: none !important;
}

ui-struct-form .struct-form-root {
  position: relative;
  display: flex;
  flex-direction: column;
  gap: var(--ui-space-sm, 1em);
  box-sizing: border-box;
  background: var(--ui-card-bg, var(--ui-color-surface-elevated, oklch(0.22 0.025 260)));
  color: var(--ui-card-color, var(--ui-color-text, oklch(0.96 0.01 260)));
  border: none;
  border-radius: var(--ui-radius-md, 0.236em);
  padding: 0;
  overflow: hidden;
}

ui-struct-form .struct-form-root.bordered {
  border: 1px solid var(--ui-color-border-subtle, oklch(0.32 0.03 260 / 0.7));
  padding: var(--ui-space-sm, 1em);
}

/* Top Indeterminate Loader Bar */
ui-struct-form .form-loader-bar {
  position: absolute;
  top: 0;
  left: 0;
  right: 0;
  height: 3px;
  background: color-mix(in oklch, var(--ui-color-primary, oklch(0.65 0.19 230)) 20%, transparent);
  overflow: hidden;
  z-index: 20;
  pointer-events: none;
}

ui-struct-form .form-loader-bar-indicator {
  position: absolute;
  top: 0;
  bottom: 0;
  left: 0;
  background: var(--ui-color-primary, oklch(0.65 0.19 230));
  width: 40%;
  animation: ui-form-indeterminate-bar 1.2s cubic-bezier(0.4, 0, 0.2, 1) infinite;
}

@keyframes ui-form-indeterminate-bar {
  0% {
    left: -40%;
    width: 40%;
  }
  50% {
    left: 30%;
    width: 50%;
  }
  100% {
    left: 100%;
    width: 40%;
  }
}

@media (prefers-reduced-motion: reduce) {
  ui-struct-form .form-loader-bar-indicator {
    animation-duration: 2s;
  }
}

ui-struct-form .form-fields-container.layout-stacked {
  display: flex;
  flex-direction: column;
  gap: var(--ui-space-xs, 0.618em);
}

ui-struct-form .form-fields-container.layout-grid {
  display: grid;
  grid-template-columns: repeat(auto-fit, minmax(220px, 1fr));
  gap: var(--ui-space-xs, 0.618em);
}

ui-struct-form .struct-form-root.dense .form-fields-container.layout-stacked,
ui-struct-form .struct-form-root.dense .form-fields-container.layout-grid {
  gap: var(--ui-space-3xs, 0.236em);
}

/* Layout Containers */
ui-struct-form .form-row {
  display: flex;
  flex-direction: row;
  flex-wrap: wrap;
  gap: var(--ui-space-sm, 1em);
  align-items: flex-start;
  width: 100%;
}

ui-struct-form .form-row > * {
  flex: 1 1 200px;
}

ui-struct-form .form-grid {
  display: grid;
  gap: var(--ui-space-sm, 1em);
  width: 100%;
}

ui-struct-form .form-cell {
  min-width: 0;
  box-sizing: border-box;
}

ui-struct-form .form-split {
  display: flex;
  flex-direction: row;
  gap: var(--ui-space-sm, 1em);
  width: 100%;
  align-items: flex-start;
}

ui-struct-form .form-split.vertical {
  flex-direction: column;
  align-items: stretch;
}

ui-struct-form .form-split-pane {
  min-width: 0;
  box-sizing: border-box;
}

ui-struct-form .form-accordion {
  width: 100%;
}

ui-struct-form .form-accordion-body {
  display: flex;
  flex-direction: column;
  gap: var(--ui-space-xs, 0.618em);
  color: var(--ui-color-text, oklch(0.96 0.01 260));
}

ui-struct-form .form-table-title-group .required-star {
  color: var(--ui-color-danger, oklch(0.65 0.22 25));
}

ui-struct-form .form-section {
  display: flex;
  flex-direction: column;
  gap: var(--ui-space-xs, 0.618em);
  padding: var(--ui-space-sm, 1em);
  border: 1px solid var(--ui-color-border-subtle, oklch(0.32 0.03 260 / 0.7));
  border-radius: var(--ui-radius-md, 0.236em);
  background: var(--ui-color-surface, oklch(0.20 0.02 260));
  width: 100%;
  box-sizing: border-box;
}

ui-struct-form .form-section-title {
  margin: 0;
  font-size: 0.95rem;
  font-weight: 600;
  color: var(--ui-color-text, oklch(0.96 0.01 260));
}

ui-struct-form .form-section-desc {
  margin: 0;
  font-size: 0.8rem;
  color: var(--ui-color-text-muted, oklch(0.70 0.02 260));
}

ui-struct-form .form-section-body {
  display: flex;
  flex-direction: column;
  gap: var(--ui-space-xs, 0.618em);
}

/* Multi-Step Wizard */
ui-struct-form .form-steps-container {
  display: flex;
  flex-direction: column;
  gap: var(--ui-space-sm, 1em);
  width: 100%;
}

ui-struct-form .form-stepper-nav {
  width: 100%;
  border-bottom: 1px solid var(--ui-color-border-subtle, oklch(0.32 0.03 260 / 0.7));
  padding-bottom: var(--ui-space-sm, 1em);
  margin-bottom: var(--ui-space-2xs, 0.382em);
}

ui-struct-form .stepper-list {
  display: flex;
  align-items: center;
  justify-content: space-between;
  list-style: none;
  padding: 0;
  margin: 0;
  width: 100%;
  gap: var(--ui-space-xs, 0.618em);
}

ui-struct-form .stepper-item {
  display: flex;
  align-items: center;
  gap: var(--ui-space-2xs, 0.382em);
  cursor: pointer;
  user-select: none;
  opacity: 0.6;
  transition: opacity 0.2s;
  flex: 1;
}

ui-struct-form .stepper-item:hover {
  opacity: 0.95;
}

ui-struct-form .stepper-item.active {
  opacity: 1;
  font-weight: 600;
}

ui-struct-form .stepper-item.completed {
  opacity: 0.85;
}

ui-struct-form .step-badge {
  display: flex;
  align-items: center;
  justify-content: center;
  width: 26px;
  height: 26px;
  border-radius: 50%;
  background: var(--ui-color-surface-elevated, oklch(0.25 0.03 260));
  border: 2px solid var(--ui-color-border-subtle, oklch(0.35 0.03 260));
  font-size: 0.75rem;
  font-weight: 700;
  color: var(--ui-color-text-muted, oklch(0.70 0.02 260));
  transition: all 0.2s;
  flex-shrink: 0;
}

ui-struct-form .stepper-item.active .step-badge {
  background: var(--ui-color-primary, oklch(0.65 0.20 260));
  border-color: var(--ui-color-primary, oklch(0.65 0.20 260));
  color: white;
  box-shadow: 0 0 10px color-mix(in oklch, var(--ui-color-primary, oklch(0.65 0.20 260)) 50%, transparent);
}

ui-struct-form .stepper-item.completed .step-badge {
  background: var(--ui-color-success, oklch(0.65 0.18 150));
  border-color: var(--ui-color-success, oklch(0.65 0.18 150));
  color: white;
}

ui-struct-form .step-label {
  font-size: 0.85rem;
  color: var(--ui-color-text, oklch(0.96 0.01 260));
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
}

ui-struct-form .form-step-content {
  display: flex;
  flex-direction: column;
  gap: var(--ui-space-sm, 1em);
  width: 100%;
}

ui-struct-form .form-step-actions {
  display: flex;
  align-items: center;
  justify-content: space-between;
  margin-top: var(--ui-space-sm, 1em);
  padding-top: var(--ui-space-sm, 1em);
  border-top: 1px solid var(--ui-color-border-subtle, oklch(0.32 0.03 260 / 0.7));
}

ui-struct-form .step-alert {
  margin-bottom: var(--ui-space-xs, 0.618em);
}

ui-struct-form .step-error-list {
  margin: 0.382em 0 0 1.236em;
  padding: 0;
  font-size: 0.82rem;
  line-height: 1.4;
}

/* Tabs Container */
ui-struct-form .form-tabs-container {
  display: flex;
  flex-direction: column;
  gap: var(--ui-space-sm, 1em);
  width: 100%;
}

ui-struct-form .form-tabs-header {
  display: flex;
  gap: 4px;
  border-bottom: 1px solid var(--ui-color-border-subtle, oklch(0.32 0.03 260 / 0.7));
}

ui-struct-form .form-tab-btn {
  padding: 8px 16px;
  background: transparent;
  border: none;
  border-bottom: 2px solid transparent;
  color: var(--ui-color-text-muted, oklch(0.70 0.02 260));
  font-size: 0.85rem;
  font-weight: 500;
  cursor: pointer;
  transition: all 0.15s;
}

ui-struct-form .form-tab-btn:hover {
  color: var(--ui-color-text, oklch(0.96 0.01 260));
}

ui-struct-form .form-tab-btn.active {
  color: var(--ui-color-primary, oklch(0.65 0.20 260));
  border-bottom-color: var(--ui-color-primary, oklch(0.65 0.20 260));
  font-weight: 600;
}

ui-struct-form .form-tab-body {
  padding: var(--ui-space-2xs, 0.382em) 0;
}

/* UI-Only Nodes */
ui-struct-form .form-heading {
  margin: var(--ui-space-2xs, 0.382em) 0 0 0;
  font-weight: 700;
  color: var(--ui-color-text, oklch(0.96 0.01 260));
}

ui-struct-form .form-text {
  margin: 0;
  font-size: 0.875rem;
  color: var(--ui-color-text-muted, oklch(0.70 0.02 260));
}

ui-struct-form .form-divider {
  border: none;
  border-top: 1px solid var(--ui-color-border-subtle, oklch(0.32 0.03 260 / 0.7));
  margin: var(--ui-space-xs, 0.618em) 0;
  width: 100%;
}

ui-struct-form .form-spacer {
  width: 100%;
}

ui-struct-form .form-alert {
  margin-block-end: var(--ui-space-xs, 0.618em);
  width: 100%;
}

ui-struct-form .form-button-container {
  display: flex;
  align-items: center;
  margin: var(--ui-space-2xs, 0.382em) 0;
}

ui-struct-form .form-computed-box {
  display: flex;
  align-items: center;
  justify-content: space-between;
  padding: var(--ui-space-2xs, 0.382em) var(--ui-space-xs, 0.618em);
  background: var(--ui-color-surface-elevated, oklch(0.25 0.03 260));
  border: 1px dashed var(--ui-color-border-subtle, oklch(0.35 0.03 260));
  border-radius: var(--ui-radius-sm, 0.146em);
  font-size: 0.85rem;
  width: 100%;
  box-sizing: border-box;
}

ui-struct-form .form-computed-box .computed-label {
  font-weight: 600;
  color: var(--ui-color-text-muted, oklch(0.70 0.02 260));
}

ui-struct-form .form-computed-box .computed-val {
  font-family: var(--ui-font-family-mono, monospace);
  font-weight: 700;
  color: var(--ui-color-accent, oklch(0.8 0.15 150));
}

/* Table Widget using <ui-table> */
ui-struct-form .form-table-wrapper {
  display: flex;
  flex-direction: column;
  gap: var(--ui-space-3xs, 0.236em);
  width: 100%;
  box-sizing: border-box;
  margin-block-end: var(--ui-space-xs, 0.618em);
}

ui-struct-form .form-table-header-row {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: var(--ui-space-xs, 0.618em);
  margin-bottom: var(--ui-space-4xs, 0.146em);
}

ui-struct-form .form-table-title-group {
  display: flex;
  flex-direction: column;
  gap: 2px;
}

ui-struct-form .form-table-title {
  font-size: 0.75rem;
  font-weight: 600;
  color: var(--ui-color-text-muted, oklch(0.70 0.02 260));
  letter-spacing: 0.02em;
  text-transform: uppercase;
}

ui-struct-form .form-table-desc {
  font-size: 0.75rem;
  color: var(--ui-color-text-muted, oklch(0.60 0.02 260));
}

ui-struct-form .form-table-wrapper ui-table {
  width: 100%;
  min-height: 140px;
}

ui-struct-form .form-table-wrapper.invalid {
  outline: 1px solid var(--ui-color-danger, oklch(0.65 0.22 25));
  outline-offset: 2px;
  border-radius: var(--ui-radius-sm, 0.146em);
}

ui-struct-form .table-errors {
  margin: var(--ui-space-3xs, 0.236em) 0 0;
  padding: 0 0 0 1.236em;
  font-size: 0.8rem;
  color: var(--ui-color-danger, oklch(0.65 0.22 25));
}

ui-struct-form .table-foot-aggregations {
  display: flex;
  align-items: center;
  justify-content: flex-end;
  padding: var(--ui-space-3xs, 0.236em) var(--ui-space-xs, 0.618em);
  background: var(--ui-color-surface-elevated, oklch(0.21 0.02 260));
  border: 1px solid var(--ui-color-border-subtle, oklch(0.32 0.03 260 / 0.7));
  border-radius: var(--ui-radius-sm, 0.146em);
}

ui-struct-form .aggregations-list {
  display: flex;
  align-items: center;
  gap: var(--ui-space-sm, 1em);
}

ui-struct-form .aggregation-badge {
  font-size: 0.8rem;
  color: var(--ui-color-text, oklch(0.90 0.01 260));
}

ui-struct-form .aggregation-badge strong {
  color: var(--ui-color-text-muted, oklch(0.70 0.02 260));
}

ui-struct-form .subform-dialog-body {
  padding: var(--ui-space-xs, 0.618em);
  width: 100%;
  box-sizing: border-box;
}

ui-struct-form .subform-instance {
  width: 100%;
}

/* Tags Widget */
ui-struct-form .form-tags-wrapper {
  display: flex;
  flex-direction: column;
  gap: var(--ui-space-3xs, 0.236em);
  width: 100%;
}

ui-struct-form .tags-container {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: var(--ui-space-3xs, 0.236em);
  padding: var(--ui-space-3xs, 0.236em) var(--ui-space-2xs, 0.382em);
  background: var(--ui-color-surface-elevated, oklch(0.22 0.025 260));
  border: 1px solid var(--ui-color-border-subtle, oklch(0.35 0.03 260 / 0.7));
  border-radius: var(--ui-radius-sm, 0.146em);
  min-height: 36px;
  box-sizing: border-box;
}

ui-struct-form .tags-container:focus-within {
  border-color: var(--ui-color-primary, oklch(0.65 0.20 260));
  box-shadow:
    0 0 0 1px var(--ui-color-primary, oklch(0.65 0.20 260)),
    0 0 0 4px var(--ui-color-focus-ring, oklch(0.65 0.19 230 / 0.5));
}

ui-struct-form .tags-container.invalid {
  border-color: var(--ui-color-danger, oklch(0.65 0.22 25));
}

ui-struct-form .tags-container.invalid:focus-within {
  border-color: var(--ui-color-danger, oklch(0.65 0.22 25));
  box-shadow: 0 0 0 1px var(--ui-color-danger, oklch(0.65 0.22 25));
  outline: 2px solid var(--ui-color-primary, oklch(0.65 0.19 230));
  outline-offset: 2px;
}

ui-struct-form .tag-chip {
  display: inline-flex;
  align-items: center;
  gap: 4px;
  padding: 2px 8px;
  background: color-mix(in oklch, var(--ui-color-primary, oklch(0.65 0.20 260)) 25%, var(--ui-color-surface, oklch(0.20 0.02 260)));
  border: 1px solid color-mix(in oklch, var(--ui-color-primary, oklch(0.65 0.20 260)) 45%, transparent);
  border-radius: 999px;
  font-size: 0.75rem;
  color: var(--ui-color-text, oklch(0.96 0.01 260));
}

ui-struct-form .tag-del-btn {
  background: transparent;
  border: none;
  color: var(--ui-color-text-muted, oklch(0.70 0.02 260));
  cursor: pointer;
  padding: 0;
  font-size: 0.75rem;
  line-height: 1;
}

ui-struct-form .tag-del-btn:hover {
  color: var(--ui-color-danger, oklch(0.65 0.22 25));
}

ui-struct-form .tag-input {
  flex: 1 1 120px;
  border: none;
  background: transparent;
  color: var(--ui-color-text, oklch(0.96 0.01 260));
  font-size: 0.85rem;
  padding: 4px;
}

ui-struct-form .tag-input:focus {
  outline: none;
}

ui-struct-form .form-textarea {
  width: 100%;
  box-sizing: border-box;
  padding: 0.5em 0.75em;
  background: var(--ui-color-surface-elevated, oklch(0.22 0.025 260));
  border: 1px solid var(--ui-color-border-subtle, oklch(0.35 0.03 260 / 0.7));
  border-radius: var(--ui-radius-sm, 0.146em);
  color: var(--ui-color-text, oklch(0.96 0.01 260));
  font-family: inherit;
  font-size: 0.875rem;
  resize: vertical;
}

ui-struct-form .form-textarea:focus {
  outline: none;
  border-color: var(--ui-color-primary, oklch(0.65 0.20 260));
  box-shadow:
    0 0 0 1px var(--ui-color-primary, oklch(0.65 0.20 260)),
    0 0 0 4px var(--ui-color-focus-ring, oklch(0.65 0.19 230 / 0.5));
}

ui-struct-form .form-textarea.form-code {
  font-family: var(--ui-font-family-mono, ui-monospace, SFMono-Regular, Menlo, monospace);
  font-size: 0.8rem;
  tab-size: 2;
  white-space: pre;
}

ui-struct-form .form-check,
ui-struct-form .form-radio {
  display: inline-flex;
  align-items: center;
  gap: var(--ui-space-2xs, 0.382em);
  font-size: 0.875rem;
  cursor: pointer;
}

ui-struct-form .form-radio-group {
  display: flex;
  flex-direction: column;
  gap: var(--ui-space-3xs, 0.236em);
  border: none;
  margin: 0;
  padding: 0;
  min-width: 0;
}

ui-struct-form .form-radio-group.horizontal {
  flex-direction: row;
  flex-wrap: wrap;
  gap: var(--ui-space-sm, 1em);
}

ui-struct-form .form-radio-group.invalid {
  outline: 1px solid var(--ui-color-danger, oklch(0.65 0.22 25));
  outline-offset: 2px;
}

ui-struct-form .form-file {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: var(--ui-space-2xs, 0.382em);
  font-size: 0.85rem;
}

ui-struct-form .form-file-name {
  font-weight: 600;
}

ui-struct-form .form-keyvalue {
  display: flex;
  flex-direction: column;
  gap: var(--ui-space-2xs, 0.382em);
  width: 100%;
}

ui-struct-form .kv-row {
  display: grid;
  grid-template-columns: minmax(0, 1fr) minmax(0, 2fr) auto;
  gap: var(--ui-space-2xs, 0.382em);
  align-items: start;
}

ui-struct-form .kv-row-message {
  grid-column: 1 / -1;
  font-size: 0.75rem;
  color: var(--ui-color-danger, oklch(0.65 0.22 25));
}

ui-struct-form .kv-remove,
ui-struct-form .btn-record-remove {
  background: transparent;
  border: none;
  cursor: pointer;
  padding: 0.4em 0.6em;
  color: var(--ui-color-danger, oklch(0.65 0.22 25));
}

ui-struct-form .form-record-list {
  display: flex;
  flex-direction: column;
  gap: var(--ui-space-xs, 0.618em);
  width: 100%;
}

ui-struct-form .form-record-card {
  display: flex;
  flex-direction: column;
  gap: var(--ui-space-2xs, 0.382em);
  padding: var(--ui-space-xs, 0.618em);
  border: 1px solid var(--ui-color-border-subtle, oklch(0.32 0.03 260 / 0.7));
  border-radius: var(--ui-radius-sm, 0.146em);
}

ui-struct-form .form-record-head {
  display: flex;
  align-items: center;
  justify-content: space-between;
  font-size: 0.75rem;
  font-weight: 600;
  color: var(--ui-color-text-muted, oklch(0.70 0.02 260));
}

ui-struct-form .form-list-wrapper {
  display: flex;
  flex-direction: column;
  gap: var(--ui-space-3xs, 0.236em);
  width: 100%;
}

ui-struct-form .form-textarea.invalid {
  border-color: var(--ui-color-danger, oklch(0.65 0.22 25));
}

ui-struct-form .form-textarea.invalid:focus {
  border-color: var(--ui-color-danger, oklch(0.65 0.22 25));
  box-shadow: 0 0 0 1px var(--ui-color-danger, oklch(0.65 0.22 25));
  outline: 2px solid var(--ui-color-primary, oklch(0.65 0.19 230));
  outline-offset: 2px;
}

ui-struct-form .form-actions {
  display: flex;
  align-items: center;
  justify-content: flex-end;
  gap: var(--ui-space-xs, 0.618em);
  margin-top: var(--ui-space-xs, 0.618em);
}
`;
