import type { UIStructForm } from "./struct-form.component.ts";
import type { UIStructFormEventMap } from "./events.ts";

declare global {
  interface HTMLElementTagNameMap {
    "ui-struct-form": UIStructForm<any>;
  }
  interface HTMLElementEventMap extends UIStructFormEventMap {}
}

export {};
