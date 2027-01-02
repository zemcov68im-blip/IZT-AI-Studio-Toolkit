'use strict'
// A film owns the complete archive. Scenes and takes hold identifiers only.
const uid=()=>globalThis.crypto.randomUUID?.().replaceAll('-','')||Array.from(crypto.getRandomValues(new Uint8Array(16)),b=>b.toString(16).padStart(2,'0')).join('')
const pad=n=>String(n).padStart(2,'0')
const trim=s=>String(s||'').trim()
const split=s=>String(s||'').split(/[,;\n]/).map(trim).filter(Boolean)
const lower=s=>String(s).toLowerCase().replaceAll('ё','е')
const words=s=>lower(s).match(/[а-яa-z0-9]+/g)||[]
function mentions(text,phrase){
 const q=words(phrase).join(' ')
 return !!q&&(' '+words(text).join(' ')+' ').includes(' '+q+' ')
}
const sizes=['Общий','Средний','Крупный','Деталь','Дальний']
const moves=['Статика','Наезд','Отъезд','Панорама','Облёт','Сопровождение']
const roles={reference:'Референсы',storyboard:'Раскадровки',frame:'Кадры',character:'Герои',location:'Локации',prop:'Реквизит',transport:'Транспорт',motion:'Движение',voice:'Голоса',music:'Музыка',sound:'Шумы',style:'Стиль',model:'3D',other:'Наработки',take:'Дубли'}
const tracks={video:'Видео',voice:'Речь',sound:'Шумы',music:'Музыка'}
const types={png:'image/png',jpg:'image/jpeg',jpeg:'image/jpeg',webp:'image/webp',wav:'audio/wav',mp3:'audio/mpeg',m4a:'audio/mp4',ogg:'audio/ogg',flac:'audio/flac',aac:'audio/aac',webm:'video/webm',mp4:'video/mp4',mov:'video/quicktime',blend:'application/octet-stream',max:'application/octet-stream',fbx:'application/octet-stream',glb:'application/octet-stream',uproject:'application/octet-stream',txt:'text/plain',pdf:'application/pdf'}
const clean=n=>n.replace(/[^\p{L}\d._ -]/gu,'_').slice(0,100)
const kind=a=>a?.mime.split('/')[0]
const makeShot=(p={})=>({id:uid(),title:'',action:'',dialogue:'',frames:72,size:0,move:0,camera:'',sound:'',state:0,cast:[],refs:[],skip:[],image:'',takes:[],start:0,grade:'',caption:'',...p})
const mkScene=(name='Сцена 1')=>({id:uid(),name,script:'',shots:[makeShot()]})
const mkEpisode=(name='Серия 1',season=1)=>({id:uid(),name,season,scenes:[mkScene()]})
const mkFilm=name=>({id:uid(),name,style:'',memory:'',assets:[],people:[],episodes:[mkEpisode()],fps:24,ratio:'16:9',jobs:[]})
const mkStudio=name=>({id:uid(),name,films:[]})
function demo(){
 const st=mkStudio('Моя студия'),f=mkFilm('Северный свет'),e=f.episodes[0],sc=e.scenes[0]
 st.films.push(f);st.demo=true;f.demo=true
 f.style='Живописная 2D-анимация. Янтарный свет, холодные синие тени, фактура гуаши.'
 f.memory='Мира — смотрительница маяка. Её спутник, белый лис Искра, первым замечает перемену погоды.'
 e.name='Сигнал';sc.name='У маяка'
 const names=['Маяк на скалах','Мира','Искра','Латунный фонарь','Подвесной мост','Северное сияние']
 f.assets=names.map((name,i)=>({id:uid(),name,filename:'frame-'+(i+1)+'.jpg',role:['location','character','character','prop','location','frame'][i],mime:'image/jpeg',note:'',tags:['маяк, маяка','','','фонарь','мост, мосту',''][i],auto:true,demo:i}))
 const id=i=>f.assets[i].id
 f.people=[{id:uid(),name:'Мира',look:'Короткие тёмные волосы, веснушки, жёлтый плащ',also:'Миры, Мире',voice:'',refs:[id(1)]},{id:uid(),name:'Искра',look:'Маленький белый лис с янтарными глазами',also:'Лис, Искру',voice:'',refs:[id(2)]}]
 sc.shots=names.map((n,i)=>makeShot({title:['Маяк на скалах','Взгляд Миры','Белый лис','Огонь в руке','Через мост','Северное сияние'][i],image:id(i),frames:[96,72,48,48,96,120][i],state:[2,2,1,1,0,0][i],size:[0,2,1,3,4,0][i],move:[3,1,5,0,5,2][i],action:['Мира стоит на краю утёса. Вдалеке загорается маяк, ветер треплет жёлтый плащ.','Мира замечает вспышку за горизонтом и поворачивается к морю.','Искра бежит сквозь траву по краю скалы.','Мира поднимает фонарь. Пламя дрожит на ветру.','Мира и Искра бегут по подвесному мосту над волнами.','Мира и Искра с балкона маяка смотрят, как небо вспыхивает зелёным.'][i],dialogue:i===1?'Видишь? Он снова зовёт нас.':'',sound:['Прибой, чайки, ветер','Волны затихают','Шорох травы','Звон латунного кольца','Скрип досок, пена','Тишина, далёкий гул моря'][i]}))
 sc.script=sc.shots.map(s=>s.frames/24+' | '+s.action+(s.dialogue?' | '+s.dialogue:'')).join('\n')
 return {v:4,studios:[st],cursor:[st.id,f.id,e.id,sc.id,sc.shots[0].id]}
}
const shotPeople=(f,s)=>f.people.filter(p=>s.cast.includes(p.id)||[p.name,...split(p.also)].some(n=>mentions(s.action+' '+s.dialogue,n)))
function references(f,s){
 const people=shotPeople(f,s),bound=people.flatMap(p=>p.refs)
 const text=[s.action,s.dialogue,s.camera,s.sound,s.cuePrompt||'',...people.map(p=>p.name)].join(' ')
 return f.assets.filter(a=>s.refs.includes(a.id)||(!s.skip.includes(a.id)&&!a.episode&&a.auto&&a.role!=='take'&&(bound.includes(a.id)||[a.name,...split(a.tags)].some(n=>mentions(text,n)))))
}
function parseScript(text,fps){
 const lines=text.split(/\n/).map(trim).filter(Boolean)
 if(!lines.length||lines.length>500)throw Error('Напиши от 1 до 500 строк сценария')
 return lines.map((row,i)=>{
 const parts=row.split('|').map(trim)
 const timed=parts.length>1&&/^[\d.,]+\s*[сs]?$/i.test(parts[0])
 const secs=timed?Number(parts.shift().replace(',','.').replace(/[сs]/i,'')):Math.max(3,Math.ceil(words(row).length/2.5))
 let [action,dialogue='',camera='',sound='']=parts
 if(!action||!Number.isFinite(secs)||secs<=0||secs>3600||parts.length>4)throw Error('Проверь строку '+(i+1)+' и длительность')
 const say=action.match(/^([^:]{1,32}):\s*(.+)$/)
 if(!dialogue&&say){action=say[1]+' говорит';dialogue=say[2]}
 return makeShot({action,dialogue,camera,sound,frames:Math.max(1,Math.round(secs*fps))})
 })
}
const asset=(f,id)=>f.assets.find(a=>a.id===id)
const chosen=(s,k)=>s.takes.find(t=>t.track===k&&t.use)
function listInputs(f,s){
 return [...new Set([asset(f,s.image),...[s.keys?.first,...(s.keys?.middle||[]),s.keys?.last].map(id=>asset(f,id)),...references(f,s)])].filter(a=>a&&['image','audio','video'].includes(kind(a)))
}
function heroText(p){
 return [p.name+' — '+p.look,p.motionText&&'Движения и мимика — '+p.motionText,p.speechText&&'Голос и речь — '+p.speechText].filter(Boolean).join(' · ')
}
function promptFor(f,s){
 if(typeof s.cuePrompt==='string')return s.cuePrompt
 const count={image:0,video:0,audio:0}
 return [f.style,f.ratio+' · '+f.fps+' fps · '+Number((s.frames/f.fps).toFixed(3))+' с',...shotPeople(f,s).map(heroText),sizes[s.size]+' план. '+moves[s.move]+'. '+s.camera,s.action,s.dialogue&&'Реплика — '+s.dialogue,s.sound&&'Звук — '+s.sound,...listInputs(f,s).map(a=>{let k=kind(a);return ({image:'@Image',audio:'@Audio',video:'@Video'})[k]+(++count[k])+' '+a.name+' '+(s.notes?.[a.id]??a.note??'')})].filter(Boolean).join('\n')
}
function addTake(s,a,track,select=!chosen(s,track)){
 if(select)s.takes.forEach(t=>{if(t.track===track)t.use=false})
 const take={id:uid(),asset:a.id,track,use:select,cost:0,note:'',gain:1}
 s.takes.push(take);return take
}
function directorPlan(f,sc){
 return sc.shots.map((s,i)=>{
 const inputs=listInputs(f,s),missing=[]
 if(!s.action)missing.push('Опиши действие')
 if(!s.image&&!chosen(s,'video'))missing.push('Нужен основной кадр или видео')
 if(s.dialogue&&!chosen(s,'voice'))missing.push('Запиши реплику')
 if(s.sound&&!chosen(s,'sound'))missing.push('Подбери шумы')
 return {i,title:s.title||'План '+pad(i+1),inputs,people:shotPeople(f,s),prompt:promptFor(f,s),missing}
 })
}
const secs=(s,f)=>+(s.frames/f.fps).toFixed(3)
const jsonCopy=o=>JSON.parse(JSON.stringify(o))
const validId=x=>typeof x==='string'&&/^[a-z0-9_-]{1,80}$/i.test(x)
function checkFilm(f){
 const fail=()=>{throw Error('Повреждён проект или есть ссылка за пределы архива')},seen=new Set()
 const key=x=>{if(!validId(x)||seen.has(x))fail();seen.add(x)}
 const checkName=o=>{key(o.id);if(typeof o.name!=='string')fail()}
 function checkRoute(owner,isShot,episode){
 const r=owner.route
 if(r===undefined)return
 const safeStage=n=>Number.isInteger(n)&&n>=0&&n<=5
 const stamp=t=>Number.isSafeInteger(t)&&t>=0&&t<8640000000000000
 if(!r||!safeStage(r.step)||r.step<(isShot?2:1)||!stamp(r.stamp)||typeof r.source!=='string'||typeof r.incoming!=='string'||!Array.isArray(r.log)||r.log.length>30||r.log.some(l=>!l||!safeStage(l.from)||!safeStage(l.to)||!stamp(l.stamp)))fail()
 if(r.inputs!==undefined){
 validateIds(r.inputs,files)
 if(r.inputs.some(id=>{const a=asset(f,id);return a.episode&&a.episode!==episode}))fail()
 }
 if(!isShot&&r.step===1)parseScript(r.source,f.fps)
 }
 checkName(f)
 if(f.canvases!==undefined)checkCanvases(f,fail)
 if(!Number.isInteger(f.fps)||f.fps<1||f.fps>120||!['16:9','9:16','4:3','1:1'].includes(f.ratio)||!f.episodes.length)fail()
 const episodes=new Set(f.episodes.map(e=>e.id))
 for(const a of f.assets){if(a.episode!==undefined&&!episodes.has(a.episode))fail();checkName(a);if(!Object.values(types).includes(a.mime)||!Object.hasOwn(roles,a.role)||typeof a.filename!=='string')fail()}
 const files=new Set(f.assets.map(a=>a.id)),cast=new Set(f.people.map(p=>p.id))
 const validateIds=(xs,set)=>{if(!Array.isArray(xs)||xs.some(x=>!set.has(x)))fail()}
 for(const p of f.people){checkName(p);if([p.motionText,p.speechText].some(v=>v!==undefined&&typeof v!=='string'))fail();validateIds(p.refs,files);if(p.boards!==undefined)validateIds(p.boards,new Set(p.refs));if(p.refs.some(id=>asset(f,id).episode))fail()}
 for(const e of f.episodes){
 checkName(e)
 if(e.place!==undefined&&(!Array.isArray(e.place)||e.place.length!==2||!e.place.every(validId)))fail()
 if(!e.scenes.length||!Number.isInteger(e.season)||e.season<1)fail()
 for(const sc of e.scenes){
 checkName(sc);checkRoute(sc,false,e.id)
 if(sc.consultations!==undefined&&(!Array.isArray(sc.consultations)||sc.consultations.length>80||sc.consultations.some(entry=>!entry||!['Claude','OpenAI'].includes(entry.service)||typeof entry.question!=='string'||typeof entry.reply!=='string'||typeof entry.model!=='string'||!Number.isSafeInteger(entry.stamp))))fail()
 if(sc.chatDraft!==undefined&&typeof sc.chatDraft!=='string')fail()
 if(sc.writing!==undefined&&!['prompt','script'].includes(sc.writing))fail()
 if(sc.brief!==undefined&&typeof sc.brief!=='string')fail()
 if(sc.tasks&&(!Array.isArray(sc.tasks)||sc.tasks.some(t=>!Number.isInteger(t.plan))))fail()
 if(!sc.shots.length||typeof sc.script!=='string')fail()
 for(const s of sc.shots){
 for(const [bank,keys] of [['adjust',['light','contrast','saturation']],['levels',Object.keys(tracks)],['off',Object.keys(tracks)]]){
 const row=s[bank]
 if(row!==undefined&&(!row||typeof row!=='object'||Array.isArray(row)||Object.entries(row).some(([k,n])=>!keys.includes(k)||(bank==='off'?typeof n!=='boolean':!Number.isFinite(n)||n<(bank==='adjust'?-100:0)||n>100))))fail()
 }
 for(const id of [s.image,s.overlay,...s.refs,...s.takes.map(t=>t.asset)]){
 const owner=asset(f,id)?.episode
 if(owner&&owner!==e.id)fail()
 }
 checkRoute(s,true,e.id)
 if(s.recipes!==undefined&&(!s.recipes||typeof s.recipes!=='object'||Array.isArray(s.recipes)||Object.values(s.recipes).some(row=>!row||typeof row!=='object'||Array.isArray(row))))fail()
 const dict=x=>!!x&&typeof x==='object'&&!Array.isArray(x)
 const scoped=(id,type)=>{const a=asset(f,id);return !!a&&(!a.episode||a.episode===e.id)&&kind(a)===type}
 if(s.space!==undefined&&(!dict(s.space)||!Array.isArray(s.space.inputs)||s.space.inputs.some(id=>!scoped(id,'image'))||s.space.inputs.length>6||typeof s.space.prompt!=='string'||typeof s.space.report!=='string'))fail()
 if(s.keys!==undefined){
 if(!dict(s.keys))fail()
 const mid=s.keys.middle??[]
 if(!Array.isArray(mid)||mid.length>50||mid.some(id=>!scoped(id,'image')))fail()
 for(const id of [s.keys.first,s.keys.last])if(id!==undefined&&id!==''&&!scoped(id,'image'))fail()
 }
 if(s.frameOptions!==undefined&&(!Array.isArray(s.frameOptions)||s.frameOptions.some(id=>!scoped(id,'image'))))fail()
 if(s.space!==undefined){try{geometry(s.space)}catch{fail()};if(!['OpenAI','Claude'].includes(s.space.service))fail()}
 if(s.videoRatio!==undefined&&!['16:9','9:16','1:1','4:3','3:4','21:9'].includes(s.videoRatio))fail()
 if(s.frameResult!==undefined&&!scoped(s.frameResult,'image'))fail()
 if(s.audioRoles!==undefined&&(!dict(s.audioRoles)||Object.entries(s.audioRoles).some(([id,v])=>!scoped(id,'audio')||!['voice','sound','music'].includes(v))))fail()
 if(s.videoSeconds!==undefined&&(!dict(s.videoSeconds)||Object.values(s.videoSeconds).some(v=>!Number.isFinite(v))))fail()
 if(s.audioJobs!==undefined&&(!dict(s.audioJobs)||Object.values(s.audioJobs).some(j=>!dict(j)||['text','lyrics','engine'].some(k=>j[k]!==undefined&&typeof j[k]!=='string')||j.seconds!==undefined&&!Number.isFinite(j.seconds)||j.speakers!==undefined&&(!dict(j.speakers)||Object.values(j.speakers).some(v=>typeof v!=='string')))))fail()
 for(const k of ['audioTab','frameDraft','frameTarget','frameMode','frameTool','klingVoice','seedTask','seedNum','klingCuts','previousVideoMode'])if(s[k]!==undefined&&typeof s[k]!=='string')fail()
 if((s.videoDraft!==undefined&&typeof s.videoDraft!=='string')||(s.videoModel!==undefined&&typeof s.videoModel!=='string'))fail()
 if(s.cuePrompt!==undefined&&typeof s.cuePrompt!=='string')fail()
 key(s.id);validateIds(s.refs,files);validateIds(s.cast,cast);validateIds(s.skip,files)
 if(!Number.isInteger(s.frames)||s.frames<1||s.frames>f.fps*86400||!Number.isFinite(s.start)||s.start<0||!Number.isInteger(s.size)||!sizes[s.size]||!Number.isInteger(s.move)||!moves[s.move]||![0,1,2].includes(s.state))fail()
 for(const k of ['title','action','camera','sound','dialogue','caption'])if(typeof s[k]!=='string')fail()
 if((s.image&&kind(asset(f,s.image))!=='image')||(s.overlay&&kind(asset(f,s.overlay))!=='image')||!['','warm','cool','mono'].includes(s.grade))fail()
 for(const t of s.takes){key(t.id);if((t.offset!==undefined&&(!Number.isFinite(t.offset)||Math.abs(t.offset)>=86400))||!Object.hasOwn(tracks,t.track)||kind(asset(f,t.asset))!==(t.track==='video'?'video':'audio')||!Number.isFinite(t.cost)||t.cost<0||!Number.isFinite(t.gain)||t.gain<0||t.gain>2)fail()}
 }
 }
 }
 return f
}
function convertOld(p){
 if(p.version!==1||!p.shots?.length||typeof p.title!=='string')throw Error('Нужен JSON проекта IZT 1–4')
 const f=mkFilm(p.title),files=new Map(),assets=new Map(),old=new Map()
 f.fps=p.fps;f.ratio=p.ratio;f.style=p.style||'';f.memory=''
 function add(name,data,role='frame',note='',filename=name){
 if(assets.has(data))return assets.get(data)
 const mime=data.slice(5,data.indexOf(';'))
 const a={id:uid(),name,filename,mime,note,role:Object.hasOwn(roles,role)?role:'other',auto:role!=='take',tags:''}
 f.assets.push(a);files.set(a.id,data);assets.set(data,a);return a
 }
 for(const r of p.refs||[])old.set(r.id,add(r.name,r.data,r.category,r.note,r.filename))
 f.people=p.characters.map(c=>({id:uid(),name:c.name,look:c.look,also:'',voice:'',refs:[]}))
 const e=f.episodes[0];e.scenes=[];e.name=p.title
 let sc
 p.shots.forEach((v,i)=>{
 if(!sc||sc.name!=='Сцена '+v.scene){sc=mkScene('Сцена '+v.scene);e.scenes.push(sc);sc.shots=[]}
 const s=makeShot({action:v.action,camera:v.camera,sound:v.sound,dialogue:v.dialogue,frames:v.frames,size:v.size,move:v.move,state:v.status===3?2:v.status?1:0,start:v.start||0,mute:!!v.mute,cast:v.cast.map(i=>f.people[i].id),refs:(v.refs||[]).map(id=>old.get(id).id),notes:{},owner:v.owner})
 if(v.image)s.image=add('План '+pad(i+1),v.image,'frame','','shot-'+(i+1)+'.jpg').id
 for(const [id,n] of Object.entries(v.frameNotes||{}))if(old.has(id))s.notes[old.get(id).id]=n
 for(const k of ['audio','video'])if(v[k])s.refs.push(add(v[k].name,v[k].data,k==='audio'?'sound':'motion',v[k].note).id)
 for(const x of v.takes||[]){
 const t=addTake(s,add(x.name,x.data,'take'),x.kind==='video'?'video':'voice',!!x.selected)
 t.cost=x.cost;t.note=x.note;t.reject=!!x.reject
 }
 sc.shots.push(s)
 })
 for(const scene of e.scenes)scene.script=scene.shots.map(s=>[secs(s,f),s.action,s.dialogue,s.camera,s.sound].join(' | ')).join('\n')
 e.scenes[0].script=p.script||e.scenes[0].script
 return {f:checkFilm(f),files}
}
