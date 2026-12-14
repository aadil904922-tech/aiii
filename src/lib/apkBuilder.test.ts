import test from 'node:test';
import assert from 'node:assert/strict';
import { buildCapacitorConfig, buildTwaManifest, normalizeAppUrl } from './apkBuilder';

test('normalizeAppUrl trims trailing slashes cleanly', () => {
  assert.equal(normalizeAppUrl('https://lulla.example.com///'), 'https://lulla.example.com');
  assert.equal(normalizeAppUrl('https://lulla.example.com/app/'), 'https://lulla.example.com/app');
});

test('buildCapacitorConfig generates valid Android Capacitor JSON targeting hosted URL', () => {
  const raw = buildCapacitorConfig({
    appName: 'Lulla AI',
    packageId: 'com.lullaai.study',
    appUrl: 'https://lulla.example.com/',
  });
  const parsed = JSON.parse(raw);
  assert.equal(parsed.appId, 'com.lullaai.study');
  assert.equal(parsed.appName, 'Lulla AI');
  assert.equal(parsed.server.url, 'https://lulla.example.com');
  assert.equal(parsed.server.cleartext, false);
});

test('buildTwaManifest generates valid Bubblewrap TWA manifest with PWA icon URLs', () => {
  const raw = buildTwaManifest({
    appName: 'Lulla AI',
    packageId: 'com.lullaai.study',
    appUrl: 'https://lulla.example.com/',
  });
  const parsed = JSON.parse(raw);
  assert.equal(parsed.host, 'lulla.example.com');
  assert.equal(parsed.packageId, 'com.lullaai.study');
  assert.equal(parsed.iconUrl, 'https://lulla.example.com/pwa-512x512.png');
  assert.equal(parsed.maskableIconUrl, 'https://lulla.example.com/pwa-maskable-512x512.png');
  assert.equal(parsed.webManifestUrl, 'https://lulla.example.com/manifest.webmanifest');
});
