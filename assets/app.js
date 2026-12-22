{
// ---- Edit these. Empty values keep the related buttons hidden. ----
const EMAIL = "ayazmirza54@gmail.com";
const RESUME_URL = "AyazMirzaResume.pdf";
const PHOTO_URL = "";   // e.g. "/photo.jpg" (shown in black and white, like a printed plate)

const $=id=>document.getElementById(id);
// ---- sound: synthesized with Web Audio, no files. Off until the visitor turns it on; the choice is remembered. ----
const sfx=(()=>{
  let ctx=null,out=null,nb=null,on=false,unlocked=false;
  // A remembered preference never starts audio before an interaction.
  const unlock=()=>{unlocked=true};
  document.addEventListener("pointerdown",unlock,{once:true,capture:true});
  document.addEventListener("keydown",unlock,{once:true,capture:true});
  const init=()=>{
    try{
    if(!ctx){const AC=window.AudioContext||window.webkitAudioContext;if(!AC)return false;
      ctx=new AC();out=ctx.createGain();out.gain.value=.22;out.connect(ctx.destination)}
    if(ctx.state==="suspended")ctx.resume().catch(()=>{});
    return true;
    }catch{return false}
  };
  // one enveloped oscillator; optional pitch glide to `to`
  const tone=(f,d,{type="sine",g=.5,to=0,at=0}={})=>{const t=ctx.currentTime+at,o=ctx.createOscillator(),v=ctx.createGain();
    o.type=type;o.frequency.setValueAtTime(f,t);if(to)o.frequency.exponentialRampToValueAtTime(to,t+d);
    v.gain.setValueAtTime(0,t);v.gain.linearRampToValueAtTime(g,t+.004);v.gain.exponentialRampToValueAtTime(.0001,t+d);
    o.connect(v).connect(out);o.start(t);o.stop(t+d+.02)};
  // a burst of band-passed noise: the "click" part of a key or switch
  const noise=(d,{g=.4,f=3000,q=1,at=0}={})=>{
    if(!nb){nb=ctx.createBuffer(1,ctx.sampleRate*.2|0,ctx.sampleRate);const c=nb.getChannelData(0);for(let i=0;i<c.length;i++)c[i]=Math.random()*2-1}
    const t=ctx.currentTime+at,s=ctx.createBufferSource(),bp=ctx.createBiquadFilter(),v=ctx.createGain();
    s.buffer=nb;bp.type="bandpass";bp.frequency.value=f;bp.Q.value=q;v.gain.setValueAtTime(g,t);v.gain.exponentialRampToValueAtTime(.0001,t+d);
    s.connect(bp).connect(v).connect(out);s.start(t);s.stop(t+d+.02)};
  // A short fundamental with a softer octave, shared by the lab and demo.
  const notes=[261.63,329.63,392,523.25,659.25,784,1046.5];
  function pluck(i,at=0,d=.22,g=.23){
    const f=notes[i%notes.length];
    tone(f,d,{g,at});
    tone(f*2,d*.52,{g:g*.25,at});
  }
  const play=fn=>(...args)=>{
    if(!on || !unlocked || document.hidden || !init())return;
    fn(...args);
    $("snd").classList.remove("ping");
    requestAnimationFrame(()=>{if(on)$("snd").classList.add("ping")});
  };
  return{
    get on(){return on},
    set(value){
      on=value;
      // Disconnect the old bus so queued notes cannot play after unmuting.
      if(!on && ctx){
        out.disconnect();
        out=ctx.createGain();out.gain.value=.22;out.connect(ctx.destination);
        $("snd").classList.remove("ping");
      }
    },
    start:play(()=>{pluck(2);pluck(4,.085);pluck(5,.17)}),
    click:play(()=>{noise(.032,{g:.36,f:2100,q:2});tone(420,.055,{g:.11,to:260})}),
    stage:play(i=>pluck(i)),
    tick:play(i=>pluck(i,0,.13,.14)),
    peek:play(()=>pluck(5,0,.12,.075)),
    ok:play(()=>{pluck(2);pluck(4,.08);pluck(6,.16,.38,.17)}),
    warn:play(()=>{pluck(3);pluck(2,.14)}),
    fail:play(()=>{tone(294,.23,{type:"triangle",g:.21,to:196});tone(147,.24,{at:.14,g:.15})}),
    copy:play(()=>{pluck(4,0,.09);pluck(5,.055,.12)}),
    toggle:play(up=>tone(up?392:659,.13,{type:"triangle",g:.18,to:up?659:392}))
  };
})();
const snd=$("snd");
function showSnd(){
  snd.setAttribute("aria-pressed",sfx.on);
  snd.title=sfx.on?"Mute sound effects":"Enable sound effects";
}
try{sfx.set(localStorage.getItem("sound")==="on")}catch{}
showSnd();
snd.onclick=()=>{
  sfx.set(!sfx.on);showSnd();
  if(sfx.on)sfx.start();
  try{localStorage.setItem("sound",sfx.on?"on":"off")}catch{}
};
// ---- lofi: generative ambient music, no files. Electric piano chords, sub bass, dusty drums and vinyl crackle,
// a new variation every visit. Off until the visitor turns it on; the choice is remembered. ----
const lofi=(()=>{
  let ctx,bus,wow,crackle,timer=0,on=false,next=0,step=0,bar=0,prog;
  const BPM=72,S16=60/BPM/4;
  const hz=m=>440*2**((m-69)/12);
  // four-bar progressions (MIDI chords, root first): ii-V-I-vi in F, i-iv in D minor, Imaj7-iii-vi-V in E♭
  const PROGS=[
    [[43,58,62,65,69],[36,58,62,64,69],[41,57,60,64,67],[38,57,60,65,64]],
    [[38,57,60,65,64],[43,58,62,65,69],[38,57,60,65,64],[45,55,61,64,67]],
    [[39,55,58,62,65],[43,55,58,62,65],[36,55,58,63,67],[46,56,60,62,65]]
  ];
  const noiseBuf=(sec,fill)=>{const b=ctx.createBuffer(1,ctx.sampleRate*sec|0,ctx.sampleRate),c=b.getChannelData(0);for(let i=0;i<c.length;i++)c[i]=fill(i);return b};
  const env=(g,t,peak,a,d)=>{g.gain.setValueAtTime(0,t);g.gain.linearRampToValueAtTime(peak,t+a);g.gain.exponentialRampToValueAtTime(.0001,t+d)};
  // electric piano: FM sine whose bark fades, detuned slowly by the shared tape wobble
  function key(m,t,d,v){
    const f=hz(m),c=ctx.createOscillator(),mo=ctx.createOscillator(),mi=ctx.createGain(),g=ctx.createGain();
    c.frequency.value=f;mo.frequency.value=f;wow.connect(c.detune);
    mi.gain.setValueAtTime(f*1.4,t);mi.gain.exponentialRampToValueAtTime(f*.08,t+.4);
    mo.connect(mi).connect(c.frequency);c.connect(g).connect(bus.keys);env(g,t,v,.012,d);
    c.start(t);mo.start(t);c.stop(t+d+.05);mo.stop(t+d+.05);
  }
  function bass(m,t,d){const o=ctx.createOscillator(),g=ctx.createGain();o.frequency.value=hz(m);o.connect(g).connect(bus.drums);env(g,t,.5,.03,d);o.start(t);o.stop(t+d+.05)}
  function kick(t){const o=ctx.createOscillator(),g=ctx.createGain();o.frequency.setValueAtTime(110,t);o.frequency.exponentialRampToValueAtTime(42,t+.14);o.connect(g).connect(bus.drums);env(g,t,.75,.004,.32);o.start(t);o.stop(t+.36)}
  function hiss(t,d,v,type,f,q=.8){const s=ctx.createBufferSource(),fl=ctx.createBiquadFilter(),g=ctx.createGain();s.buffer=bus.noise;fl.type=type;fl.frequency.value=f;fl.Q.value=q;s.connect(fl).connect(g).connect(bus.drums);env(g,t,v,.002,d);s.start(t,Math.random()*1.5);s.stop(t+d+.05)}
  const snare=t=>{hiss(t,.2,.32,"bandpass",1700);const o=ctx.createOscillator(),g=ctx.createGain();o.frequency.value=185;o.connect(g).connect(bus.drums);env(g,t,.18,.002,.09);o.start(t);o.stop(t+.12)};
  function build(){
    const AC=window.AudioContext||window.webkitAudioContext;if(!AC)return false;
    ctx=new AC();
    bus={out:ctx.createGain(),noise:noiseBuf(2,()=>Math.random()*2-1)};
    bus.out.gain.value=0;
    // everything through a warm low-pass, like an old cassette
    const tape=ctx.createBiquadFilter();tape.type="lowpass";tape.frequency.value=2600;tape.Q.value=.4;
    tape.connect(bus.out).connect(ctx.destination);
    bus.keys=ctx.createGain();bus.keys.gain.value=.16;bus.keys.connect(tape);
    bus.drums=ctx.createGain();bus.drums.gain.value=.34;bus.drums.connect(tape);
    // a short feedback delay gives the keys some room
    const dl=ctx.createDelay(1),fb=ctx.createGain(),wet=ctx.createGain();dl.delayTime.value=S16*3;fb.gain.value=.32;wet.gain.value=.3;
    bus.keys.connect(dl).connect(fb).connect(dl);dl.connect(wet).connect(tape);
    const lfo=ctx.createOscillator();lfo.frequency.value=.35;wow=ctx.createGain();wow.gain.value=9;lfo.connect(wow);lfo.start();
    // vinyl: faint hiss plus sparse pops, looped
    crackle=ctx.createBufferSource();crackle.loop=true;
    crackle.buffer=noiseBuf(4,()=>(Math.random()*2-1)*.012+(Math.random()<.0004?(Math.random()*2-1)*.5:0));
    const cf=ctx.createBiquadFilter();cf.type="bandpass";cf.frequency.value=3200;cf.Q.value=.5;
    const cg=ctx.createGain();cg.gain.value=.5;crackle.connect(cf).connect(cg).connect(tape);crackle.start();
    return true;
  }
  const pick=()=>PROGS[Math.random()*PROGS.length|0];
  function play16(t){
    const s=step%16,ch=prog[bar%4],swing=s%2?S16*.18:0,r=Math.random;t+=swing;
    if(s==0){ch.slice(1).forEach((m,i)=>key(m,t+i*.018,S16*15,.22));bass(ch[0],t,S16*7)}
    if(s==8&&r()<.7)bass(ch[0]+(r()<.5?7:12),t,S16*5);
    if(s==10&&r()<.35)ch.slice(2).forEach(m=>key(m,t,S16*5,.1));
    // a sparse melody from the chord's own tones, an octave up
    if(s%2==0&&s>2&&r()<.16)key(ch[1+(r()*4|0)]+12,t,S16*4,.13);
    if(s==0||s==7&&r()<.5||s==10)kick(t);
    if(s==4||s==12)snare(t);
    if(s%2==0&&r()<.9)hiss(t,.05,s%4?.09:.14,"highpass",7500);
    if(++step%16==0&&++bar%4==0&&r()<.5)prog=pick();
  }
  function loop(){
    while(next<ctx.currentTime+.3){play16(next);next+=S16}
    timer=setTimeout(loop,60);
  }
  function start(){
    if(!ctx&&!build())return false;
    ctx.resume().catch(()=>{});
    prog=prog||pick();next=ctx.currentTime+.08;
    const g=bus.out.gain,t=ctx.currentTime;g.cancelScheduledValues(t);g.setValueAtTime(g.value,t);g.linearRampToValueAtTime(1.4,t+2.5);
    clearTimeout(timer);loop();return true;
  }
  function stop(){
    if(!ctx)return;clearTimeout(timer);
    const g=bus.out.gain,t=ctx.currentTime;g.cancelScheduledValues(t);g.setValueAtTime(g.value,t);g.linearRampToValueAtTime(0,t+.6);
    setTimeout(()=>{if(!on)ctx.suspend().catch(()=>{})},700);
  }
  // pause with the tab, pick up where it left off
  document.addEventListener("visibilitychange",()=>{if(on&&ctx)document.hidden?(clearTimeout(timer),ctx.suspend()):start()});
  return{get on(){return on},set(v){on=v;if(on)on=start();else stop()}};
})();
const lofiBtn=$("lofi");
function showLofi(){
  lofiBtn.setAttribute("aria-pressed",lofi.on);
  lofiBtn.title=lofi.on?"Pause lofi music":"Play lofi music";
}
lofiBtn.onclick=()=>{lofi.set(!lofi.on);showLofi();try{localStorage.setItem("music",lofi.on?"on":"off")}catch{}};
// A remembered "on" waits for the first click or key: browsers block audio before one, and a touch pointerdown does not count.
try{if(localStorage.getItem("music")==="on"){
  const go=e=>{removeEventListener("click",go,true);removeEventListener("keydown",go,true);if(!lofi.on&&e.target.closest?.("#lofi")==null){lofi.set(true);showLofi()}};
  addEventListener("click",go,true);addEventListener("keydown",go,true);
}}catch{}
showLofi();
// Avoid stacking generic clicks on top of action-specific feedback.
document.addEventListener("click",e=>{
  const t=e.target.closest("button,a,select");
  if(!t||t.matches("#snd,#lofi,#mode,#demo-run,#copy,#curl,#hstep,#brun,[data-f],#brec,[role=tab],.node,#cmd button"))return;
  if(t.matches("#nav a,.stats a,.ctas a"))sfx.stage(2);
  else sfx.click();
},true);
const esc=s=>String(s).replace(/[&<>"']/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"})[c]);

