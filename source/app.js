'use strict';
const EXPORT_COMP={threshold:-12,knee:12,ratio:6,attack:.004,release:.18};
const $=id=>document.getElementById(id), KE='conductor-stage-v1', groups=['Plucked','Strings','Winds','Voices','Percussion'];
const library={harp:['Harp','Plucked','arp'],piano:['Piano','Plucked','arp'],cello:['Low Strings','Strings','pad'],violin:['Violins','Strings','pad'],flute:['Flute','Winds','melody'],horn:['French Horn','Winds','hits'],choir:['Choir','Voices','pad'],glass:['Glass Bells','Percussion','spark'],heart:['Heartbeat Drums','Percussion','heart'],timp:['Timpani','Percussion','hits'],bass:['Sub Bass','Strings','bass']};
const patterns={arp:'Arpeggio',pad:'Sustain',melody:'Melody',spark:'Sparse hits',hits:'Accents',heart:'Lub-dub',bass:'Bass pulse'};
const samples=new Map(), gid=()=>Math.random().toString(36).slice(2,10);
const seed=()=>({tempo:70, tracks:['harp','glass','cello','heart'].map((id,i)=>({id,kind:id,name:library[id][0],group:library[id][1],volume:[60,51,64,83][i],mute:false})),scenes:[
{id:'open',name:'Opening',bars:4,text:'Dm(add9) - Bbmaj7 - F - Csus4',lanes:{harp:[true,'arp',83,0],glass:[true,'spark',64,0]}},
{id:'build',name:'Build',bars:4,text:'Gm - Bbmaj7 - Dm - Csus4',lanes:{harp:[true,'arp',73,0],glass:[true,'spark',54,0],cello:[true,'pad',90,0]}},
{id:'impact',name:'Impact',bars:4,text:'Dm - Bb - F - C',lanes:{cello:[true,'pad',81,0],heart:[true,'heart',97,0],glass:[true,'spark',44,0]}}
]});
function restore(){try{const d=JSON.parse(localStorage.getItem(KE));if(!d||!d.scenes.length)return seed();d.tracks=d.tracks.filter(t=>t.kind!=='sample');return d;}catch{return seed();}}
let documentData=restore(), editId=documentData.scenes[0].id, currentId=editId, active=null, ctx=null, starting=false, dragging=null;
const by=id=>documentData.scenes.find(x=>x.id===id), bound=(x,l,h)=>Math.max(l,Math.min(h,x));
function save(){try{localStorage.setItem(KE,JSON.stringify(documentData));}catch{}}
function status(t){$('status').textContent=t;}
function elem(tag,text,attrs={}){const e=document.createElement(tag);if(text!==undefined)e.textContent=text;for(const [k,v] of Object.entries(attrs)){if(k==='class')e.className=v;else e.setAttribute(k,v);}return e;}
function options(items,value,label){const e=elem('select',undefined,{'aria-label':label});for(const [v,name] of items)e.add(new Option(name,v));e.value=value;return e;}
function button(label,fn,opts={}){const b=elem('button',label,{type:'button',...opts});b.onclick=fn;return b;}
function slider(value,label,fn){const e=elem('input',undefined,{type:'range',min:0,max:100,value,'aria-label':label,title:label});e.oninput=()=>fn(+e.value);return e;}
function field(label,e){const l=elem('label',label);l.append(e);return l;}
function defaultPat(t){return library[t.kind]?.[2]||'hits';}
function lane(s,t){return s.lanes[t.id]||(s.lanes[t.id]=[false,defaultPat(t),85,0]);}

