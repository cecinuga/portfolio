/**
 * The machine's materials. The shading is the physically based one of three.js
 * r187 (MIT, © three.js authors), cut down to what this one object uses: glossy
 * paint without metal, one sun, one sky, and a grey room to reflect.
 */

/** Linear light to what a screen shows. */
const DISPLAY = /* glsl */ `
  vec3 encode(vec3 c) {
    return mix(1.055 * pow(c, vec3(1.0 / 2.4)) - 0.055, 12.92 * c, vec3(lessThanEqual(c, vec3(0.0031308))));
  }

  // Khronos PBR Neutral tone mapping: https://github.com/KhronosGroup/ToneMapping
  vec3 display(vec3 c) {
    float low = min(c.r, min(c.g, c.b));
    c -= low < 0.08 ? low - 6.25 * low * low : 0.04;
    float peak = max(c.r, max(c.g, c.b));
    const float START = 0.76;
    const float ROOM = 1.0 - START;
    if (peak >= START) {
      float squeezed = 1.0 - ROOM * ROOM / (peak + ROOM - START);
      c *= squeezed / peak;
      c = mix(c, vec3(squeezed), 1.0 - 1.0 / (0.15 * (peak - squeezed) + 1.0));
    }
    return encode(clamp(c, 0.0, 1.0));
  }
`

/** How much of the sun reaches a point. Five soft taps, turned a little for every pixel. */
const SUNLIGHT = /* glsl */ `
  uniform mat4 uSunView;
  uniform highp sampler2DShadow uShadow;

  float sunlight(vec3 world) {
    vec3 at = (uSunView * vec4(world, 1.0)).xyz * 0.5 + 0.5;
    if (any(lessThan(at.xy, vec2(0.0))) || any(greaterThan(at, vec3(1.0)))) return 1.0;
    float turn = fract(52.9829189 * fract(dot(gl_FragCoord.xy, vec2(0.06711056, 0.00583715)))) * 6.2831853;
    float light = 0.0;
    for (int i = 0; i < 5; i++) {
      float angle = float(i) * 2.399963229728653 + turn;
      vec2 offset = vec2(cos(angle), sin(angle)) * sqrt((float(i) + 0.5) / 5.0);
      light += texture(uShadow, vec3(at.xy + offset * SOFTNESS, at.z - SHADOW_BIAS));
    }
    return light * 0.2;
  }
`

/** Where a vertex of the machine is. Keys are drawn many at a time, each with its own offset. */
const PLACE = /* glsl */ `
  layout(location = 0) in vec3 aPosition;
  layout(location = 1) in vec4 aNormal; // w: the material
  layout(location = 2) in vec3 aOffset;
  uniform mat4 uMachine, uCamera;

  vec3 place() {
    return (uMachine * vec4(aPosition + aOffset, 1.0)).xyz;
  }
`

export const ENAMEL_VERTEX = /* glsl */ `
  ${PLACE}
  out vec3 vWorld;
  out vec3 vNormal;
  flat out int vMaterial;

  void main() {
    vWorld = place();
    vNormal = mat3(uMachine) * aNormal.xyz / 32767.0;
    vMaterial = int(aNormal.w);
    gl_Position = uCamera * vec4(vWorld, 1.0);
  }
`

