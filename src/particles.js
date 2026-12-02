import * as THREE from 'three'
import gsap from 'gsap'
import { GPUComputationRenderer } from 'three/examples/jsm/misc/GPUComputationRenderer.js'

// 粒子用 GPU 物理模擬：每顆粒子在貼圖裡存「位置」和「速度」，每格畫面更新一次。
// 彈簧把粒子拉向目標形狀；滑鼠給衝量把粒子打飛；亂流讓飛出去的粒子打轉再飄回來。
// 換頁只換目標，粒子從當下位置繼續飛，不會跳。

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

const velocityShader = /* glsl */ `
uniform sampler2D tPrev;
uniform sampler2D tNext;
uniform float uReveal;
uniform float uTime;
uniform float uDt;
uniform float uSpring;
uniform float uDamp;
uniform float uChaos;
uniform vec3 uMouse;
uniform vec3 uMouseVel;
uniform float uMouseActive;
uniform vec3 uBurstOrigin;
uniform float uBurst;
uniform float uMRadius;
uniform float uMSpeedCap;
uniform float uMDrag;
uniform float uMPush;
uniform float uMPushSpd;
uniform float uMForce;
uniform float uTether;
uniform float uTetherStart;
uniform float uFarDamp;
uniform float uBurstStr;
${NOISE}
void main(){
  vec2 uv=gl_FragCoord.xy/resolution.xy;
  vec3 pos=texture2D(texturePosition,uv).xyz;
  vec3 vel=texture2D(textureVelocity,uv).xyz;
  vec4 nx=texture2D(tNext,uv);
  float r=nx.w;
  // 依每顆粒子的亂數錯開出發時間
  vec3 target=r*.75<uReveal?nx.xyz:texture2D(tPrev,uv).xyz;

  vec3 toT=target-pos;
  float dist=length(toT);
  vec3 acc=toT*uSpring*(.55+r*.9);

  // 離開目標越遠，亂流越強；換頁期間整體再加一層
  float loose=clamp(dist*.9,0.,1.6);
  vec3 n=noise3(pos*.55+vec3(0.,0.,uTime*.15));
  acc+=n*(loose*2.6+uChaos*(2.+r*3.));
  acc+=noise3(pos*1.7+uTime*.3)*.25;

  // 滑鼠：沿著滑鼠移動方向打飛＋往外撥開，力道看滑鼠速度
  vec2 dm=pos.xy-uMouse.xy;
  float md=length(dm);
  float fall=smoothstep(uMRadius,0.,md)*uMouseActive;
  // 滑鼠速度封頂：甩得再快，粒子也只被撥開一小段
  vec3 mv=uMouseVel;
  float spd=length(mv.xy);
  if(spd>uMSpeedCap){mv*=uMSpeedCap/spd;spd=uMSpeedCap;}
  vec3 radial=vec3(normalize(dm+1e-5),(r-.5)*1.4);
  acc+=(mv*uMDrag*(1.+r)+radial*(uMPush+spd*uMPushSpd))*fall*uMForce*(1.+r*.75);
  // 被撥離目標超過一定距離就強力拉回（換頁期間不作用，以免影響轉場）
  acc+=toT*smoothstep(uTetherStart,uTetherStart+.75,dist)*uTether*(1.-uChaos);

  // 點擊爆開：一次性的往外衝量
  vec3 bd=pos-uBurstOrigin;
  float bl=length(bd);
  acc+=normalize(bd+vec3(1e-4,0.,0.)+(nx.xyz-.5)*.05)*uBurst*uBurstStr*smoothstep(4.,0.,bl)*(40.+r*80.);

  vel+=acc*uDt;
  // 離目標越遠阻尼越大：被撥開的粒子很快煞住，不會飛太遠
  vel*=exp(-(uDamp+loose*uFarDamp)*uDt);
  gl_FragColor=vec4(vel,1.);
}
`

const positionShader = /* glsl */ `
uniform float uDt;
void main(){
  vec2 uv=gl_FragCoord.xy/resolution.xy;
  vec4 p=texture2D(texturePosition,uv);
  vec3 v=texture2D(textureVelocity,uv).xyz;
  gl_FragColor=vec4(p.xyz+v*uDt,1.);
}
`

