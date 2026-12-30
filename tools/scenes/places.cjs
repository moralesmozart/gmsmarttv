// Renders the pictures of the hotel's places from places.frag. Everything is original, so there are no image licences to manage.
//   node tools/scenes/places.cjs <width> <samples> <names or all> <folder>
const {chromium}=require('playwright'),fs=require('fs'),path=require('path');
const PLACES={breakfast:[0,0],dinner:[1,5],bar:[2,1],pool:[3,4],spa:[4,5],harbour:[5,5],market:[6,4],lighthouse:[7,1],'room-service':[8,1]}; // [objects, light]
(async()=>{const W=+process.argv[2]||960,H=W*9/16,AA=+process.argv[3]||1,out=process.argv[5]||__dirname,names=!process.argv[4]||process.argv[4]==='all'?Object.keys(PLACES):process.argv[4].split(',');
const base=fs.readFileSync(path.join(__dirname,'scene.frag'),'utf8'),cut=base.indexOf('vec3 render(vec2 fc){'),end=base.indexOf('void main()');
const bg=base.slice(cut,end).replace(/vec3 render\(vec2 fc\)\{\n[^\n]*\n/,'vec3 bg(vec3 ro,vec3 d){\n'),frag=base.slice(0,cut)+bg+fs.readFileSync(path.join(__dirname,'places.frag'),'utf8');
const b=await chromium.launch({args:['--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader','--ignore-gpu-blocklist']});
for(const name of names){const t0=Date.now(),p=await b.newPage(),[O,S]=PLACES[name];p.setDefaultTimeout(0);
await p.evaluate(({W,H,f,S,O})=>{const c=document.createElement('canvas');c.width=W;c.height=H;const g=c.getContext('webgl2',{preserveDrawingBuffer:true});
const mk=(t,x)=>{const h=g.createShader(t);g.shaderSource(h,x);g.compileShader(h);if(!g.getShaderParameter(h,g.COMPILE_STATUS))throw Error(g.getShaderInfoLog(h));return h};
const P=g.createProgram();g.attachShader(P,mk(g.VERTEX_SHADER,'#version 300 es\nin vec2 a;void main(){gl_Position=vec4(a,0,1);}'));g.attachShader(P,mk(g.FRAGMENT_SHADER,f));g.linkProgram(P);g.useProgram(P);
g.bindBuffer(g.ARRAY_BUFFER,g.createBuffer());g.bufferData(g.ARRAY_BUFFER,new Float32Array([-1,-1,3,-1,-1,3]),g.STATIC_DRAW);g.enableVertexAttribArray(0);g.vertexAttribPointer(0,2,g.FLOAT,false,0,0);
g.uniform2f(g.getUniformLocation(P,'R'),W,H);window.X={g,P,acc:new Float32Array(W*H*3)}},{W,H,f:frag.replace('uniform int S;',`const int S=${S};`).replace('uniform int O;',`const int O=${O};`).replace('uniform bool MASK;','const bool MASK=false;'),S,O});
const T=60;for(let k=0;k<AA;k++)for(let y=0;y<H;y+=T)await p.evaluate(({y,T,W,H,k,AA})=>{const {g,P,acc}=X;g.uniform2f(g.getUniformLocation(P,'J'),((k*.618)%1)-.5,((k+.5)/AA)-.5);g.enable(g.SCISSOR_TEST);g.scissor(0,y,W,T);g.drawArrays(g.TRIANGLES,0,3);const h=Math.min(T,H-y),px=new Uint8Array(W*h*4);g.readPixels(0,y,W,h,g.RGBA,g.UNSIGNED_BYTE,px);for(let i=0,j=y*W*3;i<px.length;i+=4){acc[j++]+=px[i];acc[j++]+=px[i+1];acc[j++]+=px[i+2]}},{y,T,W,H,k,AA});
const d=await p.evaluate(({W,H,AA})=>{const a=document.createElement('canvas');a.width=W;a.height=H;const x=a.getContext('2d'),I=x.createImageData(W,H),A=X.acc;for(let y=0;y<H;y++)for(let i=0;i<W;i++){const j=((H-1-y)*W+i)*3,k=(y*W+i)*4,n=Math.random()*1.6-.8;for(let c=0;c<3;c++)I.data[k+c]=A[j+c]/AA+n;I.data[k+3]=255}x.putImageData(I,0,0);return a.toDataURL('image/jpeg',.84)},{W,H,AA});
fs.writeFileSync(path.join(out,name+'.jpg'),Buffer.from(d.split(',')[1],'base64'));console.log(name,(Date.now()-t0)/1000+'s');await p.close()}
await b.close()})().catch(e=>{console.error(String(e).slice(0,2000));process.exit(1)});
