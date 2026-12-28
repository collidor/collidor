import { test, expect, vi } from "vite-plus/test";
import type { MessagePortLike } from "@collidor/event";
import { PortChannelPlugin } from "./portChannelPlugin.ts";

import { Command } from "../commandModel.ts";
import { AsyncCommandBus } from "../asyncCommandBus.ts";

function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

function connectPorts(...ports: FakeMessagePort[]) {
  for (const port of ports) {
    port.postMessage = function (this: FakeMessagePort, message: any) {
      this.messages.push(message);
      this.sentMessages.push(typeof message === "string" ? JSON.parse(message) : message);

      for (const p of ports) {
        if (p === port) continue;
        p.receivedMessages.push(JSON.parse(message));
        p.onmessage?.({ data: message, currentTarget: p });
      }
    };
  }
}

function getNodes<const N extends number>(
  n: N,
  pluginOptions?: ConstructorParameters<typeof PortChannelPlugin>[0],
): Array<{
  port: FakeMessagePort;
  portChannelPlugin: PortChannelPlugin;
  commandBus: AsyncCommandBus<any, PortChannelPlugin>;
}> & { length: N } {
  const ret = [] as any[] as Array<{
    port: FakeMessagePort;
    portChannelPlugin: PortChannelPlugin;
    commandBus: AsyncCommandBus<any, PortChannelPlugin>;
  }> & { length: N };

  for (let i = 0; i < n; i++) {
    const port = new FakeMessagePort(i + "");
    const portChannelPlugin = new PortChannelPlugin(pluginOptions);
    portChannelPlugin.addPort(port);
    const commandBus = new AsyncCommandBus({
      plugin: portChannelPlugin,
    });
    ret[i] = {
      port,
      portChannelPlugin,
      commandBus,
    };
  }

  connectPorts(...ret.map((v) => v.port));

  return ret;
}

// A simple FakeMessagePort that implements MessagePortLike for testing.
class FakeMessagePort implements MessagePortLike {
  public messages: any[] = [];
  public receivedMessages: any[] = [];
  public sentMessages: any[] = [];

  public onmessage: ((ev: any) => void) | null = null;
  public onmessageerror: ((ev: MessageEvent) => void) | null = null;

  constructor(public name = "FakeMessagePort") {}

  postMessage(message: any): void {
    this.messages.push(typeof message === "string" ? JSON.parse(message) : message);
  }
  start(): void {}
}

class ExampleCommand extends Command<number, number> {}

test("PortChannelPlugin - install CommandBus", () => {
  const portChannelPlugin = new PortChannelPlugin();
  const fakePort = new FakeMessagePort();
  portChannelPlugin.addPort(fakePort);
  const context = { test: "test" };
  const commandBus = new AsyncCommandBus({
    context,
    plugin: portChannelPlugin,
  });

  expect(portChannelPlugin["commandBus"]).toEqual(commandBus);
  expect(portChannelPlugin.context).toEqual(context);
});

test("PortChannelPlugin - send command", async () => {
  const nodes = getNodes(2);

  nodes[0].commandBus.register(ExampleCommand, (command) => command.data * 2);

  const command = new ExampleCommand(42);
  const promise = nodes[1].commandBus.execute(command);

  expect(await promise).toBe(84);
});

test("PortChannelPlugin - send command with error", async () => {
  const nodes = getNodes(2);

  nodes[0].commandBus.register(ExampleCommand, () => {
    throw "error";
  });

  const command = new ExampleCommand(42);

  await expect(() => nodes[1].commandBus.execute(command)).rejects.toThrow("error");
});

test("PortChannelPlugin - command times out", async () => {
  const port = new FakeMessagePort();
  const portChannelPlugin = new PortChannelPlugin({
    commandTimeout: 200,
    bufferTimeout: 50,
  });
  portChannelPlugin.addPort(port);
  const commandBus = new AsyncCommandBus({
    plugin: portChannelPlugin,
  });
  port.onmessage?.({
    data: JSON.stringify({
      name: "ExampleCommand",
      type: "subscribeEvent",
    }),
  });
  const promise = commandBus.execute(new ExampleCommand(42)).catch((e) => e);

  await sleep(1000);

  expect((await promise).message.includes("Timeout")).toBeTruthy();
});

