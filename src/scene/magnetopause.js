import {
  AdditiveBlending,
  BufferGeometry,
  DoubleSide,
  Float32BufferAttribute,
  Group,
  Mesh,
  MeshBasicMaterial,
  PlaneGeometry,
  ShaderMaterial,
  SRGBColorSpace,
  TextureLoader,
  Vector3,
} from 'three';
import { NOSE, TAIL, TAU, smooth, surfacePoint } from './geometry.js';
import { createRibbons } from './ribbons.js';

const vert = `
  attribute float along;
  attribute float azimuth;
  varying float vAlong;
  varying float vAngle;
  varying vec3 vNormal;
  varying vec3 vView;
  void main(){
    vec4 p=modelViewMatrix*vec4(position,1.);
    vNormal=normalize(normalMatrix*normal);
    vView=-p.xyz;
    vAlong=along;
    vAngle=azimuth;
    gl_Position=projectionMatrix*p;
  }`;
const frag = `
  uniform float uTime;
  uniform float uOpacity;
  uniform vec3 uColor;
  varying float vAlong;
  varying float vAngle;
  varying vec3 vNormal;
  varying vec3 vView;
  void main(){
    float fresnel=pow(1.-abs(dot(normalize(vNormal),normalize(vView))),2.3);
    float fold=.5+.5*cos(vAngle*13.+.5*sin(vAlong*8.-uTime*.08)+vAlong*3.);
    float blue=.5+.5*cos(vAngle*2.+vAlong*3.);
    vec3 tint=mix(uColor,vec3(.36,.34,.99),blue*.42);
    float alpha=(.018+.47*fresnel+.017*pow(fold,6.))*uOpacity;
    alpha*=1.-smoothstep(.66,1.,vAlong);
    gl_FragColor=vec4(tint,alpha);
  }`;

function shellGeometry(scale) {
  const positions = [],
    along = [],
    azimuth = [],
    index = [];
  const rows = 88,
    columns = 72;
  for (let i = 0; i <= rows; i++) {
    const t = i / rows;
    const x = -NOSE + (TAIL + NOSE) * t * t;
    for (let j = 0; j <= columns; j++) {
      const a = (TAU * j) / columns;
      surfacePoint(x, a, scale).toArray(positions, positions.length);
      along.push(t * t);
      azimuth.push(a);
      if (i && j) {
        const k = i * (columns + 1) + j;
        index.push(k - columns - 2, k - columns - 1, k, k - columns - 2, k, k - 1);
      }
    }
  }
  const g = new BufferGeometry();
  g.setAttribute('position', new Float32BufferAttribute(positions, 3));
  g.setAttribute('along', new Float32BufferAttribute(along, 1));
  g.setAttribute('azimuth', new Float32BufferAttribute(azimuth, 1));
  g.setIndex(index);
  g.computeVertexNormals();
  return g;
}

export function boundaryCurves() {
  const curves = [];
  for (let i = 0; i < 28; i++) {
    const angle = (TAU * i) / 28;
    const edge = Math.abs(Math.cos(angle));
    const points = Array.from({ length: 108 }, (_, j) => {
      const t = j / 107;
      const x = -NOSE + (TAIL + NOSE) * t * t;
      return surfacePoint(x, angle + 0.1 * Math.sin(t * 5 + angle) * t, 0.995);
    });
    curves.push({
      points,
      color: [0.25, 0.72, 1],
      width: 0.64 + 0.33 * edge,
      opacity: 0.1 + 0.44 * edge ** 5,
      fade: (t) => (0.12 + 0.88 * smooth(0, 0.18, t)) * (1 - smooth(0.63, 1, t)),
    });
  }
  return curves;
}

export async function createMagnetopause() {
  const group = new Group();
  const time = { value: 0 };
  const density = await new TextureLoader().loadAsync(
    import.meta.env.BASE_URL + 'textures/plasma-density.webp'
  );
  density.colorSpace = SRGBColorSpace;
  const plasma = new Mesh(
    new PlaneGeometry(16, 7.2),
    new MeshBasicMaterial({
      map: density,
      transparent: true,
      opacity: 0.82,
      blending: AdditiveBlending,
      side: DoubleSide,
      depthWrite: false,
      toneMapped: false,
      forceSinglePass: true,
    })
  );
  plasma.position.x = 4.5;
  const direction = new Vector3();
  group.add(plasma);
  for (const [scale, alpha, color] of [
    [1.015, 0.83, [0.15, 0.55, 1]],
    [0.93, 0.43, [0.13, 0.45, 1]],
    [0.82, 0.22, [0.26, 0.37, 0.94]],
  ]) {
    const mat = new ShaderMaterial({
      uniforms: { uTime: time, uOpacity: { value: alpha }, uColor: { value: color } },
      vertexShader: vert,
      fragmentShader: frag,
      side: DoubleSide,
      transparent: true,
      depthWrite: false,
      blending: AdditiveBlending,
      forceSinglePass: true,
    });
    const mesh = new Mesh(shellGeometry(scale), mat);
    mesh.renderOrder = 1;
    group.add(mesh);
  }
  const curves = boundaryCurves();
  const lines = createRibbons(curves, 0.15);
  group.add(lines.object);
  return {
    object: group,
    curves,
    resize: lines.resize,
    update(t, camera) {
      time.value = t;
      camera.getWorldDirection(direction);
      plasma.rotation.x = Math.atan2(direction.y, -direction.z);
      plasma.position.y = 0.05 * Math.cos(plasma.rotation.x);
      plasma.position.z = 0.05 * Math.sin(plasma.rotation.x);
    },
  };
}
