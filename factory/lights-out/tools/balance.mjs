// The operator's balance bot for the game. It is not part of the product and no worker sees it.
// It plays many seeds of the built engine with a few fixed styles of play and prints what happened, so that
// the numbers in the spec are tuned from measurement and not from a guess.
// Usage: node balance.mjs <the built engine's lib folder> [seeds, default 200] [days, default 30]
// Run it only inside a container with no network: it loads code a worker wrote.
import { pathToFileURL } from "node:url";
import { resolve } from "node:path";

const [lib, seedsArg, daysArg] = process.argv.slice(2);
if (!lib) {
  process.stderr.write("usage: node balance.mjs <lib folder> [seeds] [days]\n");
  process.exit(2);
}
const SEEDS = Number(seedsArg ?? 200);
const DAYS = Number(daysArg ?? 30);
const HOURS = DAYS * 8;
const HIRE_FEE = 1200;
const BONUS = 200;
const STAFF_LIMIT = 8;
const AGENT_LIMIT = 8;
const people = (game) => game.staff.filter((s) => s.kind !== "agent").length;
const agentsOn = (game) => game.staff.filter((s) => s.kind === "agent").length;
const AGENT_FEE = 100;
const TRAIN_COST = 150;
const { newGame, playHour } = await import(pathToFileURL(resolve(lib, "engine.js")).href);

// A style of play: what to answer to each card. null leaves the card to run out.
// `focus` is a name, or "dark-when-ready": lights out once the reading bot is built and an agent is on the
// staff, and care until then. `agents` is true to add every agent offered; left out, the card runs out.
// `tidy` is true to take every tidy-up offered; left out, the card runs out.
// `train` is the cash kept in hand before a train card is taken (draft 16); left out, 1500; false never trains.
const TEST_PIECES = ["test_selection", "build_cache", "quarantine"];

function style({ hire, build, ship, focus, bonus, rent, agents, tidy, train = 1500, skipPieces = null }) {
  return (game, card, spent) => {
    if (card.kind === "applicant") {
      const room = people(game) + spent.hired < STAFF_LIMIT && game.cash - spent.cash >= HIRE_FEE;
      if (hire === "leave") return null;
      const queue = game.jobs.filter((j) => j.stage === "queue").length;
      const want =
        hire === "all" ||
        (hire === "when-busy" && queue >= 4) ||
        (hire === "one-each" && !game.staff.some((s) => s.kind === card.staff_kind) && !spent.kinds.has(card.staff_kind)) ||
        (hire === "seniors" && card.staff_kind === "senior") ||
        (hire === "juniors" && card.staff_kind === "junior" && game.staff.filter((s) => s.kind === "junior").length + spent.hired < 3) ||
        (hire === "one-senior" && card.staff_kind === "senior" && !game.staff.some((s) => s.kind === "senior") && !spent.kinds.has("senior"));
      if (want && room) {
        spent.hired += 1;
        spent.cash += HIRE_FEE;
        spent.kinds.add(card.staff_kind);
        return "hire";
      }
      return "pass";
    }
    if (card.kind === "review") return ship === "leave" ? null : ship;
    if (card.kind === "week") {
      if (focus === "leave") return null;
      if (focus !== "dark-when-ready") return focus;
      const ready = game.factory.includes("reading_bot") && game.staff.some((s) => s.kind === "agent");
      return ready ? "lights_out" : "care";
    }
    if (card.kind === "tidy") return tidy ? "tidy" : null;
    if (card.kind === "train") {
      if (train === false || game.cash - spent.cash < Math.max(train, TRAIN_COST)) return "skip";
      spent.cash += TRAIN_COST;
      return "train";
    }
    if (card.kind === "agent") {
      if (!agents) return null;
      const room = agentsOn(game) + spent.added < AGENT_LIMIT && game.cash - spent.cash >= AGENT_FEE;
      if (!room) return "skip";
      spent.added += 1;
      spent.cash += AGENT_FEE;
      return "add";
    }
    if (card.kind === "bonus") {
      if (bonus && game.cash - spent.cash >= BONUS) {
        spent.cash += BONUS;
        return "bonus";
      }
      return "ignore";
    }
    if (card.kind === "factory") {
      if (build === "leave") return null;
      if (skipPieces && skipPieces.includes(card.piece)) return "skip";
      return build ? "build" : "skip";
    }
    if (card.kind === "server") return rent === "leave" ? null : rent ? "rent" : "skip";
    return null;
  };
}

