'use strict'
// A production panel edits the selected shot. Media stays in the film archive.
Object.assign(screens,{frames:'Создание кадров',audioLab:'Звук и музыка'})
Object.assign(icons,{
 frames:'M3 4H21V18H3ZM3 15L9 9L13 13L16 10L21 15M8 21H16M15 7H16',
 audioLab:'M2 10V14M6 6V18M10 3V21M14 7V17M18 5V19M22 10V14',
 mic:'M9 5A3 3 0 0 1 15 5V11A3 3 0 0 1 9 11ZM5 11A7 7 0 0 0 19 11M12 18V22M8 22H16',
 tune:'M9 18V5L20 3V16M9 18a3 2.5 0 1 1-6 0a3 2.5 0 1 1 6 0M20 16a3 2.5 0 1 1-6 0a3 2.5 0 1 1 6 0',
 breeze:'M3 7H13A2.5 2.5 0 1 0 10 4M2 11H19A2.5 2.5 0 1 0 17 7M4 15H15A2.5 2.5 0 1 1 12 18',
 sparkle:'M10 2L12 9L19 11L12 13L10 20L8 13L1 11L8 9ZM18 2V7M15.5 4.5H21M19 16V21M16.5 18.5H21.5'
})
const frameDestinations={main:'Главный кадр',first:'Первый кадр',middle:'Промежуточный',last:'Последний кадр',picture:'Образец кадра'}
const libraryBins={picture:['Образцы кадров','image','frame','frames'],motion:['Видеореференсы','video','motion','video'],speechRef:['Голоса и реплики','audio','voice','mic'],noiseRef:['Шумы и эффекты','audio','sound','audioLab'],musicRef:['Музыка и песни','audio','music','tune']}
const soundKinds={
 speech:['Озвучка','mic','voice','Реплика персонажа','Текст, который произнесёт герой…'],
 sound:['Эффекты','audioLab','sound','Звуковой эффект','Например, короткий удар металла, скрежет и пауза.'],
 ambience:['Атмосфера','breeze','sound','Фон места действия','Например, далёкий прибой и ветер над скалами.'],
 song:['Песня','tune','music','Задача для вокала','Характер, темп, инструментовка, исполнение…'],
 theme:['Тема','sparkle','music','Тема героя или места','Герой, настроение, музыкальный образ, развитие…'],
 music:['Музыка','tune','music','Музыкальное сопровождение','Ритм, настроение, инструменты и синхронные акценты…']
}
const voiceEngines={speech:'ElevenLabs',fish:'Fish Audio',voice:'ElevenLabs · fal'}
const frameEngines={image:'GPT Image',banana:'Nano Banana 3'}
const soundType=()=>Object.hasOwn(soundKinds,s.audioTab)?s.audioTab:'speech'
const audioJob=()=>s.audioJobs?.[soundType()]||{}
const soundTrack=()=>soundKinds[soundType()][2]
const soundOp=()=>soundType()==='speech'?(Object.hasOwn(voiceEngines,audioJob().engine)?audioJob().engine:'speech'):soundTrack()
const frameOp=()=>s.frameTool==='banana'?'banana':'image'
const frameDest=()=>Object.hasOwn(frameDestinations,s.frameTarget)?s.frameTarget:'main'
const poseMode=(model=selectedModel())=>model==='Kling 4.0'?'combined':s.frameMode==='ends'?'ends':'guide'
const firstId=()=>s.keys?.first??s.image
const lastId=()=>s.keys?.last||''
const mids=()=>s.keys?.middle||[]
const markers=()=>[[firstId(),'Первый кадр'],...mids().map((id,i)=>[id,'Промежуточный '+(i+1)]),[lastId(),'Последний кадр']].filter(x=>x[0])
const mediaType=k=>libraryBins[k]?.[1]||'image'
const audioBin=a=>({voice:'speechRef',music:'musicRef',sound:'noiseRef'})[s.audioRoles?.[a.id]||a.role]||'noiseRef'
const binOf=a=>kind(a)==='image'?'picture':kind(a)==='video'?'motion':audioBin(a)
const pickedRefs=()=>references(f,s).filter(a=>['image','audio','video'].includes(kind(a)))
const imageInputs=()=>[...new Set([...(s.withBase!==false?[asset(f,s.image)]:[]),...pickedRefs().filter(a=>kind(a)==='image'&&a.id!==s.image)])].filter(Boolean)
const taskBody=()=>typeof s.cuePrompt==='string'?s.cuePrompt:promptFor(f,s).split('\n').filter(l=>!/^@(Video|Audio|Image)\d+ /.test(l)).join('\n')
const videoText=()=>s.videoDraft??taskBody()
const frameText=()=>s.frameDraft??taskBody().split('\n').filter(l=>!/^Звук —|^Реплика —/.test(l)).join('\n')
const audioText=()=>audioJob().text??({speech:s.dialogue,sound:s.sound,ambience:s.sound,theme:shotPeople(f,s).map(p=>p.name).join(', '),music:s.action,song:''})[soundType()]
function switchKey(op,label,ic,active,sub=''){
 return '<button type="button" class="modeKey hard" data-op="'+op+'" aria-pressed="'+active+'">'+ico(ic,18)+'<span>'+esc(label)+(sub?'<small>'+esc(sub)+'</small>':'')+'</span><i></i></button>'
}
function toolsRow(key,list,current,ic){
 return '<div class="modes">'+Object.entries(list).map(([v,n])=>switchKey(key+':'+v,n,ic,current===v)).join('')+'</div>'
}
function targetIcon(k){return libraryBins[k]?.[3]||'image'}
function linkFile(k,a){
 if(kind(a)!==mediaType(k))throw Error('Этот файл сюда не подходит')
 if(k==='main'){s.image=a.id;delete s.frameResult}
 else if(k==='first'||k==='last'){s.keys??={};s.keys[k]=a.id}
 else if(k==='middle'){
 if(mids().length>=8)throw Error('Можно назначить до восьми промежуточных кадров')
 s.keys??={};s.keys.middle=[...mids(),a.id]
 }else{
 s.skip=s.skip.filter(id=>id!==a.id)
 if(!s.refs.includes(a.id))s.refs.push(a.id)
 if(kind(a)==='audio'){s.audioRoles??={};s.audioRoles[a.id]=libraryBins[k][2]}
 }
}
function disconnect(id){
 s.refs=s.refs.filter(x=>x!==id)
 if(!s.skip.includes(id))s.skip.push(id)
 if(s.audioRoles)delete s.audioRoles[id]
}
function slotTile(k,id,label,n=0){
 const a=asset(f,id),mid=k==='middle',cmd=mid?'newMid':'browse:'+k
 const nav=mid&&a?ib('midLeft:'+n,'left','Раньше',!n)+ib('midRight:'+n,'right','Позже',n===mids().length-1):''
 const tool=a?b('browse:'+k+(mid?':'+n:''),'Сменить','','hard','Выбрать другой кадр')+ib('unsetPose:'+k+':'+n,'x','Убрать из цепочки'):b('loadBin:'+k,'С диска','upload','hard')
 return '<div class="pose"><strong>'+label+'</strong><button class="keyArt" title="'+esc(a?.name||'Открыть архив')+'" data-op="'+(a?'inspectMedia:'+id:cmd)+'">'+(a?img(a):ico('plus',21)+'<span>Из архива</span>')+'</button><div class="poseOps">'+nav+tool+'</div></div>'
}
function keyStrip(){
 return '<div class="labHead"><h3>Ключевые кадры</h3><div class="actions">'+
 (!firstId()&&s.image?b('followFrame','Из главного','sync','hard'):'')+b('newMid','Промежуточный','plus','hard','Вставить ещё один кадр',mids().length>=8)+'</div></div>'+
 '<div class="poses">'+slotTile('first',firstId(),'Первый')+
 (mids().length?mids().map((id,n)=>slotTile('middle',id,'Между · '+pad(n+1),n)).join(''):slotTile('middle','','Промежуточный'))+
 slotTile('last',lastId(),'Последний')+'</div>'+
 (s.keys?.first!==undefined&&s.image&&firstId()?b('followFrame','Брать первый из главного кадра','sync','hard'):'')
}
function displayRef(a,off=false){
 const ic=targetIcon(binOf(a))
 return '<div class="bound'+(off?' unused':'')+'"><button class="thumbKey" data-op="inspectMedia:'+a.id+'" title="Открыть '+esc(a.name)+'">'+
 (kind(a)==='image'?img(a):ico(ic,22))+'<span>'+esc(a.name)+'<small>'+(off?'Вне отправки':s.refs.includes(a.id)?'Подключён':'Автоподбор')+'</small></span></button>'+ib('unpin:'+a.id,'x','Отключить от плана')+'</div>'
}
function bins(keys,on=()=>true){
 const files=pickedRefs()
 return '<div class="libraryRack">'+keys.map(k=>{
 const list=files.filter(a=>binOf(a)===k)
 return '<div class="inputWell"><div class="portTitle">'+ico(targetIcon(k),18)+'<strong>'+libraryBins[k][0]+'</strong><small>'+list.length+'</small></div>'+
 (list.length?'<div class="boundList">'+list.map(a=>displayRef(a,!on(a))).join('')+'</div>':'')+
 '<div class="row">'+b('browse:'+k,'Архив','archive','hard')+b('loadBin:'+k,'Загрузить','upload','hard')+'</div></div>'
 }).join('')+'</div>'
}
function filePicker(k,n){
 const track=k==='trackAudio',type=track?'audio':mediaType(k)
 const list=showAssets().filter(a=>kind(a)===type)
 const title=track?'В монтаж · '+tracks[soundTrack()]:frameDestinations[k]||libraryBins[k][0]
 pop(title,'<div class="actions">'+b('loadBin:'+k+(n==null?'':':'+n),'Загрузить с диска','upload','hard')+
 '<input id="binSearch" aria-label="Поиск по архиву" placeholder="Поиск в архиве"></div>'+
 (list.length?'<div class="mediaShelf">'+list.map(a=>'<div class="mediaCell" data-name="'+esc(lower(a.name))+'">'+player(a,'shelf'+a.id)+'<strong>'+esc(a.name)+'</strong><small>'+esc(roles[a.role])+'</small>'+b('adopt:'+a.id,track?'В монтаж':'Выбрать','check','hard')+'</div>').join('')+'</div>':'<p>Для этого плана пока нет подходящих файлов. Загрузить их можно с компьютера.</p>'),null,null,true)
 modal.dataset.port=k
 modal.dataset.index=n??''
 $('#binSearch').oninput=e=>{for(const item of $$('.mediaCell'))item.hidden=!item.dataset.name.includes(lower(e.target.value))}
}
function attachFiles(k,n,files,fresh){
 if(k==='middle'&&n==null&&files.length+mids().length>8)throw Error('Можно назначить до восьми промежуточных кадров')
 modal.close()
 change(()=>{
 if(fresh)f.assets.push(...files)
 for(const a of files){
 if(k==='trackAudio'){
 const t=addTake(s,a,soundTrack(),true)
 t.cue=soundType()
 }else if(k==='middle'&&n!=null)mids()[+n]=a.id
 else linkFile(k,a)
 }
 })
 toast(k==='trackAudio'?'Дорожка в монтаже':'Подключено к плану '+pad(idx()+1))
}
function loadBin(k,n){
 const track=k==='trackAudio',type=track?'audio':mediaType(k)
 const extensions=Object.keys(types).filter(x=>types[x].startsWith(type+'/')).map(x=>'.'+x).join(',')
 pick(extensions,!!libraryBins[k]||k==='middle'&&n==null,async files=>{
 if(files.some(file=>!extensions.split(',').includes('.'+file.name.split('.').at(-1).toLowerCase())))throw Error('Проверь формат. Подойдут '+extensions)
 if(k==='middle'&&n==null&&files.length+mids().length>8)throw Error('Слишком много промежуточных кадров')
 const items=[]
 for(const file of files){
 const a=await rememberFile(file,track?'take':libraryBins[k]?.[2]||'frame')
 a.auto=false;items.push(a)
 }
 attachFiles(k,n,items,true)
 })
}
function inspectMedia(a){
 pop(a.name,player(a,'audition')+'<div class="actions">'+(kind(a)==='audio'?b('makeTrack:'+a.id,'На дорожку','desk','hard'):'')+b('info:'+a.id,'Свойства','archive','hard')+b('download:'+a.id,'Скачать','export','hard')+'</div>')
}


