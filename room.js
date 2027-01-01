'use strict'
// A local handoff keeps the delivered text separate from the next edit.
// Scripts belong to a scene. An image brief travels with one shot only.
Object.assign(icons,{
 desk:'M5 3V12M5 17V21M2 12H8V17H2ZM12 3V6M12 11V21M9 6H15V11H9ZM19 3V13M19 18V21M16 13H22V18H16Z',
 history:'M3 5V11H9M3 10A9 9 0 1 1 5 18M12 7V12L16 14',
 paint:'M3 19C9 19 3 14 10 14L12 16Q12 22 3 19ZM10 14L19 3Q22 1 21 5L12 16',
 sync:'M4 5V11H10M4 10Q6 2 14 4Q17 5 19 8M20 19V13H14M20 14Q18 22 10 20Q7 19 5 16',
 page:'M4 3H14L20 9V21H4ZM14 3V9H20M8 13H16M8 17H13',
 receipt:'M4 4H20V20H4ZM8 12L11 15L17 9'
})
screens.desk='Цвет и звук'
const departments=['Автор','Режиссёр','Художник','Звукорежиссёр','Монтажёр','Просмотр']
const stations=['Текст','Режиссура','Изображение','Звук','Монтаж']
const stationIcon=['script','takes','paint','sound','edit']
const destinations=['','режиссёру','художнику','звукорежиссёру','монтажёру']
const byShot=()=>sc.writing==='prompt'
const recipient=()=>byShot()?s:sc
const draftText=()=>byShot()?promptFor(f,s):sc.script
const routeOf=()=>recipient().route
const stageOf=()=>routeOf()?.step||0
const needsSend=()=>!!routeOf()&&draftText().trim()!==routeOf().source
const coveredPlans=()=>byShot()?[s]:sc.shots
const lengthOf=plans=>secs({frames:plans.reduce((n,x)=>n+x.frames,0)},f)
const formatTime=t=>new Date(t).toLocaleTimeString('ru-RU',{hour:'2-digit',minute:'2-digit'})
const workLabel=(r,stale=false)=>stale?'Есть правки':!r?'Черновик':r.step===5?'На просмотре':departments[r.step]
const activeSource=x=>chosen(x,'video')?.asset||x.image
const materialName=(x,k)=>asset(f,chosen(x,k)?.asset)?.name
const sameLines=(a,x)=>a.action===x.action&&a.dialogue===x.dialogue&&x.frames===a.frames&&(!a.camera||x.camera===a.camera)&&(!a.sound||x.sound===a.sound)
const emptyScene=()=>sc.shots.length===1&&!activeSource(s)&&!s.takes.length&&!s.action&&!s.dialogue&&!s.camera&&!s.sound&&!s.refs.length&&!s.title&&!s.cast.length&&!s.caption&&!s.overlay
function breakdown(text){
 const proposed=parseScript(text,f.fps)
 const same=proposed.length===sc.shots.length&&proposed.every((x,i)=>sameLines(x,sc.shots[i]))
 return {plans:same?sc.shots:proposed,same}
}
function receiptText(step,plans){
 if(step===1||byShot()&&step===2)return draftText().trim()
 return plans.map((x,i)=>{
 const head=pad(byShot()?idx()+1:i+1)+' · '+secs(x,f)+' с'
 if(step===2)return head+'\n'+promptFor(f,x)
 if(step===3)return [head,x.dialogue&&'Реплика — '+x.dialogue,x.sound&&'Фон — '+x.sound,'Кадр — '+(asset(f,activeSource(x))?.name||'пока нет'),...listInputs(f,x).filter(a=>kind(a)==='audio').map(a=>'Референс — '+a.name)].filter(Boolean).join('\n')
 return [head,nameShot(x),asset(f,activeSource(x))?.name||'Текстовый эскиз',...Object.keys(tracks).filter(k=>chosen(x,k)).map(k=>tracks[k]+' — '+materialName(x,k)+' · '+Math.round(mixFor(x,k)*100)+'%')].join('\n')
 }).join('\n\n')
}
function passTo(step,restart=false){
 const owner=recipient(),source=draftText().trim(),prev=owner.route
 const stamp=Date.now(),from=restart?0:prev?.step||0
 const log=[...(prev?.log||[]),{from,to:step,stamp}].slice(-30)
 const plans=coveredPlans(),incoming=receiptText(step,plans)
 const inputs=step===1?[]:[...new Set(plans.flatMap(x=>[
 ...listInputs(f,x).map(a=>a.id),
 ...(step>=3?[activeSource(x),x.overlay,...x.takes.filter(t=>t.use).map(t=>t.asset)]:[])
 ]).filter(Boolean))]
 owner.route={step,stamp,source,incoming,log,inputs}
 if(step>=2)prepareTasks(true)
}
function showDelivery(){
 if(typeof matchMedia==='function'&&matchMedia('(max-width: 940px)').matches){
 $('.receiver')?.scrollIntoView({block:'start'})
 $('.station.lit')?.scrollIntoView({block:'nearest',inline:'center'})
 }
}
function startRoute(){
 const text=draftText().trim()
 if(!text){$('#roomText').focus();return toast(byShot()?'Напиши промпт для плана':'Напиши хотя бы одну строку сценария',true)}
 if(!byShot())breakdown(text)
 change(()=>passTo(byShot()?2:1,true))
 showDelivery()
}
function commitBreakdown(plans,same,asNew=false){
 change(()=>{
 if(asNew){
 const previous=sc,c=mkScene(sc.name+' · Вариант '+(ep.scenes.length+1))
 c.script=previous.script;c.route=jsonCopy(previous.route);c.brief=previous.brief||''
 ep.scenes.splice(ep.scenes.indexOf(previous)+1,0,c)
 state.cursor[3]=c.id;current()
 }
 if(!same){sc.shots=plans;selectShot(0,false)}
 passTo(2)
 })
 showDelivery()
}
function approveRoute(){
 const step=stageOf()
 if(!step||needsSend())return startRoute()
 if(step===1){
 const {plans,same}=breakdown(routeOf().source)
 if(!same&&!emptyScene()){
 return pop('Сохранить текущий монтаж?', '<p>В сцене уже есть планы. Сохрани вариант отдельной сценой, чтобы оставить прежний монтаж и дубли. Вариант войдёт в просмотр серии.</p>'+
 b('swapPlans','Заменить планы в этой сцене','sync','hard danger')+'<p>При замене прежние планы и привязки дублей исчезнут из монтажа. Файлы останутся в архиве.</p>','Создать вариант',()=>commitBreakdown(plans,false,true))
 }
 return commitBreakdown(plans,same)
 }
 if(step<5){change(()=>passTo(step+1));showDelivery()}
 else return playEdit(byShot()?idx():0)
}
function showJournal(){
 const entries=[]
 for(const [owner,title] of [[sc,'Сценарий'],...sc.shots.map((x,i)=>[x,'План '+pad(i+1)])]){
 for(const item of owner.route?.log||[])entries.push({...item,title})
 }
 const rows=entries.sort((a,b)=>b.stamp-a.stamp).map(({from,to,stamp,title})=>'<div class="record">'+ico('check')+'<div><b>'+departments[from]+' → '+departments[to]+'</b><small>'+title+' · '+esc(new Date(stamp).toLocaleString('ru-RU'))+'</small></div></div>').join('')
 pop('Журнал сцены','<p>'+esc(episodeTitle(ep))+' · '+esc(sc.name)+'</p>'+(rows||'<p>Пока нет передач. Начни с текста в левом окне.</p>')+'<p>Здесь записаны передачи между отделами в этом проекте. По 30 последних записей для сценария и каждого плана. Внешним исполнителям сообщения не отправляются.</p>')
}
function seeReceipt(){
 const r=routeOf()
 if(!r)return
 const ids=new Set(r.inputs||[])
 const files=showAssets().filter(a=>ids.has(a.id))
 const refs=files.length?'<p>Исходники на момент передачи · '+files.length+'</p><div class="transferFiles">'+files.map(a=>'<div>'+cardRef(a)+'<small>'+esc(a.name)+'</small></div>').join('')+'</div>':''
 pop('Получено · '+departments[r.step],'<p>'+esc(sceneTitle())+' · '+esc(new Date(r.stamp).toLocaleString('ru-RU'))+'</p><pre class="packet">'+esc(r.incoming)+'</pre>'+refs+b('packet','Скачать задание','export','white'),null,null,true)
}
function seeStation(n){
 const step=stageOf()
 if(n===0){$('#roomText').focus();$('#roomText').scrollIntoView({block:'nearest'});return}
 if(step===n)return seeReceipt()
 const info=[
 '', 'Проверяет длину сцены, разбирает текст по планам. Нажми «Передать режиссёру», чтобы получить разбор сценария.',
 'Получает промпты, кадры, героев и подобранные по меткам материалы. Выбери рисунок или видеодубль для каждого плана.',
 'Получает список реплик и звуков. Добавь дорожки, отрегулируй громкость и прослушай сцену.',
 'Получает порядок планов с длительностью и выбранными дорожками. Проверь склейки и покажи черновик.'
 ]
 const button=['','Сценарий','Раскадровка','Цвет и звук','Монтаж'][n]
 const page=['','script','board','desk','edit'][n]
 const back=n<step&&(!byShot()||n>=2)&&!needsSend()
 pop(departments[n],'<p>'+info[n]+'</p>'+b('tab:'+page,button,stationIcon[n],'white')+(back?'<p>Можно вернуть задание на доработку. Монтаж и исходники сохранятся.</p>'+b('returnStage:'+n,'Вернуть в работу','undo','hard'):''))
}
function episodeOverview(){
 const items=ep.scenes.map((c,i)=>{
 const pics=c.shots.filter(activeSource).length,approved=c.shots.filter(x=>x.state===2).length
 const todo=c.shots.filter(x=>x.dialogue&&!chosen(x,'voice')).length
 const script=workLabel(c.route,c.route&&c.script.trim()!==c.route.source)
 const prompts=c.shots.map((x,j)=>x.route?b('inspect:'+i+'-'+j,'План '+pad(j+1)+' · '+workLabel(x.route,promptFor(f,x).trim()!==x.route.source),'pen','hard'):'').join('')
 return '<section><h3>'+pad(i+1)+'　'+esc(c.name)+' · '+lengthOf(c.shots)+' с</h3>'+
 '<p>Есть кадр или видео у '+pics+' из '+c.shots.length+'　·　Утверждено '+approved+'　·　Реплик без озвучки '+todo+'</p>'+
 '<div>'+b('inspect:'+i,'Сценарий · '+script,'page','hard white')+prompts+'</div></section>'
 }).join('')
 pop('Обзор серии · '+episodeTitle(ep),'<p>Открой сценарий сцены или отдельное задание по плану. Подсчёт относится только к этой серии.</p><div class="overview">'+items+'</div>',null,null,true)
}
function inspectRoute(k){
 const [i,j]=k.split('-').map(Number),scene=ep.scenes[i],shot=scene.shots[j]
 modal.close()
 scene.writing=shot?'prompt':'script'
 state.cursor.splice(3,2,scene.id,shot?.id||scene.shots[0].id)
 current();markPlace();persist();draw()
}
function roomSteps(){
 const pos=stageOf(),stale=needsSend()
 return stations.map((name,i)=>{
 const skipped=byShot()&&i===1,done=!skipped&&i<pos,active=pos===i
 const flag=skipped?'Пропущено':i===0&&stale?'Есть правки':active?(i?'Получено':'Редактировать'):done?'Передано':'Открыть'
 return '<button class="station '+(done?'done ':'')+(active?'lit':'')+'" data-op="station:'+i+'" title="'+esc(i?departments[i]:'Редактор')+'">'+ico(stationIcon[i],21)+'<div><strong>'+name+'</strong><small>'+flag+'</small></div>'+(done?ico('check',15):'<i></i>')+'</button>'
 }).join('')
}
function summaryFor(c){
 const routes=[c.route,...c.shots.map(x=>x.route)].filter(Boolean).sort((a,b)=>b.stamp-a.stamp)
 const r=routes[0]
 if(!r)return 'Черновик'
 const x=c.shots.find(x=>x.route===r)
 return workLabel(r,(x?promptFor(f,x):c.script).trim()!==r.source)
}
function roomScenes(){
 return '<section class="sceneRack metal"><div class="rackTitle"><b>'+ico('films')+'Сцены серии</b><small>'+ep.scenes.length+'　·　'+clockText(totalFrames(ep))+'</small><div class="push"></div>'+b('overview','Обзор серии','films','hard')+b('episodes','Все серии','down','hard')+b('scene','Сцена','plus','hard white')+'</div><div class="roomScenes">'+ep.scenes.map((c,i)=>{
 const pic=c.shots.find(x=>x.image)||c.shots.find(activeSource)
 return '<button class="sceneKey '+(c===sc?'chosen':'')+'" data-op="focusScene:'+i+'">'+(pic?art(pic):ico('board',24))+'<div><strong>'+pad(i+1)+'　'+esc(c.name)+'</strong><small>'+lengthOf(c.shots)+' с · '+summaryFor(c)+'</small></div></button>'
 }).join('')+'</div></section>'
}
function roomStats(){
 if(byShot())return 'План '+pad(idx()+1)+' · '+secs(s,f)+' с　/　'+listInputs(f,s).length+' файлов'
 const t=sc.script.trim()
 if(!t)return 'Новая сцена · одна строка на план'
 try{const shots=parseScript(t,f.fps);return 'Планов '+shots.length+'　/　'+lengthOf(shots)+' с　/　'+f.fps+' FPS'}
 catch{return 'Проверь длительность и разделители'}
}
function sendKey(){
 if(stageOf()&&!needsSend())return b('inbox','Получено · '+formatTime(routeOf().stamp),'receipt','hard accepted','Открыть переданное задание')
 return b('sendRoom',needsSend()?'Передать правки':byShot()?'Передать художнику':'Передать режиссёру','send','hard lime')
}
function roomWriter(){
 const pk=byShot()
 return '<section class="metal stationMonitor writer"><div class="bezel">'+brass()+'<b>01　Авторская</b><div class="push"></div>'+b('expandText','Развернуть','expand','hard')+brass()+'</div>'+
 '<div class="writerPanel"><div class="writerSwitch">'+b('writing:script','Сценарий','page','hard '+(!pk?'white':''))+b('writing:prompt','Промпт плана','pen','hard '+(pk?'white':''))+'</div>'+
 (pk?'<div class="choosePlan">'+sel('roomPlan','',idx(),Object.fromEntries(sc.shots.map((x,i)=>[i,pad(i+1)+' · '+nameShot(x)])))+b('restoreText','Авто','sync','hard','Восстановить промпт из плана')+'</div>':'')+
 '<textarea id="roomText" spellcheck="true" aria-label="'+(pk?'Промпт плана':'Сценарий сцены')+'" placeholder="'+(pk?'Опиши кадр, движение камеры и действие…':'Напиши, что происходит в сцене. Каждый новый план начни с новой строки.&#10;&#10;Например&#10;2 | Девочка замечает огонь маяка&#10;3 | Белый лис бежит к мосту')+'">'+esc(draftText())+'</textarea>'+
 '<div class="sheetStats" id="roomStats">'+roomStats()+'</div></div>'+
 '<div class="monitorFoot">'+(token?b(pk?'generate:image':'aiScript',pk?'Создать кадр':'Разбор с ИИ','star','hard'):b('roomHelp','Как работать','help','hard'))+'<div class="push"></div><div id="sendKey">'+sendKey()+'</div></div></section>'
}

