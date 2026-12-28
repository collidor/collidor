import { html, nothing, type TemplateResult } from "lit";
import type { ScopedFormController } from "@collidor/struct/form";
import type { UIStructFormSubmitEvent } from "./events.ts";
import { editState, fallbackItemNodes } from "./field-helpers.ts";
import type { StructFormHost } from "./host.ts";
import { fieldId, normalizeNodes, type StructFormField } from "./sources.ts";

/**
 * The row dialog: a draft of one list row, edited in a nested <ui-struct-form> and written into
 * the list only when the row is committed.
 */
export class RowDialog {
  #host: StructFormHost;
  #state: { field: StructFormField; row: ScopedFormController<any> } | null = null;

  constructor(host: StructFormHost) {
    this.#host = host;
  }

  /** Opens the dialog on a new row (`index` < 0) or on row `index` of the list `field`. */
  open(field: StructFormField, index: number = -1): void {
    const session = this.#host.session;
    if (!session) return;
    if (editState(field).locked) return;
    const row = session.scoped(fieldId(field), index >= 0 ? index : undefined, {
      fallbackNodes: () => normalizeNodes(fallbackItemNodes(field)),
    });
    this.#state = { field, row };
    this.#host.requestUpdate();
  }

  close(discard = true): void {
    if (discard) this.#state?.row.discard();
    this.#state = null;
    this.#host.requestUpdate();
  }

  #onSubmit = (event: UIStructFormSubmitEvent) => {
    event.stopPropagation();
    if (!this.#state) return;
    // The row was already checked against the whole form; this writes it into the list.
    if (this.#state.row.commit()) {
      this.close(false);
      this.#host.syncFields();
    }
  };

  render(): TemplateResult {
    return html`
    <!-- Row dialog: a nested form over a draft of one list row -->
    <ui-dialog
      ?open=${this.#state !== null}
      title=${
        this.#state?.row.isNew === false
          ? `Edit ${this.#state.field.label || "Item"}`
          : `Add ${this.#state?.field.label || "Item"}`
      }
      @ui-open=${(e: Event) => e.stopPropagation()}
      @ui-close=${(e: Event) => {
        e.stopPropagation();
        this.close();
      }}
    >
      <div class="subform-dialog-body">
        ${
          this.#state
            ? html`
                <ui-struct-form
                  class="subform-instance"
                  .components=${this.#host.element.components}
                  .dataProviders=${this.#host.element.dataProviders}
                  .fetchInterceptor=${this.#host.element.fetchInterceptor}
                  .baseUrl=${this.#host.element.baseUrl}
                  .controller=${this.#state.row}
                  submit-label=${this.#state.row.isNew ? "Add Item" : "Update Item"}
                  @ui-form-submit=${this.#onSubmit}
                  @ui-form-change=${(e: Event) => e.stopPropagation()}
                  @ui-form-invalid=${(e: Event) => e.stopPropagation()}
                  @ui-form-loading=${(e: Event) => e.stopPropagation()}
                  @ui-form-step-error=${(e: Event) => e.stopPropagation()}
                ></ui-struct-form>
              `
            : nothing
        }
      </div>
    </ui-dialog>
    `;
  }
}
