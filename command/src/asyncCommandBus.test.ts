import { describe, it, expect } from "vite-plus/test";
import { Command } from "./commandModel.ts";
import { AsyncCommandBus } from "./asyncCommandBus.ts"; // The Async Bus
import type { AsyncCommandBusPlugin } from "./commandBusTypes.ts";

// Helper Command
class ExampleCommand extends Command<number, number> {}

describe("AsyncCommandBus - Execution", () => {
  it("should return a Promise", async () => {
    const bus = new AsyncCommandBus();
    bus.register(ExampleCommand, async (cmd) => {
      await Promise.resolve();
      return cmd.data * 2;
    });

    const result = await bus.execute(new ExampleCommand(10));
    expect(result).toBe(20);
  });
});

describe("AsyncCommandBus - Stream Async (Iterators)", () => {
  it("should yield all events from callback-based source", async () => {
    const bus = new AsyncCommandBus();
    // Register standard stream handler
    bus.registerStream(ExampleCommand, (cmd, _ctx, next) => {
      for (let i = 0; i < cmd.data; i++) next(i, i === cmd.data - 1);
      return () => {};
    });

    const events: number[] = [];
    for await (const event of bus.streamAsync(new ExampleCommand(4))) {
      events.push(event);
    }
    expect(events).toEqual([0, 1, 2, 3]);
  });

  it("should register and run AsyncIterator generator directly", async () => {
    const bus = new AsyncCommandBus();

    // Register async generator
    bus.registerStreamAsync(ExampleCommand, async function* (cmd) {
      for (let i = 0; i < cmd.data; i++) {
        await Promise.resolve(); // Simulate work
        yield i;
      }
    });

    const events: number[] = [];
    for await (const event of bus.streamAsync(new ExampleCommand(3))) {
      events.push(event);
    }
    expect(events).toEqual([0, 1, 2]);
  });

  it("should throw if underlying stream handler reports error", async () => {
    const bus = new AsyncCommandBus();
    bus.registerStream(ExampleCommand, (_cmd, _ctx, next) => {
      next(0, false);
      next(0, true, new Error("Stream error")); // Pass error
      return () => {};
    });

    const iterator = bus.streamAsync(new ExampleCommand(1));
    const first = await iterator.next();
    expect(first.value).toBe(0);

    await expect(async () => await iterator.next()).rejects.toThrow("Stream error");
  });

  it("should throw if async generator throws", async () => {
    const bus = new AsyncCommandBus();
    bus.registerStreamAsync(ExampleCommand, async function* () {
      if (false as boolean) yield 0;
      throw new Error("Generator error");
    });

    const iterator = bus.streamAsync(new ExampleCommand(1));
    await expect(async () => await iterator.next()).rejects.toThrow("Generator error");
  });
});

describe("AsyncCommandBus - Plugins", () => {
  it("should support async plugins", async () => {
    const context = { val: 10 };

    // An async plugin wrapper
    const plugin: AsyncCommandBusPlugin<Command, typeof context> = {
      handler: async (cmd, ctx, next) => {
        const result = await next?.(cmd, ctx);
        return (result as number) + 100; // Modify result async
      },
    };

    const bus = new AsyncCommandBus({ context, plugin });
    bus.register(ExampleCommand, (cmd) => cmd.data);

    const result = await bus.execute(new ExampleCommand(50));
    expect(result).toBe(150); // 50 (cmd) + 100 (plugin)
  });
});

describe("AsyncCommandBus - Availability & Readiness", () => {
  class AsyncGenCommand extends Command<number, number> {}

  it("isAvailable should work with registerStreamAsync and unregister", () => {
    const bus = new AsyncCommandBus();
    expect(bus.isAvailable(AsyncGenCommand)).toBe(false);

    bus.registerStreamAsync(AsyncGenCommand, async function* (cmd) {
      yield cmd.data;
    });

    expect(bus.isAvailable(AsyncGenCommand)).toBe(true);
    expect(bus.getAvailableCommands()).toEqual(["AsyncGenCommand"]);

    const removed = bus.unregister(AsyncGenCommand);
    expect(removed).toBe(true);
    expect(bus.isAvailable(AsyncGenCommand)).toBe(false);
    expect(bus.getAvailableCommands()).toEqual([]);
  });

  it("waitFor should work with registerStreamAsync", async () => {
    const bus = new AsyncCommandBus();
    let resolved = false;

    const promise = bus.waitFor(AsyncGenCommand).then(() => {
      resolved = true;
    });

    bus.registerStreamAsync(AsyncGenCommand, async function* (cmd) {
      yield cmd.data;
    });

    await promise;
    expect(resolved).toBe(true);
  });
});

