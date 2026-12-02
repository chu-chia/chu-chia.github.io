import * as THREE from 'three'

// 背景照片：全螢幕貼圖，依滑鼠位置做「景深位移」。
// 沒有真的深度圖，用「畫面邊緣比較近、中心比較遠」近似，室內透視照片效果最好。
export function createBackground(url) {
  const tex = new THREE.TextureLoader().load(url, (t) => {
    uniforms.uTexRes.value.set(t.image.width, t.image.height)
  })
  tex.colorSpace = THREE.SRGBColorSpace
  const uniforms = {
    uTex: { value: tex },
    uRes: { value: new THREE.Vector2(innerWidth, innerHeight) },
    uTexRes: { value: new THREE.Vector2(16, 9) },
    uMouse: { value: new THREE.Vector2() },
    uDim: { value: 0.42 },
    uFog: { value: new THREE.Color('#454c52') },
  }
  const mat = new THREE.ShaderMaterial({
    uniforms,
    depthTest: false,
    depthWrite: false,
    vertexShader: /* glsl */ `
      varying vec2 vUv;
      void main(){ vUv=uv; gl_Position=vec4(position.xy,.999,1.); }
    `,
    fragmentShader: /* glsl */ `
      uniform sampler2D uTex; uniform vec2 uRes, uTexRes, uMouse; uniform float uDim; uniform vec3 uFog;
      varying vec2 vUv;
      void main(){
        float sr=uRes.x/uRes.y, tr=uTexRes.x/uTexRes.y;
        vec2 s=sr>tr?vec2(1.,tr/sr):vec2(sr/tr,1.);
        vec2 c=(vUv-.5);
        float depth=smoothstep(.05,.75,length(c*vec2(1.25,1.)));
        vec2 uv=c*s*.84+vec2(.5,.66);
        uv-=uMouse*vec2(.022,.016)*(.15+depth*1.1);
        vec3 col=texture2D(uTex,uv).rgb;
        col=col/(1.+col*2.2)*1.9;
        col=mix(col,uFog,(1.-depth)*.32);
        col*=uDim;
        col*=smoothstep(1.05,.25,length(c*vec2(1.,1.15)));
        col*=mix(.35,1.,smoothstep(-.5,-.05,c.y));
        gl_FragColor=vec4(col,1.);
        #include <colorspace_fragment>
      }
    `,
  })
  const mesh = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), mat)
  mesh.frustumCulled = false
  mesh.renderOrder = -10
  return { mesh, uniforms }
}

// 前景浮塵：離鏡頭近、粒子大、模糊，視角轉動時位移最大，做出前中後三層。
export function createDust(count = 500) {
  const pos = new Float32Array(count * 3)
  const r = new Float32Array(count)
  for (let i = 0; i < count; i++) {
    pos[i * 3] = (Math.random() - 0.5) * 18
    pos[i * 3 + 1] = (Math.random() - 0.5) * 11
    pos[i * 3 + 2] = Math.random() * 7 - 2
    r[i] = Math.random()
  }
  const geo = new THREE.BufferGeometry()
  geo.setAttribute('position', new THREE.BufferAttribute(pos, 3))
  geo.setAttribute('aR', new THREE.BufferAttribute(r, 1))
  const uniforms = { uTime: { value: 0 }, uPixelRatio: { value: Math.min(devicePixelRatio, 2) } }
  const mat = new THREE.ShaderMaterial({
    uniforms,
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    vertexShader: /* glsl */ `
      uniform float uTime, uPixelRatio; attribute float aR; varying float vA;
      void main(){
        vec3 p=position;
        p.y=mod(position.y+5.5+uTime*.05*(.3+aR),11.)-5.5;
        p.x+=sin(uTime*.2+aR*30.)*.25;
        vec4 mv=modelViewMatrix*vec4(p,1.);
        gl_Position=projectionMatrix*mv;
        gl_PointSize=(30.+aR*90.)*uPixelRatio/-mv.z;
        vA=.05+.12*aR;
      }
    `,
    fragmentShader: /* glsl */ `
      varying float vA;
      void main(){ float d=length(gl_PointCoord-.5); gl_FragColor=vec4(vec3(.91,.93,.94),smoothstep(.5,.0,d)*vA); }
    `,
  })
  const pts = new THREE.Points(geo, mat)
  pts.frustumCulled = false
  return { points: pts, uniforms }
}
