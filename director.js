'use strict'
// One episode at a time. Only the cast, the film rules and the source library are shared.
Object.assign(icons,{
 director:'M3 4H21V17H3ZM8 21H16M12 17V21M10 8L15 10.5L10 13Z',
 films:'M3 8H21V21H3ZM5 4H19M8 1H16M10 12L15 14.5L10 17Z',
 guide:'M3 8V3H8M16 3H21V8M21 16V21H16M8 21H3V16M12 9V15M9 12H15',
 before:'M12 2V22M8 5H3V19H8M16 5H21V19H16',
 previous:'M5 5V19M20 5V19L9 12Z',next:'M19 5V19M4 5V19L15 12Z',
 frameL:'M4 6V18M18 5L10 12L18 19',frameR:'M20 6V18M6 5L14 12L6 19',
 mute:'M3 9H7L12 5V19L7 15H3ZM16 9L22 15M22 9L16 15',
 speaker:'M3 9H7L12 5V19L7 15H3ZM16 8Q20 12 16 16M19 5Q26 12 19 19',
 lock:'M6 10V7A6 6 0 0 1 18 7V10M4 10H20V21H4ZM12 14V17',
 sun:'M17 12A5 5 0 1 1 7 12A5 5 0 1 1 17 12M12 2V4M12 20V22M2 12H4M20 12H22M5 5L6 6M18 18L19 19M5 19L6 18M18 6L19 5',
 pen:'M4 16L17 3L21 7L8 20L3 21ZM14 6L18 10',
 loop:'M3 11V9A3 3 0 0 1 6 6H21L17 2M21 13V15A3 3 0 0 1 18 18H3L7 22M17 10L21 6M3 18L7 14',
 stop:'M5 5H19V19H5Z'
})
screens.director='Режиссёрская'
const clipValue=(v,min,max)=>Math.min(max,Math.max(min,v))
const adjustKeys={light:'Яркость',contrast:'Контраст',saturation:'Насыщенность'}
const levelKeys={video:'Видео',voice:'Голос',sound:'Шумы',music:'Музыка'}
const gradeValue=(x,k)=>clipValue(Number(x.adjust?.[k])||0,-100,100)
const getLevel=(x,k)=>clipValue(Number(x.levels?.[k]??100),0,100)
const gainFor=(x,k)=>x.off?.[k]||(k==='video'&&x.mute)?0:getLevel(x,k)/100
const mixFor=(x,k)=>gainFor(x,k)*(k==='video'?1:(chosen(x,k)?.gain??1))
const filterFor=x=>[(filters[x.grade]||''),'brightness('+(1+gradeValue(x,'light')/100)+')','contrast('+(1+gradeValue(x,'contrast')/100)+')','saturate('+(1+gradeValue(x,'saturation')/100)+')'].join(' ')
const filmShots=episode=>episode.scenes.flatMap(c=>c.shots)
const totalFrames=episode=>filmShots(episode).reduce((n,x)=>n+x.frames,0)
const clockText=(n,fps=f.fps)=>[Math.floor(n/fps/3600),Math.floor(n/fps/60)%60,Math.floor(n/fps)%60,n%fps].map(pad).join(':')
const episodeNumber=e=>pad(f.episodes.filter(x=>x.season===e.season).indexOf(e)+1)
const episodeTitle=e=>'Серия '+episodeNumber(e)+(/^Серия \d+$/i.test(e.name)?'':' · '+e.name)
const sceneTitle=()=> 'Сцена '+pad(ep.scenes.indexOf(sc)+1)+(/^Сцена \d+$/i.test(sc.name)?'':' · '+sc.name)
const showAssets=()=>f.assets.filter(a=>!a.episode||a.episode===ep.id)
const sharedAssets=()=>f.assets.filter(a=>!a.episode&&a.role!=='take')
function scopeTakes(film){
 const owners=new Map()
 for(const e of film.episodes)for(const x of filmShots(e))for(const t of x.takes){
 if(!owners.has(t.asset))owners.set(t.asset,new Set())
 owners.get(t.asset).add(e.id)
 }
 for(const e of film.episodes)for(const x of filmShots(e))for(const id of [...x.refs,x.image,x.overlay,x.keys?.last,x.keys?.first,...(x.keys?.middle||[])])if(owners.has(id))owners.get(id).add(e.id)
 for(const p of film.people)for(const id of p.refs)owners.delete(id)
 for(const a of film.assets)if(a.role==='take'&&!a.episode&&owners.get(a.id)?.size===1)a.episode=[...owners.get(a.id)][0]
}
function markPlace(){
 if(!f||!ep||!sc||!s)return
 f.last=ep.id;ep.place=[sc.id,s.id]
}
async function loadEpisode(e,scene){
 const changed=e!==ep
 const c=scene||e.scenes.find(x=>x.id===e.place?.[0])||e.scenes[0]
 const shot=c.shots.find(x=>x.id===e.place?.[1])||c.shots[0]
 if(e!==ep){showRaw=false;undo.length=redo.length=0;lastInput=null;search=filter=''}
 state.cursor=[st.id,f.id,e.id,c.id,shot.id];current();ins='shot';tab='director'
 markPlace()
 if(changed)await openFilm(true)
 else draw()
 persist()
}
const allShots=()=>ep.scenes.flatMap((c,j)=>c.shots.map((x,i)=>({x,c,i,j})))
function synopsis(x,c){
 const lines=[x.action,x.dialogue].filter(Boolean).join('\n')
 return lines||c.script||'С чего начнём сцену?'
}
function newDeckImage(x,c,big){
 if(chosen(x,'video')||x.image)return visual(x)
 if(!big)return chart(x,c)
 return '<div class="cue"><span>Эскиз сцены · '+esc(c.name)+'</span><strong>'+esc(synopsis(x,c).slice(0,540))+'</strong></div>'
}
function brass(){return '<i class="bolt" aria-hidden="true"></i>'}
function keyButton(cmd,icon,label,cl=''){
 return b(cmd,'',icon,'hard key '+cl,label)
}
function sceneRail(){
 const length=duration()
 return '<section class="reel metal"><div class="railTitle"><div class="stamp">'+ico('takes')+'Планы сцены</div><small>'+sc.shots.length+' пл.　/　'+secs({frames:length},f)+' с</small><div class="push"></div>'+b('tab:board','Раскадровка','board','flat')+b('add','План','plus','hard white')+'</div>'+
 '<div class="spool"><div class="perfs"></div><div class="reelItems">'+sc.shots.map((x,i)=>{
 return '<button class="reelClip '+(x===s?'now':'')+'" draggable="true" data-pos="'+i+'" data-op="clip:'+i+'" title="'+esc(nameShot(x))+'"><div class="still">'+art(x)+'<span>'+pad(i+1)+'</span><b>'+secs(x,f)+'с</b><i class="dot d'+x.state+'"></i></div><div class="clipLabel">'+esc(nameShot(x))+'</div><i class="clipProgress"></i></button>'
 }).join('')+'</div><div class="perfs"></div></div></section>'
}
function knob(k){
 const n=gradeValue(s,k)
 return '<div class="dial" style="--spin:'+n*1.35+'deg"><span class="dialScale"><span class="ring"><span class="stem"></span></span><input type="range" id="dial-'+k+'" class="deskRange" data-dial="'+k+'" min="-100" max="100" step="1" value="'+n+'" aria-label="'+adjustKeys[k]+'" title="Потяни вверх или вправо. Двойной щелчок — вернуть 0"></span><strong>'+adjustKeys[k]+'</strong>'+
 '<div class="trimDial">'+b('trimDown:'+k,'−','','hard','Уменьшить · '+adjustKeys[k])+'<output>'+(n>0?'+':'')+n+'</output>'+b('trimUp:'+k,'+','','hard','Увеличить · '+adjustKeys[k])+'</div></div>'
}
function channel(k){
 const x=s,on=chosen(x,k),n=getLevel(x,k),off=!!(x.off?.[k]||k==='video'&&x.mute)
 return '<div class="channel '+(on?'loaded ':'')+(off?'muted':'')+'" data-key="'+k+'"><span class="channelName">'+levelKeys[k]+'</span><div class="faderWell" style="--db:'+n+'%"><i class="scaleTicks"></i><div class="blade"><i></i></div><i class="ledMeter"><em></em></i><input id="fader-'+k+'" data-fader="'+k+'" class="deskRange" type="range" min="0" max="100" step="1" aria-label="'+levelKeys[k]+' · громкость в процентах" value="'+n+'"></div><output>'+n+'%</output>'+
 '<button class="hear hard" data-op="audition:'+k+'" title="'+esc(on?'Прослушать · '+materialName(x,k):'Проверить громкость на пробном шуме')+'">'+ico('play',12)+(on?'Слушать':'Тест')+'</button>'+
 (on?keyButton('silence:'+k,off?'mute':'speaker',(off?'Включить':'Выключить')+' · '+levelKeys[k]):keyButton('attach:'+k,'plus','Добавить · '+levelKeys[k]))+'</div>'
}
function mixer(){
 return '<section class="mix metal"><div class="engraved">'+brass()+'<b>Цвет и звук</b>'+brass()+'</div>'+
 '<div class="mixBody"><div class="deskShot"><div><small id="shotCode">ПЛАН '+pad(idx()+1)+'　·　'+secs(s,f)+' С</small><h2 title="'+esc(nameShot(s))+'">'+esc(nameShot(s))+'</h2></div>'+keyButton('currentShot','pen','Изменить план')+'</div>'+
 '<section class="bank"><div class="bankTitle"><b>'+ico('sun',17)+'Изображение</b>'+ib('resetLight','undo','Сбросить три настройки изображения')+'</div><div class="knobs">'+Object.keys(adjustKeys).map(knob).join('')+'</div></section>'+
 '<section class="bank soundBank"><div class="bankTitle"><b>'+ico('sound',17)+'Звук</b>'+'<div class="mixerTips">'+b('tab:takes','Дорожки','archive','hard')+ib('levelsHelp','help','Как проверить звук')+'</div>'+'</div><div class="channels">'+Object.keys(levelKeys).map(channel).join('')+'</div></section>'+
 '<div class="mixActions">'+b('brief','Дать задачу','team','hard white fill')+b('review',s.state===2?'Утверждено':'Утвердить план','check','hard fill '+(s.state===2?'approved':'lime'))+'</div></div></section>'
}
function transport(){
 return '<div class="transport"><div class="readout"><b id="deckTime"></b><small>'+clockText(duration())+'</small></div><div class="transportKeys">'+
 keyButton('jump:-1','previous','Предыдущий план')+keyButton('step:-1','frameL','Назад на кадр · ←')+keyButton('togglePlay','play','Воспроизвести сцену · Пробел','lime mainPlay')+keyButton('step:1','frameR','Вперёд на кадр · →')+keyButton('jump:1','next','Следующий план')+
 '</div><div class="listen">'+keyButton('repeat','loop','Повтор сцены',repeatScene?'latched':'')+keyButton('quiet',quiet?'mute':'speaker','Звук просмотра',quiet?'latched':'')+'</div></div>'
}
function director(){
 return '<div class="controlRoom"><div class="console"><div class="monitor metal"><div class="monitorHead">'+
 '<i class="pilot"></i>'+b('episodes',sceneTitle(),'down','scene direct')+'<div class="push"></div><small>'+f.ratio+'　 '+f.fps+' FPS</small>'+
 ib('compareRaw','before','Показать исходный цвет')+ib('guides','guide','Границы безопасной зоны')+ib('cinema','expand','На весь экран')+'</div><div class="glass"><div class="program" style="aspect-ratio:'+f.ratio.replace(':','/')+'"></div></div>'+
 '<div class="scrub"><input class="seek" type="range" min="0" max="'+(duration()-1)+'" step="1" aria-label="Позиция в сцене"></div>'+transport()+'</div></div>'+mixer()+sceneRail()+'</div>'
}


