import { describe, it, expect } from "vite-plus/test";
import { Command } from "./commandModel.ts";
import { CommandBus } from "./commandBus.ts";
import { CommandHistoryManager } from "./commandHistoryManager.ts";

class Add extends Command<number, number> {}
class Sub extends Command<number, number> {}

function setup() {
  const state = { value: 0 };
  const history = new CommandHistoryManager();
  history.register(Add, (c) => (state.value += c.data));
  history.register(Sub, (c) => (state.value -= c.data));
  return { state, history };
}

describe("CommandHistoryManager - failed undo/redo keeps the entry", () => {
  it("undo keeps the entry when the inverse throws", () => {
    const { state, history } = setup();
    history.execute(new Add(5), new Sub(5));

    let fail = true;
    history.bus.register(Sub, (c) => {
      if (fail) throw new Error("boom");
      return (state.value -= c.data);
    });

    expect(() => history.undo()).toThrow("boom");
    expect(history.undoCount).toBe(1);
    expect(history.redoCount).toBe(0);

    fail = false;
    history.undo();
    expect(state.value).toBe(0);
    expect(history.undoCount).toBe(0);
    expect(history.redoCount).toBe(1);
  });

  it("redo keeps the entry when the forward command throws", () => {
    const { state, history } = setup();
    history.execute(new Add(5), new Sub(5));
    history.undo();

    let fail = true;
    history.bus.register(Add, (c) => {
      if (fail) throw new Error("boom");
      return (state.value += c.data);
    });

    expect(() => history.redo()).toThrow("boom");
    expect(history.redoCount).toBe(1);
    expect(history.undoCount).toBe(0);

    fail = false;
    history.redo();
    expect(state.value).toBe(5);
    expect(history.undoCount).toBe(1);
  });
});

describe("CommandHistoryManager - execute() options vs context", () => {
  it("a context that happens to contain `source` stays a context", () => {
    const history = new CommandHistoryManager();
    const seen: any[] = [];
    history.register(Add, (c, ctx) => {
      seen.push(ctx);
      return c.data;
    });

    const userCtx = { source: "ui", userId: 1 };
    history.execute(new Add(1), new Sub(1), userCtx);
    expect(seen[0]).toEqual(userCtx);
  });

  it("a pure options object is still treated as options", () => {
    const history = new CommandHistoryManager();
    const other = new CommandBus();
    other.register(Add, (c) => c.data * 10);
    history.registerBus(other, "other");

    const result = history.execute(new Add(2), new Sub(2), {
      bus: other,
      source: "ui",
      description: "custom",
    });
    expect(result).toBe(20);
    expect(history.getHistory().undo[0].description).toBe("custom");
    expect(history.getHistory().undo[0].source).toBe("ui");
  });
});

describe("CommandHistoryManager - batches", () => {
  it("batch on an unregistered bus can be undone and redone", () => {
    const { state, history } = setup();
    const other = new CommandBus();
    other.register(Add, (c) => (state.value += c.data));
    other.register(Sub, (c) => (state.value -= c.data));

    history.beginBatch("two");
    history.execute(new Add(2), new Sub(2), { bus: other });
    history.execute(new Add(3), new Sub(3), { bus: other });
    history.endBatch();
    expect(state.value).toBe(5);

    history.undo();
    expect(state.value).toBe(0);
    history.redo();
    expect(state.value).toBe(5);
  });

  it("batch items keep their own context", () => {
    const history = new CommandHistoryManager();
    const seen: string[] = [];
    history.register(Add, (_c, ctx: any) => {
      seen.push(`add:${ctx.who}`);
      return 0;
    });
    history.register(Sub, (_c, ctx: any) => {
      seen.push(`sub:${ctx.who}`);
      return 0;
    });

    history.beginBatch();
    history.execute(new Add(1), new Sub(1), { who: "a" });
    history.execute(new Add(1), new Sub(1), { who: "b" });
    history.endBatch();
    seen.length = 0;

    history.undo();
    expect(seen).toEqual(["sub:b", "sub:a"]);
  });
});
