import { describe, expect, it, vi } from "vite-plus/test";
import { Event } from "./eventModel.ts";
import { EventBus } from "./eventBus.ts";
import { createEvent } from "./createEvent.ts";
import { PortChannel } from "./channels/port.channel.ts";
import type { Channel } from "./types.ts";

describe("createEvent - Basic Creation and Naming", () => {
  it("should create an event class with explicit name", () => {
    const UserCreated = createEvent<{ id: string; name: string }>("UserCreated");

    expect(UserCreated.name).toBe("UserCreated");

    const event = new UserCreated({ id: "1", name: "Alice" });
    expect(event.constructor.name).toBe("UserCreated");
    expect(event.data).toEqual({ id: "1", name: "Alice" });
    expect(event).toBeInstanceOf(Event);
    expect(event).toBeInstanceOf(UserCreated);
  });

  it("should support void payload events without arguments", () => {
    const PingEvent = createEvent<void>("PingEvent");

    expect(PingEvent.name).toBe("PingEvent");

    const event = new PingEvent();
    expect(event.constructor.name).toBe("PingEvent");
    expect(event.data).toBe(undefined);
    expect(event).toBeInstanceOf(Event);
    expect(event).toBeInstanceOf(PingEvent);
  });

  it("should support primitive payloads", () => {
    const CountChanged = createEvent<number>("CountChanged");
    const event = new CountChanged(42);

    expect(event.data).toBe(42);
    expect(event.constructor.name).toBe("CountChanged");
  });

  it("should support default untyped events without arguments", () => {
    const LogoutEvent = createEvent("LogoutEvent");
    const event = new LogoutEvent();

    expect(event.data).toBe(undefined);
    expect(event.constructor.name).toBe("LogoutEvent");
    expect(event).toBeInstanceOf(Event);
  });

  it("should support any payload events", () => {
    const AnyEvent = createEvent<any>("AnyEvent");
    const e1 = new AnyEvent();
    const e2 = new AnyEvent({ foo: "bar" });

    expect(e1.data).toBe(undefined);
    expect(e2.data).toEqual({ foo: "bar" });
    expect(e1.constructor.name).toBe("AnyEvent");
    expect(e2.constructor.name).toBe("AnyEvent");
  });
});

// Deno's assertThrows(fn, TypeError, msg) asserted both the class and the message.
function expectInvalidName(fn: () => unknown) {
  expect(fn).toThrow(TypeError);
  expect(fn).toThrow("Event name must be a non-empty string");
}

describe("createEvent - Name Validation", () => {
  it("should throw TypeError for empty or whitespace name", () => {
    expectInvalidName(() => createEvent(""));
    expectInvalidName(() => createEvent("   "));
  });

  it("should throw TypeError for non-string names", () => {
    expectInvalidName(() => createEvent(null as any));
    expectInvalidName(() => createEvent(undefined as any));
    expectInvalidName(() => createEvent(123 as any));
  });
});

describe("createEvent - Bundler Minification Resilience", () => {
  it("should preserve class name even if variable name is mangled", () => {
    // Simulating a bundler renaming variable `UserLoginEvent` to `a`
    const a = createEvent<{ user: string }>("UserLoginEvent");

    expect(a.name).toBe("UserLoginEvent");

    const instance = new a({ user: "admin" });
    expect(instance.constructor.name).toBe("UserLoginEvent");
  });
});

