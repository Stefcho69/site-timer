import { limitsItem, snoozeItem, trackingItem, usageItem } from '@/utils/storage';
import { getDomain, matchLimit, matchesDomain, todayKey } from '@/utils/helpers';

const MAX_GAP_SEC = 90;
const KEEP_DAYS = 30;

export default defineBackground(() => {
  let queue: Promise<void> = Promise.resolve();
  const schedule = () => {
    queue = queue.then(refresh).catch((e) => console.error('[site-timer]', e));
  };

  async function addUsage(domain: string, seconds: number) {
    if (seconds <= 0) return;
    const usage = await usageItem.getValue();
    const key = todayKey();
    usage[key] ??= {};
    usage[key][domain] = (usage[key][domain] ?? 0) + seconds;

    const days = Object.keys(usage).sort();
    while (days.length > KEEP_DAYS) delete usage[days.shift()!];
    await usageItem.setValue(usage);
  }

  async function flush(now: number) {
    const t = await trackingItem.getValue();
    if (!t) return;
    const sec = Math.min(Math.round((now - t.since) / 1000), MAX_GAP_SEC);
    await addUsage(t.domain, sec);
  }

  /** Returns true if the tab was blocked. */
  async function enforceLimit(tabId: number | undefined, url: string, host: string) {
    const limits = await limitsItem.getValue();
    const limitDomain = matchLimit(host, limits);
    if (!limitDomain || tabId === undefined) return false;

    const snooze = await snoozeItem.getValue();
    if ((snooze[limitDomain] ?? 0) > Date.now()) return false;

    const today = (await usageItem.getValue())[todayKey()] ?? {};
    const used = Object.entries(today)
      .filter(([h]) => matchesDomain(h, limitDomain))
      .reduce((sum, [, s]) => sum + s, 0);

    if (used < limits[limitDomain] * 60) return false;

    const blockedUrl =
      browser.runtime.getURL('/blocked.html') +
      `?site=${encodeURIComponent(limitDomain)}&url=${encodeURIComponent(url)}`;
    await browser.tabs.update(tabId, { url: blockedUrl });
    return true;
  }

  async function refresh() {
    const now = Date.now();
    await flush(now); 
    let domain: string | null = null;
    const idle = await browser.idle.queryState(60);
    const win = await browser.windows.getLastFocused();

    if (idle === 'active' && win.focused) {
      const [tab] = await browser.tabs.query({ active: true, lastFocusedWindow: true });
      const host = tab?.url ? getDomain(tab.url) : null;
      if (host && tab.url) {
        const blocked = await enforceLimit(tab.id, tab.url, host);
        domain = blocked ? null : host;
      }
    }
    await trackingItem.setValue(domain ? { domain, since: now } : null);
  }

  browser.tabs.onActivated.addListener(schedule);
  browser.tabs.onUpdated.addListener((_id, info) => {
    if (info.url || info.status === 'complete') schedule();
  });
  browser.windows.onFocusChanged.addListener(schedule);

  browser.idle.setDetectionInterval(60);
  browser.idle.onStateChanged.addListener(schedule);

  browser.alarms.create('tick', { periodInMinutes: 0.5 });
  browser.alarms.onAlarm.addListener((a) => {
    if (a.name === 'tick') schedule();
  });

  browser.runtime.onInstalled.addListener(schedule);
  browser.runtime.onStartup.addListener(async () => {
    await trackingItem.setValue(null); 
    schedule();
  });
});