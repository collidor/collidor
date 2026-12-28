<script setup lang="ts">
import { ref } from "vue";
import CodeBlock from "../../components/CodeBlock.vue";
import Callout from "../../components/Callout.vue";
import { Result } from "@collidor/toolkit/result";
import { EventBus, Event, PortChannel } from "@collidor/toolkit/event";
import {
  AsyncCommandBus,
  Command,
  CommandHistoryManager,
  PortChannelPlugin,
} from "@collidor/toolkit/command";
import { ObservableEventBus } from "@collidor/toolkit/observable-event";
import { ObservableCommandBus } from "@collidor/toolkit/observable-command";
import { Injector } from "@collidor/toolkit/injector";
import { createSchemaCommand } from "@collidor/toolkit/schema-command";
import { s, toJSONSchema, generateStructDDL } from "@collidor/toolkit/struct";
import { from, of } from "rxjs";
import { concatMap, filter, map } from "rxjs/operators";
import { z } from "zod";

defineProps<{
  /** Which module walkthrough to show. */
  section: string;
  /** Rendered inside a library page instead of its own route. */
  embedded?: boolean;
}>();

const exampleOutputs = ref<Record<string, string>>({});

function setOutput(exampleId: string, output: string) {
  exampleOutputs.value = { ...exampleOutputs.value, [exampleId]: output };
}

// 1. Result Action
function runResultPipeline() {
  const res = Result.pipe(
    Result.ok(90),
    (power: number) => (power > 0 ? Result.ok(power) : Result.err("Invalid move power")),
    (power: number) => Result.ok(power * 1.5),
    (power: number) => Result.ok(Math.round(power * 0.85)),
  );
  const damage = Result.unwrap(res);
  const out = `Pipeline computed damage: ${damage} (STAB 1.5x + variance 0.85x)`;
  setOutput("result-pipeline", out);
  return out;
}

// 2. Result Match Action
function runResultMatch() {
  const outcome = Result.try(() => JSON.parse('{"status":"ok","framework":"@collidor/toolkit"}'));
  const out = outcome.success
    ? `Parsed successfully: ${JSON.stringify(outcome.value)}`
    : `Parse failure: ${outcome.error?.message}`;
  setOutput("result-match", out);
  return out;
}

// 2b. Result helpers Action
function runResultHelpers() {
  const parsed = Result.try(() => JSON.parse("{ not json"));
  const fallback = Result.getOrElse(parsed, { status: "default" });
  const doubled = Result.map(Result.ok(21), (n) => n * 2);
  const combined = Result.combine([Result.ok(1), Result.err("boom"), Result.ok(3)]);
  let thrown = "";
  try {
    Result.unwrap(Result.err("not found"));
  } catch (e) {
    thrown = (e as Error).message;
  }
  const out =
    `getOrElse=${JSON.stringify(fallback)}, map=${JSON.stringify(doubled)}, ` +
    `combine.success=${combined.success}, unwrap threw "${thrown}"`;
  setOutput("result-helpers", out);
  return out;
}

// 3. Command Action with Explicit Result Generic
type DeployPayload = { fighterName: string; level: number };
type DeployResult = Result<{ fighter: string; hp: number; status: string }, string>;

class DocDeployFighterCommand extends Command<DeployPayload, DeployResult> {
  constructor(data: DeployPayload) {
    super(data);
  }
}

async function runCommandExample() {
  const startTime = performance.now();
  const testBus = new AsyncCommandBus();

  testBus.register(DocDeployFighterCommand, async (cmd) => {
    if (cmd.data.level <= 0) {
      return Result.err("Invalid level: must be positive");
    }
    return Result.ok({
      fighter: cmd.data.fighterName,
      hp: cmd.data.level * 25,
      status: "READY_FOR_BATTLE",
    });
  });

  const cmd = new DocDeployFighterCommand({ fighterName: "Charizard", level: 50 });
  const result: DeployResult = await testBus.execute(cmd);
  const duration = (performance.now() - startTime).toFixed(2);

  const text = result.success
    ? `Success: ${result.value.fighter} ready (HP: ${result.value.hp}, Status: ${result.value.status})`
    : `Failed: ${result.error}`;

  const out = `Command<Payload, Result<...>> executed in ${duration}ms => ${text}`;
  setOutput("command-dispatch", out);
  return out;
}

// 3b. Async stream Action
class DocCountdownCommand extends Command<number, { remaining: number }> {}

async function runStreamExample() {
  const bus = new AsyncCommandBus();
  bus.registerStreamAsync(DocCountdownCommand, async function* (cmd) {
    for (let remaining = cmd.data; remaining > 0; remaining--) {
      yield { remaining };
    }
  });

  const seen: number[] = [];
  for await (const tick of bus.streamAsync(new DocCountdownCommand(3))) {
    seen.push(tick.remaining);
  }
  const out = `streamAsync yielded [${seen.join(", ")}]`;
  setOutput("command-stream", out);
  return out;
}

// 3c. Undo / redo Action (synchronous CommandBus + CommandHistoryManager)
class DocAddCommand extends Command<number, number> {}
class DocSubtractCommand extends Command<number, number> {}

function runHistoryExample() {
  let total = 0;
  const history = new CommandHistoryManager();
  history.register(DocAddCommand, (cmd) => (total += cmd.data));
  history.register(DocSubtractCommand, (cmd) => (total -= cmd.data));

  history.execute(new DocAddCommand(5), new DocSubtractCommand(5), { description: "add 5" });
  history.execute(new DocAddCommand(2), new DocSubtractCommand(2), { description: "add 2" });
  const afterExecute = total;
  history.undo();
  const afterUndo = total;
  history.redo();
  const afterRedo = total;

  const out = `executed twice => ${afterExecute}, undo => ${afterUndo}, redo => ${afterRedo} (canUndo=${history.canUndo})`;
  setOutput("command-history", out);
  return out;
}

// 3d. Remote command over a PortChannelPlugin (two plugins joined by one MessageChannel)
class DocRemoteAddCommand extends Command<{ a: number; b: number }, Result<number, string>> {}

async function runRemoteCommandExample() {
  const { port1, port2 } = new MessageChannel();
  const hostPlugin = new PortChannelPlugin({ id: "host" });
  const widgetPlugin = new PortChannelPlugin({ id: "widget" });
  hostPlugin.addPort(port1);
  widgetPlugin.addPort(port2);

  const hostBus = new AsyncCommandBus({ plugin: hostPlugin });
  const widgetBus = new AsyncCommandBus({ plugin: widgetPlugin });

  hostBus.register(DocRemoteAddCommand, (cmd) => Result.ok(cmd.data.a + cmd.data.b));

  await widgetBus.waitFor(DocRemoteAddCommand, { timeout: 2000 });
  const res = await widgetBus.execute(new DocRemoteAddCommand({ a: 20, b: 22 }));
  const out = res.success ? `widget executed on host => ${res.value}` : `failed: ${res.error}`;

  hostPlugin[Symbol.dispose]();
  widgetPlugin[Symbol.dispose]();
  port1.close();
  port2.close();

  setOutput("command-remote", out);
  return out;
}

