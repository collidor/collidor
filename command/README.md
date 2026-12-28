[![Codecov](https://codecov.io/gh/collidor/command/branch/main/graph/badge.svg)](https://codecov.io/gh/collidor/command)
[![npm version](https://img.shields.io/npm/v/@collidor/command)](https://www.npmjs.com/package/@collidor/command)
[![License: MIT](https://img.shields.io/badge/License-MIT-yellow.svg)](https://opensource.org/licenses/MIT)

# Command

A lightweight, type-safe command pattern implementation with plugin support:

- 🚀 Small and dependency-free (`@collidor/event` is only needed for the cross-context plugins)
- 🔌 Extensible plugin system (HTTP, `MessagePort`/Worker, `window` custom events)
- 🔄 Sync, async, callback-stream and async-generator handlers
- 🛠️ Full TypeScript type inference
- 🌐 Context-aware execution, DI-friendly handler providers, undo/redo history

## Installation

```bash
npm install @collidor/command @collidor/event
```

`@collidor/event` is a peer dependency (used by the `PortChannelPlugin` and `WindowCustomEventPlugin`). The package is also published on JSR:

```bash
deno add jsr:@collidor/command
```

## Features

- Type-safe command execution - the return type of `execute` is taken from the command class
- Three buses - `CommandBus` (synchronous), `AsyncCommandBus` (Promises + async generators) and the abstract `BaseCommandBus` they share
- Plugin architecture - intercept execution or forward commands to HTTP servers, workers, other tabs, ...
- Flexible context - carry execution state through a context object
- Streams - callback based (`registerStream` / `stream`) and `AsyncIterable` based (`registerStreamAsync` / `streamAsync`)
- Availability tracking - `isAvailable`, `onAvailabilityChange`, `waitFor`, `unregister`
- DI providers - resolve handlers lazily from a container
- Undo / redo - `CommandHistoryManager`

## Basic Usage

### Using Class Inheritance

```typescript
import { Command, CommandBus } from "@collidor/command";

// 1. Define command: Command<PayloadType, ReturnType>
class CreateUser extends Command<{ name: string }, { id: string }> {}

// 2. Create bus
const bus = new CommandBus();

// 3. Register handler
bus.register(CreateUser, (command, context) => ({
  id: Math.random().toString(36).slice(2, 11),
}));

// 4. Execute (type inferred as { id: string })
const user = bus.execute(new CreateUser({ name: "Alice" }));
```

The payload is available as `command.data`. Handlers receive `(command, context, meta?)`.

### Using `createCommand` (Bundler / Minification Safe)

When bundling for production, JavaScript minifiers often mangle class names (e.g. `class CreateUser` becomes `class a`). Since the bus, DI provider, and networking plugins (`httpPlugin`, `portChannelPlugin`, `windowCustomEventPlugin`) route commands using their constructor name, `createCommand` provides a type-safe way to define commands with a fixed, unminifiable name:

```typescript
import { createCommand, CommandBus } from "@collidor/command";

// createCommand<PayloadType, ReturnType>("CommandName")
export const CreateUser = createCommand<{ name: string }, { id: string }>("CreateUser");

// Void payload command: the constructor argument becomes optional
export const PingCommand = createCommand<void, string>("PingCommand");

const bus = new CommandBus();

bus.register(CreateUser, (command) => ({
  id: "user_123",
}));

bus.register(PingCommand, () => "pong");

const user = bus.execute(new CreateUser({ name: "Alice" }));
const pong = bus.execute(new PingCommand());
```

`createCommand` throws a `TypeError` if the name is empty.

### Registering several commands at once

`register` (and `registerStream` / `registerStreamAsync`) also accept a command type, or an array of them, **without** a handler. Such commands are marked as "provided": their handler is resolved on demand by the bus [`provider`](#handler-providers-dependency-injection) (or by a plugin).

## Buses

| Class             | `execute()` returns                      | Handlers may return                              |
| ----------------- | ---------------------------------------- | ------------------------------------------------ |
| `CommandBus`      | the command's return type, synchronously | the command's return type (strictly synchronous) |
| `AsyncCommandBus` | `Promise<ReturnType>`                    | a value or a `Promise`                           |

Both extend `BaseCommandBus`, which provides streams, availability tracking, providers and `unregister`. If no handler (and no plugin) is available, `execute` throws `No handler registered for <Name>` (`AsyncCommandBus` rejects).

### Async commands

```typescript
import { AsyncCommandBus, createCommand } from "@collidor/command";

const GetUser = createCommand<string, { name: string }>("GetUser");

const bus = new AsyncCommandBus();

bus.register(GetUser, async (command) => {
  await new Promise((resolve) => setTimeout(resolve, 5));
  return { name: command.data };
});

const user = await bus.execute(new GetUser("Alice")); // { name: "Alice" }
```

## Streams

### Callback streams (`CommandBus` and `AsyncCommandBus`)

`registerStream` registers a handler that pushes frames with `next(data, done, error?)` and may return a teardown function. `stream` runs it and returns a function that cancels the stream.

```typescript
import { Command, CommandBus } from "@collidor/command";

class Countdown extends Command<number, number> {}

const bus = new CommandBus();

bus.registerStream(Countdown, (command, context, next) => {
  let i = command.data;
  const timer = setInterval(() => {
    if (i === 0) {
      clearInterval(timer);
      next(undefined as any, true); // done
      return;
    }
    next(i--, false);
  }, 100);
  return () => clearInterval(timer); // teardown
});

const stop = bus.stream(new Countdown(3), (data, done, error) => {
  console.log(data, done, error); // 3 false undefined, 2 false undefined, 1 false undefined, undefined true undefined
});

// stop(); // cancel early. An AbortSignal can also be passed as 4th argument of `stream`
```

Errors thrown by the producer are delivered to the callback as a final `done` frame (`next(null, true, error)`). Frames after `done` (or after cancelling) are dropped.

### Async stream methods (`AsyncCommandBus` only)

`registerStreamAsync` and `streamAsync` are defined on `AsyncCommandBus` (they do not exist on `CommandBus`). A handler returns an `AsyncIterable` (e.g. an `async function*`) and the result is consumed with `for await … of`:

```typescript
import { AsyncCommandBus, Command } from "@collidor/command";

class UpdateUser extends Command<number, { status: string }> {}

const commandBus = new AsyncCommandBus();

commandBus.registerStreamAsync(UpdateUser, async function* (command, context) {
  for (let i = 0; i < command.data; i++) {
    await new Promise((resolve) => setTimeout(resolve, 100));
    yield { status: `update-${i}` };
  }
});

for await (const result of commandBus.streamAsync(new UpdateUser(3))) {
  console.log(result);
}
// { status: 'update-0' }
// { status: 'update-1' }
// { status: 'update-2' }
```

Async stream handlers can also be consumed with the callback based `stream(command, callback)`, and handlers registered with `registerStream` can be consumed with `streamAsync`.

## Context

```typescript
interface AppContext {
  requestId: string;
  user: { id: string };
}

const bus = new CommandBus<AppContext>({
  context: {
    requestId: "123",
    user: { id: "system" },
  },
});

bus.register(CreateUser, (cmd, ctx) => {
  console.log(ctx.user.id); // "system"
  return { id: ctx.requestId };
});

bus.execute(new CreateUser({ name: "Alice" })); // uses the bus context
bus.execute(new CreateUser({ name: "Alice" }), { requestId: "abc", user: { id: "u1" } }); // per-call context
```

## Handler providers (dependency injection)

Instead of inline handlers, the bus can resolve a handler lazily from a container. Register the command type without a handler and supply a `provider` that maps the command type to either an object with an `execute(command, context, meta)` method (optionally also `stream` / `streamAsync`) or a plain handler function:

```typescript
import { CommandBus, createCommand } from "@collidor/command";

const Greet = createCommand<string, string>("Greet");

class GreetHandler {
  execute(command: InstanceType<typeof Greet>) {
    return `Hello, ${command.data}!`;
  }
}

const container = new Map<string, unknown>([["Greet", new GreetHandler()]]);

const bus = new CommandBus({
  provider: (commandType, context) => container.get(commandType.name) as any,
});

bus.register(Greet); // no inline handler: resolved through the provider on execute
bus.execute(new Greet("World")); // "Hello, World!"
```

`bus.setProvider(provider)` / `bus.getProvider()` change or read the provider after construction. If the provider returns nothing, `execute` throws `Provider returned no handler for <Name>`.

## Availability

```typescript
const bus = new CommandBus();

bus.isAvailable(CreateUser); // false
bus.isAvailable([CreateUser, Ping]); // true only if all are available
bus.getAvailableCommands(); // string[] of command names (including ones exposed by plugins)

// Notified whenever availability changes. `immediate` (default true) also fires once right away.
const off = bus.onAvailabilityChange(
  CreateUser,
  (isAvailable, name) => {
    console.log(name, isAvailable);
  },
  { immediate: false },
);

// Resolve once the command(s) become available (e.g. a remote peer registered them).
// Rejects on `timeout` (ms) or when `signal` aborts.
await bus.waitFor([CreateUser, Ping], { timeout: 5000, signal: abortController.signal });

bus.unregister(CreateUser); // returns true if something was removed; notifies listeners
off();
```

Commands can be referenced by class, instance or name string. With the `PortChannelPlugin` a command is also available when a connected peer has registered it.

## Plugins

A plugin is an **object** passed as `plugin` option; every member is optional (`BasePlugin`):

| Member                                                                        | Purpose                                                                              |
| ----------------------------------------------------------------------------- | ------------------------------------------------------------------------------------ |
| `handler(command, ctx, next?)`                                                | Intercepts `execute`. `next` is the local handler, `undefined` if none is registered |
| `streamHandler(command, ctx, next, abortSignal?)`                             | Intercepts `stream`; returns a teardown function                                     |
| `install(bus, context)`                                                       | Called once from the bus constructor                                                 |
| `register(Command)`, `registerStream(Command)`, `unregister(Command or name)` | Called when commands are (un)registered on the bus                                   |
| `isAvailable(name)` / `getAvailableCommands()` / `onAvailabilityChange(cb)`   | Expose remotely available commands                                                   |

Use the `CommandBusPlugin` type for `CommandBus` plugins (synchronous `handler`) and `AsyncCommandBusPlugin` for `AsyncCommandBus` plugins (`handler` returns a `Promise`). When a plugin defines `handler`, it is **always** called instead of the default execution, so it is responsible for calling `next`.

### Custom plugin example

```typescript
import { CommandBus, type CommandBusPlugin } from "@collidor/command";

const loggingPlugin: CommandBusPlugin = {
  handler: (command, ctx, handler) => {
    console.log("executing", command.constructor.name);
    if (!handler) throw new Error(`No handler for ${command.constructor.name}`);
    return handler(command, ctx);
  },
};

const bus = new CommandBus({ plugin: loggingPlugin });
```

The return type of `execute` is always taken from the command class (`C[COMMAND_RETURN]`), whatever the plugin returns; use `AsyncCommandBus` when you need Promises.

### HTTP Plugin

The HTTP plugins integrate an `AsyncCommandBus` with HTTP endpoints, on both the client and the server side. They use `fetch`/`Request`/`Response` and require an `AsyncCommandBus`.

#### HTTP Client Plugin

`httpClientPlugin(route, options?)` intercepts command execution and sends an HTTP `POST` with the body `{ "name": <command name>, "data": <payload> }`. If a local handler is registered for the command it takes precedence and no request is made. Options:

- `route`: a `string`, a `URL`, or `(command, context) => string | URL` to build the URL dynamically.
- `headers`: a `Record<string, string>`, a `Headers`, or `(command, context) => Record | Headers`.
- `serializer`: a `CommandSerializer` replacing the default JSON one.
- `requestInit`: extra `RequestInit` merged into the `fetch` call (defaults to `credentials: "same-origin"`).

Non-2xx responses reject with `HTTP error: <status>`.

```ts
import { AsyncCommandBus, createCommand, httpClientPlugin } from "@collidor/command";

const CreateUser = createCommand<{ name: string }, { id: string }>("CreateUser");

const clientPlugin = httpClientPlugin("http://api.example.com/commands", {
  headers: () => ({
    "X-API-Key": "my-secret-key",
  }),
});

const bus = new AsyncCommandBus({ plugin: clientPlugin });

// No local handler: makes an HTTP POST and resolves with the parsed JSON response.
const user = await bus.execute(new CreateUser({ name: "Alice" }));
```

#### HTTP Server Plugin

`httpServerPlugin(options?)` exposes the bus over HTTP. It adds two helpers to the returned plugin:

- `getCommandFromRequest(request)`: deserializes the request and instantiates the matching registered command (rejects with `Command not found: <name>` for unregistered commands).
- `handleRequest(request, context?)`: runs `getCommandFromRequest`, executes the command on the bus and resolves with its result.

Both reject with `Plugin not installed` if the plugin was not passed to a bus.

```ts
import { AsyncCommandBus, createCommand, httpServerPlugin } from "@collidor/command";

const CreateUser = createCommand<{ name: string }, { id: string }>("CreateUser");

const serverPlugin = httpServerPlugin();
const bus = new AsyncCommandBus({ plugin: serverPlugin });

bus.register(CreateUser, (command) => ({
  id: "generated-id-" + command.data.name,
}));

// In your web framework's route handler:
const request = new Request("http://api.example.com", {
  method: "POST",
  headers: { "Content-Type": "application/json" },
  body: JSON.stringify({ name: "CreateUser", data: { name: "Alice" } }),
});

const result = await serverPlugin.handleRequest(request);
// { id: "generated-id-Alice" }
```

#### Customizing Serialization

Both HTTP plugins accept a `serializer` implementing `CommandSerializer<BodyInit>`:

```ts
import { httpClientPlugin, type CommandSerializer } from "@collidor/command";

const customSerializer: CommandSerializer<Blob> = {
  // build the request body (may set headers)
  serialize: (data, headers) => {
    headers.set("Content-Type", "application/octet-stream");
    return new Blob([JSON.stringify(data)], { type: "application/octet-stream" });
  },
  // client side: parse the response
  deserializeResponse: async (response) => {
    if (!response.ok) {
      throw new Error(`HTTP error: ${response.status}`);
    }
    return JSON.parse(await response.text());
  },
  // server side: parse the request into { name, data }
  deserializeRequest: async (request) => JSON.parse(await request.text()),
};

const clientPlugin = httpClientPlugin("http://api.example.com", {
  serializer: customSerializer,
});
```

### PortChannel Plugin

`PortChannelPlugin` extends `PortChannel` from `@collidor/event` and bridges an `AsyncCommandBus` across execution contexts: Web Workers, SharedWorkers, iframes, `BroadcastChannel`, `MessageChannel`, ... Any `MessagePortLike` (an object with `postMessage` and `onmessage`) can be attached with `addPort`.

- A bus **exposes** the commands it registers locally; a bus without a local handler **executes** the command on a connected peer.
- Requests are acknowledged by the peer (`ackTimeout`, default 500 ms) and fail over to the next peer exposing the command if the ack does not arrive; the response must arrive within `commandTimeout` (default 5000 ms).
- Errors thrown by the remote handler reject the caller's promise; `execute`, `stream` and `streamAsync` all work across ports, and cancelling a stream stops the remote one.
- Events published before a peer subscribes are buffered and flushed when it connects; buffered events are dropped after `bufferTimeout` (default 5000 ms).
- Handlers receive `meta = { commandData, dataEvent }` as third argument (the sender is `meta.dataEvent.source`).
- `bus.isAvailable(Cmd)` / `bus.waitFor(Cmd)` also take connected peers into account.

Constructor options (`PortChannelPluginOptions`) are the `PortChannel` options of `@collidor/event` (`id`, `serializer`, `bufferTimeout`, `heartbeat`, `onConnect`, ...) plus `commandTimeout` and `ackTimeout`.

```ts
import { AsyncCommandBus, createCommand, PortChannelPlugin } from "@collidor/command";

const Add = createCommand<{ a: number; b: number }, number>("Add");

const { port1, port2 } = new MessageChannel(); // or a Worker, SharedWorker port, ...

// "Server" side: registers the handler and exposes it over port1
const serverPlugin = new PortChannelPlugin();
const server = new AsyncCommandBus({ plugin: serverPlugin });
server.register(Add, ({ data }) => data.a + data.b);
serverPlugin.addPort(port1);

// "Client" side: no local handler, so the command is sent to the peer
const clientPlugin = new PortChannelPlugin({ commandTimeout: 2000 });
const client = new AsyncCommandBus({ plugin: clientPlugin });
clientPlugin.addPort(port2);

await client.waitFor(Add);
const sum = await client.execute(new Add({ a: 1, b: 2 })); // 3
```

### WindowCustomEvent Plugin

`WindowCustomEventPlugin` (factory: `windowCustomEventPlugin(options?)`) is a `PortChannelPlugin` that talks over `CustomEvent`s dispatched on `window` (or any `EventTarget`), so several buses in the same page, or in different frames sharing a target, can call each other with the same API. Extra options: `eventName` (default `"collidor:message"`), `target`, `port` (bring your own port) and `portOptions`.

```ts
import { AsyncCommandBus, createCommand, windowCustomEventPlugin } from "@collidor/command";

const Add = createCommand<{ a: number; b: number }, number>("Add");

const pluginA = windowCustomEventPlugin({ eventName: "my-app" });
const pluginB = windowCustomEventPlugin({ eventName: "my-app" });

const busA = new AsyncCommandBus({ plugin: pluginA });
const busB = new AsyncCommandBus({ plugin: pluginB });

busB.register(Add, ({ data }) => data.a + data.b);

await busA.waitFor(Add);
await busA.execute(new Add({ a: 2, b: 3 })); // 5

pluginA[Symbol.dispose]();
pluginB[Symbol.dispose]();
```

Also exported: `WindowCustomEventPort` (a `MessagePortLike` over custom events, with `WindowCustomEventPort.createBridge(channel)`), `WindowCustomEventMessageChannel` / `createWindowCustomEventMessageChannel()` (a `MessageChannel`-like pair of connected ports).

## Undo / Redo: `CommandHistoryManager`

`CommandHistoryManager` wraps a (synchronous) `CommandBus` and records, for every executed command, the inverse command needed to undo it.

```typescript
import { CommandHistoryManager, createCommand } from "@collidor/command";

const Add = createCommand<number, void>("Add");
const Remove = createCommand<number, void>("Remove");

const items: number[] = [];
const history = new CommandHistoryManager({ maxHistory: 50 }); // default 10

history.register(Add, (cmd) => {
  items.push(cmd.data);
});
history.register(Remove, (cmd) => {
  items.splice(items.indexOf(cmd.data), 1);
});

// execute(command, inverse, optionsOrContext?, description?)
history.execute(new Add(1), new Remove(1), undefined, "Add 1");
history.execute(new Add(2), new Remove(2), { description: "Add 2", source: "menu" });
// items: [1, 2]

history.undo(); // items: [1]
history.redo(); // items: [1, 2]

// Batches are undone/redone as one step
history.beginBatch("Add many");
history.execute(new Add(3), new Remove(3));
history.execute(new Add(4), new Remove(4));
history.endBatch();

// The inverse can be derived from the result
const Create = createCommand<string, number>("Create");
const Delete = createCommand<number, void>("Delete");
history.register(Create, () => 42);
history.register(Delete, (cmd) => {
  /* ... */
});
history.execute(new Create("x"), (id) => new Delete(id));

const unsubscribe = history.subscribe(() => {
  console.log(history.canUndo, history.canRedo, history.undoCount, history.redoCount);
});
```

| Member                                                     | Description                                                                                                                        |
| ---------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------- |
| `execute(cmd, inverse, optionsOrContext?, description?)`   | Executes on the default (or `options.bus`) bus and records the entry; clears the redo stack                                        |
| `undo(context?)` / `redo(context?)`                        | Executes the inverse / forward command; return the entry, or `null` if nothing to do                                               |
| `canUndo`, `canRedo`, `undoCount`, `redoCount`             | State getters                                                                                                                      |
| `beginBatch(name?)`, `endBatch()`, `cancelBatch()`         | Group several executions into one undo step (`cancelBatch` discards the pending group; commands already executed are not reverted) |
| `register(Command, handler, bus?)`                         | Register a handler on the default (or given) bus                                                                                   |
| `registerBus(bus, name?)`, `getBus(name)`, `getAllBuses()` | Manage additional buses used by `options.bus`                                                                                      |
| `setMaxHistory(n)`, `getMaxHistory()`                      | Limit of entries kept per stack (minimum 1)                                                                                        |
| `getHistory()`, `clear()`, `subscribe(listener)`           | Inspect entries, reset, observe changes                                                                                            |

`ExecuteCommandOptions` is `{ bus?, context?, description?, source? }`. An object passed as third argument is treated as options only if all its keys are among those four; otherwise it is used as the context.

A shared instance is also exported: `globalCommandHistory`, `getGlobalCommandHistory()` and `resetGlobalCommandHistory()` (clears it).

## API Documentation

### `CommandBus<TContext, TPlugin>` / `AsyncCommandBus<TContext, TPlugin>`

```ts
new CommandBus({ context?, plugin?, provider? }) // all options optional
```

| Method                                          | Description                                                                                 |
| ----------------------------------------------- | ------------------------------------------------------------------------------------------- |
| `register(Cmd, handler)`                        | Register a command handler (`register(Cmd or Cmd[])` without handler = provided)            |
| `execute(cmd, context?)`                        | Execute a command with type inference                                                       |
| `registerStream(Cmd, handler)`                  | Register a callback stream handler `(cmd, ctx, next, meta?) => teardown?`                   |
| `stream(cmd, callback, context?, abortSignal?)` | Execute a stream command, calling `callback(data, done, error?)`; returns a cancel function |
| `registerStreamAsync(Cmd, handler)`             | `AsyncCommandBus` only: register a handler returning an `AsyncIterable`                     |
| `streamAsync(cmd, context?)`                    | `AsyncCommandBus` only: returns an `AsyncGenerator` of results                              |
| `unregister(Cmd, cmd or name)`                  | Remove a command's handlers; returns `true` if something was removed                        |
| `isAvailable(Cmd, cmd, name or array)`          | Whether a handler (local, provided or remote) exists                                        |
| `getAvailableCommands()`                        | Names of all available commands                                                             |
| `onAvailabilityChange(cmds, cb, options?)`      | Subscribe to availability changes; returns an unsubscribe function                          |
| `waitFor(cmds, { timeout?, signal? })`          | Promise resolved once the command(s) are available                                          |
| `setProvider(p)` / `getProvider()`              | Change / read the DI handler provider                                                       |

Exported types: `Command`, `COMMAND_RETURN`, `CommandArgs`, `CommandConstructor`, `CommandBusOptions`, `CommandBusPlugin`, `AsyncCommandBusPlugin`, `BasePlugin`, `PluginHandler`, `AsyncPluginHandler`, `StreamPluginHandler`, `CommandHandlerProvider`, `CommandHandlerInstance`, `CommandHandlerFunction`, `AvailabilityCallback`, `AvailabilityChangeOptions`, `WaitForOptions`, `CommandSerializer`, `PortChannelPluginOptions`, `WindowCustomEventPluginOptions`, `WindowCustomEventPortOptions`, `WindowCustomEventBridge`, `CommandHistoryEntry`, `CommandHistoryManagerOptions`, `ExecuteCommandOptions`, `Type`.

## Related packages

- [`@collidor/event`](https://github.com/collidor/event) - the event bus and `PortChannel` this package builds on
- [`@collidor/observable-command`](https://github.com/collidor/observable-command) - `ObservableCommandBus`: the same API returning RxJS `Observable`s

# Contribution

1. Fork repository
2. Create feature branch (git checkout -b feature/fooBar)
3. Commit changes (git commit -am 'Add some fooBar')
4. Push to branch (git push origin feature/fooBar)
5. Create new Pull Request

# License

MIT © Alykam Burdzaki
