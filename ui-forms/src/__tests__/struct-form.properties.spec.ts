import { describe, expect, it, vi } from "vite-plus/test";
import * as fc from "fast-check";
import { formatPath, type PathSegment } from "@collidor/struct/form";
import { mount } from "./harness.ts";
import "../struct-form.component.ts";
import type { UIStructForm } from "../struct-form.component.ts";

// Path resolution itself is struct's job and is tested there (__tests__/formScopes.properties.spec.ts).
// This only checks the element: writing through it must land where a plain object says it should.

const envRuns = (globalThis as { process?: { env?: Record<string, string | undefined> } }).process
  ?.env?.["FC_RUNS"];
const runs = { numRuns: Number(envRuns ?? 300) };
vi.setConfig({ testTimeout: Math.max(5_000, runs.numRuns * 40) });

const index = fc.nat(4);
const primitive = fc.oneof(fc.integer(), fc.string(), fc.boolean());

describe("<ui-struct-form> values by path", () => {
  const field = (key: string, path: string, extra: Record<string, unknown> = {}) => ({
    kind: "field",
    key,
    path,
    label: key,
    widget: "text",
    widgetProps: {},
    required: false,
    ...extra,
  });

  const targets = fc.oneof(
    fc.constant<PathSegment[]>(["region"]),
    fc.constantFrom("city", "zip").map((k): PathSegment[] => ["address", k]),
    fc
      .tuple(index, fc.constantFrom("ref", "note"))
      .map(([i, k]): PathSegment[] => ["orders", i, k]),
  );

  /** Reference implementation: plain mutation of a plain object. */
  function modelSet(root: any, segments: PathSegment[], value: unknown): void {
    let current = root;
    for (let i = 0; i < segments.length - 1; i++) {
      const key = segments[i] as string | number;
      if (current[key] === null || typeof current[key] !== "object") {
        current[key] = typeof segments[i + 1] === "number" ? [] : {};
      }
      current = current[key];
    }
    current[segments[segments.length - 1] as string | number] = value;
  }

  it("after any sequence of setFieldValue calls the values equal the model", async () => {
    const form = mount(document.createElement("ui-struct-form") as UIStructForm);
    form.schema = {
      descriptor: { kind: "struct", fields: {} },
      toFormTree: () => ({
        nodes: [
          field("region", "region"),
          field("address", "address", {
            widget: "custom",
            children: [field("city", "address.city"), field("zip", "address.zip")],
          }),
        ],
        fieldsByKey: {},
      }),
    };
    await form.updateComplete;

    fc.assert(
      fc.property(fc.array(fc.tuple(targets, primitive), { maxLength: 15 }), (writes) => {
        form.values = {};
        const model: Record<string, unknown> = {};
        for (const [path, value] of writes) {
          form.setFieldValue(formatPath(path), value);
          modelSet(model, path, value);
        }
        expect(form.values).toEqual(model);
        for (const [path] of writes) {
          expect(form.getFieldValue(path.join("."))).toEqual(form.getFieldValue(formatPath(path)));
        }
      }),
      runs,
    );
  });
});
