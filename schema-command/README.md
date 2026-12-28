[![Codecov](https://codecov.io/gh/collidor/schema-command/branch/main/graph/badge.svg)](https://codecov.io/gh/collidor/schema-command)
[![npm version](https://img.shields.io/npm/v/@collidor/schema-command)](https://www.npmjs.com/package/@collidor/schema-command)
[![License: MIT](https://img.shields.io/badge/License-MIT-yellow.svg)](https://opensource.org/licenses/MIT)

# @collidor/schema-command

Type-safe, schema-validated command pattern implementation powered by Zod and `@collidor/command`.

## Installation

```bash
npm install @collidor/schema-command zod @collidor/command
```

## Features

- **Compile-time TypeScript inference** for handler arguments and return types, derived from your Zod schemas
- **Schemas travel with the command**: available as `Command.schema` (static) and `command.schema` (instance), each with `input` and `output` Zod schemas, so you can validate wherever you need to
- **Zod defaults for empty payloads**: instantiating a command without data parses `{}` with the input schema (applying `.default()` values)
- **Bundler / Minification resilience** with `createSchemaCommand`
- Seamless integration with `CommandBus` and `AsyncCommandBus` from `@collidor/command`

> **Note on validation:** schemas are used for typing and to build the default payload. Data you pass to a command's constructor, and values returned by handlers, are **not** parsed or validated automatically. Validate explicitly when needed, e.g. `MyCommand.schema.input.parse(payload)` or `MyCommand.schema.output.parse(result)`.

## Usage

### Using `createSchemaCommand` (Bundler / Minification Safe)

When bundling for production, JavaScript minifiers mangle class names (e.g. `class CreateUserCommand` becomes `class a`). Since command buses and networking plugins route commands using their constructor name, `createSchemaCommand` provides a type-safe way to define schema commands with a fixed, unminifiable name:

```typescript
import { z } from "zod";
import { CommandBus } from "@collidor/command";
import { createSchemaCommand } from "@collidor/schema-command";

const InputSchema = z.object({
  name: z.string(),
  age: z.number(),
});

const OutputSchema = z.object({
  success: z.boolean(),
  id: z.string(),
});

// 1. Define command with explicit name and schemas
export const CreateUser = createSchemaCommand("CreateUser", InputSchema, OutputSchema);

// Or using options object signature:
// export const CreateUser = createSchemaCommand("CreateUser", {
//   input: InputSchema,
//   output: OutputSchema,
// });

// 2. Register handler on bus
const bus = new CommandBus();
bus.register(CreateUser, (cmd) => {
  // cmd.data is inferred as { name: string; age: number }
  return {
    success: true,
    id: `user_${Date.now()}`,
  };
});

// 3. Execute
const result = bus.execute(new CreateUser({ name: "Alice", age: 30 }));
console.log(result.id);
```

`createSchemaCommand(name, inputSchema, outputSchema)` / `createSchemaCommand(name, { input, output })`:

- `name` must be a non-empty string, otherwise a `TypeError` ("SchemaCommand name must be a non-empty string") is thrown.
- The returned class has `CreateUser.name === "CreateUser"` and `new CreateUser(...).constructor.name === "CreateUser"`, which is what the bus uses to route the command (`bus.isAvailable("CreateUser")` works with the string name too).
- `CreateUser.schema` and `instance.schema` expose `{ input, output }`.
- The class extends `SchemaCommand` (and therefore `Command`) and can be subclassed.
- `new CreateUser()` with no argument uses `input.parse({})`: it yields the schema defaults, and throws a `ZodError` if the input schema has required fields.

### Using `schemaCommand` with Class Inheritance

`schemaCommand(inputSchema, outputSchema)` returns a base class to extend. The command's name is the name of your subclass, so prefer `createSchemaCommand` if the code gets minified or the name is used for routing across contexts.

```typescript
import { z } from "zod";
import { schemaCommand } from "@collidor/schema-command";

const InputSchema = z.object({ limit: z.number() });
const OutputSchema = z.array(z.string());

class FetchItemsCommand extends schemaCommand(InputSchema, OutputSchema) {}

FetchItemsCommand.schema.input; // InputSchema
const cmd = new FetchItemsCommand({ limit: 10 });
cmd.data.limit; // 10
cmd.schema.output; // OutputSchema
```

### Default payloads

```typescript
const Paginate = createSchemaCommand(
  "Paginate",
  z.object({ page: z.number().default(1), size: z.number().default(20) }),
  z.array(z.string()),
);

new Paginate().data; // { page: 1, size: 20 }
```

### Streams and Async Buses

Schema commands are regular `Command`s, so they work with `bus.registerStream` / `bus.stream` and with `AsyncCommandBus` (async handlers):

```typescript
import { AsyncCommandBus } from "@collidor/command";

const asyncBus = new AsyncCommandBus();
asyncBus.register(CreateUser, async (cmd) => ({ success: true, id: "123" }));
const res = await asyncBus.execute(new CreateUser({ name: "Alice", age: 30 }));
```

## API

| Export                                                                                      | Description                                                                                                |
| ------------------------------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------- |
| `createSchemaCommand(name, input, output)` / `createSchemaCommand(name, { input, output })` | Creates a named, schema-carrying command class (minification safe).                                        |
| `schemaCommand(input, output)`                                                              | Returns a base class with `static schema` to extend with your own class.                                   |
| `SchemaCommand`                                                                             | Base class (`extends Command`); constructor is `new SchemaCommand(schema, data = schema.input.parse({}))`. |
| `SchemaCommandConstructor<I, O>`                                                            | Type of the class returned by `createSchemaCommand`.                                                       |
| `SchemaCommandInstance<I, O>`                                                               | Type of its instances (`schema` and `data: z.infer<I>`).                                                   |
| `SchemaCommandType<I, O>`                                                                   | `Command<z.infer<I>, z.infer<O>>` with `schema` and `data`.                                                |

`zod` (`^4`) is a peer dependency; `@collidor/command` is a regular dependency, but install it as well to import `CommandBus` / `AsyncCommandBus` directly.
