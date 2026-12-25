import { act } from 'react';
import { createRoot } from 'test-renderer';
import { SummaryTap } from '../../src/components/SummaryTap';

let mockResponse: unknown = null;
const mockClear = jest.fn();
const mockNavigate = jest.fn();
jest.mock('expo-notifications', () => ({ useLastNotificationResponse: () => mockResponse, clearLastNotificationResponse: () => mockClear() }));
jest.mock('expo-router', () => ({ router: { navigate: (href: unknown) => mockNavigate(href) } }));

const tap = async (identifier: string | null) => {
  mockResponse = identifier && { notification: { request: { identifier } } };
  await act(async () => { createRoot().render(<SummaryTap />); });
};
beforeEach(() => jest.clearAllMocks());

test('a tapped summary opens Reports on its month, once', async () => {
  await tap('monthly-summary:2026-12');
  expect(mockNavigate.mock.calls).toEqual([[{ pathname: '/reports', params: { month: '2026-12' } }]]);
  expect(mockClear).toHaveBeenCalledTimes(1);
});

test('other notifications, or none, only open the app', async () => {
  await tap('nudge:2026-12-01:0');
  await tap(null);
  expect(mockNavigate).not.toHaveBeenCalled();
});