function stagePreview(x){
 const file=asset(f,activeSource(x))
 const image=file?(kind(file)==='video'?'<video muted playsinline preload="metadata" src="'+urlOf(file.id)+'"></video>':img(file)):''
 return '<div class="roomPicture '+(image?'':'noPic')+'">'+image+'<div class="roomOverlay">'+(image?'<span>ПЛАН '+pad(sc.shots.indexOf(x)+1)+'　/　'+secs(x,f)+' С</span>':'<b>'+ico('board',24)+'Пока нет кадра</b>')+
 (image?b('play:all','Просмотр сцены','play','hard'):b('frame','Выбрать кадр','image','hard white'))+'</div></div>'
}
function orderRow(x,i,step){
 const n=byShot()?idx():i
 let note='',title=x.title||x.action||'План '+pad(n+1),action=''
 if(step===1){
 note=[x.dialogue,x.camera,x.sound].filter(Boolean).join(' · ')
 title=x.action;action='<strong class="runtime">'+secs(x,f)+' с</strong>'
 }else if(step===2){
 const files=listInputs(f,x).filter(a=>kind(a)==='image')
 note=files.length?'Образцы · '+files.map(a=>a.name).join(', '):'Подбери образец в архиве'
 title=asset(f,activeSource(x))?.name||'Нужен кадр'
 action=b('artPlan:'+n,activeSource(x)?'Открыть':'Назначить','image','hard')
 }else if(step===3){
 title=x.dialogue||x.sound||'Без реплики'
 note=[x.dialogue&&!chosen(x,'voice')?'Нужен голос':'',x.sound&&!chosen(x,'sound')?'Нужны шумы':'',...['voice','sound','music'].map(k=>materialName(x,k))].filter(Boolean).join(' · ')||'Нет звуковых дорожек'
 action=b('mixPlan:'+n,'Пульт','desk','hard')
 }else{
 title=nameShot(x)
 note=(activeSource(x)?'В монтаже':'Эскиз по тексту')+' · '+secs(x,f)+' с'
 action=b('cutPlan:'+n,'Монтаж','edit','hard')
 }
 return '<div class="orderRow"><span>'+pad(n+1)+'</span><div><b>'+esc(title)+'</b>'+(note?'<small>'+esc(note)+'</small>':'')+'</div>'+action+'</div>'
}
function stageContent(){
 const step=stageOf(),r=routeOf(),plans=step===1?breakdown(r.source).plans:coveredPlans()
 const missing=plans.filter(x=>!activeSource(x)).length
 const status=['Подготовка',plans.length+' пл. · '+lengthOf(plans)+' с','Кадры · '+(plans.length-missing)+' из '+plans.length,'Звуковой лист','Черновой монтаж','Версия для просмотра'][step]
 const head=!step?'Кому передать работу?':departments[step]
 const from=r?.log.at(-1)?.from??0
 const sent=step?'<div class="dispatch" role="status">'+ico('check',15)+departments[from]+ico('right',13)+departments[step]+'　·　'+formatTime(r.stamp)+(needsSend()?'　·　Есть правки':'')+'</div>':''
 const line=!step?(byShot()?'Художник получит промпт выбранного плана и его референсы.':'Режиссёр получит сценарий, разобьёт текст на планы и рассчитает хронометраж.'):[
 '','Проверь действие и длительность. Передача художнику применит разбивку к сцене.',
 'К планам подобраны исходники по героям и меткам. Назначь кадры или продолжай с эскизами.',
 'Выбери реплики и шумы. Каждая дорожка привязана к своему плану.',
 missing?'Планов без картинки · '+missing+'. При просмотре будет виден текст.':'Проверь склейки, титры и звук перед просмотром.',
 'Проверь результат. Экспорт MP4 доступен на компьютере для планов с изображением или видео.'
 ][step]
 const next=!step?b('tab:team','Производство','team','hard white'):needsSend()?b('sendRoom','Передать правки','send','hard lime'):step===5?b('play:all','Смотреть сцену','play','hard lime'):b('nextRoom',step===4?'На просмотр':'Передать '+destinations[step+1],'right','hard lime')
 const tool=!step?b('tab:board','Раскадровка','board','hard'):step===1?b('tab:script','К сценарию','script','hard'):step===2?b('artPlan:'+idx(),'Кадр','image','hard'):step===3?b('tab:desk','Пульт','desk','hard'):b('tab:edit','Монтаж','edit','hard')
 return '<div class="receiverScroll'+(step?' delivered':'')+'">'+stagePreview(s)+sent+'<div class="reportHead"><h2>'+head+'</h2><strong>'+status+'</strong></div>'+
 '<p>'+esc(line)+'</p>'+(step?'<div class="orderList">'+plans.map((x,i)=>orderRow(x,i,step)).join('')+'</div>':'<div class="nextStop">'+ico('send')+'<b>Автор</b>'+ico('right')+'<b>'+departments[byShot()?2:1]+'</b></div>')+'</div>'+
 '<div class="monitorFoot">'+tool+'<div class="push"></div>'+next+'</div>'
}
function roomReceiver(){
 return '<section class="metal stationMonitor receiver"><div class="bezel">'+brass()+'<b>02　Производство</b><div class="push"></div>'+(stageOf()?b('inbox','Входящее','receipt','hard'):b('overview','Обзор серии','films','hard'))+brass()+'</div><div class="receive" id="received">'+stageContent()+'</div></section>'
}
function drawRoom(){
 const markup='<main class="roomSpace"><div class="roomTitle">'+b('episodes',sceneTitle(),'down','hard scene direct')+'<div class="push"></div><small>'+ico('lock',14)+'Внутри студии</small>'+b('journal','Журнал','history','hard')+b('tab:desk','Цвет и звук','desk','white hard')+'</div>'+
 '<div class="monitors">'+roomWriter()+roomReceiver()+'</div>'+
 '<nav aria-label="Передача работы" id="stationKeys" class="stations metal">'+roomSteps()+'</nav>'+roomScenes()+'</main>'
 $('#app').innerHTML=side()+'<div class="work">'+header()+markup+'</div>'
 document.title=ep.name+' · '+f.name+' · Режиссёрская'
 saved(dirty?'Сохраняю…':token?'На диске':'В браузере')
 const keys=$('.roomScenes'),selected=keys.querySelector('.chosen')
 if(selected)keys.scrollLeft=selected.offsetLeft-keys.offsetLeft-8
}
function roomField(el){
 if(el.id==='roomPlan'){selectShot(+el.value);persist();return true}
 if(el.id!=='roomText')return false
 const stale=needsSend()
 remember(el)
 if(byShot())s.cuePrompt=el.value
 else sc.script=el.value
 persist()
 $('#roomStats').textContent=roomStats()
 if(stale!==needsSend()){
 $('#sendKey').innerHTML=sendKey()
 $('#received').innerHTML=stageContent()
 $('#stationKeys').innerHTML=roomSteps()
 $('.sceneRack').outerHTML=roomScenes()
 }
 return true
}
function roomHelp(){
 pop('Как передать сцену','<p>1. Слева напиши сценарий. Один план на строку. Можно указать секунды, действие, реплику, камеру и звук через |.</p><pre class="packet">2 | Мира видит огонёк | Смотри!\n3 | Лис бежит к мосту</pre>'+
 '<p>2. Нажми «Передать режиссёру». Справа появятся планы и длительности. Проверь их перед передачей художнику.</p>'+
 '<p>3. Для одного кадра выбери «Промпт плана». У него своя передача художнику. Входящее показывает точный текст, журнал — историю.</p>'+
 '<p>4. На пульте внизу можно открыть любой отдел и вернуть задание на доработку. Нажми «Цвет и звук» для настройки изображения и дорожек.</p>'+
 '<p>Задания переходят между разделами проекта. Локально студия разбирает текст по строкам и подбирает файлы по меткам. ИИ в настольной версии вызывается отдельно с подтверждением.</p>')
}
function roomCommand(op,k){
 const n=Number(k)
 switch(op){
 case 'overview':return episodeOverview()
 case 'inspect':return inspectRoute(k)
 case 'roomHelp':return roomHelp()
 case 'focusScene':return loadEpisode(ep,ep.scenes[n])
 case 'expandText':return pop(byShot()?'Промпт плана':'Сценарий сцены',inp('wideText','',draftText(),'','area','rows="18"'),'Применить',()=>{
 const el=$('#roomText');el.value=$('#wideText').value;roomField(el)
 },true)
 case 'writing':sc.writing=k;persist();return draw()
 case 'restoreText':return change(()=>{delete s.cuePrompt})
 case 'journal':return showJournal()
 case 'inbox':return seeReceipt()
 case 'packet':return download('Задание-'+sc.name+'.txt',new Blob([routeOf().incoming],{type:'text/plain;charset=utf-8'}))
 case 'station':return seeStation(n)
 case 'returnStage':modal.close();if(n>0&&n<stageOf()&&!needsSend())change(()=>passTo(n));return
 case 'sendRoom':return startRoute()
 case 'nextRoom':return approveRoute()
 case 'swapPlans':if(confirm('Заменить планы в текущей сцене? Сохранятся файлы в архиве.')){
 const {plans,same}=breakdown(routeOf().source)
 modal.close();commitBreakdown(plans,same)
 }return
 case 'artPlan':selectShot(n);return chooser(true)
 case 'mixPlan':tab='desk';return selectShot(n)
 case 'cutPlan':tab='edit';return selectShot(n)
 }
}