test("PortChannelPlugin - use local streamHandler if available", async () => {
  const nodes = getNodes(2);

  const spy1 = vi.fn();
  nodes[0].commandBus.registerStream(ExampleCommand, (_command, _context, next) => {
    next(1, true);
    spy1(1);
    return () => {};
  });

  const spy2 = vi.fn();

  nodes[1].commandBus.registerStream(ExampleCommand, (_command, _context, next) => {
    next(2, true);
    spy2(2);
    return () => {};
  });

  const command = new ExampleCommand(42);
  const promise = new Promise((resolve) => {
    return nodes[0].commandBus.stream(command, (data) => {
      resolve(data);
    });
  });

  expect(await promise).toBe(1);
  expect(spy1).toHaveBeenCalledTimes(1);
  expect(spy2).toHaveBeenCalledTimes(0);
});

test("PortChannelPlugin - use local asyncStreamHandler if available", async () => {
  const nodes = getNodes(2);

  const spy1 = vi.fn();
  nodes[0].commandBus.registerStreamAsync(ExampleCommand, async function* () {
    spy1(1);
    yield 1;
  });

  const spy2 = vi.fn();

  nodes[1].commandBus.registerStreamAsync(ExampleCommand, async function* () {
    spy2(2);
    yield 2;
  });

  const command = new ExampleCommand(42);
  const promise = new Promise((resolve) =>
    nodes[0].commandBus.stream(command, (data) => {
      resolve(data);
    }),
  );

  expect(await promise).toBe(1);
  expect(spy1).toHaveBeenCalledTimes(1);
  expect(spy2).toHaveBeenCalledTimes(0);
});

test("PortChannelPlugin - use local handler if available", async () => {
  const portChannelPlugin = new PortChannelPlugin();
  const fakePort = new FakeMessagePort();
  portChannelPlugin.addPort(fakePort);
  const commandBus = new AsyncCommandBus({
    plugin: portChannelPlugin,
  });

  commandBus.register(ExampleCommand, (command) => {
    return command.data + 1;
  });

  const command = new ExampleCommand(42);
  const promise = commandBus.execute(command);

  expect(await promise).toBe(43);
});

test("PortChannelPlugin - multiple clients can execute the same stream command", async () => {
  const nodes = getNodes(2);

  nodes[0].commandBus.registerStream(ExampleCommand, (command, _context, next) => {
    next(command.data * 2, false);
    setTimeout(() => {
      next(command.data * 3, false);
    }, 100);
    return () => {};
  });
  const callback1 = vi.fn();
  const callback2 = vi.fn();

  nodes[1].commandBus.stream(new ExampleCommand(1), callback1);
  nodes[1].commandBus.stream(new ExampleCommand(2), callback2);

  await sleep(2000);

  expect(callback1).toHaveBeenCalledTimes(2);
  expect(callback2).toHaveBeenCalledTimes(2);

  expect(callback1.mock.calls[0][0]).toBe(2);
  expect(callback1.mock.calls[1][0]).toBe(3);

  expect(callback2.mock.calls[0][0]).toBe(4);
  expect(callback2.mock.calls[1][0]).toBe(6);
});

test("PortChannelPlugin - multiple clients can execute the same async stream command", async () => {
  const nodes = getNodes(2);

  nodes[0].commandBus.registerStreamAsync(ExampleCommand, async function* (command, _context) {
    yield command.data * 2;
    await sleep(100);
    yield command.data * 3;
  });

  const callback1 = vi.fn();
  const callback2 = vi.fn();

  nodes[1].commandBus.stream(new ExampleCommand(1), callback1);
  nodes[1].commandBus.stream(new ExampleCommand(2), callback2);

  await sleep(2000);

  expect(callback1).toHaveBeenCalledTimes(3);
  expect(callback2).toHaveBeenCalledTimes(3);

  expect(callback1.mock.calls[0][0]).toBe(2);
  expect(callback1.mock.calls[1][0]).toBe(3);

  expect(callback2.mock.calls[0][0]).toBe(4);
  expect(callback2.mock.calls[1][0]).toBe(6);
});