describe("AsyncCommandBus - DI Provider & Single-Point Registration", () => {
  class AsyncGreetCommand extends Command<string, string> {}
  class AsyncStreamCommand extends Command<number, number> {}

  it("should resolve async handler from provider class instance with async .execute()", async () => {
    class AsyncGreetHandler {
      constructor(private prefix: string) {}
      async execute(cmd: AsyncGreetCommand): Promise<string> {
        await Promise.resolve();
        return `${this.prefix} ${cmd.data}!`;
      }
    }

    const bus = new AsyncCommandBus({
      provider: (cmdType) =>
        cmdType === AsyncGreetCommand ? new AsyncGreetHandler("Hello") : undefined,
    });

    bus.register(AsyncGreetCommand);
    const res = await bus.execute(new AsyncGreetCommand("AsyncWorld"));
    expect(res).toBe("Hello AsyncWorld!");
  });

  it("should resolve streamAsync from provider instance with async *streamAsync()", async () => {
    class AsyncStreamHandler {
      async *streamAsync(cmd: AsyncStreamCommand) {
        for (let i = 0; i < cmd.data; i++) {
          await Promise.resolve();
          yield i;
        }
      }
    }

    const bus = new AsyncCommandBus({
      provider: (cmdType) =>
        cmdType === AsyncStreamCommand ? new AsyncStreamHandler() : undefined,
    });

    bus.register(AsyncStreamCommand);

    const items: number[] = [];
    for await (const val of bus.streamAsync(new AsyncStreamCommand(3))) {
      items.push(val);
    }
    expect(items).toEqual([0, 1, 2]);
  });

  it("waitFor should work with DI provided commands", async () => {
    const bus = new AsyncCommandBus({
      provider: (cmdType) =>
        cmdType === AsyncGreetCommand
          ? { execute: (cmd: AsyncGreetCommand) => `Hi ${cmd.data}` }
          : undefined,
    });

    let available = false;
    const promise = bus.waitFor(AsyncGreetCommand).then(() => {
      available = true;
    });

    expect(available).toBe(false);
    bus.register(AsyncGreetCommand);
    await promise;
    expect(available).toBe(true);
  });

  it("registerStreamAsync should support single-point registration without handler", async () => {
    const bus = new AsyncCommandBus({
      provider: (cmdType) => {
        if (cmdType === AsyncStreamCommand) {
          return {
            async *streamAsync(cmd: AsyncStreamCommand) {
              yield cmd.data * 10;
            },
          };
        }
      },
    });

    bus.registerStreamAsync(AsyncStreamCommand);
    expect(bus.isAvailable(AsyncStreamCommand)).toBe(true);

    const items: number[] = [];
    for await (const val of bus.streamAsync(new AsyncStreamCommand(4))) {
      items.push(val);
    }
    expect(items).toEqual([40]);
  });
});

describe("AsyncCommandBus - streamAsync completion frame", () => {
  it("does not yield a trailing null for a bare done frame", async () => {
    const plugin: AsyncCommandBusPlugin = {
      streamHandler: (_cmd, _ctx, next) => {
        next(1, false);
        next(2, false);
        next(null, true);
        return () => {};
      },
    };
    const bus = new AsyncCommandBus({ plugin });

    const got: any[] = [];
    for await (const v of bus.streamAsync(new ExampleCommand(0))) got.push(v);
    expect(got).toEqual([1, 2]);
  });

  it("still yields the payload of a done frame that carries a value", async () => {
    const bus = new AsyncCommandBus();
    bus.registerStream(ExampleCommand, (_c, _x, next) => {
      next(1, false);
      next(2, true);
      return () => {};
    });

    const got: any[] = [];
    for await (const v of bus.streamAsync(new ExampleCommand(0))) got.push(v);
    expect(got).toEqual([1, 2]);
  });

  it("a registerStreamAsync generator is closed when the consumer aborts", async () => {
    const bus = new AsyncCommandBus();
    let closed = false;
    bus.registerStreamAsync(ExampleCommand, async function* () {
      try {
        let i = 0;
        while (true) {
          yield i++;
          await new Promise((r) => setTimeout(r, 5));
        }
      } finally {
        closed = true;
      }
    });

    const ac = new AbortController();
    const cb = (_d: any, _done: boolean) => {};
    bus.stream(new ExampleCommand(0), cb, {}, ac.signal);
    await new Promise((r) => setTimeout(r, 20));
    ac.abort();
    await new Promise((r) => setTimeout(r, 20));
    expect(closed).toBe(true);
  });
});