// One mapping feeds the visible manifest, review window, TXT and the API request.
function videoBundle(model=selectedModel()){
 const mode=poseMode(model),keys=markers(),keyIds=new Set(keys.map(x=>x[0]))
 const extra=pickedRefs().filter(a=>!keyIds.has(a.id))
 const groups={image:[],video:[],audio:[],first:[],middle:[],last:[]}
 const outside=[],notes=[],problems=[]
 const tag={image:'Image',video:'Video',audio:'Audio'}
 function push(a,slot,label){
 const arr=groups[slot]
 arr.push(a)
 const handle=!tag[slot]?'':model==='HappyWan'?tag[slot]+' '+arr.length:'@'+tag[slot]+arr.length
 notes.push([handle,label,a.name,s.notes?.[a.id]??a.note].filter(Boolean).join(' · '))
 }
 if(mode==='guide'){
 for(const [id,title] of keys)push(asset(f,id),'image',title+' · ориентир')
 }else{
 if(firstId())push(asset(f,firstId()),'first','Первый кадр')
 mids().forEach((id,i)=>mode==='combined'?push(asset(f,id),'middle','Промежуточный '+(i+1)):outside.push(asset(f,id)))
 if(lastId())push(asset(f,lastId()),'last','Последний кадр')
 }
 for(const a of extra){
 const k=kind(a)
 if(mode==='ends'||(mode==='combined'&&k==='audio'))outside.push(a)
 else push(a,k,libraryBins[binOf(a)][0])
 }
 if(mode==='combined'&&s.klingVoice?.trim())notes.push('@Voice1 · Голос персонажа')
 const items=Object.values(groups).flat()
 const limits={'Seedance 2.6':[30,10,10],HappyWan:[50,10,10],'Kling 4.0':[10,5,0]}[model]
 if(mode==='ends'&&!firstId())problems.push('Добавь первый кадр.')
 else if(!items.some(a=>kind(a)!=='audio'))problems.push('Добавь кадр или видеореференс.')
 if(items.filter(a=>kind(a)==='image').length>limits[0])problems.push('Максимум изображений с учётом ключевых кадров — '+limits[0]+'.')
 if(groups.video.length>limits[1]||groups.audio.length>limits[2])problems.push('Максимум видео — '+limits[1]+', аудиофайлов — '+limits[2]+'.')
 if(groups.audio.some(a=>!['audio/mpeg','audio/wav'].includes(a.mime)))problems.push('Для звуковых референсов нужны MP3 или WAV.')
 if(model==='Seedance 2.6'&&groups.video.some(a=>a.mime==='video/webm'))problems.push('Seedance принимает видео MP4 или MOV.')
 if(groups.video.length&&mode==='combined'&&s.keepClipSound&&s.klingVoice?.trim())problems.push('Выбери один источник звука — голос Kling или звук первого видео.')
 return {mode,groups,items,outside,problems,notes}
}
function modeHint(model,mode){
 if(mode==='combined')return 'Кадры задают порядок движения. Kling принимает до 8 промежуточных кадров. Для голоса нужен ID Kling. Отдельные аудиофайлы остаются в студии.'
 if(mode==='ends')return 'В генератор идут первый и последний кадры. Все прочие материалы остаются в плане. Чтобы использовать их, переключись на «По референсам».'
 return 'Все ключевые кадры идут по порядку как образцы. Чтобы задать точное начало и конец, выбери «По крайним кадрам».'
}
function manifest(pack){
 return '<div class="manifest"><strong>На отправку · '+pack.items.length+'</strong>'+
 (pack.notes.length?'<ol>'+pack.notes.map(n=>'<li>'+esc(n)+'</li>').join('')+'</ol>':'')+
 (pack.outside.length?'<div class="excluded">Останутся в студии · '+esc(pack.outside.map(a=>a.name).join(' · '))+'</div>':'')+
 pack.problems.map(t=>'<p class="attention">'+esc(t)+'</p>').join('')+'</div>'
}
function fullVideoText(body,pack){
 return [body,...pack.notes].filter(Boolean).join('\n')
}
function videoLength(model){
 const [lo,hi]=cuts[model]
 return clipValue(Number(s.videoSeconds?.[model])||Math.ceil(secs(s,f)),lo,hi)
}
function labActions(op,copy,engine){
 const local=token&&cloud.tools[provider[engine]]
 const text=op==='videoReview'?'дубль':op==='frameReview'?'кадр':'звук'
 return '<div class="taskFoot"><div class="actions">'+b(copy,'Копировать','copy','hard')+b(op,local?'Создать '+text:'Проверить задание','star','hard lime')+'</div>'+
 '<small>'+(local?'Перед отправкой проверь материалы. Тариф зависит от твоего аккаунта.':token?'Для генерации настрой '+provider[engine]+' на компьютере.':'На сайте можно собрать задание. Для генерации нужна '+ '<a href="'+linkApp+'">версия для Windows</a> и ключ '+provider[engine]+'.')+'</small></div>'
}
function videoPage(){
 const model=selectedModel(),pack=videoBundle(),[lo,hi]=cuts[model]
 const isK=pack.mode==='combined'
 return '<div class="modes modelRow">'+Object.keys(cuts).map((name,i)=>switchKey('profile:'+i,name,'video',model===name,cuts[name].join('–')+' с').replace('modeKey','modeKey profile')).join('')+'</div>'+
 '<div class="labGrid"><section class="workBay">'+
 (isK?'<h3>Кадры и референсы</h3>':toolsRow('videoMode',{guide:'По референсам',ends:'По крайним кадрам'},pack.mode,'frames'))+
 '<p class="guideText">'+modeHint(model,pack.mode)+'</p>'+
 keyStrip()+'<div class="labHead"><h3>Референсы плана</h3>'+b('tab:frames','Создать кадр','frames','hard')+'</div>'+
 bins(Object.keys(libraryBins),a=>pack.items.includes(a))+
 '<div class="actions">'+b('tab:audioLab','Звук и музыка','audioLab','hard')+b('tab:takes','Дубли','takes','hard')+b('takeFile','Загрузить дубль','upload','hard')+'</div></section>'+
 '<section class="workBay taskPanel"><div class="labHead"><h3>Задание · '+model+'</h3>'+b('videoReset','Из плана','sync','hard')+'</div>'+
 inp('vidDraft','Промпт видео',videoText(),'Движение, действие, оптика…','area','rows="6"')+
 '<div class="labHead">'+inp('videoLen','Длина дубля, с',videoLength(model),'','number','required min="'+lo+'" max="'+hi+'" step="1"')+'<span>'+f.ratio+' · план '+secs(s,f)+' с</span>'+b('videoDownload','TXT','export','hard')+'</div>'+
 (isK?inp('klingVoice','ID разрешённого голоса Kling · необязательно',s.klingVoice||'','Укажи @Voice1 в промпте')+(pack.groups.video.length?'<label class="row"><input type="checkbox" id="keepClipSound" '+(s.keepClipSound?'checked':'')+'>Оставить звук первого видео</label>':''):'')+
 '<div id="packing">'+manifest(pack)+'</div>'+labActions('videoReview','videoCopy','video')+'</section></div>'
}
function framePage(){
 const a=asset(f,s.image),dest=frameDest(),tool=frameOp()
 const active=asset(f,s.frameResult)||a
 return '<div class="labGrid frameGrid"><section class="workBay">'+
 '<div class="labHead"><h3>'+(active&&active!==a?'Последний результат':'Главный кадр')+'</h3>'+b('tab:video','К видео','video','hard')+'</div>'+
 '<button class="frameGlass keyArt" data-op="'+(active?'inspectMedia:'+active.id:'browse:main')+'">'+(active?img(active):ico('image',46)+'<span>Выбрать кадр из архива</span>')+'</button>'+
 '<div class="actions">'+b('browse:main','Выбрать главный','archive','hard')+b('loadBin:main','Загрузить кадр','upload','hard')+
 (active&&active!==a?b('makeMain:'+active.id,'Сделать главным','check','hard'):'')+'</div>'+
 (a?'<label class="row"><input id="withBase" type="checkbox" '+(s.withBase!==false?'checked':'')+'>Использовать главный кадр как образец</label>':'')+
 bins(['picture'],a=>imageInputs().includes(a))+'</section>'+
 '<section class="workBay taskPanel"><h3>Создать изображение</h3>'+toolsRow('frameEngine',frameEngines,tool,'image')+
 '<div class="labHead"><strong>Описание кадра</strong>'+b('frameReset','Из плана','sync','hard')+'</div>'+
 '<textarea id="stillText" rows="7" aria-label="Описание кадра" placeholder="Композиция, персонажи, освещение…">'+esc(frameText())+'</textarea>'+
 sel('frameTarget','Куда поставить результат',dest,frameDestinations)+
 '<div class="manifest"><strong>На отправку · '+imageInputs().length+'</strong><p>'+esc(imageInputs().map(a=>a.name).join(' · ')||'Только описание')+'</p></div>'+
 labActions('frameReview','frameCopy',tool)+'</section></div>'+
 '<section class="workBay">'+keyStrip()+'</section>'
}
function defaultVoice(op){
 const people=shotPeople(f,s)
 return audioJob().speakers?.[op]??(op==='voice'?'George':people.find(p=>op==='fish'?p.fish:p.voice)?.[op==='fish'?'fish':'voice']||'')
}
function audioDuration(){
 const fx=soundTrack()==='sound'
 return audioJob().seconds??clipValue(Math.ceil(secs(s,f)),fx ? .5 : 3,fx?30:600)
}
function soundBrief(){
 const t=soundType(),text=audioText().trim(),words=audioJob().lyrics?.trim()
 if(t==='speech'||!text&&!words)return text
 return [({theme:'Оригинальная инструментальная тема.',song:'Оригинальная песня с вокалом.',music:'Оригинальное инструментальное сопровождение.',ambience:'Фоновая атмосфера без речи.',sound:''})[t],text,words&&t==='song'?'Текст песни\n'+words:''].filter(Boolean).join('\n')
}
function audioPage(){
 const key=soundType(),track=soundTrack(),op=soundOp(),voice=key==='speech'
 const [title,ic,,label,ph]=soundKinds[key]
 const takes=s.takes.map((t,i)=>[t,i]).filter(([t])=>t.track===track)
 const options=Object.fromEntries(['George','Sarah','Rachel','Brian'].map(x=>[x,x]))
 const bin=voice?'speechRef':track==='music'?'musicRef':'noiseRef'
 return '<div class="modes audioTabs">'+Object.entries(soundKinds).map(([id,[label,ic]])=>switchKey('soundKind:'+id,label,ic,key===id)).join('')+'</div>'+
 '<div class="labGrid"><section class="workBay taskPanel">'+
 '<div class="labHead"><h3>'+ico(ic,19)+title+'</h3>'+b('soundReset','Из плана','sync','hard')+'</div>'+
 (voice?toolsRow('voiceEngine',voiceEngines,op,'mic')+(op==='voice'?sel('labSpeaker','Голос',defaultVoice(op),options):inp('labSpeaker','ID разрешённого голоса · '+voiceEngines[op],defaultVoice(op),'Можно взять из карточки героя')):'')+
 inp('audioText',label,audioText(),ph,'area','rows="5"')+
 (key==='song'?inp('lyrics','Твой текст песни',audioJob().lyrics||'','Куплет и припев…','area','rows="6"'):'')+
 (!voice?inp('labDuration','Длительность, с · ElevenLabs',audioDuration(),'','number',track==='sound'?'min=".5" max="30" step=".1"':'min="3" max="600" step="1"'):'')+
 labActions('audioReview','audioCopy',op)+'<p class="guideText">На генерацию идёт текст'+(voice?' и выбранный голос':' и длительность')+'. Образцы доступны для прослушивания и работы с видео.</p></section>'+
 '<section class="workBay"><div class="labHead"><h3>Дорожка · '+tracks[track]+'</h3>'+b('tab:desk','Открыть пульт','desk','hard')+'</div>'+
 '<p class="guideText">На одной дорожке звучит один выбранный дубль. При замене прежний остаётся в списке.</p>'+
 '<div class="actions">'+b('browse:trackAudio','Из архива','archive','hard')+b('loadBin:trackAudio','Загрузить звук','upload','hard')+'</div>'+
 '<div class="trackStack">'+(takes.map(([t,i])=>{
 const a=asset(f,t.asset)
 return '<article class="trackTake"><div class="labHead"><strong>'+esc(a.name)+'</strong><small>'+esc(soundKinds[t.cue]?.[0]||tracks[t.track])+'</small></div>'+player(a,'aud'+i)+
 '<div class="actions">'+switchKey('pickTake:'+i,t.use?'В монтаже':'В монтаж','edit',t.use)+b('takeRef:'+i,'В референсы','plus','hard')+'</div></article>'
 }).join('')||'<div class="silent">'+ico('audioLab',28)+'Здесь можно слушать и выбирать дубли</div>')+'</div>'+
 bins([bin])+'<div class="actions">'+b('play','Смотреть отсюда','play','hard')+b('tab:video','К видео','video','hard')+b('tab:takes','Все дубли','takes','hard')+'</div></section></div>'
}