// 4. Event Action (Unwrapped Payload Callback)
interface DocPokemonPayload {
  id: number;
  name: string;
  type: string;
}

class DocPokemonSelectedEvent extends Event<DocPokemonPayload> {
  constructor(data: DocPokemonPayload) {
    super(data);
  }
}

function runEventExample() {
  const testBus = new EventBus();
  let received: DocPokemonPayload | null = null;

  // Unwrapped callback receiving payload directly as first argument
  const unsubscribe = testBus.on(DocPokemonSelectedEvent, (data) => {
    received = data;
  });

  const payload: DocPokemonPayload = { id: 25, name: "Pikachu", type: "electric" };
  testBus.emit(new DocPokemonSelectedEvent(payload));
  unsubscribe();

  const out = `Event emitted & received directly: ${JSON.stringify(received)} (listener cleanly unsubscribed)`;
  setOutput("event-bus", out);
  return out;
}

// 4b. PortChannel Action (two EventBus instances joined by one MessageChannel)
async function runPortChannelExample() {
  const { port1, port2 } = new MessageChannel();
  const hostChannel = new PortChannel({ id: "host-shell" });
  const widgetChannel = new PortChannel({ id: "widget" });
  hostChannel.addPort(port1);
  widgetChannel.addPort(port2);

  const hostBus = new EventBus({ channel: hostChannel });
  const widgetBus = new EventBus({ channel: widgetChannel });

  const received = new Promise<DocPokemonPayload>((resolve) => {
    widgetBus.on(DocPokemonSelectedEvent, (data) => resolve(data));
  });
  hostBus.emit(new DocPokemonSelectedEvent({ id: 6, name: "Charizard", type: "fire" }));

  const timeout = new Promise<null>((resolve) => setTimeout(() => resolve(null), 1000));
  const data = await Promise.race([received, timeout]);

  hostChannel[Symbol.dispose]();
  widgetChannel[Symbol.dispose]();
  port1.close();
  port2.close();

  const out = data
    ? `widget bus received over MessageChannel: ${JSON.stringify(data)}`
    : "no event received within 1s";
  setOutput("event-port", out);
  return out;
}

// 5. Observable Command Action
function runObservableCommand() {
  const obsBus = new ObservableCommandBus();

  type PingPayload = { step: number };
  type PingResult = Result<{ step: number; status: string }, string>;

  class PingCmd extends Command<PingPayload, PingResult> {
    constructor(data: PingPayload) {
      super(data);
    }
  }

  obsBus.register(PingCmd, (cmd) => {
    return of(
      Result.ok<{ step: number; status: string }, string>({
        step: cmd.data.step,
        status: "PROCESSED",
      }),
    );
  });

  const steps: string[] = [];
  from([new PingCmd({ step: 1 }), new PingCmd({ step: 2 }), new PingCmd({ step: 3 })])
    .pipe(concatMap((cmd) => obsBus.execute(cmd)))
    .subscribe((res) => {
      if (res.success) {
        steps.push(`Step ${res.value.step}: ${res.value.status}`);
      }
    });

  const out = `RxJS Stream executed: 3 commands processed via concatMap => [${steps.join(", ")}]`;
  setOutput("obs-command", out);
  return out;
}

// 6. Observable Event Action
function runObservableEvent() {
  class StatChangeEvent extends Event<{ stat: string; delta: number; pokemon: string }> {
    constructor(data: { stat: string; delta: number; pokemon: string }) {
      super(data);
    }
  }

  const baseBus = new EventBus();
  const obsBus = new ObservableEventBus(baseBus);
  const streamLog: string[] = [];

  const sub = obsBus
    .on(StatChangeEvent)
    .pipe(
      filter((e) => e.stat === "speed"),
      map((e) => `${e.pokemon} speed ${e.delta > 0 ? "+" : ""}${e.delta}`),
    )
    .subscribe((msg) => {
      streamLog.push(msg);
    });

  obsBus.emit(new StatChangeEvent({ stat: "attack", delta: 1, pokemon: "Pikachu" })); // filtered out
  obsBus.emit(new StatChangeEvent({ stat: "speed", delta: 2, pokemon: "Pikachu" })); // matched!
  sub.unsubscribe();

  const out = `ObservableEventBus stream filtered and mapped: [${streamLog.join(", ")}]`;
  setOutput("obs-event", out);
  return out;
}

// 7. Dependency Injection Action
function runInjectorExample() {
  class PokedexService {
    getTrainer() {
      return "Ash Ketchum";
    }
  }

  class BattleService {
    getArena() {
      return "Indigo Plateau";
    }
  }

  const API_URL = Symbol("API_URL");

  const rootInjector = new Injector();
  rootInjector.register(PokedexService, new PokedexService());
  rootInjector.register(API_URL, "https://pokeapi.co/api/v2");

  const childInjector = new Injector(rootInjector);
  childInjector.register(BattleService, new BattleService());

  const pokedex = childInjector.inject(PokedexService);
  const arena = childInjector.inject(BattleService);
  const apiUrl = childInjector.inject<symbol, string>(API_URL);
  const missing = childInjector.safeInject(class UnknownService {});

  const out = `Hierarchical DI resolved: trainer="${pokedex.getTrainer()}", arena="${arena.getArena()}", apiUrl="${apiUrl}", missingSafe=${
    missing === null ? "null (safe fallback)" : "found"
  }`;
  setOutput("injector-example", out);
  return out;
}

// 8. Schema Command Action
function runSchemaCommand() {
  const MemberInput = z.object({
    id: z.number().int().positive(),
    name: z.string().min(2),
  });

  const MemberOutput = z.object({
    success: z.boolean(),
    summary: z.string(),
  });

  const AddMemberCmd = createSchemaCommand("AddMemberCommand", MemberInput, MemberOutput);
  const cmd = new AddMemberCmd({ id: 25, name: "Pikachu" });

  // The command carries its schemas; validation is an explicit call
  const validPayload = AddMemberCmd.schema.input.safeParse(cmd.data).success;
  const invalidPayload = AddMemberCmd.schema.input.safeParse({ id: -1, name: "X" }).success;

  const out = `${AddMemberCmd.name} carries input & output schemas. Valid payload accepted: ${validPayload}, invalid payload rejected: ${!invalidPayload}`;
  setOutput("schema-command", out);
  return out;
}

// 9. Struct Action
function runStructExample() {
  const UserProfile = s.struct({
    username: s.string().trim().toLowerCase().min(3),
    role: s.enum(["admin", "editor", "viewer"]).default("viewer"),
  });

  const validParsed = UserProfile.safeParse({ username: "Red", role: "admin" });
  const jsonSchema = toJSONSchema(UserProfile) as any;

  const out = `Struct compiled: safeParse=${validParsed.success}, JSON Schema type="${
    jsonSchema.type
  }" with properties [${Object.keys(jsonSchema.properties || {}).join(", ")}]`;
  setOutput("struct-example", out);
  return out;
}

