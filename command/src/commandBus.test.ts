import { describe, it, expect, vi } from "vite-plus/test";
import { Command } from "./commandModel.ts";
import { CommandBus } from "./commandBus.ts"; // The Sync Bus
import type { CommandBusPlugin } from "./commandBusTypes.ts";

// Helper Command
class ExampleCommand extends Command<number, number> {}
const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));

describe("CommandBus (Sync) - Execution", () => {
  it("should bind and run function handler", () => {
    const bus = new CommandBus();
    bus.register(ExampleCommand, (cmd) => cmd.data);
    expect(bus.execute(new ExampleCommand(42))).toBe(42);
  });

  it("should throw if handler is not found", () => {
    const bus = new CommandBus();
    expect(() => {
      bus.execute(new ExampleCommand(42));
    }).toThrow();
  });

  it("should throw if command is not a Command class Instance", () => {
    const bus = new CommandBus();
    expect(() => {
      bus.execute({ value: 42 } as any);
    }).toThrow();
  });

  it("should register and run handler with custom context", () => {
    const context = { custom: 100 };
    const bus = new CommandBus({ context });

    bus.register(ExampleCommand, (cmd, ctx) => {
      return cmd.data + ctx.custom;
    });

    // Override context at execution time
    expect(bus.execute(new ExampleCommand(42), { custom: 12 })).toBe(54);
  });
});

describe("CommandBus (Sync) - Callback Streaming", () => {
  it("should bind and run stream handler", () => {
    const bus = new CommandBus();
    bus.registerStream(ExampleCommand, (cmd, _ctx, next) => {
      for (let i = 0; i < cmd.data; i++) {
        next(i, i === cmd.data - 1);
      }
      return () => {};
    });

    const result: number[] = [];
    bus.stream(new ExampleCommand(5), (data) => result.push(data));
    expect(result).toEqual([0, 1, 2, 3, 4]);
  });

  it("should throw if stream handler is not found", () => {
    const bus = new CommandBus();
    expect(() => {
      bus.stream(new ExampleCommand(42), () => {});
    }).toThrow();
  });

  it("should run multiple stream handlers independently", () => {
    const bus = new CommandBus();
    bus.registerStream(ExampleCommand, (cmd, _ctx, next) => {
      next(cmd.data, true);
    });

    const cb1 = vi.fn();
    const cb2 = vi.fn();

    bus.stream(new ExampleCommand(1), cb1);
    bus.stream(new ExampleCommand(2), cb2);

    expect(cb1.mock.calls[0][0]).toBe(1);
    expect(cb2.mock.calls[0][0]).toBe(2);
  });

  it("should unsubscribe on AbortSignal", async () => {
    const bus = new CommandBus();
    const ac = new AbortController();

    bus.registerStream(ExampleCommand, (_cmd, _ctx, next) => {
      let i = 0;
      const interval = setInterval(() => next(i++, false), 10);
      return () => clearInterval(interval);
    });

    const cb = vi.fn();
    const unsubscribe = bus.stream(new ExampleCommand(10), cb, {}, ac.signal);

    await sleep(50);
    const countBefore = cb.mock.calls.length;

    ac.abort();
    await sleep(50); // Wait for cleanup

    const countAfter = cb.mock.calls.length;
    expect(countBefore).toEqual(countAfter);

    unsubscribe(); // Clean up listener manually if needed
  });
});

describe("CommandBus (Sync) - Plugins", () => {
  it("should bind plugin and run handler with context", () => {
    const context = { custom: 100 };
    const plugin: CommandBusPlugin<Command, typeof context> = {
      handler: (cmd, ctx, next) => next?.(cmd, ctx),
    };

    const bus = new CommandBus({ context, plugin });

    bus.register(ExampleCommand, (cmd, ctx) => cmd.data + ctx.custom);
    expect(bus.execute(new ExampleCommand(42))).toBe(142);
  });

  it("handler should receive plugin metadata", () => {
    const context = { custom: 100 };
    const metadata = { info: "meta", timestamp: 123 };

    const plugin: CommandBusPlugin<Command, typeof context> = {
      handler: (cmd, ctx, next) => next?.(cmd, ctx, metadata),
    };

    const bus = new CommandBus({ context, plugin });

    let receivedMeta: any;
    bus.register(ExampleCommand, (cmd, ctx, meta) => {
      receivedMeta = meta;
      return cmd.data + ctx.custom;
    });

    bus.execute(new ExampleCommand(1));
    expect(receivedMeta).toEqual(metadata);
  });
});