const STYLES = {
  "hands off (no move ever)": style({ hire: "leave", build: "leave", ship: "leave", focus: "leave", bonus: false, rent: "leave" }),
  "alone, careful": style({ hire: "none", build: true, ship: "wait", focus: "care", bonus: false, rent: true, tidy: true }),
  "junior + senior, careful": style({ hire: "one-each", build: true, ship: "wait", focus: "care", bonus: true, rent: true, tidy: true }),
  "junior + senior, speed": style({ hire: "one-each", build: true, ship: "wait", focus: "speed", bonus: true, rent: true, tidy: true }),
  "junior + senior, ship unread": style({ hire: "one-each", build: true, ship: "ship", focus: "speed", bonus: true, rent: true, tidy: true }),
  "junior + senior, no factory": style({ hire: "one-each", build: false, ship: "wait", focus: "care", bonus: true, rent: true, tidy: true }),
  "junior + senior, never rent": style({ hire: "one-each", build: true, ship: "wait", focus: "care", bonus: true, rent: false, tidy: true }),
  "junior + senior, no bonus": style({ hire: "one-each", build: true, ship: "wait", focus: "care", bonus: false, rent: true, tidy: true }),
  "hire when the queue holds four": style({ hire: "when-busy", build: true, ship: "wait", focus: "care", bonus: true, rent: true, tidy: true }),
  "hire when the queue holds four, ship unread": style({ hire: "when-busy", build: true, ship: "ship", focus: "speed", bonus: true, rent: true, tidy: true }),
  "seniors only": style({ hire: "seniors", build: true, ship: "wait", focus: "care", bonus: true, rent: true, tidy: true }),
  "hire everyone": style({ hire: "all", build: true, ship: "wait", focus: "care", bonus: true, rent: true, tidy: true }),
  "junior + senior + agents, people still read": style({ hire: "one-each", build: true, ship: "wait", focus: "care", bonus: true, rent: true, agents: true, tidy: true }),
  "junior + senior + agents, lights out when ready": style({ hire: "one-each", build: true, ship: "wait", focus: "dark-when-ready", bonus: true, rent: true, agents: true, tidy: true }),
  "one senior + agents, lights out when ready": style({ hire: "one-senior", build: true, ship: "wait", focus: "dark-when-ready", bonus: true, rent: true, agents: true, tidy: true }),
  "juniors only, careful": style({ hire: "juniors", build: true, ship: "wait", focus: "care", bonus: true, rent: true, tidy: true }),
  "juniors only + agents, lights out when ready": style({ hire: "juniors", build: true, ship: "wait", focus: "dark-when-ready", bonus: true, rent: true, agents: true, tidy: true }),
  "founder alone + agents, lights out when ready": style({ hire: "none", build: true, ship: "wait", focus: "dark-when-ready", bonus: false, rent: true, agents: true, tidy: true }),
  "hire when the queue holds four + agents, people still read": style({ hire: "when-busy", build: true, ship: "wait", focus: "care", bonus: true, rent: true, agents: true, tidy: true }),
  "junior + senior, careful, never tidy": style({ hire: "one-each", build: true, ship: "wait", focus: "care", bonus: true, rent: true }),
  "junior + senior + agents, lights out when ready, never tidy": style({ hire: "one-each", build: true, ship: "wait", focus: "dark-when-ready", bonus: true, rent: true, agents: true }),
  "junior + senior, careful, never train": style({ hire: "one-each", build: true, ship: "wait", focus: "care", bonus: true, rent: true, tidy: true, train: false }),
  "junior + senior + agents, lights out when ready, never train": style({ hire: "one-each", build: true, ship: "wait", focus: "dark-when-ready", bonus: true, rent: true, agents: true, tidy: true, train: false }),
  "one senior + agents, lights out when ready, train early": style({ hire: "one-senior", build: true, ship: "wait", focus: "dark-when-ready", bonus: true, rent: true, agents: true, tidy: true, train: 300 }),
  "junior + senior, careful, never the test pieces": style({ hire: "one-each", build: true, ship: "wait", focus: "care", bonus: true, rent: true, tidy: true, skipPieces: TEST_PIECES }),
  "junior + senior + agents, people still read, never the test pieces": style({ hire: "one-each", build: true, ship: "wait", focus: "care", bonus: true, rent: true, agents: true, tidy: true, skipPieces: TEST_PIECES }),
  "junior + senior + agents, lights out when ready, never the test pieces": style({ hire: "one-each", build: true, ship: "wait", focus: "dark-when-ready", bonus: true, rent: true, agents: true, tidy: true, skipPieces: TEST_PIECES }),
  "lights out from the first week, no agents": style({ hire: "one-each", build: true, ship: "wait", focus: "lights_out", bonus: true, rent: true, tidy: true }),
};

