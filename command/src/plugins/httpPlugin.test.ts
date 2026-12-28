import { test, expect, vi, afterEach } from "vite-plus/test";
import { Command } from "../commandModel.ts";
import { httpClientPlugin, httpServerPlugin } from "./httpPlugin.ts";
import { AsyncCommandBus } from "../asyncCommandBus.ts";

class ExampleCommand extends Command<number, number> {}

afterEach(() => {
  vi.restoreAllMocks();
});

test("httpClientPlugin - should use local handler if provided", async () => {
  const command = new ExampleCommand(42);
  const plugin = httpClientPlugin("http://example.com");

  const commandBus = new AsyncCommandBus({ plugin });
  commandBus.register(ExampleCommand, (command) => command.data + 1);
  const result = await commandBus.execute(command);
  expect(result).toBe(43);
});

test("httpClientPlugin - should perform HTTP POST and return response JSON", async () => {
  const fetchStub = vi
    .spyOn(globalThis, "fetch")
    .mockResolvedValueOnce(new Response(JSON.stringify(42), { status: 200 }));

  const command = new ExampleCommand(10);
  const plugin = httpClientPlugin("http://example.com");
  const commandBus = new AsyncCommandBus({ plugin });
  const result = await commandBus.execute(command);

  expect(result).toBe(42);
  expect(fetchStub.mock.calls.length).toBe(1);
  expect(fetchStub.mock.calls[0][1]?.method).toBe("POST");
  expect(JSON.parse((fetchStub.mock.calls[0][1]?.body as string) || "").name).toBe(
    "ExampleCommand",
  );
  expect((fetchStub.mock.calls[0][1]?.headers as Headers)?.get("Content-Type")).toBe(
    "application/json",
  );
});

test("httpClientPlugin - should throw error on non-ok HTTP response", async () => {
  vi.spyOn(globalThis, "fetch").mockResolvedValueOnce(new Response("Not Found", { status: 404 }));

  const command = new ExampleCommand(10);
  const plugin = httpClientPlugin("http://example.com");
  await expect(async () => {
    await plugin.handler?.(command, {});
  }).rejects.toThrow("HTTP error: 404");
});

test("httpClientPlugin - should use dynamic route function", async () => {
  const fetchStub = vi
    .spyOn(globalThis, "fetch")
    .mockResolvedValueOnce(new Response(JSON.stringify(42), { status: 200 }));

  const command = new ExampleCommand(10);
  const plugin = httpClientPlugin((cmd) => `http://example.com/${cmd.constructor.name}`);
  const commandBus = new AsyncCommandBus({ plugin });
  const result = await commandBus.execute(command);
  expect(result).toBe(42);
  expect(fetchStub.mock.calls[0][0]).toBe("http://example.com/ExampleCommand");
});

test("httpClientPlugin - should set custom headers via function", async () => {
  const fetchStub = vi
    .spyOn(globalThis, "fetch")
    .mockResolvedValueOnce(new Response(JSON.stringify(42), { status: 200 }));

  const command = new ExampleCommand(10);
  const plugin = httpClientPlugin("http://example.com", {
    headers: () => ({ "X-Test": "true" }),
  });

  const commandBus = new AsyncCommandBus({ plugin });
  const result = await commandBus.execute(command);
  expect(result).toBe(42);
  const headers = fetchStub.mock.calls[0][1]?.headers as Headers;
  expect(headers.get("X-Test")).toBe("true");
  expect(headers.get("Content-Type")).toBe("application/json");
});

test("httpClientPlugin - should append the default headers on every request", async () => {
  const fetchStub = vi
    .spyOn(globalThis, "fetch")
    .mockResolvedValueOnce(new Response(JSON.stringify(42), { status: 200 }));

  const command = new ExampleCommand(10);
  const plugin = httpClientPlugin("http://example.com", {
    headers: () => ({ "X-Test": "true" }),
  });

  plugin.defaultHeaders.set("userId", "123");

  const commandBus = new AsyncCommandBus({ plugin });
  const result = await commandBus.execute(command);
  expect(result).toBe(42);
  const headers2 = fetchStub.mock.calls[0][1]?.headers as Headers;
  expect(headers2.get("X-Test")).toBe("true");
  expect(headers2.get("Content-Type")).toBe("application/json");
  expect(headers2.get("userId")).toBe("123");
});

// httpServerCommand tests

test("httpServerCommand - should wrap synchronous command result", async () => {
  const plugin = httpServerPlugin();

  const bus = new AsyncCommandBus({
    plugin,
  });

  // Synchronous handler returns a number (e.g. data + 1)
  bus.register(ExampleCommand, (cmd) => cmd.data + 1);

  const request = new Request("http://example.com", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ data: 42, name: ExampleCommand.name }),
  });

  const result = await plugin.handleRequest(request);
  expect(result).toBe(43);
});

test("httpServerCommand - should wrap asynchronous command result", async () => {
  const plugin = httpServerPlugin();

  const bus = new AsyncCommandBus({
    plugin,
  });

  // Async handler returns a promise that resolves to (data * 2)
  bus.register(ExampleCommand, (cmd) => Promise.resolve(cmd.data * 2));

  const request = new Request("http://example.com", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ data: 42, name: ExampleCommand.name }),
  });
  const result = await plugin.handleRequest(request);
  expect(result).toBe(84);
});

test("httpServerCommand - should throw error for synchronous errors", async () => {
  const plugin = httpServerPlugin();

  const bus = new AsyncCommandBus({
    plugin,
  });
  // Handler that throws an error
  bus.register(ExampleCommand, () => {
    throw new Error("Sync error");
  });
  const request = new Request("http://example.com", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ data: 42, name: ExampleCommand.name }),
  });

  await expect(() => plugin.handleRequest(request)).rejects.toThrow("Sync error");
});

test("httpServerCommand - should trhow error object for asynchronous errors", async () => {
  const plugin = httpServerPlugin();

  const bus = new AsyncCommandBus({
    plugin,
  });
  // Handler that returns a promise that rejects
  bus.register(ExampleCommand, () => Promise.reject(new Error("Async error")));

  const request = new Request("http://example.com", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ data: 42, name: ExampleCommand.name }),
  });

  await expect(() => plugin.handleRequest(request)).rejects.toThrow("Async error");
});

test("httpServerCommand - should pass custom context to command handler", async () => {
  const plugin = httpServerPlugin();

  const bus = new AsyncCommandBus({
    plugin,
  });

  const context = { test: 3 };
  bus.register(ExampleCommand, (command, ctx) => ctx.test * command.data);

  const request = new Request("http://example.com", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ data: 42, name: ExampleCommand.name }),
  });

  const result = await plugin.handleRequest(request, context);
  expect(result).toBe(126);
});

test("httpServerCommand - should return error object if no handler registered", async () => {
  const plugin = httpServerPlugin();
  const _bus = new AsyncCommandBus({
    plugin,
  });

  const request = new Request("http://example.com", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ data: 42, name: ExampleCommand.name }),
  });

  await expect(() => plugin.handleRequest(request)).rejects.toThrow(
    "Command not found: ExampleCommand",
  );
});

test("httpServerCommand - should throw an error if plugin is not installed", async () => {
  const plugin = httpServerPlugin();
  const request = new Request("http://example.com", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ data: 42, name: ExampleCommand.name }),
  });

  await expect(() => plugin.handleRequest(request)).rejects.toThrow("Plugin not installed");
});
