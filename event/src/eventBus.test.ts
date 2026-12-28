import { describe, expect, it, vi } from "vite-plus/test";
import { EventBus } from "./eventBus.ts";
import { Event } from "./eventModel.ts";
import type { Channel } from "./types.ts";

// Test event classes
class UserCreated extends Event<string> {}

class OrderPlaced extends Event<number> {}

class VoidEvent extends Event {}

describe("EventBus", () => {
  it("should register and trigger event listeners", () => {
    const bus = new EventBus();
    const mockListener = vi.fn();

    bus.on(UserCreated, mockListener);
    bus.emit(new UserCreated("test-user"));

    expect(mockListener).toHaveBeenCalledTimes(1);
    expect(mockListener.mock.calls[0]).toEqual(["test-user", {}]);
  });

  it("should remove listeners with on callback return function", () => {
    const bus = new EventBus();
    const mockListener = vi.fn();

    const off = bus.on(UserCreated, mockListener);
    off();
    bus.emit(new UserCreated("test-user"));

    expect(mockListener).toHaveBeenCalledTimes(0);
  });

  it("should remove listeners with off()", () => {
    const bus = new EventBus();
    const mockListener = vi.fn();

    bus.on(UserCreated, mockListener);
    bus.off(UserCreated, mockListener);
    bus.emit(new UserCreated("test-user"));

    expect(mockListener).toHaveBeenCalledTimes(0);
  });

  it("should handle abort signals", () => {
    const bus = new EventBus();
    const mockListener = vi.fn();
    const controller = new AbortController();

    bus.on(UserCreated, mockListener, controller.signal);
    controller.abort();
    bus.emit(new UserCreated("test-user"));

    expect(mockListener).toHaveBeenCalledTimes(0);
  });

  it("should emit events by name", () => {
    const bus = new EventBus();
    const mockListener = vi.fn();

    bus.on(UserCreated, mockListener);
    bus.emitByName("UserCreated", "name-test");

    expect(mockListener).toHaveBeenCalledTimes(1);
    expect(mockListener.mock.calls[0]).toEqual(["name-test", {}]);
  });

  it("should integrate with publishing channel", () => {
    const mockChannel = {
      publish: vi.fn(),
      subscribe: vi.fn(),
    };

    const bus = new EventBus({
      channel: mockChannel as unknown as Channel<Record<string, any>>,
    });
    const mockListener = vi.fn();

    // Test channel registration
    bus.on(UserCreated, mockListener);
    expect(mockChannel.subscribe).toHaveBeenCalledTimes(1);

    // Test event publishing
    const event = new UserCreated("channel-test");
    bus.emit(event);
    expect(mockChannel.publish).toHaveBeenCalledTimes(1);
    expect(mockChannel.publish.mock.calls[0]).toEqual([event.constructor.name, event.data, {}]);
  });

  it("should handle multiple listeners", () => {
    const bus = new EventBus();
    const listener1 = vi.fn();
    const listener2 = vi.fn();

    bus.on(UserCreated, listener1);
    bus.on(UserCreated, listener2);
    bus.emit(new UserCreated("multi-test"));

    expect(listener1).toHaveBeenCalledTimes(1);
    expect(listener2).toHaveBeenCalledTimes(1);
  });

  it("should handle different event types", () => {
    const bus = new EventBus();
    const userListener = vi.fn();
    const orderListener = vi.fn();

    bus.on(UserCreated, userListener);
    bus.on(OrderPlaced, orderListener);

    bus.emit(new UserCreated("user1"));
    bus.emit(new OrderPlaced(42));

    expect(userListener).toHaveBeenCalledTimes(1);
    expect(orderListener).toHaveBeenCalledTimes(1);
  });

  it("should ignore unknown events", () => {
    const bus = new EventBus();
    const mockListener = vi.fn();

    bus.on(UserCreated, mockListener);
    bus.emitByName("UnknownEvent", "data");

    expect(mockListener).toHaveBeenCalledTimes(0);
  });

  it("should handle channel-less operation", () => {
    const bus = new EventBus();
    const mockListener = vi.fn();

    bus.on(UserCreated, mockListener);
    bus.emit(new UserCreated("no-channel"));

    expect(mockListener).toHaveBeenCalledTimes(1);
    expect(mockListener.mock.calls[0]).toEqual(["no-channel", {}]);
  });

  it("should handle context", () => {
    const context = {
      user: "test-user",
    };
    const bus = new EventBus({ context });
    const mockListener = vi.fn();

    bus.on(UserCreated, mockListener);
    bus.emit(new UserCreated("context-test"));

    expect(mockListener).toHaveBeenCalledTimes(1);
    expect(mockListener.mock.calls[0]).toEqual(["context-test", context]);
  });

  it("should handle void events", () => {
    const bus = new EventBus();
    const mockListener = vi.fn();

    bus.on(VoidEvent, mockListener);
    bus.emit(new VoidEvent());

    expect(mockListener).toHaveBeenCalledTimes(1);
    expect(mockListener.mock.calls[0]).toEqual([undefined, {}]);
  });

  it("should emit with custom context", () => {
    const bus = new EventBus();
    const mockListener = vi.fn();
    const context = {
      user: "test-user",
    };

    bus.on(UserCreated, mockListener);
    bus.emit(new UserCreated("custom-context"), context);

    expect(mockListener).toHaveBeenCalledTimes(1);
    expect(mockListener.mock.calls[0]).toEqual(["custom-context", context]);
  });

  it("should handle multiple events", () => {
    const bus = new EventBus();
    const userListener = vi.fn();

    bus.on([UserCreated, OrderPlaced], userListener);

    bus.emit(new UserCreated("user1"));
    bus.emit(new OrderPlaced(42));

    expect(userListener).toHaveBeenCalledTimes(2);
  });

  it("can receive array as off argument", () => {
    const bus = new EventBus();
    const userListener = vi.fn();

    bus.on([UserCreated, OrderPlaced], userListener);

    bus.off([UserCreated, OrderPlaced], userListener);

    bus.emit(new UserCreated("user1"));
    bus.emit(new OrderPlaced(42));

    expect(userListener).toHaveBeenCalledTimes(0);
  });

  it("can receive an unsubscribed event as off", () => {
    const bus = new EventBus();
    const userListener = vi.fn();

    bus.off([UserCreated, OrderPlaced], userListener);

    bus.emit(new OrderPlaced(42));

    expect(userListener).toHaveBeenCalledTimes(0);
  });

  it("calls channel.unsubscribe on off", () => {
    const unsubscribeSpy = vi.fn();
    const bus = new EventBus({
      channel: {
        publish: vi.fn(),
        subscribe: vi.fn(),
        unsubscribe: unsubscribeSpy,
      } as Channel,
    });
    const userListener = vi.fn();

    bus.on([UserCreated, OrderPlaced], userListener);
    bus.off([UserCreated, OrderPlaced], userListener);

    bus.emit(new OrderPlaced(42));

    expect(userListener).toHaveBeenCalledTimes(0);
    expect(unsubscribeSpy).toHaveBeenCalledTimes(2);
  });
});