const renderVertex = /* glsl */ `
uniform sampler2D tPos;
uniform sampler2D tVel;
uniform float uSize;
uniform float uPixelRatio;
attribute vec2 aRef;
attribute vec4 aRand;
varying float vAlpha;
varying float vMask;
void main(){
  vec3 p=texture2D(tPos,aRef).xyz;
  float spd=length(texture2D(tVel,aRef).xyz);
  vec4 mv=modelViewMatrix*vec4(p,1.);
  gl_Position=projectionMatrix*mv;
  gl_PointSize=uSize*(.35+aRand.w*.9)*uPixelRatio/-mv.z;
  // 飛起來的粒子稍微亮一點，看得出軌跡
  vAlpha=(.25+.75*aRand.z)*smoothstep(16.,5.,-mv.z)*(1.+min(spd*.12,.8));
  vMask=aRand.x;
}
`

const renderFragment = /* glsl */ `
uniform vec3 uColor;
uniform float uOpacity;
uniform float uDensity;
varying float vAlpha;
varying float vMask;
void main(){
  float d=length(gl_PointCoord-.5);
  float a=smoothstep(.5,0.,d);
  a*=a;
  a*=1.-smoothstep(uDensity-.025,uDensity,vMask);
  gl_FragColor=vec4(uColor,a*vAlpha*uOpacity);
}
`

export function createParticleMaterial(uniforms) {
  return new THREE.ShaderMaterial({
    vertexShader: renderVertex,
    fragmentShader: renderFragment,
    uniforms,
    transparent: true,
    depthWrite: false,
    blending: THREE.NormalBlending,
  })
}

function dataTexture(size, data) {
  const t = new THREE.DataTexture(data, size, size, THREE.RGBAFormat, THREE.FloatType)
  t.minFilter = t.magFilter = THREE.NearestFilter
  t.needsUpdate = true
  return t
}

export class ParticleMorph {
  constructor(renderer, size, { half = false } = {}) {
    this.size = size
    const count = (this.count = size * size)
    this.rand = new Float32Array(count)
    for (let i = 0; i < count; i++) this.rand[i] = Math.random()

    // 目標形狀：上一個與下一個，w 存每顆粒子的亂數
    this.prevData = new Float32Array(count * 4)
    this.nextData = new Float32Array(count * 4)
    for (let i = 0; i < count; i++) {
      this.prevData[i * 4 + 3] = this.nextData[i * 4 + 3] = this.rand[i]
    }
    this.tPrev = dataTexture(size, this.prevData)
    this.tNext = dataTexture(size, this.nextData)

    const gpu = (this.gpu = new GPUComputationRenderer(size, size, renderer))
    if (half) gpu.setDataType(THREE.HalfFloatType)
    const pos0 = gpu.createTexture()
    const vel0 = gpu.createTexture()
    // 一開始全部擠在原點，之後爆開成名字
    const pd = pos0.image.data
    for (let i = 0; i < count; i++) {
      pd[i * 4] = (Math.random() - 0.5) * 0.02
      pd[i * 4 + 1] = (Math.random() - 0.5) * 0.02
      pd[i * 4 + 2] = (Math.random() - 0.5) * 0.02
      pd[i * 4 + 3] = 1
    }
    this.velVar = gpu.addVariable('textureVelocity', velocityShader, vel0)
    this.posVar = gpu.addVariable('texturePosition', positionShader, pos0)
    gpu.setVariableDependencies(this.velVar, [this.posVar, this.velVar])
    gpu.setVariableDependencies(this.posVar, [this.posVar, this.velVar])
    this.sim = this.velVar.material.uniforms
    Object.assign(this.sim, {
      tPrev: { value: this.tPrev },
      tNext: { value: this.tNext },
      uReveal: { value: 1 },
      uTime: { value: 0 },
      uDt: { value: 0.016 },
      uSpring: { value: 7.2 },
      uDamp: { value: 2.8 },
      uChaos: { value: 0 },
      uMouse: { value: new THREE.Vector3(99, 99, 0) },
      uMouseVel: { value: new THREE.Vector3() },
      uMouseActive: { value: 0 },
      uBurstOrigin: { value: new THREE.Vector3() },
      uBurst: { value: 0 },
      // 以下可在開發模式的調參面板即時調整
      uMRadius: { value: 1.45 },
      uMSpeedCap: { value: 9 },
      uMDrag: { value: 1.8 },
      uMPush: { value: 0.3 },
      uMPushSpd: { value: 1 },
      uMForce: { value: 4.8 },
      uTether: { value: 16 },
      uTetherStart: { value: 0.7 },
      uFarDamp: { value: 1.6 },
      uBurstStr: { value: 1.5 },
    })
    this.posVar.material.uniforms.uDt = { value: 0.016 }
    const err = gpu.init()
    if (err) console.error(err)

    const geo = new THREE.BufferGeometry()
    const ref = new Float32Array(count * 2)
    const r4 = new Float32Array(count * 4)
    for (let i = 0; i < count; i++) {
      ref[i * 2] = ((i % size) + 0.5) / size
      ref[i * 2 + 1] = (Math.floor(i / size) + 0.5) / size
      for (let k = 0; k < 4; k++) r4[i * 4 + k] = Math.random()
    }
    geo.setAttribute('position', new THREE.BufferAttribute(new Float32Array(count * 3), 3))
    geo.setAttribute('aRef', new THREE.BufferAttribute(ref, 2))
    geo.setAttribute('aRand', new THREE.BufferAttribute(r4, 4))
    geo.boundingSphere = new THREE.Sphere(new THREE.Vector3(), 50)

    this.uniforms = {
      tPos: { value: null },
      tVel: { value: null },
      uSize: { value: 26 },
      uPixelRatio: { value: Math.min(devicePixelRatio, 2) },
      uColor: { value: new THREE.Color('#e8ecef') },
      uOpacity: { value: 0.85 },
      uDensity: { value: 1 },
    }
    this.points = new THREE.Points(
      geo,
      createParticleMaterial(this.uniforms),
    )
  }

