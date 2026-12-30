import { readFileSync } from 'node:fs';
import { expect, it } from 'vitest';
import { URL_ } from '../../src/server/config';
it('the site’s security rules let it reach its own server', () => { const h = readFileSync('public/_headers', 'utf8'); expect(h).toContain(` ${URL_} `); expect(h).toContain(` ${URL_.replace('https', 'wss')};`); });