describe("CommandBus (Sync) - Availability & Readiness", () => {
  class CommandA extends Command<string, string> {}
  class CommandB extends Command<number, number> {}

  it("isAvailable should report correct status", () => {
    const bus = new CommandBus();
    expect(bus.isAvailable(CommandA)).toBe(false);
    expect(bus.isAvailable("CommandA")).toBe(false);
    expect(bus.isAvailable([CommandA, CommandB])).toBe(false);

    bus.register(CommandA, (cmd) => cmd.data);
    expect(bus.isAvailable(CommandA)).toBe(true);
    expect(bus.isAvailable("CommandA")).toBe(true);
    expect(bus.isAvailable([CommandA])).toBe(true);
    expect(bus.isAvailable([CommandA, CommandB])).toBe(false);

    bus.register(CommandB, (cmd) => cmd.data);
    expect(bus.isAvailable([CommandA, CommandB])).toBe(true);

    const removed = bus.unregister(CommandA);
    expect(removed).toBe(true);
    expect(bus.isAvailable(CommandA)).toBe(false);
    expect(bus.isAvailable([CommandA, CommandB])).toBe(false);
    expect(bus.isAvailable(CommandB)).toBe(true);
  });

  it("getAvailableCommands should return current available list", () => {
    const bus = new CommandBus();
    expect(bus.getAvailableCommands()).toEqual([]);

    bus.register(CommandA, (cmd) => cmd.data);
    expect(bus.getAvailableCommands()).toEqual(["CommandA"]);

    bus.registerStream(CommandB, (cmd, _ctx, next) => {
      next(cmd.data, true);
    });
    expect(new Set(bus.getAvailableCommands())).toEqual(new Set(["CommandA", "CommandB"]));

    bus.unregister(CommandA);
    expect(bus.getAvailableCommands()).toEqual(["CommandB"]);
  });

  it("onAvailabilityChange should invoke callback with immediate state and transitions", () => {
    const bus = new CommandBus();
    const transitions: { isAvailable: boolean; name: string }[] = [];

    const unsubscribe = bus.onAvailabilityChange(
      CommandA,
      (isAvailable, name) => {
        transitions.push({ isAvailable, name });
      },
      { immediate: true },
    );

    expect(transitions).toEqual([{ isAvailable: false, name: "CommandA" }]);

    bus.register(CommandA, (cmd) => cmd.data);
    expect(transitions).toEqual([
      { isAvailable: false, name: "CommandA" },
      { isAvailable: true, name: "CommandA" },
    ]);

    bus.unregister(CommandA);
    expect(transitions).toEqual([
      { isAvailable: false, name: "CommandA" },
      { isAvailable: true, name: "CommandA" },
      { isAvailable: false, name: "CommandA" },
    ]);

    unsubscribe();
    bus.register(CommandA, (cmd) => cmd.data);
    // No more notifications after unsubscribe
    expect(transitions.length).toBe(3);
  });

  it("onAvailabilityChange should support immediate: false", () => {
    const bus = new CommandBus();
    const transitions: boolean[] = [];

    bus.onAvailabilityChange(
      CommandA,
      (isAvailable) => {
        transitions.push(isAvailable);
      },
      { immediate: false },
    );

    expect(transitions.length).toBe(0);

    bus.register(CommandA, (cmd) => cmd.data);
    expect(transitions).toEqual([true]);
  });

  it("onAvailabilityChange should support array of commands", () => {
    const bus = new CommandBus();
    const states: boolean[] = [];

    bus.onAvailabilityChange(
      [CommandA, CommandB],
      (isAvailable) => {
        states.push(isAvailable);
      },
      { immediate: true },
    );

    expect(states).toEqual([false]);

    bus.register(CommandA, (cmd) => cmd.data);
    expect(states).toEqual([false, false]); // CommandB still missing

    bus.register(CommandB, (cmd) => cmd.data);
    expect(states).toEqual([false, false, true]); // Both now available
  });

  it("waitFor should resolve immediately if already available", async () => {
    const bus = new CommandBus();
    bus.register(CommandA, (cmd) => cmd.data);

    let resolved = false;
    await bus.waitFor(CommandA).then(() => {
      resolved = true;
    });
    expect(resolved).toBe(true);
  });

  it("waitFor should wait and resolve when command becomes available", async () => {
    const bus = new CommandBus();
    let resolved = false;

    const promise = bus.waitFor(CommandA).then(() => {
      resolved = true;
    });

    expect(resolved).toBe(false);
    await sleep(20);
    expect(resolved).toBe(false);

    bus.register(CommandA, (cmd) => cmd.data);
    await promise;
    expect(resolved).toBe(true);
  });

  it("waitFor should reject on timeout", async () => {
    const bus = new CommandBus();
    await expect(() => bus.waitFor(CommandA, { timeout: 50 })).rejects.toThrow(
      "Timeout waiting for command(s): CommandA",
    );
  });

  it("waitFor should reject on AbortSignal", async () => {
    const bus = new CommandBus();
    const ac = new AbortController();

    const promise = bus.waitFor(CommandA, { signal: ac.signal });
    ac.abort(new Error("Custom abort"));

    await expect(() => promise).rejects.toThrow("Custom abort");
  });

  it("waitFor should handle array of commands", async () => {
    const bus = new CommandBus();
    let resolved = false;

    const promise = bus.waitFor([CommandA, CommandB]).then(() => {
      resolved = true;
    });

    bus.register(CommandA, (cmd) => cmd.data);
    await sleep(20);
    expect(resolved).toBe(false);

    bus.register(CommandB, (cmd) => cmd.data);
    await promise;
    expect(resolved).toBe(true);
  });
});

