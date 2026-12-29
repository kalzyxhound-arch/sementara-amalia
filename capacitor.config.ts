/**
 * Konfigurasi Capacitor untuk build aplikasi Android APK "Semesta Amalia"
 *
 * Cara memakai di komputer lokal:
 *   npm install @capacitor/core @capacitor/cli @capacitor/android
 *   npx cap add android
 *   npm run build
 *   npx cap sync android
 *   npx cap open android
 *
 * Catatan: jika memakai fitur backend (/api/chat, /api/auth, /api/book),
 * set server.url ke URL produksi HTTPS kamu (misalnya Vercel / Cloud Run).
 */
const config = {
  appId: 'com.semesta.amalia',
  appName: 'Semesta Amalia',
  webDir: 'dist',
  backgroundColor: '#080a1c',
  android: {
    allowMixedContent: false,
    captureInput: true,
    webContentsDebuggingEnabled: false,
  },
  plugins: {
    SplashScreen: {
      launchShowDuration: 1800,
      launchAutoHide: true,
      backgroundColor: '#080a1c',
      androidSplashResourceName: 'splash',
      showSpinner: false,
      splashFullScreen: true,
      splashImmersive: true,
    },
    StatusBar: {
      style: 'DARK',
      backgroundColor: '#0f1024',
      overlaysWebView: false,
    },
  },
};

export default config;
