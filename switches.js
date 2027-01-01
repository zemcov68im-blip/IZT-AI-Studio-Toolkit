'use strict'
// A visit to another panel never dispatches, approves or rewinds a task.
const stageNames=['Текст','Режиссура','Изображение','Звук','Монтаж','Просмотр']
const stageSymbols=['script','takes','paint','sound','edit','play']
const stagePages=['script','board','video','desk','edit','edit']
let browsing=null
const routeKey=()=>[f.id,ep.id,sc.id,recipient().id,stageOf(),routeOf()?.stamp].join('/')
const viewed=()=>browsing?.key===routeKey()?browsing.step:stageOf()
const slots=()=>byShot()?[0,2,3,4,5]:[0,1,2,3,4,5]
function reviewStep(step){
 if(!slots().includes(step))return
 browsing=step===stageOf()?null:{key:routeKey(),step}
 if(visitLog[visitPos]?.tab==='director')visitLog[visitPos].step=step
 $('#received').innerHTML=stageContent()
 $('#stationKeys').innerHTML=roomSteps()
 $('.receiver .bezel').innerHTML=receiveTitle()
 if(step===0){$('#roomText').focus();$('#roomText').scrollIntoView({block:'nearest'})}
 else showDelivery()
}
function stageNav(){
 const seq=slots(),pos=seq.indexOf(viewed())
 return b('peek:'+seq[pos-1],'','left','hard prevNext','Предыдущий этап',pos===0)+
 b('peek:'+seq[pos+1],'','right','hard prevNext','Следующий этап',pos===seq.length-1)
}
function receiveTitle(){
 const alt=viewed()!==stageOf()
 return brass()+'<b>02　Производство</b><div class="push"></div>'+
 (alt?b('peek:'+stageOf(),'К текущему','sync','hard'):stageOf()?b('inbox','Входящее','receipt','hard'):b('overview','Обзор серии','films','hard'))+stageNav()+brass()
}
function peekContent(step){
 const current=stageOf(),r=routeOf(),back=step>0&&step<current&&!needsSend()
 const text=step===0?draftText():''
 let plans=coveredPlans()
 if(step===1&&current===1)plans=breakdown(r.source).plans
 const titles=['Авторская','Режиссура','Изображение','Звук','Монтаж','Просмотр']
 const actions=['Править текст','Править планы','Видеогенераторы','Цвет и звук','К монтажу','Смотреть сцену']
 const action=step===0?'editAuthor':step===5?'play:all':'tab:'+stagePages[step]
 const help=['Слева можно изменить текст и передать его заново.','Проверь действие, камеру и длительность. Планы редактируются в раскадровке.','Назначь кадры или открой панель видео.','Открой пульт нужного плана, чтобы проверить дорожки.','Проверь порядок планов и склейки.','Просмотри текущую версию. Статус заданий не изменится.']
 return '<div class="receiverScroll delivered">'+stagePreview(s)+'<div class="dispatch peek" role="status">'+ico('guide',14)+'Проверка　·　Текущий этап — '+stageNames[current]+'</div>'+
 '<div class="reportHead"><h2>'+titles[step]+'</h2><strong>'+lengthOf(plans)+' с</strong></div>'+
 '<p>'+help[step]+'</p>'+(step?'<div class="orderList">'+plans.map((x,i)=>orderRow(x,i,step)).join('')+'</div>':'<pre class="packet posted">'+esc(text||'Текст пока пуст')+'</pre>')+'</div>'+
 '<div class="monitorFoot">'+b(action,actions[step],stageSymbols[step],'hard white')+'<div class="push"></div>'+
 (back?b('returnStage:'+step,'Вернуть в работу','undo','hard lime'):b('peek:'+current,'К этапу «'+stageNames[current]+'»','right','hard'))+'</div>'
}
function roomSteps(){
 const pos=stageOf(),view=viewed(),stale=needsSend()
 return slots().map(i=>{
 const done=i<pos,active=view===i
 const flag=i===0&&stale?'Есть правки':i===pos?(i===0?'Редактировать':i===5?'Готов к показу':'Получено'):active?'Проверка':done?'Передано':'Открыть'
 return '<button class="station '+(done?'done ':'')+(active?'lit':'')+'" data-op="station:'+i+'" aria-pressed="'+active+'" title="'+stageNames[i]+' · '+flag+'">'+ico(stageSymbols[i],20)+'<div><strong>'+stageNames[i]+'</strong><small>'+flag+'</small></div><i></i></button>'
 }).join('')
}
// The panel history remembers the selected plan, independently of undo/redo.
let visitLog=[],visitPos=-1,visitScope='',jumping=false
function noteVisit(){
 const scope=[st.id,f.id,ep.id].join('/')
 if(scope!==visitScope){visitScope=scope;visitLog=[];visitPos=-1}
 if(jumping)return
 const prev=visitLog[visitPos],v={tab,ins,scene:sc.id,shot:s.id,writing:sc.writing||'script',step:viewed(),scope}
 if(prev?.scene===v.scene&&prev.tab===tab){visitLog[visitPos]=v;return}
 visitLog.splice(++visitPos);visitLog.push(v)
 if(visitLog.length>50){visitLog.shift();visitPos--}
}
function movePanel(delta){
 const i=visitPos+delta,v=visitLog[i]
 if(!v||v.scope!==visitScope)return
 const c=ep.scenes.find(c=>c.id===v.scene)
 if(!c){visitLog.splice(i,1);if(delta<0)visitPos--;return movePanel(delta)}
 visitPos=i
 jumping=true
 try{
 state.cursor.splice(3,2,c.id,c.shots.find(x=>x.id===v.shot)?.id||c.shots[0].id);current()
 tab=v.tab;ins=v.ins
 if(tab==='director'){sc.writing=v.writing;browsing=slots().includes(v.step)&&v.step!==stageOf()?{key:routeKey(),step:v.step}:null}
 persist();draw()
 }finally{jumping=false}
}
function panelNav(){
 noteVisit()
 return '<div class="visit">'+b('panel:-1','','left','hard','Предыдущая панель',visitPos<=0)+b('panel:1','','right','hard','Следующая панель',visitPos>=visitLog.length-1)+'</div>'
}
function switchField(id,label,items){
 const n=s[id]
 return '<div class="positionSwitch" data-slider="'+id+'"><div class="posHead"><span>'+label+'</span><output for="'+id+'">'+items[n]+'</output></div><div class="ruler">'+
 b('stepField:'+id+':-1','','left','hard','Предыдущее значение · '+label,!n)+
 '<input type="range" min="0" max="'+(items.length-1)+'" step="1" id="'+id+'" value="'+n+'" aria-label="'+label+'" aria-valuetext="'+items[n]+'">'+
 b('stepField:'+id+':1','','right','hard','Следующее значение · '+label,n===items.length-1)+'</div></div>'
}
function setupSwitches(clock){
 return '<div class="positionSwitch statusSwitch"><div class="posHead">Статус плана</div><div class="statusKeys" role="group" aria-label="Статус плана">'+statuses.map((x,i)=>'<button data-op="setState:'+i+'" aria-pressed="'+(s.state===i)+'"><i></i>'+x+'</button>').join('')+'</div></div>'+
 '<div class="positionSwitch secondsSwitch"><div class="posHead"><label for="seconds">Длина, с</label><small id="lenFrames">'+s.frames+' кадр.</small></div><div class="ruler">'+
 b('stepField:seconds:-1','','minus','hard','Укоротить на кадр')+'<input type="range" id="durationBar" aria-label="Длина плана в кадрах" min="1" max="'+Math.max(f.fps*15,s.frames)+'" value="'+s.frames+'">'+
 b('stepField:seconds:1','','plus','hard','Удлинить на кадр')+'<input id="seconds" type="number" step="0.01" min="0.001" max="3600" value="'+clock+'"></div></div>'
}
function showSetting(k){
 if(!$('.inspector'))return
 if(k==='state'){
 $$('.statusKeys button').forEach((el,i)=>el.setAttribute('aria-pressed',String(i===s.state)))
 }else if(k==='move'||k==='size'){
 const input=$('#'+k),items=k==='size'?sizes:moves
 if(!input)return
 const section=input.closest('.positionSwitch')
 section.querySelector('output').textContent=items[s[k]]
 input.setAttribute('aria-valuetext',items[s[k]])
 section.querySelector('button').disabled=!s[k]
 section.querySelector('button:last-child').disabled=s[k]===items.length-1
 }else if(k==='seconds'&&$('#durationBar')){
 const bar=$('#durationBar')
 bar.max=Math.max(+bar.max,s.frames);bar.value=s.frames
 $('#lenFrames').textContent=s.frames+' кадр.'
 }
 const card=$('.shot.selected')
 if(card){
 card.querySelector('.duration').textContent=secs(s,f)+' с'
 card.querySelector('.describe div span').textContent=sizes[s.size]
 card.querySelector('.badge').innerHTML=tone(s.state)
 }
}
function adjustField(k,delta,input=null){
 if(!['size','move','seconds','state'].includes(k))return
 const item=k==='move'?moves:k==='size'?sizes:statuses
 const n=k==='seconds'?clipValue(input?+input.value:s.frames+delta,1,3600*f.fps):clipValue(k==='state'?delta:s[k]+delta,0,item.length-1)
 if(n===(k==='seconds'?s.frames:s[k]))return
 remember(input)
 if(k==='seconds'){s.frames=n;$('#seconds').value=secs(s,f)}
 else {s[k]=n;if(k!=='state')$('#'+k).value=n}
 showSetting(k);persist()
 if(k==='seconds'&&!input)$('#seconds').dispatchEvent(new Event('change',{bubbles:true}))
}
document.addEventListener('change',ev=>{
 if(ev.target.id==='durationBar')$('#seconds').dispatchEvent(new Event('change',{bubbles:true}))
})