// 9b. Struct DDL Action
function runStructDdlExample() {
  const Trainer = s.struct({
    name: s.string().min(2),
    badges: s.number().positive().optional(),
  });

  const ddl = generateStructDDL("trainers", Trainer, { dialect: "postgres" });
  setOutput("struct-ddl", ddl);
  return ddl;
}
</script>

<template>
  <div class="toolkit-guide" :class="{ embedded }">
    <!-- 3. RESULT MONAD -->
    <section v-if="section === 'result'" id="result" class="docs-section">
      <div class="section-badge-row">
        <span class="pkg-tag">@collidor/toolkit/result</span>
        <span class="ui-badge ui-badge--accent">Core Primitive</span>
      </div>
      <h2>Result Monad &amp; Railway Composition</h2>
      <p>
        A realm-safe Result type designed for microfrontend architectures. A result is a plain
        object (<code>{ success: true, value }</code> or <code>{ success: false, error }</code>), so
        it survives structured cloning and iframe / worker boundaries without
        <code>instanceof</code> checks. <code>Result.unwrap</code> re-throws a remote error as a
        local <code>Error</code> and appends the remote stack, and <code>pipe</code> /
        <code>pipeAsync</code> compose steps into functional pipelines.
      </p>

      <div class="example-card">
        <h3>Railway Pipelines (pipe &amp; pipeAsync)</h3>
        <p class="example-desc">
          <code>Result.pipe(initial, ...steps)</code> feeds each step the previous value and
          short-circuits on the first <code>Err</code> without try/catch boilerplate. A step may
          return a <code>Result</code> or a plain value (wrapped with <code>Result.ok</code>).
          <code>Result.pipeAsync</code> does the same for steps that return promises.
        </p>
        <CodeBlock
          language="typescript"
          title="railway-pipeline.ts"
          code='import { Result } from "@collidor/toolkit/result";

// 1. Synchronous functional pipeline
const calculateBattleDamage = (basePower: number) =>
  Result.pipe(
    Result.ok(basePower),
    (power) => power > 0 ? Result.ok(power) : Result.err("Invalid move power"),
    (power) => Result.ok(power * 1.5),            // Same-Type Attack Bonus (STAB)
    (power) => Result.ok(Math.round(power * 0.85)) // Random variance
  );

const syncResult = calculateBattleDamage(90);
console.log("Damage:", Result.unwrap(syncResult)); // 115'
        />
        <div class="action-runner">
          <button class="run-btn" @click="runResultPipeline">
            <svg width="14" height="14" viewBox="0 0 24 24" fill="currentColor">
              <polygon points="5 3 19 12 5 21 5 3" />
            </svg>
            Execute Pipeline
          </button>
          <div v-if="exampleOutputs['result-pipeline']" class="output-box">
            <span class="output-label">OUT:</span>
            <span class="output-text">{{ exampleOutputs["result-pipeline"] }}</span>
          </div>
        </div>
      </div>

      <div class="example-card">
        <h3>Narrowing on <code>success</code></h3>
        <p class="example-desc">
          <code>Result.try</code> wraps a function that may throw. Results are discriminated by
          <code>success</code>, so TypeScript narrows to <code>value</code> or <code>error</code> in
          each branch.
        </p>
        <CodeBlock
          language="typescript"
          title="pattern-match.ts"
          code='import { Result } from "@collidor/toolkit/result";

const outcome = Result.try(() => JSON.parse(\x27{"status":"ok","framework":"@collidor/toolkit"}\x27));

// Results are plain objects discriminated by `success`
const message = outcome.success
  ? `Parsed successfully: ${JSON.stringify(outcome.value)}`
  : `Parse failure: ${outcome.error?.message}`;'
        />
        <div class="action-runner">
          <button class="run-btn" @click="runResultMatch">
            <svg width="14" height="14" viewBox="0 0 24 24" fill="currentColor">
              <polygon points="5 3 19 12 5 21 5 3" />
            </svg>
            Run Pattern Match
          </button>
          <div v-if="exampleOutputs['result-match']" class="output-box">
            <span class="output-label">OUT:</span>
            <span class="output-text">{{ exampleOutputs["result-match"] }}</span>
          </div>
        </div>
      </div>

      <div class="example-card">
        <h3>Helpers: map, getOrElse, combine, unwrap</h3>
        <p class="example-desc">
          Besides <code>ok</code> / <code>err</code> / <code>try</code> / <code>pipe</code>, the
          <code>Result</code> namespace has <code>none</code>, <code>from</code>,
          <code>fromPromise</code>, <code>isResult</code>, <code>map</code>, <code>chain</code>,
          <code>getOrElse</code>, <code>combine</code> (first <code>Err</code> wins, otherwise an
          array of values) and <code>unwrap</code> (returns the value or throws).
        </p>
        <CodeBlock
          language="typescript"
          title="result-helpers.ts"
          code='import { Result } from "@collidor/toolkit/result";

const parsed = Result.try(() => JSON.parse("{ not json"));
const fallback = Result.getOrElse(parsed, { status: "default" }); // { status: "default" }

const doubled = Result.map(Result.ok(21), (n) => n * 2);           // { success: true, value: 42 }
const combined = Result.combine([Result.ok(1), Result.err("boom"), Result.ok(3)]);
console.log(combined.success);                                     // false (first Err is returned)

// Wrap a promise: rejections become Err instead of throwing
const user = await Result.fromPromise(fetch("/api/user").then((r) => r.json()));

// unwrap() returns the value, or throws the error as a real Error
try {
  Result.unwrap(Result.err("not found"));
} catch (e) {
  console.log((e as Error).message); // "not found"
}'
        />
        <div class="action-runner">
          <button class="run-btn" @click="runResultHelpers">
            <svg width="14" height="14" viewBox="0 0 24 24" fill="currentColor">
              <polygon points="5 3 19 12 5 21 5 3" />
            </svg>
            Run Helpers
          </button>
          <div v-if="exampleOutputs['result-helpers']" class="output-box">
            <span class="output-label">OUT:</span>
            <span class="output-text">{{ exampleOutputs["result-helpers"] }}</span>
          </div>
        </div>
      </div>
    </section>

    <!-- 4. COMMAND BUS -->
    <section v-if="section === 'command'" id="command" class="docs-section">
      <div class="section-badge-row">
        <span class="pkg-tag">@collidor/toolkit/command</span>
        <span class="ui-badge ui-badge--primary">CQRS Engine</span>
      </div>
      <h2>Async Command Bus &amp; CQRS</h2>
      <p>
        Command dispatching with explicit single-handler contracts, a plugin hook, and typed return
        values (including
        <code>Result</code>). <code>CommandBus</code> executes synchronously;
        <code>AsyncCommandBus</code> awaits handlers and adds async-iterable streams. Plugins
        forward commands to another context: <code>PortChannelPlugin</code> (MessagePort-like
        transports such as iframes and workers), <code>httpClientPlugin</code> /
        <code>httpServerPlugin</code> and <code>windowCustomEventPlugin</code>.
      </p>

      <div class="example-card">
        <h3>Registering &amp; Executing Commands with Result</h3>
        <p class="example-desc">
          When commands return a <code>Result</code>, include the
          <code>Result&lt;Success, Error&gt;</code> type in the
          <code>Command&lt;Payload, ReturnType&gt;</code> generic definition to ensure complete type
          safety across the bus execution boundary.
        </p>
        <CodeBlock
          language="typescript"
          title="command-bus.ts"
          code='import { AsyncCommandBus, Command, createCommand } from "@collidor/toolkit/command";
