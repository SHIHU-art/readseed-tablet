import type { CapacitorConfig } from '@capacitor/cli';

const config: CapacitorConfig = {
  appId: 'cn.readseed.tablet',
  appName: 'ReadSeed 读籽',
  webDir: 'dist',
  server: {
    androidScheme: 'https',
  },
  android: {
    backgroundColor: '#FAF6EE',
    allowMixedContent: true,
    webContentsDebuggingEnabled: false,
  },
};

export default config;