Object.assign(icons,{minus:'M5 12H19',limits:'M3 19V12H7V19ZM10 19V6H14V19ZM17 19V3H21V19Z',assistant:'M3 4H21V17H11L5 21V17H3ZM7 9H17M7 13H13'})
Object.assign(screens,{video:'Видеогенераторы',assistant:'ИИ и лимиты'})
const selectedModel=()=>Object.hasOwn(cuts,s.videoModel)?s.videoModel:Object.keys(cuts)[0]
function videoPage(){
 const model=selectedModel(),[lo,hi]=cuts[model],files=sentFiles('video')
 const n=clipValue(Math.ceil(secs(s,f)),lo,hi)
 const prompt=s.videoDraft??promptFor(f,s),hasMedia=files.some(x=>kind(x)!=='audio')
 const pin=files.map(a=>'<div class="pinned">'+cardRef(a)+'<span>'+esc(a.name)+'</span>'+ib('download:'+a.id,'export','Скачать файл')+'</div>').join('')
 const problem=!hasMedia?'Добавь первый кадр или видеореференс.':model==='Kling 4.0'&&files.some(a=>kind(a)==='audio')?'В этом профиле нет аудиовхода. Отключи звуковые референсы в «Исходниках» перед отправкой.':''
 const live=!!(token&&cloud.tools.fal)
 return '<section class="videoBay">'+
 '<div class="videoModels">'+Object.keys(cuts).map((name,i)=>'<button data-op="profile:'+i+'" class="profile" aria-pressed="'+(model===name)+'">'+ico('video',20)+'<span>'+esc(name)+'<small>'+cuts[name].join('–')+' с</small></span><i></i></button>').join('')+'</div>'+
 '<section class="panel"><div class="bayHead">'+sel('filmPlan','План',idx(),Object.fromEntries(sc.shots.map((x,i)=>[i,pad(i+1)+' · '+nameShot(x)])))+b('filmRefs','Исходники','archive','hard')+'</div>'+
 '<div class="videoWork"><div><div class="mainStill">'+(activeSource(s)?art(s):ico('image',50))+'</div>'+b('frame',s.image?'Выбрать другой кадр':'Назначить кадр','image','hard fill')+'</div>'+
 '<div>'+inp('vidDraft','Промпт видео',prompt,'Опиши, что должно произойти в кадре…','area','rows="7"')+
 '<div class="actions">'+b('videoReset','Из плана','sync','hard')+b('videoDownload','Скачать TXT','export','hard')+'</div></div></div>'+
 '<div class="bayHead"><h3>На отправку · '+files.length+'</h3><span>'+f.ratio+'　/　'+n+' с</span></div><div class="pins">'+pin+'</div>'+
 (problem?'<p class="attention">'+esc(problem)+'</p>':'')+
 '<p>'+(live?'Длительность и список материалов можно проверить до платного запроса.':'Сейчас доступна подготовка промпта и материалов. Для запуска нужен ключ fal в настольной студии.')+'</p>'+
 '<div class="actions">'+b('videoReview','Проверить дубль','video','lime')+b('tab:takes','Мои дубли','takes','hard')+b('takeFile','Загрузить дубль','upload','hard')+'</div>'+access()+'</section></section>'
}
function videoReview(){
 const prompt=(s.videoDraft??promptFor(f,s)).trim()
 if(!prompt)return toast('Напиши промпт',true)
 generateBox('video')
 const model=selectedModel()
 $('#model').value=model
 $('#model').dispatchEvent(new Event('change',{bubbles:true}))
 $('#genText').value=prompt
}
function specialField(el){
 if(el.id==='durationBar'){adjustField('seconds',0,el);return true}
 if(el.id==='filmPlan'){selectShot(+el.value);return true}
 if(el.id==='vidDraft'){remember(el);s.videoDraft=el.value;persist();return true}
 return false
}
function switchCommand(op,k,z){
 const n=Number(k)
 switch(op){
 case 'panel':return movePanel(n)
 case 'stepField':return adjustField(k,Number(z))
 case 'setState':return adjustField('state',n)
 case 'profile':return change(()=>{s.videoModel=Object.keys(cuts)[n]})
 case 'videoReview':return videoReview()
 case 'filmRefs':ins='refs';draw();$('.inspector').classList.add('show');return
 case 'videoDownload':return download('План-'+pad(idx()+1)+'-'+selectedModel()+'.txt',new Blob([s.videoDraft??promptFor(f,s)],{type:'text/plain;charset=utf-8'}))
 case 'videoReset':return change(()=>{delete s.videoDraft})
 case 'editAuthor':$('#roomText').focus();$('#roomText').scrollIntoView({block:'nearest'});return
 case 'peek':case 'station':return reviewStep(n)
 default:return copilotCommand(op,k,z)
 }
}

