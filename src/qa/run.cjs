const {spawnSync} = require('node:child_process');
const {join} = require('node:path');

const browser = process.argv.includes('--browser');
const suites = browser
  ? ['metadata', 'projects', 'tab-touch', 'ink-ui', 'kerning-test', 'calligraphy-test', 'nib-test',
     'pixel-test', 'sheets-test', 'register-test', 'bezier-test', 'kern-font-test', 'alt-test', 'mobile']
  : ['ink-font'];
const failed = [];
for (const suite of suites) {
  console.log('\nRunning', suite);
  const run = spawnSync(process.execPath, [join(__dirname, suite + '.cjs')], {
    stdio: 'inherit', timeout: 120000
  });
  if (run.error) console.error(run.error);
  if (run.status !== 0) failed.push(suite);
}
if (failed.length) {
  console.error('Failed suites', failed);
  process.exitCode = 1;
} else {
  console.log('Passed', suites.length, 'suites');
}
