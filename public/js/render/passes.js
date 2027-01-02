// The two effects that change during play: bloom, and the final colour and lens shader.
// They need no WebGL until something is drawn, so the game can be tested without a browser.
import * as THREE from 'three';
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js';
import { ShaderPass } from 'three/addons/postprocessing/ShaderPass.js';

export const bloomPass = new UnrealBloomPass(new THREE.Vector2(innerWidth, innerHeight), 0.38, 0.4, 1.05);

const FinalShader = {
  uniforms: {
    tDiffuse: { value: null },
    uTime: { value: 0 },
    uVig: { value: 0.48 },
    uDmg: { value: 0 },
    uChroma: { value: 0 },
    uTint: { value: new THREE.Color(1, 1, 1) },
    uTintAmt: { value: 0 },
    uSat: { value: 1.2 },
    uLow: { value: 0 },
    uRadial: { value: 0 },
    uFlash: { value: 0 },
    uFlashCol: { value: new THREE.Color(1, 1, 1) },
    uRes: { value: new THREE.Vector2(innerWidth || 1280, innerHeight || 720) },
    uTiltFocus: { value: 0.52 },
    uTiltBand: { value: 0.16 },
    uTiltAmt: { value: 1.0 },
  },
  vertexShader: `varying vec2 vUv; void main(){ vUv=uv; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.0); }`,
  fragmentShader: `
    uniform sampler2D tDiffuse; uniform float uTime,uVig,uDmg,uChroma,uTintAmt,uSat,uLow,uRadial,uFlash,uTiltFocus,uTiltBand,uTiltAmt;
    uniform vec2 uRes; uniform vec3 uTint, uFlashCol; varying vec2 vUv;
    void main(){
      vec2 uv=vUv; vec2 c=uv-0.5; float r=length(c);
      vec3 col;
      // Miniature diorama tilt-shift depth-of-field bokeh blur
      float tiltD = max(0.0, abs(uv.y - uTiltFocus) - uTiltBand);
      float blur = smoothstep(0.0, 0.36, tiltD) * uTiltAmt;
      if(uRadial>0.001){
        vec3 acc=vec3(0.0);
        for(int i=0;i<6;i++){ float k=1.0-float(i)*uRadial*0.018; acc+=texture2D(tDiffuse,0.5+c*k).rgb; }
        col=acc/6.0;
      } else if(blur > 0.004){
        vec2 px = (blur * 6.5) / uRes;
        vec3 acc = texture2D(tDiffuse, uv).rgb * 1.4;
        float wsum = 1.4;
        // 12-tap dual-ring circular miniature bokeh
        for(int i=0;i<8;i++){
          float a = float(i) * 0.78539816;
          vec2 off = vec2(cos(a), sin(a)) * px;
          acc += texture2D(tDiffuse, clamp(uv + off, 0.001, 0.999)).rgb;
          wsum += 1.0;
        }
        for(int i=0;i<4;i++){
          float a = float(i) * 1.5707963 + 0.392699;
          vec2 off = vec2(cos(a), sin(a)) * px * 0.52;
          acc += texture2D(tDiffuse, clamp(uv + off, 0.001, 0.999)).rgb * 1.15;
          wsum += 1.15;
        }
        col = acc / wsum;
      } else col=texture2D(tDiffuse,uv).rgb;
      if(uChroma>0.001){
        vec2 off=c*uChroma*0.03*r;
        col.r=mix(col.r,texture2D(tDiffuse,uv+off).r,0.9);
        col.b=mix(col.b,texture2D(tDiffuse,uv-off).b,0.9);
      }
      float l=dot(col,vec3(0.299,0.587,0.114));
      col=mix(vec3(l),col,uSat);
      col=mix(col, col*uTint*1.35 + uTint*0.04, uTintAmt);
      float v=1.0-smoothstep(0.32,0.98,r);
      col*=mix(1.0,v,uVig);
      float edge=smoothstep(0.32,0.78,r);
      col=mix(col, vec3(0.75,0.02,0.05)*(0.35+l), edge*uDmg);
      col+=vec3(0.45,0.0,0.03)*edge*uLow;
      col=mix(col,uFlashCol,uFlash);
      gl_FragColor=vec4(col,1.0);
    }`,
};

export const finalPass = new ShaderPass(FinalShader);
