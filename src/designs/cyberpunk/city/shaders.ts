export const TOWER_VERTEX = /* glsl */ `
  layout(location = 0) in vec3 aPosition;
  layout(location = 1) in vec3 aNormal;
  layout(location = 2) in vec4 aTower; // x, z, height, seed
  layout(location = 3) in vec2 aFoot;  // footprint width, depth
  uniform mat4 uView, uProjection;
  flat out vec3 vNormal;
  out vec3 vLocal;
  flat out float vHeight;
  flat out float vSeed;
  out float vDist;

  void main() {
    vLocal = aPosition * vec3(aFoot.x, aTower.z, aFoot.y);
    vHeight = aTower.z;
    vSeed = aTower.w;
    vNormal = aNormal;
    vec4 view = uView * vec4(vLocal + vec3(aTower.x, 0.0, aTower.y), 1.0);
    vDist = -view.z;
    gl_Position = uProjection * view;
  }
`

export const TOWER_FRAGMENT = /* glsl */ `
  uniform vec3 uFog, uRoof, uSideA, uSideB, uWinA, uWinB, uLow;
  uniform vec2 uFogRange;
  uniform float uTime, uLevel, uHeat, uMaxHeight, uWinAmount;
  flat in vec3 vNormal;
  in vec3 vLocal;
  flat in float vHeight;
  flat in float vSeed;
  in float vDist;
  out vec4 outColor;

  float h21(vec2 p) {
    p = fract(p * vec2(123.34, 456.21));
    p += dot(p, p + 45.32);
    return fract(p.x * p.y);
  }

  void main() {
    float level = clamp(vHeight / uMaxHeight, 0.0, 1.0);
    vec3 color;
    if (vNormal.y > 0.5) {
      // Roofs glow as they approach the minimum; the map view sharpens this into bands.
      float low = pow(1.0 - level, 16.0);
      float band = floor((1.0 - level) * 9.0) / 9.0;
      vec3 map = mix(uRoof, uLow, pow(band, 3.2));
      color = mix(mix(uRoof, uLow, low), map, uHeat);
    } else {
      bool sideX = abs(vNormal.x) > 0.5;
      color = sideX ? uSideA : uSideB;
      vec2 uv = vec2(sideX ? vLocal.z : vLocal.x, vLocal.y) / vec2(0.17, 0.24);
      vec2 id = floor(uv);
      vec2 f = fract(uv);
      // Fade the window grid out before it gets small enough to shimmer.
      vec2 w = fwidth(uv);
      float detail = 1.0 - smoothstep(0.35, 0.95, max(w.x, w.y));
      float cell = h21(id + vSeed * 71.0 + (sideX ? 13.0 : 0.0));
      float blink = step(0.985, h21(id + floor(uTime * 0.35 + cell * 9.0)));
      float lit = step(1.0 - uWinAmount * (0.4 + vSeed * 0.9), cell) * (1.0 - blink);
      float mask = step(0.22, f.x) * step(f.x, 0.82) * step(0.3, f.y) * step(f.y, 0.78);
      vec3 win = mix(uWinA, uWinB, step(0.72, fract(cell * 17.0 + vSeed)));
      float below = step(vLocal.y, vHeight - 0.16);
      color = mix(color, win, lit * mix(uWinAmount * 0.22, mask, detail) * below);
      // A crisp parapet so towers separate from the ones behind them.
      color = mix(color, uRoof, smoothstep(vHeight - 0.075, vHeight - 0.06, vLocal.y));
      // One level set sweeps down the city: every point it touches has equal loss.
      float line = 1.0 - smoothstep(0.0, 0.05, abs(vLocal.y - uLevel));
      color = mix(color, uLow, line * 0.9);
    }
    float fog = smoothstep(uFogRange.x, uFogRange.y, vDist);
    outColor = vec4(mix(color, uFog, fog), 1.0);
  }
`

/** Boxes of one flat colour: the ground, the posts, the beams and the beads. */
export const FLAT_VERTEX = /* glsl */ `
  layout(location = 0) in vec3 aPosition;
  layout(location = 2) in vec3 aBase; // middle of the box's floor
  layout(location = 3) in vec3 aSize;
  uniform mat4 uView, uProjection;

  void main() {
    gl_Position = uProjection * uView * vec4(aBase + aPosition * aSize, 1.0);
  }
`

export const FLAT_FRAGMENT = /* glsl */ `
  uniform vec4 uColor;
  out vec4 outColor;

  void main() {
    outColor = uColor;
  }
`

/** A sign stands upright and turns to the camera. Its corners come from the vertex number. */
export const SIGN_VERTEX = /* glsl */ `
  uniform mat4 uView, uProjection;
  uniform vec3 uCenter;
  uniform vec2 uSize;
  uniform float uAzimuth;
  out vec2 vUv;

  void main() {
    vec2 corner = vec2(gl_VertexID & 1, gl_VertexID >> 1);
    vUv = vec2(corner.x, 1.0 - corner.y);
    vec2 p = (corner - 0.5) * uSize;
    vec3 world = uCenter + vec3(p.x * cos(uAzimuth), p.y, -p.x * sin(uAzimuth));
    gl_Position = uProjection * uView * vec4(world, 1.0);
  }
`

export const SIGN_FRAGMENT = /* glsl */ `
  uniform sampler2D uFace;
  uniform float uGlow;
  in vec2 vUv;
  out vec4 outColor;

  void main() {
    outColor = texture(uFace, vUv) * vec4(1.0, 1.0, 1.0, uGlow);
  }
`
