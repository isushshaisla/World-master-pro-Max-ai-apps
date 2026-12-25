import { feature } from 'topojson-client';
import type { Topology, GeometryCollection } from 'topojson-specification';
import countries110m from 'world-atlas/countries-110m.json';

const DEG_TO_RAD = Math.PI / 180;
const MAX_MERCATOR_LAT = 85.05112878;

const ESRI_TILE_URL = (z: number, y: number, x: number) =>
  `https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/${z}/${y}/${x}`;

/**
 * Maps an equirectangular pixel row `ey` (in `[0, eqH)`) into the corresponding
 * row index inside a Web Mercator tile `(z, ty)` of height `tileSize`.
 * Returns `null` when the latitude lies outside Web Mercator bounds or outside the tile.
 */
export function computeMercatorTileEquirectRow(
  ey: number,
  eqH: number,
  z: number,
  ty: number,
  tileSize: number
): number | null {
  if (eqH <= 0 || tileSize <= 0) return null;
  const latDeg = 90 - ((ey + 0.5) / eqH) * 180;
  if (latDeg > MAX_MERCATOR_LAT || latDeg < -MAX_MERCATOR_LAT) {
    return null;
  }

  const latRad = latDeg * DEG_TO_RAD;
  const n = Math.pow(2, z);
  const mercNormY =
    0.5 - Math.log(Math.tan(latRad) + 1 / Math.cos(latRad)) / (2 * Math.PI);
  const globalTileY = mercNormY * n;
  const localRow = (globalTileY - ty) * tileSize;

  if (localRow < -0.5 || localRow > tileSize - 0.5) {
    return null;
  }
  return Math.max(0, Math.min(tileSize - 1, localRow));
}

function drawPolygonRing(
  ctx: CanvasRenderingContext2D,
  ring: number[][],
  w: number,
  h: number
) {
  if (ring.length < 3) return;
  let prevLng = ring[0][0];
  ctx.moveTo(((prevLng + 180) / 360) * w, ((90 - ring[0][1]) / 180) * h);
  for (let i = 1; i < ring.length; i++) {
    const [lng, lat] = ring[i];
    const x = ((lng + 180) / 360) * w;
    const y = ((90 - lat) / 180) * h;
    if (Math.abs(lng - prevLng) > 180) {
      ctx.moveTo(x, y);
    } else {
      ctx.lineTo(x, y);
    }
    prevLng = lng;
  }
  ctx.closePath();
}

function drawWorldLandmasses(
  ctx: CanvasRenderingContext2D,
  w: number,
  h: number,
  fillStyle: string,
  strokeStyle?: string,
  lineWidth = 1
) {
  try {
    const topo = countries110m as unknown as Topology<{
      countries: GeometryCollection<{ name?: string }>;
    }>;
    const geo = feature(topo, topo.objects.countries);

    ctx.beginPath();
    for (const feat of geo.features) {
      const geom = feat.geometry;
      if (!geom) continue;
      if (geom.type === 'Polygon') {
        for (const ring of geom.coordinates) {
          drawPolygonRing(ctx, ring, w, h);
        }
      } else if (geom.type === 'MultiPolygon') {
        for (const poly of geom.coordinates) {
          for (const ring of poly) {
            drawPolygonRing(ctx, ring, w, h);
          }
        }
      }
    }
    ctx.fillStyle = fillStyle;
    ctx.fill();
    if (strokeStyle) {
      ctx.strokeStyle = strokeStyle;
      ctx.lineWidth = lineWidth;
      ctx.stroke();
    }
  } catch {
    // fallback if topojson fails to parse
  }
}

/**
 * Generates crisp procedural equirectangular Albedo, Roughness, and Bump maps
 * using real world country geometry so the 3D Earth looks realistic immediately
 * before live Esri World Imagery satellite tiles finish streaming in.
 */
