import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { subjects } from '../src/site/subjects.js';

const root = new URL('../', import.meta.url);
test('Every subject has a unique, public home page with the shared navigation', () => {
  assert.equal(new Set(subjects.map(s => s.page)).size, subjects.length);
  assert.equal(new Set(subjects.map(s => s.id)).size, subjects.length);
  for (const { id, page } of [...subjects, { id: 'home', page: 'index.html' }]) {
    assert.match(page, /^[a-z][a-z0-9-]*\.html$/);
    const html = readFileSync(new URL(page, root), 'utf8');
    assert.ok(html.includes(`data-page="${id}"`));
    assert.match(html, /src="\.\/src\/site\/navigation\.js\?v=/);
    for (const [, path] of html.matchAll(/(?:src|href)="(\.\/[^"?#]+)/g)) {
      assert.ok(readFileSync(new URL(path, root)).length > 0, path);
    }
  }
});
