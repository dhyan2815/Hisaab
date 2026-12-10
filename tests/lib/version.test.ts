import fs from 'fs';
import path from 'path';

const read = (f: string) => JSON.parse(fs.readFileSync(path.join(__dirname, '../..', f), 'utf8'));

// The app version must match the GitHub release tag (vX.Y.Z); bump all three together.
describe('app version', () => {
  const pkg = read('package.json').version;
  it('app.json matches package.json', () => {
    expect(read('app.json').expo.version).toBe(pkg);
  });
  it('package-lock.json matches package.json', () => {
    const lock = read('package-lock.json');
    expect(lock.version).toBe(pkg);
    expect(lock.packages[''].version).toBe(pkg);
  });
  it('is a plain semver', () => {
    expect(pkg).toMatch(/^\d+\.\d+\.\d+$/);
  });
});
