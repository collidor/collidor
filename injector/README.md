[![Codecov](https://codecov.io/gh/collidor/injector/branch/main/graph/badge.svg)](https://codecov.io/gh/collidor/injector)
[![npm version](https://img.shields.io/npm/v/@collidor/injector)](https://www.npmjs.com/package/@collidor/injector)
[![License: MIT](https://img.shields.io/badge/License-MIT-yellow.svg)](https://opensource.org/licenses/MIT)

# Injector

A lightweight, type-aware dependency injection container for JavaScript/TypeScript (with JSDoc support), supporting class and function dependencies with type inference.

## Features

- **Type Inference**: Automatically infers dependency types
- **Class & Function Support**: Register instances from classes or factory functions
- **Hierarchical Injectors**: Child injectors fall back to a parent injector
- **Safe Lookups**: `safeInject` / `safeGet` return `null` instead of throwing
- **Error Handling**: Throws clear errors for unregistered dependencies
- **Zero Dependencies**: Tiny footprint (< 1KB minified)

## Installation

```bash
npm install @collidor/injector
```

## Usage

### Basic Class Example

```typescript
import { Injector } from "@collidor/injector";

// Create injector
const injector = new Injector();

// Register a class instance
class DatabaseService {
  connect() {
    return "Connected!";
  }
}

injector.register(DatabaseService, new DatabaseService());

// Inject the instance (type inferred as DatabaseService)
const db = injector.inject(DatabaseService);
console.log(db.connect()); // "Connected!"
```

### Function Dependency Example

```typescript
// Register the result of a factory function, keyed by the function itself
const configFactory = () => ({ env: "production" });
injector.register(configFactory, configFactory());

// Inject the function result (type inferred as { env: string })
const config = injector.inject(configFactory);
console.log(config.env); // "production"
```

### Other Keys (Symbols, Strings, Objects)

Any value can be used as a key. Only classes and functions get type inference; for other keys the injected value is typed as `any`, so pass the type explicitly with the second generic if you need it:

```typescript
const API_URL = Symbol("API_URL");
injector.register(API_URL, "https://api.example.com");

const url = injector.inject<typeof API_URL, string>(API_URL);
```

### Using an injector inside classes

The library does not ship a global `inject()` function; pass or hold an `Injector` instance and call `inject` on it:

```typescript
import { Injector } from "@collidor/injector";
import { Database } from "./database.ts";

class Service {
  private database: Database;

  constructor(private injector: Injector) {
    this.database = injector.inject(Database);
  }

  getData() {
    return this.database.query();
  }
}
```

### Interdependency or race condition

If two classes depend on each other, resolve the dependency lazily (in a getter or inside a method) instead of in the constructor or a property initializer, so the other instance is already registered when it is needed:

```typescript
import { Injector } from "@collidor/injector";
import { Database } from "./database.ts";

class Service {
  constructor(private injector: Injector) {}

  get database(): Database {
    return this.injector.inject(Database);
  }

  getData() {
    return this.database.query();
  }
}
```

### Child Injectors

Pass a parent injector to the constructor. Lookups that are not found in the child fall back to the parent (recursively). Registrations in the child shadow the parent's without modifying it:

```typescript
const root = new Injector();
root.register(DatabaseService, new DatabaseService());

const child = new Injector(root);
child.inject(DatabaseService); // resolved from `root`

child.register(DatabaseService, new DatabaseService()); // shadows the parent's instance
child.parentInjector === root; // true
```

### Unregistering

```typescript
injector.unregister(DatabaseService); // removes it from this injector only
```

`unregister` only affects the injector it is called on; an instance registered in a parent injector is still resolvable from the child.

### Error Handling

`inject` / `get` throw when the dependency is not registered in the injector or any of its parents:

```typescript
try {
  injector.inject(UnregisteredService); // Throws error
} catch (err) {
  console.error(err.message);
  // "No instance registered for class <String(UnregisteredService)>",
  // e.g. the class source text, or the function source for functions.
}
```

The message contains the key converted to a string (so for a class it includes the class source). Symbol keys cannot be converted to a string, so for an unregistered `Symbol` a `TypeError` ("Cannot convert a Symbol value to a string") is thrown instead; use `safeInject` when a dependency may be missing:

```typescript
const maybeDb = injector.safeInject(DatabaseService); // DatabaseService | null
if (maybeDb === null) {
  // not registered here or in any parent injector
}
```

## API

### `new Injector(parentInjector?)`

- **Parameters**: `parentInjector?: Injector` — optional parent used as a fallback for lookups.
- **Property**: `parentInjector?: Injector` (public, can be reassigned).

### `Injector` methods

#### `register(type, instance)`

- **Parameters**:
  - `type`: Constructor | Function | Symbol | string | Object (dependency identifier / `Map` key)
  - `instance`: Value to store (not type-checked against `type`)
- **Returns**: `void`

Registers a dependency instance, replacing any previous instance for the same key in this injector.

#### `inject(type)` / `get(type)`

- **Parameters**:
  - `type`: Constructor | Function | Symbol | string | Object (dependency identifier)
- **Returns**:
  ```ts
  T extends Type<infer M> ? M : T extends (...args: any[]) => infer R ? R : any
  ```
- **Throws**: Error if no instance is registered for `type` in this injector or its parents

Retrieves a dependency instance. `get` is an alias of `inject`.

#### `safeInject(type)` / `safeGet(type)`

- **Parameters**: same as `inject`
- **Returns**: the instance (same inferred type as `inject`), or `null` if it is not registered here or in any parent

Non-throwing variant of `inject`. `safeGet` is an alias of `safeInject`.

#### `unregister(type)`

- **Parameters**: `type`: dependency identifier
- **Returns**: `void`

Removes the instance registered for `type` in this injector (parents are not touched).

### Exported types

`Type<T>` (`new (...args: any[]) => T`), `Inject`, `SafeInject`, `Register` and `Unregister` describe the signatures of the corresponding `Injector` methods (useful for passing `injector.inject` around as a function).

## Type Inference

Works with both class constructors and factory functions:

```typescript
// Class registration
class AuthService {
  login() {
    /* ... */
  }
}
injector.register(AuthService, new AuthService());
const auth = injector.inject(AuthService); // Inferred as AuthService

// Function registration
const loggerFactory = () => ({ log: (msg: string) => console.log(msg) });
injector.register(loggerFactory, loggerFactory());
const logger = injector.inject(loggerFactory); // Inferred as { log: (msg: string) => void }
```

## Contributing

1. Fork the repository
2. Create a feature branch
3. Submit a pull request

## License

MIT
