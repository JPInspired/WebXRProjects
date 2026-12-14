import * as THREE from 'three';
import { HAZE, HILL_HAZE } from './farView.js';

// The sky, the sun, the haze and the light for each moment. One set of numbers per moment (LOOKS); the 8:15
// sequence blends between them and adds its own (see Blast.js) through `mix` and `apply`.

const sunDir = (azimuthDeg, elevationDeg) => {
  // azimuth from north, clockwise (x is east, −z is north)
  const a = THREE.MathUtils.degToRad(azimuthDeg), e = THREE.MathUtils.degToRad(elevationDeg);
  return new THREE.Vector3(Math.sin(a) * Math.cos(e), Math.sin(e), -Math.cos(a) * Math.cos(e));
};

// Where the sun is in textures/sky.webp (the clear-sky photograph, CC0 from Poly Haven): the angle round (atan2 of z, x) and how high it is, in
// degrees. Worked out by tools/hiroshima/make-sky.cjs. The sky is turned so that its sun sits where each moment's sun is.
const SKY_SUN = { angle: THREE.MathUtils.degToRad(36.1), elevation: 43 };

export const LOOKS = {
  // 8:00 on a clear August morning: the sun low in the east
  before: { skyMix: 1, exposure: 1.4, top: 0x3f7fc6, horizon: 0xc9dceb, fog: 0xc9d8e2, fogDensity: 0.00045, sun: sunDir(88, SKY_SUN.elevation), sunColor: 0xfff1d8, sunPower: 2.6, hemiSky: 0xcfe4ff, hemiGround: 0x8a7b66, hemiPower: 1.5, ground: 1.05, waterDeep: 0x2c4a52, sunDisc: 1, cloud: 0.45 },
  // the same afternoon: smoke over everything, a dim orange sun
  after: { skyMix: 0, exposure: 2.3, top: 0x3b302b, horizon: 0x9b6f4d, fog: 0x7c624e, fogDensity: 0.0036, sun: sunDir(250, 38), sunColor: 0xffb26a, sunPower: 1.4, hemiSky: 0xb38a68, hemiGround: 0x3a2f28, hemiPower: 1.15, ground: 0.8, waterDeep: 0x2a2420, sunDisc: 0.6, cloud: 0 },
  // 1958: a fine day
  rebuilt: { skyMix: 1, exposure: 1.4, top: 0x4a86c4, horizon: 0xd3e1ea, fog: 0xd0dbe2, fogDensity: 0.0005, sun: sunDir(140, SKY_SUN.elevation), sunColor: 0xfff4e0, sunPower: 2.7, hemiSky: 0xd6e8ff, hemiGround: 0x8f8a78, hemiPower: 1.5, ground: 1.05, waterDeep: 0x2d5560, sunDisc: 1, cloud: 0.6 },
  // today: bright and clear
  today: { skyMix: 1, exposure: 1.4, top: 0x3c7fd0, horizon: 0xd9e6ef, fog: 0xd4e0e8, fogDensity: 0.00035, sun: sunDir(160, SKY_SUN.elevation), sunColor: 0xffffff, sunPower: 2.8, hemiSky: 0xdcecff, hemiGround: 0x8b8a80, hemiPower: 1.55, ground: 1.08, waterDeep: 0x2b5966, sunDisc: 1, cloud: 0.5 },
};
LOOKS.blast = LOOKS.before;

const KEYS_COLOR = ['top', 'horizon', 'fog', 'sunColor', 'hemiSky', 'hemiGround', 'waterDeep'];
const KEYS_NUM = ['fogDensity', 'sunPower', 'hemiPower', 'ground', 'sunDisc', 'skyMix', 'exposure', 'cloud'];

const _sunDir = new THREE.Vector3(), _sunRight = new THREE.Vector3(), _sunUp = new THREE.Vector3();

