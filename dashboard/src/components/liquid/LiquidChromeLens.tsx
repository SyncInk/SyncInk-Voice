import { useEffect, useRef } from 'react';
import { liquidEngine } from '../../lib/liquid-physics';
import { useLiquid } from './LiquidProvider';

const MAX_PASS_ITEMS = 12;

const VS_CHROME = `#version 300 es
void main() {
  vec2 p = vec2(float((gl_VertexID << 1) & 2), float(gl_VertexID & 2));
  gl_Position = vec4(p * 2.0 - 1.0, 0.0, 1.0);
}
`;

/**
 * Apple iOS Liquid Glass Passing-Underneath Optical Capsule Shader:
 * - Samples underlying scrolling content rectangles & accent colors (`uItems`, `uColors`)
 * - Computes convex capsule edge bevel normal + scroll velocity inertial shear (`uScrollVy`)
 * - Refracts passing elements around the thick curved capsule perimeter with 3-channel
 *   RGB chromatic dispersion and soft internal optical frost while keeping chrome text crisp.
 */
const FS_CHROME = `#version 300 es
precision highp float;
precision highp int;

uniform vec2  uRes;
uniform float uDpr;
uniform float uScrollY;
uniform float uScrollVy;
uniform vec2  uPointerLocal; // -1..1
uniform float uCornerRadius;
uniform int   uItemCount;
uniform vec4  uItems[${MAX_PASS_ITEMS}];  // xy = center px inside capsule, zw = halfW, halfH
uniform vec4  uColors[${MAX_PASS_ITEMS}]; // rgb = tint, a = corner radius

out vec4 outColor;

float sdCapsule(vec2 p, vec2 c, vec2 h, float r) {
  float cr = min(r, min(h.x, h.y));
  vec2 q = abs(p - c) - max(vec2(1.0), h - vec2(cr));
  return length(max(q, 0.0)) + min(max(q.x, q.y), 0.0) - cr;
}

vec3 sampleScene(vec2 q, vec2 res, float dpr, float scrollY) {
  // Subtle scrolling 64px dark background lattice
  float tile = 64.0 * dpr;
  vec2 g = vec2(mod(q.x, tile), mod(q.y + scrollY * dpr, tile));
  float gx = smoothstep(1.3 * dpr, 0.0, min(g.x, tile - g.x));
  float gy = smoothstep(1.3 * dpr, 0.0, min(g.y, tile - g.y));
  vec3 col = vec3(0.020, 0.024, 0.036) + vec3(max(gx, gy) * 0.045);

  for (int i = 0; i < ${MAX_PASS_ITEMS}; i++) {
    if (i >= uItemCount) break;
    float d = sdCapsule(q, uItems[i].xy, uItems[i].zw, uColors[i].a);
    float fill = smoothstep(3.0 * dpr, -3.0 * dpr, d);
    float rim = smoothstep(2.2 * dpr, 0.0, abs(d));
    vec3 itemCol = uColors[i].rgb;
    col = mix(col, itemCol * 0.55 + vec3(0.05, 0.06, 0.09), fill * 0.85);
    col += (itemCol * 0.65 + vec3(0.24)) * rim * 0.45;
  }
  return col;
}

void main() {
  vec2 p = vec2(gl_FragCoord.x, uRes.y - gl_FragCoord.y);
  vec2 halfSize = uRes * 0.5;
  float dist = sdCapsule(p, halfSize, halfSize, uCornerRadius * uDpr);
  if (dist > 0.0) discard;

  float depth = max(0.0, -dist) / uDpr;
  float bevelW = 16.0;
  float t = clamp(depth / bevelW, 0.0, 1.0);
  float curve = sqrt(max(0.0, 1.0 - (1.0 - t) * (1.0 - t)));

  // Compute spatial gradient for crisp 3D curved normal
  float eps = 1.5 * uDpr;
  float dx = (sdCapsule(p + vec2(eps, 0.0), halfSize, halfSize, uCornerRadius * uDpr) -
              sdCapsule(p - vec2(eps, 0.0), halfSize, halfSize, uCornerRadius * uDpr)) / (2.0 * eps);
  float dy = (sdCapsule(p + vec2(0.0, eps), halfSize, halfSize, uCornerRadius * uDpr) -
              sdCapsule(p - vec2(0.0, eps), halfSize, halfSize, uCornerRadius * uDpr)) / (2.0 * eps);

  float rimStrength = 1.0 - smoothstep(0.0, 14.0, depth);
  float scrollShear = clamp(uScrollVy * 0.24, -0.34, 0.34);
  vec3 N = normalize(vec3(
    dx * rimStrength * 1.45,
    (dy * rimStrength * 1.45) + scrollShear * (0.4 + 0.6 * rimStrength),
    1.0
  ));

  // Apple Liquid Glass refractive bend + RGB chromatic perimeter dispersion
  vec2 refr = N.xy * ((24.0 + abs(uScrollVy) * 14.0) * uDpr);
  float ca = 0.22 + abs(uScrollVy) * 0.08;

  // 4-tap optical glass diffusion around the bent sample point
  vec2 cG = p + refr;
  vec2 cR = p + refr * (1.0 - ca);
  vec2 cB = p + refr * (1.0 + ca);

  float blurRad = (3.8 + t * 3.2) * uDpr;
  vec3 colG = (
    sampleScene(cG, uRes, uDpr, uScrollY) +
    sampleScene(cG + vec2(blurRad, 0.0), uRes, uDpr, uScrollY) +
    sampleScene(cG - vec2(blurRad, 0.0), uRes, uDpr, uScrollY) +
    sampleScene(cG + vec2(0.0, blurRad * 0.7), uRes, uDpr, uScrollY)
  ) * 0.25;

  float colR = (
    sampleScene(cR, uRes, uDpr, uScrollY).r +
    sampleScene(cR + vec2(0.0, blurRad), uRes, uDpr, uScrollY).r
  ) * 0.5;
  float colB = (
    sampleScene(cB, uRes, uDpr, uScrollY).b +
    sampleScene(cB - vec2(0.0, blurRad), uRes, uDpr, uScrollY).b
  ) * 0.5;

  vec3 glassCol = vec3(colR, colG.g, colB);

  // Specular Fresnel highlight + passing specular meniscus arc
  float fresnel = pow(1.0 - clamp(N.z, 0.0, 1.0), 2.8) * rimStrength;
  vec2 ptrDir = normalize(vec2(uPointerLocal.x * 0.75, uPointerLocal.y * 0.65 - 0.35) + vec2(1e-4));
  float rimMatch = max(0.0, dot(normalize(N.xy + vec2(1e-4)), -ptrDir));
  float specularArc = pow(rimMatch, 3.8) * rimStrength * (0.28 + abs(uScrollVy) * 0.16);
  float topEdgeSheen = smoothstep(2.2 * uDpr, 0.0, depth) * 0.18;

  glassCol = mix(vec3(0.032, 0.038, 0.056), glassCol, 0.84);
  glassCol += vec3(0.84, 0.92, 1.0) * fresnel * 0.34;
  glassCol += vec3(0.95, 0.98, 1.0) * specularArc;
  glassCol += vec3(0.88, 0.94, 1.0) * topEdgeSheen;
  glassCol += vec3(0.80, 0.90, 1.0) * (1.0 - curve) * 0.035;

  outColor = vec4(glassCol * 0.92, 0.92);
}
`;