// ---- line-drawn plates: boxes [x,y,w,label,icon,kind] and edges [from,to] ----
// Icons: Lucide (ISC), https://lucide.dev
const ICON={
 "audio-lines":'<path d="M2 10v3"/><path d="M6 6v11"/><path d="M10 3v18"/><path d="M14 8v7"/><path d="M18 5v13"/><path d="M22 10v3"/>',
 "bell":'<path d="M10.268 21a2 2 0 0 0 3.464 0"/><path d="M3.262 15.326A1 1 0 0 0 4 17h16a1 1 0 0 0 .74-1.673C19.41 13.956 18 12.499 18 8A6 6 0 0 0 6 8c0 4.499-1.411 5.956-2.738 7.326"/>',
 "book-open":'<path d="M12 5v16"/><path d="M20.001 19A2 2 0 0 0 22 17V5a2 2 0 0 0-1.999-2L16 3.002A5 5 0 0 0 12 5a5 5 0 0 0-4-2H4a2 2 0 0 0-2 2v12a2 2 0 0 0 1.999 2H8a5 5 0 0 1 4 2 5 5 0 0 1 4-2z"/>',
 "bot":'<path d="M12 8V4H8"/><rect width="16" height="12" x="4" y="8" rx="2"/><path d="M2 14h2"/><path d="M20 14h2"/><path d="M15 13v2"/><path d="M9 13v2"/>',
 "briefcase":'<path d="M16 20V4a2 2 0 0 0-2-2h-4a2 2 0 0 0-2 2v16"/><rect width="20" height="14" x="2" y="6" rx="2"/>',
 "circle-check":'<circle cx="12" cy="12" r="10"/><path d="m16 9-5.5 5.5L8 12"/>',
 "circle-dot":'<circle cx="12" cy="12" r="1"/><circle cx="12" cy="12" r="10"/>',
 "cloud":'<path d="M17.5 19H9a7 7 0 1 1 6.71-9h1.79a4.5 4.5 0 1 1 0 9"/>',
 "database":'<ellipse cx="12" cy="5" rx="9" ry="3"/><path d="M3 5v14a9 3 0 0 0 18 0V5"/><path d="M3 12a9 3 0 0 0 18 0"/>',
 "file-check":'<path d="M6 22a2 2 0 0 1-2-2V4a2 2 0 0 1 2-2h8a2.4 2.4 0 0 1 1.704.706l3.588 3.588A2.4 2.4 0 0 1 20 8v12a2 2 0 0 1-2 2z"/><path d="M14 2v5a1 1 0 0 0 1 1h5"/><path d="m9 15 2 2 4-4"/>',
 "file-text":'<path d="M6 22a2 2 0 0 1-2-2V4a2 2 0 0 1 2-2h8a2.4 2.4 0 0 1 1.704.706l3.588 3.588A2.4 2.4 0 0 1 20 8v12a2 2 0 0 1-2 2z"/><path d="M14 2v5a1 1 0 0 0 1 1h5"/><path d="M10 9H8"/><path d="M16 13H8"/><path d="M16 17H8"/>',
 "globe":'<circle cx="12" cy="12" r="10"/><path d="M12 2a14.5 14.5 0 0 0 0 20 14.5 14.5 0 0 0 0-20"/><path d="M2 12h20"/>',
 "graduation-cap":'<path d="M21.42 10.922a1 1 0 0 0-.019-1.838L12.83 5.18a2 2 0 0 0-1.66 0L2.6 9.08a1 1 0 0 0 0 1.832l8.57 3.908a2 2 0 0 0 1.66 0z"/><path d="M22 10v6"/><path d="M6 12.5V16a6 3 0 0 0 12 0v-3.5"/>',
 "keyboard":'<path d="M10 8h.01"/><path d="M12 12h.01"/><path d="M14 8h.01"/><path d="M16 12h.01"/><path d="M18 8h.01"/><path d="M6 8h.01"/><path d="M7 16h10"/><path d="M8 12h.01"/><rect width="20" height="16" x="2" y="4" rx="2"/>',
 "landmark":'<path d="M10 18v-7"/><path d="M11.119 2.205a2 2 0 0 1 1.762 0l7.84 3.846A.5.5 0 0 1 20.5 7h-17a.5.5 0 0 1-.22-.949z"/><path d="M14 18v-7"/><path d="M18 18v-7"/><path d="M3 22h18"/><path d="M6 18v-7"/>',
 "layers":'<path d="M12.83 2.18a2 2 0 0 0-1.66 0L2.6 6.08a1 1 0 0 0 0 1.83l8.58 3.91a2 2 0 0 0 1.66 0l8.58-3.9a1 1 0 0 0 0-1.83z"/><path d="M2 12a1 1 0 0 0 .58.91l8.6 3.91a2 2 0 0 0 1.65 0l8.58-3.9A1 1 0 0 0 22 12"/><path d="M2 17a1 1 0 0 0 .58.91l8.6 3.91a2 2 0 0 0 1.65 0l8.58-3.9A1 1 0 0 0 22 17"/>',
 "list-checks":'<path d="M13 5h8"/><path d="M13 12h8"/><path d="M13 19h8"/><path d="m3 17 2 2 4-4"/><path d="m3 7 2 2 4-4"/>',
 "map-pin":'<path d="M20 10c0 4.993-5.539 10.193-7.399 11.799a1 1 0 0 1-1.202 0C9.539 20.193 4 14.993 4 10a8 8 0 0 1 16 0"/><circle cx="12" cy="10" r="3"/>',
 "message-square":'<path d="M22 17a2 2 0 0 1-2 2H6.828a2 2 0 0 0-1.414.586l-2.202 2.202A.71.71 0 0 1 2 21.286V5a2 2 0 0 1 2-2h16a2 2 0 0 1 2 2z"/>',
 "mic":'<path d="M12 19v3"/><path d="M19 10v2a7 7 0 0 1-14 0v-2"/><rect x="9" y="2" width="6" height="13" rx="3"/>',
 "radio-tower":'<path d="M4.9 16.1C1 12.2 1 5.8 4.9 1.9"/><path d="M7.8 4.7a6.14 6.14 0 0 0-.8 7.5"/><circle cx="12" cy="9" r="2"/><path d="M16.2 4.8c2 2 2.26 5.11.8 7.47"/><path d="M19.1 1.9a9.96 9.96 0 0 1 0 14.1"/><path d="M9.5 18h5"/><path d="m8 22 4-11 4 11"/>',
 "rocket":'<path d="M12 15v5s3.03-.55 4-2c1.08-1.62 0-5 0-5"/><path d="M4.5 16.5c-1.5 1.26-2 5-2 5s3.74-.5 5-2c.71-.84.7-2.13-.09-2.91a2.18 2.18 0 0 0-2.91-.09"/><path d="M9 12a22 22 0 0 1 2-3.95A12.88 12.88 0 0 1 22 2c0 2.72-.78 7.5-6 11a22.4 22.4 0 0 1-4 2z"/><path d="M9 12H4s.55-3.03 2-4c1.62-1.08 5 .05 5 .05"/>',
 "server":'<rect width="20" height="8" x="2" y="2" rx="2" ry="2"/><rect width="20" height="8" x="2" y="14" rx="2" ry="2"/><line x1="6" x2="6.01" y1="6" y2="6"/><line x1="6" x2="6.01" y1="18" y2="18"/>',
 "shield-check":'<path d="M20 13c0 5-3.5 7.5-7.66 8.95a1 1 0 0 1-.67-.01C7.5 20.5 4 18 4 13V6a1 1 0 0 1 1-1c2 0 4.5-1.2 6.24-2.72a1.17 1.17 0 0 1 1.52 0C14.51 3.81 17 5 19 5a1 1 0 0 1 1 1z"/><path d="m9 12 2 2 4-4"/>',
 "triangle-alert":'<path d="m21.73 18-8-14a2 2 0 0 0-3.48 0l-8 14A2 2 0 0 0 4 21h16a2 2 0 0 0 1.73-3"/><path d="M12 9v4"/><path d="M12 17h.01"/>',
 "user":'<path d="M19 21v-2a4 4 0 0 0-4-4H9a4 4 0 0 0-4 4v2"/><circle cx="12" cy="7" r="4"/>',
 "workflow":'<rect width="8" height="8" x="3" y="3" rx="2"/><path d="M7 11v4a2 2 0 0 0 2 2h4"/><rect width="8" height="8" x="13" y="13" rx="2"/>'};
