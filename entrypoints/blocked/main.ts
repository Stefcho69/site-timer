import { snoozeItem } from '@/utils/storage';
import { getDomain, matchesDomain } from '@/utils/helpers';

const params = new URLSearchParams(location.search);
const site = params.get('site') ?? '';
const original = params.get('url') ?? '';

document.getElementById('site')!.textContent = site || 'this site';

const host = getDomain(original);
const canReturn = !!host && !!site && matchesDomain(host, site);

const snoozeBtn = document.getElementById('snooze') as HTMLButtonElement;
snoozeBtn.hidden = !canReturn;
snoozeBtn.addEventListener('click', async () => {
  const snoozes = await snoozeItem.getValue();
  await snoozeItem.setValue({ ...snoozes, [site]: Date.now() + 5 * 60_000 });
  location.replace(original);
});

document.getElementById('close')!.addEventListener('click', async () => {
  const tab = await browser.tabs.getCurrent();
  if (tab?.id) await browser.tabs.remove(tab.id);
  else window.close();
});