import * as THREE from 'three';
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js';
import { ShaderPass } from 'three/addons/postprocessing/ShaderPass.js';
import { OutputPass } from 'three/addons/postprocessing/OutputPass.js';
import { FXAAShader } from 'three/addons/shaders/FXAAShader.js';
import type { ShaderStyle, TimeOfDay } from './mapConfig';

export interface CoastalPostPipeline {
  setSize: (width: number, height: number, pixelRatio: number) => void;
  setAtmosphere: (tod: TimeOfDay, sunWorldPos?: THREE.Vector3) => void;
  setShaderStyle: (style: ShaderStyle) => void;
  setUnderwater: (underwater: boolean, timeSec: number) => void;
  render: (camera: THREE.PerspectiveCamera) => void;
  dispose: () => void;
}

const CoastalAtmosphereShader = {
  uniforms: {
    tDiffuse: { value: null as THREE.Texture | null },
    uTime: { value: 0 },
    uAesthetic: { value: 0.0 },
    uWarmth: { value: 0.05 },
    uNight: { value: 0.0 },
    uUnderwater: { value: 0.0 },
    uSunScreen: { value: new THREE.Vector2(0.65, 0.78) },
    uSunVisible: { value: 0.0 },
  },
  vertexShader: /* glsl */ `
    varying vec2 vUv;
    void main() {
      vUv = uv;
      gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
    }
  `,
  fragmentShader: /* glsl */ `
    uniform sampler2D tDiffuse;
    uniform float uTime;
    uniform float uAesthetic;
    uniform float uWarmth;
    uniform float uNight;
    uniform float uUnderwater;
    uniform vec2 uSunScreen;
    uniform float uSunVisible;
    varying vec2 vUv;

    void main() {
      vec2 uv = vUv;

      // Subtle liquid refraction wave when submerged under Shiozaki Bay
      if (uUnderwater > 0.01) {
        uv.x += sin(uv.y * 22.0 + uTime * 3.4) * 0.0045 * uUnderwater;
        uv.y += cos(uv.x * 18.0 - uTime * 2.8) * 0.0035 * uUnderwater;
      }

      vec4 texel = texture2D(tDiffuse, clamp(uv, 0.001, 0.999));
      vec3 col = texel.rgb;

      // Coastal film contrast & vibrance
      float luma = dot(col, vec3(0.299, 0.587, 0.114));
      float satBoost = mix(1.08, 1.22, uAesthetic) * mix(1.0, 0.92, uNight);
      col = mix(vec3(luma), col, satBoost);

      // Subtle warm sunlight / dreamy cyan-gold split grading
      vec3 warmGrade = vec3(1.0 + uWarmth * 0.16, 1.0 + uWarmth * 0.04, 1.0 - uWarmth * 0.12);
      col *= warmGrade;

      if (uAesthetic > 0.01) {
        // Dreamy coastal cyan lift in sky/highlights + soft golden halation
        vec3 shadowTint = mix(vec3(0.0, 0.02, 0.045), vec3(0.03, 0.015, 0.04), uWarmth);
        col += shadowTint * (1.0 - smoothstep(0.15, 0.72, luma)) * 0.35 * uAesthetic * (1.0 - uNight);
      }

      // Soft atmospheric sun corona when looking toward the sun
      if (uSunVisible > 0.01 && uUnderwater < 0.5 && uNight < 0.5) {
        float sunDist = length((vUv - uSunScreen) * vec2(1.45, 1.0));
        float halo = exp(-sunDist * mix(5.8, 3.8, uAesthetic)) * mix(0.14, 0.32, uAesthetic) * uSunVisible;
        vec3 sunGlow = mix(vec3(1.0, 0.96, 0.86), vec3(1.0, 0.74, 0.44), uWarmth);
        col += sunGlow * halo;
      }

      // Underwater cyan-turquoise caustics tint
      if (uUnderwater > 0.01) {
        float caustic = sin(uv.x * 32.0 + uTime * 2.5) * cos(uv.y * 28.0 - uTime * 2.1) * 0.5 + 0.5;
        vec3 waterTint = vec3(0.16, 0.62, 0.72);
        col = mix(col, col * waterTint * 1.25 + vec3(0.02, 0.12, 0.15) * caustic, 0.48 * uUnderwater);
      }

      // Gentle cinematic vignette
      vec2 vDist = (vUv - 0.5) * 2.0;
      float vig = 1.0 - dot(vDist, vDist) * mix(0.09, 0.14, uAesthetic);
      col *= clamp(vig, 0.76, 1.0);

      gl_FragColor = vec4(col, texel.a);
    }
  `,
};