import { Result } from "@collidor/toolkit/result";

// 1. Declare payload and Result return types
export interface DeployFighterInput {
  fighterName: string;
  level: number;
}

export interface FighterDeployment {
  fighter: string;
  hp: number;
  status: "READY_FOR_BATTLE" | "FAINTED";
}

export type DeployFighterResult = Result<FighterDeployment, string>;

// Class definition with explicit Result return type in Command generic:
export class DeployFighterCommand extends Command<
  DeployFighterInput,
  DeployFighterResult
> {}

// Or createCommand factory (ensures stable constructor name when minified):
export const DeployFighterCmd = createCommand<
  DeployFighterInput,
  DeployFighterResult
>("DeployFighterCommand");

// 2. Register single handler returning typed Result
const commandBus = new AsyncCommandBus();

commandBus.register(DeployFighterCommand, async (cmd) => {
  if (cmd.data.level <= 0) {
    return Result.err("Invalid level: must be positive");
  }
  return Result.ok({
    fighter: cmd.data.fighterName,
    hp: cmd.data.level * 25,
    status: "READY_FOR_BATTLE",
  });
});

// 3. Dispatch command: execute() returns strictly typed Promise<DeployFighterResult>
const res: DeployFighterResult = await commandBus.execute(
  new DeployFighterCommand({ fighterName: "Charizard", level: 50 })
);

if (res.success) {
  console.log(`Deployed ${res.value.fighter} with ${res.value.hp} HP`);
} else {
  console.error(`Deployment failed: ${res.error}`);
}'
        />
        <div class="action-runner">
          <button class="run-btn" @click="runCommandExample">
            <svg width="14" height="14" viewBox="0 0 24 24" fill="currentColor">
              <polygon points="5 3 19 12 5 21 5 3" />
            </svg>
            Execute Command
          </button>
          <div v-if="exampleOutputs['command-dispatch']" class="output-box">
            <span class="output-label">OUT:</span>
            <span class="output-text">{{ exampleOutputs["command-dispatch"] }}</span>
          </div>
        </div>
      </div>

      <div class="example-card">
        <h3>Async Streams</h3>
        <p class="example-desc">
          A handler can produce many values over time. Register it with
          <code>registerStreamAsync</code> (an async generator) and consume it with
          <code>for await ... of bus.streamAsync(command)</code>. The callback style
          <code>registerStream</code> / <code>stream</code> is available on every bus.
        </p>
        <CodeBlock
          language="typescript"
          title="command-stream.ts"
          code='import { AsyncCommandBus, Command } from "@collidor/toolkit/command";

class CountdownCommand extends Command<number, { remaining: number }> {}

const bus = new AsyncCommandBus();

bus.registerStreamAsync(CountdownCommand, async function* (cmd) {
  for (let remaining = cmd.data; remaining > 0; remaining--) {
    yield { remaining };
  }
});

for await (const tick of bus.streamAsync(new CountdownCommand(3))) {
  console.log(tick.remaining); // 3, 2, 1
}'
        />
        <div class="action-runner">
          <button class="run-btn" @click="runStreamExample">
            <svg width="14" height="14" viewBox="0 0 24 24" fill="currentColor">
              <polygon points="5 3 19 12 5 21 5 3" />
            </svg>
            Consume Stream
          </button>
          <div v-if="exampleOutputs['command-stream']" class="output-box">
            <span class="output-label">OUT:</span>
            <span class="output-text">{{ exampleOutputs["command-stream"] }}</span>
          </div>
        </div>
      </div>

      <div class="example-card">
        <h3>Undo / Redo with CommandHistoryManager</h3>
        <p class="example-desc">
          <code>CommandHistoryManager</code> wraps a synchronous <code>CommandBus</code>. Execute a
          command together with its inverse (a command or a function of the result), then
          <code>undo()</code> / <code>redo()</code>. It also offers <code>beginBatch()</code> /
          <code>endBatch()</code> to undo several commands as one step,
          <code>maxHistory</code> (default 10), <code>subscribe()</code> and a shared
          <code>globalCommandHistory</code>.
        </p>
        <CodeBlock
          language="typescript"
          title="command-history.ts"
          code='import { Command, CommandHistoryManager } from "@collidor/toolkit/command";

class AddCommand extends Command<number, number> {}
class SubtractCommand extends Command<number, number> {}

let total = 0;
const history = new CommandHistoryManager();
history.register(AddCommand, (cmd) => (total += cmd.data));
history.register(SubtractCommand, (cmd) => (total -= cmd.data));

history.execute(new AddCommand(5), new SubtractCommand(5), { description: "add 5" });
history.execute(new AddCommand(2), new SubtractCommand(2), { description: "add 2" });
// total === 7

history.undo(); // total === 5
history.redo(); // total === 7

history.beginBatch("add twice");
history.execute(new AddCommand(1), new SubtractCommand(1));
history.execute(new AddCommand(1), new SubtractCommand(1));
history.endBatch();
history.undo(); // undoes both batched commands, total === 7'
        />
        <div class="action-runner">
          <button class="run-btn" @click="runHistoryExample">
            <svg width="14" height="14" viewBox="0 0 24 24" fill="currentColor">
              <polygon points="5 3 19 12 5 21 5 3" />
            </svg>
            Undo &amp; Redo
          </button>
          <div v-if="exampleOutputs['command-history']" class="output-box">
            <span class="output-label">OUT:</span>
            <span class="output-text">{{ exampleOutputs["command-history"] }}</span>
          </div>
        </div>
      </div>

      <div class="example-card">
        <h3>Remote Commands with PortChannelPlugin</h3>
        <p class="example-desc">
          <code>PortChannelPlugin</code> is itself a <code>PortChannel</code>: call
          <code>addPort(port)</code> with any MessagePort-like object (<code>MessagePort</code>,
          <code>BroadcastChannel</code>, a worker, a <code>WebSocketAdapter</code>) and pass it as
          the bus <code>plugin</code>. Commands registered on one side can then be executed from the
          other. Use <code>isAvailable</code>, <code>waitFor</code> and
          <code>onAvailabilityChange</code> to react to handlers appearing or disappearing.
        </p>
        <CodeBlock
          language="typescript"
          title="command-remote.ts"
          code='import { AsyncCommandBus, Command, PortChannelPlugin } from "@collidor/toolkit/command";
