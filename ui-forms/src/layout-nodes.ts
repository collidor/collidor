import { html, nothing } from "lit";
import { live } from "lit/directives/live.js";
import { styleMap } from "lit/directives/style-map.js";
import type { UIStepperChangeEvent, UITabsChangeEvent } from "@collidor/ui";
import type { StructFormHost } from "./host.ts";

/** Renders one child of a layout container; `cell` is the grid cell it sits in, if any. */
export type RenderNode = (node: any, cell?: Record<string, string>, inGrid?: boolean) => unknown;

/** Renders the keyed children of a container. */
export type RenderChildren = (
  children: any[],
  cellOf?: (child: any) => Record<string, string> | undefined,
  inGrid?: boolean,
) => unknown;

/**
 * Layout containers: row, grid, section, accordion, split, steps / wizard and tabs. Where a
 * child goes is up to the container; what a child is, is up to `renderNode` / `renderChildren`.
 */
export class LayoutNodes {
  #host: StructFormHost;
  #renderNode: RenderNode;
  #renderChildren: RenderChildren;

  constructor(host: StructFormHost, renderNode: RenderNode, renderChildren: RenderChildren) {
    this.#host = host;
    this.#renderNode = renderNode;
    this.#renderChildren = renderChildren;
  }

  /** `grid-column` for a child: the grid's `spans` (keyed by child key), else the field's own colSpan. */
  #cellOf(
    child: any,
    spans: Record<string, number | string> | undefined,
  ): Record<string, string> | undefined {
    const span = spans?.[child?.key] ?? (child?.kind === "field" ? child.colSpan : undefined);
    if (span === undefined || span === null || span === "") return undefined;
    const text = String(span).trim();
    return { "grid-column": /^\d+$/.test(text) ? `span ${text}` : text };
  }

  /** `grid-template-columns`: a count (3 or "3"), or any template ("1fr 2fr", "repeat(...)"). */
  #columnsOf(columns: unknown): string {
    if (columns === undefined || columns === null || columns === "")
      return "repeat(2, minmax(0, 1fr))";
    const text = String(columns).trim();
    return /^\d+$/.test(text) ? `repeat(${text}, minmax(0, 1fr))` : text;
  }

  #panelTitle(panel: any): string {
    return panel.options?.title || panel.options?.label || panel.label || panel.key;
  }

  render(node: any): unknown {
    const layoutKind = node.layoutKind;
    const options = node.options || {};
    const children = Array.isArray(node.children) ? node.children : [];

    switch (layoutKind) {
      case "row":
        return html`
          <div
            class="form-row"
            style=${styleMap({
              ...(options.gap ? { gap: String(options.gap) } : {}),
              ...(options.align ? { "align-items": String(options.align) } : {}),
            })}
          >
            ${this.#renderChildren(children)}
          </div>
        `;
      case "grid":
        return html`
          <div
            class="form-grid"
            style=${styleMap({
              "grid-template-columns": this.#columnsOf(options.columns),
              ...(options.gap ? { gap: String(options.gap) } : {}),
              ...(options.align ? { "align-items": String(options.align) } : {}),
            })}
          >
            ${this.#renderChildren(children, (child) => this.#cellOf(child, options.spans), true)}
          </div>
        `;
      case "section": {
        const title = options.title || options.label;
        return html`
          <div class="form-section">
            ${title ? html`<h4 class="form-section-title">${title}</h4>` : nothing}
            ${options.description ? html`<p class="form-section-desc">${options.description}</p>` : nothing}
            <div class="form-section-body">
              ${this.#renderChildren(children)}
            </div>
          </div>
        `;
      }
      case "accordion": {
        const containerId = node.id ?? node.path ?? node.key;
        return html`
          <ui-accordion class="form-accordion" multiple>
            ${children.map((panel: any) => {
              // The controller owns which panels are open, so it survives any re-render.
              const open = Boolean(this.#host.session?.isOpen(containerId, panel.key));
              const body = panel.kind === "layout" ? (panel.children ?? []) : [panel];
              return html`
                <ui-accordion-item
                  data-panel=${panel.key}
                  title=${this.#panelTitle(panel)}
                  .open=${live(open)}
                  @ui-toggle=${(e: CustomEvent<{ open: boolean }>) => {
                    e.stopPropagation();
                    if (e.target !== e.currentTarget) return;
                    this.#host.session?.setOpen(containerId, panel.key, e.detail.open);
                  }}
                >
                  <div class="form-accordion-body">
                    ${
                      panel.kind === "layout" && panel.options?.description
                        ? html`<p class="form-section-desc">
                            ${panel.options.description}
                          </p>`
                        : nothing
                    }
                    ${this.#renderChildren(body)}
                  </div>
                </ui-accordion-item>
              `;
            })}
          </ui-accordion>
        `;
      }
      case "split": {
        const vertical = options.orientation === "vertical";
        const ratio: unknown[] = Array.isArray(options.ratio) ? options.ratio : [];
        return html`
          <div
            class="form-split ${vertical ? "vertical" : "horizontal"}"
            style=${styleMap(options.gap ? { gap: String(options.gap) } : {})}
          >
            ${children.map((pane: any, index: number) => {
              // `flex: <ratio> 1 0` splits the free width in proportion to the ratio. A stacked
              // split has no height to share out, so its panes just follow each other.
              const share = Number(ratio[index]);
              const flex =
                !vertical && Number.isFinite(share) && share > 0
                  ? `${share} 1 0%`
                  : vertical
                    ? ""
                    : "1 1 0%";
              return html`<div
                class="form-split-pane"
                data-pane=${pane.key}
                style=${styleMap(flex ? { flex } : {})}
              >
                ${this.#renderNode(pane)}
              </div>`;
            })}
          </div>
        `;
      }
      case "steps":
      case "wizard": {
        const containerKey = node.id ?? node.path ?? node.key;
        const stepIndex = this.#host.session?.getStep(containerKey) ?? 0;
        const stepsList = children;
        const currentStep = stepsList[stepIndex] || stepsList[0];
        const isFirst = stepIndex === 0;
        const isLast = stepIndex === stepsList.length - 1;

        return html`
          <div class="form-steps-container">
            <ui-stepper
              .activeStep=${live(stepIndex)}
              @ui-change=${(e: UIStepperChangeEvent) => {
                e.stopPropagation();
                this.#host.session?.setStep(e.detail.activeStep, containerKey);
              }}
            >
              ${stepsList.map((stepNode: any, idx: number) => {
                const stepTitle =
                  stepNode.options?.title || stepNode.label || stepNode.key || `Step ${idx + 1}`;
                const stepDesc = stepNode.options?.description || "";
                return html`
                  <ui-step
                    .step=${idx + 1}
                    .label=${stepTitle}
                    .description=${stepDesc}
                    ?active=${idx === stepIndex}
                    ?completed=${idx < stepIndex}
                  ></ui-step>
                `;
              })}
            </ui-stepper>

            <div class="form-step-content">
              ${
                this.#host.session?.getStepErrors(containerKey).length
                  ? html`
                      <ui-alert
                        variant="danger"
                        title="Validation Required"
                        class="step-alert"
                      >
                        Please correct the issue(s) before proceeding:
                        <ul class="step-error-list">
                          ${this.#host.session?.getStepErrors(containerKey).map((err: string) => html`<li>${err}</li>`)}
                        </ul>
                      </ui-alert>
                    `
                  : nothing
              }
              ${currentStep ? this.#renderNode(currentStep) : nothing}
            </div>

            <div class="form-step-actions">
              <ui-button
                variant="secondary"
                size="md"
                class="btn-step-back"
                ?disabled=${isFirst}
                @click=${() => this.#host.session?.prevStep(containerKey)}
              >
                ← Back
              </ui-button>

              ${
                isLast
                  ? html`
                      <ui-button
                        type="submit"
                        variant="primary"
                        size="md"
                        class="btn-submit"
                      >
                        ${this.#host.element.submitLabel || "Submit"}
                      </ui-button>
                    `
                  : html`
                      <ui-button
                        variant="primary"
                        size="md"
                        class="btn-step-next"
                        @click=${() => this.#host.session?.nextStep(containerKey)}
                      >
                        Next Step →
                      </ui-button>
                    `
              }
            </div>
          </div>
        `;
      }
      case "tabs": {
        const containerKey = node.id ?? node.path ?? node.key;
        const tabKey = this.#host.session?.getTab(containerKey) ?? children[0]?.key ?? "";
        const activeChild = children.find((c: any) => c.key === tabKey) || children[0];

        return html`
          <div class="form-tabs-container">
            <ui-tabs
              .value=${live(activeChild?.key || "")}
              @ui-change=${(e: UITabsChangeEvent) => {
                e.stopPropagation();
                this.#host.session?.setTab(containerKey, e.detail.value);
              }}
            >
              ${children.map((tabNode: any) => {
                const title = this.#panelTitle(tabNode);
                const isActive = tabNode.key === activeChild?.key;
                return html`
                  <ui-tab .value=${tabNode.key} ?active=${isActive}>
                    ${title}
                  </ui-tab>
                `;
              })}
            </ui-tabs>
            <div class="form-tab-body">
              ${activeChild ? this.#renderNode(activeChild) : nothing}
            </div>
          </div>
        `;
      }
      default:
        return html`
          <div class="form-layout-container layout-${layoutKind}">
            ${this.#renderChildren(children)}
          </div>
        `;
    }
  }
}
