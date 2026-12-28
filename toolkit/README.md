[![Codecov](https://codecov.io/gh/collidor/toolkit/branch/main/graph/badge.svg)](https://codecov.io/gh/collidor/toolkit)
[![npm version](https://img.shields.io/npm/v/@collidor/toolkit)](https://www.npmjs.com/package/@collidor/toolkit)
[![License: MIT](https://img.shields.io/badge/License-MIT-yellow.svg)](https://opensource.org/licenses/MIT)

# @collidor/toolkit

The modular umbrella package providing unified access to the Collidor libraries: Command, Event, Injector, Result, Observable (RxJS), Schema Command and Struct.

Each subpath re-exports one `@collidor/*` library (`export * from "@collidor/<name>"`), so the API reference of each library applies unchanged.

## Installation

```bash
npm install @collidor/toolkit
```

Requires Node >= 24. Some modules have peer dependencies you install yourself:

| Module                                   | Peer dependency     |
| ---------------------------------------- | ------------------- |
| `observable-command`, `observable-event` | `rxjs` ^7           |
| `schema-command`                         | `zod` ^4            |
| `struct` (`toZod` / `fromZod` bridges)   | `zod` ^4 (optional) |

## Modular Subpath Imports

> **Breaking change**: there is no root entrypoint (`import ... from "@collidor/toolkit"` does not resolve). Import from the dedicated, tree-shakeable subpath of each module:

```typescript
// 1. Command Bus & Commands
import { Command, CommandBus, AsyncCommandBus, createCommand } from "@collidor/toolkit/command";

// 2. Event Bus & Cross-Context Channels
import { Event, EventBus, createEvent, PortChannel } from "@collidor/toolkit/event";

// 3. Dependency Injection
import { Injector } from "@collidor/toolkit/injector";

// 4. Observable Streams (RxJS)
import { ObservableCommandBus } from "@collidor/toolkit/observable-command";
import { ObservableEventBus } from "@collidor/toolkit/observable-event";

// 5. Result Monad
import { Result } from "@collidor/toolkit/result";

// 6. Schema Commands (Zod)
import { SchemaCommand, createSchemaCommand } from "@collidor/toolkit/schema-command";

// 7. Struct Definitions & Bridges
import { s, struct, fromZod, toZod } from "@collidor/toolkit/struct";
```

## Available Subpath Modules

| Module Subpath                         | Exports                                                                                                                                                                                                          |
| -------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `@collidor/toolkit/command`            | `Command`, `CommandBus`, `AsyncCommandBus`, `createCommand`, `CommandHistoryManager` (undo/redo), plugins (`PortChannelPlugin`, `httpClientPlugin`, `httpServerPlugin`, `windowCustomEventPlugin`)               |
| `@collidor/toolkit/event`              | `Event`, `EventBus`, `createEvent`, `PortChannel`, `WebSocketAdapter`, `WindowCustomEventPort`, `PortEvents`                                                                                                     |
| `@collidor/toolkit/injector`           | `Injector` (instance container with parent/child scopes)                                                                                                                                                         |
| `@collidor/toolkit/observable-command` | `ObservableCommandBus` (RxJS-powered Command Bus)                                                                                                                                                                |
| `@collidor/toolkit/observable-event`   | `ObservableEventBus` (RxJS-powered Event Bus)                                                                                                                                                                    |
| `@collidor/toolkit/result`             | `Result` namespace (`ok`, `err`, `try`, `pipe`, `pipeAsync`, `map`, `chain`, `combine`, `getOrElse`, `unwrap`, ...) and the `Ok` / `Err` types                                                                   |
| `@collidor/toolkit/schema-command`     | `SchemaCommand`, `schemaCommand`, `createSchemaCommand` (Zod 4 schemas for input and output)                                                                                                                     |
| `@collidor/toolkit/struct`             | `s`, `struct`, schema types, `StructBuilder`, DDL generator (`generateStructDDL`), computed-property engine, bridges (`toZod`, `fromZod`, `toJSONSchema`, `fromJSONSchema`, `toVeeValidateSchema`, `toAxonPort`) |

> `@collidor/struct/form` (the unified form builder) is not re-exported by the umbrella package.
