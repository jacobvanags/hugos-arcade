// Saves contain plain data only. Rolls are keyed by world and occurrence so
// opening a panel, reloading or settling another world never rerolls a choice.
const clamp = (n, low = 0, high = 100) => Math.max(low, Math.min(high, n));
const signed = n => n > 0 ? `+${n}` : String(n);
function roll(state, world, n) {
  let x = (state.seed ?? 0) ^ Math.imul(world + 1, 374761393) ^ Math.imul(n + 1, 668265263);
  x = Math.imul(x ^ (x >>> 13), 1274126177);
  return (x ^ (x >>> 16)) >>> 0;
}

const first = 'Ada Bao Cleo Davi Emi Finn Gia Hana Ivo Juno Kai Luz Milo Noor Oona Pip Remy Sol Tala Uma Vic Wen Yara Zed'.split(' ');
const last = 'Reef Sato Okafor Vega Kim Lin Fox Silva Park Khan Bell Roy Ruiz Ali Moon Hart Das Vale Moss Day Song Wells'.split(' ');
const traits = ['Curious', 'Caring', 'Daring', 'Playful', 'Inventive', 'Green thumb'];
const wishes = [
  ['a rooftop telescope', 'alloy', 3], ['a soup night', 'food', 4],
  ['a rescue drill', 'water', 3], ['a duck race', 'credits', 5],
  ['an arcade cabinet', 'alloy', 4], ['a tiny orchard', 'water', 4],
];
const occupations = {
  hub: 'Pilot', mine: 'Miner', solar: 'Electrician', pump: 'Ice diver', farm: 'Farmer',
  park: 'Gardener', port: 'Shipwright', school: 'Teacher', lab: 'Researcher',
  hospital: 'Medic', police: 'Marshal', shield: 'Shield tech', dyson: 'Sun wrangler',
};

export function syncResidents(state, c, i) {
  c.residents ??= [];
  c.nextResident ??= c.residents.length;
  const people = c.residents;
  if (people.length > c.people) people.length = c.people;
  while (people.length < c.people) {
    const serial = c.nextResident++, r = roll(state, i, serial);
    const slot = people.length % 4, family = people[people.length - slot];
    const child = slot === 3 && family.age >= 18 && people.at(-2).age >= 18;
    const surname = family?.surname ?? last[roll(state, i, Math.floor(serial / 4)) % last.length];
    const given = first[(serial + roll(state, i, 0)) % first.length];
    people.push({
      id: `${i}:${serial}`, name: `${given} ${surname}`, surname,
      age: child ? 5 + r % 12 : 32 + r % 22, arrived: state.sol,
      trait: traits[r % traits.length], parents: child ? [family.id, people.at(-2).id] : [],
      health: 95, education: child ? 15 : 50 + r % 36, happiness: 70, safety: 90,
      home: -1, work: -1, job: 'Seeking work',
    });
    if (slot === 1 && family.age >= 18 && !family.partner) {
      family.partner = people.at(-1).id;
      people.at(-1).partner = family.id;
    }
  }
  // Passenger manifests carry identities. Never pair strangers simply because
  // a family moved and the occupants of two array slots changed.
  const local = new Map(people.map(p => [p.id, p]));
  for (const p of people) p.children = [];
  for (const p of people) {
    for (const id of p.parents) local.get(id)?.children.push(p.id);
  }
  if (c.pet && !people.some(p => p.id === c.pet.owner)) c.pet.owner = people[0]?.id ?? null;
  if (c.request && !people.some(p => p.id === c.request.by)) c.request = null;
  if (!c.request && people.length && state.sol >= (c.requestAfter ?? 0)) {
    const p = people[roll(state, i, state.sol) % people.length];
    c.request = { by: p.id, sol: state.sol };
  }
}

