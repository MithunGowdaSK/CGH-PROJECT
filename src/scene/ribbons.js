import {
  AdditiveBlending,
  BufferGeometry,
  DoubleSide,
  Float32BufferAttribute,
  Group,
  Mesh,
  ShaderMaterial,
  Vector2,
} from 'three';

// Screen-space strips keep fine field lines legible at different camera scales and pixel densities.
const vertex = `
  uniform vec2 uSize;
  uniform float uWidth;
  attribute vec3 previous;
  attribute vec3 following;
  attribute float side;
  attribute float width;
  attribute float strength;
  attribute vec3 tint;
  varying float vStrength;
  varying float vSide;
  varying vec3 vTint;
  void main(){
    vec4 p=projectionMatrix*modelViewMatrix*vec4(position,1.);
    vec4 a=projectionMatrix*modelViewMatrix*vec4(previous,1.);
    vec4 b=projectionMatrix*modelViewMatrix*vec4(following,1.);
    vec2 tangent=(b.xy/b.w-a.xy/a.w)*uSize;
    vec2 perpendicular=length(tangent)>0.0001?normalize(vec2(-tangent.y,tangent.x)):vec2(0.,1.);
    p.xy+=perpendicular*side*width*uWidth/uSize*p.w;
    gl_Position=p;
    vStrength=strength; vSide=side; vTint=tint;
  }`;
const fragment = `
  uniform float uOpacity;
  varying float vStrength;
  varying float vSide;
  varying vec3 vTint;
  void main(){
    float profile=1.-smoothstep(.15,1.,abs(vSide));
    gl_FragColor=vec4(vTint,profile*vStrength*uOpacity);
  }`;

export function createRibbons(curves, glow = 0.12) {
  const data = {
    position: [],
    previous: [],
    following: [],
    tint: [],
    side: [],
    width: [],
    strength: [],
  };
  const indices = [];
  for (const curve of curves) {
    const start = data.side.length;
    const { points, color, width = 1, opacity = 0.7, fade } = curve;
    for (let i = 0; i < points.length; i++) {
      const t = i / (points.length - 1);
      const strength = opacity * (fade ? fade(t) : 1);
      for (const edge of [-1, 1]) {
        points[i].toArray(data.position, data.position.length);
        points[Math.max(0, i - 1)].toArray(data.previous, data.previous.length);
        points[Math.min(points.length - 1, i + 1)].toArray(data.following, data.following.length);
        data.tint.push(...color);
        data.side.push(edge);
        data.width.push(width);
        data.strength.push(strength);
      }
      if (i > 0) {
        const j = start + i * 2;
        indices.push(j - 2, j - 1, j, j, j - 1, j + 1);
      }
    }
  }
  const geom = new BufferGeometry();
  for (const [name, values] of Object.entries(data)) {
    geom.setAttribute(
      name,
      new Float32BufferAttribute(values, ['side', 'width', 'strength'].includes(name) ? 1 : 3)
    );
  }
  geom.setIndex(indices);
  const size = new Vector2(1000, 400);
  const group = new Group();
  for (const [scale, opacity] of [
    [4.1, glow],
    [1.45, 1],
  ]) {
    const mat = new ShaderMaterial({
      vertexShader: vertex,
      fragmentShader: fragment,
      side: DoubleSide,
      transparent: true,
      blending: AdditiveBlending,
      depthWrite: false,
      forceSinglePass: true,
      uniforms: { uSize: { value: size }, uWidth: { value: scale }, uOpacity: { value: opacity } },
    });
    const mesh = new Mesh(geom, mat);
    mesh.frustumCulled = false;
    group.add(mesh);
  }
  return { object: group, resize: (w, h) => size.set(w, h) };
}
