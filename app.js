'use strict'
const $=s=>document.querySelector(s),$$=s=>Array.from(document.querySelectorAll(s))
const esc=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]))
const token=$('meta[name=studio-token]')?.content
let state,st,f,ep,sc,s,db,revision=0,dirty=false,serial=0,writes=Promise.resolve(),pending,toastTimer,tab='director',ins='shot',viewMode='grid',filter='',search='',modalFunc,chooseFiles,busy=false,opening=0,lastInput,cloud={},durations=new Map()
const undo=[],redo=[],media=new Map(),storageLimit=100*1024*1024
const statuses=['Черновик','В работе','Утверждён']
const screens={board:'Раскадровка',script:'Сценарий',edit:'Монтаж',archive:'Архив',people:'Персонажи',takes:'Дубли',team:'Производство',memory:'Память фильма'}
const icons={
 board:'M3 4H10V10H3ZM14 4H21V10H14ZM3 14H10V20H3ZM14 14H21V20H14Z',
 script:'M6 3H14L19 8V21H5V3H6M14 3V9H19M9 13H15M9 17H13',
 edit:'M3 4H16V9H3ZM8 14H21V19H8ZM12 2V22',
 archive:'M3 7V5Q3 4 5 4H10L12 7H20Q21 7 21 9V18Q21 20 19 20H5Q3 20 3 18ZM3 10H21',
 people:'M15 20V18Q15 14 9 14T3 18V20M13 7A4 4 0 1 1 5 7A4 4 0 1 1 13 7M16 4Q22 7 16 11M18 14Q22 15 21 20',
 takes:'M2 7H22V19Q22 21 20 21H4Q2 21 2 19ZM2 7L20 2L21 6M8 6L5 3M14 5L12 3M3 11H21M9 8L7 11M16 8L14 11',
 team:'M5 8A3 3 0 1 0 5 2A3 3 0 1 0 5 8M19 22A3 3 0 1 0 19 16A3 3 0 1 0 19 22M8 5H17Q21 5 21 9V10M18 8L21 11L23 8M16 19H6Q3 19 3 15V13M1 15L3 12L6 15',
 memory:'M12 6Q8 2 2 5V20Q8 17 12 21Q16 17 22 20V5Q16 2 12 6V21',
 home:'M2 10L12 2L22 10M5 9V21H19V9M10 21V15H14V21',
 play:'M6 3L21 12L6 21Z',pause:'M7 4V20M16 4V20',plus:'M12 5V19M5 12H19',x:'M5 5L19 19M5 19L19 5',down:'M6 9L12 15L18 9',right:'M9 6L15 12L9 18',left:'M15 6L9 12L15 18',undo:'M9 4L3 10L9 16M3 10H14Q21 10 21 18',redo:'M15 4L21 10L15 16M21 10H10Q3 10 3 18',export:'M12 3V15M7 10L12 15L17 10M3 15V20H21V15',upload:'M12 15V3M7 8L12 3L17 8M3 15V20H21V15',check:'M4 13L9 18L20 6',
 cloud:'M6 18A5 5 0 0 1 6 8A7 7 0 0 1 19 10A4 4 0 0 1 19 18M8 15L11 18L16 12',
 star:'M10 3Q10 13 2 13Q10 13 10 22Q10 13 19 13Q10 13 10 3ZM19 2V8M16 5H22',
 list:'M3 5H5M9 5H21M3 12H5M9 12H21M3 19H5M9 19H21',
 image:'M3 3H21V21H3ZM3 18L10 11L15 16L18 13L21 16M17 8A2 2 0 1 1 13 8A2 2 0 1 1 17 8',
 voice:'M8 6A4 4 0 1 1 16 6V11A4 4 0 1 1 8 11ZM5 11Q5 18 12 18T19 11M12 18V22M9 22H15',
 sound:'M3 10V14M7 5V19M12 2V22M17 7V17M21 10V14',
 video:'M3 6H15V18H3ZM15 10L21 6V18L15 14',music:'M9 17V5L21 2V15M9 17A3 3 0 1 1 3 17A3 3 0 1 1 9 17M21 15A3 3 0 1 1 15 15A3 3 0 1 1 21 15',
 copy:'M8 8H21V21H8ZM4 16H3V3H16V4', settings:'M3 6H8M13 6H21M3 18H13M18 18H21M13 6A2.5 2.5 0 1 1 8 6A2.5 2.5 0 1 1 13 6M18 18A2.5 2.5 0 1 1 13 18A2.5 2.5 0 1 1 18 18',
 help:'M22 12A10 10 0 1 1 2 12A10 10 0 1 1 22 12M9 9Q9 6 12 6Q15 6 15 9C15 12 12 11 12 14M12 17V17.2',
 time:'M22 12A10 10 0 1 1 2 12A10 10 0 1 1 22 12M12 6V12L16 14',
 menu:'M3 6H21M3 12H21M3 18H21',more:'M5 12V12.2M12 12V12.2M19 12V12.2',
 expand:'M3 9V3H9M15 3H21V9M21 15V21H15M9 21H3V15',
 send:'M5 11L12 4L19 11M12 4V20',folder:'M3 3H9V9H3ZM15 3H21V9H15ZM3 15H9V21H3ZM15 18H21M18 15V21',
 cube:'M12 2L22 7V17L12 22L2 17V7ZM2 7L12 12L22 7M12 12V22'
}
function ico(k,w=18){return k?'<svg aria-hidden="true" width="'+w+'" height="'+w+'" viewBox="0 0 24 24" fill="'+(k==='play'?'currentColor':'none')+'" stroke="currentColor" stroke-width="'+(k==='more'?4:1.75)+'" stroke-linecap="round" stroke-linejoin="round"><path d="'+icons[k]+'"/></svg>':''}
const b=(op,label='',ic='',cl='',title='',disabled=false)=>'<button type="button" class="'+cl+'" data-op="'+esc(op)+'" '+(title?'aria-label="'+esc(title)+'" title="'+esc(title)+'"':'')+(disabled?' disabled':'')+'>'+ico(ic)+(label?'<span>'+esc(label)+'</span>':'')+'</button>'
const ib=(op,k,title,off=false)=>b(op,'',k,'icon',title,off)
const group=(...x)=>'<div class="row">'+x.join('')+'</div>'
const inp=(k,l,v='',ph='',type='text',attrs='')=>'<label>'+esc(l)+(type==='area'?'<textarea id="'+k+'" '+attrs+' placeholder="'+esc(ph)+'">'+esc(v)+'</textarea>':'<input id="'+k+'" type="'+type+'" '+attrs+' value="'+esc(v)+'" placeholder="'+esc(ph)+'">')+'</label>'
const sel=(k,l,val,options)=>'<label>'+esc(l)+'<select id="'+k+'">'+Object.entries(options).map(([v,n])=>'<option value="'+esc(v)+'" '+(String(val)===v?'selected':'')+'>'+esc(n)+'</option>').join('')+'</select></label>'
const val=id=>$('#'+id).value.trim()
const report=err=>toast(err.message||String(err),true)
function toast(msg,error=false){let el=$('#toast');el.hidden=false;el.classList.toggle('error',error);el.textContent=msg;clearTimeout(toastTimer);toastTimer=setTimeout(()=>el.hidden=true,error?8200:3200)}
const modal=$('#modal')
function pop(title,body,ok='',fn=null,wide=false){
 pauseDeck()
 modal.className=wide?'wide':''
 modal.innerHTML='<header><h2>'+esc(title)+'</h2>'+ib('close','x','Закрыть')+'</header><div class="inside">'+body+'</div>'+(ok?'<footer>'+b('close','Отмена')+b('submit',ok,'','lime')+'</footer>':'')+'<div role="alert" id="msg"></div>'
 modalFunc=fn
 decorateForecast(title)
 if(!modal.open)modal.showModal()
 modal.scrollTop=0
}
function failed(err){if(modal.open)$('#msg').textContent=err.message||String(err);else report(err)}
function pick(accept,multiple,fn){const el=$('#files');el.value='';el.accept=accept;el.multiple=multiple;chooseFiles=fn;el.click()}
function download(name,data){
 const el=document.createElement('a');el.download=clean(name);el.href=URL.createObjectURL(data instanceof Blob?data:new Blob([data],{type:'application/json'}));el.click();setTimeout(()=>URL.revokeObjectURL(el.href),60000)
}
async function request(path,body,asBlob=false){
 const r=await fetch('./'+path,{method:body===undefined?'GET':'POST',headers:{'X-Mime':body instanceof Blob?body.type:'','X-IZT':token,'Content-Type':body instanceof Blob?'application/octet-stream':'application/json'},body:body instanceof Blob?body:JSON.stringify(body)})
 if(path==='run'&&token&&body&&!['render','stage','film','native','sunoConnect','sunoDisconnect'].includes(body.op)){
 try{cloud.control=await request('meter')}catch{cloud.control=null}
 refreshRail()
 }
 if(!r.ok){const msg=await r.json().catch(()=>({}));throw Error(msg.error||'Ошибка студии '+r.status)}
 return asBlob?r.blob():r.json()
}
function localDB(){
 return new Promise((ok,no)=>{const a=indexedDB.open('izt-workspace-4',1);a.onupgradeneeded=()=>a.result.createObjectStore('studio');a.onerror=()=>no(a.error);a.onsuccess=()=>{db=a.result;ok()}})
}
function record(key,value){
 return new Promise((ok,no)=>{
 const tr=db.transaction('studio',value===undefined?'readonly':'readwrite'),store=tr.objectStore('studio')
 let result,conflict=false
 tr.oncomplete=()=>ok(result);tr.onabort=()=>no(Error(conflict?'Другая вкладка изменила фильм. Скачай копию перед обновлением.':'Не удалось сохранить. Проверь место на диске.'))
 if(key!=='workspace'&&value!==undefined){store.put(value,key);return}
 const q=store.get(key)
 q.onsuccess=()=>{result=q.result
 if(value===undefined)return
 if((result?.revision||0)!==value.revision-1){conflict=true;tr.abort();return}
 store.put(value,key)}
 })
}
function saved(msg,issue=false){let el=$('#saved');if(el){el.innerHTML=ico(issue?'help':'lock')+esc(msg);el.classList.toggle('problem',issue)}}
function persist(){
 markPlace()
 dirty=true;serial++;clearTimeout(pending);saved('Сохраняю…');pending=setTimeout(()=>flush().catch(report),350)
}
async function flush(){
 clearTimeout(pending)
 writes=writes.catch(()=>{}).then(async()=>{
 if(!dirty)return
 const n=serial,body={revision:revision+1,state:jsonCopy(state)}
 if(token)await request('db',body);else await record('workspace',body)
 revision++
 if(n===serial){dirty=false;saved(token?'На диске':'В браузере')}
 }).catch(err=>{saved('Сбой записи',true);throw err})
 return writes
}
const keyFor=(film,a)=>'asset/'+film.id+'/'+a.id
function getBlob(film,a){return token?request(keyFor(film,a),undefined,true):record(keyFor(film,a))}
function putBlob(film,a,blob){return token?request(keyFor(film,a),blob):record(keyFor(film,a),blob)}
function readData(blob){
 return new Promise((ok,no)=>{const rd=new FileReader();rd.onload=()=>ok(rd.result);rd.onerror=()=>no(rd.error);rd.readAsDataURL(blob)})
}
async function makeBlob(data){
 const m=/^data:([^;,]+);base64,/.exec(data)
 if(!m||!Object.values(types).includes(m[1]))throw Error('Неподдерживаемый тип файла')
 return new Blob([Uint8Array.from(atob(data.slice(m[0].length)),c=>c.charCodeAt(0))],{type:m[1]})
}
async function seed(film=state.studios[0].films[0]){
 const pic=new Image();pic.src='demo.webp';await pic.decode()
 for(let i=1;i<6;i++){
 const a=film.assets[i],canvas=document.createElement('canvas');canvas.width=586;canvas.height=438
 canvas.getContext('2d').drawImage(pic,Math.round(i%3*pic.width/3)+2,Math.floor(i/3)*444+2,586,438,0,0,586,438)
 const blob=await new Promise(ok=>canvas.toBlob(ok,'image/jpeg',.952))
 await putBlob(film,a,blob)
 }
 await seedStudio(film)
}
function snapshot(){return {state:jsonCopy(state),tab,ins}}
function remember(el){
 if(el&&lastInput===el)return
 lastInput=el;undo.push(snapshot());if(undo.length>40)undo.shift();redo.length=0;updateArrows()
}
function updateArrows(){for(const [k,l] of [['undo',undo],['redo',redo]]){const el=$('[data-op="'+k+'"]');if(el)el.disabled=!l.length}}
async function restore(from,to){
 if(!from.length)return
 to.push(snapshot());const x=from.pop();state=x.state;tab=x.tab;ins=x.ins;lastInput=null
 await openFilm();persist()
}
function current(){
 const list=[state.studios]
 ;[st,f,ep,sc,s]=state.cursor.map((id,i)=>{
 const values=list[i],item=values.find(o=>o.id===id)||values[0]
 if(!item)throw Error('Отсутствует объект проекта')
 state.cursor[i]=item.id;list.push(item[['films','episodes','scenes','shots'][i]])
 return item
 })
}
const urlOf=id=>media.get(id)||''
function keep(a,blob){
 if(!blob)throw Error('Файл недоступен. Восстанови резервную копию.')
 if(media.has(a.id))URL.revokeObjectURL(media.get(a.id))
 media.set(a.id,URL.createObjectURL(blob.slice(0,blob.size,a.mime)))
}
async function openFilm(sameFilm=false){
 destroyDeck();showRaw=false
 const n=++opening;current();scopeTakes(f)
 const visible=showAssets(),keepAlive=new Set(sameFilm?visible.map(a=>a.id):[])
 for(const [id,url] of media)if(!keepAlive.has(id)){URL.revokeObjectURL(url);media.delete(id)}
 const film=f
 for(const a of visible){
 if(media.has(a.id))continue
 if(n!==opening)return
 if(token){media.set(a.id,'./'+keyFor(film,a));continue}
 const blob=await getBlob(film,a);if(n!==opening)return
 if(blob)keep(a,blob)
 }
 draw()
}
function selectShot(i,paint=true){
 if(!sc.shots[i])return
 s=sc.shots[i];state.cursor[4]=s.id;ins='shot';if(paint){draw();persist()}
}
function scenePick(e,c){
 if(e!==ep){undo.length=redo.length=0;lastInput=null;search=filter='';showRaw=false}
 state.cursor.splice(2,3,e.id,c.id,c.shots[0].id);current();ins='shot';tab='board';draw()
}
async function switchFilm(a,film){
 modal.close();destroyDeck();state.cursor=[a.id,film.id,film.last||'','',''];current()
 if(ep.place?.length===2){state.cursor.splice(3,2,...ep.place);current()}
 tab='director';ins='shot';search=filter=''
 undo.length=redo.length=0;lastInput=null;await openFilm();persist()
}
function change(fn,paint=true){remember();fn();persist();if(paint)draw()}
const idx=()=>sc.shots.indexOf(s),duration=()=>sc.shots.reduce((a,x)=>a+x.frames,0)
const tc=n=>[Math.floor(n/f.fps/60),Math.floor(n/f.fps)%60,n%f.fps].map(pad).join(':')
const tone=v=>'<i class="dot d'+v+'"></i>'+statuses[v]
const nameShot=x=>x.title||x.action.slice(0,40)||'Новый план'
const img=(a,cl='')=>a&&urlOf(a.id)?'<img class="'+cl+'" alt="'+esc(a.name)+'" src="'+urlOf(a.id)+'">':ico('image',31)
function art(x){return x.image?img(asset(f,x.image)):chosen(x,'video')?'<video muted preload="metadata" playsinline src="'+urlOf(chosen(x,'video').asset)+'"></video>':ico('image',30)}
const sumAll=()=>f.episodes.flatMap(e=>e.scenes).flatMap(c=>c.shots).flatMap(x=>x.takes).reduce((a,t)=>a+t.cost,0)

