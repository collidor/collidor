import { html, nothing } from "lit";
import { styleMap } from "lit/directives/style-map.js";
import type { StructFormHost } from "./host.ts";
import type { LightSlots } from "./light-slots.ts";

/** Nodes that carry no data: alerts, headings, text, dividers, spacers, buttons, slots, read-outs. */
export class UiNodes {
  #host: StructFormHost;
  #slots: LightSlots;

  constructor(host: StructFormHost, slots: LightSlots) {
    this.#host = host;
    this.#slots = slots;
  }

  render(node: any): unknown {
    const uiKind = node.uiKind;
    const desc = node.descriptor || {};

    switch (uiKind) {
      case "alert": {
        const tone = desc.tone === "error" ? "danger" : desc.tone || "info";
        return html`
          <ui-alert
            variant=${tone}
            title=${desc.title || nothing}
            class="form-alert"
          >
            ${desc.content || ""}
          </ui-alert>
        `;
      }
      case "heading": {
        const level = typeof desc.level === "number" ? desc.level : 3;
        const title = desc.title || desc.content || "";
        if (level === 1) return html`<h1 class="form-heading">${title}</h1>`;
        if (level === 2) return html`<h2 class="form-heading">${title}</h2>`;
        if (level === 4) return html`<h4 class="form-heading">${title}</h4>`;
        return html`<h3 class="form-heading">${title}</h3>`;
      }
      case "text":
        return html`<p class="form-text">
          ${desc.content || desc.title || ""}
        </p>`;
      case "divider":
        return html`<hr class="form-divider" />`;
      case "spacer": {
        const sz = typeof desc.size === "number" ? `${desc.size}px` : desc.size || "1em";
        return html`<div
          class="form-spacer"
          style=${styleMap({ height: String(sz) })}
        ></div>`;
      }
      case "button":
        return html`
          <div class="form-button-container">
            <ui-button
              variant=${desc.variant || "secondary"}
              @click=${() => this.#runButtonAction(desc.action)}
            >
              ${desc.title || desc.content || "Action"}
            </ui-button>
          </div>
        `;
      case "slot": {
        // what the consumer put in the light DOM with slot="<name>"
        const nodes = this.#slots.get(String(desc.slotName ?? node.key));
        return nodes.length > 0
          ? html`<div
              class="form-slot"
              data-slot=${String(desc.slotName ?? node.key)}
            >
              ${nodes}
            </div>`
          : nothing;
      }
      case "computedDisplay":
        return html`
          <div class="form-computed-box">
            <span class="computed-label"
              >${desc.title || node.key || "Computed"}:</span
            >
            <span class="computed-val"
              >${node.computedValue !== undefined ? String(node.computedValue) : "—"}</span
            >
          </div>
        `;
      default:
        return nothing;
    }
  }

  #runButtonAction(action: unknown) {
    if (action === "submit") {
      this.#host.element.submit();
    } else if (typeof action === "function") {
      try {
        action({ values: this.#host.element.values });
      } catch (e) {
        console.error("Error executing form button action:", e);
      }
    }
  }
}