export class Atmosphere {
  constructor(app) {
    this.app = app;
    const scene = app.scene;
    // the lesson's own lights (the shared ones are dimmed out: see main.js)
    this.hemi = new THREE.HemisphereLight(0xffffff, 0x444444, 1.5);
    this.sun = new THREE.DirectionalLight(0xffffff, 2.5);
    this.flashLight = new THREE.PointLight(0xfff6e0, 0, 0, 0); // the fireball's light (decay 0: it lights the whole city)
    scene.add(this.hemi, this.sun, this.sun.target, this.flashLight);
    scene.fog = new THREE.FogExp2(0xffffff, 0.0005);
    // the sun's shadows, only in a box round the viewer (the sun follows them: see update)
    app.renderer.shadowMap.enabled = true;
    app.renderer.shadowMap.type = THREE.PCFShadowMap;
    this.sun.castShadow = true;
    this.sun.shadow.mapSize.set(2048, 2048);
    this.sun.shadow.autoUpdate = false; // (the city stands still: update asks for a new picture only when something changed)
    this.shadowStale = true; // (set by whoever moves or hides something that casts a shadow)
    const cam = this.sun.shadow.camera;
    cam.left = cam.bottom = -45;
    cam.right = cam.top = 45;
    cam.near = 50;
    cam.far = 400;
    this.sun.shadow.bias = -0.0004;
    this.sun.shadow.normalBias = 0.35;
    // the ground has its own shader, so a see-through sheet just above it catches the shadows
    this.shadowSheet = new THREE.Mesh(new THREE.PlaneGeometry(130, 130).rotateX(-Math.PI / 2), new THREE.ShadowMaterial({ color: 0x14202c, opacity: 0.42, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 }));
    this.shadowSheet.position.y = 0.02;
    this.shadowSheet.receiveShadow = true;
    this.shadowSheet.renderOrder = 1;
    scene.add(this.shadowSheet);
    this.sky = new THREE.Mesh(
      new THREE.SphereGeometry(30000, 32, 16),
      new THREE.ShaderMaterial({
        side: THREE.BackSide,
        depthWrite: false,
        fog: false,
        uniforms: { top: { value: new THREE.Color() }, horizon: { value: new THREE.Color() }, sunDir: { value: new THREE.Vector3() }, sunColor: { value: new THREE.Color() }, sunDisc: { value: 1 }, photo: { value: null }, skyMix: { value: 0 }, yaw: { value: 0 }, cloud: { value: 0 }, time: { value: 0 } },
        vertexShader: 'varying vec3 vD; void main(){ vD = normalize(position); vec4 p = projectionMatrix * modelViewMatrix * vec4(position, 1.0); gl_Position = p.xyww; }',
        fragmentShader: `uniform vec3 top; uniform vec3 horizon; uniform vec3 sunDir; uniform vec3 sunColor; uniform float sunDisc; uniform sampler2D photo; uniform float skyMix; uniform float yaw; uniform float cloud; uniform float time; varying vec3 vD;
          float h2(vec2 p){ vec3 q = fract(vec3(p.xyx) * 0.1031); q += dot(q, q.yzx + 33.33); return fract((q.x + q.y) * q.z); }
          float n2(vec2 p){ vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f); return mix(mix(h2(i), h2(i + vec2(1.0, 0.0)), f.x), mix(h2(i + vec2(0.0, 1.0)), h2(i + vec2(1.0, 1.0)), f.x), f.y); }
          float fbm(vec2 p){ float a = 0.5, s = 0.0; for (int i = 0; i < 5; i++) { s += a * n2(p); p = mat2(1.6, 1.2, -1.2, 1.6) * p + vec2(17.3, 9.1); a *= 0.5; } return s; }
          void main(){
            vec3 d = normalize(vD);
            float h = clamp(d.y, -0.2, 1.0);
            vec3 col = mix(horizon, top, pow(max(h, 0.0), 0.55));
            col = mix(col, horizon * 0.85, smoothstep(0.0, -0.2, h));
            float s = max(dot(d, normalize(sunDir)), 0.0);
            col += sunColor * (smoothstep(0.99985, 0.99995, s) * 4.0 * sunDisc + pow(s, 600.0) * 0.6 * sunDisc + pow(s, 12.0) * 0.2) * (1.0 - skyMix);
            // the clear-sky photograph, turned so its sun is where this moment's sun is, melting into the haze at the horizon
            float u = (atan(d.z, d.x) + yaw) / 6.2831853 + 0.5;
            float v = asin(clamp(d.y, -1.0, 1.0)) / 3.1415927 + 0.5;
            // (behind you the angle jumps from one edge of the picture to the other: the slopes the graphics card measures there are wrong and draw a bright
            // line down the sky, so they are taken from whichever copy of the angle is continuous at this pixel)
            float u2 = fract(u + 0.5);
            vec2 gx = fwidth(u) < fwidth(u2) ? dFdx(vec2(u, v)) : dFdx(vec2(u2, v));
            vec2 gy = fwidth(u) < fwidth(u2) ? dFdy(vec2(u, v)) : dFdy(vec2(u2, v));
            vec3 sky = textureGrad(photo, vec2(u, v), gx, gy).rgb;
            sky = mix(sky, horizon, (1.0 - smoothstep(0.0, 0.2, d.y)) * 0.92);
            col = mix(col, sky, skyMix);
            // a few drifting fair-weather clouds, flat-bottomed, lit from the sun side and thinning towards the horizon
            if (cloud > 0.0 && d.y > 0.03) {
              vec2 cp = d.xz / (d.y + 0.14) * 0.85 + vec2(time * 0.006, time * 0.002);
              float dn = fbm(cp * 1.1);
              float cv = smoothstep(0.5, 0.82, dn) * smoothstep(0.03, 0.22, d.y) * cloud;
              float dn2 = fbm(cp * 1.1 + normalize(sunDir.xz + 0.001) * 0.12);
              float lit = clamp(0.7 + (dn - dn2) * 4.0, 0.45, 1.1);
              vec3 cc = mix(vec3(0.58, 0.64, 0.74), vec3(1.0, 0.98, 0.95), lit) * mix(vec3(1.0), sunColor, 0.25);
              col = mix(col, mix(cc, horizon, (1.0 - smoothstep(0.03, 0.35, d.y)) * 0.6), cv * 0.9 * skyMix);
            }
            gl_FragColor = vec4(col, 1.0);
            #include <tonemapping_fragment>
            #include <colorspace_fragment>
          }`,
      }),
    );
    // the photograph loads in the background; until then (and in the smoke of the afternoon) the sky is drawn by the shader alone
    this.skyReady = false;
    new THREE.TextureLoader().load(
      new URL('../../textures/sky.webp', import.meta.url).toString(),
      (t) => {
        t.colorSpace = THREE.SRGBColorSpace;
        t.wrapS = THREE.RepeatWrapping;
        this.sky.material.uniforms.photo.value = t;
        this.skyReady = true;
        this.apply();
      },
      undefined,
      () => app.explain({ title: 'The Sky Did Not Load', text: 'The sky picture could not be loaded, so the sky is simpler than it should be. Reload the page to try again.' }),
    );
    this.sky.renderOrder = 10; // (last of the solid things: it sits at the far distance, so the graphics card paints it only where nothing else is)
    this.sky.frustumCulled = false;
    scene.add(this.sky);
    this.now = cloneLook(LOOKS.before);
  }