function side(){return studioMenu()}
function header(){return studioTop()}
function heading(){
 return '<div class="heading"><h1>'+screens[tab]+'</h1>'+
 (tab==='board'?'<div class="push"></div>'+group(ib('grid','board','Сетка'),ib('list','list','Список'))+b('play:all','Просмотр','play','white')+b('add','План','plus','lime'):'')+
 (tab==='people'?b('person','Герой','plus','white right'):tab==='takes'?b('takeFile','Добавить дубль','plus','white right'):tab==='edit'?b('play:all','Просмотр','play','lime right'):'')+'</div>'
}
function sceneLine(){
 return '<div class="sceneLine">'+b('episodes',sceneTitle(),'down','direct scene')+'<span>'+sc.shots.length+' пл. <em>·</em> '+secs({frames:duration()},f)+' с</span><div class="push"></div>'+ib('prevscene','left','Предыдущая сцена',sc===ep.scenes[0])+ib('nextscene','right','Следующая сцена',sc===ep.scenes.at(-1))+ib('scene','plus','Добавить сцену')+'</div>'
}
function board(){return '<div class="cards '+viewMode+'">'+sc.shots.map((x,i)=>
 '<button draggable="true" data-pos="'+i+'" data-op="select:'+i+'" class="shot '+(s===x?'selected':'')+'">'+
 '<div class="art">'+art(x)+'<span class="number">'+pad(i+1)+'</span><span class="duration">'+secs(x,f)+' c</span></div><div class="describe"><strong>'+esc(nameShot(x))+'</strong><div><span>'+sizes[x.size]+'</span><span class="badge">'+tone(x.state)+'</span></div></div></button>').join('')+'</div>'+
 (sc.shots.length===1&&!s.image&&!s.action?'<div class="hint">Начни с текста сценария или загрузи первый кадр. '+b('tab:script','К сценарию','script','white')+'</div>':'')}