// The industry forecast counts civilian jobs, not the lander's three crew.
const crew = c => c.sites?.includes('hub') ? 3 : 0;
function assign(c, buildings = {}, stats = {}) {
  const beds = [], jobs = [], hub = c.sites.indexOf('hub');
  c.sites.forEach((kind, tile) => {
    if (!kind) return;
    const b = buildings[kind], level = c.levels?.[tile] ?? 1;
    const count = kind === 'hub' && c.phase ? 0 : b?.beds ?? (kind === 'hub' ? 4 : kind === 'home' ? 8 : 0);
    for (let j = 0; j < count * level; j++) beds.push(tile);
    if (kind === 'hub' || kind === 'home' || b?.group === 'Housing') return;
    const slots = b?.jobs ?? (b?.group === 'Factories' ? 4 : 2);
    for (let j = 0; j < slots * level; j++) jobs.push(tile);
  });
  // Road bonuses extend housing; inactive factories can reduce vacancies.
  const home = beds.find(tile => tile !== hub) ?? hub;
  while (beds.length < Math.min(c.people, stats.beds)) beds.push(home);
  jobs.length = Math.min(jobs.length, stats.jobs ?? jobs.length);
  if (hub >= 0) jobs.push(hub, hub, hub);
  let worker = 0;
  c.residents.forEach((p, index) => {
    p.home = beds[index] ?? -1;
    p.work = p.age >= 18 ? jobs[worker++] ?? -1 : -1;
    const kind = c.sites[p.work];
    p.job = p.age < 18 ? 'Student' : p.work < 0 ? 'Seeking work'
      : kind === 'hub' ? ['Pilot', 'Navigator', 'Engineer'][(worker - 1) % 3]
      : occupations[kind] ?? `${buildings[kind]?.name ?? 'Site'} tech`;
  });
}

export function initSociety(state) {
  state.event ??= null;
  state.marketShift ??= 0;
  state.science ??= 0;
  state.colonies.forEach((c, i) => {
    if (!c) return;
    c.reputation ??= 0;
    c.mood ??= 0;
    const changed = c.residents?.length !== c.people;
    syncResidents(state, c, i);
    if (changed) assign(c);
    if (c.discovered) c.discovery ??= {};
  });
}

// Forecast calls this before immigration. Do not mutate the colony here.
export function wellBeing(c, stats) {
  const people = c.residents ?? [], n = Math.max(1, c.people);
  let adults = 0, health = 0, education = 0;
  for (const p of people) {
    if (p.age >= 18) adults++;
    health += p.health;
    education += p.education;
  }
  if (!people.length) adults = n - Math.floor(n / 4);
  const employed = Math.min(adults, (stats.jobs ?? 0) + crew(c));
  const employment = Math.round(100 * employed / Math.max(1, adults));
  const coverage = value => stats.power < 0 ? 0 : clamp((value ?? 0) * 3 / n, 0, 1);
  const care = coverage(stats.health), school = coverage(stats.education), patrol = coverage(stats.safety);
  const strain = clamp(Math.ceil((n - 12) / 6), 0, 5);
  const safety = clamp(Math.round(90 - strain * 7 + patrol * 30 - (stats.power < 0 ? 20 : 0)));
  health = people.length ? Math.round(health / people.length) : 95;
  education = clamp(Math.round((people.length ? education / people.length : 60) + school * 15));
  const reputation = c.reputation ?? 0;
  const services = Math.round(4 * (care + school + patrol));
  // Frontier crews keep the original lander/garden balance. Big towns need
  // jobs and services; injuries and short-lived incident effects hit any crew.
  const town = strain > 0 || services > 0;
  const jobs = strain ? Math.round((employment - 70) / 10) : 0;
  const illness = Math.ceil(Math.max(0, 85 - health) / 3);
  const morale = (c.mood ?? 0) - illness + (town
    ? services + jobs - 3 * strain + Math.trunc(reputation / 3) + (c.pet ? 3 : 0) : 0);
  const growth = illness > 4 || morale <= -12 ? -1 : !town ? 0
    : clamp(Math.trunc((morale + reputation) / 10), -1, 3) || 0;
  return { morale, growth, health, education, safety, employment, employed, adults, care, school };
}

