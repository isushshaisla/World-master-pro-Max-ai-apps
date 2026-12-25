import * as THREE from 'three';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';
import type { OrbState } from './voiceOrbLogic';
import {
  paintProceduralCloudCanvas,
  paintProceduralEarthMaps,
  startEsriGlobalSatelliteTextureUpgrade,
} from './earthTextureEngine';

const DEG_TO_RAD = Math.PI / 180;

export interface ThreeGlobeController {
  setView: (lat: number, lng: number, camDist: number) => void;
  setVoiceAtmosphere: (orbState: OrbState, amplitude: number) => void;
  stepClouds: (dtSec: number, reducedMotion: boolean) => void;
  resize: (cssW: number, cssH: number) => void;
  render: () => void;
  isContextLost: () => boolean;
  isSatelliteSurfaceReady: () => boolean;
  dispose: () => void;
}

export function detectSoftwareWebGL(): boolean {
  try {
    const probe = document.createElement('canvas');
    const gl =
      (probe.getContext('webgl2') as WebGL2RenderingContext | null) ||
      (probe.getContext('webgl') as WebGLRenderingContext | null);
    if (!gl) return true;
    const ext = gl.getExtension('WEBGL_debug_renderer_info');
    const param = ext ? ext.UNMASKED_RENDERER_WEBGL : gl.RENDERER;
    const gpu = String(gl.getParameter(param) ?? '');
    gl.getExtension('WEBGL_lose_context')?.loseContext();
    return /SwiftShader|llvmpipe|softpipe|Software|Basic Render/i.test(gpu);
  } catch {
    return true;
  }
}

