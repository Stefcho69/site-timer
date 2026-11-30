export function getDomain(url: string): string | null {
  try {
    const u = new URL(url);
    if (u.protocol !== 'http:' && u.protocol !== 'https:') return null;
    return u.hostname.replace(/^www\./, '').toLowerCase();
  } catch {
    return null;
  }
}

export function normalizeDomain(input: string): string | null {
  let v = input.trim().toLowerCase();
  if (!v) return null;
  if (!/^https?:\/\//.test(v)) v = 'https://' + v;
  const d = getDomain(v);
  return d && /^([a-z0-9-]+\.)+[a-z]{2,}$/.test(d) ? d : null;
}

export const matchesDomain = (host: string, domain: string) =>
  host === domain || host.endsWith('.' + domain);

export function matchLimit(host: string, limits: Record<string, number>): string | null {
  return Object.keys(limits).find((d) => matchesDomain(host, d)) ?? null;
}

export function todayKey(d = new Date()) {
  const p = (n: number) => String(n).padStart(2, '0');
  return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}`;
}

export function formatDuration(sec: number) {
  const h = Math.floor(sec / 3600);
  const m = Math.floor((sec % 3600) / 60);
  const s = sec % 60;
  if (h) return `${h}h ${m}m`;
  if (m) return `${m}m ${s}s`;
  return `${s}s`;
}