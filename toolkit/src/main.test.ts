import { describe, expect, it } from "vite-plus/test";

describe("collidor toolkit modular entrypoints", () => {
  it("should export complete command module API", async () => {
    const command = await import("./command.ts");
    expect(command.Command).toBeDefined();
    expect(command.CommandBus).toBeDefined();
    expect(command.AsyncCommandBus).toBeDefined();
    expect(command.createCommand).toBeDefined();
    expect(command.PortChannelPlugin).toBeDefined();
  });

  it("should export complete event module API", async () => {
    const event = await import("./event.ts");
    expect(event.Event).toBeDefined();
    expect(event.EventBus).toBeDefined();
    expect(event.createEvent).toBeDefined();
    expect(event.PortChannel).toBeDefined();
  });

  it("should export complete injector module API", async () => {
    const injector = await import("./injector.ts");
    expect(injector.Injector).toBeDefined();
  });

  it("should export complete observable-command module API", async () => {
    const obsCommand = await import("./observable-command.ts");
    expect(obsCommand.ObservableCommandBus).toBeDefined();
  });

  it("should export complete observable-event module API", async () => {
    const obsEvent = await import("./observable-event.ts");
    expect(obsEvent.ObservableEventBus).toBeDefined();
  });

  it("should export complete result module API", async () => {
    const result = await import("./result.ts");
    expect(result.Result).toBeDefined();
  });

  it("should export complete schema-command module API", async () => {
    const schemaCommand = await import("./schema-command.ts");
    expect(schemaCommand.SchemaCommand).toBeDefined();
    expect(schemaCommand.schemaCommand).toBeDefined();
    expect(schemaCommand.createSchemaCommand).toBeDefined();
  });

  it("should export complete struct module API", async () => {
    const struct = await import("./struct.ts");
    expect(struct.s).toBeDefined();
    expect(struct.struct).toBeDefined();
    expect(struct.fromZod).toBeDefined();
    expect(struct.toZod).toBeDefined();
  });
});
