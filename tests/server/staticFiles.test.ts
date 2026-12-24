import { readdirSync } from 'fs';
import { join } from 'path';

// Vercel serves server/public as plain files, and the whole of server/ (schema, scripts, any stray env file) if that
// folder is missing (#99). Nothing else belongs in it.
test('robots.txt is the only file the API domain serves', () => {
  expect(readdirSync(join(__dirname, '../../server/public'))).toEqual(['robots.txt']);
});