export function createCoastalPostPipeline(
  renderer: THREE.WebGLRenderer,
  scene: THREE.Scene,
  camera: THREE.PerspectiveCamera,
  width: number,
  height: number,
  isSoftwareGl: boolean,
): CoastalPostPipeline {
  let currentStyle: ShaderStyle = isSoftwareGl ? 'original' : 'realistic';
  let currentTod: TimeOfDay = 'noon';
  const sunWorldPos = new THREE.Vector3(260, 410, 320);
  const _projVec = new THREE.Vector3();

  let composer: EffectComposer | null = null;
  let bloomPass: UnrealBloomPass | null = null;
  let outputPass: OutputPass | null = null;
  let atmoPass: ShaderPass | null = null;
  let fxaaPass: ShaderPass | null = null;

  if (!isSoftwareGl) {
    composer = new EffectComposer(renderer);
    composer.addPass(new RenderPass(scene, camera));

    // Half-resolution bloom for crisp glow with low GPU bandwidth cost
    bloomPass = new UnrealBloomPass(
      new THREE.Vector2(Math.max(1, Math.floor(width * 0.5)), Math.max(1, Math.floor(height * 0.5))),
      0.24,
      0.42,
      0.88,
    );
    composer.addPass(bloomPass);

    // Apply ACESFilmic tone mapping + linear-to-sRGB output conversion before sRGB color grading
    outputPass = new OutputPass();
    composer.addPass(outputPass);

    atmoPass = new ShaderPass(CoastalAtmosphereShader);
    composer.addPass(atmoPass);

    fxaaPass = new ShaderPass(FXAAShader);
    const pr = renderer.getPixelRatio();
    fxaaPass.material.uniforms['resolution'].value.set(
      1 / Math.max(1, width * pr),
      1 / Math.max(1, height * pr),
    );
    composer.addPass(fxaaPass);
  }

  const syncUniforms = () => {
    if (!bloomPass || !atmoPass) return;
    const isAesthetic = currentStyle === 'aesthetic';
    const isSunset = currentTod === 'sunset';
    const isMorning = currentTod === 'morning';
    const isNight = currentTod === 'night';

    atmoPass.uniforms['uAesthetic'].value = isAesthetic ? 1.0 : 0.0;
    atmoPass.uniforms['uWarmth'].value = isSunset ? 1.0 : isMorning ? 0.35 : 0.06;
    atmoPass.uniforms['uNight'].value = isNight ? 1.0 : 0.0;

    bloomPass.strength = isNight
      ? 0.34
      : isAesthetic
        ? isSunset
          ? 0.46
          : 0.38
        : isSunset
          ? 0.28
          : 0.18;
    bloomPass.threshold = isNight ? 0.74 : isAesthetic ? 0.80 : 0.88;
    bloomPass.radius = isAesthetic ? 0.58 : 0.4;
  };
  syncUniforms();

  return {
    setSize(w: number, h: number, pixelRatio: number) {
      if (!composer || !bloomPass || !fxaaPass) return;
      composer.setPixelRatio(pixelRatio);
      composer.setSize(w, h);
      bloomPass.resolution.set(Math.max(1, Math.floor(w * 0.5)), Math.max(1, Math.floor(h * 0.5)));
      fxaaPass.material.uniforms['resolution'].value.set(
        1 / Math.max(1, w * pixelRatio),
        1 / Math.max(1, h * pixelRatio),
      );
    },
    setAtmosphere(tod: TimeOfDay, sunPos?: THREE.Vector3) {
      currentTod = tod;
      if (sunPos) sunWorldPos.copy(sunPos);
      syncUniforms();
    },
    setShaderStyle(style: ShaderStyle) {
      currentStyle = isSoftwareGl ? 'original' : style;
      syncUniforms();
    },
    setUnderwater(underwater: boolean, timeSec: number) {
      if (!atmoPass) return;
      atmoPass.uniforms['uUnderwater'].value = underwater ? 1.0 : 0.0;
      atmoPass.uniforms['uTime'].value = timeSec;
    },
    render(cam: THREE.PerspectiveCamera) {
      if (!composer || currentStyle === 'original') {
        renderer.render(scene, cam);
        return;
      }
      if (atmoPass && currentTod !== 'night') {
        // Project distant sun direction into screen UV for atmospheric scatter
        _projVec.copy(sunWorldPos).normalize().multiplyScalar(900).add(cam.position);
        _projVec.project(cam);
        const inFront = _projVec.z < 1.0;
        const sx = _projVec.x * 0.5 + 0.5;
        const sy = _projVec.y * 0.5 + 0.5;
        atmoPass.uniforms['uSunScreen'].value.set(sx, sy);
        const edgeFade =
          inFront && sx > -0.3 && sx < 1.3 && sy > -0.3 && sy < 1.3
            ? Math.max(0, 1 - Math.hypot(sx - 0.5, sy - 0.5) * 0.65)
            : 0;
        atmoPass.uniforms['uSunVisible'].value = edgeFade;
      } else if (atmoPass) {
        atmoPass.uniforms['uSunVisible'].value = 0;
      }
      composer.render();
    },
    dispose() {
      bloomPass?.dispose();
      composer?.dispose();
    },
  };
}