test("PortChannelPlubin - should stop if unsubscribe is called", async () => {
  const nodes = getNodes(2);

  nodes[0].commandBus.registerStream(ExampleCommand, (command, _context, next) => {
    let stop = false;
    const timeouts: any[] = [];
    for (let i = 0; i < command.data; i++) {
      timeouts.push(
        setTimeout(() => {
          if (stop) {
            return;
          }

          next(i, i === command.data - 1);
        }, i * 10),
      );
    }

    return () => {
      stop = true;
      timeouts.forEach((timeout) => clearTimeout(timeout));
    };
  });

  const result: number[] = [];
  const unsubscribe = nodes[1].commandBus.stream(new ExampleCommand(42), (data) => {
    result.push(data);
    unsubscribe();
  });

  await sleep(500);

  expect(result).toEqual([0]);
});

test("PortChannelPlugin - cleans up ack listeners and response subscriptions after execution", async () => {
  const nodes = getNodes(2);
  nodes[0].commandBus.register(ExampleCommand, (cmd) => cmd.data * 2);

  const res = await nodes[1].commandBus.execute(new ExampleCommand(21));
  expect(res).toBe(42);

  // Verify ackName listeners are empty
  const ackName = "ExampleCommand_Ack";
  const ackListeners = nodes[1].portChannelPlugin.listeners.get(ackName) ?? [];
  expect(ackListeners.length).toBe(0);

  // Verify responseSubscriptions has no leftover entries
  const responseName = "ExampleCommand_Response";
  expect(nodes[1].portChannelPlugin["responseSubscriptions"].has(responseName)).toBe(false);
});

test("PortChannelPlugin - fails over to next candidate when first candidate fails to ACK", async () => {
  const nodes = getNodes(3);
  nodes[2].portChannelPlugin["ackTimeout"] = 100;

  // Node 1 is a healthy candidate
  nodes[1].commandBus.register(ExampleCommand, (cmd) => cmd.data * 10);

  // Inject a silent candidate ahead of Node 1 in sourceSubscriptions
  const silentCandidateId = "silent-dead-node";
  // Map silent candidate to a port so publish can attempt delivery
  nodes[2].portChannelPlugin.idPorts.set(silentCandidateId, new Map([[nodes[0].port, 1]]));
  nodes[2].portChannelPlugin.sourceSubscriptions.set(
    "ExampleCommand",
    new Set([silentCandidateId, nodes[1].portChannelPlugin.id]),
  );

  const start = Date.now();
  const result = await nodes[2].commandBus.execute(new ExampleCommand(7));
  const duration = Date.now() - start;

  expect(result).toBe(70);
  // Failover waited ~100ms for silent candidate, then immediately succeeded with Node 1
  expect(duration >= 90, `Expected duration >= 90ms, got ${duration}ms`).toBeTruthy();
  expect(duration < 1000, `Expected duration < 1000ms, got ${duration}ms`).toBeTruthy();
});

test("PortChannelPlugin - remote command availability via register and unregister", () => {
  const nodes = getNodes(2);

  expect(nodes[0].commandBus.isAvailable(ExampleCommand)).toBe(false);
  expect(nodes[0].commandBus.getAvailableCommands()).toEqual([]);

  const transitions: boolean[] = [];
  nodes[0].commandBus.onAvailabilityChange(
    ExampleCommand,
    (avail) => {
      transitions.push(avail);
    },
    { immediate: true },
  );

  expect(transitions).toEqual([false]);

  // Node 1 registers the command
  nodes[1].commandBus.register(ExampleCommand, (cmd) => cmd.data * 2);

  expect(nodes[0].commandBus.isAvailable(ExampleCommand)).toBe(true);
  expect(nodes[0].commandBus.getAvailableCommands()).toEqual(["ExampleCommand"]);
  expect(transitions).toEqual([false, true]);

  // Node 1 unregisters the command
  nodes[1].commandBus.unregister(ExampleCommand);

  expect(nodes[0].commandBus.isAvailable(ExampleCommand)).toBe(false);
  expect(nodes[0].commandBus.getAvailableCommands()).toEqual([]);
  expect(transitions).toEqual([false, true, false]);
});

test("PortChannelPlugin - remote command availability on peer disconnect", () => {
  const nodes = getNodes(2);

  nodes[1].commandBus.register(ExampleCommand, (cmd) => cmd.data * 2);
  expect(nodes[0].commandBus.isAvailable(ExampleCommand)).toBe(true);

  const transitions: boolean[] = [];
  nodes[0].commandBus.onAvailabilityChange(
    ExampleCommand,
    (avail) => {
      transitions.push(avail);
    },
    { immediate: false },
  );

  // Simulate peer 1 disconnect on peer 0
  nodes[0].portChannelPlugin.removePort(nodes[0].port, nodes[1].portChannelPlugin.id);

  expect(nodes[0].commandBus.isAvailable(ExampleCommand)).toBe(false);
  expect(transitions).toEqual([false]);
});

