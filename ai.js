'use strict'
function dispatchBox(){
 pop('Подготовка сцены','<p>Раздать задачи — создать список по отделам из действий, реплик, длительности и файлов. Готовность отмечаешь ты. Локальная подготовка не вызывает ИИ.</p>'+b('tasks','Раздать задачи','team','white')+'<p>Для нового режиссёрского решения по всей сцене можно обратиться к OpenAI. Сначала проверь предложенные изменения.</p>'+b('directScene','Согласовать постановку с ИИ','star','lime','',!token)+access())
}

const models={video:'Видео · fal',image:'Кадр · GPT Image 2.6',banana:'Кадр · Nano Banana 3 / fal',speech:'Реплика · ElevenLabs',voice:'Реплика · ElevenLabs / fal',fish:'Реплика · Fish Audio',sound:'Шумы · ElevenLabs',music:'Музыка · ElevenLabs'}
const provider={video:'fal',image:'OpenAI',banana:'fal',speech:'ElevenLabs',voice:'fal',fish:'Fish Audio',sound:'ElevenLabs',music:'ElevenLabs'}
const cuts={'Seedance 2.6':[4,30],HappyWan:[2,45],'Kling 4.0':[3,30]}
function enable(key){
 const button=$('#modal [data-op=submit]')
 if(!token||!cloud.tools[key]){
 if(button)button.disabled=true
 $('#msg').textContent=token?'Не настроен '+key+'. Проверь переменные среды и перезапусти студию.':'Доступно в версии для компьютера'
 }else{if(button)button.disabled=false;$('#msg').textContent=''}
}
const sentFiles=op=>op==='video'?videoBundle().items:op==='image'&&s.illustration?.previous?.trim()?[]:['image','banana'].includes(op)?imageInputs():[]
const fileNames=items=>items.length?'<p>Будут отправлены файлы</p><div class="refs">'+items.map(a=>kind(a)==='image'?'<span class="ref">'+img(a)+'</span>':ico(kind(a)==='video'?'video':'sound')).join('')+'</div><p>'+esc(items.map(a=>a.name).join(' · '))+'</p>':'<p>Будет отправлен только текст с настройками.</p>'
function generateBox(k,dedicated=false){
 const key=Object.hasOwn(models,k)?k:'video'
 const picker=sel('generator','Что сделать',key,models)
 pop('Проверка задания · план '+pad(idx()+1),picker+'<div id="genfields"></div>'+access(),token?'Проверить и отправить':'',submitGeneration,true)
 $('#generator').disabled=dedicated
 genFields()
}
function genFields(){
 const op=val('generator'),lab=$('#generator').disabled,items=sentFiles(op)
 const voice=['speech','voice','fish'].includes(op)
 const n=Math.ceil(secs(s,f)),model=selectedModel(),[lo,hi]=cuts[model]
 let msg=taskBody(),extra='',listing=fileNames(items)
 if(op==='video'){
 msg=videoText()
 extra=group(sel('model','Модель',model,Object.fromEntries(Object.keys(cuts).map(k=>[k,k]))),inp('secondsGen','Длина дубля, с',videoLength(model),'','number','min="'+lo+'" max="'+hi+'" step="1"'))+
 '<p>План занимает '+secs(s,f)+' с. Длинный дубль можно обрезать в монтаже. Назначение файлов ниже будет добавлено к тексту.</p>'
 listing=manifest(videoBundle())+videoReview(model)
 }else if(op==='image'||op==='banana'){
 msg=frameText()
 extra='<p>Результат · '+frameDestinations[lab?frameDest():'main']+'. Исходники сохранятся в архиве.</p>'
 }else if(!voice){
 msg=lab?soundBrief():op==='music'?'Оригинальная инструментальная музыка. '+s.action:s.sound
 extra=inp('secondsGen','Длина звука, с',lab?audioDuration():op==='music'?Math.max(3,Math.min(600,n)):Math.min(30,n),'','number',op==='music'?'min="3" max="600"':'min="0.5" step=".1" max="30"')
 if(lab&&soundType()==='song')extra+='<p>Песня · вокал запрашивается в тексте. Провайдер может вернуть инструментальный вариант.</p>'
 }else{
 msg=lab?soundBrief():s.dialogue
 extra=op==='voice'?sel('speaker','Голос',defaultVoice(op),{George:'George',Sarah:'Sarah',Rachel:'Rachel',Brian:'Brian'}):inp('speaker','ID разрешённого голоса '+provider[op],defaultVoice(op))
 }
 $('#genfields').innerHTML=generationNotice(op)+'<p id="summarySettings">'+esc(op==='image'?imageSummary():(op==='video'?ratioLabel()+' · ':'')+summarySettings(op))+'</p>'+extra+inp('genText','Запрос',msg,'Введи текст','area','rows="6"')+'<div id="sendList">'+listing+'</div>'+
 '<div class="actions">'+b('copyJob','Скопировать задание','copy','hard')+'</div><p>Платный запрос · '+esc(provider[op])+'. Передача материалов происходит после подтверждения. Тариф зависит от твоего аккаунта.</p>'
 if($('#model')){$('#model').disabled=lab;$('#secondsGen').disabled=autoSeconds(model,poseMode(model))}
 enable(provider[op])
 refreshRail()
}
async function submitGeneration(){
 const op=val('generator'),lab=$('#generator').disabled
 const j={op,confirmed:true,settings:configuredValues(op,op==='video'?val('model'):undefined)}
 let prompt=val('genText'),items=sentFiles(op),pack
 if(!prompt)throw Error('Заполни запрос')
 const target=lab?frameDest():'main'
 if(op==='video'||op==='image'||op==='banana'){
 Object.assign(j,{ratio:f.ratio,prompt,image:[],video:[],audio:[]})
 if(op==='video'){
 j.ratio=shotRatio(val('model'));j.model=val('model');j.seconds=+val('secondsGen')
 const [lo,hi]=cuts[j.model]
 if(!Number.isInteger(j.seconds)||j.seconds<lo||j.seconds>hi)throw Error('Укажи целое число секунд от '+lo+' до '+hi)
 pack=videoBundle(j.model);items=pack.items
 if(pack.problems.length)throw Error(pack.problems[0])
 j.mode=pack.mode;j.prompt=fullVideoText(prompt,pack)
 extendVideo(j,pack)
 }else if(target==='middle'&&mids().length>=midLimit())throw Error('В цепочке нет места. Проверь лимит модели и выбранный режим.')
 }else{
 j.text=prompt
 if($('#secondsGen'))j.seconds=+val('secondsGen')
 if(op==='music')j.vocal=lab&&soundType()==='song'
 if($('#speaker')){j.voice=val('speaker');if(!j.voice)throw Error('Укажи голос')}
 }
 if(j.settings.hdr==='Вкл'&&j.settings.resolution==='720p')throw Error('Для HDR выбери 1080p или 4K')
 if(op==='image')imageJob(j)
 if(!confirm((op==='image'?'Вариантов: '+j.settings.variants+'. ':'')+'Передать запрос и '+items.length+' файл(ов) в '+provider[op]+'? Провайдер может списать средства.'))return false
 $('#msg').textContent='Ожидаю результат. Не закрывай студию и не повторяй запрос.'
 const data=async a=>readData(await getBlob(f,a))
 if(pack){
 for(const [role,files] of Object.entries(pack.groups)){
 j[role]=[]
 for(const a of files)j[role].push(await data(a))
 }
 }else for(const a of items)j[kind(a)].push(await data(a))
 if(op==='image')return requestImage(j,target,lab)
 const r=await request('run',j),blob=await makeBlob(r.data)
 const end=await archiveEnd(r,idx())
 const ext=Object.keys(types).find(k=>types[k]===blob.type),still=blob.type.startsWith('image/')
 const track=['music','sound','video'].includes(op)?op:'voice'
 const label=lab&&tab==='audioLab'?soundKinds[soundType()][0]:still?frameDestinations[target]:models[op]
 const a=await rememberFile(new File([blob],'IZT-'+pad(idx()+1)+'-'+Date.now()+'.'+ext),still?'frame':'take',label+' · '+pad(idx()+1))
 a.episode=ep.id;a.note=(j.model||provider[op])+(r.request?' · '+r.request:'');a.prompt=j.prompt||prompt;a.auto=false
 change(()=>{
 f.assets.push(a);if(end)f.assets.push(end)
 if(still){linkFile(target,a);if(lab)s.frameResult=a.id;else tab='board'}
 else{
 const t=addTake(s,a,track);t.note=a.note
 if(track==='video')s.screenTake=t.id
 if(lab&&tab==='audioLab')t.cue=soundType()
 else if(!lab||tab!=='video')tab='takes'
 }
 })
 $('.lab')?.scrollTo(0,0)
 toast('Сохранено в текущей серии')
}