import { Result } from "@collidor/toolkit/result";

class RemoteAddCommand extends Command<{ a: number; b: number }, Result<number, string>> {}

// In a real app the two ports live in different contexts (iframe, worker, ...)
const { port1, port2 } = new MessageChannel();

const hostPlugin = new PortChannelPlugin({ id: "host" });
const widgetPlugin = new PortChannelPlugin({ id: "widget" });
hostPlugin.addPort(port1);
widgetPlugin.addPort(port2);

const hostBus = new AsyncCommandBus({ plugin: hostPlugin });
const widgetBus = new AsyncCommandBus({ plugin: widgetPlugin });

// The handler only exists on the host...
hostBus.register(RemoteAddCommand, (cmd) => Result.ok(cmd.data.a + cmd.data.b));

// ...wait until the widget side can see it, then execute it from there
await widgetBus.waitFor(RemoteAddCommand, { timeout: 2000 });
const res = await widgetBus.execute(new RemoteAddCommand({ a: 20, b: 22 }));
if (res.success) console.log(res.value); // 42'
        />
        <div class="action-runner">
          <button class="run-btn" @click="runRemoteCommandExample">
            <svg width="14" height="14" viewBox="0 0 24 24" fill="currentColor">
              <polygon points="5 3 19 12 5 21 5 3" />
            </svg>
            Execute Remote Command
          </button>
          <div v-if="exampleOutputs['command-remote']" class="output-box">
            <span class="output-label">OUT:</span>
            <span class="output-text">{{ exampleOutputs["command-remote"] }}</span>
          </div>
        </div>
      </div>
    </section>

    <!-- 5. EVENT BUS -->
    <section v-if="section === 'event'" id="event" class="docs-section">
      <div class="section-badge-row">
        <span class="pkg-tag">@collidor/toolkit/event</span>
        <span class="ui-badge ui-badge--accent">Pub / Sub</span>
      </div>
      <h2>Event Bus &amp; Cross-Context PortChannels</h2>
      <p>
        Decoupled broadcast event pub/sub. Multiple subscribers can listen to strongly-typed event
        classes. Subscriber callbacks receive the unwrapped payload data directly as their first
        argument. With a <code>PortChannel</code>, events are also delivered to peers across iframe
        or worker boundaries over any MessagePort-like transport (<code>MessageChannel</code>,
        <code>BroadcastChannel</code>, <code>WebSocketAdapter</code>,
        <code>WindowCustomEventPort</code>). Messages are serialized (JSON by default, configurable
        via the <code>serializer</code> option), not shared by reference.
      </p>

      <div class="example-card">
        <h3>Event Declaration, Direct Payloads &amp; Teardown</h3>
        <p class="example-desc">
          Subscribe using <code>eventBus.on(Event, (data) => ...)</code>. The listener callback
          receives the unwrapped data payload directly and returns an unsubscription teardown
          function.
        </p>
        <CodeBlock
          language="typescript"
          title="event-bus.ts"
          code='import { EventBus, Event, createEvent } from "@collidor/toolkit/event";

// 1. Declare event payload and class
export interface PokemonSelectedPayload {
  id: number;
  name: string;
  type: string;
}

export class PokemonSelectedEvent extends Event<PokemonSelectedPayload> {}

// Or createEvent factory for bundler-safe name preservation:
export const BattleWonEvent = createEvent<{ winner: string; xp: number }>("BattleWonEvent");

const eventBus = new EventBus();

// 2. Subscribe: callback receives unwrapped payload directly
const unsubscribe = eventBus.on(PokemonSelectedEvent, (data) => {
  console.log(`Selected Pokemon: ${data.name} (#${data.id}, Type: ${data.type})`);
});

// 3. Emit event instance
eventBus.emit(new PokemonSelectedEvent({ id: 25, name: "Pikachu", type: "electric" }));

// 4. Teardown listener when unmounting
unsubscribe();

// Listen to several events with one callback, and tie teardown to an AbortSignal:
const controller = new AbortController();
eventBus.on([PokemonSelectedEvent, BattleWonEvent], (data) => console.log(data), controller.signal);
controller.abort();'
        />
        <div class="action-runner">
          <button class="run-btn" @click="runEventExample">
            <svg width="14" height="14" viewBox="0 0 24 24" fill="currentColor">
              <polygon points="5 3 19 12 5 21 5 3" />
            </svg>
            Emit Event to Bus
          </button>
          <div v-if="exampleOutputs['event-bus']" class="output-box">
            <span class="output-label">OUT:</span>
            <span class="output-text">{{ exampleOutputs["event-bus"] }}</span>
          </div>
        </div>
      </div>

      <div class="example-card">
        <h3>Cross-Context PortChannel Binding</h3>
        <p class="example-desc">
          Create a <code>PortChannel</code> on each side, connect it to a MessagePort-like object
          with <code>addPort(port)</code>, and hand it to <code>new EventBus({ channel })</code>. An
          event emitted on one bus is delivered to the subscribers of the peer bus. The demo below
          joins two buses in the same page with one <code>MessageChannel</code>; in a real app each
          end lives in its own iframe or worker.
        </p>
        <CodeBlock
          language="typescript"
          title="cross-context-port.ts"
          code='import { EventBus, Event, PortChannel } from "@collidor/toolkit/event";

class PokemonSelectedEvent extends Event<{ id: number; name: string; type: string }> {}

// 1. Establish a native MessageChannel
const { port1, port2 } = new MessageChannel();

// 2. One PortChannel per context, each connected to its end of the channel
const hostChannel = new PortChannel({ id: "host-shell" });
const widgetChannel = new PortChannel({ id: "widget" });
hostChannel.addPort(port1);
widgetChannel.addPort(port2);

// 3. Attach the channels to the buses
const hostBus = new EventBus({ channel: hostChannel });
const widgetBus = new EventBus({ channel: widgetChannel });

widgetBus.on(PokemonSelectedEvent, (data) => console.log("widget received", data));
hostBus.emit(new PokemonSelectedEvent({ id: 6, name: "Charizard", type: "fire" }));

