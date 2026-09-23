import { spawnSync } from 'node:child_process';

const severities = ['info', 'low', 'moderate', 'high', 'critical'];

function option(name, fallback) {
  const index = process.argv.indexOf(name);
  return index === -1 ? fallback : process.argv[index + 1];
}

const minimumSeverity = option('--severity', 'high');
if (!severities.includes(minimumSeverity)) {
  console.error(`Unsupported severity: ${minimumSeverity}`);
  process.exit(2);
}

const auditArguments = ['audit', '--json'];
const groups = option('--groups');
if (groups) auditArguments.push('--groups', groups);

const yarnCli = process.env.npm_execpath;
const result = yarnCli
  ? spawnSync(process.execPath, [yarnCli, ...auditArguments], {
      encoding: 'utf8',
      maxBuffer: 20 * 1024 * 1024,
    })
  : spawnSync(process.platform === 'win32' ? 'yarn.cmd' : 'yarn', auditArguments, {
      encoding: 'utf8',
      maxBuffer: 20 * 1024 * 1024,
      shell: process.platform === 'win32',
    });

if (result.error) {
  console.error(`Unable to run Yarn audit: ${result.error.message}`);
  process.exit(2);
}

let summary;
const advisories = [];
const warnings = [];
const errors = [];
for (const line of `${result.stdout}\n${result.stderr}`.split(/\r?\n/).filter(Boolean)) {
  let event;
  try {
    event = JSON.parse(line);
  } catch {
    console.error(`Unexpected Yarn audit output: ${line}`);
    process.exit(2);
  }

  if (event.type === 'auditAdvisory') advisories.push(event.data);
  if (event.type === 'auditSummary') summary = event.data;
  if (event.type === 'warning') warnings.push(event.data);
  if (event.type === 'error') errors.push(event.data);
}

for (const warning of warnings) console.warn(`Audit warning: ${warning}`);
for (const error of errors) console.error(`Audit error: ${error}`);

if (!summary?.vulnerabilities) {
  console.error('Yarn audit did not return a valid summary; failing closed.');
  process.exit(2);
}

for (const finding of advisories) {
  const advisory = finding.advisory;
  console.warn(
    `[${advisory.severity}] ${advisory.module_name}: ${advisory.title} (${finding.resolution.path})`,
  );
}

const counts = summary.vulnerabilities;
console.log(
  `Dependency audit: ${severities.map((severity) => `${severity}=${counts[severity] ?? 0}`).join(', ')}`,
);

const thresholdIndex = severities.indexOf(minimumSeverity);
const blockingCount = severities
  .slice(thresholdIndex)
  .reduce((total, severity) => total + (counts[severity] ?? 0), 0);

if (blockingCount > 0) {
  console.error(
    `Dependency audit failed: ${blockingCount} finding(s) at ${minimumSeverity} or above.`,
  );
  process.exit(1);
}

console.log(`Dependency audit passed: no findings at ${minimumSeverity} or above.`);
