// Writes src/data/bank-outline/ (gitignored) before a build reads it and before the dev server starts. In a process
// of its own: the script loads all the banks, which the build has no other use for.
import { execFileSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';

export const bankOutlinePlugin = () => ({
  name: 'vmx-bank-outline',
  buildStart() {
    execFileSync(process.execPath, [fileURLToPath(new URL('./regen-bank-outline.mjs', import.meta.url))], { stdio: ['ignore', 'ignore', 'inherit'] });
  },
});
