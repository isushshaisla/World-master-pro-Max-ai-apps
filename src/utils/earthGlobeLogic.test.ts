import test from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import { GLOBE_LOCATIONS, INDIA_OFFICIAL_COUNTS } from '../data/earthLocations';
import {
  buildSpokenLocationAnnouncement,
  clampLatitude,
  computeGlobeCameraDistance,
  computeGreatCircleDistanceKm,
  countryCodeToFlagEmoji,
  findBestLocalLocationMatch,
  formatDistanceKm,
  formatGlobeLocationPromptBlock,
  formatRightTime,
  getIndiaStatesAndUTs,
  getLocationKindLabel,
  getLocationsForState,
  getMarkedLocationObjects,
  getSatelliteProjectedLocations,
  getVisibleProjectedLocations,
  hitTestLocation,
  latLngToMercatorNorm,
  mapNominatimResultToGlobeLocation,
  mergeUniqueLocations,
  normalizeLongitude,
  panMercatorLatLng,
  projectLatLngToPerspectiveSphere,
  projectLatLngToSphere,
  toggleMarkedLocation,
} from './earthGlobeLogic';
import { computeMercatorTileEquirectRow } from './earthTextureEngine';

test('GLOBE_LOCATIONS includes all 28 Indian states, 8 UTs, cities/villages across all 36, and countries', () => {
  const states = GLOBE_LOCATIONS.filter((l) => l.kind === 'indian-state');
  const uts = GLOBE_LOCATIONS.filter((l) => l.kind === 'indian-ut');
  const cities = GLOBE_LOCATIONS.filter((l) => l.kind === 'indian-city');
  const villages = GLOBE_LOCATIONS.filter((l) => l.kind === 'indian-village');
  const countries = GLOBE_LOCATIONS.filter((l) => l.kind === 'country');

  assert.equal(states.length, INDIA_OFFICIAL_COUNTS.states);
  assert.equal(uts.length, INDIA_OFFICIAL_COUNTS.unionTerritories);
  assert.ok(cities.length >= 60);
  assert.ok(villages.length >= 20);
  assert.ok(countries.length >= 30);

  // Every single one of India's 36 states/UTs must have official city & village counts + at least one named city/village
  for (const st of getIndiaStatesAndUTs()) {
    assert.ok(typeof st.totalCitiesCount === 'number' && st.totalCitiesCount > 0, `${st.name} cities count`);
    assert.ok(typeof st.totalVillagesCount === 'number' && st.totalVillagesCount > 0, `${st.name} villages count`);
    assert.ok(getLocationsForState(st.id).length >= 1, `${st.name} has named places`);
  }
});

test('normalizeLongitude and clampLatitude stay within bounds', () => {
  assert.equal(normalizeLongitude(190), -170);
  assert.equal(normalizeLongitude(-190), 170);
  assert.equal(clampLatitude(95), 80);
  assert.equal(clampLatitude(-95), -80);
});

test('projectLatLngToSphere marks front hemisphere visible and antipode hidden', () => {
  const front = projectLatLngToSphere(22.98, 87.85, 22.98, 87.85, 200, 200, 120);
  assert.equal(front.visible, true);
  assert.ok(Math.abs(front.x - 200) < 0.01);
  assert.ok(Math.abs(front.y - 200) < 0.01);
  assert.ok(front.z > 0.99);

  const back = projectLatLngToSphere(-22.98, -92.15, 22.98, 87.85, 200, 200, 120);
  assert.equal(back.visible, false);
  assert.ok(back.z < 0);
});

test('toggleMarkedLocation adds and removes green marks cleanly', () => {
  const added = toggleMarkedLocation([], 'in-wb');
  assert.deepEqual(added, ['in-wb']);

  const addedSecond = toggleMarkedLocation(added, 'city-kolkata');
  assert.deepEqual(addedSecond, ['in-wb', 'city-kolkata']);

  const removed = toggleMarkedLocation(addedSecond, 'in-wb');
  assert.deepEqual(removed, ['city-kolkata']);

  const cleared = toggleMarkedLocation(removed, 'city-kolkata');
  assert.deepEqual(cleared, []);
});

