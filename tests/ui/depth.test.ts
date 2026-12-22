import { depth } from '../../src/ui/depth';

test('every shadow has its own dark version, since a light one does not show on near-black', () => {
  const light = depth(false);
  const dark = depth(true);
  expect(Object.keys(dark).sort()).toEqual(Object.keys(light).sort());
  for (const level of Object.keys(light) as (keyof typeof light)[]) expect(dark[level]).not.toBe(light[level]);
  expect(Object.keys(light)).toEqual(expect.arrayContaining(['menu', 'chart']));
});
