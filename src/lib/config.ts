export const APP_CONFIG = {
  appName: 'Daymark',
  version: import.meta.env.VITE_APP_VERSION || '1.0.0',
  githubRepo: (import.meta.env.VITE_GITHUB_REPO || 'your-username/daymark').trim(),
  supabaseUrl: (import.meta.env.VITE_SUPABASE_URL || '').trim(),
  supabaseAnonKey: (import.meta.env.VITE_SUPABASE_ANON_KEY || '').trim()
} as const;

export function isSupabaseConfigured(): boolean {
  return Boolean(APP_CONFIG.supabaseUrl && APP_CONFIG.supabaseAnonKey);
}

export function isGitHubRepoConfigured(): boolean {
  return (
    Boolean(APP_CONFIG.githubRepo) &&
    !APP_CONFIG.githubRepo.startsWith('your-username/')
  );
}

export function getDownloadLinks() {
  const repo = APP_CONFIG.githubRepo;
  const base = `https://github.com/${repo}/releases/latest/download`;
  return {
    releasesPage: `https://github.com/${repo}/releases/latest`,
    androidApk: `${base}/daymark-android.apk`,
    windowsZip: `${base}/daymark-windows-portable.zip`
  };
}

/** Detect if running inside Android APK (Capacitor) or Desktop Portable wrapper. */
export function isPackagedAppEnvironment(): boolean {
  if (typeof window === 'undefined') return false;
  const w = window as unknown as {
    Capacitor?: { isNativePlatform?: () => boolean };
    daymarkDesktop?: boolean;
  };
  if (w.Capacitor?.isNativePlatform?.()) return true;
  if (w.daymarkDesktop) return true;
  if (window.location.protocol === 'file:') return true;
  if (window.matchMedia?.('(display-mode: standalone)').matches) return true;
  return false;
}
