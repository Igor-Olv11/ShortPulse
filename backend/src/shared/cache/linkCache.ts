import Redis from 'ioredis';

export interface CachedLinkData {
  id: number;
  codigo: string;
  url_original: string;
  ativo: boolean;
  expira_em: string | null;
}

export interface LinkCache {
  get(codigo: string): Promise<CachedLinkData | null>;
  set(codigo: string, data: CachedLinkData, ttlSeconds?: number): Promise<void>;
  del(codigo: string): Promise<void>;
  close(): Promise<void>;
  isEnabled(): boolean;
  getBackendName(): 'disabled' | 'redis' | 'memory';
}

interface MemoryEntry {
  value: CachedLinkData;
  expiresAt: number;
}

export function createLinkCache(options: {
  enabled: boolean;
  redisUrl?: string;
  ttlSeconds?: number;
}): LinkCache {
  const ttl = options.ttlSeconds ?? 300;

  if (!options.enabled) {
    return {
      isEnabled: () => false,
      getBackendName: () => 'disabled',
      async get() {
        return null;
      },
      async set() {},
      async del() {},
      async close() {}
    };
  }

  if (options.redisUrl && options.redisUrl.trim().length > 0) {
    const redis = new Redis(options.redisUrl, {
      maxRetriesPerRequest: 2,
      enableOfflineQueue: false,
      lazyConnect: true
    });

    redis.on('error', () => {
      // Erros de Redis são tratados com fallback seguro nas operações get/set
    });

    const prefix = 'shortlink:';
    return {
      isEnabled: () => true,
      getBackendName: () => 'redis',
      async get(codigo: string) {
        try {
          if (redis.status === 'wait') {
            await redis.connect();
          }
          const raw = await redis.get(`${prefix}${codigo}`);
          return raw ? (JSON.parse(raw) as CachedLinkData) : null;
        } catch {
          return null;
        }
      },
      async set(codigo: string, data: CachedLinkData, customTtl?: number) {
        try {
          if (redis.status === 'wait') {
            await redis.connect();
          }
          await redis.set(
            `${prefix}${codigo}`,
            JSON.stringify(data),
            'EX',
            customTtl ?? ttl
          );
        } catch {
          // Cache miss tolerado em caso de indisponibilidade do Redis
        }
      },
      async del(codigo: string) {
        try {
          if (redis.status === 'wait') {
            await redis.connect();
          }
          await redis.del(`${prefix}${codigo}`);
        } catch {
          // Ignora erro de invalidação se Redis estiver indisponível
        }
      },
      async close() {
        try {
          await redis.quit();
        } catch {
          redis.disconnect();
        }
      }
    };
  }

  // Fallback LRU simples em memória
  const store = new Map<string, MemoryEntry>();
  const MAX_ENTRIES = 10000;

  return {
    isEnabled: () => true,
    getBackendName: () => 'memory',
    async get(codigo: string) {
      const entry = store.get(codigo);
      if (!entry) return null;
      if (Date.now() > entry.expiresAt) {
        store.delete(codigo);
        return null;
      }
      // Atualiza ordem LRU
      store.delete(codigo);
      store.set(codigo, entry);
      return entry.value;
    },
    async set(codigo: string, data: CachedLinkData, customTtl?: number) {
      if (store.size >= MAX_ENTRIES) {
        const oldestKey = store.keys().next().value;
        if (oldestKey) store.delete(oldestKey);
      }
      store.set(codigo, {
        value: data,
        expiresAt: Date.now() + (customTtl ?? ttl) * 1000
      });
    },
    async del(codigo: string) {
      store.delete(codigo);
    },
    async close() {
      store.clear();
    }
  };
}
