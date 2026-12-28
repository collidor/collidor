[![Codecov](https://codecov.io/gh/collidor/collidor/branch/main/graph/badge.svg?flag=result)](https://codecov.io/gh/collidor/collidor)
[![npm version](https://img.shields.io/npm/v/@collidor/result)](https://www.npmjs.com/package/@collidor/result)
[![License: MIT](https://img.shields.io/badge/License-MIT-yellow.svg)](https://opensource.org/licenses/MIT)

# Result

A lightweight, type-safe `Result` pattern implementation for robust error handling in TypeScript.

- 🚀 Zero dependencies
- 🛡️ Type-safe error handling
- 🔄 Functional piping (sync/async)
- 🛠️ Rich utility set (map, chain, combine, etc.)
- 🌐 Boundary-safe check for cross-context results

## Installation

```bash
npm install @collidor/result
```

## Basic Usage

```typescript
import { Result } from "@collidor/result";

function divide(a: number, b: number): Result<number, string> {
  if (b === 0) {
    return Result.err("Division by zero");
  }
  return Result.ok(a / b);
}

const res = divide(10, 2);
if (res.success) {
  console.log(res.value); // 5
} else {
  console.error(res.error); // "Division by zero"
}
```

## Features

### Creating Results

- `Result.ok(value?)`: Creates a successful result (`{ success: true, value }`). If `value` is already a Result it is returned as-is instead of being nested.
- `Result.err(error)`: Creates a failure result (`{ success: false, error }`). If `error` is already a Result it is returned as-is.
- `Result.none()`: Shortcut for a failed result with a `null` error (`{ success: false, error: null }`).
- `Result.try(() => ...)`: Wraps a function that might throw; the thrown value becomes the `error`.
- `Result.from(value | Error)`: Converts a value to `ok`, or an error-like object (any object with a string `message`, e.g. an `Error` or a serialized error from a worker) to `err`.
- `Result.fromPromise(promise)`: Wraps a promise, catching rejections into a Result (returns `Promise<Result>`).

### Working with Results

- `Result.isResult(thing)`: Boundary-safe, structural check: `true` for objects with a `success` key and an own `value` or `error` key. Works for results that crossed a worker/iframe/JSON boundary, where `instanceof` would not.
- `Result.unwrap(result)`: Returns the value, or throws. Error-like errors are re-hydrated into a real `Error` (own properties are copied, and a remote `stack` is appended as `From Remote: ...`); string errors are thrown as `new Error(string)`; other errors (including `null`) throw `"An unspecified error occurred"`. A non-Result argument is returned unchanged.
- `Result.getOrElse(result, defaultValue)`: Returns the value or the default.
- `Result.map(result, fn)`: Transforms the value if successful; failures pass through unchanged.
- `Result.chain(result, fn)`: Chains another Result-returning function (flat-map); failures pass through unchanged.
- `Result.combine(results[])`: Combines multiple results into one `Result<any[]>`: all values in order if every result succeeded, otherwise the first failure (all-or-nothing).

```typescript
Result.map(Result.ok(2), (n) => n * 10); // { success: true, value: 20 }
Result.chain(Result.ok(1), () => Result.err("no")); // { success: false, error: "no" }
Result.getOrElse(Result.err("x"), 5); // 5
Result.combine([Result.ok(1), Result.ok(2)]); // { success: true, value: [1, 2] }
Result.combine([Result.ok(1), Result.err("e")]); // { success: false, error: "e" }
Result.from(new Error("boom")); // { success: false, error: Error("boom") }
Result.from(3); // { success: true, value: 3 }
Result.try(() => JSON.parse("{")); // { success: false, error: SyntaxError(...) }
await Result.fromPromise(Promise.reject("r")); // { success: false, error: "r" }
Result.unwrap(Result.err("boom")); // throws Error("boom")
```

### Functional Piping

Piping allows you to chain operations cleanly. Each step receives the previous step's value and may return either a plain value (automatically wrapped in `Result.ok`) or a `Result`. The first failure short-circuits the rest of the pipeline and is returned. Up to 7 operations are supported with full type inference.

```typescript
const result = Result.pipe(
  Result.ok(10),
  (n) => n * 2,
  (n) => Result.ok(n + 5),
  (n) => n.toString(),
);
// Result.ok("25")
```

For asynchronous operations, `pipeAsync` accepts a Result or a `Promise<Result>` as the start, and steps may return plain values, Results or Promises of either. It returns a `Promise<Result>`:

```typescript
const result = await Result.pipeAsync(
  Result.ok(10),
  async (n) => n * 2,
  (n) => Promise.resolve(Result.ok(n + 5)),
);
// Result.ok(25)
```

## API Documentation

### Types

- `Result<T, E>`: The main type, union of `Ok<T, E>` and `Err<E, T>` (defaults: `T = any`, `E = ErrorLike | null`). `Result` is also exported as a value (see below).
- `Ok<T, E>`: `{ success: true; value: T; error?: E }`.
- `Err<E, T>`: `{ success: false; error: E; value?: T }`.
- `None`: `Err<null, null>`, the type of a result with a `null` error.
- `ErrorLike`: `{ message: string } & ErrorOptions`, the structural shape treated as an error by `from` and `unwrap`.
- `Unwrap<T>`: Helper type to infer the value type from a `Result` or `Promise<Result>`.

### Exports

`Result` (the utility object) and `ResultUtils` (the class it is an alias of: `Result === ResultUtils`) are both exported, together with the types above.

### Result Static Methods

| Method                   | Description                                                   |
| ------------------------ | ------------------------------------------------------------- |
| `ok(value?)`             | Creates an Ok result (returns an existing Result unchanged).  |
| `err(error)`             | Creates an Err result (returns an existing Result unchanged). |
| `none()`                 | Creates a failed result with `null` error.                    |
| `isResult(thing)`        | Structural check if value is a Result object.                 |
| `from(val)`              | Converts value or error-like object to Result.                |
| `fromPromise(p)`         | Wraps a promise into a `Promise<Result>`.                     |
| `unwrap(res)`            | Gets value or throws re-hydrated Error.                       |
| `map(res, fn)`           | Transforms value if success.                                  |
| `chain(res, fn)`         | FlatMap for Results.                                          |
| `getOrElse(res, def)`    | Gets value or returns default.                                |
| `try(fn)`                | Executes fn and catches any error into Result.                |
| `pipe(res, ...ops)`      | Functional composition for Results (1–7 ops).                 |
| `pipeAsync(res, ...ops)` | Async functional composition (1–7 ops).                       |
| `combine(results)`       | Turns `Result[]` into `Result<any[]>`, or the first failure.  |

# Contribution

1. Fork repository
2. Create feature branch
3. Commit changes
4. Push to branch
5. Create new Pull Request

# License

MIT © Alykam Burdzaki