export function paintProceduralEarthMaps(
  albedoCanvas: HTMLCanvasElement,
  roughnessCanvas: HTMLCanvasElement,
  bumpCanvas: HTMLCanvasElement
): void {
  // 1. Albedo Map
  const aCtx = albedoCanvas.getContext('2d');
  if (aCtx) {
    const w = albedoCanvas.width;
    const h = albedoCanvas.height;

    const oceanGrad = aCtx.createLinearGradient(0, 0, 0, h);
    oceanGrad.addColorStop(0.0, '#10284a');
    oceanGrad.addColorStop(0.14, '#0c3563');
    oceanGrad.addColorStop(0.5, '#084178');
    oceanGrad.addColorStop(0.86, '#0c3563');
    oceanGrad.addColorStop(1.0, '#0f2544');
    aCtx.fillStyle = oceanGrad;
    aCtx.fillRect(0, 0, w, h);

    // Subtle ocean bathymetry shimmer bands
    aCtx.fillStyle = 'rgba(56, 189, 248, 0.06)';
    for (let i = 0; i < 42; i++) {
      const rx = ((i * 197 + 43) % w);
      const ry = ((i * 131 + 29) % (h * 0.76)) + h * 0.12;
      const rw = 80 + (i % 5) * 44;
      const rh = 18 + (i % 4) * 10;
      aCtx.beginPath();
      aCtx.ellipse(rx, ry, rw, rh, 0, 0, Math.PI * 2);
      aCtx.fill();
    }

    // Real world land silhouette base
    drawWorldLandmasses(aCtx, w, h, '#286448', 'rgba(134, 239, 172, 0.28)', 0.9);

    // Biome latitude tinting over land using source-atop masked by another pass
    const landMask = document.createElement('canvas');
    landMask.width = w;
    landMask.height = h;
    const mCtx = landMask.getContext('2d');
    if (mCtx) {
      drawWorldLandmasses(mCtx, w, h, '#ffffff');
      mCtx.globalCompositeOperation = 'source-in';
      const biomeGrad = mCtx.createLinearGradient(0, 0, 0, h);
      biomeGrad.addColorStop(0.0, '#d8e4ec'); // Arctic ice
      biomeGrad.addColorStop(0.11, '#8ba394');
      biomeGrad.addColorStop(0.24, '#3d7047'); // Boreal / temperate
      biomeGrad.addColorStop(0.36, '#8f7d52'); // Subtropical desert belt
      biomeGrad.addColorStop(0.5, '#1e6939'); // Equatorial rainforest
      biomeGrad.addColorStop(0.65, '#86784d'); // Southern arid
      biomeGrad.addColorStop(0.79, '#3e6e48');
      biomeGrad.addColorStop(0.9, '#cbd8e2'); // Antarctic ice
      biomeGrad.addColorStop(1.0, '#e6eef5');
      mCtx.fillStyle = biomeGrad;
      mCtx.fillRect(0, 0, w, h);

      aCtx.globalAlpha = 0.78;
      aCtx.drawImage(landMask, 0, 0);
      aCtx.globalAlpha = 1.0;
    }

    // Subtle polar ice caps
    const northCap = aCtx.createLinearGradient(0, 0, 0, h * 0.11);
    northCap.addColorStop(0, 'rgba(226, 238, 248, 0.85)');
    northCap.addColorStop(1, 'rgba(226, 238, 248, 0)');
    aCtx.fillStyle = northCap;
    aCtx.fillRect(0, 0, w, h * 0.11);

    const southCap = aCtx.createLinearGradient(0, h * 0.88, 0, h);
    southCap.addColorStop(0, 'rgba(226, 238, 248, 0)');
    southCap.addColorStop(1, 'rgba(226, 238, 248, 0.92)');
    aCtx.fillStyle = southCap;
    aCtx.fillRect(0, h * 0.88, w, h * 0.12);
  }

  // 2. Roughness Map (Oceans glossy ~0.34, Land matte ~0.88)
  const rCtx = roughnessCanvas.getContext('2d');
  if (rCtx) {
    const w = roughnessCanvas.width;
    const h = roughnessCanvas.height;
    rCtx.fillStyle = '#585858';
    rCtx.fillRect(0, 0, w, h);
    drawWorldLandmasses(rCtx, w, h, '#e2e2e2');
  }

  // 3. Bump Map (Elevated continents)
  const bCtx = bumpCanvas.getContext('2d');
  if (bCtx) {
    const w = bumpCanvas.width;
    const h = bumpCanvas.height;
    bCtx.fillStyle = '#181818';
    bCtx.fillRect(0, 0, w, h);
    drawWorldLandmasses(bCtx, w, h, '#8c8c8c', '#b4b4b4', 1.4);
  }
}

