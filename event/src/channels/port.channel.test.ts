import { expect, test, vi } from "vite-plus/test";

import { EventBus, type MessagePortLike } from "../main.ts";
import { PortChannel, type PortChannelOptions } from "./port.channel.ts";
import { Event } from "../eventModel.ts";

function delay(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

// A simple FakeMessagePort that implements MessagePortLike for testing.
class FakeMessagePort implements MessagePortLike {
  public messages: any[] = [];
  public onmessage: ((ev: any) => void) | null = null;
  public onmessageerror: ((ev: MessageEvent) => void) | null = null;

  constructor(public name = "FakeMessagePort") {}

  postMessage(message: any): void {
    this.messages.push(typeof message === "string" ? JSON.parse(message) : message);
  }
  start(): void {}
}

test("PortChannel - addPort should add a port and listen to message events", () => {
  const port = new FakeMessagePort();
  const channel = new PortChannel({});
  channel.addPort(port);

  expect(channel.ports.has(port)).toBe(true);
  expect(port.onmessage, "onmessage should be set").not.toBeNull();
  expect(port.onmessageerror, "onmessageerror should be set").not.toBeNull();
});

test("PortChannel - addPort should send start message to port", () => {
  const port = new FakeMessagePort();
  const channel = new PortChannel({});
  channel.addPort(port);

  expect(port.messages.length).toBe(1);
  expect(port.messages[0].type).toBe("startEvent");
});

test("PortChannel - addPort should call onConnect if provided", () => {
  const port = new FakeMessagePort();
  const onConnect = vi.fn();
  const channel = new PortChannel({ onConnect });
  channel.addPort(port);

  expect(onConnect).toHaveBeenCalledTimes(1);
  expect(onConnect.mock.calls[0]).toEqual([port, channel.id]);
});

test("PortChannel - subscribe adds listeners and publish subscribeEvent", () => {
  const port = new FakeMessagePort();
  const channel = new PortChannel({});
  channel.addPort(port);

  channel.subscribe("TestEvent", () => {});

  expect(channel.listeners.has("TestEvent")).toBe(true);
  expect(port.messages.length).toBe(2);
  expect(port.messages[1].type).toBe("subscribeEvent");
  expect(port.messages[1].name).toBe("TestEvent");
});

test("PortChannel - unsubscribe removes listeners and publish unsubscribeEvent", () => {
  const port = new FakeMessagePort();
  const channel = new PortChannel({});
  channel.addPort(port);

  const callback = () => {};
  channel.subscribe("TestEvent", callback);
  channel.unsubscribe("TestEvent", callback);

  expect(channel.listeners.has("TestEvent")).toBe(false);
  expect(port.messages.length).toBe(3);
  expect(port.messages[2].type).toBe("unsubscribeEvent");
  expect(port.messages[2].name).toBe("TestEvent");
});

test("PortChannel - should send subscribeEvent to all connected ports when start is received", () => {
  const channel = new PortChannel({});
  const fakePort = new FakeMessagePort();
  channel.addPort(fakePort);

  channel.subscribe("TestEvent", () => {});
  channel.subscribe("TestEvent2", () => {});

  fakePort.onmessage?.({
    data: JSON.stringify({ type: "startEvent", source: crypto.randomUUID() }),
    currentTarget: fakePort,
  });

  expect(fakePort.messages.length).toBe(5);
  expect(fakePort.messages[0].type).toBe("startEvent");
  expect(fakePort.messages[1].type).toBe("subscribeEvent");
  expect(fakePort.messages[1].name).toBe("TestEvent");
  expect(fakePort.messages[2].type).toBe("subscribeEvent");
  expect(fakePort.messages[2].name).toBe("TestEvent2");
  expect(fakePort.messages[3].type).toBe("startAckEvent");
  expect(fakePort.messages[3].listeners).toEqual(["TestEvent", "TestEvent2"]);
  expect(fakePort.messages[4].type).toBe("subscribeEvent");
  expect(fakePort.messages[4].name).toEqual(["TestEvent", "TestEvent2"]);
});

test("PortChannel - unsubscribe should do nothing if no listeners", () => {
  const port = new FakeMessagePort();
  const channel = new PortChannel({});
  channel.addPort(port);

  channel.unsubscribe("TestEvent", () => {});

  expect(port.messages.length).toBe(1);
});

test("PortChannel - publish should send dataEvent to all subscribed ports", () => {
  const channel = new PortChannel({});
  const fakePort = new FakeMessagePort();
  channel.addPort(fakePort);

  class TestEvent extends Event<string> {}

  fakePort.onmessage?.({
    data: JSON.stringify({
      type: "subscribeEvent",
      name: "TestEvent",
      source: crypto.randomUUID(),
    }),
    currentTarget: fakePort,
  });

  const event = new TestEvent("Hello");

  channel.publish(TestEvent.name, event.data);

  expect(fakePort.messages.length).toBe(2);
  expect(fakePort.messages[1].type).toBe("dataEvent");
  expect(fakePort.messages[1].name).toBe("TestEvent");
});

test("PortChannel - should delete port on message error", () => {
  const port = new FakeMessagePort();
  const channel = new PortChannel({});
  channel.addPort(port);

  port.onmessageerror?.({
    currentTarget: port,
  } as any);

  expect(channel.ports.has(port)).toBe(false);
});

test("PortChannel - should call options.onStart when receives a start message", () => {
  const port = new FakeMessagePort();
  const onStart = vi.fn();
  const channel = new PortChannel({ onStart });
  channel.addPort(port);

  const source = crypto.randomUUID();
  port.onmessage?.({
    data: JSON.stringify({ type: "startEvent", source }),
    currentTarget: port,
  });

  expect(onStart).toHaveBeenCalledTimes(1);
  expect(onStart.mock.calls[0]).toEqual([port, source]);
});

test("PortChannel - subscribeEvent should add port subscription", () => {
  const port = new FakeMessagePort();
  const channel = new PortChannel({});
  channel.addPort(port);

  const source = crypto.randomUUID();
  port.onmessage?.({
    data: JSON.stringify({ type: "subscribeEvent", name: "TestEvent", source }),
    currentTarget: port,
  });

  expect(channel.portSubscriptions.has("TestEvent")).toBe(true);
  expect(channel.portSubscriptions.get("TestEvent")?.has(port)).toBe(true);
});

test("PortChannel - subscribeEvent should add port subscription for multiple event names", () => {
  const port = new FakeMessagePort();
  const channel = new PortChannel({});
  channel.addPort(port);

  const source = crypto.randomUUID();
  port.onmessage?.({
    data: JSON.stringify({
      type: "subscribeEvent",
      name: ["TestEvent", "TestEvent2"],
      source,
    }),
    currentTarget: port,
  });

  expect(channel.portSubscriptions.get("TestEvent")?.has(port)).toBe(true);
  expect(channel.portSubscriptions.get("TestEvent2")?.has(port)).toBe(true);

  // event -> source
  expect(channel.sourceSubscriptions.get("TestEvent")?.has(source)).toBe(true);
  expect(channel.sourceSubscriptions.get("TestEvent2")?.has(source)).toBe(true);

  // port -> source
  expect(channel.portIds.get(port)?.has(source)).toBe(true);

  // source -> port
  expect(channel.idPorts.get(source)?.has(port)).toBe(true);
});

test("PortChannel - unsubscribeEvent should remove port subscription", () => {
  const port = new FakeMessagePort();
  const channel = new PortChannel({});
  channel.addPort(port);

  const source = crypto.randomUUID();

  port.onmessage?.({
    data: JSON.stringify({
      type: "subscribeEvent",
      name: "TestEvent",
      source,
    }),
    currentTarget: port,
  });

  port.onmessage?.({
    data: JSON.stringify({
      type: "unsubscribeEvent",
      name: "TestEvent",
      source,
    }),
    currentTarget: port,
  });

  expect(
    channel.portSubscriptions.has("TestEvent"),
    'channel.portSubscriptions.has("TestEvent")',
  ).toBe(false);
  expect(channel.idPorts.has(source), "channel.idPorts.has(source)").toBe(false);
  expect(channel.portIds.has(port), "channel.portIds.has(port)").toBe(false);
  expect(
    channel.sourceSubscriptions.has("TestEvent"),
    'channel.sourceSubscriptions.has("TestEvent")',
  ).toBe(false);
});

test("PortChannel - unsubscribeEvent should remove port subscription for multiple event names", () => {
  const port = new FakeMessagePort();
  const channel = new PortChannel({});
  channel.addPort(port);

  const source = crypto.randomUUID();
  port.onmessage?.({
    data: JSON.stringify({
      type: "subscribeEvent",
      name: ["TestEvent", "TestEvent2"],
      source,
    }),
    currentTarget: port,
  });

  port.onmessage?.({
    data: JSON.stringify({
      type: "unsubscribeEvent",
      name: ["TestEvent", "TestEvent2"],
      source,
    }),
    currentTarget: port,
  });

  expect(channel.portSubscriptions.has("TestEvent")).toBe(false);
  expect(channel.portSubscriptions.has("TestEvent2")).toBe(false);
});

test("PortChannel - remove port with removePort call", () => {
  const port = new FakeMessagePort();
  const channel = new PortChannel({});
  channel.addPort(port);

  channel.removePort(port);

  expect(channel.ports.has(port)).toBe(false);
});

test("PortChannel - emits internal PortChannelEvents", () => {
  const port = new FakeMessagePort();
  const channel = new PortChannel({});
  const source = crypto.randomUUID();
  {
    const onConnect = vi.fn();
    channel.on("connectEvent", onConnect);
    channel.addPort(port);
    expect(onConnect).toHaveBeenCalledTimes(1);
    expect(channel["eventBus"]["listeners"]["connectEvent"]?.size).toBe(2);

    channel.off("connectEvent", onConnect);

    expect(channel["eventBus"]["listeners"]["connectEvent"]?.size).toBe(1);
  }

  {
    const onStart = vi.fn();
    channel.on("startEvent", onStart);
    port.onmessage?.({
      data: JSON.stringify({ type: "startEvent", source }),
      currentTarget: port,
    });
    expect(onStart).toHaveBeenCalledTimes(1);
  }

  {
    const onSubscribe = vi.fn();
    channel.on("subscribeEvent", onSubscribe);
    port.onmessage?.({
      data: JSON.stringify({
        type: "subscribeEvent",
        name: "TestEvent",
        source,
      }),
      currentTarget: port,
    });
    expect(onSubscribe).toHaveBeenCalledTimes(2);
  }

  {
    const onUnsubscribe = vi.fn();
    channel.on("unsubscribeEvent", onUnsubscribe);
    port.onmessage?.({
      data: JSON.stringify({
        type: "unsubscribeEvent",
        name: "TestEvent",
        source,
      }),
      currentTarget: port,
    });
    expect(onUnsubscribe).toHaveBeenCalledTimes(2);
  }

  {
    const onData = vi.fn();
    channel.on("dataEvent", onData);
    port.onmessage?.({
      data: JSON.stringify({ type: "dataEvent", name: "TestEvent", source }),
      currentTarget: port,
    });
    expect(onData).toHaveBeenCalledTimes(2);
  }

  {
    const onDisconnect = vi.fn();
    channel.on("disconnectEvent", onDisconnect);
    channel.removePort(port);
    expect(onDisconnect).toHaveBeenCalledTimes(1);
  }
});

test("PortChannel Buffer - buffered events are flushed when a port subscribes", async () => {
  const options: PortChannelOptions = { bufferTimeout: 2000 };
  const channel = new PortChannel(options);
  // Publish an event with no subscribers.
  channel.publish("TestEvent", "Hello");

  // Create a FakeMessagePort and add it to the channel.
  const port = new FakeMessagePort();
  channel.addPort(port);
  const source = crypto.randomUUID();

  // Now subscribe to the event. This should trigger a subscribeEvent which in turn calls addPortSubscription,
  // flushing any buffered events for "TestEvent" to the port.
  port.onmessage?.({
    data: JSON.stringify({
      type: "subscribeEvent",
      name: "TestEvent",
      source,
    }),
    currentTarget: port,
  });

  // Allow some time for the buffered events to be flushed.
  await delay(100);

  // The port should now have received the buffered dataEvent.
  // The first message is the "startEvent" from addPort.
  // The subsequent messages should include a subscribeEvent (from subscribe) and then the flushed buffered event.
  expect(port.messages.length, "Port should have received buffered event").toBeGreaterThanOrEqual(
    2,
  );
  const flushed = port.messages.find(
    (msg: any) => msg.type === "dataEvent" && msg.name === "TestEvent",
  );
  expect(flushed, "Buffered event should have been flushed to the port").toBeTruthy();
  expect(flushed.data).toBe("Hello");
});

test("PortChannel Buffer - buffered events are removed after timeout", async () => {
  const options: PortChannelOptions = { bufferTimeout: 100 };
  const channel = new PortChannel(options);
  // Publish an event with no subscribers.
  channel.publish("TestEvent", "Hello Timeout");

  // Wait for longer than the buffer timeout.
  await delay(150);

  // Verify that the buffer for "TestEvent" has been cleared.
  const buffered = (channel as any).bufferedEvents.get("TestEvent");
  expect(buffered, "Buffered events should be cleared after timeout").toBeUndefined();
});

test("PortChannel Buffer - internal ack/response/unsubscribe events are never buffered", () => {
  const channel = new PortChannel({ bufferTimeout: 2000 });

  // Nobody listens: a directed protocol frame has no meaning later on, so it
  // must be dropped instead of being replayed to a future subscriber.
  channel.publish(
    channel.getAckName("Cmd"),
    { id: "1" },
    {
      singleConsumer: true,
      target: "peer",
    },
  );
  channel.publish(
    channel.getResponseName("Cmd"),
    { id: "1", done: true },
    {
      singleConsumer: true,
      target: "peer",
    },
  );
  channel.publish(
    channel.getUnsubscribeName("Cmd"),
    { id: "1" },
    {
      singleConsumer: true,
      target: "peer",
    },
  );

  expect((channel as any).bufferedEvents.size).toBe(0);

  // Ordinary events are still buffered.
  channel.publish("Cmd", { id: "1" });
  expect((channel as any).bufferedEvents.has("Cmd")).toBe(true);

  channel[Symbol.dispose]();
});

function connectPorts(...ports: FakeMessagePort[]) {
  for (const port of ports) {
    port.postMessage = function (this: FakeMessagePort, message: any) {
      this.messages.push(message);

      for (const p of ports) {
        if (p === port) continue;
        p.onmessage?.({ data: message, currentTarget: p });
      }
    };
  }
}

class TestEvent extends Event<string> {}

// A client/server pair where "Cmd" streams `data` numbers, one every 5ms.
function setupStreamingPair() {
  const server = new PortChannel({ id: "server", bufferTimeout: 50 });
  const client = new PortChannel({ id: "client", bufferTimeout: 50 });
  const serverPort = new FakeMessagePort("server");
  const clientPort = new FakeMessagePort("client");
  connectPorts(serverPort, clientPort);
  server.addPort(serverPort);
  client.addPort(clientPort);

  server.subscribe("Cmd", (req: { id: string; data: number }, _ctx, ev) => {
    const target = ev.source;
    server.publish("Cmd_Ack", { id: req.id }, { singleConsumer: true, target });
    void (async () => {
      for (let i = 0; i < req.data; i++) {
        await delay(5);
        server.publish(
          "Cmd_Response",
          { id: req.id, data: i, done: false },
          { singleConsumer: true, target },
        );
      }
      server.publish(
        "Cmd_Response",
        { id: req.id, data: null, done: true },
        { singleConsumer: true, target },
      );
    })();
  });

  const open = (n: number) => {
    const frames: string[] = [];
    client.sendStreamWithFailover("Cmd", n, (d, done) => {
      frames.push(done ? "done" : String(d));
    });
    return frames;
  };
  return { server, client, open };
}

test("PortChannel - a stream that finishes first does not cut off a longer one", async () => {
  const { server, client, open } = setupStreamingPair();

  const long = open(6);
  const short = open(2);
  await delay(100);

  expect(short).toEqual(["0", "1", "done"]);
  expect(long).toEqual(["0", "1", "2", "3", "4", "5", "done"]);

  client[Symbol.dispose]();
  server[Symbol.dispose]();
});

test("PortChannel - overlapping streams release all response listeners when done", async () => {
  const { server, client, open } = setupStreamingPair();

  // Shorter one first, so the stream that finishes last is not the first opened.
  open(2);
  open(6);
  open(4);
  await delay(100);

  expect(client.responseSubscriptions.size).toBe(0);
  expect((client as any).listeners.has("Cmd_Response")).toBe(false);
  expect((client as any).listeners.has("Cmd_Unsubscribe")).toBe(false);

  client[Symbol.dispose]();
  server[Symbol.dispose]();
});

test("PortChannel - should send event from one end to the other", async () => {
  const options: PortChannelOptions = { bufferTimeout: 100 };
  const channel1 = new PortChannel(options);
  const channel2 = new PortChannel(options);

  const port1 = new FakeMessagePort();
  const port2 = new FakeMessagePort();

  connectPorts(port1, port2);

  channel1.addPort(port1);
  channel2.addPort(port2);

  const eventBus1 = new EventBus({
    channel: channel1,
  });

  const eventBus2 = new EventBus({
    channel: channel2,
  });

  const testEventSpy = vi.fn();
  eventBus2.on(TestEvent, testEventSpy);

  eventBus1.emit(new TestEvent("hello there"));

  await delay(150);

  expect(testEventSpy.mock.calls[0]?.[0]).toBe("hello there");
});

test("PortChannel - should send event with single consumer to listener", async () => {
  const channel1 = new PortChannel({ bufferTimeout: 100, id: "1" });
  const channel2 = new PortChannel({ bufferTimeout: 100, id: "2" });

  const port1 = new FakeMessagePort("1");
  const port2 = new FakeMessagePort("2");

  connectPorts(port1, port2);

  channel1.addPort(port1);
  channel2.addPort(port2);

  const eventBus2 = new EventBus({
    channel: channel2,
  });

  const testEventSpy = vi.fn();
  eventBus2.on(TestEvent, testEventSpy);

  channel1.publish("TestEvent", "hello there", {
    singleConsumer: true,
  });

  await delay(150);

  expect(testEventSpy.mock.calls[0]?.[0]).toBe("hello there");
});

test("PortChannel - should send event for all consumers", async () => {
  const channel1 = new PortChannel({ bufferTimeout: 100, id: "1" });
  const channel2 = new PortChannel({ bufferTimeout: 100, id: "2" });
  const channel3 = new PortChannel({ bufferTimeout: 100, id: "3" });

  const port1 = new FakeMessagePort("1");
  const port2 = new FakeMessagePort("2");
  const port3 = new FakeMessagePort("3");

  connectPorts(port1, port2, port3);

  channel1.addPort(port1);
  channel2.addPort(port2);
  channel3.addPort(port3);

  const eventBus2 = new EventBus({
    channel: channel2,
  });

  const eventBus3 = new EventBus({
    channel: channel3,
  });

  const testEventSpy = vi.fn();
  eventBus2.on(TestEvent, testEventSpy);
  eventBus3.on(TestEvent, testEventSpy);

  channel1.publish("TestEvent", "hello there");

  await delay(150);

  expect(testEventSpy.mock.calls.length).toBe(2);
});

test("PortChannel - should send event for single consumer", async () => {
  const channel1 = new PortChannel({ bufferTimeout: 100, id: "1" });
  const channel2 = new PortChannel({ bufferTimeout: 100, id: "2" });
  const channel3 = new PortChannel({ bufferTimeout: 100, id: "3" });

  const port1 = new FakeMessagePort("1");
  const port2 = new FakeMessagePort("2");
  const port3 = new FakeMessagePort("3");

  connectPorts(port1, port2, port3);

  channel1.addPort(port1);
  channel2.addPort(port2);
  channel3.addPort(port3);

  const eventBus2 = new EventBus({
    channel: channel2,
  });

  const eventBus3 = new EventBus({
    channel: channel3,
  });

  const testEventSpy2 = vi.fn();
  const testEventSpy3 = vi.fn();
  eventBus2.on(TestEvent, testEventSpy2);
  eventBus3.on(TestEvent, testEventSpy3);

  channel1.publish("TestEvent", "hello there", {
    singleConsumer: true,
  });

  await delay(150);

  expect(testEventSpy2.mock.calls.length).toBe(1);
  expect(testEventSpy3.mock.calls.length).toBe(0);

  channel1.publish("TestEvent", "hello there", {
    singleConsumer: true,
  });

  await delay(150);

  expect(testEventSpy2.mock.calls.length).toBe(1);
  expect(testEventSpy3.mock.calls.length).toBe(1);

  channel1.publish("TestEvent", "hello there", {
    singleConsumer: true,
  });

  await delay(150);

  expect(testEventSpy2.mock.calls.length).toBe(2);
  expect(testEventSpy3.mock.calls.length).toBe(1);
});

test("PortChannel - should send event for targeted consumer", async () => {
  const channel1 = new PortChannel({ bufferTimeout: 100, id: "1" });
  const channel2 = new PortChannel({ bufferTimeout: 100, id: "2" });
  const channel3 = new PortChannel({ bufferTimeout: 100, id: "3" });

  const port1 = new FakeMessagePort("1");
  const port2 = new FakeMessagePort("2");
  const port3 = new FakeMessagePort("3");

  connectPorts(port1, port2, port3);

  channel1.addPort(port1);
  channel2.addPort(port2);
  channel3.addPort(port3);

  const eventBus2 = new EventBus({
    channel: channel2,
  });

  const eventBus3 = new EventBus({
    channel: channel3,
  });

  const testEventSpy2 = vi.fn();
  const testEventSpy3 = vi.fn();
  eventBus2.on(TestEvent, testEventSpy2);
  eventBus3.on(TestEvent, testEventSpy3);

  channel1.publish("TestEvent", "hello there", {
    singleConsumer: true,
    target: "3",
  });

  await delay(150);

  expect(testEventSpy2.mock.calls.length).toBe(0);
  expect(testEventSpy3.mock.calls.length).toBe(1);

  channel1.publish("TestEvent", "hello there", {
    singleConsumer: true,
    target: "3",
  });

  await delay(150);

  expect(testEventSpy2.mock.calls.length).toBe(0);
  expect(testEventSpy3.mock.calls.length).toBe(2);

  channel1.publish("TestEvent", "hello there", {
    singleConsumer: true,
  });

  await delay(150);

  expect(testEventSpy2.mock.calls.length).toBe(1);
  expect(testEventSpy3.mock.calls.length).toBe(2);
});

test("PortChannel - default serializer should ignore undefined values", async () => {
  const channel1 = new PortChannel({ bufferTimeout: 100, id: "1" });
  const channel2 = new PortChannel({ bufferTimeout: 100, id: "2" });
  const channel3 = new PortChannel({ bufferTimeout: 100, id: "3" });

  const port1 = new FakeMessagePort("1");
  const port2 = new FakeMessagePort("2");
  const port3 = new FakeMessagePort("3");

  connectPorts(port1, port2, port3);

  channel1.addPort(port1);
  channel2.addPort(port2);
  channel3.addPort(port3);

  const eventBus2 = new EventBus({
    channel: channel2,
  });

  const eventBus3 = new EventBus({
    channel: channel3,
  });

  const testEventSpy = vi.fn();
  eventBus2.on(TestEvent, testEventSpy);
  eventBus3.on(TestEvent, testEventSpy);

  channel1.publish("TestEvent", undefined);

  await delay(150);

  expect(testEventSpy.mock.calls.length).toBe(2);
  expect(testEventSpy.mock.calls.every((call) => call[0] === undefined)).toBe(true);
});

test("PortChannel - should emit close event on Symbol.dispose call", async () => {
  const port = new FakeMessagePort();

  {
    using channel = new PortChannel();
    channel.addPort(port);
    await delay(100);
  }

  expect(port.messages.at(0).type).toBe("startEvent");
  expect(port.messages.at(1).type).toBe("closeEvent");
});

test("PortChannel - should accept custom serializer", async () => {
  let receivedData: Uint8Array | undefined;
  const serializer = {
    deserialize(data: Uint8Array) {
      const textDecoder = new TextDecoder();
      receivedData = data;
      return JSON.parse(textDecoder.decode(data));
    },
    serialize(data: any): Uint8Array {
      const textEncoder = new TextEncoder();
      return textEncoder.encode(JSON.stringify(data));
    },
  };
  const channel = new PortChannel({
    context: {},
    serializer,
  });
  const channel2 = new PortChannel({
    context: {},
    serializer,
  });

  const port = new FakeMessagePort();
  const port2 = new FakeMessagePort();

  channel.addPort(port);
  channel2.addPort(port2);

  connectPorts(port, port2);

  const eventBus = new EventBus({ channel });

  const eventBus2 = new EventBus({ channel: channel2 });

  await delay(50);

  const eventSpy = vi.fn();
  eventBus.on(TestEvent, eventSpy);

  eventBus2.emit(new TestEvent("Hello there"));

  await delay(50);

  expect(eventSpy).toHaveBeenCalledTimes(1);
  expect(eventSpy.mock.calls[0]?.[0]).toBe("Hello there");
  expect(receivedData?.byteLength).toBe(108);
});

test("PortChannel - does not delete shared port when only one source disconnects", () => {
  const channel = new PortChannel({});
  const port = new FakeMessagePort();
  channel.addPort(port);

  // Two different sources subscribe on the same port
  channel["subscribeEvent"](
    {
      type: "subscribeEvent",
      name: "SharedEvent",
      source: "source-1",
    },
    port,
  );

  channel["subscribeEvent"](
    {
      type: "subscribeEvent",
      name: "SharedEvent",
      source: "source-2",
    },
    port,
  );

  expect(channel.ports.has(port)).toBe(true);
  expect(channel.idPorts.has("source-1")).toBe(true);
  expect(channel.idPorts.has("source-2")).toBe(true);

  // Source-1 closes
  channel.removePort(port, "source-1");

  // Port must STILL be in channel.ports because source-2 is alive!
  expect(channel.ports.has(port)).toBe(true);
  expect(channel.idPorts.has("source-1")).toBe(false);
  expect(channel.idPorts.has("source-2")).toBe(true);
  expect(channel.portSubscriptions.get("SharedEvent")?.has(port)).toBe(true);

  // Source-2 closes
  channel.removePort(port, "source-2");

  // Now the physical port has no sources left and is removed
  expect(channel.ports.has(port)).toBe(false);
  expect(channel.idPorts.has("source-2")).toBe(false);
  expect(channel.portSubscriptions.has("SharedEvent")).toBe(false);
});

test("PortChannel - does not remove event subscription for co-located peers on unsubscription", () => {
  const channel = new PortChannel({});
  const port = new FakeMessagePort();
  channel.addPort(port);

  channel["subscribeEvent"](
    {
      type: "subscribeEvent",
      name: "CommonEvent",
      source: "peer-A",
    },
    port,
  );

  channel["subscribeEvent"](
    {
      type: "subscribeEvent",
      name: "CommonEvent",
      source: "peer-B",
    },
    port,
  );

  expect(channel.portSubscriptions.get("CommonEvent")?.has(port)).toBe(true);

  // Peer-A unsubscribes from CommonEvent
  channel["unsubscribeEvent"](
    {
      type: "unsubscribeEvent",
      name: "CommonEvent",
      source: "peer-A",
    },
    port,
  );

  // Port must STILL be subscribed to CommonEvent because peer-B is still subscribed!
  expect(channel.portSubscriptions.get("CommonEvent")?.has(port)).toBe(true);
  expect(channel.sourceSubscriptions.get("CommonEvent")?.has("peer-B")).toBe(true);
  expect(channel.sourceSubscriptions.get("CommonEvent")?.has("peer-A")).toBe(false);

  // Peer-B unsubscribes
  channel["unsubscribeEvent"](
    {
      type: "unsubscribeEvent",
      name: "CommonEvent",
      source: "peer-B",
    },
    port,
  );

  expect(channel.portSubscriptions.has("CommonEvent")).toBe(false);
  expect(channel.sourceSubscriptions.has("CommonEvent")).toBe(false);
});

test("PortChannel - clearBufferedEvents removes all timeouts on disposal", () => {
  const channel = new PortChannel({ bufferTimeout: 10000 });
  channel.publish("UnsubEvent", "data1");
  channel.publish("UnsubEvent", "data2");

  expect(channel["bufferedEvents"].has("UnsubEvent")).toBe(true);
  expect(channel["bufferedEvents"].get("UnsubEvent")?.length).toBe(2);

  // Disposing channel clears buffered events and their timers immediately
  channel[Symbol.dispose]();

  expect(channel["bufferedEvents"].size).toBe(0);
});

test("PortChannel - registers peer even when incoming subscribeEvent has empty listeners", () => {
  const channel = new PortChannel({});
  const port = new FakeMessagePort();
  channel.addPort(port);

  channel["subscribeEvent"](
    {
      type: "subscribeEvent",
      name: [],
      source: "empty-source",
    },
    port,
  );

  expect(channel.idPorts.has("empty-source")).toBe(true);
});

test("PortChannel - availability tracking and onAvailabilityChange", () => {
  const channel = new PortChannel({});
  const port = new FakeMessagePort();
  channel.addPort(port);

  const changes: { name: string; isAvailable: boolean }[] = [];
  const off = channel.onAvailabilityChange((name, isAvailable) => {
    changes.push({ name, isAvailable });
  });

  expect(channel.isAvailable("TopicA")).toBe(false);

  // Peer announces TopicA
  channel["addPortSubscription"](port, "TopicA", "peer1");
  expect(channel.isAvailable("TopicA")).toBe(true);
  expect(channel.getAvailableCommands()).toEqual(["TopicA"]);
  expect(changes.length).toBe(1);
  expect(changes[0]).toEqual({ name: "TopicA", isAvailable: true });

  // Co-located second peer also announces TopicA -> should not fire second true
  channel["addPortSubscription"](port, "TopicA", "peer2");
  expect(changes.length).toBe(1);

  // peer1 unsubscribes -> TopicA still available via peer2
  channel["removePortSubscription"](port, "TopicA", "peer1");
  expect(channel.isAvailable("TopicA")).toBe(true);
  expect(changes.length).toBe(1);

  // peer2 unsubscribes -> TopicA now unavailable
  channel["removePortSubscription"](port, "TopicA", "peer2");
  expect(channel.isAvailable("TopicA")).toBe(false);
  expect(changes.length).toBe(2);
  expect(changes[1]).toEqual({ name: "TopicA", isAvailable: false });

  off();
});

test("PortChannel - bidirectional handshake with startAckEvent", () => {
  const channelA = new PortChannel({});
  const channelB = new PortChannel({});

  channelA.subscribe("TopicA", () => {});
  channelB.subscribe("TopicB", () => {});

  const portA = new FakeMessagePort("portA");
  const portB = new FakeMessagePort("portB");

  // Pair them
  portA.postMessage = (msg) => {
    const parsed = typeof msg === "string" ? JSON.parse(msg) : msg;
    portB.onmessage?.({ data: JSON.stringify(parsed), currentTarget: portB });
  };
  portB.postMessage = (msg) => {
    const parsed = typeof msg === "string" ? JSON.parse(msg) : msg;
    portA.onmessage?.({ data: JSON.stringify(parsed), currentTarget: portA });
  };

  channelA.addPort(portA);
  channelB.addPort(portB);

  // Channel A should now know TopicB from Channel B
  expect(channelA.isAvailable("TopicB")).toBe(true);
  // Channel B should now know TopicA from Channel A
  expect(channelB.isAvailable("TopicA")).toBe(true);
});

test("PortChannel - sendRequestWithFailover executes request and receives response", async () => {
  const serverChannel = new PortChannel({ id: "server" });
  const clientChannel = new PortChannel({ id: "client" });

  const portServer = new FakeMessagePort("portServer");
  const portClient = new FakeMessagePort("portClient");

  portServer.postMessage = (msg) => {
    const parsed = typeof msg === "string" ? JSON.parse(msg) : msg;
    portClient.onmessage?.({ data: JSON.stringify(parsed), currentTarget: portClient });
  };
  portClient.postMessage = (msg) => {
    const parsed = typeof msg === "string" ? JSON.parse(msg) : msg;
    portServer.onmessage?.({ data: JSON.stringify(parsed), currentTarget: portServer });
  };

  serverChannel.addPort(portServer);
  clientChannel.addPort(portClient);

  // Server registers handler for "Compute"
  serverChannel.subscribe("Compute", (dataEvent: any) => {
    const ackName = serverChannel.getAckName("Compute");
    const responseName = serverChannel.getResponseName("Compute");

    // 1. Send ACK
    serverChannel.publish(
      ackName,
      { id: dataEvent.id },
      { singleConsumer: true, target: dataEvent.source },
    );

    // 2. Send Response
    serverChannel.publish(
      responseName,
      { id: dataEvent.id, data: dataEvent.data * 2, done: true },
      {
        singleConsumer: true,
        target: dataEvent.source,
      },
    );
  });

  const result = await clientChannel.sendRequestWithFailover("Compute", 21);
  expect(result).toBe(42);
});

test("PortChannel - sendRequestWithFailover fails over to next candidate when first fails to ACK", async () => {
  const clientChannel = new PortChannel({ id: "client", ackTimeout: 50 });
  const portClient = new FakeMessagePort("portClient");
  clientChannel.addPort(portClient);

  // Register two candidates for "FailingCompute"
  clientChannel["addPortSubscription"](portClient, "FailingCompute", "deadWorker");
  clientChannel["addPortSubscription"](portClient, "FailingCompute", "liveWorker");

  portClient.postMessage = (msg) => {
    const parsed = typeof msg === "string" ? JSON.parse(msg) : msg;
    if (parsed.type === "dataEvent" && parsed.name === "FailingCompute") {
      if (parsed.target === "liveWorker") {
        // liveWorker replies with ACK and response
        const ackName = clientChannel.getAckName("FailingCompute");
        const responseName = clientChannel.getResponseName("FailingCompute");
        clientChannel["onMessage"](
          {
            data: JSON.stringify({
              type: "dataEvent",
              name: ackName,
              data: { id: parsed.data.id },
              source: "liveWorker",
            }),
          } as any,
          portClient,
        );
        clientChannel["onMessage"](
          {
            data: JSON.stringify({
              type: "dataEvent",
              name: responseName,
              data: { id: parsed.data.id, data: 999, done: true },
              source: "liveWorker",
            }),
          } as any,
          portClient,
        );
      }
      // deadWorker does nothing -> drops message
    }
  };

  const result = await clientChannel.sendRequestWithFailover("FailingCompute", 100);
  expect(result).toBe(999);
});