test("PortChannelPlugin - multi-peer redundancy preserves availability until last peer leaves", () => {
  const nodes = getNodes(3);

  // Both Node 1 and Node 2 register ExampleCommand
  nodes[1].commandBus.register(ExampleCommand, (cmd) => cmd.data * 2);
  nodes[2].commandBus.register(ExampleCommand, (cmd) => cmd.data * 3);

  expect(nodes[0].commandBus.isAvailable(ExampleCommand)).toBe(true);

  const transitions: boolean[] = [];
  nodes[0].commandBus.onAvailabilityChange(
    ExampleCommand,
    (avail) => {
      transitions.push(avail);
    },
    { immediate: false },
  );

  // Node 1 disconnects - Node 2 is still providing ExampleCommand
  nodes[0].portChannelPlugin.removePort(nodes[0].port, nodes[1].portChannelPlugin.id);
  expect(nodes[0].commandBus.isAvailable(ExampleCommand)).toBe(true);
  expect(transitions.length).toBe(0); // No false drop!

  // Node 2 unregisters ExampleCommand
  nodes[2].commandBus.unregister(ExampleCommand);
  expect(nodes[0].commandBus.isAvailable(ExampleCommand)).toBe(false);
  expect(transitions).toEqual([false]);
});

test("PortChannelPlugin - waitFor remote command across peers", async () => {
  const nodes = getNodes(2);
  let resolved = false;

  const waitPromise = nodes[0].commandBus.waitFor(ExampleCommand).then(() => {
    resolved = true;
  });

  expect(resolved).toBe(false);
  await sleep(10);
  expect(resolved).toBe(false);

  // Node 1 registers ExampleCommand
  nodes[1].commandBus.register(ExampleCommand, (cmd) => cmd.data * 5);
  await waitPromise;
  expect(resolved).toBe(true);

  // Node 0 can now execute it
  const result = await nodes[0].commandBus.execute(new ExampleCommand(7));
  expect(result).toBe(35);
});

test("PortChannelPlugin - execute remote command resolved via DI provider on worker node", async () => {
  const nodes = getNodes(2);

  class ExampleCommandHandler {
    execute(cmd: ExampleCommand): number {
      return cmd.data * 3;
    }
  }

  // Node 1 configures DI provider and registers ExampleCommand without inline handler
  nodes[1].commandBus.setProvider((cmdType) => {
    if (cmdType === ExampleCommand) {
      return new ExampleCommandHandler();
    }
  });
  nodes[1].commandBus.register(ExampleCommand);

  // Node 0 executes ExampleCommand across port channel
  const result = await nodes[0].commandBus.execute(new ExampleCommand(10));
  expect(result).toBe(30);
});

test("PortChannelPlugin - use local handler via DI provider if available", async () => {
  const portChannelPlugin = new PortChannelPlugin();
  const fakePort = new FakeMessagePort();
  portChannelPlugin.addPort(fakePort);

  class LocalHandler {
    execute(cmd: ExampleCommand): number {
      return cmd.data + 100;
    }
  }

  const commandBus = new AsyncCommandBus({
    plugin: portChannelPlugin,
    provider: (cmdType) => (cmdType === ExampleCommand ? new LocalHandler() : undefined),
  });

  commandBus.register(ExampleCommand);

  const result = await commandBus.execute(new ExampleCommand(25));
  expect(result).toBe(125);
});

test("PortChannelPlugin - use local stream via DI provider if available", async () => {
  const portChannelPlugin = new PortChannelPlugin();
  const fakePort = new FakeMessagePort();
  portChannelPlugin.addPort(fakePort);

  class LocalStreamHandler {
    async *streamAsync(cmd: ExampleCommand) {
      for (let i = 0; i < cmd.data; i++) {
        yield i * 2;
      }
    }
  }

  const commandBus = new AsyncCommandBus({
    plugin: portChannelPlugin,
    provider: (cmdType) => (cmdType === ExampleCommand ? new LocalStreamHandler() : undefined),
  });

  commandBus.register(ExampleCommand);

  const results: number[] = [];
  await new Promise<void>((resolve, reject) => {
    commandBus.stream(new ExampleCommand(3), (data, done, err) => {
      if (err) return reject(err);
      if (!done) results.push(data);
      if (done) resolve();
    });
  });

  expect(results).toEqual([0, 2, 4]);
});