function playOne(seed, answer) {
  const game = newGame(seed);
  const m = {
    hours: 0, over: 0, cash: 0, lowest: game.cash, shipped: 0, income: 0, arrived: 0, turned: 0, outages: 0,
    opened: 0, complaints: 0, incidentHours: 0, mended: 0, queueSum: 0, queueMax: 0, reviewSum: 0, idle: 0,
    staffHours: 0, left: 0, dark: 0, lit: 0, bestDark: 0, staff: 0, pieces: 0, servers: 0, lowMorale: 0,
    wages: 0, upkeep: 0, serverBill: 0, faultsFound: 0, moves: 0, repSum: 0, repEnd: 0, agents: 0, people: 0, driftSum: 0, driftEnd: 0, tidied: 0, chores: 0, cleared: 0, usersEnd: 0, usersMax: 0, subs: 0,
    touched: 0, agentsDay: 0, botDay: 0, darkFocusHours: 0, levelEnd: 0, leadDay: 0, trained: 0, ciCost: 0, flaky: 0, woken: 0,
  };
  while (game.status === "playing" && m.hours < HOURS) {
    const spent = { hired: 0, added: 0, cash: 0, kinds: new Set() };
    const moves = [];
    for (const card of game.cards) {
      const option = answer(game, card, spent);
      if (option === null || moves.length === 20) continue;
      moves.push({ do: "answer", card: card.id, option });
      // A job shipped by a move is not news, so its pay is counted here.
      if (option === "train") m.trained += 1;
      if (option === "ship") m.income += game.jobs.find((j) => j.id === card.job)?.pay ?? 0;
    }
    const played = playHour(game, moves);
    if ("refusal" in played) {
      throw new Error(`seed ${seed} hour ${game.hour}: ${JSON.stringify(played.refusal)} ${JSON.stringify(moves)}`);
    }
    m.hours += 1;
    m.moves += moves.length;
    for (const n of played.news) {
      if (n.what === "shipped") m.income += n.pay;
      else if (n.what === "arrived") m.arrived += 1;
      else if (n.what === "turned_away") m.turned += 1;
      else if (n.what === "outage") m.outages += 1;
      else if (n.what === "opened") m.opened += 1;
      else if (n.what === "complaint") m.complaints += 1;
      else if (n.what === "mended") m.mended += 1;
      else if (n.what === "left") m.left += 1;
      else if (n.what === "dark_day") m.dark += 1;
      else if (n.what === "tidied") m.tidied += 1;
      else if (n.what === "chore") m.chores += 1;
      else if (n.what === "subs") m.subs += n.cash;
      else if (n.what === "cleared") m.cleared += 1;
      else if (n.what === "ran") m.ciCost += n.cost;
      else if (n.what === "woken") m.woken += 1;
      else if (n.what === "flaky") {
        m.ciCost += n.cost;
        m.flaky += 1;
      }
      else if (n.what === "lit_day") m.lit += 1;
      else if (n.what === "read" || n.what === "bot_read") m.faultsFound += n.found;
      else if (n.what === "paid") {
        m.wages += n.wages;
        m.upkeep += n.upkeep;
        m.serverBill += n.servers;
      }
    }
    const queue = game.jobs.filter((j) => j.stage === "queue").length;
    m.queueSum += queue;
    m.queueMax = Math.max(m.queueMax, queue);
    m.reviewSum += game.jobs.filter((j) => j.stage === "review").length;
    m.incidentHours += game.incidents.length;
    m.staffHours += game.staff.length;
    m.idle += game.staff.filter((s) => s.job === null && s.incident === null).length;
    m.lowMorale += game.staff.filter((s) => s.kind !== "founder" && s.kind !== "agent" && s.morale < 30).length;
    if (game.focus === "lights_out") m.darkFocusHours += 1;
    if (!m.agentsDay && game.staff.some((s) => s.kind === "agent")) m.agentsDay = Math.ceil(m.hours / 8);
    if (!m.botDay && game.factory.includes("reading_bot")) m.botDay = Math.ceil(m.hours / 8);
    if (!m.leadDay && game.staff.some((s) => (s.kind === "senior" || s.kind === "founder") && s.level === 3)) m.leadDay = Math.ceil(m.hours / 8);
    m.lowest = Math.min(m.lowest, game.cash);
    m.repSum += game.reputation ?? 0;
    m.driftSum += game.drift ?? 0;
    m.usersMax = Math.max(m.usersMax, game.users ?? 0);
  }
  m.over = game.status === "playing" ? 0 : 1;
  m.cash = game.cash;
  m.shipped = game.shipped;
  m.bestDark = game.best_dark_run;
  m.staff = game.staff.length;
  m.agents = game.staff.filter((s) => s.kind === "agent").length;
  m.people = m.staff - m.agents;
  m.pieces = game.factory.length;
  m.servers = game.servers;
  m.repEnd = game.reputation ?? 0;
  m.driftEnd = game.drift ?? 0;
  m.usersEnd = game.users ?? 0;
  const ppl = game.staff.filter((s) => s.kind !== "agent");
  m.levelEnd = ppl.length ? ppl.reduce((a, s) => a + (s.level ?? 0), 0) / ppl.length : 0;
  return m;
}

