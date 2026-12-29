import { afterEach, expect, it, vi } from 'vitest';
import { getReadiness } from './get-readiness';

vi.mock('next/server', () => ({ connection: () => Promise.resolve() }));

afterEach(() => {
  vi.unstubAllEnvs();
  vi.restoreAllMocks();
});

it('reports the API as offline and logs why when API_URL is missing', async () => {
  vi.stubEnv('API_URL', '');
  const log = vi.spyOn(console, 'error').mockImplementation(() => {});

  await expect(getReadiness()).resolves.toBeNull();
  expect(log).toHaveBeenCalledWith(
    expect.any(String),
    expect.objectContaining({ message: 'API_URL is not set' }),
  );
});
