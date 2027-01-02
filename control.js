'use strict'
// A generation belongs to a specific shot in the selected episode.
const genNames={frames:'Кадры',video:'Видео',audioLab:'Звук и музыка',space:'3D-визуализация'}
function generatorBar(){
 return '<nav class="toolStrip" aria-label="Генераторы"><strong>Генераторы</strong>'+Object.entries(genNames).map(([v,n])=>b('tab:'+v,n,v,'hard '+(tab===v?'latched':''),'Генератор · '+n)).join('')+'</nav>'
}
const genSpecs={
 'Seedance 2.6':{resolution:['Разрешение','720p','1080p','4k'],audio:['Звук','Вкл','Выкл'],bitrate:['Битрейт','standard','high']},
 'HappyWan':{resolution:['Разрешение','1080p','720p','480p'],audio:['Звук','Вкл','Выкл']},
 'Kling 4.0':{resolution:['Разрешение','1080p','720p','4k'],hdr:['HDR','Выкл','Вкл']},
 image:{quality:['Качество','auto','low','medium','high'],size:['Размер','auto','1536x1024','1024x1024','1024x1536']},
 banana:{resolution:['Разрешение','1K','2K','4K','8K'],format:['Файл','jpeg','png','webp']},
 speech:{stability:['Стабильность',50],similarity:['Сходство',75]},
 voice:{stability:['Стабильность',50],similarity:['Сходство',75]},
 fish:{temperature:['Выразительность',70]},
 sound:{influence:['Влияние описания',30]},
 music:{engine:['Модель музыки','music_v1','music_v2','music_v2_5']}
}
const knobLabels={auto:'Авто',standard:'Стандарт',high:'Высокий',low:'Черновое',medium:'Среднее',jpeg:'JPG',webp:'WebP',png:'PNG',qualityHigh:'Высокое','4k':'4K'}
const genTool=()=>tab==='video'?'video':tab==='frames'?frameOp():soundOp()
const machine=(op,model)=>op==='video'?model||selectedModel():op
const dialBank=(op,model)=>machine(op,model)+(['sound','music'].includes(op)?'_'+soundType():'')
function configuredValues(op,model){
 const row=s.recipes?.[dialBank(op,model)]||{}
 const out={}
 for(const [k,[,v,...others]] of Object.entries(genSpecs[machine(op,model)])){
 const n=row[k]
 out[k]=typeof v==='number'?(Number.isInteger(n)&&n>=0&&n<=100?n:v):[v,...others].includes(n)?n:v
 }
 return out
}
function optionText(k,v){
 return typeof v==='number'?v+'%':k==='quality'&&v==='high'?'Высокое':knobLabels[v]||v
}
function summarySettings(op,model){
 return Object.entries(configuredValues(op,model)).map(([k,v])=>genSpecs[machine(op,model)][k][0]+' · '+optionText(k,v)).join('　/　')
}
const videoRatios=['16:9','9:16','1:1','4:3','3:4','21:9']
function shotRatio(model=selectedModel()){
 if(model==='Seedance 2.6'&&poseMode(model)==='ends')return 'auto'
 return videoRatios.includes(s.videoRatio)?s.videoRatio:f.ratio
}
function formatKey(){
 if(shotRatio()==='auto')return '<label>Формат кадра<select disabled id="videoRatio"><option>Авто · кадр 1</option></select></label>'
 return sel('videoRatio','Формат кадра',s.videoRatio||'',{'':f.ratio+' · фильм',...Object.fromEntries(videoRatios.map(r=>[r,r]))})
}
function settingsDeck(){
 const op=genTool(),key=machine(op),values=configuredValues(op)
 return '<div class="genConfig"><div class="configTitle">'+ico('settings',15)+'Настройки · '+esc(op==='video'?key:provider[op])+b('clearKnobs','Сброс','undo','hard','Сбросить параметры генератора для этого плана')+'</div>' + costBlock()+'<div class="fields">'+(op==='video'?formatKey():'')+Object.entries(genSpecs[key]).map(([k,[name,...opts]])=>{
 const v=values[k]
 return typeof v==='number'?'<label>'+name+' <output id="out-'+k+'">'+v+'%</output><input type="range" min="0" max="100" step="1" value="'+v+'" data-knob="'+k+'"></label>':sel('parameter-'+k,name,v,Object.fromEntries(opts.map(x=>[x,optionText(k,x)])))
 }).join('')+'</div><small id="configWarning">'+settingHint(op)+'</small></div>'
}
function settingHint(op){
 const row=configuredValues(op)
 if(row.hdr==='Вкл')return row.resolution==='720p'?'HDR требует 1080p или 4K. Выбери другое разрешение.':'HDR оплачивается дополнительно.'
 return row.resolution==='8K'?'Объём результата может превысить лимит загрузки студии 50 МБ.':''
}
function knobInput(el){
 if(el.id==='labScene'){
 const scene=ep.scenes[+el.value]
 if(scene&&scene!==sc){
 state.cursor.splice(3,2,scene.id,scene.shots[0].id);current();ins='shot';persist();draw()
 }
 return true
 }
 const k=el.dataset.knob||el.id.match(/^parameter-(\w+)$/)?.[1]
 if(!k||!el.closest('.genConfig'))return false
 remember(el);s.recipes??={}
 const bank=dialBank(genTool())
 const v=el.dataset.knob?+el.value:el.value
 ;(s.recipes[bank]??={})[k]=v
 if(el.dataset.knob)$('#out-'+k).value=v+'%'
 $('#configWarning').textContent=settingHint(genTool())
 persist();if(['format','size'].includes(k)&&tab==='frames')draw();return true
}
function launchBar(){
 if(isSuno())return sunoLaunch()
 const op=genTool(),service=provider[op],ready=token&&cloud.tools[service]
 const label=ready?service+' · ключ задан':token?'Нужен ключ '+service:'Веб · запуск в Windows'
 const action={video:'videoReview',frames:'frameReview',audioLab:'audioReview'}[tab]
 return '<div class="launch">'+b('connections',label,ready?'check':'lock','hard wiring','Подключение · '+service)+(tab==='video'?b('sceneQueue','Вся сцена · '+sc.shots.length+' пл.','takes','hard','Проверить генерацию всех планов текущей сцены'):'')+b(action,'Генерировать','star','hard fire','Генерировать · сначала проверить задание')+'</div>'
}
function generationNotice(op){
 if(token&&cloud.tools[provider[op]])return ''
 const key={OpenAI:'OPENAI_API_KEY',fal:'FAL_KEY',ElevenLabs:'ELEVENLABS_API_KEY','Fish Audio':'FISH_API_KEY'}[provider[op]]
 return '<section class="offlineNote"><strong>'+(!token?'Запуск доступен в версии для Windows':'Подключи '+provider[op])+'</strong><p>'+
 (!token?'На сайте можно собрать задание и посмотреть сцену. Сохрани фильм через «Экспорт», распакуй <a href="'+linkApp+'">IZT Studio для Windows</a> и открой фильм в ней. ':'')+
 'Для запуска нужен ключ '+provider[op]+' в переменной среды '+key+' на твоём компьютере. Перезапусти студию после настройки. Ключ в проект не вставляй.</p></section>'
}
function renderScreen(){
 const takes=s.takes.map((t,i)=>({t,i})).filter(x=>x.t.track==='video')
 const item=takes.find(x=>x.t.id===s.screenTake)||takes.find(x=>x.t.use)||takes.at(-1)
 const a=item?asset(f,item.t.asset):null
 const sceneButton=b('play:all','Смотреть сцену','play','hard')
 const headline='<div class="labHead"><h3>'+ico('video')+'Результат видео · план '+pad(idx()+1)+'</h3>'+sceneButton+'</div>'
 const media=item?player(a,'outputVideo'):'<div class="emptyMonitor">'+ico('video',36)+'<strong>Видео ещё нет</strong><small>Нажми «Генерировать» или загрузи готовый дубль</small></div>'
 const tools=item?sel('screenTake','Дубль',item.t.id,Object.fromEntries(takes.map(({t},i)=>[t.id,pad(i+1)+' · '+asset(f,t.asset).name+(t.use?' · В монтаже':'') ])))+b('use:'+item.i,item.t.use?'В монтаже':'В монтаж','edit','hard '+(item.t.use?'latched':''),'Использовать в монтаже',item.t.use)+ib('download:'+a.id,'export','Скачать видео'):
 '<small>Результаты только этого плана</small>'
 return '<section class="workBay programBay">'+headline+'<div class="programGlass">'+media+'</div><div class="programTools">'+tools+ib('loadVideo','upload','Загрузить готовый видеодубль')+'</div></section>'
}
let rackFolded=false
function foldRack(value){
 rackFolded=value
 const rack=$('#videoRack'),key=rack.querySelector('[data-op=foldRack]')
 rack.classList.toggle('folded',value)
 key.querySelector('span').textContent=value?'Развернуть':'Свернуть'
 key.setAttribute('aria-expanded',String(!value))
}
function videoPage(){
 const model=selectedModel(),pack=videoBundle(),[lo,hi]=cuts[model],kling=pack.mode==='combined'
 return '<div class="modes modelRow">'+Object.keys(cuts).map((name,i)=>switchKey('profile:'+i,name,'video',model===name,cuts[name].join('–')+' с').replace('modeKey','modeKey profile')).join('')+'</div>'+
 '<div class="labGrid liveGrid">'+renderScreen()+
 '<section class="workBay taskPanel">'+settingsDeck()+
 '<div class="labHead scriptHead"><h3>Промпт видео</h3>'+b('videoReset','Из плана','sync','hard')+'</div>'+
 '<textarea id="vidDraft" aria-label="Промпт видео" rows="5" placeholder="Движение, действие, оптика…">'+esc(videoText())+'</textarea>'+
 '<div class="durationSet">'+inp('videoLen','Длина, с',videoLength(model),'','number','required min="'+lo+'" max="'+hi+'" step="1"')+'<small>План '+secs(s,f)+' с</small>'+b('videoCopy','Копировать','copy','hard','Копировать задание')+b('videoDownload','TXT','export','hard')+'</div>'+
 '<div class="actions">'+b('goRack','Кадры и референсы · '+pack.items.length,'archive','hard')+'</div></section></div>'+
 '<section class="workBay '+(rackFolded?'folded':'')+'" id="videoRack"><div class="labHead rackHead"><h3>Кадры и референсы</h3>'+b('foldRack',rackFolded?'Развернуть':'Свернуть','','hard')+
 (kling?'':toolsRow('videoMode',{guide:'По референсам',ends:'По крайним кадрам'},pack.mode,'frames'))+'</div>'+
 '<details class="rackHelp"><summary>Как передаются кадры?</summary>'+modeHint(model,pack.mode)+'</details>'+keyStrip()+
 '<div class="labHead"><h3>Референсы плана</h3>'+b('toScreen','К монитору','up','hard')+'</div>'+
 bins(Object.keys(libraryBins),a=>pack.items.includes(a))+
 (kling?inp('klingVoice','ID разрешённого голоса Kling · необязательно',s.klingVoice||'','Укажи @Voice1 в промпте')+(pack.groups.video.length?'<label class="row"><input type="checkbox" id="keepClipSound" '+(s.keepClipSound?'checked':'')+'>Оставить звук первого видео</label>':''):'')+
 '<div id="packing">'+manifest(pack)+'</div></section>'
}
// Collect immutable instructions per shot, then let the director review every request.
function sceneJobs(){
 const original=s
 try{return sc.shots.map((x,i)=>{
 s=x
 const model=selectedModel(),pack=videoBundle(model),settings=configuredValues('video',model),prompt=videoText().trim()
 const duration=x.videoSeconds?.[model],limits=cuts[model]
 if(duration!=null&&(!Number.isInteger(duration)||duration<limits[0]||duration>limits[1]))pack.problems.push('Исправь длительность дубля.')
 if(!prompt)pack.problems.push('Не заполнен промпт.')
 if(settings.hdr==='Вкл'&&settings.resolution==='720p')pack.problems.push('HDR требует 1080p или 4K.')
 const req={op:'video',model,mode:pack.mode,prompt:fullVideoText(prompt,pack),ratio:shotRatio(model),seconds:videoLength(model),settings}
 if(model==='Kling 4.0'){req.voiceId=s.klingVoice?.trim()||'';req.keepAudio=!!(s.keepClipSound&&pack.groups.video.length)}
 return {shot:x,req,pack,i,summary:ratioLabel(model)+' · '+summarySettings('video',model)}
 })}finally{s=original}
}
let stopQueue=false
function sceneQueue(){
 const jobs=sceneJobs(),valid=jobs.every(j=>!j.pack.problems.length),ready=token&&cloud.tools.fal
 const rows=jobs.map(({req,pack,i,summary,shot})=>'<details '+(pack.problems.length?'open':'')+'><summary>'+pad(i+1)+' · '+esc(nameShot(shot))+' · '+esc(req.model)+' · '+req.seconds+' с · '+pack.items.length+' файл.</summary><p>'+esc(summary)+'</p><pre class="packet">'+esc(req.prompt)+'</pre>'+manifest(pack)+b('jobEdit:'+i,'Править план','pen','hard')+'</details>').join('')
 pop('Вся сцена · '+sc.name,generationNotice('video')+'<p>По одному платному запросу на план. Каждый план использует свой генератор, настройки и файлы. Готовые дубли сохранятся отдельно. При ошибке очередь остановится.</p>'+rows+
 '<div id="queueState" aria-live="polite"></div><button hidden id="queueStop" type="button" class="hard">Остановить после плана</button>',ready&&valid?'Генерировать · '+jobs.length+' запросов':'',async()=>{
 if(!queueAllowed(jobs))throw Error('Для очереди не хватает вызовов IZT. Проверь лимиты.')
 if(!confirm('Передать материалы сцены в fal и выполнить платных запросов: '+jobs.length+'?'))return false
 const stop=$('#queueStop'),status=$('#queueState')
 stopQueue=false;stop.hidden=false
 stop.onclick=()=>{stopQueue=true;stop.disabled=true;stop.textContent='Останавливаю после плана…'}
 $('#modal [data-op=submit]').disabled=true
 let done=0
 stop.scrollIntoView({block:'nearest'})
 try{
 for(const {shot,req,pack,i} of jobs){
 if(stopQueue)break
 status.textContent='Генерирую план '+(i+1)+' из '+jobs.length+'…'
 const body={...req,confirmed:true}
 for(const [role,files] of Object.entries(pack.groups)){
 body[role]=[]
 for(const a of files)body[role].push(await readData(await getBlob(f,a)))
 }
 const result=await request('run',body),blob=await makeBlob(result.data)
 if(blob.type!=='video/mp4')throw Error('Неверный формат видео')
 const a=await rememberFile(new File([blob],'IZT-'+pad(i+1)+'-'+Date.now()+'.mp4'),'take','Видео · '+pad(i+1))
 a.prompt=req.prompt;a.note=req.model+(result.request?' · '+result.request:'')
 change(()=>{f.assets.push(a);const t=addTake(shot,a,'video');t.note=a.note;shot.screenTake=t.id},false)
 done++;status.dataset.sent=String(done);refreshRail();await flush()
 }
 }catch(err){
 status.textContent='Успешно · '+done+' из '+jobs.length+'. Проверь дубли и историю fal перед повтором.'
 throw err
 }finally{stop.hidden=true;draw()}
 toast((done===jobs.length?'Сцена готова':'Остановлено')+' · '+done+' из '+jobs.length)
 },true)
}


