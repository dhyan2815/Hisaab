import * as XLSX from 'xlsx';
import { toXlsxBase64 } from '../../src/export/xlsx';
import { row } from './fixtures';

test('Entries sheet has numeric amounts, Summary sheet has totals; formulas are not created', () => {
  const b64 = toXlsxBase64([row, { ...row, amount: '12.50', note: '=1+1' }], { expensePaise: 33250, incomePaise: 0 });
  const wb = XLSX.read(b64, { type: 'base64', cellNF: true });
  expect(wb.SheetNames).toEqual(['Entries', 'Summary']);
  const e = wb.Sheets.Entries;
  expect(e.A1.v).toBe('Date');
  expect(e.F2).toMatchObject({ t: 'n', v: 320 });
  expect(e.F3).toMatchObject({ t: 'n', v: 12.5, z: '0.00' }); // shows 12.50
  expect(e.F2.z).toBe('0.00');
  expect(wb.Sheets.Summary.B1).toMatchObject({ t: 'n', z: '0.00' });
  expect(e.G3.t).toBe('s');
  expect(e.G3.f).toBeUndefined();
  const rows = XLSX.utils.sheet_to_json<string[]>(wb.Sheets.Summary, { header: 1 });
  expect(rows).toContainEqual(['Total expense', 332.5]);
});
