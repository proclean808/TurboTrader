import { Redis } from "ioredis";

export type MemBrainConfig = {
  redisUrl: string;
  namespace: string;
  mode: "redis" | "memory";
};

export class MemBrain {
  private readonly redis: Redis | null;
  private readonly namespace: string;
  private readonly jsonStore = new Map<string, string>();
  private readonly eventStore = new Map<string, string[]>();

  constructor(config?: Partial<MemBrainConfig>) {
    const mode = config?.mode ?? process.env.MEMBRAIN_MODE ?? "redis";
    this.redis =
      mode === "memory"
        ? null
        : new Redis(config?.redisUrl ?? process.env.REDIS_URL ?? "redis://127.0.0.1:6379");
    this.namespace = config?.namespace ?? process.env.MEMBRAIN_NAMESPACE ?? "turbotrader:terminal";
  }

  key(key: string): string {
    return `${this.namespace}:${key}`;
  }

  async writeJson<T>(key: string, value: T, ttlSeconds?: number): Promise<void> {
    const serialized = JSON.stringify(value);
    const namespacedKey = this.key(key);

    if (!this.redis) {
      this.jsonStore.set(namespacedKey, serialized);

      if (ttlSeconds) {
        setTimeout(() => this.jsonStore.delete(namespacedKey), ttlSeconds * 1000).unref();
      }

      return;
    }

    if (ttlSeconds) {
      await this.redis.set(namespacedKey, serialized, "EX", ttlSeconds);
      return;
    }

    await this.redis.set(namespacedKey, serialized);
  }

  async readJson<T>(key: string): Promise<T | null> {
    const namespacedKey = this.key(key);
    const value = this.redis ? await this.redis.get(namespacedKey) : this.jsonStore.get(namespacedKey);
    return value ? (JSON.parse(value) as T) : null;
  }

  async appendEvent<T>(streamKey: string, event: T): Promise<string | null> {
    const namespacedKey = this.key(streamKey);

    if (!this.redis) {
      const events = this.eventStore.get(namespacedKey) ?? [];
      events.push(JSON.stringify(event));
      this.eventStore.set(namespacedKey, events);
      return `memory-${events.length}`;
    }

    return this.redis.xadd(namespacedKey, "*", "event", JSON.stringify(event));
  }

  async publish<T>(channel: string, payload: T): Promise<number> {
    if (!this.redis) {
      return 0;
    }

    return this.redis.publish(this.key(channel), JSON.stringify(payload));
  }

  async close(): Promise<void> {
    await this.redis?.quit();
  }
}
