import { storage } from '#imports';

export type Usage = Record<string, Record<string, number>>; 
export const usageItem = storage.defineItem<Usage>('local:usage', { fallback: {} });
export const limitsItem = storage.defineItem<Record<string, number>>('sync:limits', { fallback: {} }); // domain -> minutes
export const trackingItem = storage.defineItem<{ domain: string; since: number } | null>('local:tracking', { fallback: null });
export const snoozeItem = storage.defineItem<Record<string, number>>('local:snooze', { fallback: {} }); // domain -> until (ms)