let plateId=0;
function plate(d,h=230,w=560){
  const id="ar"+(++plateId),H=36,B=d.b.map(([x,y,w,t,i,k=""])=>({x,y,w,t,i,k}));
  const edges=d.e.map(([i,j])=>{const a=B[i],c=B[j],ay=a.y+H/2,cy=c.y+H/2,bad=a.k=="x"||c.k=="x"?" x":"";let p;
    if(c.x>=a.x+a.w){const x1=a.x+a.w,m=(x1+c.x)/2;p=`M${x1},${ay}H${m}V${cy}H${c.x-3}`}
    else{const x1=a.x+a.w/2,y1=a.y+H,x2=c.x+c.w/2;p=`M${x1},${y1}V${(y1+c.y)/2}H${x2}V${c.y-3}`}
    return `<path class="ed${bad}" pathLength="1" d="${p}" marker-end="url(#${id+bad.trim()})"/>`}).join("");
  const arrow=(n,c)=>`<marker id="${n}" viewBox="0 0 8 8" refX="7" refY="4" markerWidth="7" markerHeight="7" orient="auto"><path d="M0,0L8,4L0,8z" style="fill:var(--${c})"/></marker>`;
  const cards=B.map(b=>`<g class="bn ${b.k}" transform="translate(${b.x} ${b.y})"><rect class="bx" width="${b.w}" height="${H}" rx="7"/><g class="bi" transform="translate(10 10) scale(.667)">${ICON[b.i]}</g><text class="bt" x="33" y="${H/2+1}" style="--c:${b.w/2-33}px">${esc(b.t)}</text></g>`).join("");
  return `<svg viewBox="0 0 ${w} ${h}" role="img" aria-label="${esc(d.alt)}"><defs>${arrow(id,"acc")}${arrow(id+"x","red")}</defs>${edges}${cards}</svg>`;
}

