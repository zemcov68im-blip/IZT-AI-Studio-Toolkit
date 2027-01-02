'use strict'
// A conversation belongs to one scene and one provider. Applying a suggestion is a separate action.
const services=['OpenAI','Claude']
const apiLabel={OpenAI:'GPT · OpenAI',Claude:'Claude · Anthropic'}
const meters=()=>cloud.control?.meters||{}
const numberText=v=>Number.isFinite(v)?v.toLocaleString('ru-RU'):'—'
const serviceFor=()=>services.includes(sc.chatService)?sc.chatService:'OpenAI'
const canUse=k=>!!(token&&meters()[k]?.configured)
const recent=k=>(sc.consultations||[]).filter(t=>t.service===k)
const leftNow=m=>m?.cap==null?null:Math.max(0,m.cap-m.used)
const linkApp='https://github.com/zemcov68im-blip/IZT-AI-Studio-Toolkit/releases/download/v5.8.0/IZT-Studio-Windows.zip'
function meterCard(k,compact=false){
 const m=meters()[k],left=leftNow(m)
 const stateText=!token?'На компьютере':!m?'Нет данных':!m.configured?'Нет ключа':left===0?'Стоп':'Ключ задан'
 const opNames={chat:'Чат',script:'Сценарий',compare:'Сверка',direction:'Режиссура',image:'Кадр'}
 let body=''
 if(m){
 const pct=m.cap?Math.min(100,100*m.used/m.cap):m.cap===0?100:0
 body='<div class="tally"><span>Вызовы IZT<b>'+numberText(m.used)+'</b></span><span>Токены<b>'+numberText(m.known?m.input+m.output:null)+'</b></span><span>Осталось<b>'+numberText(left)+'</b></span></div>'+
 (m.cap!==null?'<div class="fuel '+(left===0?'warn':'')+'"><i style="width:'+pct+'%"></i></div>':'')+
 '<small>'+(m.cap===null?'Свой лимит не задан':'Твой лимит · '+numberText(m.cap)+' вызовов в месяц')+'</small>'
 if(!compact){
 const details=m.last.map(row=>'<li>'+esc(new Date(row.stamp*1000).toLocaleString('ru-RU'))+' · '+esc(opNames[row.op]||'Запрос')+' · '+esc(row.model)+'<br>'+esc(row.status===200?'Вход '+numberText(row.input)+' · выход '+numberText(row.output):row.status===0?'Нет результата':'Ошибка '+(row.status>0?row.status:''))+'</li>').join('')
 const groupNames={requests:'Запросы',tokens:'Токены','input-tokens':'Входные токены','output-tokens':'Выходные токены','project-tokens':'Токены проекта'}
 const row=m.last[0]
 const rates=Object.entries(row?.rates||{}).map(([field,x])=>'<p>'+esc(groupNames[field])+' · осталось '+numberText(x.remaining)+(x.limit!=null?' из '+numberText(x.limit):'')+
 (x.reset?'<br><small>Восстановление · '+esc(k==='Claude'?new Date(x.reset).toLocaleString('ru-RU'):'через '+x.reset+' от ответа')+'</small>':'')+'</p>').join('')
 body+='<div class="actions">'+b('editCap:'+k,'Задать лимит','limits','hard')+'</div>'+
 '<p>Успешно · '+m.successful+' из '+m.used+'<br>Вход · '+numberText(m.input)+'　Выход · '+numberText(m.output)+'<br>С данными о токенах · '+m.known+' из '+m.used+'</p>'+
 '<h3>Остаток по ответу API</h3>'+(row?'<small>'+esc(row.model)+' · '+esc(new Date(row.stamp*1000).toLocaleString('ru-RU'))+'</small>':'')+(rates||'<p>Сервис пока не сообщил остаток.</p>')+
 (details?'<details><summary>Последние вызовы</summary><ol>'+details+'</ol></details>':'')
 }
 }else{
 body='<p>Данные о расходе и остатке доступны в настольной студии. Ключи на сайте не вводятся.</p>'
 }
 return '<section class="gauge"><div class="bayHead"><strong>'+apiLabel[k]+'</strong><span class="'+(canUse(k)&&left!==0?'goLamp':'')+'">'+stateText+'</span></div>'+body+'</section>'
}
async function limitsBox(){
 if(token)cloud.control=await request('meter')
 refreshRail()
 pop('ИИ и лимиты'+(token?' · '+cloud.control.month:''),'<p>Локальный счётчик охватывает все фильмы на этом компьютере. Подписки ChatGPT и Claude учитываются отдельно.</p>'+
 '<div class="actions">'+b('rates56','Мои тарифы','limits','hard')+'<small>Синий — прогноз. Красный — останется 10% лимита или меньше. Прочерк — нет данных.</small></div>'+
 (token?'<div class="mediaCaps">'+mediaKeys.map(k=>{const m=meters()[k];return b('editCap:'+k,k+' · '+numberText(m?.used)+' / '+numberText(leftNow(m)),'','hard '+(meterLow(k,0)?'lowLimit':''),'Изменить лимит · '+k)}).join('')+'</div><p>Расход / остаток за месяц в вызовах IZT. GPT Image входит в OpenAI. Генераторы медиа учитываются с версии 5.6.</p>':'')+
 '<div class="meterGrid">'+services.map(k=>meterCard(k)).join('')+'</div>'+
 (token?'<p>Считаем попытки отправки с версии 5.2, включая ошибки. Ноль блокирует вызовы. Пустое поле снимает ограничение. Отмена правки не возвращает потраченные вызовы.</p><p>Остаток API относится к последнему ответу и может устареть. Токены показаны по полю usage. Это не баланс денег или подписки.</p>':'<p>Для вызовов моделей и контроля расхода открой студию на компьютере. На сайте можно подготовить текст и выбрать материалы.</p>')+
 '<div class="actions">'+b('tab:assistant','Открыть чат','assistant','white')+b('connections','Как подключить','settings','hard')+(token?b('limits','Обновить','sync','hard'):'')+'</div>',null,null,true)
}
function capBox(k){
 const m=meters()[k]
 pop('Лимит вызовов · '+k,'<p>Общий для всех фильмов на этом компьютере. Студия уже учла '+m.used+' вызовов за '+cloud.control.month+'.</p>'+
 inp('ceiling','Вызовов на календарный месяц',m.cap??'','Без ограничения','number','min="0" max="1000000" step="1"')+
 '<p>0 остановит отправку. Оставь пустым, чтобы снять ограничение. Лимит не управляет оплатой и запросами из других программ.</p>','Сохранить',async()=>{
 const v=val('ceiling')
 if($('#ceiling').validity.badInput||v&&!/^\d{1,7}$/.test(v))throw Error('Нужно целое число от 0 до 1 000 000')
 cloud.control=await request('cap',{service:k,cap:v===''?null:Number(v)})
 if(tab==='assistant')draw()
 return limitsBox()
 })
}
function connectionBox(){
 pop('Подключение на компьютере','<p>Версия сайта хранит черновики в браузере. На компьютере запусти IZT-Studio.exe. Для переноса проекта используй «Экспорт» и «Открыть фильм».</p>'+
 '<p>Задай на компьютере нужные переменные среды и перезапусти студию. Статус «Ключ задан» подтверждает только наличие настройки. Вызов модели может быть платным.</p>'+
 '<ul><li>OpenAI · OPENAI_API_KEY</li><li>Claude · ANTHROPIC_API_KEY</li><li>Видео, Nano Banana 3 и голоса через fal · FAL_KEY</li><li>Озвучка, эффекты и музыка · ELEVENLABS_API_KEY</li><li>Fish Audio · FISH_API_KEY</li></ul>'+
 '<p>Не вставляй ключ в переписку, промпт, фильм или публичный код. Студия не проверяет ключ платным запросом при старте.</p>'+
 '<a href="'+linkApp+'">Скачать для Windows x64</a>')
}
function chatContext(k){
 const turns=recent(k).slice(-4)
 return [f.name+' / '+ep.name+' / '+sc.name,f.style&&'Стиль\n'+f.style,f.memory&&'Правила фильма\n'+f.memory,
 sc.script&&'Сценарий сцены\n'+sc.script,'План '+pad(idx()+1)+'\n'+promptFor(f,s),
 ...turns.map(t=>'Режиссёр\n'+t.question+'\nОтвет\n'+t.reply)].filter(Boolean).join('\n\n')
}
function chatField(el){
 if(el.id==='chatPlan'){selectShot(+el.value);return true}
 if(el.id!=='chatText')return false
 remember(el);sc.chatDraft=el.value;persist();return true
}
function drawAssistant(){
 const k=serviceFor(),m=meters()[k],turns=recent(k),active=canUse(k)&&leftNow(m)!==0
 const history=turns.map((t,i)=>'<article class="talk"><small>Ты · '+esc(new Date(t.stamp).toLocaleString('ru-RU'))+'</small><p>'+esc(t.question)+'</p><strong>'+esc(t.model)+'</strong><p>'+esc(t.reply)+'</p>'+(t.cut?'<small>Достигнута длина ответа. Ответ может быть неполным.</small>':'')+
 '<div class="actions">'+b('pasteScript:'+i,'В сценарий','script','hard')+b('pastePrompt:'+i,'В промпт','pen','hard')+b('copyTurn:'+i,'Копировать','copy','hard')+'</div></article>').join('')
 const pills=services.map(key=>b('chooseAI:'+key,apiLabel[key],'star','hard '+(key===k?'latched':''))).join('')
 const left='<section class="workChat metal"><div class="bayHead"><h2>Чат сцены</h2><div class="actions">'+pills+'</div></div>'+
 '<div class="thread">'+(history||'<div class="emptyChat">'+ico('assistant',36)+'<h2>Что доработаем в сцене?</h2><p>Выбери задачу или напиши свою. Перед отправкой можно проверить текст, историю и сведения о фильме.</p></div>')+'</div>'+
 '<div class="actions">'+['Сценарий','Режиссура','Промпт','Звук'].map((t,i)=>b('idea:'+i,t,stageSymbols[[0,1,2,3][i]],'hard')).join('')+'</div>'+
 '<textarea id="chatText" aria-label="Задача для ИИ" placeholder="Например, предложи две концовки без диалога…" rows="4">'+esc(sc.chatDraft||'')+'</textarea>'+
 '<div class="bayHead"><small>'+esc(m?.model||'Подготовка на сайте')+'</small>'+b('askReview',active?'Проверить и отправить':'Проверить текст','send','lime')+'</div></section>'
 const right='<section class="chatSidebar"><div class="gauge">'+b('episodes',sceneTitle(),'down','hard fill')+sel('chatPlan','Контекст плана',idx(),Object.fromEntries(sc.shots.map((x,i)=>[i,pad(i+1)+' · '+nameShot(x)])))+
 '<p>У каждой сцены отдельный чат с каждым сервисом. Последние четыре ответа выбранного собеседника и твои вопросы добавляются в черновик запроса. Медиа не отправляются.</p></div>'+
 services.map(k=>meterCard(k,true)).join('')+b('limits','Расход и лимиты','limits','white fill')+b('connections','Как подключить','settings','hard fill')+b('tab:director','В режиссёрскую','director','hard fill')+'</section>'
 $('#app').innerHTML=side()+'<div class="work">'+header()+'<main class="assistantPanel">'+left+right+'</main></div>'
 document.title=f.name+' · ИИ и лимиты'
 const thread=$('.thread');thread.scrollTop=thread.scrollHeight
 saved(dirty?'Сохраняю…':token?'На диске':'В браузере')
}
function askReview(){
 const k=serviceFor(),m=meters()[k],active=canUse(k)&&leftNow(m)!==0
 const q=(sc.chatDraft||'').trim()
 if(!q){$('#chatText').focus();return toast('Напиши задачу для студии',true)}
 pop('Проверка · '+apiLabel[k],inp('chatContext','Контекст и история · можно удалить',chatContext(k),'','area','rows="8"')+
 inp('chatQuestion','Твоя задача',q,'','area','rows="4"')+'<p>Отправляется только показанный текст и стандартная инструкция для работы в анимационной студии. Изменения в фильм вносишь ты.</p>'+
 (active?'<p>Возможна оплата · '+esc(m.model)+'</p>':'<p>'+(leftNow(m)===0?'Достигнут лимит вызовов IZT.':'Для отправки нужен ключ на компьютере.')+'</p>'+b('connections','Как подключить','settings','white'))+
 '<div class="actions">'+b('chatCopy','Скопировать задание','copy','hard')+b('limits','Лимиты','limits','hard')+'</div>',active?'Отправить в '+k:'',async()=>{
 const q=val('chatQuestion'),text=outgoing()
 if(!q||text.length>48000)throw Error('Заполни задачу и сократи текст до 48 000 символов')
 if(!confirm('Передать этот текст в '+k+'? Провайдер может списать средства.'))return false
 $('#msg').textContent='Отправляю в '+k+'…'
 let result
 try{result=await request('run',{op:'chat',service:k,text,confirmed:true})}
 catch(error){draw();throw error}
 change(()=>{
 sc.consultations=[...(sc.consultations||[]),{service:k,model:result.model,stamp:Date.now(),question:q,reply:result.reply,cut:result.cut}].slice(-80)
 sc.chatDraft=''
 })
 },true)
}
const outgoing=()=>val('chatContext')+'\n\nЗадача режиссёра\n'+val('chatQuestion')
async function copyText(text){
 try{await navigator.clipboard.writeText(text);toast('Скопировано')}
 catch{pop('Скопируй текст',inp('copyArea','',text,'','area','rows="12"'));$('#copyArea').select()}
}
function useTurn(n,script){
 const answer=recent(serviceFor())[n]
 pop(script?'Правка сценария':'Промпт · план '+pad(idx()+1),'<p>Редактируй перед применением. Заменится только текст. Планы и дубли сохранятся.</p>'+inp('useText','Предложение',answer.reply,'','area','rows="12"'),'Применить',()=>{
 const text=val('useText')
 if(!text)throw Error('Оставь текст предложения')
 change(()=>{if(script)sc.script=text;else s.cuePrompt=text;sc.writing=script?'script':'prompt';browsing=null;tab='director'})
 },true)
}
function copilotCommand(op,k,z){
 switch(op){
 case 'accountPrice':return toggleQuote58()
 case 'rates56':return rateBox()
 case 'limits':return limitsBox()
 case 'editCap':return capBox(k)
 case 'connections':return connectionBox()
 case 'chooseAI':sc.chatService=k;persist();return draw()
 case 'idea':{
 const t=$('#chatText')
 const prefix=['Напиши сценарий этой сцены по планам.','Проверь ритм сцены и предложи конкретную правку режиссуры.','Напиши видеопромпт для выбранного плана.','Составь звуковой лист по планам с паузами и репликами.'][+k]
 if(!t.value.startsWith(prefix)){t.value=prefix+'\n'+t.value;chatField(t)}
 t.focus();return
 }
 case 'askReview':return askReview()
 case 'chatCopy':return copyText(outgoing())
 case 'copyTurn':return copyText(recent(serviceFor())[+k].reply)
 case 'pasteScript':case 'pastePrompt':return useTurn(+k,op==='pasteScript')
 default:return deskCommand(op,k)
 }
}


