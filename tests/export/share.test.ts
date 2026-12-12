import { exportFileName } from '../../src/export/share';

test.each([
  ['2026-12-01', '2026-12-31', 'Hisaab Statement - Dec 2026.pdf'],
  ['2027-02-01', '2027-02-28', 'Hisaab Statement - Feb 2027.pdf'],
  ['2026-01-01', '2026-12-31', 'Hisaab Statement - 2026.pdf'],
  ['2026-12-01', '2026-12-15', 'Hisaab Statement - 1 Dec 2026 to 15 Dec 2026.pdf'],
  ['2026-12-05', '2026-12-05', 'Hisaab Statement - 5 Dec 2026.pdf'],
])('%s..%s is named %s', (from, to, name) => {
  expect(exportFileName(from, to, 'pdf')).toBe(name);
});
