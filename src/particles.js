import * as THREE from 'three'

// Ashima simplex noise（MIT）
const NOISE = /* glsl */ `
vec3 mod289(vec3 x){return x-floor(x*(1./289.))*289.;}
vec4 mod289(vec4 x){return x-floor(x*(1./289.))*289.;}
vec4 permute(vec4 x){return mod289(((x*34.)+1.)*x);}
vec4 taylorInvSqrt(vec4 r){return 1.79284291400159-.85373472095314*r;}
float snoise(vec3 v){
  const vec2 C=vec2(1./6.,1./3.);const vec4 D=vec4(0.,.5,1.,2.);
  vec3 i=floor(v+dot(v,C.yyy));vec3 x0=v-i+dot(i,C.xxx);
  vec3 g=step(x0.yzx,x0.xyz);vec3 l=1.-g;vec3 i1=min(g.xyz,l.zxy);vec3 i2=max(g.xyz,l.zxy);
  vec3 x1=x0-i1+C.xxx;vec3 x2=x0-i2+C.yyy;vec3 x3=x0-D.yyy;
  i=mod289(i);
  vec4 p=permute(permute(permute(i.z+vec4(0.,i1.z,i2.z,1.))+i.y+vec4(0.,i1.y,i2.y,1.))+i.x+vec4(0.,i1.x,i2.x,1.));
  float n_=.142857142857;vec3 ns=n_*D.wyz-D.xzx;
  vec4 j=p-49.*floor(p*ns.z*ns.z);vec4 x_=floor(j*ns.z);vec4 y_=floor(j-7.*x_);
  vec4 x=x_*ns.x+ns.yyyy;vec4 y=y_*ns.x+ns.yyyy;vec4 h=1.-abs(x)-abs(y);
  vec4 b0=vec4(x.xy,y.xy);vec4 b1=vec4(x.zw,y.zw);
  vec4 s0=floor(b0)*2.+1.;vec4 s1=floor(b1)*2.+1.;vec4 sh=-step(h,vec4(0.));
  vec4 a0=b0.xzyw+s0.xzyw*sh.xxyy;vec4 a1=b1.xzyw+s1.xzyw*sh.zzww;
  vec3 p0=vec3(a0.xy,h.x);vec3 p1=vec3(a0.zw,h.y);vec3 p2=vec3(a1.xy,h.z);vec3 p3=vec3(a1.zw,h.w);
  vec4 norm=taylorInvSqrt(vec4(dot(p0,p0),dot(p1,p1),dot(p2,p2),dot(p3,p3)));
  p0*=norm.x;p1*=norm.y;p2*=norm.z;p3*=norm.w;
  vec4 m=max(.6-vec4(dot(x0,x0),dot(x1,x1),dot(x2,x2),dot(x3,x3)),0.);m=m*m;
  return 42.*dot(m*m,vec4(dot(p0,x0),dot(p1,x1),dot(p2,x2),dot(p3,x3)));
}
vec3 noise3(vec3 p){
  return vec3(snoise(p),snoise(p+vec3(31.4,-17.2,5.1)),snoise(p+vec3(-9.7,23.3,47.9)));
}
`

