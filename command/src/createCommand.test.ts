import { describe, it, expect } from "vite-plus/test";
import { Command } from "./commandModel.ts";
import { CommandBus } from "./commandBus.ts";
import { AsyncCommandBus } from "./asyncCommandBus.ts";
import { createCommand } from "./createCommand.ts";

describe("createCommand - Basic Creation and Naming", () => {
  it("should create a command class with explicit name", () => {
    const CustomCommand = createCommand<{ message: string }, string>("CustomCommand");

    expect(CustomCommand.name).toBe("CustomCommand");

    const cmd = new CustomCommand({ message: "hello" });
    expect(cmd.constructor.name).toBe("CustomCommand");
    expect(cmd.data).toEqual({ message: "hello" });
    expect(cmd).toBeInstanceOf(Command);
    expect(cmd).toBeInstanceOf(CustomCommand);
  });

  it("should support void payload commands without arguments", () => {
    const PingCommand = createCommand<void, string>("PingCommand");

    expect(PingCommand.name).toBe("PingCommand");

    const cmd = new PingCommand();
    expect(cmd.constructor.name).toBe("PingCommand");
    expect(cmd.data).toBe(undefined);
    expect(cmd).toBeInstanceOf(Command);
    expect(cmd).toBeInstanceOf(PingCommand);
  });

  it("should support primitive payloads", () => {
    const CountCommand = createCommand<number, number>("CountCommand");
    const cmd = new CountCommand(42);

    expect(cmd.data).toBe(42);
    expect(cmd.constructor.name).toBe("CountCommand");
  });

  it("should support default untyped commands", () => {
    const AnyCommand = createCommand("AnyCommand");
    const cmd1 = new AnyCommand();
    const cmd2 = new AnyCommand({ foo: "bar" });

    expect(cmd1.data).toBe(undefined);
    expect(cmd2.data).toEqual({ foo: "bar" });
    expect(cmd1.constructor.name).toBe("AnyCommand");
    expect(cmd2.constructor.name).toBe("AnyCommand");
  });
});

describe("createCommand - Name Validation", () => {
  it("should throw TypeError for empty or whitespace name", () => {
    expect(() => createCommand("")).toThrow(TypeError);
    expect(() => createCommand("")).toThrow("Command name must be a non-empty string");
    expect(() => createCommand("   ")).toThrow(TypeError);
    expect(() => createCommand("   ")).toThrow("Command name must be a non-empty string");
  });

  it("should throw TypeError for non-string names", () => {
    expect(() => createCommand(null as any)).toThrow(TypeError);
    expect(() => createCommand(null as any)).toThrow("Command name must be a non-empty string");
    expect(() => createCommand(undefined as any)).toThrow(TypeError);
    expect(() => createCommand(undefined as any)).toThrow(
      "Command name must be a non-empty string",
    );
    expect(() => createCommand(123 as any)).toThrow(TypeError);
    expect(() => createCommand(123 as any)).toThrow("Command name must be a non-empty string");
  });
});

describe("createCommand - Bundler Minification Resilience", () => {
  it("should preserve class name even if variable name is mangled", () => {
    // Simulating a bundler renaming variable `UserLoginCommand` to `a`
    const a = createCommand<{ user: string }, boolean>("UserLoginCommand");

    expect(a.name).toBe("UserLoginCommand");

    const instance = new a({ user: "admin" });
    expect(instance.constructor.name).toBe("UserLoginCommand");
  });
});

