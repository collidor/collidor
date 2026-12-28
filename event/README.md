# @collidor/event

[![Codecov](https://codecov.io/gh/collidor/event/branch/main/graph/badge.svg)](https://codecov.io/gh/collidor/event)
[![npm version](https://img.shields.io/npm/v/@collidor/event)](https://www.npmjs.com/package/@collidor/event)
[![License: MIT](https://img.shields.io/badge/License-MIT-yellow.svg)](https://opensource.org/licenses/MIT)

A lightweight event system with cross-context communication. Perfect for modern web apps, workers, and distributed systems.

---

## Installation

```bash
npm install @collidor/event
```

The package is also published on JSR:

```bash
deno add jsr:@collidor/event
```

---

## Core Features

- Class-based event system with strict typing
- Cross-context communication (Window ↔ Worker ↔ Tab) through `PortChannel`
- Works with any `MessagePortLike`: `BroadcastChannel`, `MessageChannel`, `Worker`, `SharedWorker`, `WebSocket` (via `WebSocketAdapter`) and `window` custom events (via `WindowCustomEventPort`)
- Context propagation & AbortController integration
- Event buffering, peer availability tracking, optional heartbeat

## Basic Usage

### Using Class Inheritance

```ts [Event Definition]
import { Event } from "@collidor/event";

class UserUpdate extends Event<{ id: string }> {}
class SystemAlert extends Event<string> {}
```

```ts [Event Bus]
import { EventBus } from "@collidor/event";

const bus = new EventBus();

// Subscribe (returns an unsubscribe function)
const off = bus.on(UserUpdate, (data) => {
  console.log(`User ${data.id} updated`);
});

// Subscribe to several events with one handler
bus.on([UserUpdate, SystemAlert], (data) => {
  console.log("something happened", data);
});

// Publish
bus.emit(new UserUpdate({ id: "123" }));

off();
```

Subscriptions can also be tied to an `AbortSignal`:

```ts
const controller = new AbortController();
bus.on(SystemAlert, (message) => console.log(message), controller.signal);

controller.abort(); // removes the handler
```

Events are matched by **class name**. `bus.emitByName("SystemAlert", "payload")` emits by name without an instance.

### Using `createEvent` (Bundler / Minification Safe)

When bundling for production, JavaScript minifiers often mangle class names (e.g. `class UserUpdate` becomes `class a`). Since the event bus and channels (`PortChannel`, `WindowCustomEventPort`) route and serialize events using their constructor name, `createEvent` provides a type-safe way to define events with a fixed, unminifiable name:

```typescript
import { createEvent, EventBus } from "@collidor/event";

// Define event with explicit payload type and name: createEvent<PayloadType>("EventName")
export const UserUpdate = createEvent<{ id: string }>("UserUpdate");

// Void events (no arguments required):
export const UserLoggedOut = createEvent<void>("UserLoggedOut");

const bus = new EventBus();

bus.on(UserUpdate, (data) => {
  console.log(`User ${data.id} updated`);
});

bus.on(UserLoggedOut, () => {
  console.log("User logged out");
});

bus.emit(new UserUpdate({ id: "123" }));
bus.emit(new UserLoggedOut());
```

`createEvent` throws a `TypeError` when the name is empty.

---

## Cross-Context Patterns

The `PortChannel` is the main exported channel. It accepts `MessagePortLike` ports (an object with a `postMessage` method and an `onmessage` property callback), so browser APIs like `BroadcastChannel`, `MessageChannel`, `Worker` and `SharedWorker` work out of the box. For other transports use the bundled adapters (`WebSocketAdapter`, `WindowCustomEventPort`, see below) or implement `MessagePortLike` yourself.

Pass the channel to the bus (`new EventBus({ channel })`): every `on` is announced to the connected peers, and every `emit` is published to the peers that announced a subscription for that event (and also delivered to local handlers). Events are never echoed back to their sender.

The PortChannel will not emit events to ports that didn't send a message first telling that it has a subscriber for such event. Events emitted while nobody is subscribed are buffered (up to `bufferTimeout`, 5000 ms by default) and flushed when the first subscriber appears.

### 1. BroadcastChannel (Tab-to-Tab)

```ts [events.ts]
import { Event } from "@collidor/event";

export class TabMessage extends Event<string> {}
```

```ts [Tab A]
import { PortChannel, EventBus } from "@collidor/event";
import { TabMessage } from "./events";

const channel = new PortChannel();
const bus = new EventBus({ channel });
channel.addPort(new BroadcastChannel("app-channel"));

bus.emit(new TabMessage("Hello from Tab A!"));
```

```ts [Tab B]
import { PortChannel, EventBus } from "@collidor/event";
import { TabMessage } from "./events";

const channel = new PortChannel();
const bus = new EventBus({ channel });
channel.addPort(new BroadcastChannel("app-channel"));

bus.on(TabMessage, (msg) => {
  console.log("Received:", msg); // "Hello from Tab A!"
});
```

---

### 2. SharedWorker (Multi-Context)

```ts [events.ts]
import { Event } from "@collidor/event";

export class TaskEvent extends Event<{ id: string }> {}
```

```ts [Page]
import { PortChannel, EventBus } from "@collidor/event";
import { TaskEvent } from "./events";

const channel = new PortChannel();
const bus = new EventBus({ channel });
const worker = new SharedWorker("worker.js");

channel.addPort(worker.port);

bus.emit(new TaskEvent({ id: "shared-task" }));
```

```ts [worker.js]
import { PortChannel, EventBus } from "@collidor/event";
import { TaskEvent } from "./events";

const channel = new PortChannel();
const bus = new EventBus({ channel });

// Handle new connections
self.onconnect = (event) => {
  const port = event.ports[0];
  channel.addPort(port);
};

bus.on(TaskEvent, ({ id }) => {
  console.log("Processing shared task:", id);
});
```

---

### 3. WebSocket

`WebSocketAdapter` wraps a `WebSocket` into a `MessagePortLike`: it queues outgoing messages until the socket is open, JSON-encodes them (or uses `options.serializer` / `options.parser`), optionally sends `{ type: "auth", ...await options.auth() }` right after connecting, and reports a closed socket through `onmessageerror`.

```ts
import { PortChannel, EventBus, WebSocketAdapter } from "@collidor/event";

const channel = new PortChannel();
const bus = new EventBus({ channel });

const adapter = WebSocketAdapter.createBridge(channel).connect(
  new WebSocket("wss://example.com/events"),
  { auth: async () => ({ token: "secret" }) },
);
```

---

### 4. `window` custom events (same page / frames)

`WindowCustomEventPort` is a `MessagePortLike` that sends messages as `CustomEvent`s on `window` (or any `EventTarget`), identified by `eventName` (default `"collidor:message"`).

```ts
import { PortChannel, EventBus, WindowCustomEventPort } from "@collidor/event";

const channel = new PortChannel();
const bus = new EventBus({ channel });

const { port, disconnect } = WindowCustomEventPort.createBridge(channel, {
  eventName: "my-app", // the second argument may also be just the event name string
});

// later
disconnect(); // removes the port from the channel and closes it
```

Options (`WindowCustomEventPortOptions`): `eventName`, `target`, `id`, `peerId` (restrict to one peer), `serializer` / `parser` for the message data.

---

## Advanced Patterns

### Context Propagation

```ts
class RequestEvent extends Event<string> {}

const bus = new EventBus({
  context: { requestId: "123" },
});

bus.on(RequestEvent, (data, ctx) => {
  console.log(ctx.requestId); // "123"
});

// Override per emission
bus.emit(new RequestEvent("payload"), { requestId: "temp" });
```

### Availability of remote subscribers

```ts
channel.isAvailable("TabMessage"); // true while at least one peer subscribed to it
channel.getAvailable(); // names of all events with remote subscribers
const stop = channel.onAvailabilityChange((name, isAvailable) => {
  /* ... */
});
```

### Targeted / single-consumer publishing

`channel.publish(name, data, { singleConsumer: true })` delivers the event to **one** subscribed peer (round robin) instead of all of them; add `target: peerId` to choose the peer. `@collidor/command` uses this to send requests, acknowledgements and responses.

### Heartbeat and cleanup

```ts
const channel = new PortChannel({
  heartbeat: { enabled: true, interval: 5000, timeout: 15000 }, // disabled unless `enabled`; interval/timeout shown at their defaults
});

// Peers that stay silent for `timeout` ms are dropped.
// Closes all ports (peers are told with a closeEvent) and stops timers:
channel[Symbol.dispose]();
```

---

## API Overview

### EventBus

`new EventBus({ context?, channel? })`

- `on(event | event[], handler, signal?)` - returns an unsubscribe function; handlers receive `(data, context)`
- `off(event | event[], handler)`
- `emit(event, context?)`
- `emitByName(name, data, context?)`

### `Event`, `createEvent`

- `abstract class Event<T>`: payload in `event.data`
- `createEvent<T>(name)`: returns an event class with a fixed `name`

### PortChannel

`new PortChannel(options?)`

- `addPort(port)` - connects a port and returns a function that disconnects it
- `removePort(port, source?)`
- `publish(name, data, { singleConsumer?, target? }?)`
- `subscribe(name | name[], callback)` - callback receives `(data, context, dataEvent)`
- `unsubscribe(name | name[], callback?)`
- `isAvailable(name)`, `getAvailable()`, `onAvailabilityChange(callback)`
- `on(type, callback)` / `off(type, callback)` - lifecycle notifications, `type` is one of `PortEventTypes` (`"dataEvent"`, `"subscribeEvent"`, `"unsubscribeEvent"`, `"startEvent"`, `"startAckEvent"`, `"pingEvent"`, `"pongEvent"`, `"closeEvent"`, `"connectEvent"`, `"disconnectEvent"`, `"disposedEvent"`, `"all"`)
- `sendRequestWithFailover(name, data, { timeout?, ackTimeout? }?)` / `sendStreamWithFailover(...)` - request/response and streaming over the channel with acknowledgement and failover between peers (building blocks of `@collidor/command`)
- `[Symbol.dispose]()`

Options (`PortChannelOptions`):

| Option                                                                           | Description                                                            |
| -------------------------------------------------------------------------------- | ---------------------------------------------------------------------- |
| `id`                                                                             | Identifier of this end (default `crypto.randomUUID()`)                 |
| `context`                                                                        | Context passed to subscribers                                          |
| `serializer`                                                                     | `{ serialize, deserialize }` (default JSON string)                     |
| `bufferTimeout`                                                                  | Max time events are buffered while nobody subscribes (default 5000 ms) |
| `requestTimeout` / `commandTimeout`                                              | Response timeout of requests (default 5000 ms)                         |
| `ackTimeout`                                                                     | Acknowledgement timeout of requests (default 500 ms)                   |
| `heartbeat`                                                                      | `{ enabled?, interval?, timeout? }`                                    |
| `onConnect`, `onDisconnect`, `onStart`, `onSubscribe`, `onUnsubscribe`, `onData` | Hooks                                                                  |

Other exports: `WebSocketAdapter`, `WindowCustomEventPort`, `PortEvents`, `PortEventTypes`, and the types `Channel`, `MessagePortLike`, `Serializer`, `Clonable`, `DataEvent`, `SubscribeEvent`, `UnsubscribeEvent`, `StartEvent`, `StartAckEvent`, `PingEvent`, `PongEvent`, `CloseEvent`, `ChannelEvent`, `VerboseLevel`, `EventHandler`, `Type`, `EventConstructor`, `EventArgs`, `HeartbeatOptions`, `PortChannelOptions`, `WebSocketAdapterOptions`, `WindowCustomEventPortOptions`, `WindowCustomEventBridge`, `WindowCustomEventPayload`.

#### PortChannel sequence diagram

```mermaid
sequenceDiagram
    participant S as Server PortChannel
    participant MP as MessagePort
    participant C as Client PortChannel

    %% Server adds a MessagePort (acts as connecting port)
    S->>MP: addPort(port)
    Note over S,MP: Server attaches MessagePort

    %% MessagePort forwards startEvent to the Client
    MP->>C: onmessage({type: "startEvent"})
    Note over C: Client receives startEvent and sets up message handlers

    %% Client subscribes to "TestEvent"
    C->>MP: postMessage({type:"subscribeEvent", name:"TestEvent"})
    Note over C: Client tells that it has a subscription for "TestEvent"

    %% MessagePort delivers subscribeEvent to Server
    MP->>S: onmessage({type:"subscribeEvent", name:"TestEvent"})
    Note over S: Server calls addPortSubscription("TestEvent")

    %% If the Server had buffered events for "TestEvent", flush them:
    alt Buffered events exist for "TestEvent"
      S->>MP: postMessage(buffered dataEvent for "TestEvent")
      MP->>C: onmessage(buffered dataEvent for "TestEvent")
    else
      Note over S: No buffered events to flush
    end

    %% Now, the Server publishes a new event "TestEvent"
    S->>S: publish("TestEvent", data)
    alt Subscriber exists
      S->>MP: postMessage({type:"dataEvent", name:"TestEvent", data})
      MP->>C: onmessage({type:"dataEvent", name:"TestEvent", data})
      Note over C: Client processes the dataEvent
    else
      S->>S: Buffer event "TestEvent" with timeout
      Note over S: Event buffered until a subscriber appears
    end

```

---

## Related packages

- [`@collidor/command`](https://github.com/collidor/command) - command bus whose `PortChannelPlugin` is built on `PortChannel`
- [`@collidor/observable-event`](https://github.com/collidor/observable-event) - RxJS `Observable` wrapper around `EventBus`

---

## Development

```bash [Commands]
# Install dependencies
npm install

# Run tests (requires Deno)
npm test

# Build project
npm run build
```

---

_MIT License | © 2024 [Alykam Burdzaki](https://alykam.com)_
_[Report Issues](https://github.com/collidor/event/issues)_
