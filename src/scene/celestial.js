import {
  AdditiveBlending,
  BackSide,
  Group,
  Mesh,
  PlaneGeometry,
  ShaderMaterial,
  SphereGeometry,
  TextureLoader,
  Vector3,
} from 'three';
import { EARTH, EARTH_RADIUS, SUN, SUN_RADIUS, TAU } from './geometry.js';
import { seededRandom } from '../model/simulation.js';
import { createRibbons } from './ribbons.js';

const globeVertex = `
  varying vec2 vUv;
  varying vec3 vNormal;
  varying vec3 vView;
  varying vec3 vWorld;
  void main(){
    vUv=uv;
    vNormal=normalize(mat3(modelMatrix)*normal);
    vec4 p=modelMatrix*vec4(position,1.);
    vWorld=p.xyz;
    vView=normalize(cameraPosition-p.xyz);
    gl_Position=projectionMatrix*viewMatrix*p;
  }`;
const earthFragment = `
  uniform sampler2D uMap;
  varying vec2 vUv; varying vec3 vNormal; varying vec3 vView;
  void main(){
    vec3 raw=texture2D(uMap,vUv).rgb;
    vec3 n=normalize(vNormal), v=normalize(vView), light=normalize(vec3(-1.0,.23,.65));
    float sun=dot(n,light), day=smoothstep(-.28,.85,sun);
    vec3 albedo=pow(raw,vec3(.69));
    float water=smoothstep(.015,.19,raw.b-raw.r)*(1.-smoothstep(.24,.5,raw.r));
    albedo=mix(albedo,vec3(.042,.29,.57)+albedo*.51,water*.80);
    vec3 color=albedo*(.16+day*.98)+vec3(.009,.021,.048)*(1.-day);
    float rim=pow(1.-max(0.,dot(n,v)),3.5);
    color+=vec3(.15,.51,.88)*rim*(.19+.78*day);
    gl_FragColor=vec4(color,1.);
  }`;
const cloudsFragment = `
  uniform sampler2D uCloud;
  varying vec2 vUv; varying vec3 vNormal;
  void main(){
    float density=texture2D(uCloud,vUv).r;
    float light=smoothstep(-.22,.75,dot(normalize(vNormal),normalize(vec3(-1.,.23,.65))));
    gl_FragColor=vec4(mix(vec3(.28,.38,.53),vec3(.94,.97,1.),light),smoothstep(.14,.88,density)*(.16+.62*light));
  }`;
const atmosFragment = `
  varying vec3 vNormal; varying vec3 vView;
  void main(){
    float rim=pow(clamp(1.+dot(normalize(vNormal),normalize(vView)),0.,1.),5.1);
    float light=.48+.52*smoothstep(-.75,.5,dot(normalize(vNormal),normalize(vec3(-1.,.2,.65))));
    gl_FragColor=vec4(.22,.63,1.,rim*light*.95);
  }`;
const sunFragment = `
  uniform sampler2D uMap; uniform float uTime;
  varying vec2 vUv; varying vec3 vNormal; varying vec3 vView;
  void main(){
    vec2 drift=.0012*vec2(sin(vUv.y*53.+uTime*.13)+cos(vUv.x*74.-uTime*.11),cos(vUv.x*48.-uTime*.12));
    vec3 tex=texture2D(uMap,vUv+drift).rgb;
    float detail=texture2D(uMap,vUv*2.1+drift*.5).g;
    float heat=clamp(tex.g*.86+detail*.14,0.,1.);
    vec3 color=mix(vec3(.89,.26,.028),vec3(1.,.94,.55),smoothstep(.12,.93,heat));
    float face=max(0.,dot(normalize(vNormal),normalize(vView)));
    color*=.87+.13*pow(face,.35);
    color+=vec3(.3,.14,.036)*pow(1.-face,4.);
    gl_FragColor=vec4(color,1.);
  }`;
const coronaVert = `varying vec2 vUv;void main(){vUv=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`;
const coronaFrag = `
  uniform float uTime; varying vec2 vUv;
  void main(){
    vec2 p=(vUv-.5)*6.8; float r=length(p), a=atan(p.y,p.x);
    float d=max(0.,r-.99);
    float bands=.5+.5*sin(19.*a+1.5*sin(8.*a+2.3*d-uTime*.075)+5.*d);
    float fine=.5+.5*sin(71.*a+.9*sin(12.*a+7.*d)+2.4*d+uTime*.055);
    float rays=pow(bands,3.)*(.23+.77*pow(fine,2.));
    float halo=.18*exp(-2.3*d)+.34*exp(-7.8*d);
    float fire=.50*exp(-d*(9.+12.*(1.-bands)))+.21*rays*exp(-d*3.1);
    float alpha=(halo+fire)*(1.-smoothstep(2.65,3.35,r));
    vec3 c=mix(vec3(.95,.31,.065),vec3(1.,.69,.24),exp(-6.*d));
    gl_FragColor=vec4(c,alpha);
  }`;