describe("CommandBus (Sync) - DI Provider & Single-Point Registration", () => {
  class GreetCommand extends Command<string, string> {}
  class AddCommand extends Command<{ a: number; b: number }, number> {}
  class StreamCommand extends Command<number, number> {}

  it("should resolve handler from provider class instance with .execute()", () => {
    class GreetHandler {
      constructor(private prefix: string) {}
      execute(cmd: GreetCommand): string {
        return `${this.prefix} ${cmd.data}!`;
      }
    }

    const container = new Map<any, any>();
    container.set(GreetCommand, new GreetHandler("Hello"));

    const bus = new CommandBus({
      provider: (cmdType) => container.get(cmdType),
    });

    bus.register(GreetCommand);

    expect(bus.execute(new GreetCommand("World"))).toBe("Hello World!");
  });

  it("should resolve handler from provider function", () => {
    const bus = new CommandBus({
      provider: (cmdType) => {
        if (cmdType === GreetCommand) {
          return (cmd: GreetCommand) => `Hi, ${cmd.data}`;
        }
      },
    });

    bus.register(GreetCommand);
    expect(bus.execute(new GreetCommand("Alice"))).toBe("Hi, Alice");
  });

  it("should support runtime setProvider and getProvider", () => {
    const bus = new CommandBus();
    expect(bus.getProvider()).toBe(undefined);

    const provider = (cmdType: any) => {
      if (cmdType === AddCommand) {
        return {
          execute: (cmd: AddCommand) => cmd.data.a + cmd.data.b,
        };
      }
    };

    bus.setProvider(provider);
    expect(bus.getProvider()).toEqual(provider);

    bus.register(AddCommand);
    expect(bus.execute(new AddCommand({ a: 10, b: 20 }))).toBe(30);
  });

  it("should support single-point registration bus.register([CmdA, CmdB])", () => {
    const bus = new CommandBus({
      provider: (cmdType) => {
        if (cmdType === GreetCommand) {
          return (cmd: GreetCommand) => `Yo ${cmd.data}`;
        }
        if (cmdType === AddCommand) {
          return {
            execute: (cmd: AddCommand) => cmd.data.a + cmd.data.b,
          };
        }
      },
    });

    bus.register([GreetCommand, AddCommand]);
    expect(bus.isAvailable(GreetCommand)).toBe(true);
    expect(bus.isAvailable(AddCommand)).toBe(true);
    expect(bus.getAvailableCommands().sort()).toEqual(["AddCommand", "GreetCommand"].sort());

    expect(bus.execute(new GreetCommand("Bob"))).toBe("Yo Bob");
    expect(bus.execute(new AddCommand({ a: 5, b: 5 }))).toBe(10);
  });

  it("should give precedence to inline handler over provider", () => {
    const bus = new CommandBus({
      provider: (cmdType) => {
        if (cmdType === GreetCommand) return () => "from-provider";
      },
    });

    bus.register(GreetCommand, () => "from-inline");
    expect(bus.execute(new GreetCommand("test"))).toBe("from-inline");
  });

  it("should throw informative error if provider returns undefined or invalid handler", () => {
    const bus = new CommandBus({
      provider: () => undefined,
    });
    bus.register(GreetCommand);
    expect(() => bus.execute(new GreetCommand("test"))).toThrow(
      "Provider returned no handler for GreetCommand",
    );

    const busInvalid = new CommandBus({
      provider: () => ({}) as any,
    });
    busInvalid.register(GreetCommand);
    expect(() => busInvalid.execute(new GreetCommand("test"))).toThrow(
      "Provider did not return a valid handler or execute method for GreetCommand",
    );
  });

  it("unregister should remove provided commands and update availability", () => {
    const bus = new CommandBus({
      provider: () => () => "ok",
    });

    bus.register(GreetCommand);
    expect(bus.isAvailable(GreetCommand)).toBe(true);

    const removed = bus.unregister(GreetCommand);
    expect(removed).toBe(true);
    expect(bus.isAvailable(GreetCommand)).toBe(false);
    expect(bus.getAvailableCommands().includes("GreetCommand")).toBe(false);
  });

  it("stream should delegate to provider instance stream() method", () => {
    class StreamHandler {
      stream(cmd: StreamCommand, _ctx: any, next: (data: number, done: boolean) => void) {
        for (let i = 0; i < cmd.data; i++) {
          next(i, i === cmd.data - 1);
        }
        return () => {};
      }
    }

    const bus = new CommandBus({
      provider: (cmdType) => (cmdType === StreamCommand ? new StreamHandler() : undefined),
    });
    bus.register(StreamCommand);

    const results: number[] = [];
    bus.stream(new StreamCommand(3), (val) => results.push(val));
    expect(results).toEqual([0, 1, 2]);
  });

  it("stream should fall back to provider instance execute() when stream() is absent", () => {
    class ExecHandler {
      execute(cmd: StreamCommand): number {
        return cmd.data * 10;
      }
    }

    const bus = new CommandBus({
      provider: (cmdType) => (cmdType === StreamCommand ? new ExecHandler() : undefined),
    });
    bus.register(StreamCommand);

    let result = 0;
    let done = false;
    bus.stream(new StreamCommand(5), (val, isDone) => {
      result = val;
      done = isDone;
    });
    expect(result).toBe(50);
    expect(done).toBe(true);
  });

  it("stream should delegate to provider instance streamAsync() generator when stream() is absent", async () => {
    class AsyncGenHandler {
      async *streamAsync(cmd: StreamCommand) {
        for (let i = 0; i < cmd.data; i++) {
          yield i * 3;
        }
      }
    }

    const bus = new CommandBus({
      provider: (cmdType) => (cmdType === StreamCommand ? new AsyncGenHandler() : undefined),
    });
    bus.register(StreamCommand);

    const results: number[] = [];
    await new Promise<void>((resolve, reject) => {
      bus.stream(new StreamCommand(3), (val, done, err) => {
        if (err) return reject(err);
        if (!done) results.push(val);
        if (done) resolve();
      });
    });
    expect(results).toEqual([0, 3, 6]);
  });

  it("waitFor should remove abort listener from signal on resolution to prevent leaks", async () => {
    const bus = new CommandBus();
    const ac = new AbortController();

    let listenersCount = 0;
    const originalAdd = ac.signal.addEventListener.bind(ac.signal);
    const originalRemove = ac.signal.removeEventListener.bind(ac.signal);

    ac.signal.addEventListener = ((type: string, listener: any, options: any) => {
      if (type === "abort") listenersCount++;
      return originalAdd(type, listener, options);
    }) as any;

    ac.signal.removeEventListener = ((type: string, listener: any, options: any) => {
      if (type === "abort") listenersCount--;
      return originalRemove(type, listener, options);
    }) as any;

    const promise = bus.waitFor(StreamCommand, { signal: ac.signal });
    expect(listenersCount).toBe(1);

    bus.register(StreamCommand, () => 42);
    await promise;

    expect(listenersCount).toBe(0);
  });

  it("registerStream should support single-point registration without handler", () => {
    const bus = new CommandBus({
      provider: (cmdType) => {
        if (cmdType === StreamCommand) {
          return {
            stream: (cmd: StreamCommand, _ctx: any, next: (v: number, d: boolean) => void) => {
              next(cmd.data * 2, true);
            },
          };
        }
      },
    });

    bus.registerStream(StreamCommand);
    expect(bus.isAvailable(StreamCommand)).toBe(true);

    let result = 0;
    bus.stream(new StreamCommand(15), (v) => {
      result = v;
    });
    expect(result).toBe(30);
  });
});

