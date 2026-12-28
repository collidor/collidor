import { expect, test } from "vite-plus/test";
import { Injector } from "./main.ts";

test("Injector - should register and get value", () => {
  const injector = new Injector();

  injector.register(Injector, injector);
  expect(injector.get(Injector)).toBe(injector);

  function a() {
    return 1;
  }

  injector.register(a, a());
  expect(injector.get(a)).toBe(1);
});

test("Injector - should throw if no instance is registered", () => {
  const injector = new Injector();

  expect(() => injector.get(Injector)).toThrow(Error);
});

test("Injector - should unregister instance", () => {
  const injector = new Injector();

  injector.register(Injector, injector);
  expect(injector.get(Injector)).toBe(injector);

  injector.unregister(Injector);
  expect(() => injector.get(Injector)).toThrow(Error);
});

test("Injector - should use parent injector if cannot find instance", () => {
  const injector = new Injector();
  const childInjector = new Injector(injector);

  injector.register(Injector, injector);
  expect(injector.get(Injector)).toBe(injector);

  expect(childInjector.get(Injector)).toBe(injector);

  injector.unregister(Injector);
  expect(() => childInjector.get(Injector)).toThrow(Error);
});

test("Injector - safeInject should return null if no instance is registered", () => {
  const injector = new Injector();

  expect(injector.safeInject(Injector)).toBeNull();
  expect(injector.safeGet(Injector)).toBeNull();

  const childInjector = new Injector(injector);
  expect(childInjector.safeInject(Injector)).toBeNull();
  expect(childInjector.safeGet(Injector)).toBeNull();
});
