import type { CapacitorConfig } from '@capacitor/cli';

const config: CapacitorConfig = {
  appId: 'id.keluarga.cashflow',
  appName: 'cash-mrk',
  webDir: 'dist',
  plugins: { SystemBars: { style: 'LIGHT' }, LocalNotifications: { smallIcon: 'ic_notif', iconColor: '#0E735A' } },
};

export default config;