// ---- about figure: photo if given, otherwise the career graph ----
if(PHOTO_URL){$("portrait").innerHTML=`<img src="${esc(PHOTO_URL)}" alt="Portrait of Ayaz Mirza">`;$("figcap").textContent="Fig. 01 — Portrait"}
else $("portrait").innerHTML=plate({alt:"Career as a job graph: Lucknow 2013, B.Tech 2015 to 2019, Wipro from 2019, telecom and banking clients, Senior Consultant now.",
  b:[[80,14,180,"2013 · Lucknow","map-pin"],[80,70,180,"2015–19 · B.Tech CS","graduation-cap"],[80,126,180,"2019 · Wipro","briefcase","hl"],[15,182,145,"telecom client","radio-tower"],[180,182,145,"banking client","landmark"],[80,238,180,"now · Sr Consultant","briefcase","hl"],[80,294,180,"next role →","rocket"]],
  e:[[0,1],[1,2],[2,3],[2,4],[3,5],[4,5],[5,6]]},344,340);

// ---- approach stepper ----
const A=[
 {n:"Land",s:"No file, no run.",p:"Source contract",cl:"Trigger / data + control file",cr:"Owner / upstream feed",
  t:"A job starts when both the data file and its control file are in S3, not when the clock says so. Until then, everything downstream waits.",
  d:{alt:"Data file and control file land in S3, then a file check gates the job.",b:[[30,40,130,"sales.dat","file-text"],[30,150,130,"sales.ctl","file-check"],[215,95,130,"S3 landing","cloud"],[400,95,130,"file check","shield-check","hl"]],e:[[0,2],[1,2],[2,3]]}},
 {n:"Validate",s:"Count before you touch.",p:"Count gate",cl:"Rule / counts must match",cr:"Else / quarantine",
  t:"The control file says how many rows to expect. If the file disagrees, it goes to quarantine and yesterday's data stays live.",
  d:{alt:"Control count and row count are compared; a match loads, a mismatch goes to quarantine.",b:[[20,40,150,"ctl: 12,480","circle-dot"],[20,150,150,"rows: 12,480","circle-dot"],[230,95,110,"compare","shield-check","hl"],[410,40,130,"load","database"],[410,150,130,"quarantine","triangle-alert","x"]],e:[[0,2],[1,2],[2,3],[2,4]]}},
 {n:"Map",s:"Write the order down.",p:"Dependency map",cl:"Order / in the scheduler",cr:"Never / from memory",
  t:"Enterprise jobs feed presentation jobs. I put that order in the scheduler so no job reads a table that hasn't finished loading.",
  d:{alt:"Enterprise layer feeds two presentation jobs, which feed reports.",b:[[20,95,130,"enterprise","layers"],[205,40,150,"presentation A","layers"],[205,150,150,"presentation B","layers"],[420,95,120,"reports","database","hl"]],e:[[0,1],[0,2],[1,3],[2,3]]}},
 {n:"Build",s:"Make reruns safe.",p:"Load pattern",cl:"Write / staging first",cr:"Then / swap",
  t:"Load into staging and swap at the end, so a rerun after a failure doesn't leave half a day's data behind.",
  d:{alt:"Input goes through the Ab Initio graph into staging, then is swapped into the target.",b:[[20,95,90,"input","file-text"],[140,95,110,"graph","workflow","hl"],[280,95,110,"staging","database"],[420,95,120,"target","database"]],e:[[0,1],[1,2],[2,3]]}},
 {n:"Watch",s:"One summary, not screenshots.",p:"Health check",cl:"Sources / four dashboards",cr:"Output / one summary",
  t:"Our health checks are screenshots posted by hand. I'm replacing them with a script that reads the same sources and posts one honest summary.",
  d:{alt:"EC2, Control Center, Datadog and CloudWatch feed a health-check script that posts to Teams.",b:[[20,22,130,"EC2","server"],[20,72,130,"Control Ctr","list-checks"],[20,122,130,"Datadog","bell"],[20,172,130,"CloudWatch","cloud"],[230,97,150,"healthcheck.sh","shield-check","hl"],[430,97,110,"Teams","message-square"]],e:[[0,4],[1,4],[2,4],[3,4],[4,5]]}},
 {n:"Recover",s:"A standby that's really there.",p:"Cold DR",cl:"RPO / last snapshot",cr:"State / cold until needed",
  t:"Cold DR: nothing runs in the second region until it's needed, but the snapshots, images and replicated S3 data are already there. This is the design I'm working on now.",
  d:{alt:"Primary region is down; snapshots and the S3 replica restore a standby region.",b:[[20,40,150,"primary ✕","triangle-alert","x"],[20,150,150,"snapshots","cloud"],[20,95,150,"S3 replica","cloud"],[410,95,130,"standby","cloud","hl"]],e:[[1,3],[2,3]]}}
];
$("stages").innerHTML=A.map((a,i)=>`<button role="tab" id="st${i}" aria-controls="stagepanel" aria-selected="${i==0}" tabindex="${i?-1:0}"><span class="lab">0${i+1}</span><span><b>${a.n}</b><small>${a.s}</small></span><i aria-hidden="true">${i?"·":"→"}</i></button>`).join("");
const tabs=[...document.querySelectorAll("#stages button")];
const showStage=(i,announce=true)=>{if(announce)sfx.stage(i);const a=A[i];tabs.forEach((t,j)=>{t.setAttribute("aria-selected",j==i);t.tabIndex=j==i?0:-1;t.querySelector("i").textContent=j==i?"→":"·"});
  $("stagepanel").setAttribute("aria-labelledby","st"+i);$("pnum").textContent=`Plate 0${i+1} / 06`;$("pname").textContent=a.p;$("pfig").innerHTML=plate(a.d);$("pcl").textContent=a.cl;$("pcr").textContent=a.cr;$("ptext").textContent=a.t};