function intelligence(mode){
 const compare=mode==='compare',script=mode==='aiScript',whole=mode==='directScene'
 const take=chosen(s,'video'),el=take&&$('#take'+s.takes.indexOf(take))
 const samples=listInputs(f,s).filter(a=>kind(a)==='image').slice(0,4)
 let frame
 if(compare&&token){
 if(!el?.videoWidth||!samples.length)throw Error('Выбери видеодубль для монтажа, останови на нужном кадре и прикрепи образец')
 el.pause()
 const c=document.createElement('canvas');c.width=el.videoWidth;c.height=el.videoHeight;c.getContext('2d').drawImage(el,0,0)
 frame=c.toDataURL('image/jpeg',.92)
 }
 const plans=whole?sc.shots:[s]
 const text=[f.name+' / '+ep.name+' / '+sc.name,f.style,f.memory,...(script?f.people.map(heroText):[]),...(script?[sc.script]:plans.map((x,i)=>'План '+(i+1)+'\n'+promptFor(f,x)))].join('\n')
 const task=script?'Предложи постановку по сценарию и разбей его на планы.':whole?(sc.brief||'Проверь непрерывность и ритм сцены, согласуй камеру, действие и звук.'):compare?'Проверь соответствие образцам.':s.task||'Предложи точную постановку плана.'
 pop(compare?'Сверка с образцами':script?'Разбор сценария':whole?'Постановка сцены':'Правка плана',
 inp('brief','Задача',task,'','area')+inp('context','Контекст для OpenAI',text,'','area','rows="8"')+
 (compare?fileNames(samples)+'<p>Дополнительно будет отправлен этот кадр</p><img class="full" src="'+frame+'">':'<p>Будет отправлен текст из двух полей. Изменения можно проверить до применения.</p>')+access(),token?'Отправить в OpenAI':'',async()=>{
 const j={op:compare?'compare':script?'script':'direction',count:plans.length,confirmed:true,text:val('brief')+'\n'+val('context')}
 if(j.text.length>32000)throw Error('Оставь до 32 000 символов')
 if(!confirm('Платный запрос в OpenAI. Отправить указанные материалы?'))return false
 $('#msg').textContent='Ожидаю ответ OpenAI…'
 if(compare)j.images=[...await Promise.all(samples.map(async a=>readData(await getBlob(f,a)))),frame]
 const result=await request('run',j)
 if(compare){change(()=>take.report=String(result.report));return}
 if(!Array.isArray(result.shots)||(!script&&result.shots.length!==plans.length))throw Error('Планы в ответе не совпали с заданием. Исходная версия сохранена.')
 const draft=result.shots.map(r=>{
 const p={}
 for(const k of ['action','dialogue','camera','sound']){if(typeof r[k]!=='string')throw Error('Неполный ответ модели');p[k]=r[k]}
 if(!r.action.trim()||!(r.seconds>0&&r.seconds<=3600))throw Error('Некорректная длительность или пустое действие')
 return {...p,frames:Math.max(1,Math.round(r.seconds*f.fps))}
 })
 if(script)return applyDraft(draft.map(x=>makeShot(x)),result.report)
 pop('Предложенная постановка','<p>'+esc(result.report)+'</p>'+draft.map((x,i)=>'<div class="panel"><h3>'+esc(nameShot(plans[i]))+'</h3>'+['action','dialogue','camera','sound','frames'].map((k,l)=>'<p><b>'+['Действие','Реплика','Камера','Звук','Кадров'][l]+'</b> '+(x[k]!==plans[i][k]?'<del>'+esc(plans[i][k])+'</del> → ':'')+esc(x[k])+'</p>').join('')+'</div>').join(''),'Применить',()=>change(()=>plans.forEach((x,i)=>Object.assign(x,draft[i],{state:1,aiLog:String(result.report)}))),true)
 },true)
 enable('OpenAI')
}