function drawLab(){
 const prior=$('main.lab'),offset=prior?.dataset.tab===tab?prior.scrollTop:0
 const content=({frames:framePage,video:videoPage,audioLab:audioPage})[tab]()
 const plan=sel('filmPlan','План',idx(),Object.fromEntries(sc.shots.map((x,i)=>[i,pad(i+1)+' · '+nameShot(x)])))
 const head='<div class="labTitle"><h1>'+screens[tab]+'</h1>'+b('episodes',sceneTitle(),'down','scene hard')+plan+b('tab:board','Раскадровка','board','hard')+'</div>'
 $('#app').innerHTML=side()+'<div class="work">'+header()+'<main class="main lab" data-tab="'+tab+'">'+head+content+'</main>'+strip()+'</div>'
 $('.main').scrollTop=offset
 document.title=screens[tab]+' · '+f.name
 saved(dirty?'Сохраняю…':token?'На диске':'В браузере')
}
function editableSound(){
 s.audioJobs??={}
 return s.audioJobs[soundType()]??={}
}
function productionField(el){
 const v=el.value
 if(!el.closest('main.lab'))return false
 let paint=false
 switch(el.id){
 case 'stillText':remember(el);s.frameDraft=v;break
 case 'withBase':remember();s.withBase=el.checked;paint=true;break
 case 'frameTarget':remember();s.frameTarget=v;break
 case 'klingVoice':remember(el);s.klingVoice=v;$('#packing').innerHTML=manifest(videoBundle());break
 case 'keepClipSound':remember();s.keepClipSound=el.checked;paint=true;break
 case 'videoLen':remember(el);s.videoSeconds??={};s.videoSeconds[selectedModel()]=+v;break
 case 'audioText':remember(el);editableSound().text=v;break
 case 'lyrics':remember(el);editableSound().lyrics=v;break
 case 'labDuration':remember(el);editableSound().seconds=+v;break
 case 'labSpeaker':remember(el);(editableSound().speakers??={})[soundOp()]=v;break
 default:return false
 }
 persist();if(paint)draw()
 return true
}
function productionCommand(op,k,z){
 const n=+k,a=asset(f,k)
 switch(op){
 case 'browse':return filePicker(k,z)
 case 'loadBin':return loadBin(k,z)
 case 'adopt':return attachFiles(modal.dataset.port,modal.dataset.index||undefined,[a],false)
 case 'inspectMedia':return inspectMedia(a)
 case 'unpin':return change(()=>disconnect(k))
 case 'makeMain':return change(()=>{s.image=k;delete s.frameResult})
 case 'followFrame':return change(()=>{delete s.keys.first})
 case 'newMid':return filePicker('middle')
 case 'unsetPose':return change(()=>{s.keys??={};if(k==='middle')mids().splice(+z,1);else s.keys[k]=''})
 case 'midLeft':case 'midRight':return change(()=>{const arr=mids();arr.splice(n+(op==='midLeft'?-1:1),0,arr.splice(n,1)[0])})
 case 'videoMode':return change(()=>s.frameMode=k)
 case 'frameEngine':return change(()=>s.frameTool=k)
 case 'soundKind':return change(()=>s.audioTab=k)
 case 'voiceEngine':return change(()=>editableSound().engine=k)
 case 'frameReset':return change(()=>{delete s.frameDraft})
 case 'soundReset':return change(()=>{delete editableSound().text})
 case 'pickTake':return change(()=>{
 const t=s.takes[n],on=!t.use
 for(const x of s.takes)if(x.track===t.track)x.use=false
 t.use=on;if(on)t.reject=false
 })
 case 'takeRef':return change(()=>linkFile(({voice:'speechRef',sound:'noiseRef',music:'musicRef'})[s.takes[n].track],asset(f,s.takes[n].asset)))
 case 'makeTrack':modal.close();return change(()=>{addTake(s,a,libraryBins[audioBin(a)][2],true);s.audioTab={voice:'speech',music:'music',sound:'sound'}[libraryBins[audioBin(a)][2]];tab='audioLab'})
 case 'frameCopy':return copyText(frameText())
 case 'audioCopy':return copyText(soundBrief())
 case 'copyJob':return copyText(val('generator')==='video'?fullVideoText(val('genText'),videoBundle(val('model'))):val('genText'))
 case 'videoCopy':return copyText(fullVideoText(videoText(),videoBundle()))
 case 'videoDownload':return download('План-'+pad(idx()+1)+'-'+selectedModel()+'.txt',new Blob([fullVideoText(videoText(),videoBundle())],{type:'text/plain;charset=utf-8'}))
 case 'videoReview':if(!$('#videoLen').checkValidity()||!$('#videoLen').value)return $('#videoLen').reportValidity();return generateBox('video',true)
 case 'frameReview':return generateBox(frameOp(),true)
 case 'audioReview':return generateBox(soundOp(),true)
 default:return copilotCommand(op,k,z)
 }
}