test("PortChannelPlugin - execute remote stream resolved via DI provider on worker node", async () => {
  const nodes = getNodes(2);

  class ExampleStreamHandler {
    async *streamAsync(cmd: ExampleCommand) {
      for (let i = 0; i < cmd.data; i++) {
        yield i * 5;
      }
    }
  }

  nodes[1].commandBus.setProvider((cmdType) => {
    if (cmdType === ExampleCommand) {
      return new ExampleStreamHandler();
    }
  });
  nodes[1].commandBus.registerStream(ExampleCommand);

  const results: number[] = [];
  await new Promise<void>((resolve, reject) => {
    nodes[0].commandBus.stream(new ExampleCommand(3), (data, done, err) => {
      if (err) return reject(err);
      if (!done) results.push(data);
      if (done) resolve();
    });
  });

  expect(results).toEqual([0, 5, 10]);
});

function listenerCount(plugin: PortChannelPlugin, name: string): number {
  return (plugin as any).listeners.get(name)?.length ?? 0;
}

test("PortChannelPlugin - a throwing async stream handler reports an error to the remote caller", async () => {
  const nodes = getNodes(2);

  nodes[0].commandBus.registerStreamAsync(ExampleCommand, async function* () {
    yield 1;
    throw new Error("generator failed");
  });

  const frames: Array<{ data: any; done: boolean; error?: any }> = [];
  nodes[1].commandBus.stream(new ExampleCommand(1), (data, done, error) => {
    frames.push({ data, done, error });
  });

  await sleep(50);

  expect(frames[0].data).toBe(1);
  const last = frames[frames.length - 1];
  expect(last.done).toBe(true);
  expect(last.error !== undefined).toBeTruthy();
});

test("PortChannelPlugin - an async stream handler that throws synchronously reports an error", async () => {
  const nodes = getNodes(2);

  nodes[0].commandBus.registerStreamAsync(ExampleCommand, (() => {
    throw new Error("sync failure");
  }) as any);

  const frames: Array<{ done: boolean; error?: any }> = [];
  nodes[1].commandBus.stream(new ExampleCommand(1), (_d, done, error) => {
    frames.push({ done, error });
  });

  await sleep(50);
  expect(frames.length).toBe(1);
  expect(frames[0].done).toBe(true);
  expect(frames[0].error !== undefined).toBeTruthy();
});

test("PortChannelPlugin - a sync stream handler that throws reports an error to the remote caller", async () => {
  const nodes = getNodes(2);

  nodes[0].commandBus.registerStream(ExampleCommand, () => {
    throw new Error("stream setup failed");
  });

  const frames: Array<{ done: boolean; error?: any }> = [];
  nodes[1].commandBus.stream(new ExampleCommand(1), (_d, done, error) => {
    frames.push({ done, error });
  });

  await sleep(50);
  expect(frames.length).toBe(1);
  expect(frames[0].done).toBe(true);
  expect(frames[0].error !== undefined).toBeTruthy();
});

test("PortChannelPlugin - stream requests do not accumulate unsubscribe listeners", async () => {
  const nodes = getNodes(2);

  nodes[0].commandBus.registerStream(ExampleCommand, (cmd, _ctx, next) => {
    next(cmd.data, true);
    return () => {};
  });

  const before = listenerCount(nodes[0].portChannelPlugin, "ExampleCommand_Unsubscribe");
  for (let i = 0; i < 5; i++) {
    nodes[1].commandBus.stream(new ExampleCommand(i), () => {});
  }
  await sleep(50);

  expect(listenerCount(nodes[0].portChannelPlugin, "ExampleCommand_Unsubscribe")).toEqual(before);
});

test("PortChannelPlugin - unregister removes async stream subscriptions", async () => {
  const nodes = getNodes(2);

  nodes[0].commandBus.registerStreamAsync(ExampleCommand, async function* () {
    yield 1;
  });
  const plugin = nodes[0].portChannelPlugin;
  expect(listenerCount(plugin, "ExampleCommand")).toBe(1);
  expect(listenerCount(plugin, "ExampleCommand_Unsubscribe")).toBe(1);

  nodes[0].commandBus.unregister(ExampleCommand);
  await sleep(10);

  expect(listenerCount(plugin, "ExampleCommand")).toBe(0);
  expect(listenerCount(plugin, "ExampleCommand_Unsubscribe")).toBe(0);
});