  /** Jump to a moment's look. */
  set(era) {
    this.now = cloneLook(LOOKS[era]);
    this.apply();
  }

  /** Blend from look a to look b (0..1) into the current look. */
  mix(a, b, k) {
    const A = typeof a === 'string' ? LOOKS[a] : a, B = typeof b === 'string' ? LOOKS[b] : b;
    for (const key of KEYS_COLOR) this.now[key].copy(new THREE.Color(A[key])).lerp(new THREE.Color(B[key]), k);
    for (const key of KEYS_NUM) this.now[key] = A[key] + (B[key] - A[key]) * k;
    this.now.sun.copy(A.sun).lerp(B.sun, k).normalize();
  }

  /** Push the current look into the sky, lights, fog, ground and water. */
  apply() {
    const L = this.now;
    const density = this.hazy ? Math.max(L.fogDensity, HAZE) : L.fogDensity; // (thick enough to hide where the city stops being drawn: see farView.js)
    HILL_HAZE.value = L.fogDensity / density;
    const u = this.sky.material.uniforms;
    u.top.value.copy(L.top);
    u.horizon.value.copy(L.horizon);
    u.sunDir.value.copy(L.sun);
    u.sunColor.value.copy(L.sunColor);
    u.sunDisc.value = L.sunDisc;
    u.cloud.value = L.cloud;
    u.skyMix.value = this.skyReady ? L.skyMix : 0;
    u.yaw.value = SKY_SUN.angle - Math.atan2(L.sun.z, L.sun.x);
    this.hemi.color.copy(L.hemiSky);
    this.hemi.groundColor.copy(L.hemiGround);
    this.hemi.intensity = L.hemiPower;
    this.app.renderer.toneMappingExposure = L.exposure; // (the dim afternoon needs more, or the ground goes black)
    this.sun.color.copy(L.sunColor);
    this.sun.intensity = L.sunPower;
    this.app.scene.fog.color.copy(L.fog);
    this.app.scene.fog.density = density;
    const city = this.app.city;
    if (city) {
      const w = city.water.uniforms;
      w.deep.value.copy(L.waterDeep);
      w.top.value.copy(L.top);
      w.horizon.value.copy(L.horizon);
      w.sunDir.value.copy(L.sun);
      w.sunCol.value.copy(L.sunColor).multiplyScalar(L.sunDisc);
      w.fogColor.value.copy(L.fog);
      w.fogDensity.value = density;
      const g = city.current?.ground?.material?.uniforms;
      if (g) {
        // the ground is not lit by three.js: give it the sun and sky's light by hand
        const lit = Math.max(0.15, L.sun.y) * L.sunPower * 0.32 + L.hemiPower * 0.42;
        g.light.value.copy(L.sunColor).multiplyScalar(lit * L.ground * 0.5).add(new THREE.Color(L.hemiSky).multiplyScalar(0.25 * L.ground));
        g.fogColor.value.copy(L.fog);
        g.fogDensity.value = density;
        g.cloudShade.value = L.cloud * L.skyMix;
        g.sunDirW.value.copy(L.sun);
        g.sunCol.value.copy(L.sunColor).multiplyScalar(0.35 * L.sunDisc);
      }
    }
  }