tabs.forEach((t,i)=>{t.onclick=()=>showStage(i);t.onkeydown=e=>{const k={ArrowDown:1,ArrowRight:1,ArrowUp:-1,ArrowLeft:-1}[e.key];if(k||e.key==="Home"||e.key==="End"){e.preventDefault();const n=k?(i+k+tabs.length)%tabs.length:e.key==="Home"?0:tabs.length-1;showStage(n);tabs[n].focus()}}});
showStage(0,false);

// ---- selected work: the cards are in index.html, their diagrams are drawn here ----
const D={
 openitio:{alt:"The graphical designer submits graphs to the OpenCo engine, which writes multifile datasets and records versions and checkpoints in the metadata repository under the control center.",b:[[20,95,120,"OpenGDE","workflow"],[190,95,150,"OpenCo engine","workflow","hl"],[400,30,140,"MFS · 4 parts","cloud"],[400,95,140,"OpenEME repo","database"],[400,160,140,"OpenControl","list-checks"]],e:[[0,1],[1,2],[1,3],[1,4]]},
 "night-watch":{alt:"An alert goes to model triage, then a deterministic gate that either auto-fixes, asks the on-call engineer, or escalates.",b:[[20,95,100,"alert","bell"],[150,95,110,"triage","bot","hl"],[290,95,90,"gate","shield-check","hl"],[420,30,120,"auto-fix","circle-check"],[420,95,120,"on-call","user"],[420,160,120,"escalate","triangle-alert","x"]],e:[[0,1],[1,2],[2,3],[2,4],[2,5]]},
 manuals:{alt:"A gateway routes to the Linux, SQL and AWS manuals.",b:[[70,95,150,"gateway","globe","hl"],[340,30,150,"/linux","book-open"],[340,95,150,"/sql","database"],[340,160,150,"/aws","book-open"]],e:[[0,1],[0,2],[0,3]]},
 echofy:{alt:"Holding the hotkey records the microphone, Whisper transcribes locally, and the text is typed as keystrokes.",b:[[20,95,100,"hotkey","keyboard"],[160,95,110,"mic","mic"],[300,95,120,"whisper","audio-lines","hl"],[450,95,90,"type","keyboard"]],e:[[0,1],[1,2],[2,3]]}
};
document.querySelectorAll("[data-plate]").forEach(el=>el.innerHTML=plate(D[el.dataset.plate]));

// ---- batch lab ----
const S=[
 {n:"Source",s:"Upstream feed",c:"Sends sales.dat and sales.ctl each night.",ch:"Both files carry today's business date",o:"Upstream team"},
 {n:"Landing",s:"S3 bucket",c:"Files land in s3://landing/sales/.",ch:"Objects exist for today",o:"Platform"},
 {n:"File check",s:"Trigger",c:"The job starts only when the data and control file are both present.",ch:"exists(sales.dat) AND exists(sales.ctl)",o:"Data engineering"},
 {n:"Validate",s:"Count gate",c:"Row count must match the control file.",ch:"count(sales.dat) = ctl.record_count",o:"Data engineering"},
 {n:"Graph",s:"Ab Initio",c:"Cleanse, join and aggregate into staging.",ch:"Graph exit code = 0",o:"Data engineering"},
 {n:"Redshift",s:"Swap load",c:"Swap staging into the live partition.",ch:"Partition swap committed",o:"Data engineering"},
 {n:"Health post",s:"Teams",c:"Post one summary for the team.",ch:"Message delivered",o:"Support"}
];
const F={late:{at:2,gate:"Blocked",msg:"sales.dat landed, sales.ctl missing. Downstream jobs held; upstream owner tagged.",fix:"sales.ctl arrived. Resuming from the file check.",from:2},
 count:{at:3,gate:"Quarantine",msg:"12,402 rows vs control 12,480. File moved to s3://quarantine/; yesterday's data stays live.",fix:"Upstream resent the file. Rerunning from the start.",from:0},
 region:{at:5,gate:"Blocked",msg:"Primary region unreachable. Partition swap not attempted.",fix:"",from:5}};
let just=-1,st=[],sel=3,busy=false,fault=null,runs=0,rows=0,quar=0,lastErr={};
const sleep=ms=>new Promise(r=>setTimeout(r,ms));

