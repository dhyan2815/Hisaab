import type { AppTheme } from '../theme/theme';
import { mixHex } from './avatar';

/** Calendar heat steps: expense blended into the surface, one step per `Tier` (src/domain/calendar.ts). */
export const HEAT = [0, 0.12, 0.24, 0.36, 0.46];

type Colors = Pick<AppTheme['colors'], 'expense' | 'surface' | 'ink'>;
export const heatFill = (c: Colors, shade: number) => mixHex(c.expense, c.surface, shade);
/** Text on a heat cell moves toward ink as the fill deepens, so red, green and blue all stay readable (4.5:1). */
export const heatText = (c: Colors, color: string, shade: number) => mixHex(c.ink, color, shade * 1.1);
