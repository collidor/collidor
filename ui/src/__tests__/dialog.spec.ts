import { describe, expect, it } from "vite-plus/test";
import "../index.ts";
import { UI_TAG_NAMES } from "../constants.ts";
import type { UIDialog } from "../index.ts";
import { mount, record } from "./harness.ts";

type NativeCall = "show" | "showModal" | "close";

/**
 * jsdom has no top layer, so replace the inner `<dialog>` methods with a
 * recording fake that tracks `open` and whether it is modal.
 */
function fakeNative(dialog: UIDialog, rect = { left: 100, right: 300, top: 100, bottom: 300 }) {
  const inner = dialog.shadowRoot?.querySelector("dialog") as HTMLDialogElement;
  const calls: NativeCall[] = [];
  const state = { modal: false };
  inner.show = () => {
    calls.push("show");
    inner.open = true;
    state.modal = false;
  };
  inner.showModal = () => {
    calls.push("showModal");
    inner.open = true;
    state.modal = true;
  };
  inner.close = () => {
    calls.push("close");
    inner.open = false;
    state.modal = false;
    inner.dispatchEvent(new Event("close"));
  };
  inner.getBoundingClientRect = () =>
    ({
      ...rect,
      width: rect.right - rect.left,
      height: rect.bottom - rect.top,
      x: rect.left,
      y: rect.top,
    }) as DOMRect;
  return { inner, calls, state };
}

function create(): UIDialog {
  return mount(document.createElement(UI_TAG_NAMES.DIALOG) as UIDialog);
}

describe("UIDialog", () => {
  it("stays open when a slotted control is activated without pointer coordinates", () => {
    const dialog = create();
    const { inner } = fakeNative(dialog);
    const save = document.createElement("button");
    save.slot = "footer";
    dialog.append(save);
    dialog.showModal();
    const closed = record(dialog, "ui-close");

    // Keyboard activation and `el.click()` dispatch a click at (0, 0),
    // which lies outside the dialog's rect.
    save.click();

    expect(dialog.open).toBe(true);
    expect(inner.open).toBe(true);
    expect(closed).toHaveLength(0);
  });

  it("closes once when the backdrop is clicked", () => {
    const dialog = create();
    const { inner } = fakeNative(dialog);
    dialog.showModal();
    const closed = record(dialog, "ui-close");

    inner.dispatchEvent(new MouseEvent("pointerdown", { bubbles: true, clientX: 10, clientY: 10 }));
    inner.dispatchEvent(new MouseEvent("click", { bubbles: true, clientX: 10, clientY: 10 }));

    expect(dialog.open).toBe(false);
    expect(inner.open).toBe(false);
    expect(closed).toHaveLength(1);
  });

  it("does not close when a drag starts inside and is released over the backdrop", () => {
    const dialog = create();
    const { inner } = fakeNative(dialog);
    dialog.showModal();

    inner.dispatchEvent(
      new MouseEvent("pointerdown", { bubbles: true, clientX: 200, clientY: 200 }),
    );
    inner.dispatchEvent(new MouseEvent("click", { bubbles: true, clientX: 10, clientY: 10 }));

    expect(dialog.open).toBe(true);
  });

  it("syncs a native close (Escape) to `open` and emits ui-close once", () => {
    const dialog = create();
    const { inner } = fakeNative(dialog);
    dialog.showModal();
    const closed = record(dialog, "ui-close");

    inner.close();

    expect(dialog.open).toBe(false);
    expect(dialog.hasAttribute("open")).toBe(false);
    expect(closed).toHaveLength(1);
  });

  it("ignores a stale native close event after the dialog was shown again", () => {
    const dialog = create();
    const { inner } = fakeNative(dialog);
    dialog.showModal();
    const closed = record(dialog, "ui-close");

    // Browsers queue the close event, so it can land after a re-open.
    inner.dispatchEvent(new Event("close"));

    expect(dialog.open).toBe(true);
    expect(closed).toHaveLength(0);
  });

  it("opens modally from the open property after an earlier show()", () => {
    const dialog = create();
    const { calls, state } = fakeNative(dialog);

    dialog.show();
    dialog.close();
    calls.length = 0;
    const opens = record<{ presentation: string }>(dialog, "ui-open");
    dialog.open = true;

    expect(calls).toEqual(["showModal"]);
    expect(state.modal).toBe(true);
    expect(opens.map((event) => event.detail.presentation)).toEqual(["modal"]);
  });

  it("does not change the presentation of a dialog that is already open", () => {
    const dialog = create();
    const { calls } = fakeNative(dialog);
    dialog.showModal();
    dialog.show();
    dialog.close();
    calls.length = 0;

    dialog.open = true;

    expect(calls).toEqual(["showModal"]);
  });

  it("is shown modally again when it is moved in the DOM while open", () => {
    const dialog = create();
    const { inner, calls, state } = fakeNative(dialog);
    dialog.showModal();
    const closed = record(dialog, "ui-close");
    const opens = record(dialog, "ui-open");

    // Removing an open dialog drops it from the top layer; the browser
    // keeps `open` set but it is no longer modal.
    dialog.remove();
    state.modal = false;
    calls.length = 0;
    document.body.append(dialog);

    expect(dialog.open).toBe(true);
    expect(inner.open).toBe(true);
    expect(state.modal).toBe(true);
    expect(calls).toEqual(["showModal"]);
    expect(closed).toHaveLength(0);
    expect(opens).toHaveLength(0);
  });

  it("does not touch the native dialog when reconnected while closed", () => {
    const dialog = create();
    const { calls } = fakeNative(dialog);
    dialog.remove();
    document.body.append(dialog);

    expect(calls).toEqual([]);
  });
});