function strip(){
 const time=sc.shots.slice(0,idx()).reduce((a,x)=>a+x.frames,0)
 let n=0
 return '<section class="timeline"><div class="row">'+ib('start','left','Первый план')+ib('play','play','Смотреть с текущего плана')+ib('forward','right','Следующий план')+'<span class="clock"><b>'+tc(time)+'</b> / '+tc(duration())+'</span><div class="push"></div><small>'+f.fps+' fps　'+f.ratio+'</small>'+ib('tab:edit','edit','Открыть монтаж')+'</div><div class="scroll"><div class="track" style="min-width:'+Math.max(0,sc.shots.length*76)+'px">'+sc.shots.map((x,i)=>{
 const v='<button class="clip '+(s===x?'active':'')+'" draggable="true" data-pos="'+i+'" data-op="select:'+i+'" style="flex:'+x.frames+' 1 0"><small>'+secs({frames:n},f)+'с</small>'+art(x)+'<span>'+pad(i+1)+'</span></button>';n+=x.frames;return v
 }).join('')+'</div></div></section>'
}
function cardRef(a){
 return '<button class="ref" data-op="info:'+a.id+'" title="'+esc(a.name)+'">'+(kind(a)==='image'?img(a):ico(kind(a)==='video'?'video':kind(a)==='audio'?'sound':'cube'))+'</button>'
}
function inspector(){
 const r=references(f,s),i=idx(),clock=secs(s,f)
 return '<section class="inspector"><div class="row"><h2>План '+pad(i+1)+'</h2><div class="push"></div>'+ib('back','left','Назад',!i)+ib('forward','right','Вперёд',i===sc.shots.length-1)+ib('options','more','Действия с планом')+ib('hideins','x','Закрыть панель')+'</div>'+
 '<div class="subnav">'+[['shot','Постановка'],['refs','Исходники'],['ai','ИИ']].map(([k,l])=>b('ins:'+k,l,k==='ai'?'star':'',ins===k?'sel':'')).join('')+'</div>'+
 '<div class="scrollY">'+(ins==='refs'?refPanel():ins==='ai'?aiPanel():
 setupSwitches(clock)+
 inp('title','Название',s.title,'Коротко о плане')+inp('action','Действие',s.action,'Кто в кадре и что происходит?','area','rows="3"')+
 '<div class="paired">'+switchField('size','Крупность',sizes)+switchField('move','Камера',moves)+'</div>'+
 '<div id="auto"><div class="label">Референсы <small> · '+r.length+'</small></div><div class="refs">'+r.slice(0,4).map(cardRef).join('')+ib('ins:refs','plus','Подключить исходники')+'</div></div>'+
 '<details '+(s.camera?'open':'')+'><summary>Оптика и движение</summary>'+inp('camera','',s.camera,'Ракурс, фокусное расстояние…','area')+'</details>'+
 '<details '+(s.dialogue?'open':'')+'><summary>Реплики и звук</summary>'+inp('dialogue','Реплика',s.dialogue,'Текст реплики','area')+inp('sound','Звук',s.sound,'Атмосфера, шумы…')+'</details>'+
 '<div class="actions">'+b('frame','Кадр','image','white')+b('prompt','Промпт','script')+'</div>')+'</div>'+
 '<div class="bottom">'+b('generate','Создать дубль','star','lime fill')+'</div></section>'
}
function refPanel(){
 const refs=references(f,s)
 return '<p>По именам и меткам из текста плана. Нажми на карточку, чтобы задать правила подбора.</p>'+b('addFile','Добавить из файла','upload','white fill')+
 (s.image?'<div class="label">Основной кадр</div>'+group(cardRef(asset(f,s.image)),b('frame','Заменить'),ib('clear','x','Снять кадр')):b('frame','Выбрать кадр','image'))+
 (f.assets.length?sharedAssets().sort((a,b)=>Number(refs.includes(b))-Number(refs.includes(a))).map(a=>'<div class="row item">'+cardRef(a)+'<div class="grow">'+esc(a.name)+'<small>'+(s.refs.includes(a.id)?'Вручную':refs.includes(a)?'Автоматически':roles[a.role])+'</small></div>'+ib('link:'+a.id,refs.includes(a)?'x':'plus',refs.includes(a)?'Отвязать':'Включить в план')+'</div>').join(''):'')
}
function aiPanel(){
 return '<h3>Задача для ИИ</h3><p>Изменения попадут в план после твоего решения.</p>'+inp('task','Режиссёрская правка',s.task||'','Усиль паузу перед репликой, сохрани характер героя…','area','rows="4"')+b('direct','Предложить правку','star','white fill')+b('tab:team','Подготовить всю сцену','team','fill')+
 '<div class="label">В контексте</div><p>'+esc(f.name)+' · '+esc(ep.name)+' · '+esc(sc.name)+'</p><p>'+esc(shotPeople(f,s).map(p=>p.name).join(' · ')||'Герои пока не назначены')+'</p>'+
 b('prompt','Показать промпт','script','fill')+b('stage','Собрать 3D-сцену','cube','fill')+(s.aiLog?'<p>'+esc(s.aiLog)+'</p>':'')+access()
}
function access(){return token?'<small>Ключи хранятся на компьютере. Отправка запроса требует подтверждения.</small>':'<p>Для вызова моделей и экспорта MP4 открой <a href="'+release+'">версию для компьютера</a>. Проект можно перенести через «Экспорт».</p>'}
const release='https://github.com/zemcov68im-blip/IZT-AI-Studio-Toolkit/releases/tag/v5.8.0'
function scriptPage(){
 return '<section class="panel"><div class="row"><h2>Сценарий сцены</h2>'+ib('sceneEdit','settings','Название сцены')+'</div><p>Одна строка — один план. Можно указать секунды, действие, реплику, камеру и звук через |. Для свободного текста используй разбор с ИИ.</p>'+
 inp('script','',sc.script,'2 | Мира открывает дверь | Здесь кто-нибудь есть?\n3 | Лис выглядывает из-за двери','area','rows="10"')+
 '<div class="actions">'+b('parse','Разбить на планы','board','white')+b('aiScript','Разобрать с ИИ','star')+b('fromShots','Из планов','undo')+'</div></section><section class="panel"><h2>Планы сцены</h2><p>Перед заменой раскадровки ты увидишь результат. Для сохранения текущих дублей добавь новые планы в конец.</p>'+sc.shots.map((x,i)=>b('go:'+i,pad(i+1)+'　'+nameShot(x)+' · '+secs(x,f)+' с','video','rowBtn')).join('')+'</section>'
}
function peoplePage(){
 return '<p>Здесь хранятся паспорта героев. Подключи файлы из архива и укажи голос. Назови героя в действии или реплике, и студия добавит его утверждённые референсы в план.</p>'+
 (f.people.map((p,i)=>{
 const a=p.refs.map(id=>asset(f,id)).find(x=>kind(x)==='image')
 return '<article class="panel person">'+(a?img(a):ico('people',40))+'<div class="grow"><h2>'+esc(p.name)+'</h2><p>'+esc(p.look)+'</p><small>'+esc(p.voice||'Голос не выбран')+'</small>'+castFolders(p,i)+'<div class="actions">'+b('person:'+i,'Паспорт','people','hard')+b('castRefs:'+i,'Все файлы','archive','hard')+b('cast:'+i,s.cast.includes(p.id)?'Открепить':shotPeople(f,s).includes(p)?'В кадре по тексту':'В кадр',shotPeople(f,s).includes(p)?'check':'plus','',undefined,!s.cast.includes(p.id)&&shotPeople(f,s).includes(p))+'</div></div></article>'
 }).join('')||empty('Создай паспорт героя и выбери его изображения из архива.','person','Создать героя'))
}
function empty(text,cmd,title){return '<div class="blank"><p>'+esc(text)+'</p>'+b(cmd,title,'plus','white')+'</div>'}
function gallery(){
 const match=archiveFilter(),r=references(f,s),list=showAssets().filter(a=>match(a,filter)&&(!fileType||kind(a)===fileType)&&lower([a.name,a.note,a.tags].join(' ')).includes(lower(search)))
 return '<div class="gallery">'+list.map(a=>'<article><button class="art" data-op="info:'+a.id+'">'+(kind(a)==='image'?img(a):ico(kind(a)==='audio'?'sound':kind(a)==='video'?'video':'cube',42))+'</button><div class="item row"><div class="grow"><strong>'+esc(a.name)+'</strong><small>'+roles[a.role]+(a.episode?' · Эта серия':'')+(a.auto?' · Авто':'')+'</small></div>'+ib('link:'+a.id,r.includes(a)?'check':'plus',r.includes(a)?'Снять с плана':'В план')+'</div></article>').join('')+'</div>'+(!list.length?'<p>Ничего не найдено</p>':'')
}
const spend=()=> 'Серия $'+filmShots(ep).flatMap(x=>x.takes).reduce((a,t)=>a+t.cost,0).toFixed(2)+' · Весь фильм $'+sumAll().toFixed(2)
function takePage(){
 return '<p>План '+pad(idx()+1)+' · Расходы · <b>'+spend()+'</b>. Введи стоимость дублей вручную, включая отклонённые.</p>'+group(b('generate','Генерация','star','white'),b('compare','Сверить кадр','image'),b('filesTake','Из архива','archive'))+
 (s.takes.map((t,i)=>{
 const a=asset(f,t.asset)
 return '<article class="panel"><div class="row"><strong class="grow">'+tracks[t.track]+' · '+esc(a.name)+'</strong><span class="badge">'+(t.use?'<i class="dot d2"></i>В монтаже':t.reject?'Отклонён':'Дубль')+'</span></div>'+player(a,'take'+i)+'<div class="actions">'+b('use:'+i,'В монтаж','check',t.use?'lime':'white')+b('reject:'+i,'Отклонить')+ib('info:'+a.id,'archive','Открыть исходник')+ib('download:'+a.id,'export','Скачать')+'</div>'+group(inp('cost'+i,'Цена, $',t.cost,'','number','min="0" step="0.01"'),inp('review'+i,'Заметка',t.note,'Замечания'))+(t.report?'<p>'+esc(t.report)+'</p>':'')+'</article>'
 }).join('')||empty('Добавь видео, реплику, шумы или музыку с компьютера. Первый дубль на каждой дорожке сразу виден в монтаже.','takeFile','Добавить дубль'))
}
function player(a,id='media'){
 const tag=kind(a)==='video'?'video':kind(a)==='audio'?'audio':''
 return tag?'<'+tag+' controls playsinline preload="metadata" id="'+id+'" src="'+urlOf(a.id)+'"></'+tag+'>':kind(a)==='image'?img(a,'full'):'<p>'+esc(a.filename)+'</p>'
}
function memoryPage(){
 return '<div class="panel"><h2>Правила фильма</h2><p>Утверждённые сведения для всех сезонов. Стиль входит в промпты, память — в задания на режиссёрские правки.</p>'+inp('style','Визуальный стиль',f.style,'Палитра, свет, материалы…','area','rows="4"')+inp('memory','Мир и правила истории',f.memory,'Характеры, связи и принятые решения…','area','rows="8"')+b('episodes','Сезоны и серии','takes')+'</div>'
}
function teamPage(){
 const plans=directorPlan(f,sc)
 const route='<div class="panel"><div class="actions">'+b('tab:director','Режиссёрская','director','white')+b('journal','Журнал передач','history','hard')+'</div><p>Сцена · '+esc(summaryFor(sc))+'</p></div>'
 return route+'<div class="panel"><h2>Подготовка сцены</h2>'+(sc.brief?'<p><b>Задача режиссёра</b><br>'+esc(sc.brief)+'</p>':'')+group(b('brief',sc.brief?'Править задачу':'Дать задачу','pen','white'),b('directScene','Обсудить с ИИ','star','', '',!token))+'<p>Студия подбирает исходники, собирает задания и отмечает пропуски по каждому плану. Эта проверка работает без сети.</p>'+group(b('batch','Задания для всех планов','export','white'),b('dispatch','Раздать задачи','team','lime')+b('stage','3D-сцена','cube'))+'</div>'+
 jobsPanel()+plans.map(({i,title,inputs,people,missing})=>'<div class="panel"><h3>'+pad(i+1)+'　'+esc(title)+'</h3><p>Постановка · '+esc(sizes[sc.shots[i].size])+' · '+secs(sc.shots[i],f)+' с<br>В кадре · '+esc(people.map(p=>p.name).join(', ')||'—')+'</p><div class="refs">'+inputs.map(cardRef).join('')+'</div><p>'+esc(missing.join(' · ')||'Кадр и дорожки подготовлены')+'</p>'+b('go:'+i,'К плану','right')+'</div>').join('')
}
function draw(){
 destroyDeck()
 if(tab==='ideas')return drawIdeas()
 if(tab==='space')return drawSpace()
 if(tab==='director')return drawRoom()
 if(tab==='desk')return drawDesk()
 if(tab==='assistant')return drawAssistant()
 if(['frames','video','audioLab'].includes(tab))return drawLab()
 const main=$('.main'),pos=main?.dataset.tab===tab?main.scrollTop:0,scroll=$('.scroll')?.scrollLeft||0
 const content=({board,script:scriptPage,people:peoplePage,archive:archivePage,memory:memoryPage,edit:editPage,takes:takePage,team:teamPage})[tab]()
 $('#app').innerHTML=side()+'<div class="work">'+header()+'<div class="layout"><div class="desk"><main class="main" data-tab="'+tab+'">'+heading()+sceneLine()+content+'</main>'+strip()+'</div>'+inspector()+'</div></div>'
 $('.main').scrollTop=pos;$('.scroll').scrollLeft=scroll;document.title=f.name+' · IZT AI Studio'
 saved(dirty?'Сохраняю…':token?'На диске':'В браузере')
}

