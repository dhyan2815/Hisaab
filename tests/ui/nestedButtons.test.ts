import { readdirSync, readFileSync } from 'fs';
import { join } from 'path';
import ts from 'typescript';

/**
 * On web, the button role renders a real <button>, and a <button> can't hold another one. Fix a hit by dropping the
 * outer role on web only: accessibilityRole={Platform.OS === 'web' ? undefined : 'button'}.
 * ponytail: reads JSX only, so a button passed through a variable or a function call isn't seen.
 */
const ROOT = join(__dirname, '../..');
const PAPER_BUTTONS = ['Button', 'IconButton'];

type El = ts.JsxOpeningElement | ts.JsxSelfClosingElement;
type Source = { file: string; code: string };

const opening = (n: ts.Node): El | null => (ts.isJsxElement(n) ? n.openingElement : ts.isJsxSelfClosingElement(n) ? n : null);
const attr = (el: El, name: string) =>
  el.attributes.properties.find((p): p is ts.JsxAttribute => ts.isJsxAttribute(p) && p.name.getText() === name)?.initializer?.getText();

/** The element itself becomes a <button> on web. */
function isButton(el: El): boolean {
  const tag = el.tagName.getText();
  const role = attr(el, 'accessibilityRole') ?? attr(el, 'role') ?? '';
  if (/['"]button['"]/.test(role)) return !/Platform\.OS === 'web'/.test(role);
  return PAPER_BUTTONS.includes(tag) || tag === 'ActionButton' || (tag === 'Row' && !!attr(el, 'onPress'));
}

function findNested(sources: Source[]): string[] {
  const files = sources.map((s) => ts.createSourceFile(s.file, s.code, ts.ScriptTarget.Latest, true, ts.ScriptKind.TSX));

  // Our own components that render a button anywhere inside, e.g. MonthPicker.
  const holders = new Set<string>();
  const holdsButton = (n: ts.Node): boolean => {
    const el = opening(n);
    if (el && (isButton(el) || holders.has(el.tagName.getText()))) return true;
    return !!ts.forEachChild(n, holdsButton);
  };
  for (let size = -1; size !== holders.size;) {
    size = holders.size;
    const visit = (n: ts.Node) => {
      const name = (ts.isFunctionDeclaration(n) || ts.isVariableDeclaration(n)) && n.name?.getText();
      // Row is a button only when it has onPress, which isButton checks per use.
      if (name && /^[A-Z]/.test(name) && name !== 'Row' && holdsButton(n)) holders.add(name);
      ts.forEachChild(n, visit);
    };
    files.forEach(visit);
  }

  const hits: string[] = [];
  files.forEach((sf) => {
    const visit = (n: ts.Node) => {
      const el = opening(n);
      if (el && isButton(el) && ts.forEachChild(n, (c) => (c === el ? ts.forEachChild(el, holdsButton) : holdsButton(c)))) {
        hits.push(`${sf.fileName}:${sf.getLineAndCharacterOfPosition(n.getStart()).line + 1} <${el.tagName.getText()}>`);
      }
      ts.forEachChild(n, visit);
    };
    visit(sf);
  });
  return hits;
}

const scan = (code: string) => findNested([{ file: 'x.tsx', code }]).length;

test('the scan catches a button inside a button', () => {
  expect(scan('<TouchableRipple accessibilityRole="button"><View>{x && <IconButton icon="close" />}</View></TouchableRipple>')).toBe(1);
  expect(scan('<TouchableRipple accessibilityRole="button"><Icon accessibilityRole="button" /></TouchableRipple>')).toBe(1);
  expect(scan('<Row onPress={go} right={<Button>Edit</Button>} />')).toBe(1);
  expect(scan('function Close() { return <IconButton />; }\nconst a = <Pressable accessibilityRole="button"><Close /></Pressable>;')).toBe(1);
});

test('the scan allows siblings, a web-only role drop, and a row that is not tappable', () => {
  expect(scan('<View><TouchableRipple accessibilityRole="button" /><IconButton /></View>')).toBe(0);
  expect(scan(`<TouchableRipple accessibilityRole={Platform.OS === 'web' ? undefined : 'button'}><IconButton /></TouchableRipple>`)).toBe(0);
  expect(scan('<Row right={<Button>Edit</Button>} />')).toBe(0);
});

test('no screen or component puts a button inside a button', () => {
  const sources = ['src', 'app'].flatMap((dir) =>
    (readdirSync(join(ROOT, dir), { recursive: true }) as string[])
      .filter((f) => f.endsWith('.tsx'))
      .map((f) => ({ file: join(dir, f), code: readFileSync(join(ROOT, dir, f), 'utf8') })));
  expect(sources.length).toBeGreaterThan(40);
  expect(findNested(sources)).toEqual([]);
});
