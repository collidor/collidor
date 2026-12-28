import { describe, expect, it } from "vite-plus/test";
import { z } from "zod";
import { Command, CommandBus } from "@collidor/command";
import { SchemaCommand } from "./schemaCommand.ts";
import { createSchemaCommand } from "./createSchemaCommand.ts";

const InputSchema = z.object({
  name: z.string(),
  age: z.number(),
});

const OutputSchema = z.object({
  success: z.boolean(),
  id: z.string(),
});

describe("createSchemaCommand - Basic Creation and Naming", () => {
  it("should create a schema command class with explicit name", () => {
    const CreateUserCommand = createSchemaCommand("CreateUserCommand", InputSchema, OutputSchema);

    expect(CreateUserCommand.name).toBe("CreateUserCommand");

    const payload = { name: "Alice", age: 30 };
    const command = new CreateUserCommand(payload);

    expect(command.constructor.name).toBe("CreateUserCommand");
    expect(command.data).toEqual(payload);
    expect(command.schema.input).toEqual(InputSchema);
    expect(command.schema.output).toEqual(OutputSchema);
    expect(CreateUserCommand.schema.input).toEqual(InputSchema);
    expect(CreateUserCommand.schema.output).toEqual(OutputSchema);

    expect(command).toBeInstanceOf(SchemaCommand);
    expect(command).toBeInstanceOf(Command);
    expect(command).toBeInstanceOf(CreateUserCommand);
  });

  it("should support options object signature", () => {
    const OptionsCommand = createSchemaCommand("OptionsCommand", {
      input: InputSchema,
      output: OutputSchema,
    });

    expect(OptionsCommand.name).toBe("OptionsCommand");
    expect(OptionsCommand.schema.input).toEqual(InputSchema);
    expect(OptionsCommand.schema.output).toEqual(OutputSchema);

    const cmd = new OptionsCommand({ name: "Bob", age: 25 });
    expect(cmd.data.name).toBe("Bob");
    expect(cmd.constructor.name).toBe("OptionsCommand");
  });

  it("should apply Zod default values when instantiated without arguments", () => {
    const DefaultInput = z.object({
      count: z.number().default(0),
      tag: z.string().default("default"),
    });
    const VoidOutput = z.void();

    const DefaultCommand = createSchemaCommand("DefaultCommand", DefaultInput, VoidOutput);

    const command = new DefaultCommand();
    expect(command.data.count).toBe(0);
    expect(command.data.tag).toBe("default");
    expect(command.constructor.name).toBe("DefaultCommand");
  });
});

// Deno's assertThrows checked both the error class and the message.
function expectNameTypeError(fn: () => unknown) {
  expect(fn).toThrow(TypeError);
  expect(fn).toThrow("SchemaCommand name must be a non-empty string");
}

describe("createSchemaCommand - Name Validation", () => {
  it("should throw TypeError for empty or whitespace name", () => {
    expectNameTypeError(() => createSchemaCommand("", InputSchema, OutputSchema));
    expectNameTypeError(() => createSchemaCommand("   ", InputSchema, OutputSchema));
  });

  it("should throw TypeError for non-string names", () => {
    expectNameTypeError(() => createSchemaCommand(null as any, InputSchema, OutputSchema));
    expectNameTypeError(() => createSchemaCommand(undefined as any, InputSchema, OutputSchema));
    expectNameTypeError(() => createSchemaCommand(123 as any, InputSchema, OutputSchema));
  });
});

describe("createSchemaCommand - Bundler Minification Resilience", () => {
  it("should preserve class name even if variable name is mangled", () => {
    // Simulating a bundler renaming variable `CreateUserCommand` to `a`
    const a = createSchemaCommand("CreateUserCommand", InputSchema, OutputSchema);

    expect(a.name).toBe("CreateUserCommand");

    const instance = new a({ name: "Charlie", age: 40 });
    expect(instance.constructor.name).toBe("CreateUserCommand");
  });
});

describe("createSchemaCommand - CommandBus Integration", () => {
  const CreateUserCommand = createSchemaCommand("CreateUserCommand", InputSchema, OutputSchema);

  it("should register and execute on CommandBus", () => {
    const bus = new CommandBus();

    bus.register(CreateUserCommand, (cmd) => {
      expect(cmd.data.name).toBe("Alice");
      return {
        success: true,
        id: "user_123",
      };
    });

    const result = bus.execute(new CreateUserCommand({ name: "Alice", age: 30 }));

    expect(result).toEqual({ success: true, id: "user_123" });
  });

  it("should check availability using constructor and string name", () => {
    const bus = new CommandBus();
    expect(bus.isAvailable(CreateUserCommand)).toBe(false);
    expect(bus.isAvailable("CreateUserCommand")).toBe(false);

    bus.register(CreateUserCommand, () => ({ success: true, id: "ok" }));

    expect(bus.isAvailable(CreateUserCommand)).toBe(true);
    expect(bus.isAvailable("CreateUserCommand")).toBe(true);
    expect(bus.getAvailableCommands().includes("CreateUserCommand")).toBe(true);
  });

  it("should handle schema command in streams", async () => {
    const bus = new CommandBus();
    const StreamInput = z.object({ limit: z.number() });
    const StreamOutput = z.number();

    const NumberStreamCommand = createSchemaCommand(
      "NumberStreamCommand",
      StreamInput,
      StreamOutput,
    );

    bus.registerStream(NumberStreamCommand, (cmd, _ctx, next) => {
      for (let i = 0; i < cmd.data.limit; i++) {
        next(i, i === cmd.data.limit - 1);
      }
      return () => {};
    });

    const results: number[] = [];
    await new Promise((resolve) => {
      bus.stream(new NumberStreamCommand({ limit: 4 }), (data, done) => {
        results.push(data);
        if (done) resolve(undefined);
      });
    });

    expect(results).toEqual([0, 1, 2, 3]);
  });
});

describe("createSchemaCommand - Subclassing", () => {
  it("should allow extending the returned command class", () => {
    const Base = createSchemaCommand("BaseCommand", InputSchema, OutputSchema);

    class ChildCommand extends Base {
      public extra = "extra_field";
    }

    const child = new ChildCommand({ name: "Dan", age: 20 });
    expect(child.data.name).toBe("Dan");
    expect(child.extra).toBe("extra_field");
    expect(child).toBeInstanceOf(Base);
    expect(child).toBeInstanceOf(SchemaCommand);
    expect(child).toBeInstanceOf(Command);
  });
});