describe("createCommand - Sync CommandBus Integration", () => {
  const GreetCommand = createCommand<{ name: string }, string>("GreetCommand");

  it("should register and execute on CommandBus", () => {
    const bus = new CommandBus();
    bus.register(GreetCommand, (cmd) => `Hello, ${cmd.data.name}!`);

    const result = bus.execute(new GreetCommand({ name: "World" }));
    expect(result).toBe("Hello, World!");
  });

  it("should check availability using constructor and string name", () => {
    const bus = new CommandBus();
    expect(bus.isAvailable(GreetCommand)).toBe(false);
    expect(bus.isAvailable("GreetCommand")).toBe(false);

    bus.register(GreetCommand, (cmd) => cmd.data.name);

    expect(bus.isAvailable(GreetCommand)).toBe(true);
    expect(bus.isAvailable("GreetCommand")).toBe(true);
    expect(bus.getAvailableCommands().includes("GreetCommand")).toBe(true);

    bus.unregister(GreetCommand);
    expect(bus.isAvailable(GreetCommand)).toBe(false);
    expect(bus.isAvailable("GreetCommand")).toBe(false);
  });

  it("should support waitFor with createCommand class", async () => {
    const bus = new CommandBus();
    const waitPromise = bus.waitFor(GreetCommand);

    bus.register(GreetCommand, (cmd) => cmd.data.name);
    await waitPromise;
    expect(bus.isAvailable(GreetCommand)).toBe(true);
  });

  it("should support callback streaming", () => {
    const StreamCmd = createCommand<number, number>("StreamCmd");
    const bus = new CommandBus();

    bus.registerStream(StreamCmd, (cmd, _ctx, next) => {
      for (let i = 0; i < cmd.data; i++) {
        next(i, i === cmd.data - 1);
      }
      return () => {};
    });

    const received: number[] = [];
    bus.stream(new StreamCmd(3), (data) => {
      received.push(data);
    });

    expect(received).toEqual([0, 1, 2]);
  });
});

describe("createCommand - AsyncCommandBus Integration", () => {
  const AsyncAddCommand = createCommand<{ a: number; b: number }, number>("AsyncAddCommand");

  it("should register and execute async handler", async () => {
    const bus = new AsyncCommandBus();
    bus.register(AsyncAddCommand, async (cmd) => {
      await new Promise((resolve) => setTimeout(resolve, 5));
      return cmd.data.a + cmd.data.b;
    });

    const result = await bus.execute(new AsyncAddCommand({ a: 10, b: 20 }));
    expect(result).toBe(30);
  });

  it("should support async stream generators", async () => {
    const AsyncGenCommand = createCommand<number, string>("AsyncGenCommand");
    const bus = new AsyncCommandBus();

    bus.registerStreamAsync(AsyncGenCommand, async function* (cmd) {
      for (let i = 0; i < cmd.data; i++) {
        yield `step-${i}`;
      }
    });

    const results: string[] = [];
    for await (const val of bus.streamAsync(new AsyncGenCommand(3))) {
      results.push(val);
    }

    expect(results).toEqual(["step-0", "step-1", "step-2"]);
  });
});

describe("createCommand - DI Provider & Single-Point Registration", () => {
  const Cmd1 = createCommand<number, number>("ProviderCmd1");
  const Cmd2 = createCommand<string, string>("ProviderCmd2");

  it("should resolve handler via DI provider", () => {
    const bus = new CommandBus({
      provider: (cmdConstructor) => {
        if (cmdConstructor === Cmd1) {
          return {
            execute: (cmd: any) => cmd.data * 10,
          };
        }
        if (cmdConstructor === Cmd2) {
          return (cmd: any) => `Echo: ${cmd.data}`;
        }
        return undefined;
      },
    });

    // Single-point registration
    bus.register([Cmd1, Cmd2]);

    expect(bus.execute(new Cmd1(5))).toBe(50);
    expect(bus.execute(new Cmd2("hello"))).toBe("Echo: hello");
  });
});

describe("createCommand - Subclassing", () => {
  it("should allow extending the returned command class", () => {
    const Base = createCommand<{ code: number }, boolean>("BaseCommand");

    class ChildCommand extends Base {
      public extra = "extra_field";
    }

    const child = new ChildCommand({ code: 200 });
    expect(child.data).toEqual({ code: 200 });
    expect(child.extra).toBe("extra_field");
    expect(child).toBeInstanceOf(Base);
    expect(child).toBeInstanceOf(Command);
  });
});