// The screen, the player and the four local audio channels share one frame clock.
let deck=null,repeatScene=false,quiet=false,guideOn=false,showRaw=false,audioBus
function unlockSound(){
 try{audioBus??=new AudioContext();if(audioBus.state==='suspended')audioBus.resume().catch(()=>{})}catch{}
}
function connectClip(el,k,offset,gain,active){
 const a={el,k,offset,gain,started:false}
 routeAudio(a)
 active.push(a)
}
function routeAudio(a){
 if(audioBus&&!a.source){
 const el=a.el
 try{
 const source=audioBus.createMediaElementSource(el),level=audioBus.createGain(),meter=audioBus.createAnalyser()
 meter.fftSize=256;source.connect(level).connect(meter).connect(audioBus.destination)
 Object.assign(a,{level,source,meter,buffer:new Float32Array(256)})
 }catch{}
 }
}
function levelChange(d){
 for(const a of d.active){
 const mul=quiet?0:mixFor(d.x,a.k)
 if(a.level)a.level.gain.value=mul
 else a.el.volume=Math.min(1,mul)
 }
}
function silenceMeters(){
 $$('.ledMeter em').forEach(el=>el.style.height='0%')
}
function releaseMedia(d){
 if(!d)return
 for(const a of d.active){
 a.el.pause()
 for(const n of [a.source,a.level,a.meter])n?.disconnect()
 a.el.removeAttribute('src');a.el.load()
 }
 d.active=[];silenceMeters()
}
function pauseDeck(d=deck){
 finishProbe()
 if(!d)return
 cancelAnimationFrame(d.raf)
 d.running=false
 for(const a of d.active){a.el.pause();a.started=false}
 silenceMeters();paintPlay(d)
}
function destroyDeck(){
 if(!deck)return
 pauseDeck();releaseMedia(deck);deck=null
}
function paintPlay(d){
 const el=d.player.querySelector('[data-op=togglePlay]')
 if(el){el.innerHTML=ico(d.running?'pause':'play',22);el.title=d.running?'Пауза · Пробел':'Воспроизвести · Пробел';el.setAttribute('aria-label',el.title)}
 d.player.classList.toggle('running',d.running)
}
function syncClip(d,force=false){
 const point=(d.frame-d.item.at)/f.fps
 for(const a of d.active){
 const t=point-a.offset
 if(t<0&&a.started){a.el.pause();a.started=false}
 if(force||(d.running&&!a.started&&t>=0)){
 const seekTo=Math.max(0,t)
 try{a.el.currentTime=Number.isFinite(a.el.duration)?Math.min(seekTo,Math.max(0,a.el.duration-.02)):seekTo}catch{}
 }
 if(d.running&&t>=0&&!a.started){
 a.started=true
 a.el.play().catch(err=>{if(err.name!=='AbortError'&&d===deck&&a.started&&d.active.includes(a))toast('Не удалось проиграть дорожку. Проверь кодек и звук.',true)})
 }
 if(a.meter&&d.running&&!d.big){
 a.meter.getFloatTimeDomainData(a.buffer)
 const v=Math.sqrt(a.buffer.reduce((n,x)=>n+x*x,0)/a.buffer.length)
 const bar=$('.channel[data-key="'+a.k+'"] em')
 if(bar)bar.style.height=clipValue(100+20*Math.log10(Math.max(v,1e-5))*1.6,0,100)+'%'
 }
 }
}
function colorScreen(d=deck){
 if(!d)return
 const el=d.glass.querySelector('img:not(.over),video,.testPattern')
 if(el)el.style.filter=!d.big&&showRaw?'none':filterFor(d.x)
}
function openShot(d,item){
 finishProbe()
 releaseMedia(d)
 d.item=item;d.x=item.x
 const x=item.x
 d.glass.innerHTML=newDeckImage(x,item.c,d.big)
 d.glass.classList.toggle('framed',!d.big&&guideOn)
 const video=d.glass.querySelector('video')
 if(video){video.playsInline=true;connectClip(video,'video',-x.start,1,d.active)}
 for(const k of ['voice','sound','music']){
 const t=chosen(x,k)
 if(t){const audio=new Audio(urlOf(t.asset));connectClip(audio,k,t.offset||0,t.gain,d.active)}
 }
 levelChange(d);colorScreen(d)
 if(d.big){
 $('#showTitle').textContent='Сцена '+pad(item.j+1)+' · План '+pad(item.i+1)+'　 '+nameShot(x)
 }else{
 if(s!==x){
 showRaw=false;$('[data-op=compareRaw]').classList.remove('latched')
 s=x;state.cursor[4]=s.id;markPlace();persist()
 $('.mix').outerHTML=mixer()
 }
 $$('.reelClip').forEach((el,i)=>el.classList.toggle('now',item.i===i))
 const selected=$('.reelClip.now'),box=$('.spool')
 if(selected&&box&&(selected.offsetLeft+selected.offsetWidth>box.scrollLeft+box.clientWidth||selected.offsetLeft<box.scrollLeft))box.scrollLeft=Math.max(0,selected.offsetLeft-16)
 }
}
function seekDeck(d,frame,force=true){
 if(!d)return
 d.frame=clipValue(Math.floor(frame),0,d.total-1)
 const item=d.list.find(i=>i.end>d.frame),changed=d.item!==item
 if(changed)openShot(d,item)
 if(force&&d.running)d.origin=performance.now()-d.frame*1000/f.fps
 syncClip(d,force||changed)
 const n=d.frame-item.at
 d.glass.style.opacity=item.x.fade?Math.min(1,n/(f.fps*.18),(item.x.frames-n)/(f.fps*.18)):1
 d.seek.value=d.frame;d.seek.style.setProperty('--pos',(d.frame/Math.max(1,d.total-1)*100)+'%')
 d.clock.textContent=clockText(d.frame)
 if(!d.big)$('.now .clipProgress')?.style.setProperty('width',100*(n+1)/item.x.frames+'%')
}
function advanceDeck(d){
 if(deck!==d||!d.running)return
 let n=(performance.now()-d.origin)*f.fps/1000
 if(n>=d.total){
 if(repeatScene){n=0;d.origin=performance.now();seekDeck(d,0)}
 else{seekDeck(d,d.total-1,false);pauseDeck(d);return}
 }
 if(d.frame!==Math.floor(n))seekDeck(d,n,false)
 d.raf=requestAnimationFrame(()=>advanceDeck(d))
}
function runDeck(d=deck){
 finishProbe()
 if(!d)return
 if(d.running)return pauseDeck(d)
 unlockSound()
 d.active.forEach(routeAudio);levelChange(d)
 if(d.frame===d.total-1)seekDeck(d,0)
 d.origin=performance.now()-d.frame*1000/f.fps
 d.running=true;paintPlay(d);syncClip(d,true);advanceDeck(d)
}
function buildDeck(player,list,start=0,big=false){
 destroyDeck()
 let cursor=0
 const items=list.map(i=>({...i,at:cursor,end:cursor+=i.x.frames}))
 const d=deck={list:items,total:cursor,player,big,frame:0,active:[],running:false,glass:player.querySelector('.program'),seek:player.querySelector('.seek'),clock:player.querySelector('#deckTime')}
 const [w,h]=f.ratio.split(':').map(Number)
 d.glass.style.setProperty('--ar',w/h)
 d.seek.max=Math.max(0,cursor-1)
 d.seek.oninput=()=>seekDeck(d,Number(d.seek.value))
 d.glass.onclick=e=>{if(!e.target.closest('button'))runDeck(d)}
 seekDeck(d,start);paintPlay(d)
 if(!big){
 player.querySelector('[data-op=quiet]').innerHTML=ico(quiet?'mute':'speaker')
 for(const [op,state] of [['guides',guideOn],['compareRaw',showRaw],['quiet',quiet],['repeat',repeatScene]])$('[data-op="'+op+'"]').classList.toggle('latched',state)
 }
 return d
}
function mountDesk(frame){
 const list=allShots().filter(x=>x.c===sc)
 buildDeck($('.monitor'),list,frame??list.slice(0,idx()).reduce((a,r)=>a+r.x.frames,0))
}
function theater(whole=false,at=0){
 const list=whole?allShots():allShots().filter(x=>x.c===sc)
 const resume=tab==='desk'?deck?.frame:null
 const total=list.reduce((n,x)=>n+x.x.frames,0)
 pop(whole?episodeTitle(ep):sc.name,'<div class="bigPlayer"><div class="glass"><div class="program screen" style="aspect-ratio:'+f.ratio.replace(':','/')+'"></div></div><div class="scrub"><input class="seek" type="range" min="0" step="1" aria-label="Позиция просмотра"></div><div id="showTitle"></div>'+transport().replace(clockText(duration()),clockText(total))+'</div>',null,null,true)
 modal.classList.add('theater')
 const d=buildDeck($('.bigPlayer'),list,at,true)
 modal.onclose=()=>{modal.onclose=null;if(deck===d){destroyDeck();if(tab==='desk'&&$('.monitor'))mountDesk(resume)}}
 runDeck(d)
}
function jumpScene(delta){
 if(!deck)return
 const i=clipValue(deck.list.indexOf(deck.item)+delta,0,deck.list.length-1)
 seekDeck(deck,deck.list[i].at)
}
function scrollKnob(el,val){
 el.value=clipValue(Math.round(val),-100,100)
 el.dispatchEvent(new Event('input',{bubbles:true}))
}
document.addEventListener('pointerdown',e=>{
 const el=e.target.closest('[data-dial]')
 if(!el||busy||modal.open)return
 e.preventDefault();el.focus({preventScroll:true});el.setPointerCapture(e.pointerId)
 const x=e.clientX,y=e.clientY,n=+el.value
 el.onpointermove=event=>{if(el.hasPointerCapture(event.pointerId))scrollKnob(el,n+(event.clientX-x+y-event.clientY)*(event.shiftKey?.2:1.2))}
 el.onlostpointercapture=()=>{el.onpointermove=null;lastInput=null}
})
document.addEventListener('dblclick',e=>{if(e.target.dataset.dial)scrollKnob(e.target,0)})
function setDeskInput(el){
 if(el.dataset.dial){
 const k=el.dataset.dial
 remember(el);s.adjust??={};s.adjust[k]=+el.value
 el.closest('.dial').style.setProperty('--spin',el.value*1.35+'deg')
 el.closest('.dial').querySelector('output').textContent=(+el.value>0?'+':'')+el.value
 if(showRaw){showRaw=false;$('[data-op=compareRaw]').classList.remove('latched')}
 colorScreen();persist();return true
 }
 if(el.dataset.fader){
 const k=el.dataset.fader
 remember(el);s.levels??={};s.levels[k]=+el.value
 el.closest('.faderWell').style.setProperty('--db',el.value+'%')
 el.closest('.channel').querySelector('output').textContent=el.value+'%'
 if(deck)levelChange(deck)
 probeLevel()
 persist();return true
 }
}
function deskKey(e){
 if(!deck||busy||e.target.matches('textarea,input,select,[contenteditable]')||modal.open&&!deck.big)return false
 if(e.code==='Space'&&!e.repeat){e.preventDefault();runDeck();return true}
 if(e.key==='ArrowRight'||e.key==='ArrowLeft'){
 e.preventDefault();pauseDeck();seekDeck(deck,deck.frame+(e.key==='ArrowRight'?1:-1));return true
 }
}
async function deskCommand(op,k){
 const d=deck
 switch(op){
 case 'togglePlay':return runDeck()
 case 'jump':return jumpScene(+k)
 case 'step':pauseDeck();return seekDeck(d,d.frame+(+k))
 case 'clip':pauseDeck();return seekDeck(d,d.list[+k].at)
 case 'quiet':finishProbe();quiet=!quiet;levelChange(d);d.player.querySelector('[data-op=quiet]').classList.toggle('latched',quiet);d.player.querySelector('[data-op=quiet]').innerHTML=ico(quiet?'mute':'speaker');return
 case 'repeat':repeatScene=!repeatScene;d.player.querySelector('[data-op=repeat]').classList.toggle('latched',repeatScene);return
 case 'guides':guideOn=!guideOn;d.glass.classList.toggle('framed',guideOn);$('[data-op=guides]').classList.toggle('latched',guideOn);return
 case 'compareRaw':showRaw=!showRaw;colorScreen();$('[data-op=compareRaw]').classList.toggle('latched',showRaw);return
 case 'cinema':return theater(false,d.frame)
 case 'watch':return theater(true)
 case 'sample':{
 const existing=state.studios.find(a=>a.films.some(item=>item.sample===5))
 if(existing)return switchFilm(existing,existing.films.find(item=>item.sample===5))
 const example=demo().studios[0].films[0]
 await seed(example)
 if(st.films.some(item=>item.name===example.name))example.name+=' · Пример'
 st.films.push(example)
 await switchFilm(st,example)
 return
 }
 case 'currentShot':tab='board';selectShot(idx());$('.inspector').classList.add('show');return
 case 'review':{finishProbe();
 remember();s.state=s.state===2?1:2;persist()
 $('.mix').outerHTML=mixer();$('.reelClip.now .dot').className='dot d'+s.state
 return
 }
 case 'silence':{finishProbe();
 remember();s.off??={};const value=k==='video'&&s.mute||s.off[k]
 s.off[k]=!value;if(k==='video')s.mute=false
 levelChange(d);persist();$('.mix').outerHTML=mixer();return
 }
 case 'resetLight':finishProbe();remember();s.adjust={};showRaw=false;$('[data-op=compareRaw]').classList.remove('latched');colorScreen(d);persist();$('.mix').outerHTML=mixer();return
 case 'trimDown':case 'trimUp':{
 const el=$('#dial-'+k)
 const n=clipValue(+el.value+(op==='trimUp'?1:-1),-100,100)
 if(n!==+el.value){el.value=n;lastInput=null;setDeskInput(el);lastInput=null}
 return
 }
 case 'audition':return audition(k)
 case 'levelsHelp':return pop('Проверка звука','<p>Потяни серебристый ползунок или поверни колесо мыши. «Тест» включает тихий пробный шум на пять секунд. Он не попадает в фильм.</p><p>Нажми + для загрузки файла. «Слушать» проиграет выбранный дубль отдельно, динамик отключает канал в плане. Под монитором включается вся сцена.</p>')
 case 'attach':pauseDeck();return attachBox(k)
 case 'diskTrack':return uploads('take',k)
 case 'brief':pauseDeck();return briefScene()
 case 'episodeOpen':modal.close();return loadEpisode(f.episodes[+k])
 case 'sourceShare':{
 const a=asset(f,k)
 if(a&&confirm('Сделать файл доступным во всех сериях этого фильма?')){modal.close();change(()=>{delete a.episode;a.role=kind(a)==='video'?'motion':kind(a)==='audio'?'sound':'frame';a.auto=false})}
 return
 }
 default:return roomCommand(op,k)
 }
}
document.addEventListener('visibilitychange',()=>{if(document.hidden)pauseDeck()})


