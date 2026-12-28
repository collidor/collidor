/**
 * Consumer-supplied light DOM children with `slot="<name>"`, captured before or after the first
 * render. `header` and `actions` have fixed places; any other name is rendered where the form
 * tree has a `slot` node (`f.slot('<name>')`).
 */
export class LightSlots {
  #host: HTMLElement;
  #onChange: () => void;
  #slots = new Map<string, Element[]>();
  #observer: MutationObserver | null = null;

  /** @param onChange called when slotted children arrive after the first capture. */
  constructor(host: HTMLElement, onChange: () => void) {
    this.#host = host;
    this.#onChange = onChange;
  }

  get(name: string): Element[] {
    return this.#slots.get(name) ?? [];
  }

  /** Moves the host's `slot="..."` children out of the light DOM. True when any moved. */
  capture(): boolean {
    let changed = false;
    for (const child of Array.from(this.#host.children)) {
      if (child.tagName === "FORM" || child.tagName === "UI-DIALOG") continue;
      const slotName = child.getAttribute("slot");
      if (!slotName) continue;
      child.removeAttribute("slot");
      child.remove();
      const list = this.#slots.get(slotName) ?? [];
      list.push(child);
      this.#slots.set(slotName, list);
      changed = true;
    }
    this.#observer?.takeRecords();
    return changed;
  }

  /** Watches for children added later. */
  observe(): void {
    if (this.#observer || typeof MutationObserver === "undefined") return;
    this.#observer = new MutationObserver(() => {
      if (this.capture()) this.#onChange();
    });
    this.#observer.observe(this.#host, { childList: true });
  }

  disconnect(): void {
    this.#observer?.disconnect();
    this.#observer = null;
  }
}