// In production, transfer port2 to an iframe or worker instead:
// iframe.contentWindow.postMessage({ type: "INIT_PORT" }, "*", [port2]);
// ...and call widgetChannel.addPort(event.ports[0]) there.
// Dispose when finished: hostChannel[Symbol.dispose]();'
        />
        <div class="action-runner">
          <button class="run-btn" @click="runPortChannelExample">
            <svg width="14" height="14" viewBox="0 0 24 24" fill="currentColor">
              <polygon points="5 3 19 12 5 21 5 3" />
            </svg>
            Emit Across MessageChannel
          </button>
          <div v-if="exampleOutputs['event-port']" class="output-box">
            <span class="output-label">OUT:</span>
            <span class="output-text">{{ exampleOutputs["event-port"] }}</span>
          </div>
        </div>
      </div>
    </section>

    <!-- 6. OBSERVABLE COMMANDS -->
    <section v-if="section === 'observable-command'" id="observable-command" class="docs-section">
      <div class="section-badge-row">
        <span class="pkg-tag">@collidor/toolkit/observable-command</span>
        <span class="ui-badge ui-badge--primary">Reactive RxJS</span>
      </div>
      <h2>Observable Command Streams</h2>
      <p>
        An RxJS-based command bus: <code>execute()</code> always returns an
        <code>Observable</code> of the handler result, so commands compose with standard operators
        (<code>concatMap</code>, <code>retry</code>, <code>debounceTime</code>, ...).
        <code>observe()</code> turns a callback-style stream handler (<code>registerStream</code>)
        into an Observable. <code>rxjs</code> ^7 is a peer dependency.
      </p>

      <div class="example-card">
        <h3>Reactive Command Execution with RxJS</h3>
        <CodeBlock
          language="typescript"
          title="observable-commands.ts"
          code='import { ObservableCommandBus } from "@collidor/toolkit/observable-command";
import { Command } from "@collidor/toolkit/command";
import { Result } from "@collidor/toolkit/result";
import { from, of } from "rxjs";
import { concatMap, catchError } from "rxjs/operators";

type FetchInput = { pokemonId: number };
type FetchResult = Result<{ name: string; hp: number }, string>;

class FetchPokemonCmd extends Command<FetchInput, FetchResult> {}

const obsBus = new ObservableCommandBus();

// Handlers can return Observable, Promise, or plain value
obsBus.register(FetchPokemonCmd, (cmd) => {
  return of(Result.ok<{ name: string; hp: number }, string>({
    name: `Pokemon #${cmd.data.pokemonId}`,
    hp: 100,
  }));
});

// Run the commands one after another with concatMap
from([1, 2, 3]).pipe(
  concatMap(id => obsBus.execute(new FetchPokemonCmd({ pokemonId: id }))),
  catchError(err => of(Result.err(err.message)))
).subscribe(result => {
  if (result.success) console.log("Stream fetched:", result.value.name);
  else console.error("Stream failed:", result.error);
});'
        />
        <div class="action-runner">
          <button class="run-btn" @click="runObservableCommand">
            <svg width="14" height="14" viewBox="0 0 24 24" fill="currentColor">
              <polygon points="5 3 19 12 5 21 5 3" />
            </svg>
            Run RxJS Stream
          </button>
          <div v-if="exampleOutputs['obs-command']" class="output-box">
            <span class="output-label">OUT:</span>
            <span class="output-text">{{ exampleOutputs["obs-command"] }}</span>
          </div>
        </div>
      </div>
    </section>

    <!-- 7. OBSERVABLE EVENTS -->
    <section v-if="section === 'observable-event'" id="observable-event" class="docs-section">
      <div class="section-badge-row">
        <span class="pkg-tag">@collidor/toolkit/observable-event</span>
        <span class="ui-badge ui-badge--accent">Reactive Streams</span>
      </div>
      <h2>Observable Event Streams</h2>
      <p>
        Bridges the pub/sub Event Bus with RxJS Observables. <code>on(EventType)</code> (or
        <code>on([A, B])</code>) returns an Observable of event payloads that can be filtered,
        mapped, debounced, throttled, or combined with other reactive state; unsubscribing removes
        the underlying listener. Wrap an existing <code>EventBus</code>, or pass
        <code>{ context, channel }</code> to create one (so a <code>PortChannel</code> works here
        too). <code>rxjs</code> ^7 is a peer dependency.
      </p>

      <div class="example-card">
        <h3>Stream Operations with ObservableEventBus</h3>
        <p class="example-desc">
          Subscribe to typed events using <code>obsBus.on(EventType)</code> and leverage standard
          RxJS operators like <code>filter</code> and <code>map</code> (or
          <code>debounceTime</code>, <code>throttleTime</code>, ...).
        </p>
        <CodeBlock
          language="typescript"
          title="observable-event.ts"
          code='import { EventBus, Event } from "@collidor/toolkit/event";
import { ObservableEventBus } from "@collidor/toolkit/observable-event";
import { filter, map } from "rxjs/operators";

export class StatChangeEvent extends Event<{ stat: string; delta: number; pokemon: string }> {}

const eventBus = new EventBus();
const obsEventBus = new ObservableEventBus(eventBus);

// Stream events through RxJS operators:
const subscription = obsEventBus.on(StatChangeEvent).pipe(
  filter((event) => event.stat === "speed"),
  map((event) => `${event.pokemon}\x27s speed changed by ${event.delta > 0 ? "+" : ""}${event.delta}`)
).subscribe((message) => {
  console.log("Reactive Event Stream:", message);
});

// Emit event
obsEventBus.emit(new StatChangeEvent({ stat: "speed", delta: 2, pokemon: "Pikachu" }));

// Clean teardown
subscription.unsubscribe();'
        />
        <div class="action-runner">
          <button class="run-btn" @click="runObservableEvent">
            <svg width="14" height="14" viewBox="0 0 24 24" fill="currentColor">
              <polygon points="5 3 19 12 5 21 5 3" />
            </svg>
            Run Event Stream
          </button>
          <div v-if="exampleOutputs['obs-event']" class="output-box">
            <span class="output-label">OUT:</span>
            <span class="output-text">{{ exampleOutputs["obs-event"] }}</span>
          </div>
        </div>
      </div>
    </section>

    <!-- 8. DEPENDENCY INJECTION -->
    <section v-if="section === 'injector'" id="injector" class="docs-section">
      <div class="section-badge-row">
        <span class="pkg-tag">@collidor/toolkit/injector</span>
        <span class="ui-badge ui-badge--accent">IoC Container</span>
      </div>
      <h2>Hierarchical Dependency Injector</h2>
      <p>
        Lightweight, decorator-free dependency injection container. It stores the instances you
        register, keyed by a class, function, symbol or any other value (types are inferred for
        classes and functions). It supports type-safe resolution, safe fallback queries,
        <code>unregister</code> and parent-child scoping. There are no factories or lifetimes: you
        create the instance and register it.
      </p>

      <div class="example-card">
        <h3>Class Registrations &amp; Child Scopes</h3>
        <p class="example-desc">
          Register instances via <code>register(key, instance)</code>, inject them type-safely via
          <code>inject(key)</code> (throws if missing), or query safely with
          <code>safeInject(key)</code> (returns <code>null</code>). <code>get</code> /
          <code>safeGet</code> are aliases. A child injector falls back to its parent when a key is
          not registered locally.
        </p>
        <CodeBlock
          language="typescript"
          title="injector.ts"
          code='import { Injector } from "@collidor/toolkit/injector";