const instrumentArt={
 harp:'<path d="M6 27h19M8 26 12 7c2-7 6-3 8 0l5 18H8M10 19h13M13 10v15m3-15v15m3-11v11m3-7v7"/>',
 piano:'<path d="M4 14V9c3-6 11-7 17-4l7 4v8H4m0 0v5h24v-5M8 22v5m16-5v5M8 17v5m4-5v5m4-5v5m4-5v5m4-5v5"/>',
 cello:'<path d="M16 3v16m-2-15h4m-3 5c-5-1-6 4-4 7-6 5-3 11 5 11s11-6 5-11c2-3 1-8-4-7m-4 12h6m-3 6v3m10-22v17"/>',
 violin:'<path d="m23 4 5 5m-3-7 5 5m-7 1-9 9m3-7c-4-2-7 1-6 5-6 0-9 5-5 9 4 4 9 1 9-5 4 1 7-2 5-6m-8 7-3 3m14-8 6 6m-9 2 8-8"/>',
 flute:'<path d="m4 23 20-17 4 4L8 27zm17-14 4 4M8 24l2 2"/><circle cx="13" cy="19" r=".8"/><circle cx="17" cy="16" r=".8"/><circle cx="20" cy="13" r=".8"/>',
 horn:'<path d="M9 7H4m3 0v10c0 5 4 8 9 8 5 0 8-4 8-8s-3-7-7-7-6 3-6 6 2 5 5 5 5-3 4-5m2-4 6-6v9l-5 1"/>',
 choir:'<circle cx="16" cy="9" r="3.2"/><circle cx="7" cy="12" r="2.5"/><circle cx="25" cy="12" r="2.5"/><path d="M10 26v-5a6 6 0 0 1 12 0v5zM8 17a4.5 4.5 0 0 0-6 4v3h5m17-7a4.5 4.5 0 0 1 6 4v3h-5"/>',
 glass:'<path d="M16 4v3m0 0a6 6 0 0 0-6 6c0 5-2 6-4 8h20c-2-2-4-3-4-8a6 6 0 0 0-6-6zm-3 17a3 3 0 0 0 6 0M4 6v6m-3-3h6m21-6v6m-3-3h6"/>',
 heart:'<ellipse cx="13" cy="12" rx="9" ry="4"/><path d="M4 12v10c0 5 18 5 18 0V12M6 16l5 7 5-6 4 5m2-8c4-1 7-1 7 2v7c0 3-6 4-9 3M8 9l8-6m3 7 7-6"/>',
 timp:'<ellipse cx="16" cy="10" rx="11" ry="4"/><path d="M5 10c0 8 4 13 11 13s11-5 11-13M12 23l-3 6m11-6 3 6m-8-14v6m-6-6 2 4m12-4-2 4"/>',
 bass:'<rect x="5" y="3" width="22" height="26" rx="3"/><circle cx="16" cy="19" r="6"/><circle cx="16" cy="19" r="2.5"/><path d="M14 8h4"/>',
 sample:'<path d="M2 16h4l2-6 3 12 3-16 3 20 3-15 3 10 2-5h5"/>'
};
function instrumentIcon(kind){
 const svg=document.createElementNS('http://www.w3.org/2000/svg','svg');
 for(const [k,v] of Object.entries({viewBox:'0 0 32 32','aria-hidden':'true',focusable:'false',class:'instrument-icon',fill:'none',stroke:'currentColor','stroke-width':'1.55','stroke-linecap':'round','stroke-linejoin':'round'}))svg.setAttribute(k,v);
 svg.innerHTML=instrumentArt[kind]||instrumentArt.sample;
 return svg;
}