function classifyElementColor(el: HTMLElement): [number, number, number] {
  const cls = el.className || '';
  if (typeof cls === 'string') {
    if (cls.includes('status-pill-emerald') || cls.includes('liquid-btn-emerald')) return [0.06, 0.72, 0.5];
    if (cls.includes('status-pill-cyan') || cls.includes('liquid-btn-cyan')) return [0.04, 0.71, 0.83];
    if (cls.includes('status-pill-amber') || cls.includes('liquid-btn-amber')) return [0.96, 0.62, 0.04];
    if (cls.includes('status-pill-danger') || cls.includes('liquid-btn-danger')) return [0.94, 0.27, 0.27];
    if (cls.includes('status-pill-blue') || cls.includes('liquid-btn-primary') || cls.includes('info-banner')) {
      return [0.35, 0.4, 0.95];
    }
    if (cls.includes('page-title')) return [0.75, 0.82, 0.96];
  }
  return [0.34, 0.42, 0.62];
}

const PASS_SELECTOR =
  '.card, .setup-card, .tier-card, .doc-card, .status-service-card, .status-banner, .info-banner, .status-pill, .page-title';

export function LiquidChromeLens({
  containerRef,
  cornerRadius = 29,
}: {
  containerRef: React.RefObject<HTMLElement | null>;
  cornerRadius?: number;
}) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const { reducedMotion } = useLiquid();

  useEffect(() => {
    const canvas = canvasRef.current;
    const host = containerRef.current;
    if (!canvas || !host) return;

    const gl = canvas.getContext('webgl2', {
      alpha: true,
      premultipliedAlpha: true,
      antialias: true,
      depth: false,
      stencil: false,
      powerPreference: 'high-performance',
    });
    if (!gl) return;

    const compile = (type: number, src: string) => {
      const sh = gl.createShader(type);
      if (!sh) return null;
      gl.shaderSource(sh, src);
      gl.compileShader(sh);
      if (!gl.getShaderParameter(sh, gl.COMPILE_STATUS)) {
        gl.deleteShader(sh);
        return null;
      }
      return sh;
    };

    const vs = compile(gl.VERTEX_SHADER, VS_CHROME);
    const fs = compile(gl.FRAGMENT_SHADER, FS_CHROME);
    if (!vs || !fs) return;

    const prog = gl.createProgram();
    if (!prog) {
      gl.deleteShader(vs);
      gl.deleteShader(fs);
      return;
    }
    gl.attachShader(prog, vs);
    gl.attachShader(prog, fs);
    gl.linkProgram(prog);
    gl.deleteShader(vs);
    gl.deleteShader(fs);
    if (!gl.getProgramParameter(prog, gl.LINK_STATUS)) {
      gl.deleteProgram(prog);
      return;
    }

    gl.useProgram(prog);
    gl.enable(gl.BLEND);
    gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
    gl.clearColor(0, 0, 0, 0);

    const uRes = gl.getUniformLocation(prog, 'uRes');
    const uDpr = gl.getUniformLocation(prog, 'uDpr');
    const uScrollY = gl.getUniformLocation(prog, 'uScrollY');
    const uScrollVy = gl.getUniformLocation(prog, 'uScrollVy');
    const uPointerLocal = gl.getUniformLocation(prog, 'uPointerLocal');
    const uCornerRadius = gl.getUniformLocation(prog, 'uCornerRadius');
    const uItemCount = gl.getUniformLocation(prog, 'uItemCount');
    const uItems = gl.getUniformLocation(prog, 'uItems[0]');
    const uColors = gl.getUniformLocation(prog, 'uColors[0]');

    let dpr = 1;
    let width = 1;
    let height = 1;

    const syncSize = () => {
      const rect = host.getBoundingClientRect();
      dpr = Math.min(window.devicePixelRatio || 1, 1.5);
      width = Math.max(2, Math.round(rect.width * dpr));
      height = Math.max(2, Math.round(rect.height * dpr));
      if (canvas.width !== width || canvas.height !== height) {
        canvas.width = width;
        canvas.height = height;
        gl.viewport(0, 0, width, height);
      }
    };
    syncSize();

    const itemsArr = new Float32Array(MAX_PASS_ITEMS * 4);
    const colorsArr = new Float32Array(MAX_PASS_ITEMS * 4);

    const draw = () => {
      if (document.hidden || !host.isConnected) return;
      const hrect = host.getBoundingClientRect();
      if (hrect.width < 8 || hrect.height < 8) return;

      const sx = width / hrect.width;
      const sy = height / hrect.height;
      const scr = liquidEngine.getScrollSnapshot();
      const ptr = liquidEngine.getPointerSnapshot();

      itemsArr.fill(0);
      colorsArr.fill(0);

      // Collect overlapping page elements sliding beneath or right beside the chrome capsule
      const nodes = document.querySelectorAll<HTMLElement>(PASS_SELECTOR);
      let count = 0;
      const margin = 36;
      for (let i = 0; i < nodes.length && count < MAX_PASS_ITEMS; i++) {
        const node = nodes[i];
        if (host.contains(node) || node.closest('.topbar-wrap, .sidebar, .unsaved-bar')) continue;
        const r = node.getBoundingClientRect();
        if (r.width < 10 || r.height < 10) continue;
        if (
          r.bottom < hrect.top - margin ||
          r.top > hrect.bottom + margin ||
          r.right < hrect.left - margin ||
          r.left > hrect.right + margin
        ) {
          continue;
        }
        const cx = (r.left - hrect.left + r.width * 0.5) * sx;
        const cy = (r.top - hrect.top + r.height * 0.5) * sy;
        itemsArr[count * 4 + 0] = cx;
        itemsArr[count * 4 + 1] = cy;
        itemsArr[count * 4 + 2] = r.width * 0.5 * sx;
        itemsArr[count * 4 + 3] = r.height * 0.5 * sy;

        const [cr, cg, cb] = classifyElementColor(node);
        colorsArr[count * 4 + 0] = cr;
        colorsArr[count * 4 + 1] = cg;
        colorsArr[count * 4 + 2] = cb;
        colorsArr[count * 4 + 3] = Math.min(20, (parseFloat(getComputedStyle(node).borderTopLeftRadius) || 12)) * dpr;
        count++;
      }

      const ptrLocalX = ptr.active
        ? Math.max(-1, Math.min(1, ((ptr.x - (hrect.left + hrect.width * 0.5)) / Math.max(1, hrect.width * 0.5))))
        : 0;
      const ptrLocalY = ptr.active
        ? Math.max(-1, Math.min(1, ((ptr.y - (hrect.top + hrect.height * 0.5)) / Math.max(1, hrect.height * 0.5))))
        : -0.4;

      gl.clear(gl.COLOR_BUFFER_BIT);
      if (uRes) gl.uniform2f(uRes, width, height);
      if (uDpr) gl.uniform1f(uDpr, dpr);
      if (uScrollY) gl.uniform1f(uScrollY, scr.y);
      if (uScrollVy) gl.uniform1f(uScrollVy, reducedMotion ? 0 : Math.max(-1, Math.min(1, scr.vy / 1200)));
      if (uPointerLocal) gl.uniform2f(uPointerLocal, reducedMotion ? 0 : ptrLocalX, reducedMotion ? -0.4 : ptrLocalY);
      if (uCornerRadius) gl.uniform1f(uCornerRadius, cornerRadius);
      if (uItemCount) gl.uniform1i(uItemCount, count);
      if (uItems) gl.uniform4fv(uItems, itemsArr);
      if (uColors) gl.uniform4fv(uColors, colorsArr);
      gl.drawArrays(gl.TRIANGLES, 0, 3);
    };

    const unsub = liquidEngine.subscribeGlRender(draw);
    const ro = new ResizeObserver(() => {
      syncSize();
      draw();
    });
    ro.observe(host);
    draw();

    return () => {
      unsub();
      ro.disconnect();
      gl.deleteProgram(prog);
    };
  }, [containerRef, cornerRadius, reducedMotion]);

  return (
    <canvas
      ref={canvasRef}
      aria-hidden="true"
      className="lg-chrome-lens-canvas"
    />
  );
}
