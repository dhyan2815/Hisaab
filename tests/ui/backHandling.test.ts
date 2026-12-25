import { readdirSync, readFileSync } from 'fs';
import { join } from 'path';

/** Android Back must close whatever is on top (#111), so no sheet or modal may skip the shared handling. */
const ROOT = join(__dirname, '../..');
const sources = ['src', 'app'].flatMap((dir) =>
  (readdirSync(join(ROOT, dir), { recursive: true }) as string[])
    .filter((f) => f.endsWith('.tsx'))
    .map((f) => ({ file: join(dir, f).replace(/\\/g, '/'), code: readFileSync(join(ROOT, dir, f), 'utf8') })));

test('every bottom sheet is a SheetModal', () => {
  expect(sources.length).toBeGreaterThan(40);
  expect(sources.filter((s) => /<BottomSheetModal[\s>]/.test(s.code.replace(/\w<BottomSheetModal/g, ''))).map((s) => s.file))
    .toEqual(['src/ui/SheetModal.tsx']);
});

test('every <Modal> sets onRequestClose', () => {
  const tags = sources.flatMap((s) => [...s.code.matchAll(/<Modal\s[^]*?>\s*\n/g)].map((m) => ({ file: s.file, tag: m[0] })));
  expect(tags.length).toBeGreaterThan(0);
  expect(tags.filter((x) => !x.tag.includes('onRequestClose')).map((x) => x.file)).toEqual([]);
});