// Forecast a local call allowance, never a provider's subscription balance.
const rateUnits={'OpenAI':'запрос GPT','Claude':'запрос Claude','image':'изображение GPT','Nano Banana 3':'изображение Nano Banana','ElevenLabs':'1000 символов ElevenLabs','ElevenLabs fal':'1000 символов ElevenLabs через fal','Fish Audio':'1000 символов Fish Audio',sound:'секунду эффектов ElevenLabs',music:'секунду музыки ElevenLabs',Suno:'запрос Suno'}
const mediaKeys=[...Object.keys(cuts),...Object.keys(rateUnits)].filter(k=>!['image','music','sound',...services].includes(k))
const costKey='izt.rates.56'
function readRates(){
 try{return JSON.parse(localStorage.getItem(costKey))||{}}catch{return {}}
}
function rateBox(){
 const r=readRates()
 pop('Мои тарифы','<p>Видео рассчитывается автоматически в USD по настройкам fal. Для остальных инструментов введи цену в одной валюте или кредитах. Пустое поле оставляет прогноз в единицах работы. Ставки хранятся в этом браузере. Для GPT и Claude укажи среднюю стоимость обращения. Учитывай качество, разрешение и собственный тариф.</p>'+
 inp('currencyLabel','Единица',r.unit||'$','','text','maxlength="8"')+'<div class="rateTable">'+Object.entries(rateUnits).map(([k,label],i)=>inp('tariff'+i,'За '+label,r[k]??'','Нет ставки','number','min="0" step="any" max="1000000"')).join('')+'</div>','Сохранить',()=>{
 const next={unit:val('currencyLabel').slice(0,8)||'$'}
 Object.keys(rateUnits).forEach((k,i)=>{
 const el=$('#tariff'+i)
 if(!el.checkValidity())throw Error('Проверь цену за '+rateUnits[k])
 if(el.value!=='')next[k]=+el.value
 })
 localStorage.setItem(costKey,JSON.stringify(next));refreshRail();return limitsBox()
 },true)
}
const meterLow=(k,n=1)=>{const m=meters()[k];return m?.cap!=null&&leftNow(m)-n<=m.cap*.1}
const priceText=(k,n)=>{
 const r=readRates()
 if(!Number.isFinite(r[k]))return ''
 const x=r[k]*n
 return ' · ≈ '+(x>0&&x<.000001?'<0,000001':x.toLocaleString('ru-RU',{maximumFractionDigits:6}))+' '+String(r.unit||'$').slice(0,8)
}
const displayService=k=>k==='OpenAI'?'GPT':k
function estimate(review=false){
 const el=id=>document.getElementById(id)?.value
 const field=id=>review?el(id):undefined
 let op=field('generator')||(!review&&tab==='director'&&byShot()?'image':tab==='frames'?frameOp():tab==='video'?'video':tab==='audioLab'?(isSuno()?'suno':soundOp()):'')
 if(review&&(field('brief')!=null||field('chatQuestion')!=null||field('layoutRequest')!=null))op=''
 let key=field('brief')!=null?'OpenAI':tab==='space'?spaceJob().service:['script','director'].includes(tab)?'OpenAI':serviceFor()
 let volume='',n=1,rate
 if(op==='video'){
 key=field('model')||selectedModel();n=Number(field('secondsGen')??videoLength(key));const job=pricingJob(key,n,(field('genText')??videoText()).trim())
 return {key,low:meterLow(key),...videoBill(job,!review&&tab==='video')}
 }else if(op==='image'||op==='banana'){
 key=op==='image'?'OpenAI':'Nano Banana 3';rate=op==='image'?'image':key
 n=op==='image'?+img26().variants:1;volume=n+' изобр.'
 }else if(op==='suno')key='Suno'
 else if(op==='sound'||op==='music'){
 key='ElevenLabs';rate=op;n=Number(field('secondsGen')??audioDuration());volume=numberText(n)+' с'
 }else if(op){
 key=op==='voice'?'ElevenLabs fal':voiceEngines[op]
 const length=Array.from((field('genText')??audioText()).trim()).length
 n=length/1000;volume=numberText(length)+' зн.'
 }else{
 const chars=review?[field('brief'),field('context'),field('chatContext'),field('chatQuestion'),field('layoutRequest')].join('').length:tab==='assistant'?(sc.chatDraft||'').length:tab==='space'?spaceJob().inputs.length:['director','script'].includes(tab)?(sc.script||'').length:0
 if(chars)volume=chars+(!review&&tab==='space'?' реф.':' зн.')
 if(!review&&!['director','assistant','script','space'].includes(tab))return null
 }
 return {key,work:(volume?' · '+volume:'')+(n>0?priceText(rate||key,n):''),low:meterLow(key)}
}
function costBlock(){
 if(tab==='video'){
 const p=estimate()
 return '<button type="button" class="jobPrice hard '+(p.low?'danger':'')+'" data-op="accountPrice" title="Оценка до генерации. Для Seedance базовая цена рассчитана по площади кадра 16:9."><strong>'+esc(p.key+' · 1 запрос'+p.work)+'</strong><span>'+(p.active?'Отключить расчёт':token&&cloud.tools.fal?'Считать по аккаунту':'Тариф аккаунта · ПК')+'</span></button>'
 }
 const p=estimate()
 if(!p)return ''
 return '<button type="button" class="jobPrice hard '+(p.low?'danger':'')+'" data-op="rates56"><strong>'+esc(displayService(p.key)+' · 1 запрос'+p.work)+'</strong><span>'+(p.work.includes('≈')?'Мои тарифы':'Задать цену')+'</span></button>'
}
function railHTML(){
 if(!s||!sc)return ''
 const plan=estimate()
 const keys=services.concat(plan&&!services.includes(plan.key)?[plan.key]:[])
 const counts=keys.map(k=>{
 const m=meters()[k],left=leftNow(m)
 const hint=displayService(k)+' · вызовы IZT за месяц · потрачено '+numberText(m?.used)+' · осталось '+numberText(left)+(m?.cap==null?' · лимит не задан':' из '+numberText(m.cap))
 return '<button type="button" class="railCell '+(meterLow(k,0)?'danger':'')+'" data-op="limits" aria-label="'+esc(hint)+'" title="'+esc(hint)+'"><strong>'+esc(displayService(k))+'</strong><span>'+numberText(m?.used)+' / '+numberText(left)+'</span></button>'
 }).join('')
 const total=token&&cloud.control?numberText(Object.values(meters()).reduce((a,m)=>a+m.used,0)):'—'
 return '<small>IZT · '+total+'<br>расход / остаток</small>'+counts+(plan&&!Object.hasOwn(genNames,tab)?'<button class="railCell forecast '+(plan.low?'danger':'')+'" type="button" data-op="rates56" title="Прогноз по моим тарифам"><strong>'+esc(displayService(plan.key))+'</strong><span>'+esc('1 запрос'+plan.work)+'</span></button>':'')
}
function counterRail(){return '<div id="counterRail" role="group" aria-label="Лимиты вызовов IZT за месяц">'+railHTML()+'</div>'}
function groupedJobs(jobs){
 const rows={}
 for(const {req} of jobs){const x=rows[req.model]??={count:0,time:0};x.count++;x.time+=req.seconds}
 return Object.entries(rows)
}
function queueAllowed(jobs){return groupedJobs(jobs).every(([k,x])=>leftNow(meters()[k])==null||leftNow(meters()[k])>=x.count)}
function refreshRail(opening=false){
 const rail=$('#counterRail')
 if(rail)rail.innerHTML=railHTML()
 const cost=$('.jobPrice');if(cost)cost.outerHTML=costBlock()
 const box=$('#prediction56')
 if(!box||!opening&&!modal.open)return
 let rows
 if($('#queueState')){
 const queue=$('#queueState')
 const next=Number(queue.dataset.sent||0)
 const jobs=sceneJobs().slice(next)
 rows=groupedJobs(jobs).map(([k,x])=>[k,x.count,sceneCost58(jobs,k)])
 }else{
 const p=estimate(true)
 if(!p)return
 rows=[[p.key,1,p.work]]
 }
 if(!rows.length){box.textContent='Очередь выполнена';return}
 box.innerHTML=rows.map(([k,count,work])=>{
 const l=leftNow(meters()[k])
 return '<div class="'+(meterLow(k,count)?'danger':'')+'">'+esc(displayService(k)+' · '+count+' запр.'+work+' · '+(l==null?(token?'без лимита IZT':'остаток доступен на ПК'):l<count?'не хватает вызовов IZT':'останется '+(l-count)+' из '+meters()[k].cap))+'</div>'
 }).join('')
}
function decorateForecast(title){
 if((modal.querySelector('#brief')&&modal.querySelector('#context'))||modal.querySelector('#chatQuestion'))modal.classList.add('scriptDesk')
 if(!$('#generator')&&!$('#brief')&&!$('#chatQuestion')&&!$('#layoutRequest')&&!$('#queueState')&&title!=='Проверка · Suno')return
 modal.querySelector('header').insertAdjacentHTML('beforeend','<section id="prediction56" aria-live="polite"></section>')
 if(!$('#generator'))refreshRail(true)
}
for(const event of ['input','change'])document.addEventListener(event,e=>{
 if(e.target.matches('input,textarea,select'))queueMicrotask(refreshRail)
})
setInterval(async()=>{
 if(token&&!document.hidden&&!busy&&$('#counterRail')){
 try{cloud.control=await request('meter');refreshRail()}catch{cloud.control=null;refreshRail()}
 }
},30000)