// A tiny local ETL example. Keep the button focused during playback.
const runSample=$("demo-run"),demoState=$("demo-state");
const layers=document.querySelectorAll(".pulse-map g");
runSample.parentElement.hidden=false;
runSample.onclick=async()=>{
  if(runSample.hasAttribute("aria-disabled"))return;
  runSample.setAttribute("aria-disabled","true");
  const rows=["A","B","C","B","D","E"];
  const unique=[...new Set(rows)];
  const steps=[`Read ${rows.length} rows`,`Removed ${rows.length-unique.length} duplicate`,`Loaded ${unique.length} rows`];
  for(const [i,message] of steps.entries()){
    demoState.textContent=message;
    layers.forEach((layer,j)=>layer.classList.toggle("lit",i===j));
    sfx.stage(i*2);
    await sleep(850);
  }
  layers.forEach(layer=>layer.classList.remove("lit"));
  runSample.removeAttribute("aria-disabled");
};

const drawLane=()=>{
  const focused=document.activeElement.closest("#lane .node")?.dataset.i;
  $("lane").innerHTML=S.map((s,i)=>`
    <button class="node ${st[i]||""} ${i==sel?"sel":""} ${i==just?"just":""}"
      type="button" data-i="${i}" aria-pressed="${i==sel}">
      <span class="n">${{ok:"✓",fail:"✕",warn:"!"}[st[i]]||"0"+(i+1)}</span> <b>${esc(s.n)}</b> <small>${esc(s.s)}</small>
      <span class="sr">Status ${st[i]||"idle"}</span>
    </button>`).join("");
  just=-1;
  if(focused!==undefined)$("lane").children[focused].focus({preventScroll:true});
};
const drawInsp=()=>{const s=S[sel];$("ilab").textContent=`Node inspector / 0${sel+1}`;$("iname").textContent=s.n;$("isub").textContent=s.s;
  $("ikv").innerHTML=[["Contract",s.c],["Check",s.ch],["Last error",lastErr[sel]||"None recorded."],["Owner",s.o]].map(([k,v])=>`<dt>${k}</dt><dd>${esc(v)}</dd>`).join("")};
const gate=(k,v,cls)=>{$("gatek").textContent="Gate / "+k;$("gatev").textContent=v;const p=$("pill");p.className="pill "+(cls||"");p.textContent="● "+({run:"RUNNING",bad:"BLOCKED",ok:"PASSED"}[cls]||"IDLE")};
let shown=0;const still=matchMedia("(prefers-reduced-motion: reduce)");
const counters=()=>{$("cr").textContent=String(runs).padStart(3,"0");$("cq").textContent=quar;
  // rows loaded rolls up to its new value
  const from=shown,to=rows,t0=performance.now(),f=t=>{const k=still.matches?1:Math.min(1,Math.max(0,t-t0)/600);shown=Math.round(from+(to-from)*(1-(1-k)**3));$("cl").textContent=shown.toLocaleString("en-IN");if(k<1)requestAnimationFrame(f)};
  if(from==to)$("cl").textContent=to.toLocaleString("en-IN");else requestAnimationFrame(f)};
// aria-disabled, not disabled: a disabled button drops keyboard focus. The busy guards do the blocking.
const off=(b,on)=>b.setAttribute("aria-disabled",on);
const lock=on=>{busy=on;document.querySelectorAll("#data .ctrls .lb").forEach(b=>{if(b.id!="brec")off(b,on)});if(on)off($("brec"),true)};
async function run(from,f){
  lock(true);fault=f;if(from==0){st=[];runs++;counters()}gate("running","Batch "+String(runs).padStart(3,"0")+" in progress.","run");
  for(let i=from;i<S.length;i++){
    st[i]="run";drawLane();sfx.tick(i);await sleep(480);
    if(f&&F[f].at==i){st[i]="fail";just=i;sfx.fail();lastErr[i]=F[f].msg;if(f=="count")quar++;counters();sel=i;drawLane();drawInsp();
      gate(F[f].gate,F[f].msg,"bad");lock(false);off($("brec"),false);return}
    st[i]="ok";just=i;drawLane();
  }
  rows+=12480;lastErr={};counters();drawInsp();sfx.ok();gate("pass","12,480 rows loaded and the summary posted.","ok");fault=null;lock(false);
}
async function recover(){
  const f=fault;if(!f||busy)return;lock(true);
  if(f=="region"){st[5]="warn";just=-1;drawLane();sfx.warn();gate("cold DR","Standby launched from image, Redshift restored from the cross-region snapshot, replaying from the S3 replica.","run");
    await sleep(1600);st[5]="ok";st[6]="run";just=5;drawLane();sfx.tick(6);await sleep(480);st[6]="ok";just=6;drawLane();rows+=12480;lastErr={};counters();drawInsp();sfx.ok();fault=null;
    gate("pass (DR)","Loaded in the standby region; data current to the last snapshot.","ok");lock(false);return}
  gate("recovering",F[f].fix,"run");await sleep(700);run(F[f].from,null);
}
$("lane").onclick=e=>{const b=e.target.closest(".node");if(!b)return;sel=+b.dataset.i;sfx.stage(sel);drawLane();drawInsp();document.querySelector(`.node[data-i="${sel}"]`).focus()};
$("brun").onclick=()=>!busy&&run(0,null);
document.querySelectorAll("#data [data-f]").forEach(b=>b.onclick=()=>!busy&&run(0,b.dataset.f));
$("brec").onclick=recover;
drawLane();drawInsp();counters();