function films(){return filmLobby()}
function episodes(){return episodesHub()}
function settings(){
 pop('Моя студия',inp('sName','Студия',st.name)+inp('fName','Мультфильм',f.name)+group(sel('ratio','Формат',f.ratio,{'16:9':'16:9','9:16':'9:16','4:3':'4:3','1:1':'1:1'}),inp('fps','Кадров в секунду',f.fps,'','number','min="1" max="120"'))+
 '<p>'+(token?'Файлы на этом компьютере · '+esc(cloud.folder)+'<br>'+Object.entries(cloud.tools||{}).map(([k,v])=>esc(k)+' '+(v?'✓':'—')).join('　'):'Данные хранятся в этом браузере. До очистки данных сайта сохрани копию каждого фильма.')+'</p>'+access()+
 group(b('import','Импорт','upload'),b('backup','Скачать фильм','export','white'))+'<p><a href="classic.html" target="_blank" rel="noopener">Версия 3.0 ↗</a></p>','Применить',()=>{
 const fps=+val('fps');if(!val('sName')||!val('fName')||!Number.isInteger(fps)||fps>120||fps<1)throw Error('Проверь названия и частоту кадров')
 change(()=>{st.name=val('sName');f.name=val('fName');f.ratio=val('ratio')
 if(fps!==f.fps)for(const e of f.episodes)for(const c of e.scenes)for(const x of c.shots)x.frames=Math.max(1,Math.round(x.frames*fps/f.fps))
 f.fps=fps})
 })
}
function addScene(op,i){
 const newStudio=op==='studio',newFilm=op==='newfilm',a=state.studios[i]||st
 if(newStudio||newFilm){
 pop(newStudio?'Создать студию':'Новый мультфильм',(newStudio?inp('sn','Название студии','','Моя студия'):'<p>'+esc(a.name)+'</p>')+
 inp('fn','Название мультфильма или сериала','','Рабочее название')+inp('idea','Идея или начало сценария','','Начать можно с одной фразы','area')+'<p>Для фильма будет создан отдельный архив с первой серией и сценой.</p>','Открыть студию',async()=>{
 if(!val('fn')||(newStudio&&!val('sn')))throw Error('Введи название')
 const target=newStudio?mkStudio(val('sn')):a,film=mkFilm(val('fn'))
 if(target.films.some(o=>lower(o.name)===lower(film.name)))throw Error('Такой фильм уже есть')
 if(newStudio&&state.studios.some(o=>lower(o.name)===lower(target.name)))throw Error('Это название студии уже используется')
 film.episodes[0].scenes[0].script=val('idea')
 if(newStudio)state.studios.push(target)
 target.films.push(film);await switchFilm(target,film);tab='director';draw()
 });return
 }
 const makeEp=op==='episode',edit=op==='sceneEdit'
 pop(edit?'Переименовать':makeEp?'Новая серия':'Новая сцена',
 (makeEp||edit?group(inp('season','Сезон',ep.season,'','number','min="1"'),inp('episodeName','Название серии',edit?ep.name:'Серия '+(f.episodes.length+1))):'')+
 inp('sceneName','Название сцены',edit?sc.name:makeEp?'Начало':'Сцена '+(ep.scenes.length+1)),edit?'Сохранить':'Создать',()=>{
 const season=makeEp||edit?+val('season'):1
 if(!Number.isInteger(season)||season<1||!val('sceneName')||((makeEp||edit)&&!val('episodeName')))throw Error('Проверь названия и сезон')
 if(makeEp){
 const e=mkEpisode(val('episodeName'),season);e.scenes[0].name=val('sceneName')
 f.episodes.push(e);return loadEpisode(e)
 }
 change(()=>{
 if(edit){ep.name=val('episodeName');sc.name=val('sceneName');ep.season=season;return}
 const c=mkScene(val('sceneName'))
 ep.scenes.push(c)
 if(tab==='director'){state.cursor.splice(3,2,c.id,c.shots[0].id);current();markPlace()}
 else scenePick(ep,c)
 })
 })
}
function refCheck(list,ids){return '<div class="checks">'+list.map(a=>'<label class="row"><input type="checkbox" name="check" value="'+a.id+'" '+(ids.includes(a.id)?'checked':'')+'>'+ (kind(a)==='image'?img(a):ico('archive'))+esc(a.name)+'</label>').join('')+'</div>'}
function person(i){
 const p=f.people[i]||{id:uid(),refs:[]}
 pop('Паспорт героя',inp('pName','Имя',p.name,'Имя персонажа')+inp('also','Другие имена и формы через запятую',p.also,'Псевдоним, сокращение')+inp('look','Внешность и характер',p.look,'Что всегда сохранять в кадре?','area')+inp('pVoice','Голос ElevenLabs · ID',p.voice,'Необязательно')+inp('fishVoice','Голос Fish Audio · ID',p.fish,'Необязательно')+'<h3>Привязать исходники</h3>'+castPicker(p)+'<p>В сцену автоматически попадут только исходники с включённым автоподбором.</p>','Сохранить',()=>{
 if(!val('pName'))throw Error('Введи имя')
 change(()=>{Object.assign(p,{name:val('pName'),also:val('also'),look:val('look'),voice:val('pVoice'),fish:val('fishVoice'),refs:$$('[name=check]:checked').map(el=>el.value),boards:$$('[name=check]:checked').filter(el=>el.closest('[data-bank=storyboard]')).map(el=>el.value)});if(!f.people.includes(p))f.people.push(p)})
 },true)
}
function readInfo(){
 if(!val('aname'))throw Error('Введи имя')
 return {name:val('aname'),role:val('role'),tags:val('tags'),note:val('note'),auto:$('#autoBind').checked}
}
function info(a){
 pop('Исходник',player(a)+group(inp('aname','Название',a.name),sel('role','Назначение',a.role,roles))+
 inp('tags','Слова в сценарии через запятую',a.tags,'маяк, башня, маяка')+
 inp('note','Как использовать',a.note,'Например, сохранить только цвет костюма','area')+
 '<label class="row"><input type="checkbox" id="autoBind" '+(a.auto?'checked':'')+'>Подключать автоматически по названию, меткам и герою</label><div class="actions">'+
 (kind(a)==='image'?b('setframe:'+a.id,'Главный кадр','image'):'')+b('link:'+a.id,references(f,s).includes(a)?'Убрать из плана':'В план','board')+
 (a.episode?b('sourceShare:'+a.id,'Сделать общим для фильма','archive'):kind(a)==='image'?b('setCover:'+a.id,'Обложка фильма','films'):'')+b('download:'+a.id,'Скачать','export')+'</div><p>Исходный файл · '+esc(a.filename)+'</p>','Сохранить',()=>{
 change(()=>Object.assign(a,readInfo()))
 })
}
async function rememberFile(file,role,name){
 const ext=file.name.split('.').at(-1).toLowerCase(),mime=Object.hasOwn(types,ext)&&types[ext]
 if(!mime||!file.size||file.size>storageLimit)throw Error('Проверь формат и размер файла. Лимит — 100 МБ на файл.')
 const a={id:uid(),filename:file.name,mime,name:name||file.name.replace(/\.[^.]+$/,''),role:role||({image:'frame',video:'motion',audio:'sound',application:'model'})[mime.split('/')[0]]||'other',tags:'',note:'',auto:role!=='take'}
 if(role==='take'){a.episode=ep.id;a.auto=false}
 const blob=file.slice(0,file.size,mime)
 await putBlob(f,a,blob);if(token)media.set(a.id,'./'+keyFor(f,a));else keep(a,blob);return a
}
const allowed=Object.keys(types).map(x=>'.'+x).join(',')
function uploads(mode,preferred){
 pick(mode==='frame'?'.png,.jpg,.jpeg,.webp':mode==='take'?(preferred?(preferred==='video'?'video/*':'audio/*'):'video/*,audio/*'):allowed,mode==='archive',async files=>{
 const additions=[]
 for(const file of files){
 const a=await rememberFile(file,mode==='take'?'take':mode==='archive'&&filter&&filter!=='take'?filter:null)
 if(mode==='frame'&&kind(a)!=='image'||mode==='take'&&!['video','audio'].includes(kind(a)))throw Error('Этот формат не подходит')
 if(preferred&&kind(a)!==(preferred==='video'?'video':'audio'))throw Error('Выбери '+(preferred==='video'?'видео':'аудио'))
 additions.push(a)
 }
 if(mode==='archive'){search=fileType='';if(filter==='take')filter=''}
 change(()=>{f.assets.push(...additions);if(mode==='frame')s.image=additions[0].id})
 modal.close()
 if(mode==='take')selectTrack(additions[0],preferred)
 else if(mode==='archive'&&additions.length===1)info(additions[0])
 else toast('Добавлено файлов · '+additions.length)
 })
}
function selectTrack(a,preferred){
 const video=kind(a)==='video'
 pop('Новый дубль',player(a)+sel('track','Дорожка',video?'video':preferred||(a.role==='music'?'music':a.role==='sound'?'sound':'voice'),video?{video:'Видео'}:{voice:'Речь',sound:'Шумы',music:'Музыка'})+inp('price','Стоимость, USD',0,'','number','step=".01" min="0"'),'Добавить к плану',()=>{
 change(()=>{const t=addTake(s,a,val('track'));t.cost=Math.max(0,+val('price')||0);if(tab==='video'&&video)s.screenTake=t.id;else tab=preferred?'desk':'takes'})
 })
}
function chooser(frame){
 const list=showAssets().filter(a=>frame?kind(a)==='image':['video','audio'].includes(kind(a)))
 pop(frame?'Основной кадр':'Дубль из архива',b(frame?'loadFrame':'takeFile','Загрузить с диска','upload','white')+'<div class="gallery">'+list.map(a=>'<button class="choice" data-op="'+(frame?'setframe:':'track:')+a.id+'">'+(frame?img(a):ico(kind(a)==='video'?'video':'sound'))+'<span>'+esc(a.name)+'</span></button>').join('')+'</div>',null,null,true)
}
function importBox(){
 pick('.json',false,async files=>{
 const src=JSON.parse(await files[0].text())
 if(src.format==='izt-reference-library'){
 const list=src.items,worlds=[...new Set(list.map(a=>a.world))],options=worlds.map(x=>x||'Без названия')
 pop('Перенос библиотеки',sel('world','Выбери один мир для «'+esc(f.name)+'»',0,options)+'<p>Материалы попадут только в открытый мультфильм.</p>','Добавить',async()=>{
 const items=list.filter(a=>a.world===worlds[+val('world')]),aa=[]
 for(const r of items){const a=await rememberFile(new File([await makeBlob(r.data)],r.filename),Object.hasOwn(roles,r.category)?r.category:'other',r.name);a.note=r.note;aa.push(a)}
 change(()=>{f.assets.push(...aa);tab='archive'});toast('Добавлено · '+aa.length)
 });return
 }
 let film,filesMap
 if(src.format==='izt-film-4'){film=checkFilm(src.film);filesMap=new Map(Object.entries(src.files))}
 else{const tmp=convertOld(src);film=tmp.f;filesMap=tmp.files}
 film.id=uid();delete film.demo;delete film.sample
 if(st.films.some(p=>p.name===film.name))film.name+=' · Копия'
 for(const a of film.assets){const blob=await makeBlob(filesMap.get(a.id));if(blob.type!==a.mime||blob.size>storageLimit)throw Error('Проверь файл '+a.filename);await putBlob(film,a,blob)}
 st.films.push(film);await switchFilm(st,film);toast('Фильм открыт · '+film.name)
 })
}
async function backup(){
 const files=Object.create(null)
 for(const a of f.assets){const blob=await getBlob(f,a);files[a.id]=await readData(blob.slice(0,blob.size,a.mime))}
 download('IZT-'+f.name+'.json',JSON.stringify({format:'izt-film-4',film:f,files}))
}
function applyDraft(shots,report=''){
 if(!shots.length||shots.length>500)throw Error('Проверь сценарий')
 const fresh=sc.shots.length===1&&!s.image&&!s.action&&!s.takes.length&&!s.refs.length&&!s.dialogue&&!s.camera&&!s.sound&&!s.cast.length&&!s.title
 const defaults=shots.map(x=>{
 const candidates=references(f,x).filter(a=>kind(a)==='image'&&a.role==='frame')
 return candidates.length===1?candidates[0].id:''
 })
 const matched=defaults.filter(Boolean).length
 pop('Проверить раскадровку','<p>'+esc(report)+'</p><p>'+shots.length+' пл. · '+secs({frames:shots.reduce((a,x)=>a+x.frames,0)},f)+' с</p>'+shots.map((x,i)=>'<div class="panel"><b>'+pad(i+1)+' · '+secs(x,f)+' с</b><p>'+esc([x.action,x.dialogue,x.camera,x.sound].filter(Boolean).join(' / '))+'</p>'+'<div class="refs">'+references(f,x).map(a=>'<span class="ref" title="'+esc(a.name)+'">'+(kind(a)==='image'?img(a):ico('archive'))+'</span>').join('')+'</div>'+'</div>').join('')+
 (matched?'<label class="row"><input type="checkbox" checked id="defaultFrames">Назначить кадры при единственном совпадении · '+matched+'</label>':'')+
 '<label class="row"><input type="checkbox" id="autoTasks" '+(sc.tasks?'':'checked')+'>Подготовить задачи по пяти отделам'+(sc.tasks?' заново со сбросом отметок':'')+'</label>'+
 (!fresh?'<label class="row"><input id="replace"  type="checkbox">Заменить текущие планы и дубли этой сцены</label>':''),fresh?'Создать раскадровку':'Применить',()=>{
 change(()=>{
 if(fresh||$('#replace')?.checked)sc.shots=[]
 if($('#defaultFrames')?.checked)shots.forEach((x,i)=>x.image=defaults[i])
 sc.shots.push(...shots);selectShot(sc.shots.length-shots.length,false);tab='board'
 if($('#autoTasks').checked)prepareTasks()
 })
 toast($('#autoTasks').checked?'Задачи готовы в разделе «Производство»':'Планы готовы к работе')
 })
}
function promptBox(){
 pop('Промпт · план '+pad(idx()+1),inp('request','Текст по текущей постановке',promptFor(f,s),'','area','rows="11"')+group(b('copyPrompt','Копировать','copy'),b('text','TXT','export'))+'<p>Правки в этом окне можно скопировать или скачать. Запрос при генерации редактируется отдельно.</p>')
}
function help(){
 pop('Начни с одной сцены','<p>Сейчас открыт фильм «'+esc(f.name)+'» в студии «'+esc(st.name)+'».</p>'+
 [['films','1. Мои студии','Создай студию, фильм или открой копию 3.0.'],['tab:script','2. Сценарий','Введи действия. Проверь предложенные планы.'],['tab:archive','3. Архив','Загрузи исходники и укажи метки.'],['tab:board','4. Раскадровка','Выбери план, назначь кадр, измени параметры.'],['tab:takes','5. Дубли','Добавь видео и звук. Выбери версии для монтажа.'],['tab:director','6. Режиссёрская','Передай текст режиссёру или промпт художнику. Проверь результат справа и отправь его в следующий отдел.'],['tab:desk','Цвет и звук','Выбери план на плёнке. Вращай ручку вверх или вправо, двойной щелчок вернёт ноль. Кнопка + под каналом добавляет дорожку. Пробел — пуск и пауза. Стрелки — по кадру.'],['tab:edit','7. Монтаж','Задай точку входа, титр и длительность.'],['episodes','8. Серии','Здесь можно создать серию и открыть любую сцену. Кнопка «Смотреть серию» проигрывает все её сцены.']].map(([k,title,d])=>b(k,title,'right','rowBtn')+'<p>'+d+'</p>').join('')+'<p>Ctrl+Z отменяет последнее действие. Сделай резервную копию фильма через «Экспорт».</p>')
}

