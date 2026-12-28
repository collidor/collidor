import { describe, expect, it, test } from "vite-plus/test";
import { Result } from "./result.ts";

describe("Result Basics", () => {
  it("ok() creates successful result", () => {
    const res = Result.ok(42);
    expect(res.success).toBe(true);
    expect(res.value).toBe(42);
  });

  it("err() creates failure result", () => {
    const res = Result.err("fail");
    expect(res.success).toBe(false);
    expect(res.error).toBe("fail");
  });

  it("none() creates null error result", () => {
    const res = Result.none();
    expect(res.success).toBe(false);
    expect(res.error).toBe(null);
  });
});

describe("Cross-Context & Structural Logic", () => {
  it("from() identifies Error-like objects structurally", () => {
    // Simulate a serialized error from a worker (not an instance of Error)
    const fakeError = { message: "worker fail", code: 500 };
    const res = Result.from(fakeError);
    expect(res.success).toBe(false);
    expect((res as any).error.message).toBe("worker fail");
  });

  it("unwrap() re-hydrates plain objects into Error instances", () => {
    const serializedErr = { message: "serialized", stack: "remote-stack" };
    const res = Result.err(serializedErr);

    try {
      Result.unwrap(res);
    } catch (e) {
      expect(e instanceof Error).toBe(true);
      expect((e as Error).message).toBe("serialized");
      expect((e as Error).stack?.includes("remote-stack")).toBe(true);
    }
  });

  it("isResult() uses structural checks", () => {
    expect(Result.isResult({ success: true, value: 1 })).toBe(true);
    expect(Result.isResult({ success: false, error: "!" })).toBe(true);
    expect(Result.isResult({ success: true })).toBe(false); // Missing value/error key
  });
});

test("Sync Pipe", () => {
  const res = Result.pipe(
    Result.ok(10),
    (n) => n * 2,
    (n) => Result.ok(n + 5),
  );
  expect(Result.unwrap(res)).toBe(25);

  const errFlow = Result.pipe(
    Result.err("fail"),
    (n: number) => n * 2, // Will be skipped
  );
  expect(errFlow.success).toBe(false);
});

test("Async Pipe", async () => {
  const res = await Result.pipeAsync(
    Result.ok(10),
    (n) => Promise.resolve(n * 2),
    (n) => Promise.resolve(Result.ok(n + 5)),
  );
  expect(Result.unwrap(res)).toBe(25);

  let errorCaught = false;
  const errorInMiddle = await Result.pipeAsync(
    Result.ok(10),
    () => Result.err("stop"),
    (n) => {
      errorCaught = true; // Should not be reached
      return n + 1;
    },
  );
  expect(errorInMiddle.success).toBe(false);
  expect((errorInMiddle as any).error).toBe("stop");
  expect(errorCaught).toBe(false);
});

describe("Safety & Fallbacks", () => {
  it("try() captures exceptions", () => {
    const res = Result.try(() => {
      throw new Error("sync crash");
    });
    expect(res.success).toBe(false);
    expect((res as any).error.message).toBe("sync crash");
  });

  it("fromPromise() captures rejections", async () => {
    const res = await Result.fromPromise(Promise.reject({ message: "async crash" }));
    expect(res.success).toBe(false);
    expect(res.error!.message).toBe("async crash");
  });
});