describe("createEvent - EventBus Integration", () => {
  const UserLoggedIn = createEvent<{ username: string }>("UserLoggedIn");
  const SessionExpired = createEvent<void>("SessionExpired");

  it("should subscribe and receive emitted typed event", () => {
    const bus = new EventBus();
    const listener = vi.fn();

    bus.on(UserLoggedIn, listener);
    bus.emit(new UserLoggedIn({ username: "alice" }));

    expect(listener).toHaveBeenCalledTimes(1);
    expect(listener.mock.calls[0]).toEqual([{ username: "alice" }, {}]);
  });

  it("should subscribe and receive emitted void event", () => {
    const bus = new EventBus();
    const listener = vi.fn();

    bus.on(SessionExpired, listener);
    bus.emit(new SessionExpired());

    expect(listener).toHaveBeenCalledTimes(1);
    expect(listener.mock.calls[0]).toEqual([undefined, {}]);
  });

  it("should support unsubscription via returned function", () => {
    const bus = new EventBus();
    const listener = vi.fn();

    const unsubscribe = bus.on(UserLoggedIn, listener);
    unsubscribe();

    bus.emit(new UserLoggedIn({ username: "bob" }));
    expect(listener).toHaveBeenCalledTimes(0);
  });

  it("should support unsubscription via bus.off()", () => {
    const bus = new EventBus();
    const listener = vi.fn();

    bus.on(UserLoggedIn, listener);
    bus.off(UserLoggedIn, listener);

    bus.emit(new UserLoggedIn({ username: "bob" }));
    expect(listener).toHaveBeenCalledTimes(0);
  });

  it("should handle abort signal unsubscription", () => {
    const bus = new EventBus();
    const listener = vi.fn();
    const controller = new AbortController();

    bus.on(UserLoggedIn, listener, controller.signal);
    controller.abort();

    bus.emit(new UserLoggedIn({ username: "carol" }));
    expect(listener).toHaveBeenCalledTimes(0);
  });

  it("should emit by name matching createEvent name", () => {
    const bus = new EventBus();
    const listener = vi.fn();

    bus.on(UserLoggedIn, listener);
    bus.emitByName("UserLoggedIn", { username: "dave" });

    expect(listener).toHaveBeenCalledTimes(1);
    expect(listener.mock.calls[0]).toEqual([{ username: "dave" }, {}]);
  });

  it("should support listening to multiple createEvent classes", () => {
    const bus = new EventBus();
    const listener = vi.fn();

    bus.on([UserLoggedIn, SessionExpired], listener);

    bus.emit(new UserLoggedIn({ username: "eve" }));
    bus.emit(new SessionExpired());

    expect(listener).toHaveBeenCalledTimes(2);
    expect(listener.mock.calls[0]).toEqual([{ username: "eve" }, {}]);
    expect(listener.mock.calls[1]).toEqual([undefined, {}]);
  });

  it("should integrate with channel for publish and subscribe", () => {
    const mockChannel = {
      publish: vi.fn(),
      subscribe: vi.fn(),
    };

    const bus = new EventBus({
      channel: mockChannel as unknown as Channel<Record<string, any>>,
    });
    const listener = vi.fn();

    bus.on(UserLoggedIn, listener);
    expect(mockChannel.subscribe).toHaveBeenCalledTimes(1);
    expect(mockChannel.subscribe.mock.calls[0]?.[0]).toBe("UserLoggedIn");

    const event = new UserLoggedIn({ username: "frank" });
    bus.emit(event);
    expect(mockChannel.publish).toHaveBeenCalledTimes(1);
    expect(mockChannel.publish.mock.calls[0]).toEqual(["UserLoggedIn", { username: "frank" }, {}]);
  });
});

describe("createEvent - PortChannel Cross-Context Integration", () => {
  const NotificationEvent = createEvent<{ message: string }>("NotificationEvent");

  it("should propagate event across paired PortChannels", async () => {
    const channelA = new PortChannel();
    const channelB = new PortChannel();

    const { port1, port2 } = new MessageChannel();
    channelA.addPort(port1);
    channelB.addPort(port2);

    const busA = new EventBus({ channel: channelA });
    const busB = new EventBus({ channel: channelB });

    const received: { message: string }[] = [];

    busB.on(NotificationEvent, (data) => {
      received.push(data);
    });

    // Wait briefly for subscribeEvent handshake over MessageChannel
    await new Promise((resolve) => setTimeout(resolve, 50));

    busA.emit(new NotificationEvent({ message: "Hello across ports!" }));

    await new Promise((resolve) => setTimeout(resolve, 50));

    expect(received).toEqual([{ message: "Hello across ports!" }]);

    port1.close();
    port2.close();
  });
});

describe("createEvent - Subclassing", () => {
  it("should allow extending the returned event class", () => {
    const BaseEvent = createEvent<{ code: number }>("BaseEvent");

    class ChildEvent extends BaseEvent {
      public extra = "custom_field";
    }

    const child = new ChildEvent({ code: 200 });
    expect(child.data).toEqual({ code: 200 });
    expect(child.extra).toBe("custom_field");
    expect(child.constructor.name).toBe("ChildEvent");
    expect(child).toBeInstanceOf(BaseEvent);
    expect(child).toBeInstanceOf(Event);
  });
});
