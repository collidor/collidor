import { expect, test, vi } from "vite-plus/test";
import { EventBus } from "../eventBus.ts";
import { Event } from "../eventModel.ts";
import { PortChannel } from "./port.channel.ts";
import {
  createWindowCustomEventMessageChannel,
  WindowCustomEventMessageChannel,
  WindowCustomEventPort,
} from "./windowCustomEvent.port.ts";

function delay(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

class TestEvent extends Event<string> {}
class NumberEvent extends Event<number> {}

test("WindowCustomEventPort - send and receive messages between two ports", async () => {
  const target = new EventTarget();
  const port1 = new WindowCustomEventPort({ target, eventName: "test-channel" });
  const port2 = new WindowCustomEventPort({ target, eventName: "test-channel" });

  const received1: any[] = [];
  const received2: any[] = [];

  port1.onmessage = (ev) => received1.push(ev.data);
  port2.onmessage = (ev) => received2.push(ev.data);

  port1.postMessage({ hello: "from port1" });
  port2.postMessage({ hello: "from port2" });

  await delay(10);

  expect(received1).toEqual([{ hello: "from port2" }]);
  expect(received2).toEqual([{ hello: "from port1" }]);

  port1.close();
  port2.close();
});

test("WindowCustomEventPort - does not receive own messages", async () => {
  const target = new EventTarget();
  const port = new WindowCustomEventPort({ target, eventName: "self-test" });

  const onMessage = vi.fn();
  port.onmessage = onMessage;

  port.postMessage("ping");

  await delay(10);

  expect(onMessage).toHaveBeenCalledTimes(0);
  port.close();
});

test("WindowCustomEventPort - supports addEventListener and removeEventListener", async () => {
  const target = new EventTarget();
  const port1 = new WindowCustomEventPort({ target, eventName: "listener-test" });
  const port2 = new WindowCustomEventPort({ target, eventName: "listener-test" });

  const listener = vi.fn();
  port2.addEventListener("message", listener as EventListener);

  port1.postMessage("hello");
  await delay(10);

  expect(listener).toHaveBeenCalledTimes(1);
  const ev = listener.mock.calls[0]?.[0] as MessageEvent;
  expect(ev.data).toBe("hello");

  port2.removeEventListener("message", listener as EventListener);
  port1.postMessage("world");
  await delay(10);

  expect(listener).toHaveBeenCalledTimes(1);

  port1.close();
  port2.close();
});

test("WindowCustomEventPort - supports custom serializer and parser", async () => {
  const target = new EventTarget();
  const serializer = vi.fn((data: unknown) => JSON.stringify(data));
  const parser = vi.fn((data: unknown) => JSON.parse(data as string));

  const port1 = new WindowCustomEventPort({
    target,
    eventName: "serializer-test",
    serializer,
  });
  const port2 = new WindowCustomEventPort({
    target,
    eventName: "serializer-test",
    parser,
  });

  const received: any[] = [];
  port2.onmessage = (ev) => received.push(ev.data);

  port1.postMessage({ value: 42 });
  await delay(10);

  expect(serializer).toHaveBeenCalledTimes(1);
  expect(parser).toHaveBeenCalledTimes(1);
  expect(received).toEqual([{ value: 42 }]);

  port1.close();
  port2.close();
});

test("WindowCustomEventPort - dispatches onmessageerror when parser throws", async () => {
  const target = new EventTarget();
  const port1 = new WindowCustomEventPort({ target, eventName: "error-test" });
  const port2 = new WindowCustomEventPort({
    target,
    eventName: "error-test",
    parser: () => {
      throw new Error("Parse error");
    },
  });

  const onError = vi.fn();
  port2.onmessageerror = onError;

  port1.postMessage("invalid json");
  await delay(10);

  expect(onError).toHaveBeenCalledTimes(1);

  port1.close();
  port2.close();
});

test("WindowCustomEventPort - close stops receiving events", async () => {
  const target = new EventTarget();
  const port1 = new WindowCustomEventPort({ target, eventName: "close-test" });
  const port2 = new WindowCustomEventPort({ target, eventName: "close-test" });

  const onMessage = vi.fn();
  port2.onmessage = onMessage;

  port2.close();
  expect(port2.closed).toBe(true);

  port1.postMessage("after-close");
  await delay(10);

  expect(onMessage).toHaveBeenCalledTimes(0);
  port1.close();
});

test("WindowCustomEventPort - Symbol.dispose closes the port", () => {
  const target = new EventTarget();
  const port = new WindowCustomEventPort({ target, eventName: "dispose-test" });

  expect(port.closed).toBe(false);
  port[Symbol.dispose]();
  expect(port.closed).toBe(true);
});

test("WindowCustomEventMessageChannel - paired point-to-point communication", async () => {
  const target = new EventTarget();
  const channel = new WindowCustomEventMessageChannel({ target, eventName: "paired-test" });

  const received1: any[] = [];
  const received2: any[] = [];

  channel.port1.onmessage = (ev) => received1.push(ev.data);
  channel.port2.onmessage = (ev) => received2.push(ev.data);

  // A third independent port with the same eventName should NOT receive paired messages
  const port3 = new WindowCustomEventPort({ target, eventName: "paired-test" });
  const received3: any[] = [];
  port3.onmessage = (ev) => received3.push(ev.data);

  channel.port1.postMessage("to port2");
  channel.port2.postMessage("to port1");
  port3.postMessage("from outsider");

  await delay(10);

  expect(received1).toEqual(["to port1"]);
  expect(received2).toEqual(["to port2"]);
  // port3 does not receive messages paired between port1 and port2
  expect(received3).toEqual([]);

  channel.port1.close();
  channel.port2.close();
  port3.close();
});

test("createWindowCustomEventMessageChannel factory creates paired channel", () => {
  const target = new EventTarget();
  const channel = createWindowCustomEventMessageChannel({ target });
  expect(channel).toBeInstanceOf(WindowCustomEventMessageChannel);
  expect(channel.port1).toBeInstanceOf(WindowCustomEventPort);
  expect(channel.port2).toBeInstanceOf(WindowCustomEventPort);
  channel.port1.close();
  channel.port2.close();
});

test("WindowCustomEventPort - integrate with PortChannel and EventBus", async () => {
  const target = new EventTarget();
  const port1 = new WindowCustomEventPort({ target, eventName: "eb-test" });
  const port2 = new WindowCustomEventPort({ target, eventName: "eb-test" });

  const channel1 = new PortChannel({ id: "node1", bufferTimeout: 200 });
  const channel2 = new PortChannel({ id: "node2", bufferTimeout: 200 });

  channel1.addPort(port1);
  channel2.addPort(port2);

  const bus1 = new EventBus({ channel: channel1 });
  const bus2 = new EventBus({ channel: channel2 });

  const spyListener = vi.fn();
  bus2.on(TestEvent, spyListener);

  await delay(50);

  bus1.emit(new TestEvent("Hello from bus 1!"));

  await delay(150);

  expect(spyListener).toHaveBeenCalledTimes(1);
  expect(spyListener.mock.calls[0]?.[0]).toBe("Hello from bus 1!");

  port1.close();
  port2.close();
});

test("WindowCustomEventPort - multiple EventBuses over same window target", async () => {
  const target = new EventTarget();
  const port1 = new WindowCustomEventPort({ target, eventName: "multi-bus" });
  const port2 = new WindowCustomEventPort({ target, eventName: "multi-bus" });
  const port3 = new WindowCustomEventPort({ target, eventName: "multi-bus" });

  const channel1 = new PortChannel({ id: "node1", bufferTimeout: 200 });
  const channel2 = new PortChannel({ id: "node2", bufferTimeout: 200 });
  const channel3 = new PortChannel({ id: "node3", bufferTimeout: 200 });

  channel1.addPort(port1);
  channel2.addPort(port2);
  channel3.addPort(port3);

  const bus1 = new EventBus({ channel: channel1 });
  const bus2 = new EventBus({ channel: channel2 });
  const bus3 = new EventBus({ channel: channel3 });

  const spy2 = vi.fn();
  const spy3 = vi.fn();
  bus2.on(NumberEvent, spy2);
  bus3.on(NumberEvent, spy3);

  await delay(50);

  bus1.emit(new NumberEvent(99));

  await delay(150);

  expect(spy2).toHaveBeenCalledTimes(1);
  expect(spy2.mock.calls[0]?.[0]).toBe(99);
  expect(spy3).toHaveBeenCalledTimes(1);
  expect(spy3.mock.calls[0]?.[0]).toBe(99);

  port1.close();
  port2.close();
  port3.close();
});

test("WindowCustomEventPort - createBridge attaches port to channel", () => {
  const target = new EventTarget();
  const channel = new PortChannel({ id: "bridge-test" });

  const bridge = WindowCustomEventPort.createBridge(channel, {
    target,
    eventName: "bridge-event",
  });

  expect(channel.ports.has(bridge.port)).toBe(true);
  bridge.disconnect();
  expect(bridge.port.closed).toBe(true);
});