test("PortChannelPlugin - registering a command twice does not duplicate handling", async () => {
  const nodes = getNodes(2);
  const first = vi.fn((c: ExampleCommand) => c.data);
  const second = vi.fn((c: ExampleCommand) => c.data * 2);

  nodes[0].commandBus.register(ExampleCommand, first);
  nodes[0].commandBus.register(ExampleCommand, second);

  expect(listenerCount(nodes[0].portChannelPlugin, "ExampleCommand")).toBe(1);
  expect(await nodes[1].commandBus.execute(new ExampleCommand(2))).toBe(4);
  expect(first).toHaveBeenCalledTimes(0);
  expect(second).toHaveBeenCalledTimes(1);
});

test("PortChannelPlugin - unregister with a command instance removes the subscription", () => {
  const nodes = getNodes(2);
  nodes[0].commandBus.register(ExampleCommand, (c) => c.data);
  expect(listenerCount(nodes[0].portChannelPlugin, "ExampleCommand")).toBe(1);

  nodes[0].commandBus.unregister(new ExampleCommand(1));
  expect(listenerCount(nodes[0].portChannelPlugin, "ExampleCommand")).toBe(0);
});

test("PortChannelPlugin - a remote async stream accepts a plain AsyncIterable", async () => {
  const nodes = getNodes(2);

  nodes[0].commandBus.registerStreamAsync(
    ExampleCommand,
    () =>
      ({
        [Symbol.asyncIterator]() {
          let i = 0;
          return {
            next: () =>
              Promise.resolve(
                i < 2 ? { value: i++, done: false } : { value: undefined, done: true },
              ),
          };
        },
      }) as any,
  );

  const got: number[] = [];
  let done = false;
  nodes[1].commandBus.stream(new ExampleCommand(1), (d, isDone) => {
    if (!isDone) got.push(d);
    else done = true;
  });

  await sleep(50);
  expect(got).toEqual([0, 1]);
  expect(done).toBe(true);
});

test("PortChannelPlugin - unregister ends an in-flight async stream with a done frame", async () => {
  const nodes = getNodes(2);

  nodes[0].commandBus.registerStreamAsync(ExampleCommand, async function* () {
    let i = 0;
    while (true) {
      yield i++;
      await sleep(5);
    }
  });

  const frames: Array<{ done: boolean; error?: any }> = [];
  nodes[1].commandBus.stream(new ExampleCommand(1), (_d, done, error) => {
    frames.push({ done, error });
  });
  await sleep(30);

  nodes[0].commandBus.unregister(ExampleCommand);
  await sleep(30);

  expect(
    frames.some((f) => f.done),
    "consumer never received a done frame",
  ).toBeTruthy();
});

test("PortChannelPlugin - unregister ends an in-flight callback stream with a done frame", async () => {
  const nodes = getNodes(2);

  nodes[0].commandBus.registerStream(ExampleCommand, (_c, _x, next) => {
    next(1, false);
    return () => {};
  });

  const frames: Array<{ done: boolean; error?: any }> = [];
  nodes[1].commandBus.stream(new ExampleCommand(1), (_d, done, error) => {
    frames.push({ done, error });
  });
  await sleep(30);

  nodes[0].commandBus.unregister(ExampleCommand);
  await sleep(30);

  expect(
    frames.some((f) => f.done),
    "consumer never received a done frame",
  ).toBeTruthy();
});

// --- churn / leak tests -----------------------------------------------------

class ChurnAsyncCommand extends Command<number, number> {}
class ChurnCallbackCommand extends Command<number, number> {}

type ChurnCounters = { asyncOpen: number; cbOpen: number };

function totalListeners(plugin: PortChannelPlugin): number {
  let n = 0;
  for (const cbs of (plugin as any).listeners.values()) n += cbs.length;
  return n;
}