const mean = (xs) => xs.reduce((a, b) => a + b, 0) / xs.length;
const sorted = (xs) => [...xs].sort((a, b) => a - b);
const at = (xs, q) => sorted(xs)[Math.min(xs.length - 1, Math.floor(q * xs.length))];
const r = (x) => Math.round(x * 10) / 10;

const report = {};
for (const [name, answer] of Object.entries(STYLES)) {
  const games = [];
  for (let seed = 1; seed <= SEEDS; seed += 1) games.push(playOne(seed, answer));
  const col = (k) => games.map((g) => g[k]);
  report[name] = {
    "games over before the end, of 100": r(mean(col("over")) * 100),
    "days lasted, mean": r(mean(col("hours")) / 8),
    "cash at the end: tenth, middle, ninetieth": [at(col("cash"), 0.1), at(col("cash"), 0.5), at(col("cash"), 0.9)],
    "lowest cash in the game, middle": at(col("lowest"), 0.5),
    "jobs shipped: tenth, middle, ninetieth": [at(col("shipped"), 0.1), at(col("shipped"), 0.5), at(col("shipped"), 0.9)],
    "income from shipped jobs, mean": r(mean(col("income"))),
    "wages, upkeep, servers paid, mean": [r(mean(col("wages"))), r(mean(col("upkeep"))), r(mean(col("serverBill")))],
    "jobs arrived: least, middle, most": [at(col("arrived"), 0), at(col("arrived"), 0.5), at(col("arrived"), 0.999)],
    "jobs turned away, mean": r(mean(col("turned"))),
    "queue length: mean, and the longest in the middle game": [r(mean(games.map((g) => g.queueSum / g.hours))), at(col("queueMax"), 0.5)],
    "jobs waiting for a reading, mean": r(mean(games.map((g) => g.reviewSum / g.hours))),
    "share of staff hours idle, of 100": r(mean(games.map((g) => (100 * g.idle) / Math.max(1, g.staffHours)))),
    "share of hired staff hours in low morale, of 100": r(mean(games.map((g) => (100 * g.lowMorale) / Math.max(1, g.staffHours)))),
    "outage days, mean, and games with any, of 100": [r(mean(col("outages"))), r(100 * mean(games.map((g) => (g.outages > 0 ? 1 : 0))))],
    "incidents opened, mean": r(mean(col("opened"))),
    "complaints (incidents nobody saw for six hours), mean": r(mean(col("complaints"))),
    "hours with an incident open, summed, mean": r(mean(col("incidentHours"))),
    "faults found by readings, mean": r(mean(col("faultsFound"))),
    "people who left, mean": r(mean(col("left"))),
    "dark days, lit days, mean": [r(mean(col("dark"))), r(mean(col("lit")))],
    "best run of dark days, middle": at(col("bestDark"), 0.5),
    "drift: mean over the game, and at the end tenth, middle, ninetieth": [r(mean(games.map((g) => g.driftSum / g.hours))), at(col("driftEnd"), 0.1), at(col("driftEnd"), 0.5), at(col("driftEnd"), 0.9)],
    "users at the end tenth, middle, ninetieth, and the most in the game, middle": [at(col("usersEnd"), 0.1), at(col("usersEnd"), 0.5), at(col("usersEnd"), 0.9), at(col("usersMax"), 0.5)],
    "money the users paid, mean": r(mean(col("subs"))),
    "tidy-ups done, chores come, chores cleared, mean": [r(mean(col("tidied"))), r(mean(col("chores"))), r(mean(col("cleared")))],
    "people and agents at the end, mean": [r(mean(col("people"))), r(mean(col("agents")))],
    "games that ever had an agent, of 100, and the day the first came, middle of those": [r(100 * mean(games.map((g) => (g.agentsDay ? 1 : 0)))), at(col("agentsDay").filter((d) => d > 0).concat(games.some((g) => g.agentsDay) ? [] : [0]), 0.5)],
    "share of hours under lights out, of 100": r(mean(games.map((g) => (100 * g.darkFocusHours) / g.hours))),
    "cash at the end for each person, middle": at(games.map((g) => Math.floor(g.cash / g.people)), 0.5),
    "staff, pieces, servers at the end, mean": [r(mean(col("staff"))), r(mean(col("pieces"))), r(mean(col("servers")))],
    "moves made, mean": r(mean(col("moves"))),
    "money spent running the tests, mean; flaky runs, mean": [r(mean(col("ciCost"))), r(mean(col("flaky")))],
    "people woken on call, mean": r(mean(col("woken"))),
    "levels trained, mean; people's level at the end, mean; first day with a lead, middle of those that had one": [r(mean(col("trained"))), r(mean(col("levelEnd"))), at(col("leadDay").filter((d) => d > 0).concat([0]), 0.5)],
    "reputation: mean over the game, and at the end tenth, middle, ninetieth": [r(mean(games.map((g) => g.repSum / g.hours))), at(col("repEnd"), 0.1), at(col("repEnd"), 0.5), at(col("repEnd"), 0.9)],
  };
}
process.stdout.write(`${JSON.stringify({ seeds: SEEDS, days: DAYS, styles: report }, null, 1)}\n`);
