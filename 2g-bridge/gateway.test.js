import test from 'node:test';
import assert from 'node:assert/strict';
import { cleanHtml, isAllowedTarget } from './gateway.js';

test('removes bandwidth-heavy HTML elements', () => {
  const output = cleanHtml('<script>x()</script><img src="x"><style>x{}</style><a href="/next">Next</a>', 'https://example.com/a');
  assert.doesNotMatch(output, /script|style|<img/i);
  assert.ok(output.includes('/go?url=https%3A%2F%2Fexample.com%2Fnext'));
});

test('blocks local targets and allows public HTTPS targets', () => {
  assert.equal(isAllowedTarget(new URL('http://127.0.0.1:3000')), false);
  assert.equal(isAllowedTarget(new URL('https://example.com')), true);
});

