import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, readdirSync } from 'node:fs';

const directory = new URL('../../.github/workflows/', import.meta.url);
const eligible = {
  'smoke-e2e.yml': ['build', 'annotation-db', 'unit-clock', 'changed-specs', 'e2e'],
  'ai.yml': ['build'],
  'vca.yml': ['build'],
  'research-r-parity.yml': ['engine', 'native-r'],
};

test('hybrid CI is restricted to a private repository and owner events, with a fixed GitHub default', () => {
  const expected = [
    "vars.VETMOCK_HYBRID_CI == 'enabled'",
    'github.event.repository.private == true',
    "github.repository_id == '1220020592'",
    'github.actor_id == github.repository_owner_id',
    'github.triggering_actor == github.repository_owner',
    "((github.event_name == 'push' && github.ref == 'refs/heads/main') || " +
      "(github.event_name == 'pull_request' && github.event.pull_request.base.ref == 'main' && " +
      'github.event.pull_request.head.repo.id == github.event.repository.id && ' +
      'github.event.pull_request.user.id == github.event.repository.owner.id))',
    `fromJSON('["self-hosted","linux","x64","vetmock-ephemeral"]') || 'ubuntu-24.04'`,
  ].join(' && ');

  for (const [file, jobs] of Object.entries(eligible)) {
    const source = readFileSync(new URL(file, directory), 'utf8').replace(/\r/g, '');
    assert.match(source, /^permissions:\n  contents: read\n\n/m);
    const blocks = source.split('\njobs:\n')[1].split(/\n(?=  [\w-]+:\n)/);
    for (const [index, id] of jobs.entries()) {
      const job = blocks.find(block => block.startsWith('  ' + id + ':\n'));
      assert.ok(job, file + ' ' + id);
      assert.match(job, /uses: actions\/checkout@v\d+\n        with:\n          persist-credentials: false\n/);
      assert.doesNotMatch(job, /secrets\.|github\.token|: write\s*$/m);
      if (index === 0) {
        const rule = /runs-on: (?:&heavy_runner )?>-\n +\$\{\{ ([\s\S]+?) \}\}/.exec(job);
        assert.equal(rule?.[1].replace(/\s+/g, ' '), expected, file);
        if (jobs.length > 1) assert.match(job, /runs-on: &heavy_runner >-/);
      } else {
        assert.match(job, /^    runs-on: \*heavy_runner$/m);
      }
    }
    for (const block of blocks) {
      const id = /^  ([\w-]+):$/m.exec(block)?.[1];
      if (id && !jobs.includes(id)) assert.match(block, /^    runs-on: ubuntu-24\.04$/m, file + ' ' + id);
    }
  }
});

test('jobs outside the heavy workflows never request the private pool', () => {
  for (const file of readdirSync(directory).filter(f => /\.ya?ml$/.test(f) && !eligible[f])) {
    assert.doesNotMatch(readFileSync(new URL(file, directory), 'utf8'), /vetmock-ephemeral|VETMOCK_HYBRID_CI/, file);
  }
});