// Flora, fauna and a clue left inside the local wreck.
const signals = [
  ['Moonmint', 'Puddle duck', 'Pip', 'A cheese flag marks the high score: HUGO.'],
  ['Ember pear', 'Kiln fox', 'Toast', 'The black box is a tiny working arcade.'],
  ['Glass kelp', 'Snow ray', 'Flake', 'A frozen voice says “Hello, Hugo!”'],
  ['Chime fern', 'Bell snail', 'Ding', 'A snail trail spells INSERT CHEESE.'],
  ['Rain coral', 'Cloud carp', 'Nimbus', 'A duck in a spacesuit signed the log.'],
  ['Velvet reed', 'Dust bunny', 'Tuft', 'A joystick steers a planet-sized crane.'],
  ['Prism moss', 'Lantern bat', 'Blink', 'A map points to the lost cheddar moon.'],
  ['Sail lily', 'Kite squid', 'Gust', 'The captain’s chair squeaks in duck code.'],
  ['Spark vine', 'Volt gecko', 'Zip', 'A tiny race car loops the engine ring.'],
  ['Night bloom', 'Echo lynx', 'Loop', 'The radio plays Hugo’s victory tune.'],
  ['Honey pine', 'Ring bee', 'Fizz', 'The escape pod is a cheese wheel.'],
  ['Orbit plum', 'Star otter', 'Skip', 'A gold duck holds the last arcade token.'],
];

export function scanSignal(state, worlds) {
  const i = state.active, c = state.colonies[i];
  if (!c || c.discovered || state.event) return 'No new signal.';
  c.discovered = true;
  c.discovery = {};
  state.credits += 8;
  state.news = `${worlds[i].name}: ${signals[i % signals.length][3]} +8 credits. See Journal.`;
  return null;
}

// Each option describes both the button and the transaction. At least one
// incident response is always possible, even with an empty treasury.
function option(key, title, delta, note = '') {
  const changes = Object.entries(delta).map(([name, n]) => `${signed(n)} ${name}`);
  return { key, title, delta, detail: [...changes, note].filter(Boolean).join(' · ') };
}

function projects(state, c, i) {
  const d = c.discovery, [plant, creature, pet] = signals[i % signals.length], list = [];
  if (!c.pet && c.residents.length) {
    list.push(option('adopt', `Adopt ${pet} the ${creature}`, { food: -2 }, 'Finds alloy every 5 sols'));
  }
  if (!d.grow) list.push(option('grow', `Cultivate ${plant}`, { water: -3, science: 2 }, 'Harvest 4 food every 5 sols'));
  if (!d.wreck) {
    list.push(option('restore', 'Restore derelict fabricator', { alloy: -3, science: 5 }, 'Prints 1 chip every 5 sols'));
    list.push(option('sell', 'Sell the wreck instead', { credits: 14, science: 2 }, 'Lose the fabricator'));
  }
  if (!d.decode) {
    list.push(option('decode', 'Decode the singing ruins', { science: -(4 - (state.tech?.biology ?? 0)) }, 'Open a channel to the Choir'));
  } else if (!d.treaty) {
    list.push(option('garden', 'Choir: share a seed bank', { food: -5, reputation: 6 }, 'Earn 2 science every 5 sols'));
    list.push(option('trade', 'Choir: lease the relay', { reputation: -2, credits: 8 }, 'Earn 5 credits every 5 sols'));
  }
  return list;
}

function requestOption(p) {
  const [wish, good, count] = wishes[traits.indexOf(p.trait)];
  return option('grant', `Fund ${wish}`, { [good]: -count, reputation: 3, science: 1 }, `For ${p.name}`);
}

