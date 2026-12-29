import { type Readiness, readinessSchema } from '@smartdine/contracts';
import { connection } from 'next/server';

export async function getReadiness(): Promise<Readiness | null> {
  await connection();
  const apiUrl = process.env.API_URL;

  try {
    if (!apiUrl) throw new Error('API_URL is not set');
    const response = await fetch(`${apiUrl}/api/ready`, {
      signal: AbortSignal.timeout(5000),
    });
    return readinessSchema.parse(await response.json());
  } catch (error) {
    console.error('The API readiness check failed', error);
    return null;
  }
}