  /** Follow the viewer: the sky is always round you, and the sun lights the area you are in. */
  update(viewer) {
    this.sky.position.copy(viewer);
    this.sky.material.uniforms.time.value = this.app.time ?? 0;
    const ground = this.app.city?.current?.ground?.material?.uniforms;
    if (ground) ground.skyTime.value = this.app.time ?? 0;
    // the box of shadows round the viewer moves in steps of 128 whole texels (about 6 m), so the shadows stay put on the ground and are
    // redrawn only at a step, when something has changed, or all the time during 8:15, when the city is falling
    const d = _sunDir.copy(this.now.sun).normalize();
    const right = _sunRight.set(d.z, 0, -d.x).normalize(), up = _sunUp.crossVectors(d, right);
    const step = (this.sun.shadow.camera.right - this.sun.shadow.camera.left) / this.sun.shadow.mapSize.x * 128;
    const sx = Math.round(viewer.dot(right) / step) * step, sy = Math.round(viewer.dot(up) / step) * step;
    const at = sx + ',' + sy + ',' + d.x + ',' + d.y + ',' + d.z;
    if (at !== this.shadowAt || this.shadowStale || this.app.blast?.running) {
      this.shadowAt = at;
      this.shadowStale = false;
      this.sun.target.position.copy(right).multiplyScalar(sx).addScaledVector(up, sy).addScaledVector(d, viewer.dot(d));
      this.sun.position.copy(this.sun.target.position).addScaledVector(d, 200);
      this.sun.shadow.needsUpdate = true;
    }
    this.shadowSheet.position.set(viewer.x, 0.02, viewer.z);
    this.shadowSheet.visible = this.sun.castShadow && this.now.skyMix > 0.5;
  }
}

function cloneLook(L) {
  const out = { sun: L.sun.clone() };
  for (const key of KEYS_COLOR) out[key] = new THREE.Color(L[key]);
  for (const key of KEYS_NUM) out[key] = L[key];
  return out;
}