const incidents = [
  ['SOS: a lifeboat is losing air', [
    option('tow', 'Tow the crew to safety', { credits: -8, reputation: 6, science: 3 }),
    option('relay', 'Relay coordinates to a tug', { reputation: -2, credits: 4 }),
  ]],
  ['A meteor split the water tanks', [
    option('patch', 'Patch the breach', { alloy: -5, reputation: 3 }),
    option('ration', 'Ration the emergency supply', { mood: -8, health: -6 }),
  ]],
  ['Spore fever in the airlocks', [
    option('cure', 'Fly in antitoxin', { credits: -10, health: 8, reputation: 2 }),
    option('isolate', 'Study the spores in quarantine', { health: -24, science: 5 }),
  ]],
  ['Freighters threaten a strike', [
    option('subsidy', 'Subsidize local cargo', { credits: -6, market: -2 }, 'Cheaper trade for 6 sols'),
    option('tariff', 'Auction the docking slots', { reputation: -3, market: 2, credits: 6 }, 'Prices rise for 6 sols'),
  ]],
  ['A solar storm blinds the pilots', [
    option('beacon', 'Launch guide beacons', { alloy: -4, reputation: 4, science: 2 }),
    option('close', 'Close the port for repairs', { mood: -10, reputation: -2 }),
  ]],
  ['Ducklings took over the lab', [
    option('race', 'Host Hugo’s zero-G duck derby', { food: -5, mood: 8, reputation: 3 }),
    option('study', 'Teach them to play the arcade', { science: 4, mood: -3 }, 'They keep beating us!'),
  ]],
  ['A quake buckled the transit tunnels', [
    option('brace', 'Brace the tunnel walls', { steel: -3, reputation: 5 }),
    option('detour', 'Divert crews over the ridge', { mood: -8, health: -4 }),
  ]],
  ['Ash from an eruption blocks the sun', [
    option('filters', 'Run emergency air filters', { oxygen: -4, health: 6 }),
    option('shelter', 'Move residents underground', { health: -10, science: 3 }),
  ]],
  ['Crop blight in the greenhouses', [
    option('replant', 'Seed resistant crops', { water: -5, reputation: 3, food: 6 }),
    option('burn', 'Quarantine the harvest', { mood: -10, science: 2 }),
  ]],
  ['A comet exposes a crystal reef', [
    option('extract', 'Send a mining crew', { fuel: -3, crystal: 12 }),
    option('record', 'Publish a geological survey', { science: 6, reputation: 1 }),
  ]],
];

function responses(event) {
  return incidents[event.kind][1].map(item => {
    if (!event.protected || !(item.delta.health < 0 || item.delta.mood < 0)) return item;
    const delta = { ...item.delta };
    for (const key of ['health', 'mood']) if (delta[key] < 0) delta[key] /= 2;
    return option(item.key, item.title, delta, 'Local crews halve damage');
  });
}

function updateResidents(state, c, stats) {
  const { care, school, safety } = wellBeing(c, stats);
  const hasPark = c.sites.includes('park');
  for (const p of c.residents) {
    p.health = clamp(p.health + (stats.problem ? -4 : 1) + Math.round(3 * care));
    p.education = clamp(p.education + Math.round(school * (p.age < 18 ? 3 : 1)));
    p.safety = safety;
    const bonus = p.trait === 'Curious' ? school * 5 : p.trait === 'Daring' ? 3
      : p.trait === 'Green thumb' && hasPark ? 5 : 0;
    p.happiness = clamp(Math.round((stats.morale ?? 70) + bonus + (p.health - 95) / 3
      + (c.pet?.owner === p.id ? 10 : 0) + (p.thanksUntil > state.sol ? 12 : 0)
      - (p.age >= 18 && p.work < 0 ? 10 : 0) - (p.home < 0 ? 12 : 0)));
  }
}

function harvest(state, c, name, news) {
  const d = c.discovery;
  if (!d || state.sol % 5) return;
  const gains = {};
  if (c.pet) gains.alloy = 2;
  if (d.grow) gains.food = 4;
  if (d.wreck === 'restore') gains.chips = 1;
  if (d.treaty === 'garden') gains.science = 2;
  if (d.treaty === 'trade') gains.credits = 5;
  if (Object.keys(gains).length) {
    apply(state, c, gains);
    news.push(`${name}: ${option('', '', gains).detail}`);
  }
}