test('getVisibleProjectedLocations keeps green-marked states visible at low zoom and shows cities at deep zoom', () => {
  const lowZoom = getVisibleProjectedLocations(
    GLOBE_LOCATIONS,
    ['in-jk'],
    22,
    82,
    300,
    200,
    140,
    1.0
  );
  assert.ok(lowZoom.some((item) => item.location.id === 'in-jk' && item.isMarked));
  assert.ok(lowZoom.some((item) => item.location.id === 'country-in'));
  assert.equal(lowZoom.some((item) => item.location.id === 'city-kolkata'), false);

  const deepZoom = getVisibleProjectedLocations(
    GLOBE_LOCATIONS,
    [],
    22.5726,
    88.3639,
    300,
    200,
    560,
    4.6
  );
  assert.ok(deepZoom.some((item) => item.location.id === 'city-kolkata'));
});

test('hitTestLocation matches tapped label or pin inside generous touch radius', () => {
  const projected = getVisibleProjectedLocations(
    GLOBE_LOCATIONS,
    [],
    22.98,
    87.85,
    300,
    200,
    260,
    2.6
  );
  const wbProj = projected.find((p) => p.location.id === 'in-wb');
  assert.ok(wbProj);

  const hit = hitTestLocation(wbProj.x + 6, wbProj.y - 12, projected, 30);
  assert.equal(hit?.id, 'in-wb');

  const miss = hitTestLocation(-999, -999, projected, 30);
  assert.equal(miss, null);
});

test('formatRightTime and getLocationKindLabel format IST/global times and distinctions accurately', () => {
  const fixedNow = Date.UTC(2026, 11, 21, 10, 30, 0); // 10:30:00 UTC = 4:00:00 PM IST
  const ist = formatRightTime('Asia/Kolkata', fixedNow);
  assert.equal(ist.tzName, 'IST');
  assert.match(ist.timeWithSeconds, /04:00:00 PM/);

  const ny = formatRightTime('America/New_York', fixedNow);
  assert.match(ny.timeWithSeconds, /05:30:00 AM/);

  assert.equal(getLocationKindLabel('indian-state', 'bn'), 'রাজ্য');
  assert.equal(getLocationKindLabel('indian-city', 'bn'), 'শহর');
  assert.equal(getLocationKindLabel('indian-village', 'bn'), 'গ্রাম');
});

test('formatGlobeLocationPromptBlock reflects active green marks with right time and counts vs NONE state', () => {
  const fixedNow = Date.UTC(2026, 11, 21, 10, 30, 0);
  const markedBlock = formatGlobeLocationPromptBlock(
    ['in-wb', 'city-kolkata'],
    GLOBE_LOCATIONS,
    fixedNow
  );
  assert.match(markedBlock, /ACTIVE GREEN MARKS \(2\)/);
  assert.match(markedBlock, /West Bengal/);
  assert.match(markedBlock, /Kolkata/);
  assert.match(markedBlock, /Type: State/);
  assert.match(markedBlock, /Type: City/);
  assert.match(markedBlock, /04:00:00 PM IST/);
  assert.match(markedBlock, /40,203/);

  const clearedBlock = formatGlobeLocationPromptBlock([], GLOBE_LOCATIONS, fixedNow);
  assert.match(clearedBlock, /ACTIVE GREEN MARKS: NONE/);
  assert.match(clearedBlock, /28 States, 8 Union Territories/);
  assert.match(clearedBlock, /04:00:00 PM IST/);

  const objs = getMarkedLocationObjects(['in-wb']);
  assert.equal(objs.length, 1);
  assert.equal(objs[0].bengaliName, 'পশ্চিমবঙ্গ');

  const murshidabadBlock = formatGlobeLocationPromptBlock(
    ['city-murshidabad'],
    GLOBE_LOCATIONS,
    fixedNow
  );
  assert.match(murshidabadBlock, /2,239/);
  assert.match(murshidabadBlock, /65/);
  assert.match(murshidabadBlock, /2,311/);
});