function prominences() {
  const random = seededRandom(3145);
  const curves = [];
  for (let i = 0; i < 104; i++) {
    const angle = random() * TAU,
      length = 0.014 + random() ** 2 * 0.24;
    const height = (0.012 + random() ** 2 * 0.12) * SUN_RADIUS;
    const depth = (random() - 0.5) * 0.7;
    const points = Array.from({ length: 28 }, (_, j) => {
      const t = j / 27,
        a = angle + t * length;
      const r = Math.sqrt(SUN_RADIUS ** 2 - depth ** 2) + height * Math.sin(t * Math.PI) ** 0.8;
      return new Vector3(
        r * Math.cos(a),
        r * Math.sin(a),
        depth + 0.035 * Math.sin(2 * Math.PI * t)
      );
    });
    curves.push({
      points,
      color: [1, 0.57 + random() * 0.18, 0.14],
      width: 0.48 + random() * 0.46,
      opacity: 0.3 + random() * 0.45,
    });
  }
  return createRibbons(curves, 0.23);
}

export async function createBodies(renderer) {
  const loader = new TextureLoader();
  const base = import.meta.env.BASE_URL + 'textures/';
  const [map, clouds, solar] = await Promise.all([
    loader.loadAsync(base + 'earth-blue-marble.jpg'),
    loader.loadAsync(base + 'earth-clouds-opacity.webp'),
    loader.loadAsync(base + 'sun.jpg'),
  ]);
  for (const texture of [map, clouds, solar])
    texture.anisotropy = Math.min(8, renderer.capabilities.getMaxAnisotropy());
  const group = new Group();
  const globe = new Group();
  globe.position.copy(EARTH);
  globe.rotation.z = -0.115;
  globe.rotation.x = 0.09;
  const sphere = new SphereGeometry(EARTH_RADIUS, 80, 48);
  const earth = new Mesh(
    sphere,
    new ShaderMaterial({
      uniforms: { uMap: { value: map } },
      vertexShader: globeVertex,
      fragmentShader: earthFragment,
    })
  );
  const cloudShell = new Mesh(
    new SphereGeometry(EARTH_RADIUS * 1.009, 72, 44),
    new ShaderMaterial({
      uniforms: { uCloud: { value: clouds } },
      vertexShader: globeVertex,
      fragmentShader: cloudsFragment,
      transparent: true,
      depthWrite: false,
    })
  );
  cloudShell.renderOrder = 5;
  const atmosphere = new Mesh(
    new SphereGeometry(EARTH_RADIUS * 1.072, 72, 44),
    new ShaderMaterial({
      vertexShader: globeVertex,
      fragmentShader: atmosFragment,
      side: BackSide,
      transparent: true,
      depthWrite: false,
      blending: AdditiveBlending,
    })
  );
  atmosphere.renderOrder = 4;
  globe.add(earth, cloudShell, atmosphere);
  group.add(globe);
  const sun = new Group();
  sun.position.copy(SUN);
  const time = { value: 0 };
  const solarSphere = new Mesh(
    new SphereGeometry(SUN_RADIUS, 96, 64),
    new ShaderMaterial({
      uniforms: { uMap: { value: solar }, uTime: time },
      vertexShader: globeVertex,
      fragmentShader: sunFragment,
    })
  );
  const flare = prominences();
  sun.add(solarSphere, flare.object);
  const glow = new Mesh(
    new PlaneGeometry(SUN_RADIUS * 6.8, SUN_RADIUS * 6.8),
    new ShaderMaterial({
      uniforms: { uTime: time },
      vertexShader: coronaVert,
      fragmentShader: coronaFrag,
      transparent: true,
      depthWrite: false,
      blending: AdditiveBlending,
    })
  );
  glow.renderOrder = -1;
  sun.add(glow);
  group.add(sun);
  return {
    object: group,
    resize: flare.resize,
    update(t, camera) {
      time.value = t;
      earth.rotation.y = -1.87 + t * 0.009;
      cloudShell.rotation.y = -1.87 + t * 0.0108;
      solarSphere.rotation.y = 0.52 + t * 0.006;
      glow.quaternion.copy(camera.quaternion);
    },
  };
}