// ---- health-check walkthrough ----
const HS=[
 {n:"Trigger",h:"The schedule",b:"Scheduled run starts healthcheck.sh",d:"The same checks the team screenshots by hand, in the same order."},
 {n:"EC2 hosts",h:"Hosts",b:"4 / 4 Ab Initio hosts running",d:"Disk and memory under threshold on every host."},
 {n:"Control Center",h:"Overnight jobs",b:"All overnight jobs completed",d:"No failed or late jobs in Control Center."},
 {n:"Datadog",h:"Monitors",b:"No monitors in alert",d:"Latest datapoint 2 minutes old.",
  sb:"Latest datapoint 47 minutes old",sd:"Older than the 15-minute freshness limit, so this check is marked stale, not green."},
 {n:"CloudWatch",h:"Latency dashboard",b:"Latency within threshold",d:"Read from the same CloudWatch dashboard the team screenshots."},
 {n:"Post",h:"Teams message",b:"",d:""}
];
let hi=0,stale=false,htimer=null;
function drawH(){
  $("hart").setAttribute("aria-live",htimer&&hi<5?"off":"polite"); // during a trace, announce only the result
  $("hsteps").innerHTML=HS.map((s,i)=>{const w=stale&&i>=3&&i<=hi&&(i==3||i==5);return `<li ${i==hi?'aria-current="step"':""} class="${i==hi?"cur":""} ${i<hi||(i==hi&&i==5)?(w?"warn":"done"):""}"><span>0${i+1}</span><b>${s.n}${i<hi||(i==hi&&i==5)?`<em class="sr"> ${w?"needs a look":"done"}</em>`:""}</b><i aria-hidden="true">${i<hi||(i==hi&&i==5)?(w?"!":"✓"):i==hi?"●":"·"}</i></li>`}).join("");
  const s=HS[hi],w=stale&&hi==3;let body;
  if(hi==5)body=`<div class="msg">${stale?`<span class="tagw">NEEDS A LOOK</span> Morning health check: Datadog data is 47 min stale. EC2, Control Center and CloudWatch ok.`:`<span class="tagg">ALL GREEN</span> Morning health check: EC2 4/4 · Control Center ok · Datadog ok · CloudWatch ok.`}</div><p class="d" style="margin-top:12px">${stale?"One stale source turns the whole post amber. Green is only posted when every source is fresh.":"Posted once, in words the whole team can read."}</p>`;
  else body=`<p class="bigl ${w?"w":""}">${esc(w?s.sb:s.b)}</p><p class="d">${esc(w?s.sd:s.d)}</p>`;
  $("hart").innerHTML=`<div class="r lab"><span>Step 0${hi+1} / 06 · ${esc(s.n)}</span><span>${stale?"Stale metric injected":"Fixture"}</span></div><h4>${esc(s.h)}</h4>${body}`;
}
const hstop=()=>{clearInterval(htimer);htimer=null;$("hrun").textContent="Run trace"};
const hnext=()=>{if(hi<5){hi++;drawH();hi<5?sfx.tick(hi):stale?sfx.warn():sfx.ok()}};
$("hstep").onclick=()=>{hstop();hnext()};
$("hreset").onclick=()=>{hstop();hi=0;drawH()};
$("hrun").onclick=()=>{if(htimer)return hstop();if(hi==5)hi=0;$("hrun").textContent="Pause";htimer=setInterval(()=>{hnext();if(hi==5)hstop()},900);drawH()};
$("hstale").onclick=e=>{stale=!stale;e.currentTarget.setAttribute("aria-pressed",stale);drawH()};
drawH();

// ---- shell explainer ----
const LOG=["2026-12-10 01:14:22 INFO  job started","2026-12-10 01:15:03 ERROR s3 file missing","2026-12-10 02:40:11 ERROR count mismatch","2026-12-10 02:58:47 ERROR count mismatch","2026-12-10 03:05:10 INFO  job done"];
// what find prints, plus a # note with the size and age each test looks at
const FILES=["/data/landing","/data/landing/sales_1201.dat  # 340M, 9 days","/data/landing/sales_1208.dat  # 330M, 2 days","/data/landing/cust_1130.dat   # 40M, 10 days","/data/landing/ref.csv         # 2M, 30 days","/data/landing/sales_1125.dat  # 310M, 15 days"];
const X=[
 {pipe:1,start:["app.log:",...LOG],seg:[
  ["grep ERROR app.log","Keeps only the lines that contain ERROR.",LOG.filter(l=>l.includes("ERROR"))],
  ["awk '{print substr($2,1,2)}'","Takes the second field (the time) and prints its first two characters: the hour.",["01","02","02"]],
  ["sort","Puts equal hours next to each other, which uniq needs.",["01","02","02"]],
  ["uniq -c","Collapses repeated lines and counts them.",["      1 01","      2 02"]],
  ["sort -rn","Sorts by that count, biggest first. The worst hour is on top.",["      2 02","      1 01"]]]},
 {pipe:0,start:FILES,seg:[
  ["find /data/landing","Walks the landing folder and lists the folder and everything in it. The # notes are mine: find prints only the paths.",FILES],
  ["-name '*.dat'","Keeps only data files.",FILES.filter(f=>f.includes(".dat"))],
  ["-mtime +7","Keeps files last changed more than 7 days ago.",[FILES[1],FILES[3],FILES[5]]],
  ["-size +100M","Keeps files bigger than 100 MB.",[FILES[1],FILES[5]]],
  ["-exec ls -lh {} +","Runs ls -lh once on everything left, for sizes and dates you can read.",["-rw-r--r-- 1 etl etl 310M Nov 25 01:12 /data/landing/sales_1125.dat","-rw-r--r-- 1 etl etl 340M Dec  1 01:09 /data/landing/sales_1201.dat"]]]}
];
let ci=0,si=0;
function drawCmd(){const c=X[ci];$("cmd").innerHTML=c.seg.map((s,i)=>`${i&&c.pipe?'<span class="pipe" aria-hidden="true">|</span>':""}<button type="button" aria-pressed="${i==si}" data-i="${i}">${esc(s[0])}</button>`).join("");
  $("tin").textContent=(si?c.seg[si-1][2]:c.start).join("\n");$("tout").textContent=c.seg[si][2].join("\n");$("tdoes").textContent=c.seg[si][1]}
$("cmd").onclick=e=>{const b=e.target.closest("button");if(!b)return;si=+b.dataset.i;sfx.stage(si);drawCmd();$("cmd").querySelector(`[data-i="${si}"]`).focus()};
$("cmdsel").onchange=e=>{ci=+e.target.value;si=0;drawCmd()};
drawCmd();

// ---- live experiments ----
// [name, url, tag, preview image in assets/previews/]
const L=[["Open-source index","https://oss.ayazmirza54.in","Live","oss"],["WebGold","https://webgold.ayazmirza54.in","Live","webgold"],["Writing on DEV","https://dev.to/ayazmirza54","DEV","devto"]];
const CURL="curl -sL ayazmirza54.in/dev"; // a terminal card: made for a shell, so it's copied rather than opened
$("live").innerHTML=L.map(([n,u,t,pv])=>`<li><a href="${u}" rel="noopener" data-peek="${pv}"><b>${esc(n)}</b><span>${t} ↗</span></a></li>`).join("")+
  `<li><button type="button" id="curl"><b>Terminal card · <code>${CURL}</code></b><span id="curlst">Copy command</span></button><span class="sr" id="curlsr" role="status"></span></li>`;
let curlT;
$("curl").onclick=async()=>{let m="Copied";try{await navigator.clipboard.writeText(CURL);sfx.copy()}catch{m="Copy failed"}
  $("curlst").textContent=$("curlsr").textContent=m;clearTimeout(curlT);curlT=setTimeout(()=>{$("curlst").textContent="Copy command";$("curlsr").textContent=""},2000)};

