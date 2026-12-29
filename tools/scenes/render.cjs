// Renders the hotel's landscapes from scene.frag. Everything is original, so there are no image licences to manage.
//   node tools/scenes/render.cjs <width> <samples> <scene numbers> [mask]
// Scenes: 0 dawn, 1 moonlight, 2 valley, 3 dunes, 4 bay at midday, 5 bay at dusk.
const {chromium}=require('playwright');const fs=require('fs');
(async()=>{const W=+process.argv[2]||960,H=W*9/16,AA=+process.argv[3]||1;const only=process.argv[4]?process.argv[4].split(',').map(Number):[0,1,2,3,4,5];const MASK=process.argv[5]==='mask';
const b=await chromium.launch({args:['--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader','--ignore-gpu-blocklist']});const p=await b.newPage();
p.setDefaultTimeout(0);const fs_=fs.readFileSync(__dirname+'/scene.frag','utf8');
for(const s of only){const t0=Date.now();
await p.evaluate(({W,H,f,s,MASK})=>{const c=document.createElement('canvas');c.width=W;c.height=H;const g=c.getContext('webgl2',{preserveDrawingBuffer:true});
const mk=(t,x)=>{const h=g.createShader(t);g.shaderSource(h,x);g.compileShader(h);if(!g.getShaderParameter(h,g.COMPILE_STATUS))throw Error(g.getShaderInfoLog(h));return h};
const P=g.createProgram();g.attachShader(P,mk(g.VERTEX_SHADER,'#version 300 es\nin vec2 a;void main(){gl_Position=vec4(a,0,1);}'));g.attachShader(P,mk(g.FRAGMENT_SHADER,f));g.linkProgram(P);g.useProgram(P);
g.bindBuffer(g.ARRAY_BUFFER,g.createBuffer());g.bufferData(g.ARRAY_BUFFER,new Float32Array([-1,-1,3,-1,-1,3]),g.STATIC_DRAW);g.enableVertexAttribArray(0);g.vertexAttribPointer(0,2,g.FLOAT,false,0,0);
g.uniform2f(g.getUniformLocation(P,'R'),W,H);g.uniform1i(g.getUniformLocation(P,'S'),s);g.uniform1i(g.getUniformLocation(P,'MASK'),MASK?1:0);const a=document.createElement('canvas');a.width=W;a.height=H;window.X={g,P,c,acc:new Float32Array(W*H*3)}},{W,H,f:fs_,s,MASK});
const T=120;for(let k=0;k<AA;k++)for(let y=0;y<H;y+=T){await p.evaluate(({y,T,W,H,k,AA})=>{const {g,P,acc}=X;g.uniform2f(g.getUniformLocation(P,'J'),((k*.618)%1)-.5,((k+.5)/AA)-.5);g.enable(g.SCISSOR_TEST);g.scissor(0,y,W,T);g.drawArrays(g.TRIANGLES,0,3);const h=Math.min(T,H-y),px=new Uint8Array(W*h*4);g.readPixels(0,y,W,h,g.RGBA,g.UNSIGNED_BYTE,px);for(let i=0,j=y*W*3;i<px.length;i+=4){acc[j++]+=px[i];acc[j++]+=px[i+1];acc[j++]+=px[i+2]}},{y,T,W,H,k,AA})}
const d=await p.evaluate(({W,H,AA,MASK})=>{const a=document.createElement('canvas');a.width=W;a.height=H;const x=a.getContext('2d'),I=x.createImageData(W,H),A=X.acc;for(let y=0;y<H;y++)for(let i=0;i<W;i++){const j=((H-1-y)*W+i)*3,k=(y*W+i)*4,n=MASK?0:Math.random()*1.6-.8;for(let c=0;c<3;c++)I.data[k+c]=A[j+c]/AA+n;I.data[k+3]=255}x.putImageData(I,0,0);return a.toDataURL('image/jpeg',.86)},{W,H,AA,MASK});
fs.writeFileSync(`${__dirname}/out-${s}${MASK?'-mask':''}.jpg`,Buffer.from(d.split(',')[1],'base64'));console.log(s,(Date.now()-t0)/1000+'s')}
await b.close()})().catch(e=>{console.error(e);process.exit(1)});