// Public fal estimates are local. An account quote requires explicit, scoped consent.
const clipTimes58=new Map(),prices58=new Map()
let consent58='',timer58,waiting58=''
function mediaSeconds(a){
 const src=urlOf(a.id)
 if(!src)return NaN
 if(clipTimes58.has(src))return clipTimes58.get(src)
 clipTimes58.set(src,NaN)
 const media=document.createElement('video')
 media.preload='metadata'
 media.onloadedmetadata=()=>{
 if(Number.isFinite(media.duration)&&media.duration>0)clipTimes58.set(src,media.duration)
 media.removeAttribute('src');media.load();refreshRail()
 }
 media.src=src
 return NaN
}
function listUSD(req,input){
 const {model,seconds:n,settings:{resolution:r,hdr}}=req
 if(model==='HappyWan')return (n+input)*({'480p':.05,'720p':.10,'1080p':.20}[r])
 if(model==='Kling 4.0'){
 const base=input?Math.max(n+input,n*2)*({'720p':.094,'1080p':.141,'4k':.329}[r]):n*({'720p':.157,'1080p':.235,'4k':.549}[r])
 return base+(hdr==='Вкл'?n*({'1080p':.047,'4k':.078}[r]):0)
 }
 const pixels={'720p':1280*720,'1080p':1920*1080,'4k':3840*2160}[r]
 const rate=(input?{'720p':.014,'1080p':.0154,'4k':.0064}:{'720p':.0234,'1080p':.0256,'4k':.0104})[r]
 return rate*pixels*24*(n+Math.min(input,30.2))/1024000
}
function pricingJob(model=selectedModel(),n=videoLength(model),prompt=videoText().trim()){
 const pack=videoBundle(model)
 const req=extendVideo({op:'video',model,mode:pack.mode,prompt:fullVideoText(prompt,pack),ratio:shotRatio(model),seconds:n,settings:configuredValues('video',model)},pack)
 return {req,pack,shot:s}
}
function quoteKeys({req,pack,shot}){
 const scope=JSON.stringify([f.id,shot.id,req.model,req.mode,req.prompt,req.shots,req.voiceId,pack.items.map(a=>[a.id,urlOf(a.id)])])
 return [scope,JSON.stringify([scope,req])]
}
function videoBill(job,live=false){
 const {req,pack}=job,{seconds:n,model}=req,[lo,hi]=cuts[model]
 const [scope,id]=quoteKeys(job)
 const active=scope===consent58&&token&&cloud.tools.fal
 const saved=prices58.get(id)
 const invalid=!Number.isInteger(n)||n<lo||n>hi||req.settings.hdr==='Вкл'&&req.settings.resolution==='720p'
 if(invalid)return {work:' · Проверь длительность и HDR'}
 if(live&&active&&!saved&&waiting58!==id&&!pack.problems.length&&req.prompt.trim()){
 clearTimeout(timer58)
 timer58=setTimeout(()=>askFal58(scope,id),650)
 }
 const input=pack.groups.video.reduce((t,a)=>t+mediaSeconds(a),0)
 const source=saved?.usd!=null?'fal · аккаунт':'fal · базовая'
 let usd=saved?.usd??(req.autoLength?NaN:listUSD(req,input))
 const volume=(req.autoLength?'авто':n+' с')+(input>0?' + '+numberText(input)+' с входа':'')
 const cost=Number.isFinite(usd)?'≈ '+usd.toFixed(4)+' USD':!Number.isFinite(input)?'нужна длина видео':'цена неизвестна'
 const status=saved?.failed?' · аккаунт недоступен':active&&!saved&&!pack.problems.length?' · уточняю…':''
 return {work:' · '+volume+' · '+source+' '+cost+status,usd,source,active}
}
function toggleQuote58(){
 if(!token||!cloud.tools.fal)return toast('Тариф аккаунта доступен в версии для ПК с ключом fal. Сейчас показана оценка по открытым ценам fal.')
 const job=pricingJob(),[scope,id]=quoteKeys(job)
 if(scope===consent58){
 consent58='';prices58.clear();clearTimeout(timer58);refreshRail();return
 }
 if(job.pack.problems.length)return toast(job.pack.problems[0])
 if(!videoText().trim())return toast('Заполни промпт')
 if(!confirm('Передавать в fal промпт и файлы этого плана для оценки по аккаунту при изменении настроек? Файлы будут загружаться повторно. Генерация не запускается. Отключить можно этой же кнопкой.\n'+job.pack.items.map(a=>a.name).join('\n')))return
 consent58=scope;prices58.delete(id);refreshRail()
}
async function askFal58(scope,id){
 if(tab!=='video'||consent58!==scope)return
 const film=f,job=pricingJob()
 if(quoteKeys(job)[1]!==id||waiting58===id)return
 waiting58=id
 try{
 const body={...job.req,confirmed:true}
 for(const [role,files] of Object.entries(job.pack.groups)){
 body[role]=[]
 for(const a of files)body[role].push(await readData(await getBlob(film,a)))
 }
 if(scope!==consent58||f!==film||quoteKeys(pricingJob())[1]!==id)return
 const result=await request('quote',body)
 if(!Number.isFinite(result.usd)||result.usd<0)throw Error('Цена не подтверждена')
 if(scope===consent58)prices58.set(id,result)
 }catch{if(scope===consent58)prices58.set(id,{failed:true})}
 finally{if(waiting58===id)waiting58='';refreshRail()}
}
function sceneCost58(jobs,key){
 const bills=jobs.filter(j=>j.req.model===key).map(j=>videoBill(j))
 if(bills.some(x=>!Number.isFinite(x.usd)))return ' · Стоимость не определена'
 const sources=new Set(bills.map(x=>x.source))
 return ' · '+(sources.size===1?bills[0].source:'fal · часть по базовой цене')+' ≈ '+bills.reduce((t,x)=>t+x.usd,0).toFixed(4)+' USD'
}

