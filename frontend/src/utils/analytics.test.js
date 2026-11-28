import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { readdirSync, readFileSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const sourceRoot = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');

const sourceFiles = (directory) => readdirSync(directory, { withFileTypes: true }).flatMap((entry) => {
  const entryPath = path.join(directory, entry.name);
  if (entry.isDirectory()) return sourceFiles(entryPath);
  return /\.(js|jsx|ts|tsx)$/.test(entry.name) ? [entryPath] : [];
});

describe('Google Analytics event consent gate', () => {
  beforeEach(() => {
    vi.resetModules();
    vi.unstubAllEnvs();
    vi.stubEnv('PROD', true);
    vi.stubEnv('VITE_GA_MEASUREMENT_ID', 'G-TEST123');
    localStorage.clear();
    document.getElementById('tickflow-google-analytics')?.remove();
    window.dataLayer = [];
    delete window.gtag;
    window.__tickflowConsentDefaultSet = false;
  });

  afterEach(() => {
    vi.unstubAllEnvs();
  });

  it('does not queue a phrase_click event when analytics consent is withdrawn', async () => {
    localStorage.setItem('tickflow_consent_v1', JSON.stringify({ necessary: true, analytics: false }));
    const { initializeConsentMode, trackAnalyticsEvent } = await import('./analytics');

    initializeConsentMode();
    trackAnalyticsEvent('phrase_click', { phrase: 'inflation pressure' });

    const phraseEvents = window.dataLayer.filter((entry) => entry[0] === 'event' && entry[1] === 'phrase_click');
    expect(phraseEvents).toHaveLength(0);
    expect(document.getElementById('tickflow-google-analytics')).toBeNull();
  });

  it('blocks phrase_click after consent is withdrawn in an already initialized session', async () => {
    localStorage.setItem('tickflow_consent_v1', JSON.stringify({ necessary: true, analytics: true }));
    const { updateAnalyticsConsent, trackAnalyticsEvent } = await import('./analytics');

    updateAnalyticsConsent(true);
    expect(document.getElementById('tickflow-google-analytics')).not.toBeNull();

    // ConsentManager persists the new preference before calling updateAnalyticsConsent(false).
    localStorage.setItem('tickflow_consent_v1', JSON.stringify({ necessary: true, analytics: false }));
    updateAnalyticsConsent(false);
    trackAnalyticsEvent('phrase_click', { phrase: 'inflation pressure' });

    const phraseEvents = window.dataLayer.filter((entry) => entry[0] === 'event' && entry[1] === 'phrase_click');
    expect(phraseEvents).toHaveLength(0);
    // The loaded script may remain in this SPA document; event dispatch must still be blocked.
    expect(document.getElementById('tickflow-google-analytics')).not.toBeNull();
  });

  it('queues exactly one phrase_click event with its phrase payload when consent is granted', async () => {
    localStorage.setItem('tickflow_consent_v1', JSON.stringify({ necessary: true, analytics: true }));
    const { updateAnalyticsConsent, trackAnalyticsEvent } = await import('./analytics');

    updateAnalyticsConsent(true);
    trackAnalyticsEvent('phrase_click', { phrase: 'inflation pressure' });

    const phraseEvents = window.dataLayer.filter((entry) => entry[0] === 'event' && entry[1] === 'phrase_click');
    expect(phraseEvents).toHaveLength(1);
    expect(phraseEvents[0][2]).toEqual({ phrase: 'inflation pressure' });
    expect(document.getElementById('tickflow-google-analytics')).not.toBeNull();
  });

  it('prevents direct Google Analytics event calls outside the analytics utility', () => {
    const directEventCall = /\b(?:window\.)?gtag\s*\(\s*['"]event['"]/;
    const bypasses = sourceFiles(sourceRoot)
      .filter((filePath) => path.resolve(filePath) !== path.resolve(sourceRoot, 'utils/analytics.js'))
      .filter((filePath) => directEventCall.test(readFileSync(filePath, 'utf8')));

    expect(bypasses).toEqual([]);
  });
});
