(function(){
'use strict';
var $=function(s,r){return (r||document).querySelector(s);};
var $$=function(s,r){return Array.prototype.slice.call((r||document).querySelectorAll(s));};
var TAU=Math.PI*2;
var reduced=window.matchMedia('(prefers-reduced-motion: reduce)').matches;
var clamp=function(v,a,b){return v<a?a:(v>b?b:v);};
var lerp=function(a,b,t){return a+(b-a)*t;};

var toastBox=$('#toasts');
function toast(msg,type,action){
  var el=document.createElement('div');
  el.className='toast '+(type||'');
  var dot=document.createElement('i');
  var txt=document.createElement('span');
  txt.textContent=msg;
  el.appendChild(dot);el.appendChild(txt);
  if(action){
    var b=document.createElement('button');
    b.textContent=action.label;
    b.addEventListener('click',function(){action.fn();remove();});
    el.appendChild(b);
  }
  toastBox.appendChild(el);
  var timer=setTimeout(remove,action?7000:3800);
  function remove(){
    clearTimeout(timer);
    if(!el.parentNode)return;
    el.classList.add('out');
    setTimeout(function(){if(el.parentNode)el.parentNode.removeChild(el);},300);
  }
  while(toastBox.children.length>4){toastBox.removeChild(toastBox.firstChild);}
}

var THEMES={
  atom:{label:'Атом',base:'#0b0a63',blobs:['#12d9f5','#1668f0','#63f5e2','#2417d8'],accent:'#22e0ff',accent2:'#7c9cff',particle:'207,236,255'},
  aurora:{label:'Аврора',base:'#04202f',blobs:['#0fd39a','#b6ff3d','#12b8d8','#0a5c7a'],accent:'#b6ff3d',accent2:'#0fd39a',particle:'215,255,232'},
  magma:{label:'Магма',base:'#2a0640',blobs:['#ff2d95','#ff9e00','#7b2ff7','#ff4d4d'],accent:'#ff5cae',accent2:'#ffb020',particle:'255,224,240'},
  graphite:{label:'Графит',base:'#070b18',blobs:['#6f8fc9','#8ecbff','#2b4a7d','#c9d8f0'],accent:'#9fc6ff',accent2:'#c9d8f0',particle:'226,238,255'}
};
var DEFAULTS={theme:'atom',speed:1,glow:1,blur:26,parts:70,motion:true,grain:true,links:true};
var S=JSON.parse(JSON.stringify(DEFAULTS));
var BLOBS=[
  {x:.16,y:.94,r:.62,c:0,ax:.07,ay:.05,sx:.11,sy:.09,p:0.0,par:.05},
  {x:.88,y:.40,r:.66,c:1,ax:.05,ay:.08,sx:.08,sy:.13,p:1.7,par:.08},
  {x:.50,y:.80,r:.44,c:2,ax:.09,ay:.05,sx:.14,sy:.07,p:3.1,par:.04},
  {x:.10,y:.18,r:.52,c:3,ax:.05,ay:.06,sx:.09,sy:.12,p:4.4,par:.03},
  {x:.74,y:.99,r:.42,c:1,ax:.07,ay:.04,sx:.12,sy:.10,p:2.3,par:.06},
  {x:.44,y:.10,r:.46,c:3,ax:.06,ay:.05,sx:.10,sy:.08,p:5.2,par:.02}
];
var bgCanvas=$('#bgCanvas'),bgCtx=bgCanvas.getContext('2d');
var fxCanvas=$('#fxCanvas'),fxCtx=fxCanvas.getContext('2d');
var grainLayer=$('#grainLayer');
var pointer={x:0,y:0,tx:0,ty:0,px:-999,py:-999};
var scrollHue=0,particles=[],W=0,H=0,DPR=1;
function hexRGB(hex){var h=hex.replace('#','');return [parseInt(h.substr(0,2),16),parseInt(h.substr(2,2),16),parseInt(h.substr(4,2),16)];}
function rgba(hex,a){var c=hexRGB(hex);return 'rgba('+c[0]+','+c[1]+','+c[2]+','+a+')';}
function sizeBg(){
  bgCanvas.width=Math.max(140,Math.round(window.innerWidth*0.13));
  bgCanvas.height=Math.max(110,Math.round(window.innerHeight*0.13));
  bgCtx.imageSmoothingEnabled=true;
}
function sizeFx(){
  W=window.innerWidth;H=window.innerHeight;
  DPR=Math.min(window.devicePixelRatio||1,1.5);
  fxCanvas.width=Math.round(W*DPR);fxCanvas.height=Math.round(H*DPR);
  fxCtx.setTransform(DPR,0,0,DPR,0,0);
}
function paintBlobs(ctx,w,h,t){
  var th=THEMES[S.theme];
  ctx.globalCompositeOperation='source-over';
  ctx.fillStyle=th.base;ctx.fillRect(0,0,w,h);
  ctx.globalCompositeOperation='lighter';
  var big=Math.max(w,h);
  for(var i=0;i<BLOBS.length;i++){
    var b=BLOBS[i];
    var cx=(b.x+Math.sin(t*b.sx+b.p)*b.ax+pointer.x*b.par)*w;
    var cy=(b.y+Math.cos(t*b.sy+b.p*1.3)*b.ay+pointer.y*b.par)*h;
    var r=b.r*big*(1+Math.sin(t*0.17+b.p)*0.1)*(0.8+S.glow*0.32);
    var col=th.blobs[b.c%th.blobs.length];
    var g=ctx.createRadialGradient(cx,cy,0,cx,cy,r);
    g.addColorStop(0,rgba(col,clamp(0.92*S.glow,0,1)));
    g.addColorStop(0.42,rgba(col,clamp(0.4*S.glow,0,1)));
    g.addColorStop(1,rgba(col,0));
    ctx.fillStyle=g;ctx.beginPath();ctx.arc(cx,cy,r,0,TAU);ctx.fill();
  }
  ctx.globalCompositeOperation='source-over';
}
function makeParticle(){
  return {x:Math.random()*W,y:Math.random()*H,r:Math.random()*1.7+0.4,vx:(Math.random()-0.5)*0.16,
    vy:-(Math.random()*0.22+0.05),a:Math.random()*0.45+0.12,ph:Math.random()*TAU};
}
function syncParticles(){
  var target=Math.round(S.parts);
  while(particles.length<target)particles.push(makeParticle());
  if(particles.length>target)particles.length=target;
}
function paintFx(ctx,w,h,dt,scale){
  var th=THEMES[S.theme],i,p;
  for(i=0;i<particles.length;i++){
    p=particles[i];
    p.ph+=dt*0.6;
    p.x+=(p.vx+Math.sin(p.ph)*0.12)*dt*60;
    p.y+=p.vy*dt*60;
    var dx=p.x-pointer.px,dy=p.y-pointer.py,d2=dx*dx+dy*dy;
    if(d2<20000&&d2>1){var f=(1-Math.sqrt(d2)/141)*0.9;p.x+=dx/Math.sqrt(d2)*f;p.y+=dy/Math.sqrt(d2)*f;}
    if(p.y<-12){p.y=h+10;p.x=Math.random()*w;}
    if(p.x<-12)p.x=w+10;
    if(p.x>w+12)p.x=-10;
    if(p.y>h+14)p.y=-10;
    ctx.beginPath();ctx.arc(p.x*scale,p.y*scale,p.r*scale,0,TAU);
    ctx.fillStyle='rgba('+th.particle+','+p.a+')';ctx.fill();
  }
  if(S.links&&particles.length){
    ctx.lineWidth=0.6*scale;
    var max=118;
    for(var a=0;a<particles.length;a++){
      for(var b=a+1;b<particles.length;b++){
        var ddx=particles[a].x-particles[b].x,ddy=particles[a].y-particles[b].y,dd=ddx*ddx+ddy*ddy;
        if(dd<max*max){
          ctx.strokeStyle='rgba('+th.particle+','+((1-Math.sqrt(dd)/max)*0.13)+')';
          ctx.beginPath();
          ctx.moveTo(particles[a].x*scale,particles[a].y*scale);
          ctx.lineTo(particles[b].x*scale,particles[b].y*scale);
          ctx.stroke();
        }
      }
    }
  }
}
var clock=0,lastT=0,raf=null;
function frame(now){
  var dt=Math.min(0.05,(now-lastT)/1000)||0.016;
  lastT=now;clock+=dt*S.speed;
  pointer.x=lerp(pointer.x,pointer.tx,0.05);
  pointer.y=lerp(pointer.y,pointer.ty,0.05);
  paintBlobs(bgCtx,bgCanvas.width,bgCanvas.height,clock);
  fxCtx.clearRect(0,0,W,H);paintFx(fxCtx,W,H,dt,1);
  raf=requestAnimationFrame(frame);
}
function renderStatic(){
  paintBlobs(bgCtx,bgCanvas.width,bgCanvas.height,clock);
  fxCtx.clearRect(0,0,W,H);paintFx(fxCtx,W,H,0,1);
}
function startLoop(){
  if(raf!==null)return;
  if(reduced||!S.motion){renderStatic();return;}
  lastT=performance.now();raf=requestAnimationFrame(frame);
}
function stopLoop(){if(raf!==null){cancelAnimationFrame(raf);raf=null;}}
function applyVisual(){
  var th=THEMES[S.theme],root=document.documentElement;
  root.style.setProperty('--deep',th.base);
  root.style.setProperty('--accent',th.accent);
  root.style.setProperty('--accent-2',th.accent2);
  root.style.setProperty('--aqua',th.blobs[2]);
  root.setAttribute('data-theme',S.theme);
  bgCanvas.style.filter='blur('+S.blur+'px) saturate(1.12) hue-rotate('+scrollHue.toFixed(1)+'deg)';
  grainLayer.classList.toggle('off',!S.grain);
  syncParticles();
}
window.addEventListener('resize',function(){sizeBg();sizeFx();applyVisual();renderStatic();if(S.motion&&!reduced)startLoop();});
document.addEventListener('visibilitychange',function(){if(document.hidden)stopLoop();else startLoop();});
window.addEventListener('pointermove',function(e){
  pointer.tx=e.clientX/window.innerWidth-0.5;
  pointer.ty=e.clientY/window.innerHeight-0.5;
  pointer.px=e.clientX;pointer.py=e.clientY;
},{passive:true});

var swBox=$('#swatches');
Object.keys(THEMES).forEach(function(key){
  var t=THEMES[key],b=document.createElement('button');
  b.className='sw';b.type='button';b.title=t.label;b.setAttribute('aria-label','Палитра '+t.label);
  b.dataset.theme=key;
  b.style.background='linear-gradient(135deg,'+t.blobs[0]+','+t.blobs[1]+' 55%,'+t.base+')';
  b.style.color=t.accent;
  b.addEventListener('click',function(){S.theme=key;syncDock();applyVisual();renderStatic();toast('Палитра «'+t.label+'»','ok');});
  swBox.appendChild(b);
});
var rSpeed=$('#rSpeed'),rGlow=$('#rGlow'),rBlur=$('#rBlur'),rParts=$('#rParts');
var tMotion=$('#tMotion'),tGrain=$('#tGrain'),tLink=$('#tLink');
function paintRange(el){var mn=+el.min,mx=+el.max,v=+el.value;el.style.setProperty('--p',((v-mn)/(mx-mn)*100)+'%');}
function syncDock(){
  rSpeed.value=Math.round(S.speed*100);rGlow.value=Math.round(S.glow*100);rBlur.value=S.blur;rParts.value=S.parts;
  tMotion.checked=S.motion;tGrain.checked=S.grain;tLink.checked=S.links;
  $('#vSpeed').textContent=S.speed.toFixed(1)+'×';
  $('#vGlow').textContent=Math.round(S.glow*100)+'%';
  $('#vBlur').textContent=S.blur;$('#vParts').textContent=S.parts;
  [rSpeed,rGlow,rBlur,rParts].forEach(paintRange);
  $$('.sw',swBox).forEach(function(b){b.classList.toggle('on',b.dataset.theme===S.theme);});
}
rSpeed.addEventListener('input',function(){S.speed=+this.value/100;syncDock();});
rGlow.addEventListener('input',function(){S.glow=+this.value/100;syncDock();applyVisual();if(!S.motion||reduced)renderStatic();});
rBlur.addEventListener('input',function(){S.blur=+this.value;syncDock();applyVisual();});
rParts.addEventListener('input',function(){S.parts=+this.value;syncDock();syncParticles();if(!S.motion||reduced)renderStatic();});
tMotion.addEventListener('change',function(){
  S.motion=this.checked;
  if(S.motion&&!reduced)startLoop();else{stopLoop();renderStatic();}
  toast(S.motion?'Фон ожил':'Фон заморожен');
});
tGrain.addEventListener('change',function(){S.grain=this.checked;applyVisual();});
tLink.addEventListener('change',function(){S.links=this.checked;if(!S.motion||reduced)renderStatic();});
$('#btnRandom').addEventListener('click',function(){
  var keys=Object.keys(THEMES);
  S.theme=keys[Math.floor(Math.random()*keys.length)];
  S.speed=+(0.4+Math.random()*1.7).toFixed(1);
  S.glow=+(0.6+Math.random()*0.8).toFixed(2);
  S.blur=Math.round(8+Math.random()*52);
  S.parts=Math.round(20+Math.random()*120);
  syncDock();applyVisual();renderStatic();toast('Случайная атмосфера собрана','ok');
});
$('#btnReset').addEventListener('click',function(){
  S=JSON.parse(JSON.stringify(DEFAULTS));
  syncDock();applyVisual();renderStatic();if(S.motion&&!reduced)startLoop();
  toast('Фон вернулся к исходному');
});
function downloadFrame(){
  var w=1920,h=1080;
  var small=document.createElement('canvas');small.width=250;small.height=141;
  paintBlobs(small.getContext('2d'),small.width,small.height,clock);
  var out=document.createElement('canvas');out.width=w;out.height=h;
  var o=out.getContext('2d');
  o.filter='blur('+Math.round(S.blur*1.6)+'px) saturate(1.12)';
  o.drawImage(small,-60,-60,w+120,h+120);
  o.filter='none';
  var g=o.createLinearGradient(0,0,0,h);
  g.addColorStop(0,'rgba(5,7,42,.36)');g.addColorStop(.4,'rgba(5,7,42,.10)');g.addColorStop(1,'rgba(4,6,36,.5)');
  o.fillStyle=g;o.fillRect(0,0,w,h);
  paintFx(o,w,h,0,w/W);
  var a=document.createElement('a');a.download='kozlov-background-'+S.theme+'.png';a.href=out.toDataURL('image/png');a.click();
  toast('Кадр фона сохранён (1920×1080)','ok');
}
$('#btnShot').addEventListener('click',downloadFrame);
$('#shotBtn2').addEventListener('click',downloadFrame);
sizeBg();sizeFx();syncDock();applyVisual();
if(reduced){S.motion=false;tMotion.checked=false;renderStatic();}else{startLoop();}

var nav=$('#siteNav'),bar=$('#progressBar'),toTop=$('#toTop'),floats=$$('.float-card');
var timeline=$('#timeline'),tsteps=$$('.tstep');
var ticking=false;
function onScroll(){
  if(ticking)return;
  ticking=true;
  requestAnimationFrame(function(){
    var y=window.pageYOffset;
    var max=document.documentElement.scrollHeight-window.innerHeight;
    bar.style.width=(max>0?y/max*100:0)+'%';
    nav.classList.toggle('stuck',y>30);
    toTop.classList.toggle('show',y>600);
    if(!reduced){
      for(var i=0;i<floats.length;i++){
        var sp=parseFloat(floats[i].dataset.par)||0;
        floats[i].style.transform='translate3d(0,'+(y*sp).toFixed(1)+'px,0)';
      }
    }
    scrollHue=clamp((y/Math.max(1,max))*26-8,-10,18);
    bgCanvas.style.filter='blur('+S.blur+'px) saturate(1.12) hue-rotate('+scrollHue.toFixed(1)+'deg)';
    if(timeline){
      var r=timeline.getBoundingClientRect();
      var prog=clamp((window.innerHeight*0.62-r.top)/Math.max(1,r.height),0,1);
      timeline.style.setProperty('--tl',(prog*100).toFixed(1)+'%');
      tsteps.forEach(function(st){
        var sr=st.getBoundingClientRect();
        st.classList.toggle('lit',sr.top<window.innerHeight*0.66);
      });
    }
    ticking=false;
  });
}
window.addEventListener('scroll',onScroll,{passive:true});
onScroll();
function goTop(){window.scrollTo({top:0,behavior:reduced?'auto':'smooth'});}
toTop.addEventListener('click',goTop);
$('#topBtn').addEventListener('click',goTop);

var navLinks=$$('.nav-links a');
var watched=['about','skills','project','team','path'].map(function(id){return document.getElementById(id);});
if('IntersectionObserver' in window){
  var navObs=new IntersectionObserver(function(en){
    en.forEach(function(e){
      if(e.isIntersecting)navLinks.forEach(function(a){a.classList.toggle('active',a.dataset.nav===e.target.id);});
    });
  },{rootMargin:'-45% 0px -50% 0px'});
  watched.forEach(function(s){if(s)navObs.observe(s);});
  var revObs=new IntersectionObserver(function(en){
    en.forEach(function(e){if(e.isIntersecting){e.target.classList.add('in');revObs.unobserve(e.target);}});
  },{rootMargin:'0px 0px -6% 0px',threshold:0.08});
  $$('.reveal').forEach(function(el,i){el.style.transitionDelay=(Math.min(i%4,3)*70)+'ms';revObs.observe(el);});
}else{$$('.reveal').forEach(function(el){el.classList.add('in');});}

var burger=$('#burger'),mmenu=$('#mmenu');
function setMenu(open){
  burger.classList.toggle('open',open);
  burger.setAttribute('aria-expanded',open?'true':'false');
  mmenu.classList.toggle('open',open);
  document.body.classList.toggle('lock',open);
}
burger.addEventListener('click',function(){setMenu(!mmenu.classList.contains('open'));});
$$('#mmenu a').forEach(function(a){a.addEventListener('click',function(){setMenu(false);});});

function animCount(el){
  var to=parseFloat(el.dataset.to),start=performance.now(),dur=1200;
  function step(now){
    var t=clamp((now-start)/dur,0,1),e=1-Math.pow(1-t,3);
    el.textContent=Math.round(to*e).toLocaleString('ru-RU');
    if(t<1)requestAnimationFrame(step);
  }
  requestAnimationFrame(step);
}
if('IntersectionObserver' in window){
  var cObs=new IntersectionObserver(function(en){
    en.forEach(function(e){if(e.isIntersecting){animCount(e.target);cObs.unobserve(e.target);}});
  },{threshold:.5});
  $$('.count').forEach(function(el){cObs.observe(el);});
}else{$$('.count').forEach(animCount);}

$$('.member').forEach(function(card){
  card.addEventListener('pointermove',function(e){
    var r=card.getBoundingClientRect();
    card.style.setProperty('--mx',(e.clientX-r.left)+'px');
    card.style.setProperty('--my',(e.clientY-r.top)+'px');
  });
});

var skillMode='level',skillsVisible=false;
function paintSkills(){
  $$('.skill').forEach(function(sk){
    var val=skillMode==='level'?+sk.dataset.level:+sk.dataset.hours;
    var max=skillMode==='level'?100:+sk.dataset.max;
    var label=skillMode==='level'?val+'%':val+' ч';
    sk.querySelector('.skill-top b').textContent=label;
    sk.querySelector('.meter i').style.width=skillsVisible?clamp(val/max*100,0,100)+'%':'0%';
  });
}
$$('.toggle button').forEach(function(b){
  b.addEventListener('click',function(){
    skillMode=b.dataset.mode;
    $$('.toggle button').forEach(function(x){x.classList.toggle('on',x===b);});
    paintSkills();
  });
});
if('IntersectionObserver' in window){
  var sObs=new IntersectionObserver(function(en){
    en.forEach(function(e){if(e.isIntersecting){skillsVisible=true;paintSkills();sObs.disconnect();}});
  },{threshold:.2});
  sObs.observe($('#skills'));
}else{skillsVisible=true;paintSkills();}
paintSkills();

var DAYS=7,DKEY='kozlov-ritm-demo-v1';
var HABITS=[
  {name:'Вёрстка 40 минут',color:'#22e0ff',days:[1,1,0,1,1,1,0]},
  {name:'JS-задача дня',color:'#b6ff3d',days:[1,0,1,1,1,0,1]},
  {name:'Коммит до 22:00',color:'#ff3d9a',days:[1,1,1,0,1,1,1]}
];
var demo=[];
function demoSeed(){demo=HABITS.map(function(h){return {name:h.name,color:h.color,days:h.days.map(function(v){return !!v;})};});}
function demoLoad(){
  try{
    var raw=localStorage.getItem(DKEY);
    if(!raw){demoSeed();return;}
    var d=JSON.parse(raw);
    if(!d||!Array.isArray(d.rows)||d.rows.length!==HABITS.length){demoSeed();return;}
    demo=d.rows.map(function(r,i){
      var days=[];for(var k=0;k<DAYS;k++)days.push(!!(r.days&&r.days[k]));
      return {name:HABITS[i].name,color:HABITS[i].color,days:days};
    });
  }catch(e){demoSeed();}
}
function demoSave(){try{localStorage.setItem(DKEY,JSON.stringify({rows:demo}));}catch(e){}}
function dayDate(i){var d=new Date();d.setHours(12,0,0,0);d.setDate(d.getDate()-(DAYS-1-i));return d;}
var WD=['вс','пн','вт','ср','чт','пт','сб'];
function runStreak(days){var s=0;for(var i=DAYS-1;i>=0;i--){if(days[i])s++;else break;}return s;}
var dgrid=$('#demoGrid'),demoUndo=null;
function demoRender(){
  dgrid.style.gridTemplateColumns='minmax(112px,1.2fr) repeat('+DAYS+',minmax(20px,1fr))';
  dgrid.innerHTML='';
  var corner=document.createElement('div');corner.className='dhead';corner.style.textAlign='left';corner.textContent='Ритуал';
  dgrid.appendChild(corner);
  for(var d=0;d<DAYS;d++){
    var h=document.createElement('div');
    h.className='dhead'+(d===DAYS-1?' today':'');
    h.textContent=WD[dayDate(d).getDay()];
    dgrid.appendChild(h);
  }
  demo.forEach(function(row,ri){
    var lab=document.createElement('div');lab.className='dlabel';
    var dot=document.createElement('span');dot.style.background=row.color;dot.style.color=row.color;
    var nm=document.createElement('em');nm.textContent=row.name;nm.title=row.name;
    lab.appendChild(dot);lab.appendChild(nm);dgrid.appendChild(lab);
    for(var k=0;k<DAYS;k++){
      var b=document.createElement('button');
      b.type='button';
      b.className='dcell'+(row.days[k]?' on':'')+(k===DAYS-1?' today-col':'');
      b.style.setProperty('--hc',row.color);
      b.dataset.r=ri;b.dataset.d=k;
      b.setAttribute('aria-pressed',row.days[k]?'true':'false');
      b.setAttribute('aria-label',row.name+' — '+dayDate(k).toLocaleDateString('ru-RU'));
      b.title=row.name+' · '+dayDate(k).toLocaleDateString('ru-RU');
      b.addEventListener('click',onDemoCell);
      dgrid.appendChild(b);
    }
  });
  demoStats();
}
function demoStats(){
  var total=0,streak=0;
  demo.forEach(function(r){
    r.days.forEach(function(v){if(v)total++;});
    var s=runStreak(r.days);if(s>streak)streak=s;
  });
  var max=demo.length*DAYS,pct=Math.round(total/max*100);
  $('#demoPct').textContent=pct+'%';
  $('#demoRing').style.strokeDashoffset=(213.6*(1-pct/100)).toFixed(1);
  $('#demoSub').textContent=total+' отметок из '+max;
  $('#demoStreak').textContent='серия '+streak+' дн';
}
function onDemoCell(e){
  var el=e.currentTarget,r=+el.dataset.r,d=+el.dataset.d;
  demo[r].days[d]=!demo[r].days[d];
  el.classList.toggle('on',demo[r].days[d]);
  el.setAttribute('aria-pressed',demo[r].days[d]?'true':'false');
  el.classList.remove('pop');void el.offsetWidth;el.classList.add('pop');
  demoSave();demoStats();
}
dgrid.addEventListener('keydown',function(e){
  var t=e.target;
  if(!t.classList||!t.classList.contains('dcell'))return;
  var r=+t.dataset.r,d=+t.dataset.d,nr=r,nd=d;
  if(e.key==='ArrowRight')nd=Math.min(DAYS-1,d+1);
  else if(e.key==='ArrowLeft')nd=Math.max(0,d-1);
  else if(e.key==='ArrowDown')nr=Math.min(demo.length-1,r+1);
  else if(e.key==='ArrowUp')nr=Math.max(0,r-1);
  else return;
  e.preventDefault();
  var n=dgrid.querySelector('.dcell[data-r="'+nr+'"][data-d="'+nd+'"]');
  if(n)n.focus();
});
$('#demoToday').addEventListener('click',function(){
  var n=0;
  demo.forEach(function(r){if(!r.days[DAYS-1]){r.days[DAYS-1]=true;n++;}});
  demoSave();demoRender();
  toast(n?('Отмечено сегодня: '+n+' из '+demo.length):'Сегодня уже всё отмечено','ok');
});
$('#demoRandom').addEventListener('click',function(){
  demoUndo=JSON.parse(JSON.stringify(demo));
  demo.forEach(function(r){for(var i=0;i<DAYS;i++)r.days[i]=Math.random()>0.32;});
  demoSave();demoRender();
  toast('Загружены данные команды за неделю','ok',{label:'Вернуть мои',fn:function(){
    if(demoUndo){demo=demoUndo;demoUndo=null;demoSave();demoRender();toast('Ваши отметки восстановлены','ok');}
  }});
});
$('#demoReset').addEventListener('click',function(){
  demoUndo=JSON.parse(JSON.stringify(demo));
  demo.forEach(function(r){for(var i=0;i<DAYS;i++)r.days[i]=false;});
  demoSave();demoRender();
  toast('Неделя очищена','warn',{label:'Отменить',fn:function(){
    if(demoUndo){demo=demoUndo;demoUndo=null;demoSave();demoRender();toast('Отметки возвращены','ok');}
  }});
});
demoLoad();demoRender();

var TICK='<svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="3" stroke-linecap="round"><path d="M20 6L9 17l-5-5"/></svg>';
var TABS={
  task:{h:'Зачем вообще этот проект',p:'Мы четверо учились и постоянно бросали начатое на третий день. Хотелось видеть не мотивацию, а факт: сделал сегодня или нет.',
    li:['Одна доска на всю команду: кто держит ритм, а кому нужна поддержка','Отметка в один клик, без регистрации и лишних экранов','Серия дней как главная метрика — её видно сразу','Работает офлайн: всё хранится в браузере']},
  role:{h:'Что именно сделал я',p:'Весь фронтенд проекта — от пустого файла до выложенной сборки. Дизайн делал Данил, данные и схему хранения — Ефрем.',
    li:['Свёрстал 12 экранов и адаптировал их под телефоны от 320px','Написал логику сетки недели, подсчёт серий и прогресса','Сделал сохранение состояния в localStorage и восстановление после перезагрузки','Починил 37 багов из чек-листа Артёма и собрал релиз на GitHub Pages']},
  stack:{h:'На чём написано',p:'Никаких тяжёлых зависимостей: чистый стек, чтобы понимать каждую строчку. React — следующий шаг, уже переписываю.',
    li:['HTML5 и семантическая разметка','CSS: Grid для сетки недели, Flexbox для панелей, переменные для темы','JavaScript ES6: модули, массивы, события, localStorage','Git и GitHub Pages: ветки под задачи, ревью, деплой']},
  result:{h:'Чем всё закончилось',p:'Через шесть недель после старта у нас был работающий продукт, которым пользовались не только мы. Это мой единственный завершённый проект — и я показываю его целиком.',
    li:['1 релиз, 12 экранов, 4 человека в команде','Первые 18 пользователей вне учебного чата','Средняя серия по команде — 9 дней на второй неделе','Главный вывод: доведённая маленькая задача лучше десяти начатых']}
};
var tabPanel=$('#tabPanel');
function showTab(key){
  var t=TABS[key];
  tabPanel.innerHTML='<h4>'+t.h+'</h4><p>'+t.p+'</p><ul>'+t.li.map(function(x){return '<li>'+TICK+'<span>'+x+'</span></li>';}).join('')+'</ul>';
  if(tabPanel.animate){tabPanel.animate([{opacity:0,transform:'translateY(10px)'},{opacity:1,transform:'none'}],{duration:320,easing:'cubic-bezier(.2,.8,.2,1)'});}
}
$$('.tabs button').forEach(function(b){
  b.addEventListener('click',function(){
    $$('.tabs button').forEach(function(x){x.classList.toggle('on',x===b);x.setAttribute('aria-selected',x===b?'true':'false');});
    showTab(b.dataset.tab);
  });
});
showTab('task');

var modalRoot=$('#modalRoot'),modalBody=$('#modalBody'),modalCard=$('#modalCard'),lastFocus=null;
function openModal(html,label){
  lastFocus=document.activeElement;
  modalBody.innerHTML=html;
  modalRoot.hidden=false;
  document.body.classList.add('lock');
  if(label)modalCard.setAttribute('aria-label',label);
  var f=modalBody.querySelector('button,input,textarea,a[href]');
  if(f)setTimeout(function(){f.focus();},60);
}
function closeModal(){
  modalRoot.hidden=true;modalBody.innerHTML='';
  document.body.classList.remove('lock');
  if(lastFocus&&lastFocus.focus)lastFocus.focus();
}
$$('[data-close]').forEach(function(el){el.addEventListener('click',closeModal);});
document.addEventListener('keydown',function(e){
  if(e.key==='Escape'){
    if(!modalRoot.hidden)closeModal();
    if(mmenu.classList.contains('open'))setMenu(false);
  }
  if(e.key==='Tab'&&!modalRoot.hidden){
    var f=$$('a[href],button:not([disabled]),input,select,textarea',modalCard).filter(function(el){return el.offsetParent!==null;});
    if(!f.length)return;
    var first=f[0],last=f[f.length-1];
    if(e.shiftKey&&document.activeElement===first){e.preventDefault();last.focus();}
    else if(!e.shiftKey&&document.activeElement===last){e.preventDefault();first.focus();}
  }
});
var CODE_RAW=[
'// ritm / streak.js — подсчёт серии дней (мой код из релиза)',
'export function streak(days) {',
'  let run = 0;',
'  for (let i = days.length - 1; i >= 0; i--) {',
'    if (!days[i]) break;   // первый пропуск обрывает серию',
'    run += 1;',
'  }',
'  return run;',
'}',
'',
'export function weekProgress(rows) {',
'  const done = rows.reduce((sum, r) => sum + r.days.filter(Boolean).length, 0);',
'  const total = rows.length * 7;',
'  return Math.round((done / total) * 100);',
'}'
].join('\n');
var CODE_HTML=
'<span class="c">// ritm / streak.js — подсчёт серии дней (мой код из релиза)</span>\n'+
'<span class="k">export function</span> <span class="f">streak</span>(days) {\n'+
'  <span class="k">let</span> run = <span class="n">0</span>;\n'+
'  <span class="k">for</span> (<span class="k">let</span> i = days.length - <span class="n">1</span>; i &gt;= <span class="n">0</span>; i--) {\n'+
'    <span class="k">if</span> (!days[i]) <span class="k">break</span>;   <span class="c">// первый пропуск обрывает серию</span>\n'+
'    run += <span class="n">1</span>;\n'+
'  }\n'+
'  <span class="k">return</span> run;\n'+
'}\n\n'+
'<span class="k">export function</span> <span class="f">weekProgress</span>(rows) {\n'+
'  <span class="k">const</span> done = rows.<span class="f">reduce</span>((sum, r) =&gt; sum + r.days.<span class="f">filter</span>(Boolean).length, <span class="n">0</span>);\n'+
'  <span class="k">const</span> total = rows.length * <span class="n">7</span>;\n'+
'  <span class="k">return</span> Math.<span class="f">round</span>((done / total) * <span class="n">100</span>);\n'+
'}';
function copyText(text,okMsg){
  if(navigator.clipboard&&navigator.clipboard.writeText){
    navigator.clipboard.writeText(text).then(function(){toast(okMsg,'ok');},function(){fallbackCopy(text,okMsg);});
  }else{fallbackCopy(text,okMsg);}
}
function fallbackCopy(text,okMsg){
  var ta=document.createElement('textarea');
  ta.value=text;ta.setAttribute('readonly','');
  ta.style.position='fixed';ta.style.top='-1000px';
  document.body.appendChild(ta);ta.select();
  var ok=false;
  try{ok=document.execCommand('copy');}catch(e){ok=false;}
  document.body.removeChild(ta);
  toast(ok?okMsg:'Не удалось скопировать — выделите текст вручную',ok?'ok':'warn');
}
$('#codeBtn').addEventListener('click',function(){
  openModal('<h3 id="mTitle">Фрагмент из проекта «Ритм»</h3>'+
    '<p class="m-sub">Реальная функция из релиза: считает серию дней и прогресс недели. Так я пишу сейчас — коротко, понятно, с комментариями по делу.</p>'+
    '<div class="code-box"><div class="code-bar"><span>streak.js · JavaScript</span><button type="button" id="copyCode">Скопировать</button></div>'+
    '<pre><code>'+CODE_HTML+'</code></pre></div>'+
    '<div style="display:flex;gap:12px;flex-wrap:wrap;margin-top:20px">'+
      '<a class="btn btn-primary" href="https://github.com/nikita-kozlov-dev" target="_blank" rel="noopener">Открыть GitHub</a>'+
      '<button class="btn btn-ghost" type="button" data-close>Закрыть</button>'+
    '</div>','Код проекта');
  $('#copyCode').addEventListener('click',function(){copyText(CODE_RAW,'Код скопирован в буфер обмена');});
  $$('#modalBody [data-close]').forEach(function(el){el.addEventListener('click',closeModal);});
});

function downloadCV(){
  var cv='<!DOCTYPE html><html lang="ru"><head><meta charset="utf-8"><title>Козлов Никита — резюме</title>'+
  '<style>body{font-family:Georgia,serif;max-width:760px;margin:40px auto;padding:0 24px;color:#16203a;line-height:1.6}'+
  'h1{font-size:30px;margin:0 0 4px}h2{font-size:15px;text-transform:uppercase;letter-spacing:.12em;color:#1668f0;margin:28px 0 10px;border-bottom:1px solid #d8e2f5;padding-bottom:6px}'+
  '.role{color:#1668f0;font-weight:bold}.nums{display:flex;gap:26px;margin:18px 0;flex-wrap:wrap}.nums div b{display:block;font-size:24px}'+
  'ul{padding-left:20px}li{margin:5px 0}.muted{color:#5a6a8a;font-size:14px}@media print{body{margin:0}}</style></head><body>'+
  '<h1>Козлов Никита</h1><div class="role">Frontend-разработчик (junior / стажёр)</div>'+
  '<div class="muted">nikita.kozlov.dev@gmail.com · Telegram @nikita_kozlov_dev · github.com/nikita-kozlov-dev</div>'+
  '<div class="nums"><div><b>3</b>месяца опыта</div><div><b>4</b>человека в команде</div><div><b>1</b>законченный проект</div><div><b>6</b>недель до релиза</div></div>'+
  '<h2>О себе</h2><p>Начал веб-разработку три месяца назад. Отвечал за весь фронтенд командного проекта «Ритм»: вёрстка, логика интерфейса, адаптив, состояние и деплой. Ищу стажировку или junior-позицию с код-ревью и живыми задачами.</p>'+
  '<h2>Проект — РИТМ, командный трекер привычек</h2><ul>'+
  '<li>12 экранов, адаптив от 320px, работа без бэкенда и регистрации</li>'+
  '<li>Сетка недели, подсчёт серий и прогресса, сохранение в localStorage</li>'+
  '<li>Исправлено 37 багов по чек-листу QA, релиз на GitHub Pages</li>'+
  '<li>Команда из 4 человек: фронтенд (я), дизайн, данные, QA</li></ul>'+
  '<h2>Навыки</h2><ul><li>HTML5, семантика, доступная разметка</li><li>CSS3: Flexbox, Grid, адаптив, анимации, переменные</li>'+
  '<li>JavaScript ES6: DOM, события, массивы, fetch, localStorage</li><li>Git и GitHub: ветки, pull request, ревью, GitHub Pages</li>'+
  '<li>Figma: чтение макетов; DevTools: отладка</li><li>Учу: React, TypeScript, Vite</li></ul>'+
  '<h2>Путь</h2><ul><li>Месяц 1 — HTML/CSS, четыре учебных лендинга</li><li>Месяц 2 — JavaScript, сбор команды, старт проекта</li>'+
  '<li>Месяц 3 — сборка, багфиксы, релиз и первые пользователи</li></ul>'+
  '<h2>Что ищу</h2><p>Стажировка или junior frontend: удалённо или гибрид. Готов к тестовому заданию — небольшой лендинг или компонент за 2–3 дня.</p>'+
  '<p class="muted">Резюме сформировано со страницы портфолио. Печать: Ctrl/Cmd + P.</p></body></html>';
  var blob=new Blob([cv],{type:'text/html;charset=utf-8'});
  var url=URL.createObjectURL(blob);
  var a=document.createElement('a');a.href=url;a.download='kozlov-nikita-cv.html';a.click();
  setTimeout(function(){URL.revokeObjectURL(url);},1500);
  toast('Резюме скачано — откройте файл и печатайте','ok');
}
$('#cvBtn').addEventListener('click',downloadCV);
$('#cvBtn3').addEventListener('click',downloadCV);

$('#year').textContent=new Date().getFullYear();

var dock=$('#dock'),dockToggle=$('#dockToggle');
var dockState=localStorage.getItem('dock-state')==='expanded';
if(dockState)dock.classList.add('expanded');
dockToggle.addEventListener('click',function(){
  var expanding=!dock.classList.contains('expanded');
  dock.classList.toggle('expanded',expanding);
  dockToggle.setAttribute('aria-label',expanding?'Свернуть настройки фона':'Развернуть настройки фона');
  dockToggle.setAttribute('title',expanding?'Свернуть':'Настройки фона');
  try{localStorage.setItem('dock-state',expanding?'expanded':'collapsed');}catch(e){}
  if(expanding)toast('Настройки фона развёрнуты');else toast('Настройки фона свёрнуты');
});
})();