test('Mercator satellite projection maps Murshidabad accurately and pans smoothly', () => {
  const norm = latLngToMercatorNorm(24.1759, 88.2802);
  assert.ok(norm.x > 0.7 && norm.x < 0.8);
  assert.ok(norm.y > 0.4 && norm.y < 0.5);

  const satProjected = getSatelliteProjectedLocations(
    GLOBE_LOCATIONS,
    ['city-murshidabad'],
    24.1759,
    88.2802,
    300,
    200,
    600,
    400,
    16
  );
  const murshid = satProjected.find((p) => p.location.id === 'city-murshidabad');
  assert.ok(murshid);
  assert.ok(Math.abs(murshid.x - 300) < 0.5);
  assert.ok(Math.abs(murshid.y - 200) < 0.5);

  const panned = panMercatorLatLng(24.1759, 88.2802, 100, 100, 16);
  assert.ok(panned.lat > 24.1759);
  assert.ok(panned.lng < 88.2802);
});

test('Three.js PerspectiveCamera sphere rotation matches projectLatLngToPerspectiveSphere sub-pixel accurately', () => {
  const cssW = 660;
  const cssH = 440;
  const cx = cssW / 2;
  const cy = cssH / 2;
  const fovDeg = 34;
  const radiusPx = Math.min(cssW, cssH) * 0.41 * 1.45;
  const camDist = computeGlobeCameraDistance(radiusPx, cssH, fovDeg);
  const centerLat = 22.5;
  const centerLng = 81.8;

  const camera = new THREE.PerspectiveCamera(fovDeg, cssW / cssH, 0.1, 120);
  camera.position.set(0, 0, camDist);
  camera.lookAt(0, 0, 0);
  camera.updateMatrixWorld();
  camera.updateProjectionMatrix();

  const euler = new THREE.Euler(
    centerLat * (Math.PI / 180),
    -(Math.PI / 2 + centerLng * (Math.PI / 180)),
    0,
    'XYZ'
  );

  for (const [lat, lng] of [
    [24.1759, 88.2802], // Murshidabad
    [28.6139, 77.209], // New Delhi
    [19.076, 72.8777], // Mumbai
    [51.5072, -0.1276], // London
  ]) {
    // Three.js SphereGeometry UV vertex convention: u = (lng + 180) / 360, phi = u * 2pi, theta = (90 - lat) * rad
    const phi = ((lng + 180) / 360) * Math.PI * 2;
    const theta = (90 - lat) * (Math.PI / 180);
    const pt = new THREE.Vector3(
      -Math.cos(phi) * Math.sin(theta),
      Math.cos(theta),
      Math.sin(phi) * Math.sin(theta)
    );
    pt.applyEuler(euler);
    pt.project(camera);

    const threeX = (pt.x * 0.5 + 0.5) * cssW;
    const threeY = (-pt.y * 0.5 + 0.5) * cssH;

    const ours = projectLatLngToPerspectiveSphere(
      lat,
      lng,
      centerLat,
      centerLng,
      cx,
      cy,
      cssH,
      camDist,
      fovDeg
    );

    assert.ok(Math.abs(threeX - ours.x) < 0.05, `X mismatch for ${lat},${lng}`);
    assert.ok(Math.abs(threeY - ours.y) < 0.05, `Y mismatch for ${lat},${lng}`);
  }
});

test('Mercator-to-Equirectangular row mapping handles Bengal latitude and clips poles cleanly', () => {
  const H = 1024;
  // Equator row ~512 falls in z=2 ty=2 top edge or ty=1 bottom edge
  const eqRow = computeMercatorTileEquirectRow(512, H, 2, 2, 256);
  assert.ok(eqRow !== null && eqRow >= 0 && eqRow <= 10);

  // Murshidabad (~24.18N => ey ~ (90-24.18)/180 * 1024 = 374) falls inside z=2 ty=1
  const murshRow = computeMercatorTileEquirectRow(374, H, 2, 1, 256);
  assert.ok(murshRow !== null && murshRow > 150 && murshRow < 256);

  // Extreme north/south pole outside Web Mercator +/-85.0511 returns null
  assert.equal(computeMercatorTileEquirectRow(2, H, 2, 0, 256), null);
  assert.equal(computeMercatorTileEquirectRow(1021, H, 2, 3, 256), null);
});

