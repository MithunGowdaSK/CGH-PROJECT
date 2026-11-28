import {
  AdditiveBlending,
  BackSide,
  BufferGeometry,
  Float32BufferAttribute,
  Group,
  Mesh,
  Points,
  ShaderMaterial,
  SphereGeometry,
} from 'three';
import { seededRandom } from '../model/simulation.js';

const skyVert = `varying vec3 direction;void main(){direction=position;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`;
const skyFrag = `
  varying vec3 direction;
  float hash(vec3 p){p=fract(p*.3183099+vec3(.11,.34,.57));p*=17.;return fract(p.x*p.y*p.z*(p.x+p.y+p.z));}
  float noise(vec3 p){vec3 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);
    return mix(mix(mix(hash(i),hash(i+vec3(1,0,0)),f.x),mix(hash(i+vec3(0,1,0)),hash(i+vec3(1,1,0)),f.x),f.y),
    mix(mix(hash(i+vec3(0,0,1)),hash(i+vec3(1,0,1)),f.x),mix(hash(i+vec3(0,1,1)),hash(i+1.),f.x),f.y),f.z);}
  void main(){vec3 d=normalize(direction);
    float cloud=.52*noise(d*13.+vec3(2.3,1.7,8.1))+.26*noise(d*28.)+.14*noise(d*60.)+.08*noise(d*125.);
    float band=exp(-abs(d.y-d.x*.26+.10)*7.);
    vec3 col=vec3(.014,.023,.043)+vec3(.030,.041,.082)*cloud+vec3(.026,.03,.079)*band*pow(cloud,1.6);
    gl_FragColor=vec4(col,1.);
  }`;
const starVert = `
  uniform float uDpr; attribute float aSize; attribute vec3 tint; varying vec3 vColor;
  void main(){vColor=tint;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);gl_PointSize=aSize*uDpr;}`;
const starFrag = `
  varying vec3 vColor;
  void main(){vec2 uv=gl_PointCoord-.5;float d=length(uv)*2.;float a=exp(-3.3*d*d)*(1.-smoothstep(.78,1.,d));gl_FragColor=vec4(vColor,a);}`;

export function createSpace() {
  const group = new Group();
  const sky = new Mesh(
    new SphereGeometry(76, 40, 28),
    new ShaderMaterial({
      vertexShader: skyVert,
      fragmentShader: skyFrag,
      side: BackSide,
      depthWrite: false,
    })
  );
  sky.renderOrder = -9;
  group.add(sky);
  const rand = seededRandom(7722),
    pos = [],
    color = [],
    sizes = [];
  for (let i = 0; i < 30000; i++) {
    const z = 2 * rand() - 1,
      phi = 2 * Math.PI * rand(),
      r = 35 + rand() * 25;
    const lat = Math.sqrt(1 - z * z);
    pos.push(r * lat * Math.cos(phi), r * z, r * lat * Math.sin(phi));
    const intensity = 0.21 + 0.7 * rand() ** 2.5,
      warm = rand();
    color.push(
      intensity * (warm > 0.91 ? 1 : 0.75),
      intensity * (warm > 0.91 ? 0.82 : 0.86),
      intensity * (warm > 0.91 ? 0.64 : 1)
    );
    sizes.push(0.69 + rand() ** 3 * 1.73 + (i % 149 === 0 ? 1.5 : 0));
  }
  const g = new BufferGeometry();
  g.setAttribute('position', new Float32BufferAttribute(pos, 3));
  g.setAttribute('tint', new Float32BufferAttribute(color, 3));
  g.setAttribute('aSize', new Float32BufferAttribute(sizes, 1));
  const mat = new ShaderMaterial({
    uniforms: { uDpr: { value: 1 } },
    vertexShader: starVert,
    fragmentShader: starFrag,
    depthWrite: false,
    transparent: true,
    blending: AdditiveBlending,
  });
  const stars = new Points(g, mat);
  stars.renderOrder = -7;
  group.add(stars);
  return {
    object: group,
    resize(_w, _h, dpr) {
      mat.uniforms.uDpr.value = dpr;
    },
  };
}
