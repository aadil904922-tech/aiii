export interface ApkConfigInput {
  appName: string;
  packageId: string;
  appUrl: string;
  themeColor?: string;
  backgroundColor?: string;
}

export function normalizeAppUrl(rawUrl: string): string {
  const trimmed = rawUrl.trim();
  if (!trimmed) return 'https://example.com';
  try {
    const parsed = new URL(trimmed);
    return `${parsed.origin}${parsed.pathname.replace(/\/+$/, '') || ''}`;
  } catch {
    return trimmed;
  }
}

export function buildCapacitorConfig(input: ApkConfigInput): string {
  const cleanUrl = normalizeAppUrl(input.appUrl);
  const config = {
    appId: input.packageId,
    appName: input.appName,
    webDir: 'dist',
    server: {
      url: cleanUrl,
      cleartext: cleanUrl.startsWith('http://'),
    },
    android: {
      allowMixedContent: false,
      captureInput: true,
      webContentsDebuggingEnabled: false,
    },
  };
  return JSON.stringify(config, null, 2);
}

export function buildTwaManifest(input: ApkConfigInput): string {
  const cleanUrl = normalizeAppUrl(input.appUrl);
  let host = 'localhost';
  try {
    host = new URL(cleanUrl).host;
  } catch {
    host = 'localhost';
  }
  const manifest = {
    packageId: input.packageId,
    host,
    name: input.appName,
    launcherName: input.appName.slice(0, 12),
    display: 'standalone',
    themeColor: input.themeColor || '#1D4ED8',
    navigationColor: input.themeColor || '#1D4ED8',
    backgroundColor: input.backgroundColor || '#F8FAFC',
    enableNotifications: false,
    startUrl: '/',
    iconUrl: `${cleanUrl}/pwa-512x512.png`,
    maskableIconUrl: `${cleanUrl}/pwa-maskable-512x512.png`,
    monochromeIconUrl: `${cleanUrl}/pwa-192x192.png`,
    webManifestUrl: `${cleanUrl}/manifest.webmanifest`,
    fallbackType: 'customtabs',
    appVersionName: '1.0.0',
    appVersionCode: 1,
    shortcuts: [],
    generatorApp: 'Lulla AI APK Kit',
  };
  return JSON.stringify(manifest, null, 2);
}

export function triggerJsonDownload(content: string, filename: string): void {
  const blob = new Blob([content], { type: 'application/json' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}