// ---- hover / keyboard-focus preview for project links ----
const peek=$("peek"),pimg=peek.querySelector("img"),fine=matchMedia("(hover:hover) and (pointer:fine)");
let peekFor=null;
const hidePeek=()=>{peekFor=null;peek.classList.remove("on");peek.hidden=true};
function showPeek(a){
  peekFor=a;const src="assets/previews/"+a.dataset.peek+".webp";
  if(!pimg.src.endsWith(src))pimg.src=src;
  $("peekh").textContent=new URL(a.href).host+new URL(a.href).pathname.replace(/\/$/,"");
  peek.hidden=false;placePeek();
  requestAnimationFrame(()=>peekFor==a&&peek.classList.add("on"));sfx.peek();
}
function placePeek(){
  const r=peekFor.getBoundingClientRect(),w=peek.offsetWidth,h=peek.offsetHeight,g=10;
  // on a full-width row, sit in its empty middle, so the preview doesn't cover the links below
  const row=r.width>w*2,top=row?Math.min(r.top+(r.height-h)/2,innerHeight-h-g):r.bottom+g+h<=innerHeight?r.bottom+g:r.top-g-h;
  peek.style.left=Math.max(g,row?r.left+(r.width-w)/2:Math.min(r.left,innerWidth-w-g))+"px";
  peek.style.top=Math.max(g,top)+"px";
}
document.addEventListener("pointerover",e=>{const a=e.target.closest("a[data-peek]");if(a&&e.pointerType=="mouse"&&fine.matches&&a!=peekFor)showPeek(a)});
document.addEventListener("pointerout",e=>{const a=e.target.closest("a[data-peek]");if(a&&!a.contains(e.relatedTarget))hidePeek()});
document.addEventListener("focusin",e=>{const a=e.target.closest("a[data-peek]");if(a&&a.matches(":focus-visible"))showPeek(a)});
document.addEventListener("focusout",e=>{if(e.target.closest("a[data-peek]"))hidePeek()});
document.addEventListener("keydown",e=>{if(e.key=="Escape"&&peekFor)hidePeek()});
// focusing an off-screen link scrolls to it, so a keyboard preview follows its link; a mouse one closes
addEventListener("scroll",()=>peekFor&&(peekFor.matches(":focus-visible")?placePeek():hidePeek()),{passive:true});

// ---- config: résumé, email ----
let mailT;
document.querySelectorAll(".resume").forEach(a=>{a.href=RESUME_URL;a.target="_blank";a.rel="noopener";a.hidden=!RESUME_URL});
$("mailbox").hidden=!EMAIL;
if(EMAIL){$("mailbox").hidden=false;$("mailto").textContent=EMAIL;$("mailto").href="mailto:"+EMAIL;
  $("fmail").innerHTML=`<a href="mailto:${esc(EMAIL)}">${esc(EMAIL)}</a>`;
  $("copy").onclick=async()=>{try{await navigator.clipboard.writeText(EMAIL);$("copied").textContent="Copied";sfx.copy();clearTimeout(mailT);mailT=setTimeout(()=>$("copied").textContent="",2000)}catch{$("copied").textContent="Select the address above"}}}

// ---- engineering impact: every figure comes from each card's data-runs (per month) × data-min ----
{
  const cards=[...document.querySelectorAll("#impact .imp[data-runs]")],fmt=n=>Math.round(n).toLocaleString("en-IN");
  const hrs=cards.map(c=>c.dataset.runs*c.dataset.min*12/60),total=hrs.reduce((a,b)=>a+b,0);
  cards.forEach((c,i)=>c.querySelector(".hv").textContent="≈ "+fmt(hrs[i]));
  $("impdays").textContent=fmt(total/8);
  $("annual").textContent="≈ "+fmt(total)+" hrs";
  const shade=i=>`opacity:${(1-i*.15).toFixed(2)}`;
  $("impbar").innerHTML=hrs.map((h,i)=>`<span style="${shade(i)};--g:${h}"></span>`).join("");
  $("impkey").innerHTML=cards.map((c,i)=>`<li><i style="${shade(i)}"></i>${esc(c.querySelector("h3").textContent)} · ${fmt(hrs[i])} h</li>`).join("");
  const show=()=>{
    $("impbar").classList.add("on");
    const t0=performance.now(),f=t=>{const k=still.matches?1:Math.min(1,Math.max(0,t-t0)/1100);$("imptotal").textContent="≈ "+fmt(total*(1-(1-k)**3));if(k<1)requestAnimationFrame(f)};
    requestAnimationFrame(f);
  };
  new IntersectionObserver((es,o)=>{if(es[0].isIntersecting){show();o.disconnect()}},{threshold:0}).observe($("impbar"));
}

// ---- facts that age: years since Nov 2019, and credentials that lapse ----
$("years").textContent=Math.floor((Date.now()-Date.UTC(2019,10,1))/31557600000)+" years";
document.querySelectorAll("[data-until]").forEach(e=>{if(Date.now()>Date.parse(e.dataset.until)+864e5){e.textContent=e.textContent.replace("Valid until","Expired");e.classList.remove("valid")}});

// ---- dark by default; light on request, remembered per browser ----
const root=document.documentElement,mode=$("mode");
const setMode=m=>{root.dataset.mode=m;document.querySelector('meta[name="theme-color"]').content=m==="light"?"#fbfbf8":"#0b1112";mode.textContent=m=="light"?"Dark":"Light";mode.setAttribute("aria-label",`Switch to ${m=="light"?"dark":"light"} mode`)};
try{setMode(localStorage.getItem("mode")||"dark")}catch{setMode("dark")}
mode.onclick=()=>{const m=root.dataset.mode=="light"?"dark":"light";setMode(m);sfx.toggle(m=="light");try{localStorage.setItem("mode",m)}catch{}};

// ---- clock, menu, current section ----
const tick=()=>$("clock").textContent=new Intl.DateTimeFormat("en-GB",{hour:"2-digit",minute:"2-digit",timeZone:"Asia/Kolkata"}).format(new Date());tick();setInterval(tick,30000);
const nav=$("nav"),mb=$("menu");
function toggleMenu(open){
  nav.classList.toggle("open",open);
  mb.setAttribute("aria-expanded",String(open));
  mb.textContent=open?"Close":"Menu";
}
mb.onclick=()=>toggleMenu(!nav.classList.contains("open"));
document.addEventListener("keydown",e=>{
  if(e.key==="Escape" && nav.classList.contains("open")){toggleMenu(false);mb.focus()}
});
document.addEventListener("click",e=>{
  if(!mb.contains(e.target) && nav.classList.contains("open"))toggleMenu(false);
});
document.addEventListener("focusin",e=>{
  if(!nav.contains(e.target)&&e.target!==mb)toggleMenu(false);
});
matchMedia("(max-width:1200px)").addEventListener("change",()=>toggleMenu(false));

const links=[...nav.querySelectorAll("a")];
const sections=[...document.querySelectorAll("main section[id]")];
const groups={data:"approach",automation:"approach",playground:"approach"};
let queued=false;
function highlight(){
  queued=false;
  const current=sections.filter(s=>s.getBoundingClientRect().top<=innerHeight*.32).pop();
  const id=innerHeight+scrollY>=document.documentElement.scrollHeight-2?"contact":current?.id;
  for(const link of links){
    if(link.hash==="#"+(groups[id]||id))link.setAttribute("aria-current","true");
    else link.removeAttribute("aria-current");
  }
}
function updateNav(){if(!queued){queued=true;requestAnimationFrame(highlight)}}
addEventListener("scroll",updateNav,{passive:true});
addEventListener("resize",updateNav);
highlight();
}