export const enamelFragment = (defines: string) => /* glsl */ `
  ${defines}
  ${DISPLAY}
  ${SUNLIGHT}
  uniform vec3 uColor[MATERIALS];
  uniform vec4 uFinish[MATERIALS]; // roughness, coat, roughness of the coat, glow
  uniform vec3 uEye;
  uniform float uOpacity;
  uniform highp samplerCube uRoom;
  uniform highp sampler2D uReflectance;
  in vec3 vWorld;
  in vec3 vNormal;
  flat in int vMaterial;
  out vec4 outColor;

  const float PI = 3.14159265359;
  const float ROOM_LIGHT = 0.55;
  const vec3 SUN = SUN_DIRECTION;
  const vec3 SUN_LIGHT = vec3(1.0, 0.9046612, 0.7454042) * 2.3;
  const vec3 SKY_LIGHT = vec3(0.9);
  const vec3 GROUND_LIGHT = vec3(0.3371637, 0.4910446, 0.4456201) * 0.9;

  /** What reflects straight back from paint, as from most things that are not metal. */
  const float F0 = 0.04;

  float fresnel(float cosine) {
    float grazing = exp2((-5.55473 * cosine - 6.98316) * cosine);
    return F0 * (1.0 - grazing) + grazing;
  }

  /** GGX microfacets with Smith's correlated masking. */
  float highlight(float roughness, vec3 n, vec3 v) {
    float alpha = roughness * roughness;
    float a2 = alpha * alpha;
    vec3 h = normalize(SUN + v);
    float nl = clamp(dot(n, SUN), 0.0, 1.0);
    float nv = clamp(dot(n, v), 0.0, 1.0);
    float nh = clamp(dot(n, h), 0.0, 1.0);
    float masking = nl * sqrt(a2 + (1.0 - a2) * nv * nv) + nv * sqrt(a2 + (1.0 - a2) * nl * nl);
    float spread = nh * nh * (a2 - 1.0) + 1.0;
    return fresnel(clamp(dot(v, h), 0.0, 1.0)) * (0.5 / max(masking, 1e-6)) * a2 / (PI * spread * spread);
  }

  /** Light of the room from a direction, blurred as far as the roughness blurs a reflection. */
  float room(vec3 direction, float roughness) {
    return textureLod(uRoom, direction, ROOM_LEVELS * roughness * (2.0 - roughness) - FIRST_LEVEL).r * ROOM_LIGHT;
  }

  float reflection(vec3 n, vec3 v, float roughness) {
    float r2 = roughness * roughness;
    return room(normalize(mix(reflect(-v, n), n, r2 * r2)), roughness);
  }

  /** Share of the light around that a surface reflects, by roughness and angle: scale and bias of F0. */
  vec2 reflectance(float roughness, float cosine) {
    return texture(uReflectance, vec2(roughness, cosine)).rg;
  }

  void main() {
    vec3 color = uColor[vMaterial];
    vec4 finish = uFinish[vMaterial];
    bool faceted = dot(vNormal, vNormal) < 0.25;
    vec3 n = normalize(faceted ? cross(dFdx(vWorld), dFdy(vWorld)) : vNormal);
    vec3 v = normalize(uEye - vWorld);
    float nv = clamp(dot(n, v), 0.0, 1.0);

    // Sharp bends reflect a wider part of the room within one pixel: treat them as rougher.
    vec3 bend = faceted ? vec3(0.0) : max(abs(dFdx(n)), abs(dFdy(n)));
    float extra = max(max(bend.x, bend.y), bend.z);
    float roughness = min(finish.x + extra, 1.0);
    float coatRoughness = min(finish.z + extra, 1.0);

    vec2 dfg = reflectance(roughness, nv);
    float once = F0 * dfg.x + dfg.y;
    float all = dfg.x + dfg.y;
    // Light that bounces more than once between the microfacets before it leaves.
    float average = F0 + (1.0 - F0) * 0.047619;
    float often = once * average / (1.0 - (1.0 - all) * average) * (1.0 - all);
    float into = 1.0 - once - often;

    // Glass is see-through, so it neither casts nor takes a shadow.
    float sun = clamp(dot(n, SUN), 0.0, 1.0);
    if (sun > 0.0 && uOpacity == 1.0) sun *= sunlight(vWorld + n * 0.02);
    float glossy = highlight(roughness, n, v) * (1.0 + F0 * (1.0 / all - 1.0));
    float matte = 1.0 - fresnel(clamp(dot(v, normalize(SUN + v)), 0.0, 1.0));
    vec3 light = SUN_LIGHT * sun * (color / PI * matte + glossy);

    vec3 sky = mix(GROUND_LIGHT, SKY_LIGHT, 0.5 * n.y + 0.5);
    float ambient = textureLod(uRoom, n, ROOM_LEVELS).r * ROOM_LIGHT;
    light += color * into * (sky / PI + ambient);
    light += reflection(n, v, roughness) * once + often * ambient;
    light += color * finish.w;

    vec2 coatDfg = reflectance(coatRoughness, nv);
    vec3 coat = SUN_LIGHT * sun * highlight(coatRoughness, n, v);
    coat += reflection(n, v, coatRoughness) * (F0 * coatDfg.x + coatDfg.y);
    light = light * (1.0 - finish.y * fresnel(nv)) + coat * finish.y;

    outColor = vec4(display(light), uOpacity);
  }
`

/** The machine as the sun sees it: only depth. */
export const SHADOW_VERTEX = /* glsl */ `
  ${PLACE}
  void main() {
    gl_Position = uCamera * vec4(place(), 1.0);
  }
`

export const SHADOW_FRAGMENT = /* glsl */ `
  void main() {}
`

/** The table. It is only there where the shadow falls. */
export const TABLE_VERTEX = /* glsl */ `
  uniform mat4 uCamera;
  out vec3 vWorld;

  void main() {
    vWorld = vec3(gl_VertexID & 1, 0, 1 - (gl_VertexID >> 1)) * 30.0 - vec3(15.0, 0.0, 15.0);
    gl_Position = uCamera * vec4(vWorld, 1.0);
  }
`

export const tableFragment = (defines: string) => /* glsl */ `
  ${defines}
  ${DISPLAY}
  ${SUNLIGHT}
  in vec3 vWorld;
  uniform vec3 uColor;
  out vec4 outColor;

  void main() {
    outColor = vec4(display(uColor), 0.24 * (1.0 - sunlight(vWorld)));
  }
`

/** Flat pictures: the tube, and the legend of each key, which is one cell of an atlas. */
export const PICTURE_VERTEX = /* glsl */ `
  ${PLACE}
  uniform int uCells;
  out vec2 vUv;

  void main() {
    // A picture is not shaded, so its corners travel where the normal would.
    vUv = (vec2(gl_InstanceID % uCells, gl_InstanceID / uCells) + aNormal.xy / 32767.0) / float(uCells);
    gl_Position = uCamera * vec4(place(), 1.0);
  }
`

export const PICTURE_FRAGMENT = /* glsl */ `
  ${DISPLAY}
  uniform sampler2D uPicture;
  uniform vec4 uInk; // w: whether the picture is a stencil for this colour
  in vec2 vUv;
  out vec4 outColor;

  void main() {
    vec4 texel = texture(uPicture, vUv);
    outColor = uInk.w > 0.0 ? vec4(display(uInk.rgb), texel.r) : vec4(encode(texel.rgb), 1.0);
  }
`