/**
 * Generates a soft translucent global cloud cover layer.
 */
export function paintProceduralCloudCanvas(cloudCanvas: HTMLCanvasElement): void {
  const ctx = cloudCanvas.getContext('2d');
  if (!ctx) return;
  const w = cloudCanvas.width;
  const h = cloudCanvas.height;
  ctx.clearRect(0, 0, w, h);

  for (let i = 0; i < 160; i++) {
    const x = ((i * 223 + 37) % w);
    const y = ((i * 109 + 41) % (h * 0.84)) + h * 0.08;
    const rx = 28 + (i % 7) * 18;
    const ry = 8 + (i % 5) * 6;
    const alpha = 0.08 + (i % 4) * 0.045;

    const grad = ctx.createRadialGradient(x, y, 2, x, y, rx);
    grad.addColorStop(0, `rgba(248, 252, 255, ${alpha.toFixed(3)})`);
    grad.addColorStop(1, 'rgba(248, 252, 255, 0)');
    ctx.fillStyle = grad;
    ctx.beginPath();
    ctx.ellipse(x, y, rx, ry, ((i % 9) - 4) * 0.08, 0, Math.PI * 2);
    ctx.fill();
  }
}

/**
 * Streams real Esri World Imagery global tiles (z=2 = 16 tiles) and projects them
 * cleanly from Web Mercator into the equirectangular albedo canvas texture.
 * Returns a cancellation function for clean disposal.
 */
export function startEsriGlobalSatelliteTextureUpgrade(
  albedoCanvas: HTMLCanvasElement,
  onReadyOrUpdate: () => void
): () => void {
  let cancelled = false;
  const ctx = albedoCanvas.getContext('2d');
  if (!ctx) return () => {};

  const eqW = albedoCanvas.width;
  const eqH = albedoCanvas.height;
  const z = 2;
  const n = Math.pow(2, z);
  const tileW = eqW / n;

  // Scratch canvas for pixel-accurate Mercator-to-Equirectangular row warping
  const scratch = document.createElement('canvas');
  scratch.width = 256;
  scratch.height = 256;
  const sCtx = scratch.getContext('2d', { willReadFrequently: true });

  const eqRowStartForTile = new Array<number>(n);
  const eqRowEndForTile = new Array<number>(n);
  for (let ty = 0; ty < n; ty++) {
    let first = -1;
    let last = -1;
    for (let ey = 0; ey < eqH; ey++) {
      const row = computeMercatorTileEquirectRow(ey, eqH, z, ty, 256);
      if (row !== null) {
        if (first === -1) first = ey;
        last = ey;
      }
    }
    eqRowStartForTile[ty] = first;
    eqRowEndForTile[ty] = last;
  }

  let loadedCount = 0;

  for (let ty = 0; ty < n; ty++) {
    const startEy = eqRowStartForTile[ty];
    const endEy = eqRowEndForTile[ty];
    if (startEy === -1 || endEy === -1) continue;

    for (let tx = 0; tx < n; tx++) {
      const img = new Image();
      img.crossOrigin = 'anonymous';
      img.onload = () => {
        if (cancelled || !sCtx) return;
        try {
          sCtx.clearRect(0, 0, 256, 256);
          sCtx.drawImage(img, 0, 0, 256, 256);
          const dx = Math.floor(tx * tileW);
          const dw = Math.ceil(tileW) + 1;

          for (let ey = startEy; ey <= endEy; ey++) {
            const srcRow = computeMercatorTileEquirectRow(ey, eqH, z, ty, 256);
            if (srcRow === null) continue;
            ctx.drawImage(scratch, 0, Math.floor(srcRow), 256, 1, dx, ey, dw, 1);
          }

          loadedCount++;
          if (loadedCount >= 2 || loadedCount === n * n) {
            onReadyOrUpdate();
          }
        } catch {
          // Ignore CORS-tainted draw errors silently
        }
      };
      img.src = ESRI_TILE_URL(z, ty, tx);
    }
  }

  return () => {
    cancelled = true;
  };
}
