import test from 'node:test';
import assert from 'node:assert/strict';
import { minutesLeft, formatRemaining, trayTooltipText, TRAY_TOOLTIP_MAX } from '../src/tray-tooltip.js';
import { readText } from './helpers/read-text.js';

const app = readText('../src/app.js', import.meta.url);
const rust = readText('../src-tauri/src/main.rs', import.meta.url);
const caps = JSON.parse(readText('../src-tauri/capabilities/default.json', import.meta.url));

test('remaining time is the live clock, rounded up, and never reads 00:00:00 early', () => {
  assert.equal(minutesLeft(0), 0);
  assert.equal(minutesLeft(1), 1);
  assert.equal(minutesLeft(60000), 1);
  assert.equal(minutesLeft(60001), 2);
  assert.equal(formatRemaining(30000), '00:00:30');
  assert.equal(formatRemaining(23 * 60000), '00:23:00');
  assert.equal(formatRemaining((83 * 60 - 5) * 1000), '01:22:55');
  assert.equal(formatRemaining(120 * 60000), '02:00:00');
  assert.equal(formatRemaining(42 * 60000), '00:42:00');
});

test('English and Bangla tooltip text, no title, counted in hours minutes and seconds', () => {
  assert.equal(
    trayTooltipText({ available: [{ name: 'Isha', msLeft: (5 * 60 + 17) * 60000 }], next: { name: 'Fajr', ms: (6 * 60 + 2) * 60000 }, lang: 'en' }),
    'Isha: 05:17:00 left\nNext: Fajr in 06:02:00'
  );
  assert.equal(
    trayTooltipText({ available: [{ name: 'Isha', msLeft: 42 * 60000 }], next: { name: 'Fajr', ms: 50 * 60000 }, lang: 'en' }),
    'Isha: 00:42:00 left\nNext: Fajr in 00:50:00'
  );
  assert.equal(
    trayTooltipText({ available: [{ name: 'ইশা', msLeft: (5 * 60 + 17) * 60000 }], next: { name: 'ফজর', ms: (6 * 60 + 2) * 60000 }, lang: 'bn' }),
    'ইশা: ০৫:১৭:০০ বাকি\nএরপর: ফজর ০৬:০২:০০ পরে'
  );
  assert.doesNotMatch(trayTooltipText({ available: [{ name: 'আসর', msLeft: 600 * 60000 }], lang: 'bn' }), /[0-9]/);
  assert.equal(trayTooltipText({ next: { name: 'Asr', ms: 83 * 60000 }, lang: 'en' }), 'Next: Asr in 01:23:00');
  assert.equal(trayTooltipText({ name: 'Asr', ms: 83 * 60000, lang: 'en' }), 'Next: Asr in 01:23:00');
  assert.equal(trayTooltipText({ lang: 'en' }), '');
  assert.equal(trayTooltipText({ lang: 'bn' }), '');
  const long = trayTooltipText({
    available: [{ name: 'Qiyam-al-Layl-the-night-prayer-with-a-very-long-name', msLeft: 60000 }, { name: 'x'.repeat(80), msLeft: 60000 }],
    next: { name: 'Fajr', ms: 60000 },
    lang: 'en'
  });
  assert.ok(long.length <= TRAY_TOOLTIP_MAX);
  assert.match(long, /Next: Fajr/);
});

test('tray tooltip is wired cheaply and the tray keeps its menu', () => {
  assert.match(rust, /TrayIconBuilder::with_id\("main"\)/);
  assert.match(rust, /\.menu\(&menu\)/);
  assert.match(rust, /"open" =>/);
  assert.match(rust, /"exit" => app\.exit\(0\)/);
  assert.ok(caps.permissions.includes('core:tray:allow-set-tooltip'));
  assert.ok(caps.permissions.includes('core:tray:allow-get-by-id'));
  assert.match(app, /TrayIcon\.getById\('main'\)/);
  assert.match(app, /if \(text === lastTrayTooltip\) return;/);
  assert.match(app, /checkNotifications\(\);\n    updateTrayTooltip\(\);\n  \}, 15000\);/);
  assert.match(app, /window\.__TAURI_INTERNALS__/);
});

test('v2.4.0: the tray tooltip lists available events then the next obligatory prayer, never a forbidden interval', () => {
  const fn = app.slice(app.indexOf('function updateTrayTooltip'), app.indexOf('function updateTrayTooltip') + 900);
  assert.match(fn, /getNextPrayer\(now\)/);
  assert.match(fn, /getActiveEvents\(now\)/);
  assert.doesNotMatch(fn, /prohibit|forbidden|interval/i);
  assert.doesNotMatch(fn, /TRAY_APP_NAME|Prayer Times\\n/);
});
