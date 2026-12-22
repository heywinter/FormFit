import type { CapacitorConfig } from '@capacitor/cli';

const config: CapacitorConfig = {
  appId: 'app.formfit.workouts',
  appName: 'FormFit',
  webDir: 'dist',
  server: {
    androidScheme: 'https',
  },
  android: {
    backgroundColor: '#111210',
    allowMixedContent: false,
    // Apply native systemBars() + displayCutout() margins so WebView never overlaps status/gesture bars
    adjustMarginsForEdgeToEdge: 'force',
  },
};

export default config;
