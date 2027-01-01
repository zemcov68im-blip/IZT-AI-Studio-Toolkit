'use strict'
function dispatchBox(){
 pop('Подготовка сцены','<p>Раздать задачи — создать список по отделам из действий, реплик, длительности и файлов. Готовность отмечаешь ты. Локальная подготовка не вызывает ИИ.</p>'+b('tasks','Раздать задачи','team','white')+'<p>Для нового режиссёрского решения по всей сцене можно обратиться к OpenAI. Сначала проверь предложенные изменения.</p>'+b('directScene','Согласовать постановку с ИИ','star','lime','',!token)+access())
}

const models={video:'Видео · fal',image:'Кадр · GPT Image',banana:'Кадр · Nano Banana 3 / fal',speech:'Реплика · ElevenLabs',voice:'Реплика · ElevenLabs / fal',fish:'Реплика · Fish Audio',sound:'Шумы · ElevenLabs',music:'Музыка · ElevenLabs'}
const provider={video:'fal',image:'OpenAI',banana:'fal',speech:'ElevenLabs',voice:'fal',fish:'Fish Audio',sound:'ElevenLabs',music:'ElevenLabs'}
const cuts={'Seedance 2.6':[4,30],HappyWan:[2,45],'Kling 4.0':[3,30]}
function enable(key){
 const button=$('#modal [data-op=submit]')
 if(!token||!cloud.tools[key]){
 if(button)button.disabled=true
 $('#msg').textContent=token?'Не настроен '+key+'. Проверь переменные среды и перезапусти студию.':'Доступно в версии для компьютера'
 }else{if(button)button.disabled=false;$('#msg').textContent=''}
}
const sentFiles=op=>listInputs(f,s).filter(a=>op==='video'||(['image','banana'].includes(op)&&kind(a)==='image'))
const fileNames=items=>items.length?'<p>Будут отправлены файлы</p><div class="refs">'+items.map(a=>kind(a)==='image'?'<span class="ref">'+img(a)+'</span>':ico(kind(a)==='video'?'video':'sound')).join('')+'</div><p>'+esc(items.map(a=>a.name).join(' · '))+'</p>':'<p>Будет отправлен только текст с настройками.</p>'
function generateBox(k){
 pop('Создать дубль · план '+pad(idx()+1),sel('generator','Что сделать',Object.hasOwn(models,k)?k:'video',models)+'<div id="genfields"></div>'+access(),token?'Проверить и отправить':'',submitGeneration,true)
 genFields()
}
function genFields(){
 const op=val('generator'),items=sentFiles(op),speaker=shotPeople(f,s).find(p=>p.voice),n=Math.ceil(secs(s,f))
 let msg=promptFor(f,s),extra=''
 if(op==='video'){
 extra=group(sel('model','Модель','Seedance 2.6',Object.fromEntries(Object.keys(cuts).map(k=>[k,k]))),inp('secondsGen','Длина дубля, с',Math.min(30,Math.max(4,n)),'','number','min="2" max="45" step="1"'))+'<small>План занимает '+secs(s,f)+' с. Длинный дубль можно обрезать в монтаже.</small>'
 }else if(op==='image'||op==='banana'){
 msg=msg.split('\n').filter(l=>!/^@(Video|Audio)|^Звук/.test(l)).join('\n')
 extra='<p>Результат станет основным кадром. Предыдущий останется в архиве.</p>'
 }else if(op==='sound'||op==='music'){
 msg=op==='music'?'Оригинальная инструментальная музыка. '+s.action:s.sound
 extra=inp('secondsGen','Длина звука, с',op==='music'?Math.max(3,Math.min(600,n)):Math.min(30,n),'','number','min="1"')
 }else{
 msg=s.dialogue
 extra=op==='voice'?sel('speaker','Голос','George',{George:'George',Sarah:'Sarah',Rachel:'Rachel',Brian:'Brian'}):inp('speaker','ID разрешённого голоса '+provider[op],op==='fish'?shotPeople(f,s).find(p=>p.fish)?.fish||'':speaker?.voice||'')
 }
 $('#genfields').innerHTML=extra+inp('genText','Запрос',msg,'Введи текст','area','rows="6"')+fileNames(items)+'<p>Платный запрос · '+esc(provider[op])+'. Передача материалов происходит после подтверждения. Тариф зависит от твоего аккаунта.</p>'
 enable(provider[op])
}
async function submitGeneration(){
 const op=val('generator'),items=sentFiles(op),prompt=val('genText')
 if(!prompt)throw Error('Заполни запрос')
 const j={op,confirmed:true}
 if(op==='video'||op==='image'||op==='banana'){
 Object.assign(j,{ratio:f.ratio,prompt,image:[],video:[],audio:[]})
 if(op==='video'){
 j.model=val('model');j.seconds=+val('secondsGen')
 const [lo,hi]=cuts[j.model]
 if(!Number.isInteger(j.seconds)||j.seconds<lo||j.seconds>hi)throw Error('Укажи целое число секунд от '+lo+' до '+hi)
 if(!items.some(x=>kind(x)!=='audio'))throw Error('Для видео добавь кадр или видеореференс')
 }
 }else{
 j.text=prompt
 if($('#secondsGen'))j.seconds=+val('secondsGen')
 if($('#speaker')){j.voice=val('speaker');if(!j.voice)throw Error('Укажи голос')}
 }
 if(!confirm('Передать запрос и '+items.length+' файл(ов) в '+provider[op]+'? Провайдер может списать средства.'))return false
 $('#msg').textContent='Ожидаю результат. Не закрывай студию и не повторяй запрос.'
 for(const a of items)j[kind(a)].push(await readData(await getBlob(f,a)))
 const r=await request('run',j),blob=await makeBlob(r.data)
 const ext=Object.keys(types).find(k=>types[k]===blob.type)
 const still=blob.type.startsWith('image/')
 const a=await rememberFile(new File([blob],'IZT-'+pad(idx()+1)+'-'+Date.now()+'.'+ext),still?'frame':'take',models[op]+' · '+pad(idx()+1))
 a.episode=ep.id;a.note=(j.model||provider[op])+(r.request?' · '+r.request:'');a.prompt=prompt;a.auto=false
 change(()=>{f.assets.push(a);if(still){s.image=a.id;tab='board'}else{
 const t=addTake(s,a,['music','sound','video'].includes(op)?op:'voice');t.note=a.note;tab='takes'
 }})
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
 const text=[f.name+' / '+ep.name+' / '+sc.name,f.style,f.memory,...(script?f.people.map(p=>p.name+' — '+p.look):[]),...(script?[sc.script]:plans.map((x,i)=>'План '+(i+1)+'\n'+promptFor(f,x)))].join('\n')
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