export function advanceSociety(state, worlds, buildings, forecast) {
  if (state.event) return [];
  const news = [], settled = [];
  if (state.marketShift && state.sol >= state.marketUntil) {
    state.marketShift = 0;
    news.push('Cargo prices back to normal');
  }
  state.colonies.forEach((c, i) => {
    if (!c?.people) return;
    settled.push(i);
    const oldRequest = c.request;
    syncResidents(state, c, i);
    for (const p of c.residents) {
      if (state.sol > p.arrived && (state.sol - p.arrived) % 60 === 0) p.age++;
    }
    if (!oldRequest && c.request) news.push(`${worlds[i].name}: new request in People`);
    harvest(state, c, worlds[i].name, news);
    const stats = forecast(c, worlds[i], state);
    assign(c, buildings, stats);
    updateResidents(state, c, stats);
    c.mood -= Math.sign(c.mood) * Math.min(2, Math.abs(c.mood));
  });

  const [start, interval] = state.mode === 'survival' ? [8, 5] : state.mode === 'sandbox' ? [40, 18] : [30, 10];
  const turn = (state.sol - start) / interval;
  if (state.mode !== 'creative' && settled.length && turn >= 0 && Number.isInteger(turn)) {
    const i = settled[roll(state, 0, turn) % settled.length];
    const kind = (turn + roll(state, 0, 0) % incidents.length) % incidents.length;
    const c = state.colonies[i], stats = forecast(c, worlds[i], state);
    const protectedSite = stats.power >= 0 && (kind === 2 ? stats.health > 0 : [1, 4, 6, 7].includes(kind) && stats.safety > 0);
    state.event = { kind, world: i, sol: state.sol, title: incidents[kind][0], protected: protectedSite };
    news.unshift(`${worlds[i].name}: ${state.event.title}`);
  }
  return news;
}

function row(title, detail, action = null) {
  return { title: title.slice(0, 41), detail: detail.slice(0, 77), action };
}
const open = page => ({ type: 'open', page });
const command = (world, op, fields) => ({ type: 'society', world, op, ...fields });
const button = (item, world, op, fields) =>
  row(item.title, item.detail, command(world, op, { key: item.key, ...fields }));

function peoplePanel(state, page, worlds, buildings, forecast) {
  const i = state.active, c = state.colonies[i], people = c.residents;
  const person = id => people.find(p => p.id === id);
  const link = (p, label = '') => row(`${label}${p.name} · ${p.age}`, `${p.job} · ${p.trait} · ${p.happiness}% happy`,
    open({ id: 'people', person: p.id }));
  const request = person(c.request?.by);
  const grant = () => button(requestOption(request), i, 'request', { by: request.id, sol: c.request.sol });
  const p = person(page.person);
  if (p) {
    const site = tile => tile < 0 ? 'None' : `${buildings[c.sites[tile]]?.name ?? 'Site'} #${tile + 1}`;
    const rows = [
      row(`${p.happiness}% happy · ${p.health}% healthy`, `Education ${p.education}% · Safety ${p.safety}% · Arrived sol ${p.arrived}`),
      row(`Home: ${site(p.home)}`, `Work: ${site(p.work)}`),
    ];
    if (request === p) rows.unshift(grant());
    if (c.pet?.owner === p.id) rows.push(row(`Companion: ${c.pet.name}`, 'Visit the field journal', open({ id: 'journal' })));
    if (person(p.partner)) rows.push(link(person(p.partner), 'Partner: '));
    for (const id of p.parents) if (person(id)) rows.push(link(person(id), 'Parent: '));
    for (const id of p.children) rows.push(link(person(id), 'Child: '));
    return { title: p.name, subtitle: `${p.age} · ${p.trait} · ${p.job}`, rows };
  }
  const stats = forecast(c, worlds[i], state), b = wellBeing(c, stats);
  const rows = [
    row(`${b.employed}/${b.adults} adults employed`, `Health ${b.health}% · Education ${b.education}% · Safety ${b.safety}%`),
    row(`Reputation ${signed(c.reputation)}`, `Morale ${signed(b.morale)} · Immigration ${signed(b.growth)}/sol · Add jobs and services`),
  ];
  if (request) rows.unshift(grant());
  return { title: `${worlds[i].name} · People`, subtitle: `${people.length} settlers · Select a name to meet them`,
    rows: rows.concat(people.map(p => link(p))) };
}