  // 換目標形狀。上一段還沒全部出發時，把「每顆粒子現在追的目標」當作新的上一段，避免跳動。
  setTarget(shape) {
    const { prevData, nextData, rand, count } = this
    const reveal = this.sim.uReveal.value
    for (let i = 0; i < count; i++) {
      const k = i * 4
      if (rand[i] * 0.75 < reveal) {
        prevData[k] = nextData[k]
        prevData[k + 1] = nextData[k + 1]
        prevData[k + 2] = nextData[k + 2]
      }
      nextData[k] = shape[i * 3]
      nextData[k + 1] = shape[i * 3 + 1]
      nextData[k + 2] = shape[i * 3 + 2]
    }
    this.tPrev.needsUpdate = true
    this.tNext.needsUpdate = true
    gsap.killTweensOf(this.sim.uReveal)
    this.sim.uReveal.value = 0
    gsap.to(this.sim.uReveal, { value: 1, duration: 0.9, ease: 'none' })
    gsap.killTweensOf(this.sim.uChaos)
    gsap.timeline()
      .to(this.sim.uChaos, { value: 1, duration: 0.45, ease: 'power2.out' })
      .to(this.sim.uChaos, { value: 0, duration: 1.6, ease: 'power2.inOut' })
  }

  burst(origin) {
    this.sim.uBurstOrigin.value.copy(origin)
    gsap.killTweensOf(this.sim.uBurst)
    gsap.timeline()
      .to(this.sim.uBurst, { value: 1, duration: 0.06 })
      .to(this.sim.uBurst, { value: 0, duration: 0.18 })
  }

  update(dt, time) {
    // 分小步算，掉幀時物理也穩定
    const steps = dt > 0.02 ? 2 : 1
    const h = dt / steps
    this.sim.uTime.value = time
    this.sim.uDt.value = h
    this.posVar.material.uniforms.uDt.value = h
    for (let i = 0; i < steps; i++) this.gpu.compute()
    this.uniforms.tPos.value = this.gpu.getCurrentRenderTarget(this.posVar).texture
    this.uniforms.tVel.value = this.gpu.getCurrentRenderTarget(this.velVar).texture
  }
}
