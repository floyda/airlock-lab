// The operator's balance bot for the game. It is not part of the product and no worker sees it.
// It plays many seeds of the built engine with a few fixed styles of play and prints what happened, so that
// the numbers in the spec are tuned from measurement and not from a guess.
// Usage: node balance.mjs <the built engine's lib folder> [seeds, default 200] [days, default 30] [cash] [users]
// `cash` and `users`, when given, are put into every new game in place of the engine's own: a try at easy and hard starts.
// Run it only inside a container with no network: it loads code a worker wrote.
import { pathToFileURL } from "node:url";
import { resolve } from "node:path";

const [lib, seedsArg, daysArg, cashArg, usersArg] = process.argv.slice(2);
if (!lib) {
  process.stderr.write("usage: node balance.mjs <lib folder> [seeds] [days]\n");
  process.exit(2);
}
const SEEDS = Number(seedsArg ?? 200);
const DAYS = Number(daysArg ?? 30);
const HOURS = DAYS * 8;
const HIRE_FEE = 1200;
const LEVEL_FEE = 300; // what a hire costs more for each level of AI use the person comes with (draft 28)
const feeOf = (card) => HIRE_FEE + LEVEL_FEE * (card.level ?? 0);
const ACTORS_COST = 2000; // what actors cost for a customer's visit (draft 32)
const DIY_PRICE = 3; // what a discount costs for each customer who says they will make their own (draft 31)
const AD_COST = 1000; // what an ad campaign costs to start (draft 29)
const BONUS = 200;
const STAFF_LIMIT = 8;
const AGENT_LIMIT = 8;
// The cards the player can see: a held one comes later and cannot be answered yet (draft 39).
const open = (game) => game.cards.filter((c) => c.from === undefined);
const people = (game) => game.staff.filter((s) => s.kind !== "agent").length;
const agentsOn = (game) => game.staff.filter((s) => s.kind === "agent").length;
const AGENT_FEE = 100;
const TRAIN_COST = 150;
// `company` is the kind of company played and what came before it (draft 34): left out, an app, the first, with nothing put in. An
// engine that has no companies yet plays the same styles without.
const { newGame, playHour } = await import(pathToFileURL(resolve(lib, "engine.js")).href);
// An engine that knows no kinds makes the same game whatever is asked for.
const KINDS_KNOWN = newGame(1, { kind: "app" }).company !== undefined;
// Nor does one that knows no insurance give a game a `cover` (draft 35).
const COVER_KNOWN = newGame(1, { kind: "app" }).cover !== undefined;
// Nor one that knows no surprises a game with `surprises` and `rescue` (draft 36).
const SURPRISES_KNOWN = newGame(1, { kind: "app" }).surprises !== undefined;
// Nor one that counts nothing a game with a `toll` (draft 37).
const TOLL_KNOWN = newGame(1, { kind: "app" }).toll !== undefined;
// Nor one that knows no more than two surprises a game with a `bag`, a `spend` and a rival that waits to ask again (draft 38).
const FRESH = newGame(1, { kind: "app" });
const BAG_KNOWN = FRESH.surprises?.bag !== undefined;
const SPEND_KNOWN = FRESH.spend !== undefined;

// A style of play: what to answer to each card. null leaves the card to run out.
// `focus` is a name, or "dark-when-ready": lights out once the reading bot is built and an agent is on the
// staff, and care until then. `agents` is true to add every agent offered; left out, the card runs out.
// `tidy` is true to take every tidy-up offered; left out, the card runs out.
// `train` is the cash kept in hand before a train card is taken (draft 16); left out, 1500; false never trains.
// `tokens` says how the agents are run (draft 22): settings, or a function of the game that gives them; left out,
// the large model, steady, with a budget too high to matter. `posts` is what to act on when the queue is short:
// "rival" (left out), "all" or "none".
// `builder` says who writes the agents (draft 24): "stay" keeps one person on them from the day the tests and the
// build server are built, "leave" takes them off for good once `ai_agents` is built, "now-and-then" takes them off when
// the harness is at 30 and puts them back when it falls below 10. Left out, "stay" for a style with agents and more
// than one person, "now-and-then" for a founder alone with agents, and nobody for a style without agents.
// `patch` is false to let every patch card run out; `help` is the cash in the bank before outside help is called in for a
// breach (both draft 25; left out, patch every time, and call for help with 6,000 in the bank; false never calls).
// `credit` is the cash in the bank before users get their money back for a cloud outage; `switchAt` the harness from which the
// agents are moved when their supplier is down (both draft 25; left out, 6,000 and 20; false never).
// `prices` is what a `prices` card is answered with, `cut` or `hold` (draft 26; left out, the card runs out, which keeps `cut`).
// `keep` is the cash always left in hand by a hire, a piece or an agent; `wait` is the cash in the bank before a third
// piece or an agent is taken (both draft 24; left out, 0: the bots spend as soon as they can).
// `crew` hires by the cash in the bank and not by kind (draft 25): up to `max` people, the founder counted, the first with `first`
// left after the fee and the others with `next`; after the first only juniors, unless `seniors`. `pieces` is the cash in the
// bank before one of the first two pieces, and before any later one. `agentsAt` is the cash before somebody is put on the agents.
// `want` says whom the company looks for (draft 28): a function of the game that gives "junior", "senior" or "nobody"; left out,
// what `hire` and `crew` would take, and nobody while a hire could not be paid for. With several people on the board the cheapest
// come first, or with `picky` nobody is hired who does not come able to use AI. `finds` is which of the desk's new finds are acted on (draft 28): left
// out, a poisoned part always, and the rival's customers and big orders as `posts` says; a list of kinds acts on those alone.
// `promises` is how a promise an agent made is settled (draft 30): "mixed" (left out) honours one that is a sixth of the cash or less
// and puts a person on any other; "honour", "sorry" and "person" always do that, but nobody honours what would leave less than 1,000.
// `retire` is what is done when the agents' model is retired (draft 30): "try" (left out), "swap", or "late", which waits until
// every agent has stopped and then swaps.
// `own` is what customers who say they will make their own version are told (draft 31): "mixed" (left out) gives a discount that is a
// sixth of the cash or less, has a person build what they are missing when fewer than four jobs wait, and else wishes them luck;
// "discount" gives one whenever it leaves 1,000; "improve" and "luck" always do that.
// `moments` is what the big moments are answered with (draft 32): left out, the company is not sold, the agents keep their boss,
// actors play the team when 4,000 is in the bank and else the truth is told, the best person's pay is matched, and the player stays
// when the agents let them go. A game that is sold or won ends there, and is not counted as lost.
// `offers` is what the offers with a catch are answered with (draft 33): "care" (left out) refuses the three asks that are not
// harmless, takes a big customer's change with three people and two jobs waiting or fewer, shares a famous post when the servers
// carry everybody, and takes the free AI and changes the model for an hour once it costs double; "yes" takes all of them and
// changes nothing; "no" takes none.
// `surprises` is how the surprises of its own kind are answered (draft 36): "care" (left out) dares what the view says will go well
// and never what is luck; "first" always dares; "careful" never does. The founder's own money is always put in when it is asked for.
// `spend` is which AI the agents may use (draft 38): "best", "capped", "by_job" or "cheap", set from the first hour and given to the
// card. Left out, what comes nearest to `tokens`: the cheap AI for the small model, a limit on each job for a tight budget, else the best.
// A buyout answered with "sell-again" is refused the first time and taken when the rival comes back (draft 38).
// `win` is how the style wins customers (draft 29): the ways it uses in turn, and `when`: "always", "spare" (4,000 in the bank,
// a short queue and past the first week) or "behind" (the rival is ahead, and 1,500 in the bank). Left out, never. A bot knows
// for certain when the rival is ahead, where a player has only the research desk's word for it.
const RUN = { model: "large", pace: "steady", budget: 100000 };
const SAFE_PIECES = ["backups", "scanner", "failover", "spare_supplier", "guard"];
const BAD_ASKS = ["database", "email", "server"];
const TEST_PIECES = ["test_selection", "build_cache", "quarantine"];

// Whether daring a surprise will go well, as far as a careful player can see; what is luck is never sure.
function goesWell(game, which) {
  if (which === "redesign" || which === "twice") return game.reputation >= 92;
  if (which === "stream") return game.users + 100 + Math.floor(game.users / 8) <= 1000 * game.servers;
  if (which === "form") return game.factory.includes("scanner") && game.trouble !== undefined && game.trouble.holes < 9;
  const queue = game.jobs.filter((j) => j.stage === "queue").length;
  const team = game.staff.filter((s) => s.kind === "junior" || s.kind === "senior");
  // The ten decisions of draft 38. The card says what each depends on; a careful player leaves a little room.
  if (which === "copycat") return agentsOn(game) >= 2;
  if (which === "double") return game.cash >= 30 * Math.floor(game.users / 10) + 1000;
  if (which === "blocked") return people(game) >= 3;
  if (which === "penny" || which === "minutes") return game.reputation >= 92;
  if (which === "banwave") return game.staff.some((s) => s.kind === "senior");
  if (which === "dave") return game.cash >= 11000;
  if (which === "vows") return queue <= 1;
  if (which === "critic") return team.length > 0 && team.every((s) => s.morale >= 72);
  if (which === "coins") return game.users + 50 <= 1000 * (game.servers - 1);
  return which === "sheet" && game.jobs.filter((j) => j.stage === "queue").length <= 1;
}

