// Loaded by `npm run test:unit` (node --import) before any test file: the changelog modules are
// derived and gitignored, and several tests import modules that import them. So is the question bank's outline:
// written once, in a process of its own, since every test file starts here and most must begin with no bank loaded.
import { execFileSync } from 'node:child_process';
import { existsSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { writeChangelogModules } from '../../scripts/regen-latest-changelog.mjs';

await writeChangelogModules();
if (!existsSync(new URL('../../src/data/bank-outline/bank-outline-5.js', import.meta.url))) {
  execFileSync(process.execPath, [fileURLToPath(new URL('../../scripts/regen-bank-outline.mjs', import.meta.url))]);
}
