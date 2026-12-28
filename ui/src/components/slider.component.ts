import { html, css, nothing, type CSSResultGroup, type PropertyDeclarations } from "lit";
import { live } from "lit/directives/live.js";
import { styleMap } from "lit/directives/style-map.js";
import { UIElement, bool } from "../base.element.ts";
import { UI_TAG_NAMES } from "../constants.ts";
import { UI_EVENTS, type UISliderEventMap } from "../events.ts";

export class UISlider extends UIElement<UISliderEventMap> {
  static override properties: PropertyDeclarations = {
    value: { type: Number, reflect: true },
    min: { type: Number, reflect: true },
    max: { type: Number, reflect: true },
    step: { type: Number, reflect: true },
    disabled: bool(),
    readonly: bool(),
    orientation: { type: String, reflect: true },
    showTicks: bool("show-ticks"),
    showValue: bool("show-value"),
    label: { type: String, reflect: true },
    ariaLabel: { type: String, attribute: "aria-label", reflect: true },
    ariaLabelledby: { type: String, attribute: "aria-labelledby", reflect: true },
    ariaDescribedby: { type: String, attribute: "aria-describedby", reflect: true },
  };

  static override styles: CSSResultGroup = css`
    :host {
      display: inline-block;
      vertical-align: middle;
      font-family: var(--ui-font-family, ui-sans-serif, system-ui);
      width: 100%;
    }

    :host([hidden]) {
      display: none !important;
    }

    :host([orientation="vertical"]) {
      width: auto;
    }

    .slider-container {
      --thumb-size: calc(var(--ui-space-xs, 0.618em) + 4px);
      display: flex;
      align-items: center;
      gap: var(--ui-space-3xs, 0.236em);
      width: 100%;
    }

    .slider-container.vertical {
      flex-direction: column;
      width: auto;
    }

    .slider-wrapper {
      position: relative;
      display: flex;
      align-items: center;
      flex: 1;
      height: var(--ui-space-md, 1.618em);
    }

    input[type="range"] {
      --track-percent: 0%;
      -webkit-appearance: none;
      appearance: none;
      width: 100%;
      height: var(--ui-space-3xs, 0.236em);
      background: linear-gradient(
        to right,
        var(--ui-color-primary, oklch(0.65 0.19 230)) var(--track-percent),
        var(--ui-color-border, oklch(0.22 0.025 260)) var(--track-percent)
      );
      border-radius: var(--ui-radius-full, 9999px);
      outline: none;
      margin: 0;
      cursor: pointer;
      transition: background var(--ui-transition-fast, 146ms cubic-bezier(0.4, 0, 0.2, 1));
    }

    /* Vertical: the track runs bottom (min) to top (max). */
    .vertical .slider-wrapper {
      flex: 0 0 auto;
      justify-content: center;
      width: var(--ui-space-md, 1.618em);
      height: var(--ui-slider-length, 10em);
    }

    .vertical input[type="range"] {
      writing-mode: vertical-lr;
      direction: rtl;
      width: var(--ui-space-3xs, 0.236em);
      height: 100%;
      background: linear-gradient(
        to top,
        var(--ui-color-primary, oklch(0.65 0.19 230)) var(--track-percent),
        var(--ui-color-border, oklch(0.22 0.025 260)) var(--track-percent)
      );
    }

    .vertical .value-display {
      text-align: center;
    }

    /* Tick marks, one per step (thinned out when there are very many). */
    .ticks {
      position: absolute;
      inset-inline: 0;
      top: calc(50% + 0.45em);
      height: 0.35em;
      pointer-events: none;
    }

    .tick {
      position: absolute;
      left: calc(var(--thumb-size) / 2 + (100% - var(--thumb-size)) * var(--tick));
      width: 1px;
      height: 100%;
      background: var(--ui-color-border-hover, oklch(0.44 0.03 260));
    }

    .vertical .ticks {
      inset-inline: auto;
      top: 0;
      bottom: 0;
      left: calc(50% + 0.45em);
      width: 0.35em;
      height: auto;
    }

    .vertical .tick {
      left: 0;
      bottom: calc(var(--thumb-size) / 2 + (100% - var(--thumb-size)) * var(--tick));
      width: 100%;
      height: 1px;
    }

    input[type="range"]::-webkit-slider-thumb {
      -webkit-appearance: none;
      appearance: none;
      width: var(--ui-space-xs, 0.618em);
      height: var(--ui-space-xs, 0.618em);
      border-radius: 50%;
      background: var(--ui-color-text, #ffffff);
      border: 2px solid var(--ui-color-primary, oklch(0.65 0.19 230));
      box-shadow: 0 0 var(--ui-space-3xs, 0.236em) rgba(0, 0, 0, 0.4);
      cursor: pointer;
      transition:
        transform var(--ui-transition-fast, 146ms cubic-bezier(0.4, 0, 0.2, 1)),
        border-color var(--ui-transition-fast, 146ms cubic-bezier(0.4, 0, 0.2, 1));
    }

    input[type="range"]::-moz-range-thumb {
      width: var(--ui-space-xs, 0.618em);
      height: var(--ui-space-xs, 0.618em);
      border-radius: 50%;
      background: var(--ui-color-text, #ffffff);
      border: 2px solid var(--ui-color-primary, oklch(0.65 0.19 230));
      box-shadow: 0 0 var(--ui-space-3xs, 0.236em) rgba(0, 0, 0, 0.4);
      cursor: pointer;
    }

    input[type="range"]:hover:not(:disabled)::-webkit-slider-thumb {
      transform: scale(1.15);
      border-color: var(--ui-color-primary-hover, oklch(0.73 0.19 230));
    }

    input[type="range"]:focus-visible {
      box-shadow:
        0 0 0 2px var(--ui-color-surface, oklch(0.14 0.02 260)),
        0 0 0 4px var(--ui-color-focus-ring, oklch(0.65 0.19 230 / 0.5));
      border-radius: var(--ui-radius-full, 9999px);
    }

    .value-display {
      font-size: 0.75rem;
      font-family: var(--ui-font-mono, monospace);
      color: var(--ui-color-text, oklch(0.7 0.02 260));
      min-width: var(--ui-space-lg, 2.618em);
      text-align: right;
    }

    .disabled {
      opacity: 0.45;
      cursor: not-allowed;
    }

    .disabled input {
      cursor: not-allowed;
      pointer-events: none;
    }

    /* Read-only: focusable and readable, but it does not move. */
    .readonly input[type="range"] {
      cursor: default;
    }

    .readonly input[type="range"]:hover::-webkit-slider-thumb {
      transform: none;
    }
  `;

