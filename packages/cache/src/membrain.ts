import { Redis } from "ioredis";

export type MemBrainConfig = {
  redisUrl: string;
  namespace: string;
  mode: "redis" | "memory";
};

export class MemBrain {
  private redisClient: Redis | null = null;
  private readonly mode: "redis" | "memory";
  private readonly redisUrl: string;
  private readonly namespace: string;
  private readonly jsonStore = new Map<string, string>();
  private readonly eventStore = new Map<string, string[]>();

  constructor(config?: Partial<MemBrainConfig>) {
    this.mode = (config?.mode ?? process.env.MEMBRAIN_MODE ?? "redis") as "redis" | "memory";
    this.redisUrl = config?.redisUrl ?? process.env.REDIS_URL ?? "redis://127.0.0.1:6379";
    this.namespace = config?.namespace ?? process.env.MEMBRAIN_NAMESPACE ?? "turbotrader:terminal";
  }

  private redis(): Redis | null {
    if (this.mode === "memory") return null;
    if (!this.redisClient) {
      this.redisClient = new Redis(this.redisUrl, {
        lazyConnect: true,
        maxRetriesPerRequest: 1
      });
      this.redisClient.on("error", () => {
        // Swallow connection errors so a missing Redis at build/preview time does
        // not crash unrelated tooling. Operational errors still surface on the
        // awaited command rejection.
      });
    }
    return this.redisClient;
  }

  key(key: string): string {
    return `${this.namespace}:${key}`;
  }

  async writeJson<T>(key: string, value: T, ttlSeconds?: number): Promise<void> {
    const serialized = JSON.stringify(value);
    const namespacedKey = this.key(key);
    const redis = this.redis();

    if (!redis) {
      this.jsonStore.set(namespacedKey, serialized);

      if (ttlSeconds) {
        setTimeout(() => this.jsonStore.delete(namespacedKey), ttlSeconds * 1000).unref();
      }

      return;
    }

    if (ttlSeconds) {
      await redis.set(namespacedKey, serialized, "EX", ttlSeconds);
      return;
    }

    await redis.set(namespacedKey, serialized);
  }

  async readJson<T>(key: string): Promise<T | null> {
    const namespacedKey = this.key(key);
    const redis = this.redis();
    const value = redis ? await redis.get(namespacedKey) : this.jsonStore.get(namespacedKey);
    return value ? (JSON.parse(value) as T) : null;
  }

  async appendEvent<T>(streamKey: string, event: T): Promise<string | null> {
    const namespacedKey = this.key(streamKey);
    const redis = this.redis();

    if (!redis) {
      const events = this.eventStore.get(namespacedKey) ?? [];
      events.push(JSON.stringify(event));
      this.eventStore.set(namespacedKey, events);
      return `memory-${events.length}`;
    }

    return redis.xadd(namespacedKey, "*", "event", JSON.stringify(event));
  }

  async publish<T>(channel: string, payload: T): Promise<number> {
    const redis = this.redis();
    if (!redis) {
      return 0;
    }

    return redis.publish(this.key(channel), JSON.stringify(payload));
  }

  async close(): Promise<void> {
    await this.redisClient?.quit();
  }
}