const svgNS='http://www.w3.org/2000/svg';
function mapNode(tag,attrs={},value){
 const el=document.createElementNS(svgNS,tag);
 for(const [k,v] of Object.entries(attrs))el.setAttribute(k,v);
 if(value!==undefined)el.textContent=value;
 return el;
}
function drawStageMap(){
 const root=$('stageMap');
 const svg=mapNode('svg',{viewBox:'0 0 480 319',width:480,height:319,role:'img','aria-label':'Orchestra stage seating chart'});
 svg.append(mapNode('title',{},'Conductor Stage: seating chart'));
 const desc=documentData.tracks.map(t=>t.name+' in '+t.group).join(', ');
 svg.append(mapNode('desc',{},desc+'. The conductor is at the front, nearest the audience.'));
 svg.append(mapNode('rect',{width:480,height:319,fill:'#181522'}));
 svg.append(mapNode('path',{d:'M22 154C22 28 125 12 240 12s218 16 218 142L442 227Q350 266 240 266T38 227Z',fill:'#2e2334',stroke:'#a78376','stroke-width':1.5}));
 for(const [path,opacity] of [['M45 142Q240 73 435 142',.36],['M44 211Q240 145 436 211',.38],['M43 239Q240 190 437 239',.52]])svg.append(mapNode('path',{d:path,fill:'none',stroke:'#ac7c87','stroke-width':1,opacity}));
 const zones=[
  ['Percussion',240,28,204,'#93e5ce'],['Winds',126,94,184,'#a5dbff'],['Voices',354,94,184,'#cfc1ff'],
  ['Plucked',126,161,184,'#f7c580'],['Strings',354,161,184,'#ffc0cf']
 ];
 const label=(x,y,t,opts={})=>mapNode('text',{x,y,fill:'#fbf4ea','text-anchor':'middle','font-family':'system-ui,sans-serif','font-size':15,...opts},t);
 const selected=by(currentId);
 for(const [group,cx,y,w,color] of zones){
  const tracks=documentData.tracks.filter(t=>t.group===group), cols=Math.min(8,tracks.length);
  const row2=tracks.length>8;
  svg.append(mapNode('rect',{x:cx-w/2,y:y-6,width:w,height:row2?69:55,rx:9,fill:'#1d1928',stroke:'#685367','stroke-width':.8}));
  svg.append(label(cx,y+11,group,{fill:color,'font-weight':720}));
  if(!cols){svg.append(label(cx,y+34,'Empty seat',{fill:'#bcafc1','font-size':11}));continue;}
  for(let i=0;i<tracks.length;i++){
   const track=tracks[i], row=Math.floor(i/8), count=row?tracks.length-8:cols, at=i%8;
   const step=count<=3?Math.min(60,w/(count+1)):Math.min(31,(w-8)/count);
   const x=cx+(at-(count-1)/2)*step;
   const showName=count<=3&&!row2, yy=y+24+row*21, sz=row2||cols>5?18:22;
   const playing=!!active&&!track.mute&&!!selected?.lanes[track.id]?.[0]&&track.volume>0&&selected.lanes[track.id][2]>0;
   const item=mapNode('g',{'data-instrument':track.name,opacity:track.mute?.52:1});
   item.append(mapNode('title',{},track.name+(track.mute?' (muted)':playing?' (playing)':'')));
   if(playing)item.append(mapNode('circle',{cx:x,cy:yy+sz/2-1,r:sz*.61,fill:'#493a47',stroke:color,'stroke-width':.8}));
   const ico=instrumentIcon(track.kind);ico.removeAttribute('class');ico.setAttribute('x',x-sz/2);ico.setAttribute('y',yy);ico.setAttribute('width',sz);ico.setAttribute('height',sz);ico.setAttribute('stroke',color);
   item.append(ico);
   if(showName){const name=track.name.length>11?track.name.slice(0,10)+'…':track.name;ico.setAttribute('y',yy-4);item.append(label(x,yy+25,name,{'font-size':9.5,fill:'#ddd0e0'}));}
   svg.append(item);
  }
 }
 svg.append(mapNode('circle',{cx:240,cy:247,r:17,fill:'#503746',stroke:'#f7c580','stroke-width':1.2}));
 svg.append(mapNode('circle',{cx:240,cy:242,r:3.3,fill:'#f7c580'}));
 svg.append(mapNode('path',{d:'M240 246v9m-9-6 9-2 7 3m-7 5-4 5m4-5 5 5m2-10 7-12',fill:'none',stroke:'#f7c580','stroke-width':1.5,'stroke-linecap':'round'}));
 svg.append(label(240,279,'CONDUCTOR',{'font-size':11,'letter-spacing':1.6,fill:'#f7c580','font-weight':700}));
 svg.append(label(240,304,'A U D I E N C E',{'font-size':11,fill:'#b6a6bf'}));
 root.replaceChildren(svg);
}
async function saveStagePng(){
 const btn=$('stagePng'),svg=$('stageMap').querySelector('svg');if(!svg)return;
 btn.disabled=true;
 const src=URL.createObjectURL(new Blob([new XMLSerializer().serializeToString(svg)],{type:'image/svg+xml;charset=utf-8'}));
 try{
  const img=new Image();
  await new Promise((resolve,reject)=>{img.onload=resolve;img.onerror=reject;img.src=src;});
  const c=document.createElement('canvas');c.width=1440;c.height=957;c.getContext('2d').drawImage(img,0,0,c.width,c.height);
  const blob=await new Promise(resolve=>c.toBlob(resolve,'image/png'));if(!blob)throw Error('Could not create image');
  const url=URL.createObjectURL(blob),a=elem('a',undefined,{href:url,download:'orchestra-stage.png'});
  document.body.append(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(url),60000);status('Stage PNG ready. Check Downloads or the share sheet.');
 }catch{status('Could not save the stage picture in this browser.');}
 finally{URL.revokeObjectURL(src);btn.disabled=false;}
}

