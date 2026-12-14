/* v5.4.0: Mercury from DE442, IAU spin, live tray clock. */
import test from 'node:test';
import assert from 'node:assert/strict';
import { PLANETS, planetEquatorial, planetSpinDegrees, sunSpinDegrees, moonLibrationDegrees, planetAngular, fittedDiscRadii, LOWEST_VISIBLE_RADIUS, plateScalePerDegree, astrolabeDiscRadius, sunPlateRadius, planetFloorRadius } from '../src/planets.js';
import { plateRadiusOf } from '../src/astrolabe.js';
import { siPlanetMarkup } from '../src/sky-instrument.js';
import { formatRemaining } from '../src/tray-tooltip.js';
import { readText } from './helpers/read-text.js';

const app = readText('../src/app.js', import.meta.url);
const globe = readText('../src/sky-globe.js', import.meta.url);

test('v5.4.0 Mercury is on the plate, from the ephemeris, and a floor lift does not move Jupiter', () => {
  assert.ok(PLANETS.includes('mercury'));
  const mark = siPlanetMarkup('mercury', 'Mercury');
  assert.match(mark, /sky\/mercury\.png/);
  assert.match(mark, /data-tip="planet"/);
  const now = new Date('2026-12-14T12:00:00Z');
  const eq = planetEquatorial('mercury', now);
  assert.ok(eq.dist > 0.3 && eq.dist < 1.5);
  assert.ok(planetAngular('mercury', eq.dist).ang > 0);
  const spin = planetSpinDegrees('mercury', now);
  const later = planetSpinDegrees('mercury', new Date(now.getTime() + 86400000));
  assert.notEqual(spin, later);
  assert.ok(planetSpinDegrees('jupiter', new Date(now.getTime() + 1000)) !== planetSpinDegrees('jupiter', now));
  const lifted = fittedDiscRadii({ sun: 0.53, mercury: 0.003, jupiter: 0.012 });
  const open = fittedDiscRadii({ sun: 0.53, mercury: 0.02, jupiter: 0.012 });
  assert.equal(lifted.mercury, LOWEST_VISIBLE_RADIUS);
  assert.ok(Math.abs(lifted.jupiter - open.jupiter) < 1e-9);
  assert.match(app, /planetSpinDegrees\(el\.dataset\.planet, now\)/);
  assert.match(app, /setInterval\(\(\) => updateTrayTooltip\(\), 1000\)/);
  assert.match(globe, /jupiter-globe\.png/);
  assert.match(globe, /venus-globe\.png/);
  assert.match(globe, /mars-globe\.png/);
  assert.match(globe, /uMap/);
  assert.match(app, /sunSpinDegrees\(now\)/);
  assert.match(app, /moonLibrationDegrees\(now\)/);
  const spinDay = sunSpinDegrees(now);
  assert.notEqual(spinDay, sunSpinDegrees(new Date(now.getTime() + 86400000)));
  const lib = moonLibrationDegrees(now);
  assert.ok(Math.abs(lib) < 8);
  assert.notEqual(lib, moonLibrationDegrees(new Date(now.getTime() + 10 * 86400000)));
  assert.equal(formatRemaining(4 * 60000 + 45000), '00:04:45');
});

test('v5.4.2 disc size is the plate stereographic scale, and the equator keeps the fitted fraction', () => {
  const plate = 126;
  assert.equal(astrolabeDiscRadius(13.6, -23, -23, plate), 13.6);
  assert.equal(astrolabeDiscRadius(sunPlateRadius(plate), 0, 0, plate), sunPlateRadius(plate));
  assert.ok(Math.abs(plateScalePerDegree(0, plate * 2) / plateScalePerDegree(0, plate) - 2) < 1e-9);
  for (const dec of [-23.44, -10, 0, 10, 23.44]) {
    const h = 1e-3;
    const deriv = Math.abs(plateRadiusOf(dec + h) - plateRadiusOf(dec - h)) / (2 * h) * plate;
    assert.ok(Math.abs(plateScalePerDegree(dec, plate) - deriv) / deriv < 1e-4, `scale at ${dec}`);
  }
  assert.ok(plateScalePerDegree(-23.44, plate) > plateScalePerDegree(0, plate));
  assert.ok(plateScalePerDegree(0, plate) > plateScalePerDegree(23.44, plate));
  const south = astrolabeDiscRadius(sunPlateRadius(plate), -23.44, 0, plate);
  const north = astrolabeDiscRadius(sunPlateRadius(plate), 23.44, 0, plate);
  assert.ok(south > sunPlateRadius(plate) && south < plate * 0.22);
  assert.ok(north < sunPlateRadius(plate) && north > plate * 0.05);
  const wide = astrolabeDiscRadius(sunPlateRadius(plate * 2), -23.44, 0, plate * 2);
  assert.ok(Math.abs(wide / (plate * 2) - south / plate) < 1e-9);
  const jupiter = astrolabeDiscRadius(6.58, 13.4, 0, plate);
  const mars = astrolabeDiscRadius(planetFloorRadius(plate), 11.8, 0, plate);
  assert.ok(jupiter > planetFloorRadius(plate));
  assert.ok(mars < planetFloorRadius(plate));
  assert.ok(jupiter > mars);
  assert.match(app, /astrolabeDiscRadius\(fitted\.sun, sunDec, 0, g\.plateR\)/);
  assert.match(app, /astrolabeDiscRadius\(fitted\.moon, moon\.declination, 0, g\.plateR\)/);
});
