import { defineConfig } from 'wxt';

// See https://wxt.dev/api/reference/wxt/interfaces/inlineconfig.html
export default defineConfig({
  manifest: {
    name: 'Site Timer',
    description: 'Track time spent on websites and set daily limits.',
    permissions: ['storage', 'alarms', 'tabs', 'idle'],
  },
});