import { EventBus } from "@collidor/toolkit/event";

class PokedexService {
  getTrainer() { return "Ash Ketchum"; }
}

class BattleService {
  getArena() { return "Indigo Plateau"; }
}

// 1. Root Injector
const rootInjector = new Injector();
rootInjector.register(PokedexService, new PokedexService());
rootInjector.register(EventBus, new EventBus());

// 2. Type-safe injection
const pokedex = rootInjector.inject(PokedexService); // typed as PokedexService
const safeBus = rootInjector.safeInject(EventBus);     // typed as EventBus | null

// Any value can be a key; non-class keys are typed `any`, so pass the type explicitly:
const API_URL = Symbol("API_URL");
rootInjector.register(API_URL, "https://pokeapi.co/api/v2");
const apiUrl = rootInjector.inject<symbol, string>(API_URL);

// 3. Hierarchical Child Injector
const childInjector = new Injector(rootInjector);
childInjector.register(BattleService, new BattleService());

// Resolves local registrations and delegates up to parent:
const trainer = childInjector.inject(PokedexService).getTrainer();
const arena = childInjector.inject(BattleService).getArena();

// 4. Remove a registration
childInjector.unregister(BattleService);'
        />
        <div class="action-runner">
          <button class="run-btn" @click="runInjectorExample">
            <svg width="14" height="14" viewBox="0 0 24 24" fill="currentColor">
              <polygon points="5 3 19 12 5 21 5 3" />
            </svg>
            Test Injector Resolution
          </button>
          <div v-if="exampleOutputs['injector-example']" class="output-box">
            <span class="output-label">OUT:</span>
            <span class="output-text">{{ exampleOutputs["injector-example"] }}</span>
          </div>
        </div>
      </div>
    </section>

    <!-- 9. SCHEMA COMMANDS -->
    <section v-if="section === 'schema-command'" id="schema-command" class="docs-section">
      <div class="section-badge-row">
        <span class="pkg-tag">@collidor/toolkit/schema-command</span>
        <span class="ui-badge ui-badge--primary">Zod 4</span>
      </div>
      <h2>Schema Commands &amp; Contract Types</h2>
      <p>
        Commands that carry their Zod schemas. The input schema types <code>cmd.data</code>, the
        output schema types the handler return value, and both are exposed at runtime as
        <code>Command.schema.input</code> / <code>.output</code> so you can validate wherever you
        need to. Requires <code>zod</code> ^4 as a peer dependency.
      </p>
      <Callout type="warning" title="Validation is explicit">
        Neither the command nor the bus parses payloads or results for you. When you construct a
        command without a payload,
        <code>schema.input.parse({})</code> is used (so defaults apply, and required fields throw).
        Otherwise call <code>schema.input.parse()</code> / <code>safeParse()</code> yourself, for
        example in the handler or at the boundary that receives untrusted data.
      </Callout>

      <div class="example-card">
        <h3>Typed Schema Command Definition (Input &amp; Output Schemas)</h3>
        <p class="example-desc">
          <code>createSchemaCommand(name, inputSchema, outputSchema)</code> (or
          <code>createSchemaCommand(name, { input, output })</code>) returns a named command class.
          For class inheritance use <code>schemaCommand(input, output)</code> and extend the result.
        </p>
        <CodeBlock
          language="typescript"
          title="schema-command.ts"
          code='import { AsyncCommandBus } from "@collidor/toolkit/command";
import { createSchemaCommand } from "@collidor/toolkit/schema-command";
import { z } from "zod";

// 1. Define input & output contracts
const AddMemberInput = z.object({
  id: z.number().int().positive(),
  name: z.string().min(2),
  role: z.enum(["starter", "substitute"]),
});

const AddMemberOutput = z.object({
  success: z.boolean(),
  instanceId: z.string(),
  summary: z.string(),
});

// 2. Create a bundler-safe schema command with input AND output schemas
export const AddTeamMemberCommand = createSchemaCommand(
  "AddTeamMemberCommand",
  AddMemberInput,
  AddMemberOutput
);

// 3. Register on the bus
const commandBus = new AsyncCommandBus();

commandBus.register(AddTeamMemberCommand, async (cmd) => {
  // cmd.data is typed from AddMemberInput. Validate explicitly:
  const input = AddTeamMemberCommand.schema.input.parse(cmd.data);

  // The return value is typed from AddMemberOutput
  return {
    success: true,
    instanceId: `member-${input.id}-${Date.now()}`,
    summary: `Added ${input.name} as ${input.role}`,
  };
});

// 4. Dispatch
const result = await commandBus.execute(
  new AddTeamMemberCommand({ id: 25, name: "Pikachu", role: "starter" })
);
console.log(result.summary);

// The schemas travel with the command, so you can validate anywhere:
AddTeamMemberCommand.schema.input.safeParse({ id: -1, name: "X", role: "starter" }).success; // false'
        />
        <div class="action-runner">
          <button class="run-btn" @click="runSchemaCommand">
            <svg width="14" height="14" viewBox="0 0 24 24" fill="currentColor">
              <polygon points="5 3 19 12 5 21 5 3" />
            </svg>
            Check Command Schemas
          </button>
          <div v-if="exampleOutputs['schema-command']" class="output-box">
            <span class="output-label">OUT:</span>
            <span class="output-text">{{ exampleOutputs["schema-command"] }}</span>
          </div>
        </div>
      </div>
    </section>

    <!-- 10. STRUCT & BRIDGES -->
    <section v-if="section === 'struct'" id="struct" class="docs-section">
      <div class="section-badge-row">
        <span class="pkg-tag">@collidor/toolkit/struct</span>
        <span class="ui-badge ui-badge--accent">Schema Engine</span>
      </div>
      <h2>Struct Engine &amp; Lossless Bridges</h2>
      <p>
        Schema builder (<code>s.struct</code>, <code>s.string()</code>, <code>s.enum()</code>, ...)
        with parsing, type inference and Standard Schema V1 support (<code>"~standard"</code>).
        Bridges convert to and from Zod 4 (<code>toZod</code> / <code>fromZod</code>) and JSON
        Schema (<code>toJSONSchema</code> / <code>fromJSONSchema</code>), and
        <code>generateStructDDL</code> emits SQL tables. Also exported:
        <code>toVeeValidateSchema</code>, <code>toAxonPort</code>, <code>StructBuilder</code> /
        <code>inferWidget</code> (dynamic forms) and the SQLite storage adapter. The unified form
        builder at <code>@collidor/struct/form</code> is not re-exported by the umbrella package.
      </p>

      <div class="example-card">
        <h3>Defining Structures with s.struct() &amp; Schema Bridges</h3>
        <CodeBlock
          language="typescript"
          title="struct-demo.ts"
          code='import { s, toZod, toJSONSchema, type Infer } from "@collidor/toolkit/struct";