describe("CommandBus (Sync) - stream lifecycle", () => {
  it("an already aborted signal never starts the stream", () => {
    const bus = new CommandBus();
    const handler = vi.fn((_c: any, _x: any, _n: any) => () => {});
    bus.registerStream(ExampleCommand, handler);

    const cb = vi.fn();
    bus.stream(new ExampleCommand(1), cb, {}, AbortSignal.abort());
    expect(handler.mock.calls.length).toBe(0);
    expect(cb.mock.calls.length).toBe(0);
  });

  it("a throwing handler reports an error frame instead of throwing", () => {
    const bus = new CommandBus();
    bus.registerStream(ExampleCommand, () => {
      throw new Error("setup failed");
    });

    const cb = vi.fn();
    bus.stream(new ExampleCommand(1), cb);
    expect(cb.mock.calls.length).toBe(1);
    expect(cb.mock.calls[0][1]).toBe(true);
    expect((cb.mock.calls[0][2] as Error).message).toBe("setup failed");
  });

  it("a rejected async setup reports an error frame", async () => {
    const bus = new CommandBus();
    bus.registerStream(ExampleCommand, (() =>
      Promise.reject(new Error("async setup failed"))) as any);

    const cb = vi.fn();
    bus.stream(new ExampleCommand(1), cb);
    await sleep(5);
    expect(cb.mock.calls.length).toBe(1);
    expect(cb.mock.calls[0][1]).toBe(true);
    expect((cb.mock.calls[0][2] as Error).message).toBe("async setup failed");
  });

  it("teardown runs once when the stream completes by itself", () => {
    const bus = new CommandBus();
    const teardown = vi.fn();
    bus.registerStream(ExampleCommand, (_c, _x, next) => {
      setTimeout(() => next(1, true), 0);
      return teardown;
    });

    return (async () => {
      const unsubscribe = bus.stream(new ExampleCommand(1), () => {});
      await sleep(10);
      expect(teardown.mock.calls.length).toBe(1);
      unsubscribe();
      expect(teardown.mock.calls.length).toBe(1);
    })();
  });

  it("teardown returned after a synchronous done still runs", () => {
    const bus = new CommandBus();
    const teardown = vi.fn();
    bus.registerStream(ExampleCommand, (_c, _x, next) => {
      next(1, true);
      return teardown;
    });
    bus.stream(new ExampleCommand(1), () => {});
    expect(teardown.mock.calls.length).toBe(1);
  });

  it("abort tears down once and removes its listener", () => {
    const bus = new CommandBus();
    const teardown = vi.fn();
    bus.registerStream(ExampleCommand, () => teardown);

    const ac = new AbortController();
    let added = 0;
    let removed = 0;
    const add = ac.signal.addEventListener.bind(ac.signal);
    const remove = ac.signal.removeEventListener.bind(ac.signal);
    ac.signal.addEventListener = ((t: string, ...r: any[]) => {
      if (t === "abort") added++;
      return (add as any)(t, ...r);
    }) as any;
    ac.signal.removeEventListener = ((t: string, ...r: any[]) => {
      if (t === "abort") removed++;
      return (remove as any)(t, ...r);
    }) as any;

    const unsubscribe = bus.stream(new ExampleCommand(1), () => {}, {}, ac.signal);
    ac.abort();
    unsubscribe();
    expect(teardown.mock.calls.length).toBe(1);
    expect(added).toBe(1);
    expect(removed).toBe(1);
  });

  it("a stream that completes releases the abort listener", () => {
    const bus = new CommandBus();
    bus.registerStream(ExampleCommand, (_c, _x, next) => {
      setTimeout(() => next(1, true), 0);
      return () => {};
    });

    const ac = new AbortController();
    let removed = 0;
    const remove = ac.signal.removeEventListener.bind(ac.signal);
    ac.signal.removeEventListener = ((t: string, ...r: any[]) => {
      if (t === "abort") removed++;
      return (remove as any)(t, ...r);
    }) as any;

    return (async () => {
      bus.stream(new ExampleCommand(1), () => {}, {}, ac.signal);
      await sleep(10);
      expect(removed).toBe(1);
    })();
  });

  it("a throwing consumer callback is not called a second time (provider execute)", () => {
    const bus = new CommandBus({
      provider: () => ({ execute: () => 1 }),
    });
    bus.registerStream(ExampleCommand);

    const cb = vi.fn((_d: any, _done: boolean) => {
      throw new Error("consumer failed");
    });
    expect(() => bus.stream(new ExampleCommand(1), cb)).toThrow("consumer failed");
    expect(cb.mock.calls.length).toBe(1);
  });

  it("unregister passes the command type to the plugin, and forgets the constructor", () => {
    const unregister = vi.fn();
    const bus = new CommandBus({ plugin: { unregister } });
    bus.register(ExampleCommand, (c) => c.data);

    bus.unregister(new ExampleCommand(1));
    expect(unregister.mock.calls[0][0]).toEqual(ExampleCommand);
    expect(bus.commandConstructor.has("ExampleCommand")).toBe(false);
  });
});
