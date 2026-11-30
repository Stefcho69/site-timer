import './style.css';
import { limitsItem, trackingItem, usageItem } from '@/utils/storage';
import { formatDuration, getDomain, matchesDomain, normalizeDomain, todayKey } from '@/utils/helpers';

const $ = <T extends HTMLElement>(id: string) => document.getElementById(id) as T;

function el<K extends keyof HTMLElementTagNameMap>(tag: K, text = '', cls = '') {
  const e = document.createElement(tag);
  e.textContent = text;
  if (cls) e.className = cls;
  return e;
}

function setError(msg: string) {
  $('error').textContent = msg;
}

async function render() {
  try {
    const [usage, limits, tracking] = await Promise.all([
      usageItem.getValue(),
      limitsItem.getValue(),
      trackingItem.getValue(),
    ]);

    const today: Record<string, number> = { ...(usage[todayKey()] ?? {}) };
    if (tracking) {
      const live = Math.min(Math.round((Date.now() - tracking.since) / 1000), 90);
      today[tracking.domain] = (today[tracking.domain] ?? 0) + live;
    }

    const entries = Object.entries(today).sort((a, b) => b[1] - a[1]);
    const max = entries[0]?.[1] ?? 1;
    const usageList = $('usage');
    usageList.replaceChildren();
    $('empty').hidden = entries.length > 0;

    for (const [host, sec] of entries.slice(0, 10)) {
      const li = el('li');
      const row = el('div', '', 'row');
      row.append(el('span', host), el('strong', formatDuration(sec)));
      const bar = el('div', '', 'bar');
      const fill = el('div');
      fill.style.width = `${(sec / max) * 100}%`;
      bar.append(fill);
      li.append(row, bar);
      usageList.append(li);
    }

    const limitsList = $('limits');
    limitsList.replaceChildren();
    for (const [domain, minutes] of Object.entries(limits)) {
      const used = Object.entries(today)
        .filter(([h]) => matchesDomain(h, domain))
        .reduce((s, [, v]) => s + v, 0);
      const li = el('li', '', 'row');
      const over = used >= minutes * 60;
      li.append(el('span', `${domain} — ${formatDuration(used)} / ${minutes}m`, over ? 'error' : ''));
      const del = el('button', '✕', 'icon');
      del.title = `Remove limit for ${domain}`;
      del.addEventListener('click', async () => {
        const { [domain]: _removed, ...rest } = await limitsItem.getValue();
        await limitsItem.setValue(rest);
      });
      li.append(del);
      limitsList.append(li);
    }
  } catch (e) {
    console.error(e);
    setError('Could not load data. Try reopening the popup.');
  }
}

$<HTMLFormElement>('limit-form').addEventListener('submit', async (e) => {
  e.preventDefault();
  setError('');
  const domain = normalizeDomain($<HTMLInputElement>('domain').value);
  const minutes = Number($<HTMLInputElement>('minutes').value);

  if (!domain) return setError('Enter a valid site, e.g. youtube.com');
  if (!Number.isInteger(minutes) || minutes < 1 || minutes > 1440)
    return setError('Minutes must be a whole number between 1 and 1440.');

  try {
    const limits = await limitsItem.getValue();
    await limitsItem.setValue({ ...limits, [domain]: minutes });
    $<HTMLFormElement>('limit-form').reset();
  } catch {
    setError('Could not save the limit. Please try again.');
  }
});

$('export').addEventListener('click', async () => {
  const usage = await usageItem.getValue();
  const rows = ['date,site,seconds'];
  for (const [date, sites] of Object.entries(usage))
    for (const [site, sec] of Object.entries(sites)) rows.push(`${date},${site},${sec}`);

  if (rows.length === 1) return setError('No data to export yet.');
  const url = URL.createObjectURL(new Blob([rows.join('\n')], { type: 'text/csv' }));
  const a = Object.assign(document.createElement('a'), { href: url, download: 'site-timer.csv' });
  a.click();
  URL.revokeObjectURL(url);
});

$('clear').addEventListener('click', async () => {
  if (!confirm('Delete all tracked usage data? Limits are kept.')) return;
  await usageItem.setValue({});
});

browser.tabs.query({ active: true, currentWindow: true }).then(([tab]) => {
  const host = tab?.url ? getDomain(tab.url) : null;
  if (host) $<HTMLInputElement>('domain').placeholder = host;
});


usageItem.watch(render);
limitsItem.watch(render);
setInterval(render, 2000);
render();