// 1. Universal schema definition
const UserProfile = s.struct({
  id: s.string().uuid(),
  username: s.string().trim().toLowerCase().min(3),
  email: s.string().email(),
  role: s.enum(["admin", "editor", "viewer"]).default("viewer"),
  verified: s.boolean().default(false),
});

// 2. Infer TypeScript type
export type User = Infer<typeof UserProfile>;

// 3. Parse: transforms (trim, lowercase) and defaults are applied
const validation = UserProfile.safeParse({
  id: "123e4567-e89b-12d3-a456-426614174000",
  username: "Red",
  email: "red@kanto.org",
});

// 4. Bidirectional Interoperability Bridges
const zodEquivalent = toZod(UserProfile);
const jsonSchemaSpec = toJSONSchema(UserProfile);
// fromZod(zodSchema) and fromJSONSchema(jsonSchema) go the other way.'
        />
        <div class="action-runner">
          <button class="run-btn" @click="runStructExample">
            <svg width="14" height="14" viewBox="0 0 24 24" fill="currentColor">
              <polygon points="5 3 19 12 5 21 5 3" />
            </svg>
            Compile Struct Schema
          </button>
          <div v-if="exampleOutputs['struct-example']" class="output-box">
            <span class="output-label">OUT:</span>
            <span class="output-text">{{ exampleOutputs["struct-example"] }}</span>
          </div>
        </div>
      </div>

      <div class="example-card">
        <h3>SQL DDL Generation</h3>
        <p class="example-desc">
          <code>generateStructDDL(tableName, struct, { dialect })</code> returns
          <code>CREATE TABLE</code> statements for the <code>"sqlite"</code> (default) or
          <code>"postgres"</code> dialect. The table is created with its own primary
          <code>id</code> column, so avoid a field named <code>id</code>.
        </p>
        <CodeBlock
          language="typescript"
          title="struct-ddl.ts"
          code='import { s, generateStructDDL } from "@collidor/toolkit/struct";

const Trainer = s.struct({
  name: s.string().min(2),
  badges: s.number().positive().optional(),
});

console.log(generateStructDDL("trainers", Trainer, { dialect: "postgres" }));
// CREATE TABLE IF NOT EXISTS struct_trainers (
//     id TEXT PRIMARY KEY,
//     name TEXT NOT NULL,
//     badges DOUBLE PRECISION
// );'
        />
        <div class="action-runner">
          <button class="run-btn" @click="runStructDdlExample">
            <svg width="14" height="14" viewBox="0 0 24 24" fill="currentColor">
              <polygon points="5 3 19 12 5 21 5 3" />
            </svg>
            Generate DDL
          </button>
          <div v-if="exampleOutputs['struct-ddl']" class="output-box">
            <span class="output-label">OUT:</span>
            <span class="output-text output-text--pre">{{ exampleOutputs["struct-ddl"] }}</span>
          </div>
        </div>
      </div>
    </section>
  </div>
</template>

<style scoped>
.docs-section {
  margin-bottom: 3.618em;
}

.section-badge-row {
  display: flex;
  align-items: center;
  gap: 0.8em;
  margin-bottom: 0.6em;
}

.pkg-tag {
  font-family: var(--ui-font-mono, monospace);
  font-size: 0.825rem;
  color: var(--ui-color-accent, oklch(0.78 0.18 160));
  background: var(--ui-color-surface-elevated, oklch(0.18 0.02 260));
  padding: 2px 8px;
  border-radius: var(--ui-radius-sm, 4px);
  border: 1px solid var(--ui-color-border-subtle, oklch(0.25 0.02 260));
}

.lead {
  font-size: 1.1rem;
  line-height: 1.65;
  color: var(--ui-color-text-muted, oklch(0.85 0.02 260));
  margin-bottom: 2em;
}

.feature-grid {
  display: grid;
  grid-template-columns: repeat(auto-fit, minmax(220px, 1fr));
  gap: 1.2em;
  margin: 1.8em 0;
}

.feature-card {
  background: var(--ui-card-bg, oklch(0.16 0.02 260));
  border: 1px solid var(--ui-color-border, oklch(0.25 0.02 260));
  border-radius: var(--ui-radius-md, 8px);
  padding: 1.2em;
}

.feature-card h4 {
  margin-top: 0;
  margin-bottom: 0.5em;
  font-size: 1rem;
  color: var(--ui-color-text, #ffffff);
}

.feature-card p {
  margin: 0;
  font-size: 0.875rem;
  line-height: 1.5;
  color: var(--ui-color-text-muted, oklch(0.75 0.02 260));
}

.example-card {
  background: var(--ui-card-bg, oklch(0.16 0.02 260));
  border: 1px solid var(--ui-color-border, oklch(0.25 0.02 260));
  border-radius: var(--ui-radius-lg, 12px);
  padding: 1.618em;
  margin-bottom: 2em;
  box-shadow: var(--ui-shadow-sm, 0 4px 12px rgba(0, 0, 0, 0.08));
}

.example-card h3 {
  margin-top: 0;
  margin-bottom: 0.382em;
  font-size: 1.15rem;
}

.example-desc {
  font-size: 0.9rem;
  color: var(--ui-color-text-muted, oklch(0.8 0.02 260));
  margin-bottom: 1em;
}

.action-runner {
  display: flex;
  flex-direction: column;
  gap: 0.8em;
  margin-top: 1em;
}

.run-btn {
  background: var(--ui-color-primary, oklch(0.62 0.2 260));
  color: #ffffff;
  border: none;
  border-radius: var(--ui-radius-sm, 6px);
  padding: 0.5em 1em;
  font-size: 0.85rem;
  font-weight: 700;
  cursor: pointer;
  display: inline-flex;
  align-items: center;
  gap: 0.5em;
  align-self: flex-start;
  transition:
    opacity 0.146s ease,
    transform 0.146s ease;
}
.run-btn:hover {
  opacity: 0.92;
  transform: translateY(-1px);
}

.output-box {
  background: var(--ui-color-surface-elevated, oklch(0.11 0.015 260));
  border: 1px solid var(--ui-color-border, oklch(0.25 0.02 260));
  border-radius: var(--ui-radius-sm, 6px);
  padding: 0.6em 0.9em;
  font-family: var(--ui-font-mono, monospace);
  font-size: 0.825rem;
  display: flex;
  align-items: center;
  gap: 0.6em;
}
.output-label {
  color: var(--ui-color-accent, oklch(0.78 0.18 160));
  font-weight: 700;
}
.output-text {
  color: var(--ui-color-text, #ffffff);
}

.output-text--pre {
  display: block;
  white-space: pre-wrap;
  font-family: var(--ui-font-mono, monospace);
}

.install-tabs {
  display: flex;
  flex-direction: column;
  gap: 0.5em;
}
</style>