function stageBox(){
 const lens=Number(s.camera.match(/\b(\d+)\s*(?:мм|mm)/i)?.[1])||[35,50,80,90,25][s.size]
 pop('Черновая 3D-сцена',sel('stageEngine','Открыть в программе','blend',{blend:'Blender · .blend',ue:'Unreal Engine 5 · .fbx',max:'3ds Max · .fbx'})+
 group(inp('lens','Объектив, мм',lens,'','number','min="8" max="300"'),inp('actors','Фигур в кадре',Math.max(1,shotPeople(f,s).length),'','number','min="1" max="12"'))+
 '<p>'+esc(sizes[s.size])+' план · '+esc(moves[s.move])+' · '+s.frames+' кадр. · '+f.fps+' fps</p><p>Blender соберёт площадку с камерой, светом и простыми фигурами. Готовый файл скачается на компьютер. Для Unreal Engine и 3ds Max открой его через импорт FBX. Модели героев нужно подставить вручную.</p>'+
 (token?'<small>Нужен Blender в PATH или переменная IZT_BLENDER с путём к программе.</small>':access()),token?'Собрать и скачать':'',async()=>{
 const j={op:'stage',lens:+val('lens'),count:+val('actors'),frames:s.frames,fps:f.fps,ratio:f.ratio,ext:val('stageEngine')==='blend'?'blend':'fbx',move:s.move,size:s.size}
 $('#msg').textContent='Blender собирает площадку…'
 const result=await request('run',j,true)
 download('IZT-'+pad(idx()+1)+'.'+j.ext,result)
 })
}

