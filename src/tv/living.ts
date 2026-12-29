// The living picture. One small shader moves the water, the clouds, the mist and the town lights of a still image.
// It measures itself: on a slow TV it first draws fewer pixels, then gives up and leaves the still picture.
import type { Scene } from '../data/scenes';

const VERT = 'attribute vec2 a;varying vec2 v;void main(){v=vec2(a.x*.5+.5,.5-a.y*.5);gl_Position=vec4(a,0.,1.);}';
const FRAG = `precision highp float;varying vec2 v;uniform sampler2D A,M;uniform float t;uniform vec2 sun;uniform vec3 k; // k = sky, mist, lights
float h(vec2 p){p=fract(p*vec2(123.34,456.21));p+=dot(p,p+45.32);return fract(p.x*p.y);}
float n(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(h(i),h(i+vec2(1,0)),f.x),mix(h(i+vec2(0,1)),h(i+vec2(1,1)),f.x),f.y);}
void main(){
  vec2 m=texture2D(M,v).rg;vec3 c;
  float d=max((v.y-.6)/.4,0.);
  // water: waves get longer and slower towards the viewer
  float z=1./(d+.035);
  float w=sin(z*9.+t*1.15+n(vec2(v.x*7.,z*2.+t*.25))*5.)+.6*sin(z*21.-t*1.6+v.x*26.);
  vec2 q=vec2(w*.0011*(.35+d*1.6),w*.0021*(.12+d))*smoothstep(.55,.95,m.r)*smoothstep(0.,.05,d);
  // sky: two copies drift and take turns, so the clouds always move and never jump
  float s=k.x*smoothstep(.8,1.,m.g)*smoothstep(.10,.24,distance(v*vec2(1.78,1.),sun*vec2(1.78,1.)));
  float a=fract(t/46.),b=fract(a+.5);vec2 dir=vec2(.034,-.003)*s*(1.25-v.y);
  if(s>.001){c=mix(texture2D(A,v-dir*(a-.5)).rgb,texture2D(A,v-dir*(b-.5)).rgb,abs(a-.5)*2.);}
  else c=texture2D(A,v+q).rgb;
  float l=dot(c,vec3(.3,.6,.1));
  // light glinting on the crests
  float g=n(vec2(v.x*90.,z*46.+t*1.2))*n(vec2(v.x*41.-t*.5,z*23.));
  c+=c*smoothstep(.42,.75,g)*smoothstep(.8,1.,m.r)*smoothstep(.03,.16,d)*smoothstep(.25,.8,l)*1.1;
  c*=1.+.05*w*smoothstep(.8,1.,m.r)*smoothstep(.0,.08,d)*(.3+d);
  // town lights
  float land=1.-smoothstep(.0,.06,m.r+m.g);
  c*=1.+k.z*land*smoothstep(.45,.75,l)*(.7*sin(t*1.7+h(floor(v*vec2(240.,135.)))*40.));
  // mist in the valley
  float y=smoothstep(.42,.62,v.y)*smoothstep(1.05,.66,v.y);
  c=mix(c,vec3(.86,.89,.89),k.y*y*smoothstep(.35,.95,n(vec2(v.x*3.-t*.035,v.y*7.+t*.012))*.65+n(vec2(v.x*7.-t*.06,v.y*15.))*.35)*.42);
  gl_FragColor=vec4(c,1.);}`;

const load = (src: string) => new Promise<HTMLImageElement>((ok, no) => { const i = new Image(); i.onload = () => ok(i); i.onerror = no; i.src = src; });
let tooSlow = false; // remembered for the whole visit

export function animate(canvas: HTMLCanvasElement, scene: Scene, onReady: () => void, held?: () => boolean): () => void {
  let stop = false, raf = 0;
  const gl = !tooSlow && scene.mask ? canvas.getContext('webgl', { alpha: false, antialias: false, depth: false, powerPreference: 'low-power' }) : null;
  if (!gl) return () => {};
  const end = () => { if (stop) return; stop = true; cancelAnimationFrame(raf); gl.getExtension('WEBGL_lose_context')?.loseContext(); };
  Promise.all([load(scene.src), load(scene.mask!)]).then(([img, mask]) => {
    if (stop) return;
    const p = gl.createProgram()!;
    for (const [type, src] of [[gl.VERTEX_SHADER, VERT], [gl.FRAGMENT_SHADER, FRAG]] as const) {
      const s = gl.createShader(type)!; gl.shaderSource(s, src); gl.compileShader(s);
      if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) { console.warn(gl.getShaderInfoLog(s)); return; }
      gl.attachShader(p, s);
    }
    gl.linkProgram(p); gl.useProgram(p);
    gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer()); gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW);
    const at = gl.getAttribLocation(p, 'a'); gl.enableVertexAttribArray(at); gl.vertexAttribPointer(at, 2, gl.FLOAT, false, 0, 0);
    [img, mask].forEach((im, i) => {
      gl.activeTexture(gl.TEXTURE0 + i); gl.bindTexture(gl.TEXTURE_2D, gl.createTexture());
      gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGB, gl.RGB, gl.UNSIGNED_BYTE, im);
      for (const [k, v] of [[gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE], [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE], [gl.TEXTURE_MIN_FILTER, gl.LINEAR], [gl.TEXTURE_MAG_FILTER, gl.LINEAR]]) gl.texParameteri(gl.TEXTURE_2D, k, v);
    });
    const u = (n: string) => gl.getUniformLocation(p, n);
    gl.uniform1i(u('A'), 0); gl.uniform1i(u('M'), 1); gl.uniform2fv(u('sun'), scene.sun || [2, 2]); gl.uniform3f(u('k'), scene.sky || 0, scene.mist || 0, scene.lights || 0);
    const time = u('t');
    const size = (w: number) => { canvas.width = Math.round(w); canvas.height = Math.round(w * 9 / 16); gl.viewport(0, 0, canvas.width, canvas.height); };
    size(Math.min(1920, Math.max(960, canvas.getBoundingClientRect().width * (window.devicePixelRatio || 1))));
    const t0 = performance.now(); let last = 0, prev = 0, late = 0, seen = 0, shown = false;
    const frame = (now: number) => {
      if (stop) return;
      raf = requestAnimationFrame(frame);
      if (held?.()) { prev = 0; return; } // something covers the picture, so there is nothing to draw
      if (prev) { // is this TV keeping up?
        seen++; if (now - prev > 45) late++;
        if (seen >= 60) {
          if (late > 30) { if (canvas.width > 960) size(960); else { tooSlow = true; canvas.style.opacity = '0'; setTimeout(end, 700); return; } }
          seen = late = 0;
        }
      }
      prev = now;
      if (now - last < 30) return; // 30 pictures a second is plenty for water
      last = now;
      gl.uniform1f(time, (now - t0) / 1000 + 20); gl.drawArrays(gl.TRIANGLES, 0, 3);
      if (!shown) { shown = true; onReady(); }
    };
    raf = requestAnimationFrame(frame);
  }).catch(() => {});
  return end;
}
