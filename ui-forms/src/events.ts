/**
 * Event names and typed CustomEvents for <ui-struct-form>.
 */

export const STRUCT_FORM_TAG = "ui-struct-form";

export const FORM_EVENTS = {
  CHANGE: "ui-form-change",
  SUBMIT: "ui-form-submit",
  INVALID: "ui-form-invalid",
  LOADING: "ui-form-loading",
  STEP_ERROR: "ui-form-step-error",
} as const;

export interface StructFormChangeEventDetail<TValues = Record<string, unknown>> {
  values: TValues;
  fieldKey: (keyof TValues & string) | (string & {});
  fieldValue: unknown;
}
export interface StructFormSubmitEventDetail<TValues = Record<string, unknown>> {
  values: TValues;
}
export interface StructFormInvalidEventDetail<TValues = Record<string, unknown>> {
  errors: Record<string, string>;
  values: TValues;
}
export interface StructFormLoadingEventDetail {
  loading: boolean;
  fieldKey: string;
}
export interface StructFormStepErrorEventDetail {
  stepKey: string;
  errors: Record<string, string>;
}

export type UIStructFormChangeEvent<TValues = Record<string, unknown>> = CustomEvent<
  StructFormChangeEventDetail<TValues>
>;
export type UIStructFormSubmitEvent<TValues = Record<string, unknown>> = CustomEvent<
  StructFormSubmitEventDetail<TValues>
>;
export type UIStructFormInvalidEvent<TValues = Record<string, unknown>> = CustomEvent<
  StructFormInvalidEventDetail<TValues>
>;
export type UIStructFormLoadingEvent = CustomEvent<StructFormLoadingEventDetail>;
export type UIStructFormStepErrorEvent = CustomEvent<StructFormStepErrorEventDetail>;

export interface UIStructFormEventMap<TValues = Record<string, unknown>> {
  "ui-form-change": UIStructFormChangeEvent<TValues>;
  "ui-form-submit": UIStructFormSubmitEvent<TValues>;
  "ui-form-invalid": UIStructFormInvalidEvent<TValues>;
  "ui-form-loading": UIStructFormLoadingEvent;
  "ui-form-step-error": UIStructFormStepErrorEvent;
}
