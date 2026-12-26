import { spawnSync } from 'node:child_process';
import { readFileSync } from 'node:fs';

const usage = `Usage: node scripts/check-map.mjs [--json]
What a rider would see wrong on the map though every feed answers, now and a day ago, with what came since: vehicles in one
spot, feeds standing still, towns that open on nothing, towns whose map knows no zones, bans to look at and towns empty for
two weeks. It asks Prometheus, over ssh netcup, the questions of the dashboard's panels. Exits 0 whatever it finds, 2 when
Prometheus could not be read. See docs/OBSERVABILITY.md, "What a rider would see wrong".`;

const args = process.argv.slice(2);
if (args.includes('--help')) { console.log(usage); process.exit(0); }
if (args.some(arg => arg !== '--json')) { console.error(usage); process.exit(2); }

const PROMETHEUS = process.env.PROMETHEUS_CONTAINER ?? 'p13mhgbtnebkwu8rutbtz6mk';
const { panels } = JSON.parse(readFileSync(new URL('../observability/grafana/scootradar-cache.json', import.meta.url), 'utf8'));
/** One of the dashboard's questions, by its panel's id and the target's letter. */
const question = (id, ref) => panels.find(panel => panel.id === id).targets.find(target => target.refId === ref).expr;

/** Panel, what it counts, the label that names one, and whether the town's requests of the week matter more than the value. */
const COUNTS = [
  { id: 51, what: 'feeds with half their vehicles in one spot', label: 'feed', ref: 'A' },
  { id: 52, what: 'feeds standing still for over a day', label: 'feed', ref: 'A' },
  { id: 53, what: 'towns that open on nothing, with their requests of the week', label: 'town', ref: 'A', by: 'B' },
  { id: 54, what: 'towns whose map knew no zones, with the answers of the week', label: 'town', ref: 'A' },
  { id: 55, what: 'feeds with bans to look at', label: 'feed', ref: 'A' },
  { id: 49, what: 'towns empty for two weeks, neither paused nor said to have left', label: 'town', ref: 'A', by: 'D', zero: true },
];

/** The answers to the questions at the time, one map from name to value each. */
function ask(questions, at) {
  const script = questions.map(({ expr }) => `sudo -n docker exec ${PROMETHEUS} wget -q -O - 'http://localhost:9090/api/v1/query?time=${at}&query=${encodeURIComponent(expr).replaceAll("'", '%27')}'; echo`).join('\n');
  const result = spawnSync('ssh', ['-o', 'BatchMode=yes', '-o', 'ConnectTimeout=15', 'netcup', 'bash -s'], { encoding: 'utf8', input: script, maxBuffer: 64 * 1024 * 1024 });
  const answers = result.stdout.split('\n').filter(Boolean).map(line => JSON.parse(line));
  if (answers.length !== questions.length || answers.some(({ status }) => status !== 'success')) throw new Error(result.stderr.trim() || 'Prometheus did not answer');
  return answers.map(({ data }, index) => new Map(data.result.map(({ metric, value }) => [metric[questions[index].label], Math.round(Number(value[1]))])));
}

const questions = COUNTS.flatMap(({ id, label, ref, by }) => [ref, by].filter(Boolean).map(letter => ({ label, expr: question(id, letter) })));
function read(at) {
  const answers = ask(questions, at);
  return COUNTS.map(({ by, zero }) => {
    const all = answers.shift();
    const measure = by ? answers.shift() : all;
    const named = [...all.keys()].filter(name => !zero || measure.get(name) === 0).map(name => [name, measure.get(name) ?? 0]);
    return new Map(named.sort(([, a], [, b]) => b - a));
  });
}

try {
  const now = Math.floor(Date.now() / 1000);
  const [today, before] = [read(now), read(now - 86_400)];
  const counts = COUNTS.map(({ what }, index) => ({ what, count: today[index].size, dayBefore: before[index].size,
    first: [...today[index]].slice(0, 5), new: [...today[index].keys()].filter(name => !before[index].has(name)) }));
  if (args.includes('--json')) console.log(JSON.stringify(counts, null, 2));
  else for (const { what, count, dayBefore, first, new: added } of counts) {
    console.log(`${count} ${what} (${dayBefore} a day ago)${first.length ? `: ${first.map(([name, value]) => `${name} ${value}`).join(', ')}` : ''}`);
    if (added.length) console.log(`  new: ${added.slice(0, 20).join(', ')}${added.length > 20 ? ` and ${added.length - 20} more` : ''}`);
  }
} catch (error) {
  console.error(error instanceof Error ? error.message : error);
  process.exit(2);
}
