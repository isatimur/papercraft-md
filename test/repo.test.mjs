// Repository checks inside `npm test`: manifests, versions, layout, the skill,
// site links and npm pack contents. The same checks run as `npm run check`.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { checkRepo } from 'skill-kit';

test('the repo check (skill-kit) finds no problems', () => {
  const { problems } = checkRepo({ log: () => {} });
  assert.deepEqual(problems, []);
});
