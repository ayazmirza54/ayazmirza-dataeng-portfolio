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
// A remembered "on" waits for the first interaction, since browsers block audio before one.
try{if(localStorage.getItem("music")==="on"){
  const go=e=>{removeEventListener("pointerdown",go,true);removeEventListener("keydown",go,true);if(!lofi.on&&e.target.closest?.("#lofi")==null){lofi.set(true);showLofi()}};
  addEventListener("pointerdown",go,true);addEventListener("keydown",go,true);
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

// ---- line-drawn plates: boxes [x,y,w,label,kind] and edges [from,to] ----
let plateId=0;
function plate(d,h=230,{interactive=true,vertical=false}={}){
  const marker="ar"+(++plateId);
  const H=36,width=vertical?360:560;
  const B=d.b.map(([x,y,w,t,k])=>({x,y,w,t,k}));
  const e=d.e.map(([i,j])=>{const a=B[i],c=B[j],ay=a.y+H/2,cy=c.y+H/2;
    if(!vertical&&c.x>=a.x+a.w){const x1=a.x+a.w,x2=c.x,m=(x1+x2)/2;return `M${x1},${ay}H${m}V${cy}H${x2-3}`}
    if(!vertical&&c.x+c.w<=a.x){const x1=a.x,x2=c.x+c.w,m=(x1+x2)/2;return `M${x1},${ay}H${m}V${cy}H${x2+3}`}
    const down=c.y>a.y,x1=a.x+a.w/2,y1=down?a.y+H:a.y,x2=c.x+c.w/2,y2=down?c.y:c.y+H,m=(y1+y2)/2;return `M${x1},${y1}V${m}H${x2}V${down?y2-3:y2+3}`});
  const t=[[12,12,1,1],[width-12,12,-1,1],[12,h-12,1,-1],[width-12,h-12,-1,-1]].map(([x,y,sx,sy])=>`<path class="tick" d="M${x},${y+10*sy}V${y}H${x+10*sx}"/>`).join("");
  const flowData=interactive ? ` data-flow="${esc(JSON.stringify({b:d.b,e:d.e,h}))}"` : "";
  return `<svg viewBox="0 0 ${width} ${h}" role="img" aria-label="${esc(d.alt)}"${flowData}><defs><marker id="${marker}" viewBox="0 0 8 8" refX="7" refY="4" markerWidth="7" markerHeight="7" orient="auto"><path d="M0,0L8,4L0,8z" style="fill:var(--acc)"/></marker></defs>${t}
  ${e.map(p=>`<path class="ed" pathLength="1" d="${p}" marker-end="url(#${marker})"/>`).join("")}
  ${B.map(b=>`<rect class="bx ${b.k||""}" x="${b.x}" y="${b.y}" width="${b.w}" height="${H}"/><text class="bt" x="${b.x+b.w/2}" y="${b.y+H/2}">${esc(b.t)}</text>`).join("")}</svg>`;
}

// ---- about figure: photo if given, otherwise the career graph ----
if(PHOTO_URL){$("portrait").innerHTML=`<img src="${esc(PHOTO_URL)}" alt="Portrait of Ayaz Mirza">`;$("figcap").textContent="Fig. 01 — Portrait"}
else $("portrait").innerHTML=plate({alt:"Career as a job graph: Lucknow 2013, B.Tech 2015 to 2019, Wipro from 2019, telecom and banking clients, Senior Consultant now.",
  b:[[170,40,220,"2013 · Lucknow"],[170,120,220,"2015–19 · B.Tech CS"],[170,200,220,"2019 · Wipro","hl"],[40,290,200,"telecom client"],[320,290,200,"banking client"],[150,380,260,"now · Sr Consultant","hl"],[150,460,260,"next role →"]],
  e:[[0,1],[1,2],[2,3],[2,4],[3,5],[4,5],[5,6]]},530).replace('viewBox="0 0 560 530"','viewBox="0 0 560 530" style="width:94%"');

// ---- approach stepper ----
const A=[
 {n:"Land",s:"No file, no run.",p:"Source contract",cl:"Trigger / data + control file",cr:"Owner / upstream feed",
  t:"A job starts when both the data file and its control file are in S3, not when the clock says so. Until then, everything downstream waits.",
  d:{alt:"Data file and control file land in S3, then a file check gates the job.",b:[[30,40,130,"sales.dat"],[30,150,130,"sales.ctl"],[215,95,130,"S3 landing"],[400,95,130,"file check","hl"]],e:[[0,2],[1,2],[2,3]]}},
 {n:"Validate",s:"Count before you touch.",p:"Count gate",cl:"Rule / counts must match",cr:"Else / quarantine",
  t:"The control file says how many rows to expect. If the file disagrees, it goes to quarantine and yesterday's data stays live.",
  d:{alt:"Control count and row count are compared; a match loads, a mismatch goes to quarantine.",b:[[20,40,150,"ctl: 12,480"],[20,150,150,"rows: 12,480"],[230,95,110,"compare","hl"],[410,40,130,"load"],[410,150,130,"quarantine","x"]],e:[[0,2],[1,2],[2,3],[2,4]]}},
 {n:"Map",s:"Write the order down.",p:"Dependency map",cl:"Order / in the scheduler",cr:"Never / from memory",
  t:"Enterprise jobs feed presentation jobs. I put that order in the scheduler so no job reads a table that hasn't finished loading.",
  d:{alt:"Enterprise layer feeds two presentation jobs, which feed reports.",b:[[20,95,130,"enterprise"],[205,40,150,"presentation A"],[205,150,150,"presentation B"],[420,95,120,"reports","hl"]],e:[[0,1],[0,2],[1,3],[2,3]]}},
 {n:"Build",s:"Make reruns safe.",p:"Load pattern",cl:"Write / staging first",cr:"Then / swap",
  t:"Load into staging and swap at the end, so a rerun after a failure doesn't leave half a day's data behind.",
  d:{alt:"Input goes through the Ab Initio graph into staging, then is swapped into the target.",b:[[20,95,90,"input"],[140,95,110,"graph","hl"],[280,95,110,"staging"],[420,95,120,"target"]],e:[[0,1],[1,2],[2,3]]}},
 {n:"Watch",s:"Nobody posts screenshots.",p:"Health check",cl:"Sources / four dashboards",cr:"Output / one summary",
  t:"Health checks were screenshots posted by hand. I'm replacing them with a script that reads the same sources and posts one honest summary.",
  d:{alt:"EC2, Control Center, Datadog and CloudWatch feed a health-check script that posts to Teams.",b:[[20,22,130,"EC2"],[20,72,130,"Control Ctr"],[20,122,130,"Datadog"],[20,172,130,"CloudWatch"],[230,97,150,"healthcheck.sh","hl"],[430,97,110,"Teams"]],e:[[0,4],[1,4],[2,4],[3,4],[4,5]]}},
 {n:"Recover",s:"A standby that's really there.",p:"Cold DR",cl:"RPO / last snapshot",cr:"State / cold until needed",
  t:"Cold DR: nothing runs in the second region until it's needed, but the snapshots, images and replicated S3 data are already there. This is the design I'm working on now.",
  d:{alt:"Primary region is down; snapshots and the S3 replica restore a standby region.",b:[[20,40,150,"primary ✕","x"],[20,150,150,"snapshots"],[220,150,140,"S3 replica"],[410,95,130,"standby","hl"]],e:[[1,3],[2,3]]}}
];
$("stages").innerHTML=A.map((a,i)=>`<button role="tab" id="st${i}" aria-controls="stagepanel" aria-selected="${i==0}" tabindex="${i?-1:0}"><span class="lab">0${i+1}</span><span><b>${a.n}</b><small>${a.s}</small></span><i aria-hidden="true">${i?"·":"→"}</i></button>`).join("");
const tabs=[...document.querySelectorAll("#stages button")];
const showStage=(i,announce=true)=>{if(announce)sfx.stage(i);const a=A[i];tabs.forEach((t,j)=>{t.setAttribute("aria-selected",j==i);t.tabIndex=j==i?0:-1;t.querySelector("i").textContent=j==i?"→":"·"});
  $("stagepanel").setAttribute("aria-labelledby","st"+i);$("pnum").textContent=`Plate 0${i+1} / 06`;$("pname").textContent=a.p;$("pfig").innerHTML=plate(a.d);$("pcl").textContent=a.cl;$("pcr").textContent=a.cr;$("ptext").textContent=a.t};
tabs.forEach((t,i)=>{t.onclick=()=>showStage(i);t.onkeydown=e=>{const k={ArrowDown:1,ArrowRight:1,ArrowUp:-1,ArrowLeft:-1}[e.key];if(k||e.key==="Home"||e.key==="End"){e.preventDefault();const n=k?(i+k+tabs.length)%tabs.length:e.key==="Home"?0:tabs.length-1;showStage(n);tabs[n].focus()}}});
showStage(0,false);

// ---- selected work ----
// Keep slugs stable. They also appear in the no-script list in index.html.
const W=[
  {
    id:"openitio", name:"Openitio", category:"Visual ETL", type:"Open source · 2026",
    summary:"Restart a failed partition without rerunning the whole job.",
    description:"I built a visual ETL workbench from scratch. Draw a graph on an Excalidraw canvas and a Python engine runs its partitions in parallel. Each partition saves a checkpoint, so recovery can skip finished work.",
    stack:"Python · FastAPI · React · TypeScript · SQLite · Docker",
    links:[["Source on GitHub","https://github.com/ayazmirza54/openitio","openitio"]],
    figure:"Execution model",
    note:"The workbench includes 22 components, the openco CLI and a job control center. The engine uses only the Python standard library and no Ab Initio code, formats or binaries.",
    d:{alt:"OpenGDE sends a graph to the OpenCo engine. It writes datasets across four partitions, records versions and checkpoints in OpenEME, and reports to OpenControl.",
      b:[[20,95,120,"OpenGDE"],[190,95,150,"OpenCo engine","hl"],[400,30,140,"MFS · 4 parts"],[400,95,140,"OpenEME repo"],[400,160,140,"OpenControl"]],
      e:[[0,1],[1,2],[1,3],[1,4]]}
  },
  {
    id:"night-watch", name:"Night Watch", category:"Pipeline triage", type:"Synthetic demo · 2026",
    summary:"Which overnight failures need to wake an engineer?",
    description:"Night Watch sends recent runs, logs and a runbook to Gemini. Code checks the evidence before allowing a low-risk fix, requesting voice approval in Hindi or English, or escalating to the on-call engineer.",
    stack:"Next.js · FastAPI · Gemini Live API · Postgres (Neon) · Cloud Run",
    links:[["Live demo","https://factory-os-night-watch.vercel.app","night-watch"],["Source on GitHub","https://github.com/ayazmirza54/factory-os-the-night-watch"]],
    figure:"Decision flow",
    note:"Voice approval requires a spoken confirmation phrase. A hash-chained log records every decision. The demo runs on synthetic jobs and logs.",
    d:{alt:"An alert goes to Gemini for triage. A rules engine chooses an automatic fix, on-call approval or escalation.",
      b:[[20,95,100,"alert"],[150,95,110,"triage","hl"],[290,95,90,"gate","hl"],[420,30,120,"auto-fix"],[420,95,120,"on-call"],[420,160,120,"escalate","x"]],
      e:[[0,1],[1,2],[2,3],[2,4],[2,5]]}
  },
  {
    id:"open-manuals", name:"Open Manuals", category:"Offline reference", type:"Live site",
    summary:"Check a Linux flag or compare SQL dialects offline.",
    description:"I brought 8,921 Linux commands, SQL references for 16 database engines and the Open Guide to AWS together on one site. You can compare syntax and test queries directly in the browser.",
    stack:"HTML · JavaScript · Vercel",
    links:[["Open manuals","https://openmanuals.vercel.app","manuals"],["Linux manual","https://linuxmanual.vercel.app","linux-manual"]],
    figure:"Offline access",
    note:"Each manual is a static site with no external dependencies. Load it once and keep reading when the network drops.",
    d:{alt:"The gateway routes to Linux, SQL and AWS documentation. Each manual works offline after its first load.",
      b:[[20,95,140,"gateway"],[230,30,150,"/linux"],[230,95,150,"/sql","hl"],[230,160,150,"/aws"],[430,95,110,"offline"]],
      e:[[0,1],[0,2],[0,3],[1,4],[2,4],[3,4]]}
  },
  {
    id:"echofy", name:"Echofy", category:"Local dictation", type:"Open source · Windows",
    summary:"Dictate into a Remote Desktop session with a hotkey.",
    description:"I wanted to speak into the apps I already use. Hold a key to record, then release it. Whisper transcribes locally and Echofy types the result into the active window, including a remote session.",
    stack:"Python · faster-whisper · Windows · GitHub Actions",
    links:[["Download and source","https://github.com/ayazmirza54/echofy","echofy"]],
    figure:"Audio to text",
    note:"The Windows release ships as one executable. Transcription runs on your machine without a cloud API key.",
    d:{alt:"Holding a hotkey records the microphone. Whisper transcribes the audio locally and Echofy sends the text as keystrokes.",
      b:[[20,95,100,"hotkey"],[160,95,110,"mic"],[300,95,120,"whisper","hl"],[450,95,90,"type"]],
      e:[[0,1],[1,2],[2,3]]}
  }
];
const studies=$("studies");
const projectIndex=W.map(w=>`
  <a href="#${w.id}">
    <img loading="lazy" decoding="async" width="640" height="400" src="assets/previews/${w.links[0][2]}.webp" alt="">
    <span>${esc(w.name)} <span aria-hidden="true">↓</span></span>
    <small>${esc(w.category)}</small>
  </a>`).join("");

function renderStudy(w,i){
  const actions=w.links.map(([label,url,preview])=>`
    <a href="${esc(url)}" rel="noopener"${preview?` data-peek="${esc(preview)}"`:""} aria-label="${esc(label)} — ${esc(w.name)}">
      ${esc(label)} <span aria-hidden="true">↗</span>
    </a>`).join("");
  return `<article class="study" id="${w.id}" aria-labelledby="${w.id}-name" tabindex="-1">
    <div>
      <p class="lab"><span class="acc">${String(i+1).padStart(2,"0")} / ${esc(w.category)}</span> · ${esc(w.type)}</p>
      <h3 id="${w.id}-name">${esc(w.name)}</h3>
      <p class="sub">${esc(w.summary)}</p>
      <p class="desc">${esc(w.description)}</p>
      <p class="stack">${esc(w.stack)}</p>
      <div class="links">${actions}</div>
    </div>
    <figure>
      <div class="plate">
        <div class="fighead">
          <span class="lab">${esc(w.figure)}</span>
          <button class="expand-plate" type="button" aria-haspopup="dialog" aria-label="Expand ${esc(w.name)} diagram">
            Expand <svg viewBox="0 0 16 16" aria-hidden="true"><path d="M2 6V2h4m4 0h4v4m0 4v4h-4m-4 0H2v-4"/></svg>
          </button>
        </div>
        ${plate(w.d)}
      </div>
      <figcaption>${esc(w.note)}</figcaption>
    </figure>
  </article>`;
}
studies.innerHTML=`<nav class="study-index" aria-label="Jump to project">${projectIndex}</nav>
  ${W.map(renderStudy).join("")}
  <dialog id="diagram-detail" aria-labelledby="diagram-title">
    <form method="dialog">
      <h3 id="diagram-title"></h3>
      <button autofocus>Close</button>
    </form>
    <div class="plate" aria-hidden="true"></div>
    <p></p>
  </dialog>`;

// Each column becomes a row on phones, keeping the branching paths in view.
function verticalPlate(graph){
  const columns=[...new Set(graph.b.map(([x])=>x))].sort((a,b)=>a-b);
  const rows=columns.map(x=>graph.b.filter(node=>node[0]===x).sort((a,b)=>a[1]-b[1]));
  const b=graph.b.map(node=>{
    const row=columns.indexOf(node[0]),siblings=rows[row];
    const offset=siblings.indexOf(node)-(siblings.length-1)/2;
    const width=siblings.length>1?112:152;
    return [180+offset*(width+6)-width/2,32+row*86,width,node[3],node[4]];
  });
  return plate({...graph,b},columns.length*86+14,{interactive:false,vertical:true});
}
const diagramDetail=$("diagram-detail");
studies.querySelectorAll(".expand-plate").forEach((button,i)=>{
  button.onclick=()=>{
    const w=W[i];
    $("diagram-title").textContent=w.name+" · "+w.figure;
    const viewport=diagramDetail.querySelector(".plate");
    viewport.innerHTML=plate(w.d,230,{interactive:false})+verticalPlate(w.d);
    diagramDetail.querySelector("p").textContent=w.d.alt;
    diagramDetail.showModal();
    diagramDetail.scrollTop=0;
  };
});

const still=matchMedia("(prefers-reduced-motion: reduce)");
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

initLabs(sfx);
// ---- capabilities ----
const C=[["ETL & orchestration","Ab Initio GDE · Control Center · Metadata Hub · Technical Repository · Auth Gateway"],["Cloud","AWS EC2 · S3 · Redshift · CloudWatch · Google Cloud · Azure"],["SQL & warehousing","SQL · PostgreSQL · Redshift · Snowflake"],["Scripting & automation","Shell · Python · Ansible"],["Monitoring","Datadog · CloudWatch · Grafana"],["Reporting & front end","Power BI · React"],["Learning, as familiarity","Docker · Kubernetes · Terraform · CI/CD · LLM APIs"]];
$("caps").innerHTML=C.map(([a,b],i)=>`<div class="cap"><span>0${i+1}</span><b>${a}</b><p>${b}</p></div>`).join("");

// ---- live experiments ----
// [name, url, description, preview image in assets/previews/]
const L=[
  ["Open-source index","https://oss.ayazmirza54.in","My data engineering tools and repositories","oss"],
  ["WebGold","https://webgold.ayazmirza54.in","A searchable collection of developer resources","webgold"],
  ["Writing on DEV","https://dev.to/ayazmirza54","My notes on software and data engineering","devto"]
];
const CURL="curl -sL https://ayazmirza54.in/dev";
$("live").innerHTML=L.map(([name,url,description,preview])=>`
  <li><a href="${esc(url)}" rel="noopener" data-peek="${preview}">
    <b>${esc(name)}<small>${esc(description)}</small></b>
    <span aria-hidden="true">↗</span>
  </a></li>`).join("")+`
  <li class="terminal-card">
    <b>Terminal card<code>${CURL}</code></b>
    <button type="button" id="curl"><span id="curlst" role="status">Copy command</span></button>
  </li>`;
let curlTimer;
$("curl").onclick=async()=>{
  try{
    await navigator.clipboard.writeText(CURL);
    $("curlst").textContent="Copied";
    sfx.copy();
  }catch{
    const selection=window.getSelection();
    selection?.selectAllChildren($("live").querySelector("code"));
    $("curlst").textContent="Copy manually";
  }
  clearTimeout(curlTimer);
  curlTimer=setTimeout(()=>$("curlst").textContent="Copy command",3000);
};

// ---- hover / keyboard-focus preview for project links ----
const peek=$("peek"),pimg=peek.querySelector("img"),fine=matchMedia("(hover:hover) and (pointer:fine)");
let peekFor=null;
const hidePeek=()=>{peekFor=null;peek.classList.remove("on");peek.hidden=true};
function showPeek(a){
  peekFor=a;const src="assets/previews/"+a.dataset.peek+".webp";
  if(!pimg.src.endsWith(src))pimg.src=src;
  $("peekh").textContent=new URL(a.href).host+new URL(a.href).pathname.replace(/\/$/,"");
  peek.hidden=false;
  const r=a.getBoundingClientRect(),w=peek.offsetWidth,h=peek.offsetHeight,g=10;
  const below=r.bottom+h<=innerHeight;
  if(!below && r.top<h){hidePeek();return}
  peek.style.left=Math.max(g,Math.min(r.left,innerWidth-w-g))+"px";
  peek.style.top=(below?Math.floor(r.bottom):Math.ceil(r.top)-h)+"px";
  requestAnimationFrame(()=>peekFor==a&&peek.classList.add("on"));sfx.peek();
}
document.addEventListener("pointerover",e=>{const a=e.target.closest("a[data-peek]");if(a&&e.pointerType=="mouse"&&fine.matches&&a!=peekFor)showPeek(a)});
// Keep the preview open while moving the pointer between the link and image.
document.addEventListener("pointerout",e=>{
  if(!peekFor||e.pointerType!=="mouse")return;
  if(!peekFor.contains(e.target)&&!peek.contains(e.target))return;
  if(!peekFor.contains(e.relatedTarget)&&!peek.contains(e.relatedTarget))hidePeek();
});
document.addEventListener("focusin",e=>{const a=e.target.closest("a[data-peek]");if(a&&a.matches(":focus-visible"))showPeek(a)});
document.addEventListener("focusout",e=>{if(e.target.closest("a[data-peek]"))hidePeek()});
document.addEventListener("keydown",e=>{if(e.key=="Escape"&&peekFor)hidePeek()});
addEventListener("scroll",()=>peekFor&&hidePeek(),{passive:true});
addEventListener("resize",()=>peekFor&&hidePeek());
pimg.addEventListener("error",hidePeek);

// ---- config: résumé, email ----
document.querySelectorAll(".resume").forEach(a=>{a.href=RESUME_URL;a.target="_blank";a.rel="noopener";a.hidden=!RESUME_URL});
$("mailbox").hidden=!EMAIL;
if(EMAIL){$("mailbox").hidden=false;$("mailto").textContent=EMAIL;$("mailto").href="mailto:"+EMAIL;
  $("fmail").innerHTML=`<a href="mailto:${esc(EMAIL)}">${esc(EMAIL)}</a>`;
  $("copy").onclick=async()=>{try{await navigator.clipboard.writeText(EMAIL);$("copied").textContent="Copied";sfx.copy()}catch{$("copied").textContent="Select the address above"}}}

// ---- engineering impact: every figure comes from each card's data-runs (per month) × data-min ----
{
  const cards=[...document.querySelectorAll("#impact .imp[data-runs]")],fmt=n=>Math.round(n).toLocaleString("en-IN");
  const hrs=cards.map(c=>c.dataset.runs*c.dataset.min*12/60),total=hrs.reduce((a,b)=>a+b,0);
  cards.forEach((c,i)=>c.querySelector(".hv").textContent="≈ "+fmt(hrs[i]));
  $("impdays").textContent=fmt(total/8);
  $("annual").textContent="≈ "+fmt(total)+" hrs";
  const shade=i=>`opacity:${(1-i*.15).toFixed(2)}`;
  $("impbar").innerHTML=hrs.map((h,i)=>`<span style="${shade(i)}" data-g="${h}"></span>`).join("");
  $("impkey").innerHTML=cards.map((c,i)=>`<li><i style="${shade(i)}"></i>${esc(c.querySelector("h3").textContent)} · ${fmt(hrs[i])} h</li>`).join("");
  const show=()=>{
    document.querySelectorAll("#impbar span").forEach(b=>b.style.flexGrow=b.dataset.g);
    const t0=performance.now(),f=t=>{const k=still.matches?1:Math.min(1,(t-t0)/1100);$("imptotal").textContent="≈ "+fmt(total*(1-(1-k)**3));if(k<1)requestAnimationFrame(f)};
    requestAnimationFrame(f);
  };
  new IntersectionObserver((es,o)=>{if(es[0].isIntersecting){show();o.disconnect()}},{threshold:0}).observe($("impbar"));
}

// Keep plain SVGs until the reader reaches a diagram. Respect data saver.
const flowObserver=new IntersectionObserver((entries,observer)=>{
  if(!entries.some(entry=>entry.isIntersecting))return;
  observer.disconnect();
  const css=document.createElement("link");css.rel="stylesheet";css.href="assets/vendor/reactflow.css";document.head.prepend(css);
  ["react.production.min.js","react-dom.production.min.js","reactflow.umd.js","../flow.js"].reduce((p,f)=>p.then(()=>new Promise((ok,no)=>{
    const s=document.createElement("script");s.src="assets/vendor/"+f;s.onload=ok;s.onerror=no;document.head.append(s)})),Promise.resolve())
    .catch(()=>{}); // a failed load just leaves the SVG diagrams in place
},{rootMargin:"100px 0px"});
if(!navigator.connection?.saveData){
  document.querySelectorAll("svg[data-flow]").forEach(svg=>flowObserver.observe(svg.parentElement));
}

// ---- dark by default; light on request, remembered per browser ----
const root=document.documentElement,mode=$("mode");
const setMode=m=>{root.dataset.mode=m;document.querySelector('meta[name="theme-color"]').content=m==="light"?"#f7f9ff":"#080d17";mode.setAttribute("aria-label",`Switch to ${m=="light"?"dark":"light"} mode`)};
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
matchMedia("(max-width:1080px)").addEventListener("change",()=>toggleMenu(false));

const links=[...nav.querySelectorAll("a")];
const sections=[...document.querySelectorAll("main section[id]")];
const groups={data:"approach",automation:"approach",achievements:"experience"};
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