function journalPanel(state, worlds, i) {
  const c = state.colonies[i], d = c.discovery, [plant, creature, clueName, clue] = signals[i % signals.length];
  const rows = [];
  if (d) {
    for (const item of projects(state, c, i)) rows.push(button(item, i, 'project'));
    const owner = c.residents.find(p => p.id === c.pet?.owner);
    rows.push(row(`${plant} · ${creature}`, c.pet ? `${clueName} lives with ${owner?.name ?? 'the crew'} · +2 alloy every 5 sols` : `${clueName} is looking for a home.`));
    if (d.grow) rows.push(row(`${plant} nursery`, '+4 food every 5 sols'));
    rows.push(row(d.wreck === 'restore' ? 'Fabricator · +1 chip every 5 sols' : d.wreck ? 'Wreck sold' : 'Derelict log', clue));
    if (d.decode) rows.push(row('Choir: “Your moon is our egg.”', d.treaty === 'garden'
      ? 'Seed pact · +2 science every 5 sols' : d.treaty ? 'Relay pact · +5 credits every 5 sols' : 'Choose one permanent pact.'));
  } else rows.push(row('Uncharted life', 'Scan the ? signal on this world to open the field journal.'));
  state.colonies.forEach((other, index) => {
    if (other?.discovery && index !== i) rows.push(row(worlds[index].name, 'Open field notes and local projects',
      open({ id: 'journal', world: index })));
  });
  return { title: 'Field journal', subtitle: `${worlds[i].name} · ${worlds[i].type}`, rows };
}

export function societyPanel(state, page, worlds, buildings, forecast) {
  if (page.id === 'event' && state.event) {
    const e = state.event;
    return { title: e.title, subtitle: `${worlds[e.world].name} · Time paused · Choose a response`,
      rows: responses(e).map(item => button(item, e.world, 'event', { sol: e.sol })) };
  }
  if (page.id === 'journal') return journalPanel(state, worlds, page.world ?? state.active);
  return peoplePanel(state, page, worlds, buildings, forecast);
}

const account = (state, c, key) => ['credits', 'science'].includes(key) ? state : c;
function apply(state, c, delta) {
  for (const [key, amount] of Object.entries(delta)) {
    if (key === 'market') {
      state.marketShift = amount;
      state.marketUntil = state.sol + 6;
    } else if (key === 'health') {
      for (const p of c.residents) p.health = clamp(p.health + amount);
    } else if (key === 'reputation') {
      c.reputation = clamp(c.reputation + amount, -30, 30);
    } else {
      const target = account(state, c, key);
      target[key] = (target[key] ?? 0) + amount;
    }
  }
}

export function societyAction(state, action, worlds) {
  const { world: i, op, key, sol } = action, c = state.colonies[i];
  if (!Number.isInteger(i) || !c || action.type !== 'society') return 'Choose a settled world.';
  let item, requester;
  if (state.event) {
    if (op !== 'event' || state.event.world !== i || state.event.sol !== sol) return 'Resolve the current incident first.';
    item = responses(state.event).find(o => o.key === key);
  } else if (op === 'request' && c.request && c.request.by === action.by && c.request.sol === sol && key === 'grant') {
    requester = c.residents.find(p => p.id === action.by);
    if (requester) item = requestOption(requester);
  } else if (op === 'project' && c.discovery) {
    item = projects(state, c, i).find(o => o.key === key);
  }
  if (!item) return 'That offer is no longer available.';
  for (const [name, change] of Object.entries(item.delta)) {
    if (change >= 0 || ['mood', 'reputation', 'health', 'market'].includes(name)) continue;
    if ((account(state, c, name)[name] ?? 0) < -change) return `Need ${-change} ${name} on ${worlds[i].name}.`;
  }
  apply(state, c, item.delta);
  if (op === 'event') state.event = null;
  if (op === 'request') {
    requester.thanksUntil = state.sol + 8;
    requester.happiness = clamp(requester.happiness + 12);
    c.request = null;
    c.requestAfter = state.sol + 6;
  }
  if (op === 'project') {
    const d = c.discovery;
    if (key === 'adopt') {
      const owner = c.residents.find(p => p.age < 18) ?? c.residents[0];
      c.pet = { name: signals[i % signals.length][2], owner: owner.id };
    } else if (key === 'restore' || key === 'sell') d.wreck = key;
    else if (key === 'garden' || key === 'trade') d.treaty = key;
    else d[key] = true;
  }
  state.news = `${worlds[i].name}: ${item.title}. ${item.detail}`;
  return null;
}