function registerChurnHandlers(bus: AsyncCommandBus<any, any>, counters: ChurnCounters) {
  bus.registerStreamAsync(ChurnAsyncCommand, async function* (cmd) {
    counters.asyncOpen++;
    try {
      for (let i = 0; i < cmd.data; i++) {
        yield i;
        await sleep(2);
      }
    } finally {
      counters.asyncOpen--;
    }
  });
  bus.registerStream(ChurnCallbackCommand, (cmd, _ctx, next) => {
    counters.cbOpen++;
    let i = 0;
    const timer = setInterval(() => {
      if (i < cmd.data) next(i++, false);
      else next(null as any, true);
    }, 2);
    return () => {
      clearInterval(timer);
      counters.cbOpen--;
    };
  });
}

test("PortChannelPlugin - churn: open/cancel/abort/re-register leaves no listeners or open streams", async () => {
  const nodes = getNodes(4, { bufferTimeout: 20 });
  const [server, ...clients] = nodes;
  const counters: ChurnCounters = { asyncOpen: 0, cbOpen: 0 };

  registerChurnHandlers(server.commandBus, counters);

  const serverBaseline = {
    listeners: totalListeners(server.portChannelPlugin),
    subscriptions: (server.portChannelPlugin as any).commandSubscriptions.size,
    cleanups: (server.portChannelPlugin as any).commandCleanups.size,
  };
  const clientBaselines = clients.map((c) => totalListeners(c.portChannelPlugin));

  const ROUNDS = 12;
  let completed = 0;

  for (let round = 0; round < ROUNDS; round++) {
    const cancels: Array<() => void> = [];
    const aborts: AbortController[] = [];

    for (const client of clients) {
      // cancelled by the consumer
      cancels.push(
        client.commandBus.stream(new ChurnAsyncCommand(1e9), () => {}),
        client.commandBus.stream(new ChurnCallbackCommand(1e9), () => {}),
      );
      // finishes by itself
      for (const Cmd of [ChurnAsyncCommand, ChurnCallbackCommand]) {
        client.commandBus.stream(new Cmd(3), (_d, done) => {
          if (done) completed++;
        });
      }
      // aborted through a signal
      const ac = new AbortController();
      aborts.push(ac);
      client.commandBus.stream(new ChurnAsyncCommand(1e9), () => {}, undefined, ac.signal);
    }

    await sleep(15);
    cancels.forEach((c) => c());
    aborts.forEach((a) => a.abort());

    // every other round, re-register while the cancelled streams are still winding down
    if (round % 2 === 0) {
      server.commandBus.unregister(ChurnAsyncCommand);
      server.commandBus.unregister(ChurnCallbackCommand);
      registerChurnHandlers(server.commandBus, counters);
    }
    await sleep(10);
  }

  await sleep(150);

  expect(completed).toEqual(ROUNDS * clients.length * 2);
  expect(counters.asyncOpen).toBe(0);
  expect(counters.cbOpen).toBe(0);

  expect(totalListeners(server.portChannelPlugin)).toEqual(serverBaseline.listeners);
  expect((server.portChannelPlugin as any).commandSubscriptions.size).toEqual(
    serverBaseline.subscriptions,
  );
  expect((server.portChannelPlugin as any).commandCleanups.size).toEqual(serverBaseline.cleanups);

  clients.forEach((c, i) => {
    expect(totalListeners(c.portChannelPlugin)).toEqual(clientBaselines[i]);
    expect((c.portChannelPlugin as any).responseSubscriptions.size).toBe(0);
  });
  for (const n of nodes) {
    expect((n.portChannelPlugin as any).bufferedEvents.size).toBe(0);
  }
});

test("PortChannelPlugin - a server stops streams when the consuming peer disconnects", async () => {
  const nodes = getNodes(2, { bufferTimeout: 20 });
  const counters: ChurnCounters = { asyncOpen: 0, cbOpen: 0 };
  registerChurnHandlers(nodes[0].commandBus, counters);

  nodes[1].commandBus.stream(new ChurnAsyncCommand(1e9), () => {});
  nodes[1].commandBus.stream(new ChurnCallbackCommand(1e9), () => {});
  await sleep(20);
  expect(counters.asyncOpen).toBe(1);
  expect(counters.cbOpen).toBe(1);

  // The consumer vanishes without sending any unsubscribe.
  nodes[0].portChannelPlugin.removePort(nodes[0].port, nodes[1].portChannelPlugin.id);
  await sleep(60);

  expect(counters.asyncOpen).toBe(0);
  expect(counters.cbOpen).toBe(0);
});
