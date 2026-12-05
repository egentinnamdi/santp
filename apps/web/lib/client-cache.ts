"use client";

interface CacheEntry<T> {
  data: T;
  ts: number;
}

const memoryCache = new Map<string, CacheEntry<unknown>>();
const STORAGE_PREFIX = "santp_cache_v1:";

export function getCached<T>(key: string, maxAgeMs = 5 * 60_000): T | null {
  const inMem = memoryCache.get(key) as CacheEntry<T> | undefined;
  if (inMem && Date.now() - inMem.ts <= maxAgeMs) {
    return inMem.data;
  }

  if (typeof window === "undefined") return null;
  try {
    const raw = window.sessionStorage.getItem(STORAGE_PREFIX + key);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as CacheEntry<T>;
    if (parsed && Date.now() - parsed.ts <= maxAgeMs) {
      memoryCache.set(key, parsed);
      return parsed.data;
    }
  } catch {
    // Ignore storage read errors
  }
  return null;
}

export function setCached<T>(key: string, data: T): void {
  const entry: CacheEntry<T> = { data, ts: Date.now() };
  memoryCache.set(key, entry);

  if (typeof window === "undefined") return;
  try {
    window.sessionStorage.setItem(STORAGE_PREFIX + key, JSON.stringify(entry));
  } catch {
    // Quota exceeded or private mode — in-memory cache still works
  }
}

export function invalidateCache(prefix?: string): void {
  if (!prefix) {
    memoryCache.clear();
  } else {
    for (const k of memoryCache.keys()) {
      if (k.startsWith(prefix)) memoryCache.delete(k);
    }
  }

  if (typeof window === "undefined") return;
  try {
    const fullPrefix = STORAGE_PREFIX + (prefix ?? "");
    const keysToRemove: string[] = [];
    for (let i = 0; i < window.sessionStorage.length; i++) {
      const k = window.sessionStorage.key(i);
      if (k && k.startsWith(fullPrefix)) {
        keysToRemove.push(k);
      }
    }
    for (const k of keysToRemove) {
      window.sessionStorage.removeItem(k);
    }
  } catch {
    // Ignore storage errors
  }
}

const scrollPositions = new Map<string, number>();

export function saveScrollPosition(key: string, scrollTop: number): void {
  scrollPositions.set(key, scrollTop);
}

export function getScrollPosition(key: string): number {
  return scrollPositions.get(key) ?? 0;
}