// Archive folders are views over originals, never additional copies.
Object.assign(icons,{filing:'M2 6V4H9L12 7H22V20H2ZM2 9H22',up:'M6 15L12 9L18 15'})
const folders={'':'Все материалы',reference:'Референсы',storyboard:'Раскадровки',character:'Персонажи',location:'Локации',prop:'Реквизит',frame:'Кадры',motion:'Движение',transport:'Транспорт',style:'Стиль',voice:'Голоса',sound:'Шумы',music:'Музыка',model:'3D',other:'Наработки',take:'Дубли'}
const fileKinds={'':'Все типы',image:'Изображения',video:'Видео',audio:'Аудио'}
let fileType=''
function archiveFilter(){
 const board=new Set(),refs=new Set(f.people.flatMap(p=>p.refs))
 for(const p of f.people)for(const id of p.boards||[])board.add(id)
 for(const x of filmShots(ep)){
 if(x.image)board.add(x.image)
 for(const id of [x.keys?.first,...(x.keys?.middle||[]),x.keys?.last])if(id)board.add(id)
 for(const id of x.refs)refs.add(id)
 }
 return (a,k)=>!k||a.role===k||k==='storyboard'&&board.has(a.id)||k==='character'&&f.people.some(p=>p.refs.includes(a.id))||
 k==='reference'&&(refs.has(a.id)||board.has(a.id)||!['take','other','model'].includes(a.role))
}
function archivePage(){
 const list=showAssets(),match=archiveFilter(),items=Object.entries(folders)
 const buttons=items.map(([id,n])=>'<button type="button" class="hard" aria-pressed="'+(filter===id)+'" data-op="folder:'+id+'">'+ico(id?'filing':'board',15)+'<span>'+n+'</span><small>'+list.filter(a=>match(a,id)).length+'</small></button>').join('')
 const kinds=Object.entries(fileKinds).map(([id,t])=>b('kindFilter:'+id,t,id||'list','hard '+(id===fileType?'latched':''))).join('')
 return '<section class="storage"><nav class="cabinets"><h3>Папки фильма</h3>'+buttons+'<h3>Тип файла</h3>'+kinds+'</nav><div class="catalog"><div class="catalogHead">'+
 inp('search','',search,'Найти по названию или метке…')+b('addFile','Загрузить','upload','hard')+'</div><p>'+folderHint()+'</p><div id="gallery">'+gallery()+'</div></div></section>'
}
function archiveSelection(k){
 filter=k;fileType=search=''
 $$('.cabinets [data-op^="folder:"]').forEach(el=>el.setAttribute('aria-pressed',String(el.dataset.op==='folder:'+k)))
 $$('.cabinets [data-op^="kindFilter:"]').forEach(el=>el.classList.toggle('latched',el.dataset.op==='kindFilter:'))
 $('#search').value='';$('.catalog p').textContent=folderHint();$('#gallery').innerHTML=gallery()
}
function controlsCommand(op,k,z){
 switch(op){
 case 'folder':return archiveSelection(k)
 case 'kindFilter':fileType=k;$$('.cabinets [data-op^="kindFilter:"]').forEach(el=>el.classList.toggle('latched',el.dataset.op==='kindFilter:'+k));$('#gallery').innerHTML=gallery();return
 case 'foldRack':return foldRack(!rackFolded)
 case 'goRack':foldRack(false);return $('#videoRack').scrollIntoView({block:'start'})
 case 'toScreen':return $('.lab').scrollTo(0,0)
 case 'clearKnobs':return change(()=>{if(genTool()==='image'){delete s.illustration;layers.delete(editKey())}if(genTool()==='video')delete s.videoRatio;if(s.recipes)delete s.recipes[dialBank(genTool())]})
 case 'loadVideo':return uploads('take','video')
 case 'sceneQueue':return sceneQueue()
 case 'jobEdit':modal.close();return selectShot(+k)
 default:return atelierCommand(op,k,z)
 }
}


function folderHint(){return (filter==='character'?'Здесь лежат файлы для героев. Открой «Персонажи» слева, чтобы связать их с героем, его описанием и голосом.':filter==='storyboard'?'Кадры планов этой серии и загруженные раскадровки.':filter==='reference'?'Визуальные и звуковые образцы, в том числе из других папок. Файл хранится один раз.':'Общие исходники фильма и дубли этой серии. Кнопка + подключает файл к текущему плану.')}