function stage(){
 drawStageMap();
 const root=$('stage');root.replaceChildren();
 groups.forEach(group=>{
  const wrap=elem('section',undefined,{class:'group','aria-label':group});wrap.append(elem('h3',group));
  for(const t of documentData.tracks.filter(t=>t.group===group)){
   const row=elem('div',undefined,{class:'seat'+(t.mute?' inaudible':''),draggable:'true'});row.ondragstart=e=>{dragging=t.id;e.dataTransfer.setData('text/plain',t.id);};row.ondragend=()=>{dragging=null;};
   const select=options(groups.map(x=>[x,x]),t.group,'Section for '+t.name);
   select.onchange=()=>{t.group=select.value;save();stage();};
   const vol=slider(t.volume,'Stage volume for '+t.name,n=>{t.volume=n;save();});
   const mute=button(t.mute?'On':'Mute',()=>{t.mute=!t.mute;save();stage();},{class:'tiny'+(t.mute?' muted':''),'aria-label':(t.mute?'Unmute ':'Mute ')+t.name});
   const del=button('×',()=>{documentData.tracks=documentData.tracks.filter(x=>x.id!==t.id);for(const s of documentData.scenes)delete s.lanes[t.id];samples.delete(t.id);draw();save();},{class:'tiny','aria-label':'Remove '+t.name});
   const player=elem('div',undefined,{class:'player-label'});player.append(instrumentIcon(t.kind),elem('strong',t.name));row.append(player,select,vol,mute,del);wrap.append(row);
  }
  if(!wrap.querySelector('.seat'))wrap.append(elem('small','Drop an instrument here'));
  wrap.ondragover=e=>{if(dragging)e.preventDefault();};
  wrap.ondrop=e=>{e.preventDefault();const t=documentData.tracks.find(x=>x.id===dragging);if(t){t.group=group;save();stage();}dragging=null;};
  root.append(wrap);
 });
}
function timeline(){
 const root=$('scenes');root.replaceChildren();const q=active?.pending||active?.changes.at(-1)?.id;
 for(const s of documentData.scenes){
  const live=s.id===currentId, queued=q===s.id&&q!==currentId;
  const b=button(s.name,()=>{editId=s.id;timeline();editor();},{'aria-pressed':String(s.id===editId),class:(live?'liveScene':'')+(queued?' queued':'')});
  b.append(elem('small',live?(active?'Playing':'Ready'):queued?'Queued':s.bars+' bars'));root.append(b);
 }
}
function editor(){
 const e=$('editor');e.replaceChildren();const s=by(editId);if(!s)return;
 const fs=elem('div',undefined,{class:'fields'}), name=elem('input',undefined,{type:'text',maxlength:34,value:s.name,'aria-label':'Scene name'}), bars=elem('input',undefined,{type:'number',min:1,max:16,value:s.bars,'aria-label':'Bars in scene'}), harmony=elem('input',undefined,{type:'text',maxlength:180,value:s.text,'aria-label':'Scene chords',spellcheck:'false'});
 name.onchange=()=>{s.name=name.value.trim()||s.name;name.value=s.name;save();timeline();info();};
 bars.onchange=()=>{s.bars=bound(+bars.value||4,1,16);bars.value=s.bars;save();timeline();};
 harmony.onchange=()=>{try{parse(harmony.value);s.text=harmony.value.trim();save();status('');}catch(err){status(err.message);harmony.value=s.text;}};
 const hf=field('Chords (one per bar)',harmony);hf.className='wide';
 fs.append(field('Scene name',name),field('Bars',bars),hf);
 const actions=elem('div',undefined,{class:'edit-actions'});
 actions.append(button('Cue This Scene',()=>cue(s.id)));
 const idx=documentData.scenes.indexOf(s);
 for(const [d,label] of [[-1,'Move earlier'],[1,'Move later']]){const b=button(label,()=>{const a=documentData.scenes;[a[idx],a[idx+d]]=[a[idx+d],a[idx]];timeline();editor();save();});b.disabled=!documentData.scenes[idx+d];actions.append(b);}
 const remove=button('Delete scene',()=>{documentData.scenes=documentData.scenes.filter(x=>x.id!==s.id);editId=documentData.scenes[Math.max(0,idx-1)].id;if(active&&(currentId===s.id||active.scene===s.id))stop();if(currentId===s.id)currentId=editId;if(active?.pending===s.id)active.pending=null;save();draw();});remove.disabled=documentData.scenes.length<2;actions.append(remove);
 e.append(fs,actions,elem('h3','Parts in '+s.name),elem('div','Enable an instrument, choose its pattern, and set its scene level.',{class:'lanes-label'}));
 for(const t of documentData.tracks){
  const l=lane(s,t), row=elem('div',undefined,{class:'lane'+(l[0]?'':' off')});
  const enable=elem('input',undefined,{type:'checkbox','aria-label':t.name+' plays in '+s.name});enable.checked=l[0];enable.onchange=()=>{l[0]=enable.checked;row.classList.toggle('off',!l[0]);save();drawStageMap();};
  const select=options(Object.entries(patterns),l[1],t.name+' pattern');select.onchange=()=>{l[1]=select.value;save();};
  const vol=slider(l[2],t.name+' scene level',n=>{l[2]=n;save();});
  const oct=options([[-1,'−8va'],[0,'0'],[1,'+8va']],l[3],t.name+' octave');oct.onchange=()=>{l[3]=+oct.value;save();};
  const lab=field('',enable);lab.title='Play '+t.name+' in this scene';row.append(elem('strong',t.name),select,vol,oct);row.firstChild.prepend(lab);lab.style.display='inline-flex';lab.style.verticalAlign='middle';lab.style.marginRight='4px';row.firstChild.style.display='block';e.append(row);
 }
}
function info(){
 drawStageMap();
 const s=by(currentId);$('liveName').textContent=s?.name||'Opening';
 const q=active?.pending||active?.changes.at(-1)?.id;
 $('cueState').textContent=q&&q!==currentId?'Queued: '+(by(q)?.name||'next scene')+' · enters on beat one.':active?($('auto').checked?'Auto-advance is on. Cue Next can skip ahead.':'Looping this scene. Cue Next brings in the next one on beat one.'):'Press Play to start. Cue Next changes scenes at beat one.';
 $('cue').disabled=documentData.scenes.length<2;
}
function draw(){stage();timeline();editor();info();}
function addTrack(kind,name){
 if(documentData.tracks.length>=16){status('This version supports up to 16 instruments on the stage.');return null;}
 const t={id:gid(),kind,name:name||library[kind][0],group:library[kind]?.[1]||'Percussion',volume:70,mute:false};
 documentData.tracks.push(t);lane(by(editId),t)[0]=true;save();draw();return t;
}
const semis={C:0,D:2,E:4,F:5,G:7,A:9,B:11};
const chords={'':[0,4,7],maj:[0,4,7],m:[0,3,7],min:[0,3,7],7:[0,4,7,10],maj7:[0,4,7,11],m7:[0,3,7,10],9:[0,4,7,10,14],m9:[0,3,7,10,14],maj9:[0,4,7,11,14],add9:[0,4,7,14],madd9:[0,3,7,14],sus2:[0,2,7],sus4:[0,5,7],6:[0,4,7,9],m6:[0,3,7,9],dim:[0,3,6],aug:[0,4,8],m7b5:[0,3,6,10]};
function parse(input){
 const list=input.trim().split(/[\s,|→–—-]+/).filter(Boolean);
 if(!list.length||list.length>16)throw Error('Use 1 to 16 chords, for example Dm - Bbmaj7 - F - Csus4.');
 return list.map(str=>{
  const m=str.replaceAll('♭','b').replaceAll('♯','#').replace(/[()]/g,'').match(/^([a-gA-G])([b#]?)(.*)$/), q=m&&m[3].replace(/^M(?=\d)/,'maj').toLowerCase();
  if(!m||!Object.hasOwn(chords,q))throw Error('Chord not recognized: '+str+'. Try Dm, Bbmaj7, Dm(add9), or Csus4.');
  const root=(semis[m[1].toUpperCase()]+(m[2]==='#'?1:m[2]==='b'?-1:0)+12)%12;
  return chords[q].map(n=>48+root+n);
 });
}
function master(c){const b=c.createGain();b.gain.value=.88;if(isOffline(c)){b.connect(c.destination);return b;}const k=c.createDynamicsCompressor();k.threshold.value=EXPORT_COMP.threshold;k.knee.value=EXPORT_COMP.knee;k.ratio.value=EXPORT_COMP.ratio;k.attack.value=EXPORT_COMP.attack;k.release.value=EXPORT_COMP.release;b.connect(k).connect(c.destination);return b;}
const midi=n=>440*2**((n-69)/12);
function wave(c,out,time,duration,frequency,amplitude,type='sine',attack=.015,detune=0){
 if(amplitude<.0002)return;
 const o=osc(c),g=c.createGain(),d=Math.max(.06,duration);
 o.type=type;o.frequency.value=Math.max(24,frequency);o.detune.value=detune;
 g.gain.setValueAtTime(.0001,time);g.gain.exponentialRampToValueAtTime(Math.max(.0002,amplitude),time+Math.min(attack,d*.4));
 g.gain.exponentialRampToValueAtTime(.0001,time+d);o.connect(g).connect(out);o.start(time);o.stop(time+d+.01);
}
function drum(c,out,t,v,second=false,timp=false){
 const length=timp?.48:second?.37:.55, accents=second?.56:1;
 for(const [kind,f0,f1,a,len] of [['sine',timp?132:124,timp?67:36,.88,length],['triangle',159,timp?82:55,.29,length*.78],['sine',290,101,.13,.14]]){
  const o=osc(c),g=c.createGain();o.type=kind;
  o.frequency.setValueAtTime(f0,t);o.frequency.exponentialRampToValueAtTime(f1,t+.08);
  g.gain.setValueAtTime(.0001,t);g.gain.exponentialRampToValueAtTime(Math.max(.0002,v*a*accents),t+.014);
  g.gain.exponentialRampToValueAtTime(.0001,t+len);o.connect(g).connect(out);o.start(t);o.stop(t+len+.008);
 }
}
function voice(c,out,t,d,n,v,k){
 const f=midi(n);
 if(k==='heart'||k==='timp'){drum(c,out,t,v,false,k==='timp');return;}
 if(k==='sample'){
  return;
 }
 const all={
  harp:[[1,1,'triangle',.004,0],[2,.16,'sine',.003,1],[3,.10,'sine',.003,-2]],
  piano:[[1,1,'triangle',.006,0],[2,.33,'sine',.009,2],[3,.15,'sine',.008,-3]],
  glass:[[1,.9,'sine',.004,0],[2.76,.22,'sine',.004,3],[4.05,.11,'sine',.005,-2]],
  cello:[[1,.82,'triangle',.17,-4],[1,.32,'triangle',.21,5],[2,.23,'sine',.19,0]],
  violin:[[1,.72,'triangle',.16,-5],[1,.42,'triangle',.21,6],[3,.13,'sine',.14,0]],
  flute:[[1,1,'sine',.085,0],[2,.13,'sine',.095,1]],
  horn:[[1,.85,'triangle',.09,0],[2,.28,'sine',.11,-2],[3,.20,'sine',.13,4]],
  choir:[[1,.86,'sine',.22,0],[2,.28,'triangle',.25,3],[3,.17,'sine',.21,-6]],
  bass:[[1,1,'sine',.024,0],[2,.17,'triangle',.03,1]]
 };
 for(const [m,a,w,att,det] of all[k]||all.harp)wave(c,out,t,d,f*m,v*a,w,att,det);
}
function sample(c,out,buffer,t,d,v){
 if(!buffer)return;
 const src=c.createBufferSource(),g=c.createGain();src.buffer=buffer;
 const len=Math.min(buffer.duration,Math.max(.05,d));
 g.gain.setValueAtTime(.0001,t);g.gain.linearRampToValueAtTime(v,t+Math.min(.009,len*.25));
 g.gain.setValueAtTime(v,t+len*.82);g.gain.linearRampToValueAtTime(0,t+len);
 src.connect(g).connect(out);src.start(t,0,len);
}
function events(c,out,s,beat,t,dt,tracks,buffers){
 const bar=Math.floor(beat/4), b=beat%4, progression=parse(s.text), n=progression[bar%progression.length];
 for(const tr of tracks){
  const l=s.lanes[tr.id];if(!l?.[0]||tr.mute||!tr.volume||!l[2])continue;
  const k=tr.kind, scale=tr.volume/100*l[2]/100, v=scale*(k==='heart'?.85:k==='sample'?.55:k==='timp'?.35:.24);
  const oct=l[3]*12+(['cello','bass'].includes(k)?-12:['glass','flute','violin'].includes(k)?12:0);
  const note=(i,wait,len,amp=1,off=0)=>{const time=t+dt*wait;if(k==='sample')sample(c,out,buffers.get(tr.id),time,dt*len,v*amp);else voice(c,out,time,dt*len,n[i%n.length]+oct+off,v*amp,k);};
  if(k==='heart'||l[1]==='heart'){if(b===0||b===2){if(k==='sample'){note(0,0,.27);note(0,.30,.55,.60);}else{drum(c,out,t,v);drum(c,out,t+Math.min(.24,dt*.33),v,true);}}continue;}
  if(l[1]==='arp'){note(b,0,.78,.82);note(b+1,.5,.60,.56,b===3?12:0);}
  else if(l[1]==='pad'&&b===0){if(k==='sample'){note(0,0,3.88);}else n.forEach((_,i)=>note(i,0,3.88,.64/Math.sqrt(n.length)));}
  else if(l[1]==='melody'&&(b!==3))note([0,2,1][b],0,.91,.88,b===2?12:0);
  else if(l[1]==='spark'&&(b===0||b===3))note(b,0,b===0?1.48:.80,b===0?.72:.5,12);
  else if(l[1]==='hits'&&(b===0||b===2))note(b,0,.92,b===0?1:.72);
  else if(l[1]==='bass')note(0,0,.66,b%2===0?.91:.60,-12);
 }
}
function nextId(id){const a=documentData.scenes,i=a.findIndex(s=>s.id===id);return a[(i+1)%a.length].id;}
function cue(id){
 if(!by(id))return;
 if(!active){currentId=id;editId=id;timeline();editor();info();return;}
 if(id===currentId&&!active.changes.length)active.pending=null;else active.pending=id;
 timeline();info();
}
function tick(a){
 if(active!==a)return;
 const t=ctx.currentTime;
 if(a.next<t-.12)a.next=t+.04;
 while(a.next<t+.115){
  if(a.beat%4===0&&a.beat!==0){
   const ending=a.beat>=4*by(a.scene).bars;
   const target=a.pending||(ending&&$('auto').checked?nextId(a.scene):null);
   if(target&&by(target)&&target!==a.scene){a.scene=target;a.beat=0;a.changes.push({time:a.next,id:target});}
   else if(ending)a.beat=0;
   a.pending=null;
  }
  events(ctx,a.bus,by(a.scene),a.beat,a.next,a.dt,documentData.tracks,samples);
  a.pulses.push({time:a.next,beat:a.beat%4});a.beat++;a.next+=a.dt;
 }
}
function frame(a){
 if(active!==a)return;const t=ctx.currentTime;
 while(a.changes.length&&a.changes[0].time<=t){currentId=a.changes.shift().id;timeline();info();}
 while(a.pulses.length&&a.pulses[0].time<=t){const b=a.pulses.shift().beat;Array.from($('meter').children).forEach((x,i)=>x.classList.toggle('on',b===i));}
 requestAnimationFrame(()=>frame(a));
}
async function audio(){const A=window.AudioContext||window.webkitAudioContext;if(!A)throw Error('Web Audio is not available in this browser.');ctx ||= new A();await ctx.resume();return ctx;}
async function play(){
 if(active){stop();return;}if(starting)return;starting=true;
 try{await audio();const a={scene:currentId,beat:0,dt:60/documentData.tempo,next:ctx.currentTime+.06,bus:master(ctx),pending:null,changes:[],pulses:[]};
  active=a;$('play').textContent='Stop';$('tempo').disabled=true;info();timeline();status('');a.clock=setInterval(()=>tick(a),25);tick(a);frame(a);
 }catch(e){if(active)stop();status('Could not start audio. '+e.message);}finally{starting=false;}
}
function stop(){
 if(!active)return;const a=active;active=null;clearInterval(a.clock);a.bus.gain.setTargetAtTime(0,ctx.currentTime,.023);setTimeout(()=>a.bus.disconnect(),160);
 for(const b of $('meter').children)b.classList.remove('on');$('play').textContent='Play';$('tempo').disabled=false;timeline();info();
}
// Export synthesis that stays clean in Safari. With Safari's fingerprinting protection on, every OscillatorNode
// and DynamicsCompressorNode in an OfflineAudioContext adds random noise to the rendered samples, so exported
// audio became static. For WAV export, oscillators are looped band-limited wavetables and compression runs in JS.
const isOffline=c=>!!((window.OfflineAudioContext&&c instanceof window.OfflineAudioContext)||(window.webkitOfflineAudioContext&&c instanceof window.webkitOfflineAudioContext));
const waveCache=new WeakMap();
function waveTable(c,type,top){
 const N=2048,H=type==='sine'?1:2**Math.floor(Math.log2(Math.max(1,Math.min(N/2,c.sampleRate/2/Math.max(top,20)))));
 let m=waveCache.get(c);if(!m)waveCache.set(c,m=new Map());const key=type+H;if(m.has(key))return m.get(key);
 const b=c.createBuffer(1,N,c.sampleRate),d=b.getChannelData(0);let peak=0;
 for(let k=1;k<=H;k++){
  const a=type==='sine'?(k===1?1:0):type==='triangle'?(k%2?((k-1)/2%2?-1:1)/(k*k):0):type==='square'?(k%2?1/k:0):(k%2?1:-1)/k;
  if(a)for(let i=0;i<N;i++)d[i]+=a*Math.sin(2*Math.PI*k*i/N);
 }
 for(let i=0;i<N;i++)peak=Math.max(peak,Math.abs(d[i]));for(let i=0;i<N;i++)d[i]/=peak||1;
 m.set(key,b);return b;
}
function tableOsc(c){
 const s=c.createBufferSource(),base=c.sampleRate/2048;let top=0;s.loop=true;
 const r=v=>{top=Math.max(top,v);return v/base;},p=s.playbackRate;
 const frequency={set value(v){p.value=r(v);},get value(){return p.value*base;},
  setValueAtTime(v,t){p.setValueAtTime(r(v),t);return this;},linearRampToValueAtTime(v,t){p.linearRampToValueAtTime(r(v),t);return this;},
  exponentialRampToValueAtTime(v,t){p.exponentialRampToValueAtTime(r(v),t);return this;}};
 return {type:'sine',frequency,detune:s.detune,connect:n=>s.connect(n),
  start(t){s.buffer=waveTable(c,this.type,(top||440)*2**(Math.max(0,s.detune.value)/1200));s.start(t);},stop:t=>s.stop(t)};
}
const osc=c=>isOffline(c)?tableOsc(c):c.createOscillator();
function compress(l,r,sr,o){
 const at=Math.exp(-1/(o.attack*sr)),rt=Math.exp(-1/(o.release*sr)),slope=1/o.ratio-1;let env=0;
 for(let i=0;i<l.length;i++){
  const over=20*Math.log10(Math.max(Math.abs(l[i]),Math.abs(r[i]),1e-9))-o.threshold;
  const red=over<=0?0:over<o.knee?-slope*over*over/(2*o.knee):-slope*(over-o.knee/2);
  env=red>env?at*env+(1-at)*red:rt*env+(1-rt)*red;const g=Math.pow(10,-env/20);l[i]*=g;r[i]*=g;
 }
}
function polish(buf){
 const sr=buf.sampleRate,n=buf.length,L=Float32Array.from(buf.getChannelData(0)),R=Float32Array.from(buf.numberOfChannels>1?buf.getChannelData(1):buf.getChannelData(0));
 const quiet=Math.pow(10,-50/20),ceil=Math.pow(10,-1/20);let first=-1,last=-1;
 for(let i=0;i<n;i++)if(Math.abs(L[i])>quiet||Math.abs(R[i])>quiet){if(first<0)first=i;last=i;}
 compress(L,R,sr,EXPORT_COMP);
 if(first<0)return [L,R,n];
 const from=Math.max(0,first-Math.round(sr*.05)),to=Math.min(n,last+1+sr),len=to-from,l=L.subarray(from,to),r=R.subarray(from,to);
 let peak=0,sum=0;for(let i=0;i<len;i++){peak=Math.max(peak,Math.abs(l[i]),Math.abs(r[i]));sum+=l[i]*l[i]+r[i]*r[i];}
 const rms=Math.sqrt(sum/(2*len)),gp=ceil/peak,gr=Math.pow(10,-16/20)/Math.max(rms,1e-9),g=Math.max(gp,Math.min(gr,gp*3));
 const knee=ceil*.78,soft=x=>{const a=Math.abs(x);if(a<=knee)return x;const y=knee+(ceil-knee)*Math.tanh((a-knee)/(ceil-knee));return x<0?-y:y;};
 const fade=Math.min(len,Math.round(sr*.3));
 for(let i=0;i<len;i++){const f=i>=len-fade?Math.pow(Math.cos((i-(len-fade))/fade*Math.PI/2),2):1;l[i]=soft(l[i]*g)*f;r[i]=soft(r[i]*g)*f;}
 return [l,r,len];
}
function wav(buf){
 const [left,right,len]=polish(buf),b=new ArrayBuffer(44+len*4),v=new DataView(b);
 for(const [p,x] of [[0,'RIFF'],[8,'WAVE'],[12,'fmt '],[36,'data']])for(let i=0;i<x.length;i++)v.setUint8(p+i,x.charCodeAt(i));
 v.setUint32(4,b.byteLength-8,true);v.setUint32(16,16,true);v.setUint16(20,1,true);v.setUint16(22,2,true);
 v.setUint32(24,buf.sampleRate,true);v.setUint32(28,buf.sampleRate*4,true);v.setUint16(32,4,true);v.setUint16(34,16,true);v.setUint32(40,len*4,true);
 for(let i=0;i<len;i++){v.setInt16(44+i*4,Math.round(bound(left[i],-1,1)*32767),true);v.setInt16(46+i*4,Math.round(bound(right[i],-1,1)*32767),true);}
 return new Blob([b],{type:'audio/wav'});
}
async function download(){
 const btn=$('download'), snapshot=JSON.parse(JSON.stringify(documentData)), dt=60/snapshot.tempo, rate=44100;
 let count=snapshot.scenes.reduce((n,s)=>n+s.bars*4,0), sec=count*dt;
 if(sec>300){status('This version exports up to five minutes. Shorten the arrangement or increase the tempo.');return;}
 btn.disabled=true;status('Rendering the timeline, one pass from start to finish…');
 try{
  const O=window.OfflineAudioContext||window.webkitOfflineAudioContext;if(!O)throw Error('Offline audio rendering is not available here.');
  const o=new O(2,Math.ceil((sec+1)*rate),rate),bus=master(o);let pos=0;
  for(const s of snapshot.scenes)for(let b=0;b<s.bars*4;b++)events(o,bus,s,b,.025+dt*pos++,dt,snapshot.tracks,samples);
  const u=URL.createObjectURL(wav(await o.startRendering())),a=elem('a',undefined,{href:u,download:'conductor-stage.wav'});document.body.append(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(u),60000);status('WAV ready. Check Downloads or the share sheet.');
 }catch(e){status('WAV export couldn’t finish. '+e.message);}finally{btn.disabled=false;}
}
$('stagePng').onclick=saveStagePng;$('play').onclick=play;$('cue').onclick=()=>cue(nextId(currentId));$('download').onclick=download;
$('tempo').value=documentData.tempo;$('tempo').onchange=()=>{documentData.tempo=bound(+$('tempo').value||70,40,180);$('tempo').value=documentData.tempo;save();};
$('auto').onchange=info;
for(const [k,v] of Object.entries(library))$('instrument').add(new Option(v[0],k));
$('addInstrument').onsubmit=e=>{e.preventDefault();if(addTrack($('instrument').value))status('');};
$('sample').onchange=async()=>{const file=$('sample').files[0];if(!file)return;
  if(file.size>25*1024*1024){status('Use a sample under 25 MB.');$('sample').value='';return;}
  try{const c=await audio(),buf=await c.decodeAudioData(await file.arrayBuffer());const track=addTrack('sample',file.name.replace(/\.[^.]+$/,'').slice(0,34)||'My Sample');
   if(track){samples.set(track.id,buf);status('Sample added. It’s enabled in the scene you’re editing.');}
  }catch{status('Could not read that audio file. Try a WAV or MP3.');}
  $('sample').value='';
};
$('addScene').onclick=()=>{if(documentData.scenes.length>=12){status('This version supports up to 12 scenes.');return;}const old=by(editId);
 const s={id:gid(),name:'Scene '+(documentData.scenes.length+1),bars:old.bars,text:old.text,lanes:JSON.parse(JSON.stringify(old.lanes))};
 documentData.scenes.splice(documentData.scenes.indexOf(old)+1,0,s);editId=s.id;save();timeline();editor();};
draw();