// Monitor calibration is local. The test chart and test signal are never takes.
function chart(x,c){
 return '<div class="calibration"><div class="testPattern"><div class="testBars"></div><div class="testStrip"></div></div><section class="cue"><span>Проверка цвета · в фильме не появится</span><strong>'+esc(synopsis(x,c).slice(0,200))+'</strong><div class="firstSteps">'+b('frame','Выбрать кадр','image','white')+b('attach:video','Видео','video','hard')+'</div></section></div>'
}
let probe=null
function finishProbe(){
 const p=probe
 if(!p)return
 probe=null
 clearTimeout(p.timer);cancelAnimationFrame(p.raf)
 if(p.src){try{p.src.stop()}catch{}p.src.disconnect()}
 if(p.el){p.el.pause();p.el.removeAttribute('src');p.el.load();p.source?.disconnect()}
 p.level?.disconnect();p.meter?.disconnect()
 p.bar.style.height='0%';p.button.innerHTML=p.title;p.button.classList.remove('hearing')
}
function probeLevel(){
 if(!probe)return
 const v=quiet?0:mixFor(s,probe.k)
 if(probe.level)probe.level.gain.value=v*(probe.src ? .085 : 1)
 else if(probe.el)probe.el.volume=Math.min(1,v)
}
function watchProbe(p){
 if(probe!==p||!p.meter)return
 p.meter.getFloatTimeDomainData(p.buffer)
 const v=Math.sqrt(p.buffer.reduce((n,x)=>n+x*x,0)/p.buffer.length)
 p.bar.style.height=clipValue(100+32*Math.log10(Math.max(v,1e-5)),0,100)+'%'
 p.raf=requestAnimationFrame(()=>watchProbe(p))
}
function audition(k){
 const toggle=probe?.k===k
 pauseDeck()
 if(toggle)return
 if(quiet)return toast('Включи звук просмотра под монитором')
 if(s.off?.[k]||k==='video'&&s.mute)return toast('Сначала включи этот канал кнопкой с динамиком')
 unlockSound()
 const t=chosen(s,k),channel=$('.channel[data-key="'+k+'"]'),button=channel.querySelector('.hear')
 const p=probe={k,button,title:button.innerHTML,bar:channel.querySelector('em')}
 button.classList.add('hearing');button.innerHTML=ico('stop',13)+'Стоп'
 try{
 if(t){
 p.el=new Audio(urlOf(t.asset))
 routeAudio(p)
 p.el.currentTime=k==='video'?s.start:Math.max(0,-(t.offset||0))
 p.el.onended=()=>{if(probe===p)finishProbe()}
 probeLevel()
 p.el.play().catch(()=>{if(probe===p){finishProbe();toast('Нет звука. Проверь файл и кодек.',true)}})
 }else{
 if(!audioBus)throw Error('Для проверки звука нужен браузер с Web Audio')
 const buffer=audioBus.createBuffer(1,audioBus.sampleRate,audioBus.sampleRate)
 const wave=buffer.getChannelData(0)
 let prev=0
 for(let i=0;i<wave.length;i++){prev=.78*prev+.22*(2*Math.random()-1);wave[i]=prev}
 p.src=audioBus.createBufferSource();p.src.buffer=buffer;p.src.loop=true
 p.level=audioBus.createGain();p.meter=audioBus.createAnalyser();p.meter.fftSize=256
 p.buffer=new Float32Array(256);p.src.connect(p.level).connect(p.meter).connect(audioBus.destination)
 probeLevel();p.src.start()
 toast('Пробный шум · 5 с. В фильм не попадёт.')
 }
 watchProbe(p);p.timer=setTimeout(finishProbe,5000)
 }catch(err){finishProbe();throw err}
}
function moveFader(el,n){
 const value=clipValue(Math.round(n),0,100)
 if(value===+el.value)return
 el.value=value;el.dispatchEvent(new Event('input',{bubbles:true}))
}
document.addEventListener('pointerdown',e=>{
 const el=e.target.closest('[data-fader]')
 if(!el||busy||modal.open||e.button!==0)return
 e.preventDefault();el.focus({preventScroll:true});el.setPointerCapture(e.pointerId)
 const r=el.parentNode.getBoundingClientRect()
 const pos=ev=>100*(r.bottom-ev.clientY)/r.height
 const offset=Math.abs(pos(e)-el.value)*r.height/100<11?el.value-pos(e):0
 moveFader(el,pos(e)+offset)
 el.onpointermove=ev=>{if(el.hasPointerCapture(ev.pointerId))moveFader(el,pos(ev)+offset)}
 el.onlostpointercapture=()=>{el.onpointermove=null;lastInput=null}
})
document.addEventListener('wheel',e=>{
 const el=e.target.closest('.deskRange')
 if(!el||busy||modal.open||!e.deltaY||e.ctrlKey||e.metaKey)return
 e.preventDefault()
 const v=Number(el.value)-Math.sign(e.deltaY)*(e.shiftKey?1:3)
 if(el.dataset.dial)scrollKnob(el,v)
 else moveFader(el,v)
},{passive:false})

