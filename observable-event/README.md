[![Codecov](https://codecov.io/gh/collidor/observable-event/branch/main/graph/badge.svg)](https://codecov.io/gh/collidor/observable-event)
[![npm version](https://img.shields.io/npm/v/@collidor/observable-event)](https://www.npmjs.com/package/@collidor/observable-event)
[![License: MIT](https://img.shields.io/badge/License-MIT-yellow.svg)](https://opensource.org/licenses/MIT)

# Observable Event

An [RxJS](https://rxjs.dev) wrapper around the [`@collidor/event`](https://github.com/collidor/event) `EventBus`. `ObservableEventBus.on()` returns an `Observable` of event payloads, so events can be filtered, mapped, debounced and combined with the full RxJS operator set, and unsubscribing is plain RxJS teardown.

## Installation

```bash
npm install @collidor/observable-event @collidor/event rxjs
```

`rxjs` (`^7`) is a peer dependency. `@collidor/event` is a regular dependency, but you import `Event` / `createEvent` / `PortChannel` from it, so install it directly too. The package is also published on JSR:

```bash
deno add jsr:@collidor/observable-event
```

## Usage

```typescript
import { Event, createEvent } from "@collidor/event";
import { ObservableEventBus } from "@collidor/observable-event";
import { filter, map } from "rxjs";

class UserUpdate extends Event<{ id: string }> {}
class SystemAlert extends Event<string> {}
const Cleared = createEvent<void>("Cleared"); // minification-safe alternative

const bus = new ObservableEventBus();

// Observable of the event payload type ({ id: string })
const subscription = bus
  .on(UserUpdate)
  .pipe(map((user) => user.id))
  .subscribe((id) => console.log("user updated", id));

// Several events in one stream (payload type is the union)
bus.on([UserUpdate, SystemAlert]).subscribe((data) => console.log("something happened", data));

bus
  .on(SystemAlert)
  .pipe(filter((message) => message.startsWith("critical")))
  .subscribe((message) => console.error(message));

bus.emit(new UserUpdate({ id: "1" })); // "user updated 1"
bus.emit(new Cleared());

subscription.unsubscribe(); // removes the underlying listener
```

Notes:

- The Observable is **cold and lazy**: the listener on the underlying bus is registered when you `subscribe` and removed on unsubscribe. The Observable never completes or errors on its own.
- Events are matched by class name, like in `@collidor/event`.
- The Observable emits only the payload (`event.data`); the context is not passed to subscribers.

## Wrapping an existing bus

Pass an existing `EventBus` to share events with code that uses it directly:

```typescript
import { EventBus } from "@collidor/event";
import { ObservableEventBus } from "@collidor/observable-event";

const eventBus = new EventBus();
const bus = new ObservableEventBus(eventBus);

bus.on(SystemAlert).subscribe(console.log);
eventBus.emit(new SystemAlert("hello")); // received by the observable
```

## Cross-context events

Give the bus a `channel` (any `Channel`, e.g. `PortChannel` from `@collidor/event`) to exchange events with Workers, tabs or frames. Subscribing to an Observable announces the subscription to connected peers, and unsubscribing withdraws it, so remote publishers only send events somebody is listening to.

```typescript
import { PortChannel } from "@collidor/event";
import { ObservableEventBus } from "@collidor/observable-event";

const channel = new PortChannel();
const bus = new ObservableEventBus({ channel });
channel.addPort(new BroadcastChannel("app-channel"));

bus.on(SystemAlert).subscribe((message) => console.log("remote alert:", message));
```

See [`@collidor/event`](https://github.com/collidor/event) for the available transports (`BroadcastChannel`, `MessageChannel`, `Worker`, `SharedWorker`, WebSocket, `window` custom events) and options.

## API

### `ObservableEventBus<TContext>`

```ts
new ObservableEventBus(bus: EventBus<TContext>)
new ObservableEventBus(options?: { context?: TContext; channel?: any })
```

| Method                      | Description                                               |
| --------------------------- | --------------------------------------------------------- |
| `on(EventClass)`            | `Observable` of the event's payload                       |
| `on([EventA, EventB, ...])` | `Observable` of the union of the payloads                 |
| `emit(event, context?)`     | Emits through the underlying `EventBus` (and its channel) |

Exports: `ObservableEventBus` and the helper types `EventData<T>` (payload type of an event class) and `Type<T>`.

There is no `off` method: unsubscribe from the returned subscription instead.

## Related packages

- [`@collidor/event`](https://github.com/collidor/event) - the underlying `EventBus`, `createEvent` and `PortChannel`
- [`@collidor/observable-command`](https://github.com/collidor/observable-command) - the same idea for commands

# License

MIT © Alykam Burdzaki