  value = 0;
  min = 0;
  max = 100;
  step = 1;
  disabled = false;
  readonly = false;
  orientation: "horizontal" | "vertical" = "horizontal";
  /** Draw a tick mark for each step. */
  showTicks = false;
  showValue = false;
  label = "";
  ariaLabel = "";
  ariaLabelledby = "";
  ariaDescribedby = "";

  override focus(options?: FocusOptions): void {
    this.renderRoot.querySelector<HTMLInputElement>('input[type="range"]')?.focus(options);
  }

  #trackPercent(): string {
    const span = this.max - this.min || 1;
    const percent = ((this.value - this.min) / span) * 100;
    return `${Math.min(100, Math.max(0, percent))}%`;
  }

  #readValue(event: Event): number | null {
    const input = event.currentTarget;
    if (!(input instanceof HTMLInputElement)) return null;
    return parseFloat(input.value) || 0;
  }

  /** Tick positions, 0 to 1. Thinned to at most 100 marks. */
  #ticks(): number[] {
    const span = this.max - this.min;
    if (!(span > 0) || !(this.step > 0)) return [];
    const count = Math.floor(span / this.step + 1e-9);
    const stride = Math.max(1, Math.ceil(count / 100));
    const ticks: number[] = [];
    for (let i = 0; i <= count; i += stride) ticks.push((i * this.step) / span);
    return ticks;
  }

  // A native range input has no readonly: keep it focusable but never let it move.
  #onPointerDown = (event: Event): void => {
    if (!this.readonly) return;
    event.preventDefault();
    (event.currentTarget as HTMLInputElement).focus();
  };

  #onKeydown = (event: KeyboardEvent): void => {
    if (!this.readonly) return;
    if (
      event.key.startsWith("Arrow") ||
      event.key.startsWith("Page") ||
      event.key === "Home" ||
      event.key === "End"
    ) {
      event.preventDefault();
    }
  };

  #onInput = (event: Event): void => {
    event.stopPropagation();
    const val = this.#readValue(event);
    if (val === null) return;
    if (this.readonly) {
      (event.currentTarget as HTMLInputElement).value = String(this.value);
      return;
    }
    this.value = val;
    this.emit(UI_EVENTS.INPUT, { value: this.value });
  };

  #onChange = (event: Event): void => {
    event.stopPropagation();
    const val = this.#readValue(event);
    if (val === null) return;
    if (this.readonly) {
      (event.currentTarget as HTMLInputElement).value = String(this.value);
      return;
    }
    this.value = val;
    this.emit(UI_EVENTS.CHANGE, { value: this.value });
  };

  protected override render(): unknown {
    const effectiveLabel = this.ariaLabel || this.label || nothing;
    const vertical = this.orientation === "vertical";

    return html`
      <div
        class="slider-container ${vertical ? "vertical" : ""} ${this.disabled ? "disabled" : ""} ${this.readonly && !this.disabled ? "readonly" : ""}"
        part="container"
      >
        <slot name="prefix" part="prefix"></slot>
        <div class="slider-wrapper" part="track-wrapper">
          <input
            type="range"
            min=${this.min}
            max=${this.max}
            step=${this.step}
            .value=${live(String(this.value))}
            ?disabled=${this.disabled}
            aria-label=${effectiveLabel}
            aria-labelledby=${this.ariaLabelledby || nothing}
            aria-describedby=${this.ariaDescribedby || nothing}
            aria-valuenow=${this.value}
            aria-valuemin=${this.min}
            aria-valuemax=${this.max}
            aria-orientation=${vertical ? "vertical" : nothing}
            aria-readonly=${this.readonly ? "true" : nothing}
            part="range"
            style=${styleMap({ "--track-percent": this.#trackPercent() })}
            @input=${this.#onInput}
            @change=${this.#onChange}
            @pointerdown=${this.#onPointerDown}
            @keydown=${this.#onKeydown}
          />
          ${
            this.showTicks
              ? html`<div class="ticks" part="ticks" aria-hidden="true">
                  ${this.#ticks().map((tick) => html`<span class="tick" style=${styleMap({ "--tick": String(tick) })}></span>`)}
                </div>`
              : nothing
          }
        </div>
        ${
          this.showValue
            ? html`<span class="value-display" part="value">${this.value}</span>`
            : nothing
        }
        <slot name="suffix" part="suffix"></slot>
      </div>
    `;
  }
}

if (!customElements.get(UI_TAG_NAMES.SLIDER)) {
  customElements.define(UI_TAG_NAMES.SLIDER, UISlider);
}
