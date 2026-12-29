import { Logger } from '@nestjs/common';
import { Redis, type RedisOptions } from 'ioredis';

export function createRedisClient(url: string, options: RedisOptions = {}) {
  const client = new Redis(url, { lazyConnect: true, ...options });
  const logger = new Logger('Redis');
  client.on('error', (error: Error) => logger.error(error.message));
  return client;
}