const vertexShader = /* glsl */ `
uniform float uTime;
uniform float uProgress;
uniform float uSize;
uniform float uPixelRatio;
uniform float uScatter;
uniform vec3 uMouse;
uniform vec4 uTrail[TRAIL];
uniform float uMouseActive;
uniform vec3 uBurstOrigin;
uniform float uBurst;
attribute vec3 aTo;
attribute vec4 aRand;
varying float vAlpha;
${NOISE}
float ease(float t){return t<.5?4.*t*t*t:1.-pow(-2.*t+2.,3.)/2.;}
void main(){
  float delay=aRand.x*.35;
  float t=clamp((uProgress-delay)/.65,0.,1.);
  float e=ease(t);
  vec3 p=mix(position,aTo,e);
  float mid=sin(t*3.14159);
  vec3 n=noise3(p*.45+vec3(0.,0.,uTime*.12));
  p+=n*mid*uScatter*(.6+aRand.y*1.4);
  p+=noise3(p*1.6+uTime*.25)*.018;

  // 滑鼠：目前位置推開，走過的軌跡留下亂流，越快越散
  vec2 dm=p.xy-uMouse.xy;
  float fm=smoothstep(1.3,0.,length(dm))*uMouseActive;
  p.xy+=normalize(dm+1e-5)*fm*(.5+aRand.z*.9);
  p.z+=fm*(aRand.w-.4)*1.2;
  float turb=0.;
  for(int i=0;i<TRAIL;i++){
    vec4 tr=uTrail[i];
    vec2 d=p.xy-tr.xy;
    float f=smoothstep(1.5,0.,length(d))*tr.w;
    p.xy+=normalize(d+1e-5)*f*(.4+aRand.z*1.6);
    turb+=f;
  }
  turb=min(turb,2.2);
  p+=noise3(p*1.4+vec3(uTime*.8,0.,float(TRAIL)))*turb*(.5+aRand.y*1.3);
  p.z+=turb*(aRand.w-.45)*1.6;

  vec4 world=modelMatrix*vec4(p,1.);

  vec3 bd=normalize(world.xyz-uBurstOrigin+(aRand.xyz-.5)*.8);
  bd.z*=.35;
  float near=smoothstep(3.5,0.,length(world.xy-uBurstOrigin.xy));
  world.xyz+=bd*uBurst*(.4+aRand.w*1.8)*(.35+near);

  vec4 mv=viewMatrix*world;
  gl_Position=projectionMatrix*mv;
  gl_PointSize=uSize*(.35+aRand.w*.9)*uPixelRatio/-mv.z;
  vAlpha=(.25+.75*aRand.z)*smoothstep(16.,5.,-mv.z);
  vAlpha*=1.+mid*.6+turb*.3;
}
`

const fragmentShader = /* glsl */ `
uniform vec3 uColor;
uniform float uOpacity;
varying float vAlpha;
void main(){
  float d=length(gl_PointCoord-.5);
  float a=smoothstep(.5,0.,d);
  a*=a;
  gl_FragColor=vec4(uColor,a*vAlpha*uOpacity);
}
`

export class ParticleMorph {
  constructor(count) {
    this.count = count
    const geo = new THREE.BufferGeometry()
    this.from = new Float32Array(count * 3)
    this.to = new Float32Array(count * 3)
    const r = new Float32Array(count * 4)
    for (let i = 0; i < count * 4; i++) r[i] = Math.random()
    // 一開始全部擠在原點，載入完再爆開成名字
    for (let i = 0; i < count * 3; i++) this.from[i] = (Math.random() - 0.5) * 0.02
    this.to.set(this.from)
    this.rand = r
    geo.setAttribute('position', new THREE.BufferAttribute(this.from, 3))
    geo.setAttribute('aTo', new THREE.BufferAttribute(this.to, 3))
    geo.setAttribute('aRand', new THREE.BufferAttribute(r, 4))
    geo.boundingSphere = new THREE.Sphere(new THREE.Vector3(), 50)

    this.uniforms = {
      uTime: { value: 0 },
      uProgress: { value: 1 },
      uSize: { value: 26 },
      uPixelRatio: { value: Math.min(window.devicePixelRatio, 2) },
      uScatter: { value: 1.6 },
      uMouse: { value: new THREE.Vector3(99, 99, 0) },
      uMouseActive: { value: 0 },
      uTrail: { value: Array.from({ length: 14 }, () => new THREE.Vector4(99, 99, 0, 0)) },
      uBurstOrigin: { value: new THREE.Vector3() },
      uBurst: { value: 0 },
      uColor: { value: new THREE.Color('#e8ecef') },
      uOpacity: { value: 0.85 },
    }
    const mat = new THREE.ShaderMaterial({
      vertexShader,
      fragmentShader,
      defines: { TRAIL: 14 },
      uniforms: this.uniforms,
      transparent: true,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
    })
    this.points = new THREE.Points(geo, mat)
    this.geo = geo
  }

  // 依照 shader 同樣的公式（不含雜訊）算出目前位置，當作下一段的起點，切換到一半也不會跳。
  snapshot() {
    const p = this.uniforms.uProgress.value
    const { from, to, rand, count } = this
    for (let i = 0; i < count; i++) {
      const t = Math.min(Math.max((p - rand[i * 4] * 0.35) / 0.65, 0), 1)
      const e = t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2
      const k = i * 3
      from[k] += (to[k] - from[k]) * e
      from[k + 1] += (to[k + 1] - from[k + 1]) * e
      from[k + 2] += (to[k + 2] - from[k + 2]) * e
    }
  }

  setTarget(target) {
    this.snapshot()
    this.to.set(target)
    this.geo.attributes.position.needsUpdate = true
    this.geo.attributes.aTo.needsUpdate = true
    this.uniforms.uProgress.value = 0
  }
}