function style({ hire, build, ship, focus, bonus, rent, agents, tidy, train = 1500, skipPieces = null, tokens = RUN, posts = "rival", keep = 0, wait = 0, crew = null, pieces = null, agentsAt = 0, patch = true, help = 6000, credit = 6000, switchAt = 20, prices = null, want: wanted = null, picky = false, finds = null, win = null, builder = agents ? (hire === "none" ? "now-and-then" : "stay") : null, promises = "mixed", own = "mixed", retire = "try", moments = {}, offers = "care", surprises = "care", spend = null }) {
  const answer = (game, card, spent) => {
    if (card.kind === "applicant") {
      const room = people(game) + spent.hired < STAFF_LIMIT && game.cash - spent.cash >= feeOf(card) + keep;
      if (hire === "leave") return null;
      if (crew) {
        const now = people(game) + spent.hired;
        const left = game.cash - spent.cash - feeOf(card);
        if (picky && !(card.level > 0)) return "pass";
        const fits = now < crew.max && (card.staff_kind === "junior" || crew.seniors || now < 2);
        if (!fits || left < (now < 2 ? crew.first : crew.next)) return "pass";
        spent.hired += 1;
        spent.cash += feeOf(card);
        return "hire";
      }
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
        spent.cash += feeOf(card);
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
    if (card.kind === "patch") return patch ? "patch" : null;
    if (card.kind === "breach") return help !== false && game.cash - spent.cash >= help ? "help" : null;
    if (card.kind === "outage") return credit !== false && game.cash - spent.cash >= credit ? "credit" : null;
    if (card.kind === "supplier") return switchAt !== false && game.harness >= switchAt && game.cash - spent.cash >= 2000 ? "switch" : null;
    if (card.kind === "prices") return prices;
    if (card.kind === "promise") {
      const promised = game.bots.promised;
      const cash = game.cash - spent.cash;
      const pays = promises === "honour" || (promises === "mixed" && cash >= 6 * promised);
      if (!pays) return promises === "sorry" ? "sorry" : "person";
      if (cash < promised + 1000) return "person";
      spent.cash += promised;
      return "honour";
    }
    if (card.kind === "model") return retire === "late" ? (game.bots.model.left === 0 ? "swap" : null) : retire;
    if (card.kind === "diy") {
      if (own === "improve" || own === "luck") return own;
      const cost = game.diy.asking * DIY_PRICE;
      const cash = game.cash - spent.cash;
      if (own === "discount" ? cash >= cost + 1000 : cash >= 6 * cost) {
        spent.cash += cost;
        return "discount";
      }
      return own === "mixed" && game.jobs.filter((j) => j.stage === "queue").length < 4 ? "improve" : "luck";
    }
    if (card.kind === "buyout") {
      if (moments.buyout === "sell-again") return game.moments.last == null ? "refuse" : "sell";
      return moments.buyout ?? "refuse";
    }
    if (card.kind === "spend") return allows(game);
    if (card.kind === "boss") return moments.boss ?? "let";
    if (card.kind === "poach") return moments.poach ?? "match";
    if (card.kind === "letter") return moments.letter ?? "stay";
    if (card.kind === "visit") {
      if (moments.visit === "truth" || game.cash - spent.cash < 2 * ACTORS_COST) return "truth";
      spent.cash += ACTORS_COST;
      return "actors";
    }
    if (card.kind === "ask") return offers === "yes" || (offers === "care" && !BAD_ASKS.includes(card.wants)) ? "allow" : "deny";
    if (card.kind === "change") {
      const quiet = people(game) >= 3 && game.jobs.filter((j) => j.stage === "queue").length <= 2;
      return offers === "yes" || (offers === "care" && quiet) ? "accept" : "decline";
    }
    if (card.kind === "star") {
      const fits = game.users + 50 + Math.floor(game.users / 20) <= 1000 * game.servers;
      return offers === "yes" || (offers === "care" && fits) ? "share" : "quiet";
    }
    if (card.kind === "trial") return offers === "no" ? "pay" : "start";
    if (card.kind === "rescue") return "put_in";
    if (card.kind === "surprise") return surprises === "first" || (surprises === "care" && goesWell(game, card.which)) ? "dare" : "careful";
    if (card.kind === "tidy") return tidy ? "tidy" : null;
    if (card.kind === "train") {
      if (train === false || game.cash - spent.cash < Math.max(train, TRAIN_COST)) return "skip";
      spent.cash += TRAIN_COST;
      return "train";
    }
    if (card.kind === "agent") {
      if (!agents) return null;
      const room = agentsOn(game) + spent.added < AGENT_LIMIT && game.cash - spent.cash >= AGENT_FEE + Math.max(keep, wait);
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
      const [early, late] = pieces ?? [keep, Math.max(keep, wait)];
      if (game.cash - spent.cash < (game.factory.length < 2 ? early : late)) return "skip";
      return build ? "build" : "skip";
    }
    if (card.kind === "server") return rent === "leave" ? null : rent ? "rent" : "skip";
    if (card.kind === "post") {
      const short = game.jobs.filter((j) => j.stage === "queue").length < 4;
      if (finds && ["win_over", "big_order", "check_parts"].includes(card.piece)) return finds.includes(card.piece) ? "act" : "ignore";
      if (card.piece === "check_parts") return patch ? "act" : "ignore";
      return short && (posts === "all" || (posts === "rival" && card.piece === "catch_up")) ? "act" : "ignore";
    }
    return null;
  };
  const usual = typeof tokens === "function" ? tokens : () => tokens;
  // A change of model ends the double price after the free AI; the hour after, the style goes back to its own model.
  const settings = (game) => {
    const now = usual(game);
    return offers === "care" && game.offers?.trial === 0 ? { ...now, model: now.model === "large" ? "small" : "large" } : now;
  };
  // Which AI the agents may use now. With care, another for one hour ends the double price after the free AI.
  const allows = (game) => {
    const now = usual(game);
    const own = spend ?? (now.model === "small" ? "cheap" : now.budget !== null && now.budget <= 200 ? "capped" : "best");
    if (offers !== "care" || game.offers?.trial !== 0) return own;
    return own === "best" ? "capped" : "best";
  };
  // At most one move: who is put on the agents, or taken off them. The founder first, then a senior, then a junior.
  const put = (game) => {
    if (!builder || game.harness === undefined) return null;
    const on = game.staff.find((s) => s.on === "agents");
    const built = game.factory.includes("ai_agents");
    if (on) {
      const off = built && on.job === null && (builder === "leave" || (builder === "now-and-then" && game.harness >= 30));
      return off ? { do: "put", staff: on.id, on: "customers" } : null;
    }
    if (!game.factory.includes("tests") || !game.factory.includes("build_server")) return null;
    if (built && (builder === "leave" || (builder === "now-and-then" && game.harness >= 10))) return null;
    if (hire !== "none" && people(game) < 2) return null;
    if (!built && game.cash < agentsAt) return null;
    for (const kind of ["founder", "senior", "junior"]) {
      const who = game.staff.find((s) => s.kind === kind && s.level >= 2);
      if (who) return { do: "put", staff: who.id, on: "agents" };
    }
    return null;
  };
  // Whom to look for, as a move when it changes. A game of an older draft has no `hiring`, and applicants come by themselves.
  const seek = (game) => {
    if (game.hiring === undefined) return null;
    const count = (kind) => game.staff.filter((s) => s.kind === kind).length;
    const now = people(game);
    const next = () => {
      if (wanted) return wanted(game);
      if (now >= STAFF_LIMIT || hire === "none" || hire === "leave") return "nobody";
      if (crew) {
        if (now >= crew.max || game.cash < HIRE_FEE + (now < 2 ? crew.first : crew.next)) return "nobody";
        return crew.seniors && now >= 2 && count("senior") < count("junior") ? "senior" : "junior";
      }
      if (game.cash < HIRE_FEE + keep) return "nobody";
      const either = count("senior") < count("junior") ? "senior" : "junior";
      if (hire === "all") return either;
      if (hire === "when-busy") return game.jobs.filter((j) => j.stage === "queue").length >= 4 ? either : "nobody";
      if (hire === "one-each") return count("junior") === 0 ? "junior" : count("senior") === 0 ? "senior" : "nobody";
      if (hire === "seniors") return "senior";
      if (hire === "juniors") return count("junior") < 3 ? "junior" : "nobody";
      if (hire === "one-senior") return count("senior") === 0 ? "senior" : "nobody";
      return "nobody";
    };
    const who = next();
    return who === game.hiring ? null : { do: "hiring", want: who };
  };
  // A way of winning customers to start now, or null. `used` is how many have been started, so that the ways take turns.
  const lure = (game, spent, used) => {
    const growth = game.growth;
    if (!win || !growth || growth.trick || growth.rest > 0 || game.tip === 0 || game.hour % 8 !== 1) return null;
    const cash = game.cash - spent.cash - 300;
    const day = Math.floor(game.hour / 8);
    const queue = game.jobs.filter((j) => j.stage === "queue").length;
    if (win.when === "spare" && (cash < 4000 || queue > 3 || day < 8)) return null;
    if (win.when === "behind" && (cash < 1500 || game.behind < 5 || day < 8)) return null;
    const how = win.ways[used % win.ways.length];
    return how === "ads" && cash < AD_COST ? null : { do: "win", how };
  };
  const inOrder = (cards) =>
    [...cards].sort((a, b) => (a.kind === "applicant" && b.kind === "applicant" ? (picky ? feeOf(b) - feeOf(a) : feeOf(a) - feeOf(b)) : 0));
  return { answer, settings, allows, put, seek, lure, inOrder };
}

const FLAT = { model: "large", pace: "flat_out", budget: 100000 };
const READ = { hire: "one-each", build: true, ship: "wait", focus: "care", bonus: true, rent: true, agents: true, tidy: true };
const PATIENT = { hire: "crew", build: true, ship: "wait", focus: "care", bonus: true, rent: true, tidy: true, posts: "all" };
const DARK = { ...READ, focus: "dark-when-ready" };

const STYLES = {
  "hands off (no move ever)": { ...style({ hire: "leave", build: "leave", ship: "leave", focus: "leave", bonus: false, rent: "leave" }), answer: () => null },
  "alone, careful": style({ hire: "none", build: true, ship: "wait", focus: "care", bonus: false, rent: true, tidy: true, builder: "now-and-then" }),
  "junior + senior, careful": style({ hire: "one-each", build: true, ship: "wait", focus: "care", bonus: true, rent: true, tidy: true }),
  "junior + senior, careful, keeps 500 in hand": style({ hire: "one-each", build: true, ship: "wait", focus: "care", bonus: true, rent: true, tidy: true, keep: 500 }),
  "junior + senior + agents, lights out when ready, waits for 4,000": style({ ...DARK, keep: 500, wait: 4000 }),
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
  "one senior + agents, lights out when ready, train early": style({ hire: "one-senior", build: true, ship: "wait", focus: "dark-when-ready", bonus: true, rent: true, agents: true, tidy: true, train: 300 }),
  "junior + senior, careful, never the test pieces": style({ hire: "one-each", build: true, ship: "wait", focus: "care", bonus: true, rent: true, tidy: true, skipPieces: TEST_PIECES }),
  "junior + senior + agents, people still read, never the test pieces": style({ hire: "one-each", build: true, ship: "wait", focus: "care", bonus: true, rent: true, agents: true, tidy: true, skipPieces: TEST_PIECES }),
  "junior + senior + agents, lights out when ready, never the test pieces": style({ hire: "one-each", build: true, ship: "wait", focus: "dark-when-ready", bonus: true, rent: true, agents: true, tidy: true, skipPieces: TEST_PIECES }),
  "people read; tight budget, 200 a day": style({ ...READ, tokens: { ...RUN, budget: 200 } }),
  "people read; no budget": style({ ...READ, tokens: { ...RUN, budget: null } }),
  "people read; small model, flat out": style({ ...READ, tokens: { ...FLAT, model: "small" } }),
  "people read; large model, flat out from day 1": style({ ...READ, tokens: FLAT }),
  "people read; large, flat out, no budget": style({ ...READ, tokens: { ...FLAT, budget: null } }),
  "people read; large, flat out once 20,000 is in the bank": style({ ...READ, tokens: (game) => (game.cash > 20000 ? FLAT : RUN) }),
  "people read; act on every post": style({ ...READ, posts: "all" }),
  "people read; ignore every post": style({ ...READ, posts: "none" }),
  "lights out; tight budget, 200 a day": style({ ...DARK, tokens: { ...RUN, budget: 200 } }),
  "lights out; small model, flat out": style({ ...DARK, tokens: { ...FLAT, model: "small" } }),
  "lights out; large model, flat out from day 1": style({ ...DARK, tokens: FLAT }),
  "people read; the agent builder taken off for good": style({ ...READ, builder: "leave" }),
  "people read; an agent builder now and then": style({ ...READ, builder: "now-and-then" }),
  "lights out; the agent builder taken off for good": style({ ...DARK, builder: "leave" }),
  "lights out; an agent builder now and then": style({ ...DARK, builder: "now-and-then" }),
  "junior + senior, careful, not ready for trouble": style({ hire: "one-each", build: true, ship: "wait", focus: "care", bonus: true, rent: true, tidy: true, patch: false, help: false, credit: false, switchAt: false, skipPieces: SAFE_PIECES }),
  "patient, two people, no agents": style({ ...PATIENT, crew: { max: 2, first: 1000, next: 300, seniors: true }, pieces: [2000, 500], train: 200 }),
  "patient, up to four, juniors, no agents": style({ ...PATIENT, crew: { max: 4, first: 1000, next: 1500 }, pieces: [1000, 500] }),
  "patient, up to six, no agents": style({ ...PATIENT, crew: { max: 6, first: 500, next: 1500, seniors: true }, pieces: [1000, 500], train: 500 }),
  "patient, up to four, agents from 8,000": style({ ...PATIENT, crew: { max: 4, first: 1000, next: 1500 }, pieces: [1000, 500], agents: true, agentsAt: 8000, wait: 8000 }),
  "patient, up to six, agents from 8,000": style({ ...PATIENT, crew: { max: 6, first: 500, next: 1500, seniors: true }, pieces: [1000, 500], train: 500, agents: true, agentsAt: 8000, wait: 8000 }),
  "patient, up to four, no agents, not ready for trouble": style({ ...PATIENT, crew: { max: 4, first: 1000, next: 1500 }, pieces: [1000, 500], patch: false, help: false, credit: false, switchAt: false, skipPieces: SAFE_PIECES }),
  "people read; not ready for trouble": style({ ...READ, patch: false, help: false, credit: false, switchAt: false, skipPieces: SAFE_PIECES }),
  "people read; not ready for trouble, but pays for help": style({ ...READ, patch: false, skipPieces: SAFE_PIECES }),
  "lights out; not ready for trouble": style({ ...DARK, patch: false, help: false, credit: false, switchAt: false, skipPieces: SAFE_PIECES }),
  "patient, two people, no agents, holds its prices": style({ ...PATIENT, crew: { max: 2, first: 1000, next: 300, seniors: true }, pieces: [2000, 500], train: 200, prices: "hold" }),
  "patient, up to four, juniors, no agents, holds its prices": style({ ...PATIENT, crew: { max: 4, first: 1000, next: 1500 }, pieces: [1000, 500], prices: "hold" }),
  "patient, up to six, no agents, holds its prices": style({ ...PATIENT, crew: { max: 6, first: 500, next: 1500, seniors: true }, pieces: [1000, 500], train: 500, prices: "hold" }),
  "patient, up to four, agents from 8,000, holds its prices": style({ ...PATIENT, crew: { max: 4, first: 1000, next: 1500 }, pieces: [1000, 500], agents: true, agentsAt: 8000, wait: 8000, prices: "hold" }),
  "patient, up to four, agents from 8,000, no security agent": style({ ...PATIENT, crew: { max: 4, first: 1000, next: 1500 }, pieces: [1000, 500], agents: true, agentsAt: 8000, wait: 8000, skipPieces: ["guard"] }),
  "people read; holds its prices": style({ ...READ, prices: "hold" }),
  "lights out; holds its prices": style({ ...DARK, prices: "hold" }),
  "patient, up to four, juniors, no agents, takes those who use AI": style({ ...PATIENT, crew: { max: 4, first: 1000, next: 1500 }, pieces: [1000, 500], picky: true }),
  "patient, up to four, agents from 8,000, never a big order": style({ ...PATIENT, crew: { max: 4, first: 1000, next: 1500 }, pieces: [1000, 500], agents: true, agentsAt: 8000, wait: 8000, finds: ["win_over", "check_parts"] }),
  "patient, up to four, juniors, no agents, speed": style({ ...PATIENT, crew: { max: 4, first: 1000, next: 1500 }, pieces: [1000, 500], focus: "speed" }),
  "patient, up to four, juniors, no agents, ships unread": style({ ...PATIENT, crew: { max: 4, first: 1000, next: 1500 }, pieces: [1000, 500], ship: "ship" }),
  "always looking for a senior, hires every one": style({ hire: "seniors", build: true, ship: "wait", focus: "care", bonus: true, rent: true, tidy: true, want: () => "senior" }),
  "lights out from the first week, no agents": style({ hire: "one-each", build: true, ship: "wait", focus: "lights_out", bonus: true, rent: true, tidy: true }),
  "junior + senior, careful, adverts with money and time to spare": style({ hire: "one-each", build: true, ship: "wait", focus: "care", bonus: true, rent: true, tidy: true, win: { ways: ["ads"], when: "spare" } }),
  "junior + senior, careful, adverts when the rival is ahead": style({ hire: "one-each", build: true, ship: "wait", focus: "care", bonus: true, rent: true, tidy: true, win: { ways: ["ads"], when: "behind" } }),
  "junior + senior, careful, price cuts when the rival is ahead": style({ hire: "one-each", build: true, ship: "wait", focus: "care", bonus: true, rent: true, tidy: true, win: { ways: ["sale"], when: "behind" } }),
  "junior + senior, careful, offers with money and time to spare": style({ hire: "one-each", build: true, ship: "wait", focus: "care", bonus: true, rent: true, tidy: true, win: { ways: ["offer"], when: "spare" } }),
  "junior + senior, careful, referrals with money and time to spare": style({ hire: "one-each", build: true, ship: "wait", focus: "care", bonus: true, rent: true, tidy: true, win: { ways: ["refer"], when: "spare" } }),
  "junior + senior, careful, all four in turn, always": style({ hire: "one-each", build: true, ship: "wait", focus: "care", bonus: true, rent: true, tidy: true, win: { ways: ["ads", "offer", "sale", "refer"], when: "always" } }),
  "patient, up to four, juniors, no agents, adverts with money and time to spare": style({ ...PATIENT, crew: { max: 4, first: 1000, next: 1500 }, pieces: [1000, 500], win: { ways: ["ads"], when: "spare" } }),
  "patient, up to four, juniors, no agents, adverts when the rival is ahead": style({ ...PATIENT, crew: { max: 4, first: 1000, next: 1500 }, pieces: [1000, 500], win: { ways: ["ads"], when: "behind" } }),
  "patient, up to four, juniors, no agents, price cuts when the rival is ahead": style({ ...PATIENT, crew: { max: 4, first: 1000, next: 1500 }, pieces: [1000, 500], win: { ways: ["sale"], when: "behind" } }),
  "patient, up to four, juniors, no agents, offers with money and time to spare": style({ ...PATIENT, crew: { max: 4, first: 1000, next: 1500 }, pieces: [1000, 500], win: { ways: ["offer"], when: "spare" } }),
  "patient, up to four, juniors, no agents, referrals with money and time to spare": style({ ...PATIENT, crew: { max: 4, first: 1000, next: 1500 }, pieces: [1000, 500], win: { ways: ["refer"], when: "spare" } }),
  "patient, up to four, juniors, no agents, all four in turn, always": style({ ...PATIENT, crew: { max: 4, first: 1000, next: 1500 }, pieces: [1000, 500], win: { ways: ["ads", "offer", "sale", "refer"], when: "always" } }),
  "patient, up to six, no agents, adverts with money and time to spare": style({ ...PATIENT, crew: { max: 6, first: 500, next: 1500, seniors: true }, pieces: [1000, 500], train: 500, win: { ways: ["ads"], when: "spare" } }),
  "patient, up to six, no agents, adverts when the rival is ahead": style({ ...PATIENT, crew: { max: 6, first: 500, next: 1500, seniors: true }, pieces: [1000, 500], train: 500, win: { ways: ["ads"], when: "behind" } }),
  "patient, up to six, no agents, price cuts when the rival is ahead": style({ ...PATIENT, crew: { max: 6, first: 500, next: 1500, seniors: true }, pieces: [1000, 500], train: 500, win: { ways: ["sale"], when: "behind" } }),
  "patient, up to six, no agents, offers with money and time to spare": style({ ...PATIENT, crew: { max: 6, first: 500, next: 1500, seniors: true }, pieces: [1000, 500], train: 500, win: { ways: ["offer"], when: "spare" } }),
  "patient, up to six, no agents, referrals with money and time to spare": style({ ...PATIENT, crew: { max: 6, first: 500, next: 1500, seniors: true }, pieces: [1000, 500], train: 500, win: { ways: ["refer"], when: "spare" } }),
  "patient, up to six, no agents, all four in turn, always": style({ ...PATIENT, crew: { max: 6, first: 500, next: 1500, seniors: true }, pieces: [1000, 500], train: 500, win: { ways: ["ads", "offer", "sale", "refer"], when: "always" } }),
  "patient, up to four, agents from 8,000, adverts with money and time to spare": style({ ...PATIENT, crew: { max: 4, first: 1000, next: 1500 }, pieces: [1000, 500], agents: true, agentsAt: 8000, wait: 8000, win: { ways: ["ads"], when: "spare" } }),
  "patient, up to four, agents from 8,000, adverts when the rival is ahead": style({ ...PATIENT, crew: { max: 4, first: 1000, next: 1500 }, pieces: [1000, 500], agents: true, agentsAt: 8000, wait: 8000, win: { ways: ["ads"], when: "behind" } }),
  "patient, up to four, agents from 8,000, price cuts when the rival is ahead": style({ ...PATIENT, crew: { max: 4, first: 1000, next: 1500 }, pieces: [1000, 500], agents: true, agentsAt: 8000, wait: 8000, win: { ways: ["sale"], when: "behind" } }),
  "patient, up to four, agents from 8,000, offers with money and time to spare": style({ ...PATIENT, crew: { max: 4, first: 1000, next: 1500 }, pieces: [1000, 500], agents: true, agentsAt: 8000, wait: 8000, win: { ways: ["offer"], when: "spare" } }),
  "patient, up to four, agents from 8,000, referrals with money and time to spare": style({ ...PATIENT, crew: { max: 4, first: 1000, next: 1500 }, pieces: [1000, 500], agents: true, agentsAt: 8000, wait: 8000, win: { ways: ["refer"], when: "spare" } }),
  "patient, up to four, agents from 8,000, all four in turn, always": style({ ...PATIENT, crew: { max: 4, first: 1000, next: 1500 }, pieces: [1000, 500], agents: true, agentsAt: 8000, wait: 8000, win: { ways: ["ads", "offer", "sale", "refer"], when: "always" } }),
  "patient, up to four, agents from 8,000, always says sorry": style({ ...PATIENT, crew: { max: 4, first: 1000, next: 1500 }, pieces: [1000, 500], agents: true, agentsAt: 8000, wait: 8000, promises: "sorry" }),
  "patient, up to four, agents from 8,000, honours every promise": style({ ...PATIENT, crew: { max: 4, first: 1000, next: 1500 }, pieces: [1000, 500], agents: true, agentsAt: 8000, wait: 8000, promises: "honour" }),
  "patient, up to four, agents from 8,000, swaps a retired model untried": style({ ...PATIENT, crew: { max: 4, first: 1000, next: 1500 }, pieces: [1000, 500], agents: true, agentsAt: 8000, wait: 8000, retire: "swap" }),
  "patient, up to four, agents from 8,000, waits until the model is off": style({ ...PATIENT, crew: { max: 4, first: 1000, next: 1500 }, pieces: [1000, 500], agents: true, agentsAt: 8000, wait: 8000, retire: "late" }),
  "patient, up to six, agents from 8,000, always says sorry": style({ ...PATIENT, crew: { max: 6, first: 500, next: 1500, seniors: true }, pieces: [1000, 500], train: 500, agents: true, agentsAt: 8000, wait: 8000, promises: "sorry" }),
  "patient, up to six, agents from 8,000, honours every promise": style({ ...PATIENT, crew: { max: 6, first: 500, next: 1500, seniors: true }, pieces: [1000, 500], train: 500, agents: true, agentsAt: 8000, wait: 8000, promises: "honour" }),
  "patient, up to six, agents from 8,000, swaps a retired model untried": style({ ...PATIENT, crew: { max: 6, first: 500, next: 1500, seniors: true }, pieces: [1000, 500], train: 500, agents: true, agentsAt: 8000, wait: 8000, retire: "swap" }),
  "patient, up to six, agents from 8,000, waits until the model is off": style({ ...PATIENT, crew: { max: 6, first: 500, next: 1500, seniors: true }, pieces: [1000, 500], train: 500, agents: true, agentsAt: 8000, wait: 8000, retire: "late" }),
  "patient, up to six, agents from 8,000, no security agent": style({ ...PATIENT, crew: { max: 6, first: 500, next: 1500, seniors: true }, pieces: [1000, 500], train: 500, agents: true, agentsAt: 8000, wait: 8000, skipPieces: ["guard"] }),
  "people read; always says sorry, swaps a retired model untried": style({ ...READ, promises: "sorry", retire: "swap" }),
  "patient, up to four, juniors, no agents, holds its prices, always gives a discount": style({ ...PATIENT, crew: { max: 4, first: 1000, next: 1500 }, pieces: [1000, 500], prices: "hold", own: "discount" }),
  "patient, up to four, agents from 8,000, always gives a discount": style({ ...PATIENT, crew: { max: 4, first: 1000, next: 1500 }, pieces: [1000, 500], agents: true, agentsAt: 8000, wait: 8000, own: "discount" }),
  "patient, up to six, agents from 8,000, always gives a discount": style({ ...PATIENT, crew: { max: 6, first: 500, next: 1500, seniors: true }, pieces: [1000, 500], train: 500, agents: true, agentsAt: 8000, wait: 8000, own: "discount" }),
  "patient, up to four, juniors, no agents, holds its prices, always builds what they are missing": style({ ...PATIENT, crew: { max: 4, first: 1000, next: 1500 }, pieces: [1000, 500], prices: "hold", own: "improve" }),
  "patient, up to four, agents from 8,000, always builds what they are missing": style({ ...PATIENT, crew: { max: 4, first: 1000, next: 1500 }, pieces: [1000, 500], agents: true, agentsAt: 8000, wait: 8000, own: "improve" }),
  "patient, up to six, agents from 8,000, always builds what they are missing": style({ ...PATIENT, crew: { max: 6, first: 500, next: 1500, seniors: true }, pieces: [1000, 500], train: 500, agents: true, agentsAt: 8000, wait: 8000, own: "improve" }),
  "patient, up to four, juniors, no agents, holds its prices, always wishes them luck": style({ ...PATIENT, crew: { max: 4, first: 1000, next: 1500 }, pieces: [1000, 500], prices: "hold", own: "luck" }),
  "patient, up to four, agents from 8,000, always wishes them luck": style({ ...PATIENT, crew: { max: 4, first: 1000, next: 1500 }, pieces: [1000, 500], agents: true, agentsAt: 8000, wait: 8000, own: "luck" }),
  "patient, up to six, agents from 8,000, always wishes them luck": style({ ...PATIENT, crew: { max: 6, first: 500, next: 1500, seniors: true }, pieces: [1000, 500], train: 500, agents: true, agentsAt: 8000, wait: 8000, own: "luck" }),
  "patient, up to four, agents from 8,000, always goes after the rival's customers": style({ ...PATIENT, crew: { max: 4, first: 1000, next: 1500 }, pieces: [1000, 500], agents: true, agentsAt: 8000, wait: 8000, finds: ["win_over", "big_order", "check_parts"] }),
  "patient, up to four, agents from 8,000, never goes after the rival's customers": style({ ...PATIENT, crew: { max: 4, first: 1000, next: 1500 }, pieces: [1000, 500], agents: true, agentsAt: 8000, wait: 8000, finds: ["big_order", "check_parts"] }),
  "patient, up to six, agents from 8,000, always goes after the rival's customers": style({ ...PATIENT, crew: { max: 6, first: 500, next: 1500, seniors: true }, pieces: [1000, 500], train: 500, agents: true, agentsAt: 8000, wait: 8000, finds: ["win_over", "big_order", "check_parts"] }),
  "patient, up to six, agents from 8,000, never goes after the rival's customers": style({ ...PATIENT, crew: { max: 6, first: 500, next: 1500, seniors: true }, pieces: [1000, 500], train: 500, agents: true, agentsAt: 8000, wait: 8000, finds: ["big_order", "check_parts"] }),
  "patient, up to four, juniors, no agents, holds its prices, sells when the rival offers": style({ ...PATIENT, crew: { max: 4, first: 1000, next: 1500 }, pieces: [1000, 500], prices: "hold", moments: { buyout: "sell" } }),
  "patient, up to four, juniors, no agents, holds its prices, lets the best person go": style({ ...PATIENT, crew: { max: 4, first: 1000, next: 1500 }, pieces: [1000, 500], prices: "hold", moments: { poach: "go" } }),
  "patient, up to four, agents from 8,000, sells when the rival offers": style({ ...PATIENT, crew: { max: 4, first: 1000, next: 1500 }, pieces: [1000, 500], agents: true, agentsAt: 8000, wait: 8000, moments: { buyout: "sell" } }),
  "patient, up to four, agents from 8,000, sends the agents' boss back to work": style({ ...PATIENT, crew: { max: 4, first: 1000, next: 1500 }, pieces: [1000, 500], agents: true, agentsAt: 8000, wait: 8000, moments: { boss: "back" } }),
  "patient, up to four, agents from 8,000, lets the best person go": style({ ...PATIENT, crew: { max: 4, first: 1000, next: 1500 }, pieces: [1000, 500], agents: true, agentsAt: 8000, wait: 8000, moments: { poach: "go" } }),
  "patient, up to six, agents from 8,000, sells when the rival offers": style({ ...PATIENT, crew: { max: 6, first: 500, next: 1500, seniors: true }, pieces: [1000, 500], train: 500, agents: true, agentsAt: 8000, wait: 8000, moments: { buyout: "sell" } }),
  "patient, up to six, agents from 8,000, sends the agents' boss back to work": style({ ...PATIENT, crew: { max: 6, first: 500, next: 1500, seniors: true }, pieces: [1000, 500], train: 500, agents: true, agentsAt: 8000, wait: 8000, moments: { boss: "back" } }),
  "patient, up to six, agents from 8,000, lets the best person go": style({ ...PATIENT, crew: { max: 6, first: 500, next: 1500, seniors: true }, pieces: [1000, 500], train: 500, agents: true, agentsAt: 8000, wait: 8000, moments: { poach: "go" } }),
  "founder alone + agents, lights out when ready, sells when the rival offers": style({ hire: "none", build: true, ship: "wait", focus: "dark-when-ready", bonus: false, rent: true, agents: true, tidy: true, moments: { buyout: "sell" } }),
  "founder alone + agents, lights out when ready, sends the agents' boss back to work": style({ hire: "none", build: true, ship: "wait", focus: "dark-when-ready", bonus: false, rent: true, agents: true, tidy: true, moments: { boss: "back" } }),
  "founder alone + agents, lights out when ready, tells a visitor the truth": style({ hire: "none", build: true, ship: "wait", focus: "dark-when-ready", bonus: false, rent: true, agents: true, tidy: true, moments: { visit: "truth" } }),
  "founder alone + agents, lights out when ready, hands in the card when the agents say so": style({ hire: "none", build: true, ship: "wait", focus: "dark-when-ready", bonus: false, rent: true, agents: true, tidy: true, moments: { letter: "leave" } }),
  "patient, up to four, juniors, no agents, holds its prices, says yes to every offer": style({ ...PATIENT, crew: { max: 4, first: 1000, next: 1500 }, pieces: [1000, 500], prices: "hold", offers: "yes" }),
  "patient, up to four, juniors, no agents, holds its prices, says no to every offer": style({ ...PATIENT, crew: { max: 4, first: 1000, next: 1500 }, pieces: [1000, 500], prices: "hold", offers: "no" }),
  "patient, up to four, agents from 8,000, says yes to every offer": style({ ...PATIENT, crew: { max: 4, first: 1000, next: 1500 }, pieces: [1000, 500], agents: true, agentsAt: 8000, wait: 8000, offers: "yes" }),
  "patient, up to four, agents from 8,000, says no to every offer": style({ ...PATIENT, crew: { max: 4, first: 1000, next: 1500 }, pieces: [1000, 500], agents: true, agentsAt: 8000, wait: 8000, offers: "no" }),
  "patient, up to six, agents from 8,000, says yes to every offer": style({ ...PATIENT, crew: { max: 6, first: 500, next: 1500, seniors: true }, pieces: [1000, 500], train: 500, agents: true, agentsAt: 8000, wait: 8000, offers: "yes" }),
  "patient, up to six, agents from 8,000, says no to every offer": style({ ...PATIENT, crew: { max: 6, first: 500, next: 1500, seniors: true }, pieces: [1000, 500], train: 500, agents: true, agentsAt: 8000, wait: 8000, offers: "no" }),
  "presses the first answer on everything it can pay for, up to four": style({ ...PATIENT, crew: { max: 4, first: 1500, next: 1500 }, pieces: null, agents: true, bonus: true, credit: 1500, help: 3500, switchAt: 0, prices: "cut", posts: "all", promises: "honour", own: "discount", offers: "yes" }),
};

// The four kinds of company, first and third, each played by three careful crews; and each kind with no defences (draft 34).
const CAREFUL = {
  "patient, up to four, juniors, no agents": { ...PATIENT, crew: { max: 4, first: 1000, next: 1500 }, pieces: [1000, 500], prices: "hold" },
  "patient, up to four, agents from 8,000": { ...PATIENT, crew: { max: 4, first: 1000, next: 1500 }, pieces: [1000, 500], agents: true, agentsAt: 8000, wait: 8000 },
  "patient, up to six, agents from 8,000": { ...PATIENT, crew: { max: 6, first: 500, next: 1500, seniors: true }, pieces: [1000, 500], train: 500, agents: true, agentsAt: 8000, wait: 8000 },
};
if (KINDS_KNOWN) {
  for (const kind of ["app", "bank", "games", "office"]) {
    for (const [name, how] of Object.entries(CAREFUL)) {
      if (kind !== "app") STYLES[`${kind}: ${name}`] = { ...style(how), company: { kind } };
      STYLES[`${kind}, the third company: ${name}`] = { ...style(how), company: { kind, before: 2 } };
      STYLES[`${kind}, no defences: ${name}`] = { ...style({ ...how, patch: false, skipPieces: SAFE_PIECES }), company: { kind } };
    }
  }
  STYLES["app, the third company, 25,000 put in: patient, up to four, agents from 8,000"] = {
    ...style(CAREFUL["patient, up to four, agents from 8,000"]),
    company: { before: 2, stake: 25000 },
  };
}
// What draft 35 brought: insurance from the day there is 10,000 in the bank (or from day 1, or always once there has been a claim),
// a company left to its agents from day 40, and the first answer on everything, in each kind, first and third.
const FIRST = { ...PATIENT, crew: { max: 4, first: 1500, next: 1500 }, pieces: null, agents: true, credit: 1500, help: 3500, switchAt: 0, prices: "cut", promises: "honour", own: "discount", offers: "yes", surprises: "first" };
if (COVER_KNOWN) {
  const rich = (game) => game.cash >= 10000;
  for (const kind of ["app", "bank", "games", "office"]) {
    for (const [name, how] of Object.entries(CAREFUL)) {
      STYLES[`${kind}, insured from 10,000: ${name}`] = { ...style(how), company: { kind }, insure: rich };
      STYLES[`${kind}, the third company, insured from 10,000: ${name}`] = { ...style(how), company: { kind, before: 2 }, insure: rich };
    }
    for (const before of [0, 2]) {
      const which = before ? `${kind}, the third company` : kind;
      STYLES[`${which}: up to four, everybody but the agents let go on day 40`] = { ...style(CAREFUL["patient, up to four, agents from 8,000"]), company: { kind, before }, alone: 40 };
      if (kind !== "app" || before) STYLES[`${which}: presses the first answer on everything it can pay for, up to four`] = { ...style(FIRST), company: { kind, before } };
    }
  }
  STYLES["app, insured from day 1: patient, up to four, agents from 8,000"] = { ...style(CAREFUL["patient, up to four, agents from 8,000"]), insure: () => true };
}

// What draft 36 brought: every surprise dared, or none, by careful crews; and a third company whose founder has a fortune to put in.
if (SURPRISES_KNOWN) {
  for (const kind of ["app", "bank", "games", "office"]) {
    for (const [name, how] of Object.entries(CAREFUL)) {
      STYLES[`${kind}, every surprise dared: ${name}`] = { ...style({ ...how, surprises: "first" }), company: { kind } };
      STYLES[`${kind}, no surprise dared: ${name}`] = { ...style({ ...how, surprises: "careful" }), company: { kind } };
      STYLES[`${kind}, the third company, with a fortune: ${name}`] = { ...style(how), company: { kind, before: 2, fortune: 50000 } };
    }
    STYLES[`${kind}, the third company, with a fortune: presses the first answer on everything it can pay for, up to four`] = { ...style(FIRST), company: { kind, before: 2, fortune: 50000 } };
  }
}

// What draft 37 brought: the same good managers in a second, a third and a fourth company with a fortune, who read the cards that
// can go wrong, or press the first answer on them, or the second.
if (TOLL_KNOWN) {
  const READS = { "reads the cards": {}, "always the first answer": { offers: "yes", surprises: "first" }, "always the second answer": { offers: "no", surprises: "careful" } };
  for (const kind of ["app", "bank", "games", "office"]) {
    for (const [before, which] of [[1, "second"], [2, "third"], [3, "fourth"]]) {
      for (const [name, how] of Object.entries(CAREFUL)) {
        for (const [reads, says] of Object.entries(READS)) {
          STYLES[`${kind}, the ${which} company, with a fortune, ${reads}: ${name}`] = { ...style({ ...how, ...says }), company: { kind, before, fortune: 50000 } };
        }
      }
    }
  }
}

// What draft 38 brought: the other three choices about the AI, by the crews that have agents, and a rival whose second offer is taken.
if (SPEND_KNOWN) {
  const AGENTS = Object.entries(CAREFUL).filter(([, how]) => how.agents);
  for (const kind of ["app", "bank", "games", "office"]) {
    for (const before of [0, 2]) {
      const which = before ? `${kind}, the third company` : kind;
      const company = { kind, before, fortune: before ? 50000 : 0 };
      for (const [name, how] of AGENTS) {
        for (const [spend, words] of [["best", "the best AI, no limit"], ["capped", "the best AI, a limit on each job"], ["by_job", "the AI picked by the job"], ["cheap", "the cheap AI"]]) {
          STYLES[`${which}, ${words}: ${name}`] = { ...style({ ...how, spend }), company };
        }
        STYLES[`${which}, takes the rival's second offer: ${name}`] = { ...style({ ...how, moments: { buyout: "sell-again" } }), company };
      }
    }
  }
}

function playOne(seed, { answer, settings, allows = () => null, put, seek, lure, inOrder, company = {}, insure = () => false, alone = 0 }) {
  const game = newGame(seed);
  if (KINDS_KNOWN) {
    game.company = { kind: company.kind ?? "app", before: company.before ?? 0, fortune: company.fortune ?? 0, paid: 0 };
    game.cash += company.stake ?? 0;
  }
  if (COVER_KNOWN) game.cover = { on: false, claims: 0 };
  if (SURPRISES_KNOWN) {
    game.surprises = { rest: 0, last: null, tonight: null };
    game.rescue = true;
  }
  if (TOLL_KNOWN) game.toll = { breach: 0, wrong: 0, promised: 0 };
  if (SPEND_KNOWN) game.spend = structuredClone(FRESH.spend);
  if (FRESH.spread) game.spread = true;
  if (BAG_KNOWN) {
    game.surprises = structuredClone(FRESH.surprises);
    game.moments = structuredClone(FRESH.moments);
  }
  if (cashArg !== undefined) game.cash = Number(cashArg);
  if (usersArg !== undefined) game.users = Number(usersArg);
  const m = {
    hours: 0, over: 0, cash: 0, lowest: game.cash, shipped: 0, income: 0, arrived: 0, turned: 0, outages: 0,
    opened: 0, complaints: 0, incidentHours: 0, mended: 0, queueSum: 0, queueMax: 0, reviewSum: 0, idle: 0,
    staffHours: 0, left: 0, dark: 0, lit: 0, bestDark: 0, staff: 0, pieces: 0, servers: 0, lowMorale: 0,
    wages: 0, upkeep: 0, serverBill: 0, faultsFound: 0, moves: 0, repSum: 0, repEnd: 0, agents: 0, people: 0, driftSum: 0, driftEnd: 0, tidied: 0, chores: 0, cleared: 0, usersEnd: 0, usersMax: 0, subs: 0,
    touched: 0, agentsDay: 0, botDay: 0, darkFocusHours: 0, levelEnd: 0, leadDay: 0, trained: 0, ciCost: 0, flaky: 0, woken: 0,
    burnt: 0, held: 0, runaways: 0, ideas: 0, posts: 0, acted: 0, worked: 0, behindDays: 0, behindEnd: 0, hireDay: 0, offerDay: 0, fourDay: 0, trainDay: 0, builderDay: 0, harnessSum: 0, agentHours: 0,
    gaveTimes: 0, gave: 0, sorted: 0, retired: 0, offTimes: 0, swapped: 0, swappedBadly: 0, tried: 0, offHours: 0,
    asked: 0, askedUsers: 0, improvedStay: 0, improvedGo: 0, cameBack: 0, awayHours: 0, hitBack: 0, feudHours: 0,
    sold: 0, price: 0, handed: 0, buyouts: 0, bosses: 0, visits: 0, fooled: 0, poached: 0, letters: 0, tipHours: 0,
    premiums: 0, paidOut: 0, notPaid: 0, damage: 0, coveredHours: 0, knocks: 0, clicked: 0, small: 0, sprung: 0, dared: 0, landedWell: 0, cameOfUsers: 0, cameOfCash: 0, forms: 0, rescued: 0, wrong: 0, wrongCash: 0, tollBreach: 0, tollPromised: 0, asks: 0, bad: 0, changes: 0, carried: 0, fell: 0, trials: 0, dearHours: 0,
    happened: 0, happenedWell: 0, echoes: 0, echoCash: 0, echoUsers: 0, bids: 0, putDown: 0, looked: 0, lastBid: null,
    tricks: 0, came: 0, went: 0, firstScare: 0, firstBreach: 0, adverts: 0, quietDesk: 0, saysTwice: 0, lastSays: "", won: 0, lost: 0, breaches: 0, bills: 0, scares: 0, wiped: 0, recovered: 0, breachHours: 0, cloudDays: 0, supplierDays: 0, patched: 0, bustInBreach: 0, lateOver: 0,
  };
  while (game.status === "playing" && m.hours < HOURS) {
    const spent = { hired: 0, added: 0, cash: 0, kinds: new Set() };
    const moves = [];
    const want = settings(game);
    const now = game.tokens;
    if (now && agentsOn(game) > 0 && (now.model !== want.model || now.pace !== want.pace || now.budget !== want.budget)) {
      moves.push({ do: "tokens", ...want });
    }
    const may = allows(game);
    if (game.spend && may !== null && game.spend.choice !== may) moves.push({ do: "spend", choice: may });
    // From day `alone` on, once there are agents, the founder lets everybody else go, hires nobody and minds the agents.
    const empty = alone > 0 && game.hour >= alone * 8 && agentsOn(game) > 0;
    const founder = game.staff.find((s) => s.kind === "founder");
    if (empty) {
      for (const s of game.staff) if (s.kind === "senior" || s.kind === "junior") moves.push({ do: "fire", staff: s.id });
      if (game.hiring !== "nobody") moves.push({ do: "hiring", want: "nobody" });
      if (game.factory.includes("ai_agents") && founder.level >= 2 && founder.on !== "agents") moves.push({ do: "put", staff: founder.id, on: "agents" });
    } else {
      const who = put(game);
      if (who) moves.push(who);
      const looking = seek(game);
      if (looking) moves.push(looking);
    }
    // The founder's money goes in first: until then there is nothing in the bank for any other answer.
    for (const card of inOrder(open(game)).sort((a, b) => (b.kind === "rescue" ? 1 : 0) - (a.kind === "rescue" ? 1 : 0))) {
      const option = answer(game, card, spent);
      if (option === null || moves.length === 20 || (empty && (option === "hire" || (card.staff ?? founder.id) !== founder.id))) continue;
      moves.push({ do: "answer", card: card.id, option });
      // A job shipped by a move is not news, so its pay is counted here.
      if (option === "train") m.trained += 1;
      if (option === "act") m.acted += 1;
      if (option === "put_in") m.rescued += 1;
      if (option === "ship") m.income += game.jobs.find((j) => j.id === card.job)?.pay ?? 0;
    }
    if (game.cover && game.cover.on !== insure(game) && moves.length < 20) moves.push({ do: "insure", want: insure(game) });
    const start = moves.length < 20 ? lure(game, spent, m.tricks) : null;
    if (start) {
      moves.push(start);
      m.tricks += 1;
    }
    if (game.bots?.model?.left === 0) m.offHours += 1;
    if (game.diy?.away) m.awayHours += 1;
    if (game.feud > 0) m.feudHours += 1;
    if (game.tip > 0) m.tipHours += 1;
    if (game.offers?.trial === 0) m.dearHours += 1;
    const bid = game.moments?.last != null ? open(game).find((c) => c.kind === "buyout") : undefined;
    if (bid && bid.id !== m.lastBid) {
      m.bids += 1;
      m.lastBid = bid.id;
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
      else if (n.what === "tokens") {
        m.burnt += n.cost;
        m.held += n.held;
      }
      else if (n.what === "runaway") m.runaways += 1;
      else if (n.what === "breach") {
        m.breaches += 1;
        m.firstBreach ||= Math.ceil(m.hours / 8);
        m.wiped += n.wiped ? 1 : 0;
        m.damage += n.damage ?? 100;
      }
      else if (n.what === "bill") m.bills += n.cost;
      else if (n.what === "premium") m.premiums += n.cost;
      else if (n.what === "insurer") m[n.pays ? "paidOut" : "notPaid"] += 1;
      else if (n.what === "knock") m.knocks += 1;
      else if (n.what === "came_of") {
        m.sprung += 1;
        m.dared += n.dared ? 1 : 0;
        m.landedWell += n.dared && n.well ? 1 : 0;
        m.cameOfUsers += n.users;
        m.cameOfCash += n.cash;
      } else if (n.what === "wrong") {
        m.wrong += 1;
        m.wrongCash -= Math.min(0, n.cash);
      } else if (n.what === "filled") {
        m.forms += 1;
        m.income += n.pay;
      }
      else if (n.what === "happened") {
        m.happened += 1;
        m.happenedWell += n.well ? 1 : 0;
      } else if (n.what === "echo") {
        m.echoes += 1;
        m.echoCash += n.cash;
        m.echoUsers += n.users;
      } else if (n.what === "put_down") m.putDown += 1;
      else if (n.what === "looked_into") m.looked += 1;
      else if (n.what === "clicked") m.clicked += 1;
      else if (n.what === "small_change") m.small += 1;
      else if (n.what === "scare") {
        m.scares += 1;
        m.firstScare ||= Math.ceil(m.hours / 8);
      } else if (n.what === "advert") m.adverts += n.cost;
      else if (n.what === "gave_away") {
        m.gaveTimes += 1;
        m.gave += n.cost;
      } else if (n.what === "sorted_out") m.sorted += 1;
      else if (n.what === "retiring") m.retired += 1;
      else if (n.what === "model_off") m.offTimes += 1;
      else if (n.what === "tried") m.tried += 1;
      else if (n.what === "swapped") {
        m.swapped += 1;
        m.swappedBadly += n.worse ? 1 : 0;
      } else if (n.what === "diy_asked") {
        m.asked += 1;
        m.askedUsers += n.users;
      } else if (n.what === "improved") {
        if (n.stayed) m.improvedStay += 1;
        else m.improvedGo += 1;
      } else if (n.what === "came_back") m.cameBack += n.users;
      else if (n.what === "hit_back") m.hitBack += 1;
      else if (n.what === "sold") {
        m.sold = 1;
        m.price = n.price;
      } else if (n.what === "won") m.handed = 1;
      else if (n.what === "did") {
        m.asks += 1;
        m.bad += BAD_ASKS.includes(n.wants) ? 1 : 0;
      } else if (n.what === "changed") m.changes += 1;
      else if (n.what === "famous") {
        m.carried += n.held ? 1 : 0;
        m.fell += n.held ? 0 : 1;
      } else if (n.what === "trial_over") m.trials += 1;
      else if (n.what === "visited") m.fooled += n.worked ? 1 : 0;
      else if (n.what === "came") m.came += n.users;
      else if (n.what === "trick_over") m.went += n.users;
      else if (n.what === "order_won") m.won += 1;
      else if (n.what === "order_lost") m.lost += 1;
      else if (n.what === "recovered") m.recovered += 1;
      else if (n.what === "cloud_down") m.cloudDays += n.days;
      else if (n.what === "supplier_down") m.supplierDays += 1;
      else if (n.what === "patched") m.patched += 1;
      else if (n.what === "idea") m.ideas += 1;
      else if (n.what === "post") {
        m.posts += 1;
        const kind = n.says.startsWith("rival") ? "rival" : n.says;
        m.saysTwice += kind === m.lastSays ? 1 : 0;
        m.lastSays = kind;
      }
      else if (n.what === "followed") m.worked += n.worked ? 1 : 0;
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
    // The rival ships after the day's users have come and gone, so what they felt is what stood before its day.
    if (m.hours % 8 === 0 && (game.behind ?? 0) - (2 + Math.floor(m.hours / 8 / 15)) >= 5) m.behindDays += 1;
    if (!m.hireDay && game.staff.some((s) => s.kind !== "founder" && s.kind !== "agent")) m.hireDay = Math.ceil(m.hours / 8);
    if (!m.offerDay && open(game).some((c) => c.kind === "factory")) m.offerDay = Math.ceil(m.hours / 8);
    if (!m.trainDay && open(game).some((c) => c.kind === "train")) m.trainDay = Math.ceil(m.hours / 8);
    if (!m.builderDay && game.staff.some((s) => s.on === "agents")) m.builderDay = Math.ceil(m.hours / 8);
    if (agentsOn(game) > 0) {
      m.agentHours += 1;
      m.harnessSum += game.harness ?? 0;
    }
    if (!m.fourDay && game.factory.length >= 4) m.fourDay = Math.ceil(m.hours / 8);
    if (game.trouble?.breach) m.breachHours += 1;
    if (game.cover?.on) m.coveredHours += 1;
    if (game.focus === "lights_out") m.darkFocusHours += 1;
    if (!m.agentsDay && game.staff.some((s) => s.kind === "agent")) m.agentsDay = Math.ceil(m.hours / 8);
    if (!m.botDay && game.factory.includes("reading_bot")) m.botDay = Math.ceil(m.hours / 8);
    if (!m.leadDay && game.staff.some((s) => (s.kind === "senior" || s.kind === "founder") && s.level === 3)) m.leadDay = Math.ceil(m.hours / 8);
    m.lowest = Math.min(m.lowest, game.cash);
    m.repSum += game.reputation ?? 0;
    m.driftSum += game.drift ?? 0;
    m.usersMax = Math.max(m.usersMax, game.users ?? 0);
  }
  m.over = game.status === "over" ? 1 : 0;
  m.tollBreach = game.toll?.breach ?? 0;
  m.tollPromised = game.toll?.promised ?? 0;
  const seen = game.moments?.seen ?? [];
  m.buyouts = seen.includes("buyout") ? 1 : 0;
  m.bosses = seen.includes("boss") ? 1 : 0;
  m.visits = seen.includes("visit") ? 1 : 0;
  m.poached = seen.includes("poach") ? 1 : 0;
  m.letters = (game.told ?? 0) >= 20 ? 1 : 0;
  m.bustInBreach = m.over && game.trouble?.breach ? 1 : 0;
  m.lateOver = m.over && m.hours > 25 * 8 ? 1 : 0;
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
  m.behindEnd = game.behind ?? 0;
  const ppl = game.staff.filter((s) => s.kind !== "agent");
  m.levelEnd = ppl.length ? ppl.reduce((a, s) => a + (s.level ?? 0), 0) / ppl.length : 0;
  return m;
}

const mean = (xs) => xs.reduce((a, b) => a + b, 0) / xs.length;
const sorted = (xs) => [...xs].sort((a, b) => a - b);
const at = (xs, q) => sorted(xs)[Math.min(xs.length - 1, Math.floor(q * xs.length))];
const r = (x) => Math.round(x * 10) / 10;

const report = {};
// `PART=2/4` plays the second of every four styles, so that four runs side by side play them all.
const [part, parts] = (process.env.PART ?? "1/1").split("/").map(Number);
for (const [name, answer] of Object.entries(STYLES).filter((_, i) => i % parts === part - 1)) {
  const games = [];
  for (let seed = 1; seed <= SEEDS; seed += 1) games.push(playOne(seed, answer));
  const col = (k) => games.map((g) => g[k]);
  report[name] = {
    "games over before the end, of 100": r(mean(col("over")) * 100),
    "games over after day 25, and with a breach open, of 100": [r(mean(col("lateOver")) * 100), r(mean(col("bustInBreach")) * 100)],
    "breaches, scares, data wiped, breaches mended, patches done, mean": [r(mean(col("breaches"))), r(mean(col("scares"))), r(mean(col("wiped"))), r(mean(col("recovered"))), r(mean(col("patched")))],
    "first security incident, first breach, middle day of the games that had one, and tenth and ninetieth for the breach": [
      ...["firstScare", "firstBreach"].map((k) => at(col(k).filter((d) => d > 0).concat(col(k).some((d) => d > 0) ? [] : [0]), 0.5)),
      ...[0.1, 0.9].map((q) => at(col("firstBreach").filter((d) => d > 0).concat(col("firstBreach").some((d) => d > 0) ? [] : [0]), q)),
    ],
    "paid for adverts, big orders won by a reading and lost, posts of the same kind twice running, mean": [r(mean(col("adverts"))), r(mean(col("won"))), r(mean(col("lost"))), r(mean(col("saysTwice")))],
    "times agents gave money away, dollars given away, promises a person sorted out, mean": [r(mean(col("gaveTimes"))), r(mean(col("gave"))), r(mean(col("sorted")))],
    "models retired, tried first, swapped untried, of those badly, times the agents stopped, hours they stood still, mean": [r(mean(col("retired"))), r(mean(col("tried"))), r(mean(col("swapped"))), r(mean(col("swappedBadly"))), r(mean(col("offTimes"))), r(mean(col("offHours")))],
    "times customers said they would make their own, how many, kept by what was built, lost all the same, users who came back, days somebody was away, mean": [r(mean(col("asked"))), r(mean(col("askedUsers"))), r(mean(col("improvedStay"))), r(mean(col("improvedGo"))), r(mean(col("cameBack"))), r(mean(col("awayHours")) / 8)],
    "times the rival hit back, days it undercut, mean": [r(mean(col("hitBack"))), r(mean(col("feudHours")) / 8)],
    "games, of 100, where the rival offered to buy, the agents chose a boss, a customer visited, the best person was asked away, the agents let the founder go": ["buyouts", "bosses", "visits", "poached", "letters"].map((k) => r(100 * mean(col(k)))),
    "games sold and games won, of 100, the price of those sold, middle, and visits that the actors carried off, of 100": [r(100 * mean(col("sold"))), r(100 * mean(col("handed"))), at(col("price").filter((x) => x > 0).concat(col("price").some((x) => x > 0) ? [] : [0]), 0.5), r(100 * mean(col("fooled")))],
    "things agents were allowed, of those bad, changes built for a big customer, famous posts the servers carried and did not, free AI that ran out, days at double price, mean": [...["asks", "bad", "changes", "carried", "fell", "trials"].map((x) => r(mean(col(x)))), r(mean(col("dearHours")) / 8)],
    "days the ways of winning customers were open, mean": r(mean(col("tipHours")) / 8),
    "ways of winning customers started, users they brought, users who left when an offer ended, mean": [r(mean(col("tricks"))), r(mean(col("came"))), r(mean(col("went")))],
    "times the door held, times somebody clicked the link, small changes for nothing, mean": [r(mean(col("knocks"))), r(mean(col("clicked"))), r(mean(col("small")))],
    "surprises, of those dared, of those that went well, users and cash they changed, forms filled in, mean": [...["sprung", "dared", "landedWell", "cameOfUsers", "cameOfCash", "forms"].map((x) => r(mean(col(x))))],
    "things that just happened, of those that went well, things that came back, users and cash those changed, jobs put down at the limit, agents looked into, times the rival asked again, mean": ["happened", "happenedWell", "echoes", "echoUsers", "echoCash", "putDown", "looked", "bids"].map((x) => r(mean(col(x)))),
    "games where the founder put money in, of 100, and of those still going at the end, of 100": [r(100 * mean(games.map((g) => (g.rescued > 0 ? 1 : 0)))), r((100 * games.filter((g) => g.rescued > 0 && !g.over).length) / Math.max(1, games.filter((g) => g.rescued > 0).length))],
    "answers that went wrong, what they cost, what thieves cost, what promises cost, mean": ["wrong", "wrongCash", "tollBreach", "tollPromised"].map((x) => r(mean(col(x)))),
    "how much harm a breach did, of 100, mean; days insured, what the insurance cost, breaches it paid for and would not, mean": [r(col("damage").reduce((x, y) => x + y, 0) / Math.max(1, col("breaches").reduce((x, y) => x + y, 0))), r(mean(col("coveredHours")) / 8), r(mean(col("premiums"))), r(mean(col("paidOut"))), r(mean(col("notPaid")))],
    "billed for breaches, mean": r(mean(col("bills"))),
    "days with a breach open, with the cloud down, with the agents' supplier down, mean": [r(mean(col("breachHours")) / 8), r(mean(col("cloudDays"))), r(mean(col("supplierDays")))],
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
    "tokens: money burnt a day, mean; hours held, mean; runaway days, mean; ideas started, mean": [r(mean(games.map((g) => (8 * g.burnt) / g.hours))), r(mean(col("held"))), r(mean(col("runaways"))), r(mean(col("ideas")))],
    "posts, acted on, worked, mean": [r(mean(col("posts"))), r(mean(col("acted"))), r(mean(col("worked")))],
    "days the users found it 5 or more behind the rival, of 100; behind at the end, middle": [r(mean(games.map((g) => (800 * g.behindDays) / g.hours))), at(col("behindEnd"), 0.5)],
    "day of the first hire, of the first factory card and of the fourth piece built, middle of those that had one": ["hireDay", "offerDay", "fourDay"].map((k) => at(col(k).filter((d) => d > 0).concat(games.some((g) => g[k]) ? [] : [0]), 0.5)),
    "day of the first train card and of the first agent builder, middle of those that had one; the harness while there are agents, mean": [...["trainDay", "builderDay"].map((k) => at(col(k).filter((d) => d > 0).concat(games.some((g) => g[k]) ? [] : [0]), 0.5)), r(mean(games.map((g) => g.harnessSum / Math.max(1, g.agentHours))))],
    "people woken on call, mean": r(mean(col("woken"))),
    "levels trained, mean; people's level at the end, mean; first day with a lead, middle of those that had one": [r(mean(col("trained"))), r(mean(col("levelEnd"))), at(col("leadDay").filter((d) => d > 0).concat([0]), 0.5)],
    "reputation: mean over the game, and at the end tenth, middle, ninetieth": [r(mean(games.map((g) => g.repSum / g.hours))), at(col("repEnd"), 0.1), at(col("repEnd"), 0.5), at(col("repEnd"), 0.9)],
  };
}
process.stdout.write(`${JSON.stringify({ seeds: SEEDS, days: DAYS, styles: report }, null, 1)}\n`);