// The film shelf reads one cover per film, never all originals.
const posterBlobURLs=[]
function releasePosters(){for(const url of posterBlobURLs.splice(0))URL.revokeObjectURL(url)}
modal.addEventListener('close',releasePosters)
async function covers(){
 for(const el of $$('.poster img[data-film]')){
 const [i,j]=el.dataset.film.split('/').map(Number),film=state.studios[i].films[j]
 const a=asset(film,el.dataset.key)
 if(!a)continue
 if(token){el.src='./'+keyFor(film,a);continue}
 const bytes=await getBlob(film,a)
 if(!el.isConnected||!modal.open||!bytes)continue
 const url=URL.createObjectURL(bytes);posterBlobURLs.push(url);el.src=url
 }
}
function filmLobby(){
 releasePosters()
 pop('Мои студии','<div class="actions">'+b('studio','Создать студию','plus','lime')+b('newfilm','Новый фильм','video','white')+b('import','Открыть файл','upload')+b('sample','Пример','play')+'</div>'+
 state.studios.map((a,i)=>'<div class="shelfName">'+ico('films')+'<h3>'+esc(a.name)+'</h3>'+b('newfilm:'+i,'Фильм','plus','right')+'</div><div class="shelf">'+a.films.map((p,j)=>{
 const cover=asset(p,p.cover)||p.assets.find(x=>!x.episode&&kind(x)==='image')
 return '<button class="poster '+(p===f?'inUse':'')+'" data-op="film:'+i+':'+j+'">'+(cover?'<img alt="" data-film="'+i+'/'+j+'" data-key="'+cover.id+'">':ico('takes',48))+'<div><small>'+(p.demo?'ПРИМЕР　':'')+'СЕРИЙ　'+p.episodes.length+'</small><strong>'+esc(p.name)+'</strong><span>Продолжить '+ico('right',13)+'</span></div></button>'
 }).join('')+'</div>').join('')+
 '<p>Каждый фильм хранит свой мир и архив. Открой JSON для переноса фильма или библиотеки 3.0.</p><a href="classic.html" target="_blank" rel="noopener">Студия 3.0 ↗</a>',null,null,true)
 return covers()
}
function episodesHub(){
 const seasons=[...new Set(f.episodes.map(e=>e.season))].sort((a,b)=>a-b)
 const tiles=seasons.map(season=>'<h3 class="shelfName">Сезон '+pad(season)+'</h3>'+f.episodes.map((e,i)=>{
 if(e.season!==season)return ''
 const shots=filmShots(e),poster=asset(f,shots.find(x=>x.image)?.image)
 const count=shots.filter(x=>x.state===2).length
 return '<article class="episodeTile '+(e===ep?'activeEp':'')+'"><button data-op="episodeOpen:'+i+'">'+(poster?img(poster):ico('takes',32))+'<div><strong>'+esc(episodeTitle(e))+'</strong><small>Сцен '+e.scenes.length+'　·　'+clockText(totalFrames(e))+'　·　Планов утверждено '+count+' из '+shots.length+'</small></div>'+ico('right')+'</button><div class="actions">'+
 e.scenes.map((c,j)=>b('scenePick:'+i+':'+j,pad(j+1)+' · '+c.name,'',c===sc?'currentScene':'')).join('')+(e===ep?b('scene','Сцена','plus','white'):'')+'</div></article>'
 }).join('')).join('')
 pop(f.name,group(b('episode','Новая серия','plus','lime'),b('sceneEdit','Переименовать','pen'),b('tab:memory','Мир фильма','memory'))+'<p>Герои и исходники общие для всех сезонов. У каждой серии свои сцены, задачи, дубли и монтаж.</p>'+tiles,null,null,true)
}
function attachBox(k){
 const list=showAssets().filter(a=>kind(a)===(k==='video'?'video':'audio'))
 pop(levelKeys[k]+' · план '+pad(idx()+1),group(b('diskTrack:'+k,'С компьютера','upload','white'),b('generate:'+(k==='voice'?'speech':k),'Создать дубль','star'))+
 '<p>Выбери готовый файл из архива или добавь новый дубль для этой серии.</p>'+list.map(a=>b('mixTake:'+k+':'+a.id,a.name,k,'rowBtn')).join(''))
}
function briefScene(){
 const previous=sc.brief||''
 pop('Задача на сцену', '<p>'+esc(episodeTitle(ep))+'　/　'+esc(sc.name)+'</p>'+
 inp('directionNote','Что меняем?',previous,'Например, перед репликой выдержать полсекунды тишины…','area','rows="4"')+
 '<p>Общая правка появится в задании для всех пяти отделов. Студия подберёт исходники и укажет, каких кадров и звуков не хватает. Отметки неизменённых задач сохранятся.</p>'+
 '<small>Без сети и списаний. Предложение ИИ можно запросить отдельно в «Производстве».</small>','Подготовить задания',()=>{
 if(!val('directionNote'))throw Error('Напиши задачу для команды')
 change(()=>{sc.brief=val('directionNote');prepareTasks(true);tab='team'})
 })
}
function drawDesk(){
 $('#app').innerHTML=side()+'<div class="work">'+header()+director()+'</div>'
 document.title=ep.name+' · '+f.name+' · IZT AI Studio'
 saved(dirty?'Сохраняю…':token?'На диске':'В браузере')
 mountDesk()
}
function studioMenu(){
 const jump=k=>b('tab:'+k,screens[k],k,tab===k?'nav on':'nav')
 return '<aside><button data-op="films" class="brand" aria-label="IZT AI Studio · Мои студии"><svg aria-hidden="true" class="brandMark" viewBox="0 0 360 360"><use href="logo.svg?v=550#face"></use><use class="clapper" href="logo.svg?v=550#arm"></use></svg><b>IZT <em>AI</em> Studio</b><small class="version">5.8.0</small></button>'+
 '<button data-op="films" class="film">'+img(asset(f,f.cover)||sharedAssets().find(a=>kind(a)==='image'))+'<span><small>'+esc(st.name)+'</small><strong>Мои фильмы</strong></span>'+ico('down',15)+'</button>'+
 b('episodes','Сезон '+pad(ep.season)+' · Серия '+episodeNumber(ep),'down','legend seriesLabel direct')+['director','assistant','script','board','takes','desk','edit','team'].map(jump).join('')+
 '<div class="legend">Мир фильма</div>'+['people','archive','ideas','memory'].map(jump).join('')+
 '<div class="push"></div>'+(f.demo?b('studio','Создать студию','plus','startStudio')+b('import','Открыть фильм','archive','white openFilm'):'')+
 '<div class="utilities">'+b('settings','Настройки','settings','nav')+ib('help','help','Как работать')+'</div></aside>'
}
function studioTop(){
 return '<header class="topbar">'+ib('menu','menu','Разделы')+panelNav()+b('films',f.name,'','crumb')+ico('right',14)+b('episodes',(ep.season===1?'':'Сезон '+ep.season+' · ')+episodeTitle(ep),'down','crumb direct', 'Сезон '+ep.season+' · '+episodeTitle(ep))+
 counterRail()+'<div class="push"></div><small class="miniVersion">5.8.0</small><small id="saved"></small>'+b('limits','Лимиты','limits','meterKey hard','ИИ и лимиты')+b('undo','Отменить','undo','undoButton','Отменить действие · Ctrl+Z',!undo.length)+ib('redo','redo','Повторить · Ctrl+Y',!redo.length)+'<div class="line"></div>'+b('watch','Смотреть серию','play','hard premiere','Смотреть серию сначала')+b('export','Экспорт','export','white hard','Экспорт проекта')+'</header>'+(tab==='director'?'':'<div class="generatorDock">'+generatorBar()+'</div>')
}
// Procedural surf for the example only. No microphone, network or samples.
function surf(){
 const hz=22050,n=hz*20,buf=new ArrayBuffer(44+2*n),d=new DataView(buf)
 const str=(i,s)=>[...s].forEach((a,j)=>d.setUint8(i+j,a.charCodeAt(0)))
 str(0,'RIFF');d.setUint32(4,36+2*n,true);str(8,'WAVEfmt ');d.setUint32(16,16,true)
 d.setUint16(20,1,true);d.setUint16(22,1,true);d.setUint32(24,hz,true);d.setUint32(28,2*hz,true)
 d.setUint16(32,2,true);d.setUint16(34,16,true);str(36,'data');d.setUint32(40,2*n,true)
 let lo=0,mid=0
 for(let i=0;i<n;i++){
 const t=i/hz,v=Math.random()*2-1,w=(.5+.5*Math.sin(t*1.14+.7*Math.sin(t*.68)))**2
 lo=lo*.97+v*.03;mid=mid*.70+v*.30
 const y=(lo*2.7+mid*(.13+.14*w)+v*.025)*(.26+.53*w)*Math.min(1,t,20-t)
 d.setInt16(44+2*i,clipValue(y,-1,1)*25000,true)
 }
 return new Blob([buf],{type:'audio/wav'})
}
async function seedStudio(film){
 film.sample=5
 const x=film.assets[0]
 const cover=await request('opening.webp',undefined,true)
 Object.assign(x,{filename:'opening.webp',mime:'image/webp'})
 await putBlob(film,x,cover)
 const a={id:uid(),name:'Прибой',filename:'surf.wav',mime:'audio/wav',role:'sound',note:'Демонстрационный звук',tags:'',auto:false}
 await putBlob(film,a,surf());film.assets.push(a)
 let n=0
 for(const shot of filmShots(film.episodes[0])){
 addTake(shot,a,'sound').offset=-n/film.fps;shot.levels={sound:64};n+=shot.frames
 }
}