test('computeGreatCircleDistanceKm and formatDistanceKm calculate accurate geodesic distances in kilometers', () => {
  // Kolkata (22.5726, 88.3639) to New Delhi (28.6139, 77.209) is ~1305 km
  const distKolkataDelhi = computeGreatCircleDistanceKm(22.5726, 88.3639, 28.6139, 77.209);
  assert.ok(distKolkataDelhi > 1250 && distKolkataDelhi < 1360, `Distance was ${distKolkataDelhi}`);

  // London to Paris is ~343 km
  const distLondonParis = computeGreatCircleDistanceKm(51.5074, -0.1278, 48.8566, 2.3522);
  assert.ok(distLondonParis > 320 && distLondonParis < 370, `Distance was ${distLondonParis}`);

  assert.equal(formatDistanceKm(distKolkataDelhi, 'en'), `${distKolkataDelhi.toLocaleString('en-US')} km`);
  assert.equal(formatDistanceKm(distKolkataDelhi, 'bn'), `${distKolkataDelhi.toLocaleString('en-US')} কি.মি.`);
  assert.equal(formatDistanceKm(distKolkataDelhi, 'hi'), `${distKolkataDelhi.toLocaleString('en-US')} किमी`);
});

test('mapNominatimResultToGlobeLocation converts live search results and flags cleanly', () => {
  assert.equal(countryCodeToFlagEmoji('bd'), '🇧🇩');
  assert.equal(countryCodeToFlagEmoji('jp'), '🇯🇵');
  assert.equal(countryCodeToFlagEmoji(''), undefined);

  const mapped = mapNominatimResultToGlobeLocation(
    {
      place_id: 987654,
      lat: '24.8949',
      lon: '91.8687',
      name: 'Sylhet',
      display_name: 'Sylhet, Sylhet Division, Bangladesh',
      type: 'city',
      addresstype: 'city',
      address: {
        city: 'Sylhet',
        state: 'Sylhet Division',
        country: 'Bangladesh',
        country_code: 'bd',
      },
    },
    'bn'
  );
  assert.ok(mapped);
  assert.equal(mapped.id, 'live-987654');
  assert.equal(mapped.name, 'Sylhet');
  assert.equal(mapped.country, 'Bangladesh');
  assert.equal(mapped.parentStateName, 'Sylhet Division');
  assert.equal(mapped.timeZone, 'Asia/Dhaka');
  assert.equal(mapped.flagEmoji, '🇧🇩');
  assert.equal(mapped.kind, 'indian-city');

  assert.equal(mapNominatimResultToGlobeLocation({ lat: 'abc', lon: 'xyz' }), null);
});

test('findBestLocalLocationMatch, mergeUniqueLocations, and buildSpokenLocationAnnouncement work accurately', () => {
  const jp = findBestLocalLocationMatch('জাপান');
  assert.equal(jp?.id, 'country-jp');

  const kol = findBestLocalLocationMatch('kolkata');
  assert.equal(kol?.id, 'city-kolkata');

  const merged = mergeUniqueLocations(
    jp ? [jp] : [],
    [
      {
        id: 'live-dup',
        name: 'Japan',
        bengaliName: 'জাপান',
        hindiName: 'जापान',
        country: 'Japan',
        kind: 'country',
        lat: 36,
        lng: 138,
        priority: 4,
        timeZone: 'Asia/Tokyo',
      },
      {
        id: 'live-sylhet',
        name: 'Sylhet',
        bengaliName: 'Sylhet',
        hindiName: 'Sylhet',
        country: 'Bangladesh',
        kind: 'indian-city',
        lat: 24.89,
        lng: 91.86,
        priority: 4,
        timeZone: 'Asia/Dhaka',
      },
    ]
  );
  assert.equal(merged.length, 2);
  assert.equal(merged[1].id, 'live-sylhet');

  const fixedNow = Date.UTC(2026, 11, 21, 10, 30, 0);
  assert.ok(jp);
  const bnSpeech = buildSpokenLocationAnnouncement(jp, 'bn', fixedNow, '4,900 কি.মি.');
  assert.match(bnSpeech, /জাপান/);
  assert.match(bnSpeech, /দেশ/);
  assert.match(bnSpeech, /4,900 কি\.মি\./);

  const enSpeech = buildSpokenLocationAnnouncement(jp, 'en', fixedNow);
  assert.match(enSpeech, /Japan/);
  assert.match(enSpeech, /Local time is/);
});


