[![Codecov](https://codecov.io/gh/collidor/observable-command/branch/main/graph/badge.svg)](https://codecov.io/gh/collidor/observable-command)
[![npm version](https://img.shields.io/npm/v/@collidor/observable-command)](https://www.npmjs.com/package/@collidor/observable-command)
[![License: MIT](https://img.shields.io/badge/License-MIT-yellow.svg)](https://opensource.org/licenses/MIT)

# Observable Command

An [RxJS](https://rxjs.dev) flavoured command bus built on [`@collidor/command`](https://github.com/collidor/command). `ObservableCommandBus.execute()` always returns an `Observable`, and handlers can return an `Observable`, a `Promise` or a plain value. Commands can also be streamed across Workers, tabs and other contexts with the bundled `PortChannelPlugin`.

## Installation

```bash
npm install @collidor/observable-command @collidor/command @collidor/event rxjs
```

`rxjs` (`^7`) and `@collidor/event` are peer dependencies; `@collidor/command` is a regular dependency, install it too because you import `Command` / `createCommand` from it. The package is also published on JSR:

```bash
deno add jsr:@collidor/observable-command
```

## Basic Usage

```typescript
import { Command } from "@collidor/command";
import { ObservableCommandBus } from "@collidor/observable-command";
import { interval, take } from "rxjs";

class Search extends Command<string, string[]> {}
class Tick extends Command<number, number> {}
class Double extends Command<number, number> {}

const bus = new ObservableCommandBus();

// A handler may return an Observable ...
bus.register(Tick, (command) => interval(100).pipe(take(command.data)));
// ... a Promise ...
bus.register(Search, async (command) => [command.data, "b"]);
// ... or a plain value.
bus.register(Double, (command) => command.data * 2);

bus.execute(new Tick(3)).subscribe({
  next: (value) => console.log("tick", value), // 0, 1, 2
  complete: () => console.log("done"),
});

bus.execute(new Search("a")).subscribe(console.log); // ["a", "b"]
bus.execute(new Double(21)).subscribe(console.log); // 42
```

`createCommand("Name")` from `@collidor/command` works the same way (and is minification safe).

### Errors

Errors never throw synchronously: they are delivered through the Observable's `error` channel - both a missing handler (`No handler registered for <Name>`) and an exception thrown by a handler (or a rejected Promise / erroring Observable).

```typescript
bus.execute(new Unregistered()).subscribe({
  error: (err) => console.error(err.message), // "No handler registered for Unregistered"
});
```

### Context

```typescript
const bus = new ObservableCommandBus<{ user: string }>({
  context: { user: "system" },
});

bus.register(Whoami, (command, context) => context.user);

bus.execute(new Whoami()).subscribe(console.log); // "system"
bus.execute(new Whoami(), { user: "alice" }).subscribe(console.log); // "alice"
```

### Streams: `observe`

Handlers registered with `registerStream` (inherited from `@collidor/command`'s `BaseCommandBus`, callback based `next(data, done, error?)`) are exposed as Observables with `observe(command, context?, abortSignal?)`. Unsubscribing tears the stream down.

```typescript
class Countdown extends Command<number, number> {}

bus.registerStream(Countdown, (command, context, next) => {
  let i = command.data;
  const timer = setInterval(() => {
    if (i === 0) {
      clearInterval(timer);
      next(undefined as any, true); // complete
      return;
    }
    next(i--, false);
  }, 100);
  return () => clearInterval(timer); // teardown on unsubscribe
});

bus.observe(new Countdown(3)).subscribe(console.log); // 3, 2, 1
```

## Plugins

A plugin is an object passed as `plugin` (type `ObservableCommandBusPlugin`): `handler(command, context, next?)` intercepts `execute` and must return an `Observable` (`next` is the local handler, `undefined` if none), and `streamHandler`, `install`, `register`, ... are inherited from the `BasePlugin` of `@collidor/command`.

### PortChannel Plugin

`PortChannelPlugin` (a `PortChannel` from `@collidor/event`) bridges buses across `MessagePort`s, Workers, SharedWorkers, `BroadcastChannel`s, ... A bus exposes the commands registered locally and executes the ones it lacks on a connected peer. Observables returned by a remote handler are streamed value by value; unsubscribing cancels the remote subscription. Requests are acknowledged (`ackTimeout`, default 500 ms) and fail over to another peer when no ack arrives; `commandTimeout` (default 5000 ms) bounds the wait for the remote response. Errors thrown remotely arrive in the caller's `error` channel. `isAvailable`, `onAvailabilityChange` and `waitFor` also account for connected peers.

```typescript
import { createCommand } from "@collidor/command";
import { ObservableCommandBus, PortChannelPlugin } from "@collidor/observable-command";
import { take, timer } from "rxjs";

const Count = createCommand<number, number>("Count");

const { port1, port2 } = new MessageChannel(); // or a Worker, SharedWorker port, ...

// Provider side
const serverPlugin = new PortChannelPlugin();
const server = new ObservableCommandBus({ plugin: serverPlugin });
server.register(Count, (command) => timer(0, 100).pipe(take(command.data)));
serverPlugin.addPort(port1);

// Consumer side: no local handler -> executed remotely
const clientPlugin = new PortChannelPlugin({ commandTimeout: 2000 });
const client = new ObservableCommandBus({ plugin: clientPlugin });
clientPlugin.addPort(port2);

await client.waitFor(Count);
client.execute(new Count(3)).subscribe(console.log); // 0, 1, 2
```

`PortChannelPluginOptions` are the `PortChannel` options of `@collidor/event` (`id`, `serializer`, `bufferTimeout`, `heartbeat`, ...) plus `commandTimeout` and `ackTimeout`. Free the plugin with `plugin[Symbol.dispose]()`.

## API

### `ObservableCommandBus<TContext, TPlugin>`

`new ObservableCommandBus({ context?, plugin? })`

| Method                                                                                                             | Description                                                                             |
| ------------------------------------------------------------------------------------------------------------------ | --------------------------------------------------------------------------------------- |
| `register(Command, handler)`                                                                                       | Handler returns `Observable`, `Promise` or a value (`(command, context, meta?) => ...`) |
| `execute(command, context?)`                                                                                       | Returns an `Observable` of the command's return type                                    |
| `observe(command, context?, abortSignal?)`                                                                         | Observable view of a `registerStream` handler                                           |
| `registerStream`, `stream`, `unregister`, `isAvailable`, `getAvailableCommands`, `onAvailabilityChange`, `waitFor` | Inherited from `BaseCommandBus` (`@collidor/command`)                                   |

Exports: `ObservableCommandBus`, `PortChannelPlugin` and the types `ObservableCommandBusPlugin`, `ObservablePluginHandler`, `PortChannelPluginOptions`, `PortChannelPluginMetadata`, `CommandDataEvent`, `CommandResponseEvent`, `CommandUnsubscribeEvent`, `CommandAckEvent`.

## Related packages

- [`@collidor/command`](https://github.com/collidor/command) - the base `Command`, `createCommand`, `CommandBus` and `AsyncCommandBus`
- [`@collidor/event`](https://github.com/collidor/event) - `PortChannel` used for cross-context transport
- [`@collidor/observable-event`](https://github.com/collidor/observable-event) - the same idea for events

# License

MIT © Alykam Burdzaki