export function createThreeEarthGlobe(
  mountEl: HTMLElement,
  fovDeg: number = 34,
  onReadyOrUpdate?: () => void
): ThreeGlobeController | null {
  let renderer: THREE.WebGLRenderer;
  const isSoftwareGl = detectSoftwareWebGL();

  try {
    renderer = new THREE.WebGLRenderer({
      antialias: !isSoftwareGl,
      alpha: false,
      powerPreference: 'high-performance',
      preserveDrawingBuffer: false,
    });
  } catch {
    return null;
  }

  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 0.95;
  renderer.setPixelRatio(
    isSoftwareGl ? 1 : Math.min(window.devicePixelRatio || 1, 2)
  );
  renderer.setClearColor(0x020612, 1);

  const domCanvas = renderer.domElement;
  domCanvas.style.width = '100%';
  domCanvas.style.height = '100%';
  domCanvas.style.display = 'block';
  domCanvas.setAttribute('aria-hidden', 'true');
  mountEl.innerHTML = '';
  mountEl.appendChild(domCanvas);

  let contextLost = false;
  const handleContextLost = (e: Event) => {
    e.preventDefault();
    contextLost = true;
  };
  const handleContextRestored = () => {
    contextLost = false;
    onReadyOrUpdate?.();
  };
  domCanvas.addEventListener('webglcontextlost', handleContextLost);
  domCanvas.addEventListener('webglcontextrestored', handleContextRestored);

  const scene = new THREE.Scene();
  scene.background = new THREE.Color(0x020612);

  // Studio Environment (per Three.js skill standard for subtle realistic ocean specular depth)
  const pmrem = new THREE.PMREMGenerator(renderer);
  const envRt = pmrem.fromScene(new RoomEnvironment(), 0.04);
  scene.environment = envRt.texture;
  pmrem.dispose();

  const initW = Math.max(260, mountEl.clientWidth || 500);
  const initH = Math.max(260, mountEl.clientHeight || 380);
  const camera = new THREE.PerspectiveCamera(fovDeg, initW / initH, 0.1, 120);
  camera.position.set(0, 0, 4.2);
  renderer.setSize(initW, initH, false);

  // 3-Point Celestial Lighting (warm sunlight key, cool space fill, cyan-blue rim)
  const hemiLight = new THREE.HemisphereLight(0xa5d8ff, 0x0b1a38, 0.74);
  scene.add(hemiLight);

  const keySunLight = new THREE.DirectionalLight(0xfff4e0, 1.68);
  keySunLight.position.set(-4.2, 2.8, 5.2);
  scene.add(keySunLight);

  const fillLight = new THREE.DirectionalLight(0xbae6fd, 0.44);
  fillLight.position.set(4.5, -1.6, 3.8);
  scene.add(fillLight);

  const rimLight = new THREE.DirectionalLight(0x38bdf8, 0.95);
  rimLight.position.set(3.2, 2.4, -4.5);
  scene.add(rimLight);

  // Procedural + Esri World Imagery Equirectangular Earth Maps
  const albedoCanvas = document.createElement('canvas');
  albedoCanvas.width = 2048;
  albedoCanvas.height = 1024;
  const roughnessCanvas = document.createElement('canvas');
  roughnessCanvas.width = 1024;
  roughnessCanvas.height = 512;
  const bumpCanvas = document.createElement('canvas');
  bumpCanvas.width = 1024;
  bumpCanvas.height = 512;
  const cloudCanvas = document.createElement('canvas');
  cloudCanvas.width = 1024;
  cloudCanvas.height = 512;

  paintProceduralEarthMaps(albedoCanvas, roughnessCanvas, bumpCanvas);
  paintProceduralCloudCanvas(cloudCanvas);

  const maxAniso = Math.min(8, renderer.capabilities.getMaxAnisotropy() || 1);

  const albedoTexture = new THREE.CanvasTexture(albedoCanvas);
  albedoTexture.colorSpace = THREE.SRGBColorSpace;
  albedoTexture.anisotropy = maxAniso;
  albedoTexture.wrapS = THREE.RepeatWrapping;
  albedoTexture.wrapT = THREE.ClampToEdgeWrapping;
  albedoTexture.needsUpdate = true;

  const roughnessTexture = new THREE.CanvasTexture(roughnessCanvas);
  roughnessTexture.anisotropy = maxAniso;
  roughnessTexture.wrapS = THREE.RepeatWrapping;
  roughnessTexture.wrapT = THREE.ClampToEdgeWrapping;
  roughnessTexture.needsUpdate = true;

  const bumpTexture = new THREE.CanvasTexture(bumpCanvas);
  bumpTexture.anisotropy = maxAniso;
  bumpTexture.wrapS = THREE.RepeatWrapping;
  bumpTexture.wrapT = THREE.ClampToEdgeWrapping;
  bumpTexture.needsUpdate = true;

  const cloudTexture = new THREE.CanvasTexture(cloudCanvas);
  cloudTexture.colorSpace = THREE.SRGBColorSpace;
  cloudTexture.anisotropy = maxAniso;
  cloudTexture.wrapS = THREE.RepeatWrapping;
  cloudTexture.wrapT = THREE.ClampToEdgeWrapping;
  cloudTexture.needsUpdate = true;

  const earthGroup = new THREE.Group();
  earthGroup.rotation.order = 'XYZ';
  scene.add(earthGroup);

  const earthGeo = new THREE.SphereGeometry(1, 96, 64);
  const earthMat = new THREE.MeshStandardMaterial({
    map: albedoTexture,
    roughnessMap: roughnessTexture,
    roughness: 1.0,
    metalness: 0.04,
    bumpMap: bumpTexture,
    bumpScale: 0.022,
    envMapIntensity: 0.34,
  });
  const earthMesh = new THREE.Mesh(earthGeo, earthMat);
  earthGroup.add(earthMesh);

  // Subtle Drifting Atmospheric Cloud Layer
  const cloudGeo = new THREE.SphereGeometry(1.013, 64, 48);
  const cloudMat = new THREE.MeshStandardMaterial({
    map: cloudTexture,
    transparent: true,
    opacity: 0.46,
    depthWrite: false,
    roughness: 0.95,
    metalness: 0.0,
    envMapIntensity: 0.16,
  });
  const cloudMesh = new THREE.Mesh(cloudGeo, cloudMat);
  earthGroup.add(cloudMesh);

  // Front-Limb Rayleigh Atmospheric Haze (gives orbital blue scatter near horizon)
  const innerHazeGeo = new THREE.SphereGeometry(1.005, 64, 48);
  const innerHazeMat = new THREE.ShaderMaterial({
    uniforms: {
      glowColor: { value: new THREE.Color('#60a5fa') },
      intensity: { value: 0.65 },
    },
    vertexShader: `
      varying vec3 vNormalView;
      varying vec3 vViewDir;
      void main() {
        vec4 mvPos = modelViewMatrix * vec4(position, 1.0);
        vNormalView = normalize(normalMatrix * normal);
        vViewDir = normalize(-mvPos.xyz);
        gl_Position = projectionMatrix * mvPos;
      }
    `,
    fragmentShader: `
      uniform vec3 glowColor;
      uniform float intensity;
      varying vec3 vNormalView;
      varying vec3 vViewDir;
      void main() {
        float ndv = max(0.0, dot(vViewDir, vNormalView));
        float fresnel = pow(1.0 - ndv, 3.4);
        gl_FragColor = vec4(glowColor, fresnel * intensity);
      }
    `,
    transparent: true,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
    side: THREE.FrontSide,
  });
  const innerHazeMesh = new THREE.Mesh(innerHazeGeo, innerHazeMat);
  earthGroup.add(innerHazeMesh);

  // Outer Rayleigh Atmosphere Halo Shell (BackSide limb glow fading cleanly into space)
  const atmoGeo = new THREE.SphereGeometry(1.095, 64, 48);
  const atmoMat = new THREE.ShaderMaterial({
    uniforms: {
      atmoColor: { value: new THREE.Color('#38bdf8') },
      intensity: { value: 0.82 },
    },
    vertexShader: `
      varying vec3 vNormalView;
      varying vec3 vViewDir;
      void main() {
        vec4 mvPos = modelViewMatrix * vec4(position, 1.0);
        vNormalView = normalize(normalMatrix * normal);
        vViewDir = normalize(-mvPos.xyz);
        gl_Position = projectionMatrix * mvPos;
      }
    `,
    fragmentShader: `
      uniform vec3 atmoColor;
      uniform float intensity;
      varying vec3 vNormalView;
      varying vec3 vViewDir;
      void main() {
        float rimDot = clamp(-dot(vViewDir, vNormalView), 0.0, 1.0);
        float glow = pow(smoothstep(0.0, 0.42, rimDot), 2.1);
        gl_FragColor = vec4(atmoColor, glow * intensity);
      }
    `,
    transparent: true,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
    side: THREE.BackSide,
  });
  const atmoMesh = new THREE.Mesh(atmoGeo, atmoMat);
  scene.add(atmoMesh);

  // Deep-Space Multi-Temperature Starfield
  const starCount = 650;
  const starPositions = new Float32Array(starCount * 3);
  const starColors = new Float32Array(starCount * 3);
  const palette = [
    new THREE.Color('#dbeafe'),
    new THREE.Color('#f8fafc'),
    new THREE.Color('#bae6fd'),
    new THREE.Color('#fde68a'),
  ];
  for (let i = 0; i < starCount; i++) {
    const u = ((i * 613 + 71) % 1000) / 1000;
    const v = ((i * 937 + 19) % 1000) / 1000;
    const theta = u * Math.PI * 2;
    const phi = Math.acos(2 * v - 1);
    const r = 34 + (i % 12) * 1.8;
    starPositions[i * 3] = r * Math.sin(phi) * Math.cos(theta);
    starPositions[i * 3 + 1] = r * Math.sin(phi) * Math.sin(theta);
    starPositions[i * 3 + 2] = r * Math.cos(phi);
    const col = palette[i % palette.length];
    starColors[i * 3] = col.r;
    starColors[i * 3 + 1] = col.g;
    starColors[i * 3 + 2] = col.b;
  }
  const starGeo = new THREE.BufferGeometry();
  starGeo.setAttribute('position', new THREE.BufferAttribute(starPositions, 3));
  starGeo.setAttribute('color', new THREE.BufferAttribute(starColors, 3));
  const starMat = new THREE.PointsMaterial({
    size: 0.14,
    vertexColors: true,
    transparent: true,
    opacity: 0.85,
    sizeAttenuation: true,
    depthWrite: false,
  });
  const starPoints = new THREE.Points(starGeo, starMat);
  scene.add(starPoints);

  // Progressive Satellite Upgrade from Real Esri World Imagery tiles (z=2 global + z=3 continents)
  let satReady = false;
  const cancelSatUpgrade = startEsriGlobalSatelliteTextureUpgrade(albedoCanvas, () => {
    satReady = true;
    albedoTexture.needsUpdate = true;
    onReadyOrUpdate?.();
  });

  if (!isSoftwareGl) {
    renderer.compile(scene, camera);
  }

  const targetAtmoColor = new THREE.Color('#38bdf8');
  const targetHazeColor = new THREE.Color('#60a5fa');

  return {
    setView(lat: number, lng: number, camDist: number, tiltDeg: number = 0, rollDeg: number = 0) {
      earthGroup.rotation.y = -(Math.PI / 2 + lng * DEG_TO_RAD);
      earthGroup.rotation.x = lat * DEG_TO_RAD + tiltDeg * DEG_TO_RAD;
      earthGroup.rotation.z = rollDeg * DEG_TO_RAD;
      camera.position.set(0, 0, Math.max(1.25, camDist));
      camera.lookAt(0, 0, 0);
      starPoints.rotation.y = -lng * DEG_TO_RAD * 0.12;
      starPoints.rotation.x = lat * DEG_TO_RAD * 0.12;
    },
    setVoiceAtmosphere(orbState: OrbState, amplitude: number) {
      const amp = Math.max(0, Math.min(1, amplitude));
      if (orbState === 'SPEAKING') {
        targetAtmoColor.set('#a855f7');
        targetHazeColor.set('#c084fc');
      } else if (orbState === 'LISTENING') {
        targetAtmoColor.set('#22d3ee');
        targetHazeColor.set('#67e8f9');
      } else if (orbState === 'THINKING') {
        targetAtmoColor.set('#60a5fa');
        targetHazeColor.set('#93c5fd');
      } else {
        targetAtmoColor.set('#38bdf8');
        targetHazeColor.set('#7dd3fc');
      }
      atmoMat.uniforms.atmoColor.value.lerp(targetAtmoColor, 0.15);
      innerHazeMat.uniforms.glowColor.value.lerp(targetHazeColor, 0.15);
      const boost = orbState === 'SPEAKING' || orbState === 'LISTENING' ? amp * 0.28 : 0;
      atmoMat.uniforms.intensity.value = 0.78 + boost;
      innerHazeMat.uniforms.intensity.value = 0.56 + boost * 0.65;
    },
    stepClouds(dtSec: number, reducedMotion: boolean) {
      if (!reducedMotion) {
        cloudMesh.rotation.y += dtSec * 0.0085;
      }
    },
    resize(cssW: number, cssH: number) {
      const w = Math.max(260, cssW);
      const h = Math.max(260, cssH);
      camera.aspect = w / h;
      camera.updateProjectionMatrix();
      renderer.setSize(w, h, false);
    },
    render() {
      if (contextLost) return;
      renderer.render(scene, camera);
    },
    isContextLost() {
      return contextLost;
    },
    isSatelliteSurfaceReady() {
      return satReady;
    },
    dispose() {
      cancelSatUpgrade();
      domCanvas.removeEventListener('webglcontextlost', handleContextLost);
      domCanvas.removeEventListener('webglcontextrestored', handleContextRestored);
      earthGeo.dispose();
      earthMat.dispose();
      cloudGeo.dispose();
      cloudMat.dispose();
      innerHazeGeo.dispose();
      innerHazeMat.dispose();
      atmoGeo.dispose();
      atmoMat.dispose();
      starGeo.dispose();
      starMat.dispose();
      albedoTexture.dispose();
      roughnessTexture.dispose();
      bumpTexture.dispose();
      cloudTexture.dispose();
      envRt.dispose();
      renderer.dispose();
      mountEl.innerHTML = '';
    },
  };
}