function goPage(k){if(k==='archive')fileType=filter=search='';tab=k;modal.close();draw()}
function reorder(a,z){
 if(z<0||z>=sc.shots.length||a===z)return
 change(()=>{const item=sc.shots.splice(a,1)[0];sc.shots.splice(z,0,item);selectShot(z,false)})
}
function toggle(arr,id){if(arr.includes(id))arr.splice(arr.indexOf(id),1);else arr.push(id)}
function prepareTasks(keep=false){
 const previous=keep?sc.tasks||[]:[]
 const departments=['Сценарист','Оператор','Художник','Звукорежиссёр','Монтажёр']
 const lines=directorPlan(f,sc).flatMap(({i,inputs,missing})=>{
 const x=sc.shots[i]
 return [x.dialogue||x.action||'Заполни действие',sizes[x.size]+' план · '+moves[x.move]+' '+x.camera,[x.cuePrompt,inputs.map(a=>a.name).join(', ')].filter(Boolean).join(' · ')||'Создай кадр',x.sound||'Определи фон',secs(x,f)+' c · '+(missing.join(', ')||'К просмотру')].map((body,n)=>({body,role:departments[n],id:x.id,plan:i+1}))
 })
 for(const task of lines){
 task.body=(sc.brief?sc.brief+' · ':'')+task.body
 task.done=previous.some(o=>o.done&&o.id===task.id&&o.role===task.role&&o.body===task.body)
 }
 sc.tasks=lines;sc.taskSource=taskStamp()
}
function taskStamp(){return (sc.brief||'')+JSON.stringify(sc.shots.map(x=>[x.id,promptFor(f,x),x.image,x.takes.map(t=>[t.id,t.use])]))}
function jobProgress(){return 'Выполнено '+sc.tasks.filter(t=>t.done).length+' из '+sc.tasks.length}
function jobsPanel(){
 if(!sc.tasks)return ''
 return '<div class="panel"><div class="row"><h3>Задачи по отделам</h3>'+b('tasks','Обновить','redo','right')+'</div><div class="progress" id="jobProgress">'+jobProgress()+'</div><p>Локальный список для команды. У неизменённых задач отметки сохраняются.</p>'+(sc.taskSource!==taskStamp()?'<p class="problem">Планы изменились. Обнови задания.</p>':'')+sc.tasks.map((t,i)=>'<label class="row job"><input type="checkbox" id="job'+i+'" '+(t.done?'checked':'')+'><span><b>'+esc(pad(t.plan))+' · '+esc(t.role)+'</b> '+esc(t.body)+'</span></label>').join('')+'</div>'
}
function options(){
 pop('План '+pad(idx()+1),group(b('duplicate','Дублировать','copy'),b('moveL','Сдвинуть','left'),b('moveR','Сдвинуть','right'))+'<p>Перетаскивай планы на доске или шкале. При дублировании сохраняются исходники без платных дублей.</p>'+b('delete','Удалить план','','danger','',sc.shots.length===1))
}
async function cmd(op,k,z){
 const i=+k,a=asset(f,k),t=s.takes[i],list=sc.shots
 switch(op){
 case 'menu':return $('aside').classList.toggle('show')
 case 'close':return modal.close()
 case 'submit':{const fn=modalFunc;const result=await fn();if(modalFunc===fn&&result!==false)modal.close();return}
 case 'help':return help()
 case 'grid':case 'list':viewMode=op;return draw()
 case 'films':return films()
 case 'studio':case 'newfilm':case 'episode':case 'scene':case 'sceneEdit':return addScene(op,i)
 case 'episodes':return episodes()
 case 'film':{const st2=state.studios[i];return switchFilm(st2,st2.films[+z])}
 case 'scenePick':modal.close();return loadEpisode(f.episodes[i],f.episodes[i].scenes[+z])
 case 'prevscene':case 'nextscene':scenePick(ep,ep.scenes[ep.scenes.indexOf(sc)+(op==='nextscene'?1:-1)]);persist();return
 case 'tab':return goPage(k)
 case 'go':tab='board';return selectShot(i)
 case 'select':selectShot(i);if(innerWidth<980)$('.inspector')?.classList.add('show');return
 case 'hideins':return $('.inspector').classList.remove('show')
 case 'start':return selectShot(0)
 case 'forward':return selectShot(idx()+1)
 case 'back':return selectShot(idx()-1)
 case 'ins':ins=k;draw();$('.inspector').classList.add('show');return
 case 'settings':return settings()
 case 'undo':return restore(undo,redo)
 case 'redo':return restore(redo,undo)
 case 'options':return options()
 case 'moveL':case 'moveR':modal.close();return reorder(idx(),idx()+(op==='moveL'?-1:1))
 case 'add':case 'duplicate':{
 modal.close()
 const x=op==='add'?makeShot({frames:f.fps*3}):{...jsonCopy(s),id:uid(),state:0,takes:[],start:0}
 delete x.route
 change(()=>{const n=idx()+1;list.splice(n,0,x);selectShot(n,false);tab='board'})
 $('.selected')?.scrollIntoView({block:'nearest'});$('.inspector').classList.add('show');$('#action')?.focus();return}
 case 'delete':if(list.length>1&&confirm('Убрать план и его дубли из сцены? Файлы останутся в архиве.')){modal.close();change(()=>{const n=idx();list.splice(n,1);selectShot(Math.min(n,list.length-1),false)})}return
 case 'person':return person(i)
 case 'cast':return change(()=>toggle(s.cast,f.people[i].id))
 case 'parse':return applyDraft(parseScript(sc.script,f.fps))
 case 'fromShots':if(sc.script&&!confirm('Обновить текст из текущих планов?'))return;return change(()=>sc.script=list.map(x=>[secs(x,f),x.action,x.dialogue,x.camera,x.sound].join(' | ')).join('\n'))
 case 'addFile':return uploads('archive')
 case 'takeFile':return uploads('take')
 case 'loadFrame':return uploads('frame')
 case 'frame':case 'filesTake':return chooser(op==='frame')
 case 'clear':return change(()=>s.image='')
 case 'setframe':{const edits=modal.open&&$('#aname')?readInfo():{};modal.close();return change(()=>{Object.assign(a,edits);s.image=a.id;delete s.frameResult})}
 case 'info':return info(a)
 case 'link':{
 const has=references(f,s).includes(a),edits=modal.open&&$('#aname')?readInfo():{}
 modal.close();return change(()=>{Object.assign(a,edits);s.refs=s.refs.filter(id=>id!==a.id);s.skip=s.skip.filter(id=>id!==a.id);(has?s.skip:s.refs).push(a.id)})}
 case 'track':return selectTrack(a)
 case 'download':return download(a.filename,await getBlob(f,a))
 case 'use':case 'reject':return change(()=>{if(op==='use')s.takes.forEach(y=>{if(y.track===t.track)y.use=false});t.reject=op==='reject';t.use=!t.reject})
 case 'import':return importBox()
 case 'backup':return backup()
 case 'prompt':return promptBox()
 case 'copyPrompt':await navigator.clipboard.writeText(val('request'));$('#msg').textContent='Текст скопирован';return
 case 'text':return download('План-'+pad(idx()+1)+'.txt',new Blob([val('request')],{type:'text/plain'}))
 case 'batch':return download('Задания-'+sc.name+'.txt',new Blob([(sc.brief?sc.brief+'\n\n':'')+directorPlan(f,sc).map(x=>pad(x.i+1)+' · '+x.title+'\n'+x.prompt).join('\n\n')],{type:'text/plain'}))
 case 'tasks':modal.close();return change(()=>prepareTasks(true))
 case 'dispatch':return dispatchBox()
 case 'play':return playEdit(k==='all'?0:idx())
 case 'export':return exportBox()
 case 'mp4':case 'sceneMP4':return renderMovie(op==='mp4')
 case 'generate':return generateBox(k)
 case 'directScene':case 'direct':case 'compare':case 'aiScript':return intelligence(op)
 case 'stage':return stageBox()
 case 'cut':return cutShot()
 case 'overlay':return overlayBox()
 case 'mixTake':return selectTrack(asset(f,z),k)
 case 'setCover':modal.close();return change(()=>f.cover=a.id)
 default:return switchCommand(op,k,z)
 }
}
async function guard(fn){
 if(busy)return
 busy=true
 try{
 const result=fn()
 if(result instanceof Promise){
 document.body.classList.add('waiting')
 await result
 }
 }catch(err){failed(err)}
 finally{busy=false;document.body.classList.remove('waiting')}
}
document.addEventListener('click',e=>{
 if(busy)return
 const target=e.target.closest('[data-op]')
 if(!e.target.closest('aside')&&target?.dataset.op!=='menu')$('aside')?.classList.remove('show')
 if(!target||target.disabled)return
 if(target.closest('aside'))$('aside').classList.remove('show')
 if(modal.open&&target.dataset.op!=='close')$('#msg').textContent=''
 guard(()=>cmd(...target.dataset.op.split(':')))
})
$('#files').onchange=e=>{const files=Array.from(e.target.files);if(files.length)guard(()=>chooseFiles(files))}
document.addEventListener('focusout',()=>{lastInput=null})
function control(el){
 if(busy||modal.open||atelierInput(el)||el.id==='labScene'&&knobInput(el)||setDeskInput(el)||roomField(el)||specialField(el)||productionField(el)||chatField(el))return
 const k=el.id,v=el.value
 if(k==='filter'||k==='search'){
 if(k==='filter')filter=v;else search=v
 $('#gallery').innerHTML=gallery();return
 }
 const match=k.match(/^(job|cost|review|gain|offset)(\d+)$/)
 if(match){
 const [,key,i]=match
 remember(el)
 if(key==='job'){sc.tasks[i].done=el.checked;$('#jobProgress').textContent=jobProgress()}
 else s.takes[i][key==='review'?'note':key]=key==='review'?v:Math.min(key==='gain'?2:key==='offset'?86399:1e6,Math.max(key==='offset'?-86399:0,+v||0))
 }else if(['script','style','memory','title','task','action','dialogue','sound','camera','caption','start','mute','grade','fade','size','move','state','seconds'].includes(k)){
 if(k==='seconds'&&!(+v>0&&+v<=3600))return
 const target=['style','memory'].includes(k)?f:k==='script'?sc:s
 remember(el)
 if(k==='seconds')s.frames=Math.max(1,Math.round(+v*f.fps))
 else target[k]=['mute','fade'].includes(k)?el.checked:['size','move','state'].includes(k)?+v:k==='start'?Math.min(86400,Math.max(0,+v||0)):v
 if(['size','move','seconds'].includes(k))showSetting(k)
 }else return
 persist()
}
document.addEventListener('input',e=>control(e.target))
document.addEventListener('change',e=>{
 const el=e.target
 if(el.closest('.atelier, .ideasMain')||el.id==='labScene'||el.closest('main.lab')||el.id==='durationBar'||el.id==='filmPlan'||el.id==='vidDraft'||el.closest('.assistantPanel'))return
 if(el.id==='roomText'||el.id==='roomPlan')return
 if(el.dataset.fader||el.dataset.dial){lastInput=null;return}
 if(el.id==='generator')return genFields()
 if(el.id==='model'){
 const [lo,hi]=cuts[el.value],dur=$('#secondsGen')
 dur.min=lo;dur.max=hi;dur.value=videoLength(el.value);$('#summarySettings').textContent=ratioLabel(el.value)+' · '+summarySettings('video',el.value);$('#sendList').innerHTML=manifest(videoBundle(el.value))+videoReview(el.value);dur.disabled=autoSeconds(el.value,poseMode(el.value));refreshRail()
 return
 }
 if(el.id==='stageEngine')return
 if(el.id==='modelOverride')return
 if(tab==='edit'&&['caption','grade','start'].includes(el.id))$('.editpreview').innerHTML=visual(s)+b('play','Смотреть отсюда','play','white')
 if(modal.open||busy||el.id==='files'||el.id==='search'||el.id==='filter'||el.id==='script'||el.id==='task'||el.id==='memory'||el.id==='style'||el.id.startsWith('job'))return
 // Only repaint the other pane. Do not remove the control about to receive a click.
 if(el.closest('.inspector')){
 if(el.id==='seconds'){el.value=secs(s,f);showSetting('seconds')}
 if(tab==='board'){
 const card=$('.shot.selected')
 if(card){
 card.querySelector('.describe strong').textContent=nameShot(s)
 card.querySelector('.duration').textContent=secs(s,f)+' с'
 card.querySelector('.describe div span').textContent=sizes[s.size]
 card.querySelector('.badge').innerHTML=tone(s.state)
 if(s.action)$('.hint')?.remove()
 }
 }
 if(el.id==='seconds'){
 const left=$('.scroll').scrollLeft;$('.timeline').outerHTML=strip();$('.scroll').scrollLeft=left
 $('.sceneLine').outerHTML=sceneLine()
 }
 if(tab==='edit')$('.editpreview').innerHTML=visual(s)+b('play','Смотреть отсюда','play','white')
 if($('#auto')){const r=references(f,s);$('#auto .refs').innerHTML=r.slice(0,4).map(cardRef).join('')+ib('ins:refs','plus','Добавить');$('#auto small').textContent=' · '+r.length}
 }else if(el.id.startsWith('cost'))$('.main p b').textContent=spend()
})
modal.addEventListener('cancel',e=>{if(busy)e.preventDefault()})
let drag
document.addEventListener('dragstart',e=>{drag=e.target.closest('[data-pos]')?.dataset.pos;if(drag!==undefined)e.dataTransfer.setData('text/plain',drag)})
document.addEventListener('dragover',e=>{if(drag!==undefined)e.preventDefault()})
document.addEventListener('drop',e=>{e.preventDefault();const n=e.target.closest('[data-pos]')?.dataset.pos;if(n!==undefined&&drag!==undefined&&!busy)reorder(+drag,+n);drag=undefined})
document.addEventListener('dragend',()=>drag=undefined)
document.addEventListener('keydown',e=>{
 if(deskKey(e))return
 if(e.key==='Escape'){$('aside')?.classList.remove('show');$('.inspector')?.classList.remove('show')}
 if(busy||modal.open||e.target.matches('textarea,input,select'))return
 if((e.ctrlKey||e.metaKey)&&/^[zy]$/i.test(e.key)){e.preventDefault();guard(()=>cmd(e.key.toLowerCase()==='y'||e.shiftKey?'redo':'undo'))}
 if((e.key==='ArrowRight'||e.key==='ArrowLeft')&&tab!=='assistant'&&tab!=='ideas')selectShot(idx()+(e.key==='ArrowRight'?1:-1))
})
window.addEventListener('beforeunload',e=>{if(dirty||busy){e.preventDefault();e.returnValue=''}})
document.addEventListener('visibilitychange',()=>{if(dirty&&document.hidden)flush().catch(report)})
async function init(){
 if(location.protocol==='file:')throw Error('Для запуска на компьютере распакуй архив и открой start.bat. Для версии 3.0 открой classic.html.')
 if(!token)await localDB()
 const data=token?await request('db'):await record('workspace')
 if(token)cloud=data
 revision=data?.revision||0
 if(data?.state)state=data.state
 else{state=demo();await seed();dirty=true;await flush()}
 await openFilm()
}
window.addEventListener('DOMContentLoaded',()=>init().catch(err=>{$('#app').innerHTML='<div class="loading">'+esc(err.message)+'<a href="classic.html">Открыть 3.0</a></div>';console.error(err)}))

