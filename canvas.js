'use strict'
// A board stores only geometry, comments and references into the film archive.
const papers=['#ffe69c','#b6ef86','#9edbfc','#ffb3af','#c8bcff','#f0ece3']
const shapes={note:'Стикер',text:'Текст',block:'Блок',circle:'Круг',frame:'Рамка',image:'Кадр',ink:'Линия'}
let pageScope='scene',penMode='select',pageId='',focusCard='',cam={x:0,y:0,k:1},penColor=0,searchTerm=''
const pictures=new Map()
function checkCanvases(f,fail){
 if(!Array.isArray(f.canvases))fail()
 for(const pg of f.canvases){
 if(!pg||typeof pg.scope!=='string'||!Array.isArray(pg.nodes)||!Array.isArray(pg.edges))fail()
 const ids=new Set()
 for(const p of pg.nodes){
 if(!p||!validId(p.id)||ids.has(p.id)||!Object.hasOwn(shapes,p.kind)||!papers.includes(p.color)||typeof p.text!=='string'||typeof p.comment!=='string'||![p.x,p.y,p.w,p.h].every(Number.isFinite)||p.w<0||p.h<0)fail()
 if(p.kind==='image'&&!f.assets.some(a=>a.id===p.asset&&kind(a)==='image'))fail()
 if(p.kind==='ink'&&(!Array.isArray(p.points)||p.points.some(pt=>!Array.isArray(pt)||pt.length!==2||!pt.every(Number.isFinite))))fail()
 ids.add(p.id)
 }
 if(pg.edges.some(e=>!Array.isArray(e)||e.length!==2||!e.every(x=>ids.has(x))))fail()
 }
}
const boardScope=()=>pageScope==='film'?'film':pageScope==='episode'?'ep-'+ep.id:'sc-'+sc.id
function pageData(){
 f.canvases??=[]
 let pg=f.canvases.find(x=>x.scope===boardScope())
 if(!pg){pg={scope:boardScope(),nodes:[],edges:[]};f.canvases.push(pg)}
 return pg
}
const focusNode=()=>pageData().nodes.find(n=>n.id===focusCard)
const paper=()=>$('#ideaPaper')
const center=p=>[p.x+p.w/2,p.y+p.h/2]
const inside=(p,x,y)=>x>=p.x&&y>=p.y&&x<=p.x+p.w&&y<=p.y+p.h
function setWorld(x,y,k){
 const c=paper();cam.k=Math.min(4,Math.max(.035,k));cam.x=c.clientWidth/2-x*cam.k;cam.y=c.clientHeight/2-y*cam.k;paintIdeas()
}
function bounds(){
 const a=pageData().nodes
 if(!a.length)return [0,0,500,300]
 const l=Math.min(...a.map(p=>p.x)),t=Math.min(...a.map(p=>p.y))
 return [l-40,t-40,Math.max(...a.map(p=>p.x+p.w))-l+80,Math.max(...a.map(p=>p.y+p.h))-t+80]
}
function fitAll(){
 const [x,y,w,h]=bounds(),c=paper();setWorld(x+w/2,y+h/2,Math.min(1.35,c.clientWidth/w,c.clientHeight/h))
}
function newCard(kind,id,text='',pos){
 if(kind==='image'&&pageScope==='film'&&asset(f,id)?.episode)throw Error('Этот кадр принадлежит серии. Переключись на доску серии или сцены.')
 const c=paper(),focal=focusNode(),x=(c.clientWidth/2-cam.x)/cam.k-100,y=(c.clientHeight/2-cam.y)/cam.k-65
 const p={id:uid(),kind,text,comment:'',x:focal?focal.x+focal.w+50:x,y:focal?focal.y:y,w:210,h:146,color:papers[penColor],asset:id||''}
 if(kind==='note'){p.w=170;p.h=164}
 if(kind==='block'){p.w=270;p.h=116}
 if(kind==='image'){p.w=264;p.h=164}
 if(kind==='circle')p.w=p.h
 if(kind==='frame'){p.w=580;p.h=336}
 if(pos)[p.x,p.y]=pos
 change(()=>{const a=pageData().nodes;kind==='frame'?a.unshift(p):a.push(p)},false)
 penMode='select';focusCard=p.id;drawIdeas()
 if(!pos&&!focal&&kind==='image')fitAll()
 if((p.x+p.w)*cam.k+cam.x>paper().clientWidth&&focal)fitAll()
 if(!text&&kind!=='image')editNote()
}
function editNote(){
 const p=focusNode();if(!p)return toast('Выбери карточку на доске')
 pop(shapes[p.kind],inp('cardText','Текст',p.text,'Запиши идею…','area','rows="6"')+inp('comment','Комментарий',p.comment,'Что уточнить?','area','rows="3"')+'<label class="row"><input type="checkbox" id="pinNote" '+(p.lock?'checked':'')+'>Закрепить положение</label>','Сохранить',()=>change(()=>{p.text=val('cardText');p.comment=val('comment');p.lock=$('#pinNote').checked}))
}
function searchCards(value){
 searchTerm=value.trim().toLowerCase()
 const p=pageData().nodes.find(p=>searchTerm&&[p.text,p.comment].join(' ').toLowerCase().includes(searchTerm))
 if(p){focusCard=p.id;setWorld(...center(p),1)}else paintIdeas()
}
let wireTip=null
function drawWire(g,from,to,preview=false){
 if(!from||!to||from===to)return
 const [x,y]=center(from),[u,v]=center(to),dx=u-x,dy=v-y
 const across=Math.abs(dx)-(from.w+to.w)/2>=Math.abs(dy)-(from.h+to.h)/2,sx=across?Math.sign(dx):0,sy=across?0:Math.sign(dy)
 const ax=x+sx*from.w/2,ay=y+sy*from.h/2,bx=u-sx*to.w/2,by=v-sy*to.h/2
 const span=(bx-ax)*sx+(by-ay)*sy
 if(span<=0&&!preview)return
 const d=Math.min(210,Math.max(14,span*.48)),r=Math.max(4,Math.min(14,span*.32))
 g.save();g.strokeStyle=g.fillStyle=preview?'#b8ff6d':'#83d6ff';g.lineWidth=3;g.lineCap='round'
 if(preview)g.setLineDash([6,7])
 g.beginPath();g.moveTo(ax,ay)
 g.bezierCurveTo(ax+sx*d,ay+sy*d,bx-sx*d,by-sy*d,bx-sx*r*.65,by-sy*r*.65);g.stroke()
 g.beginPath();g.arc(ax,ay,5,0,Math.PI*2);g.fill()
 g.translate(bx,by);g.rotate(Math.atan2(sy,sx));g.beginPath();g.moveTo(0,0);g.lineTo(-r,-r*.54);g.lineTo(-r*.76,0);g.lineTo(-r,r*.54);g.closePath();g.fill();g.restore()
}
function paintIdeas(out,view){
 const c=out||paper()
 if(!c||tab!=='ideas')return
 const g=c.getContext('2d'),pg=pageData(),v=view||cam,r=out?1:Math.min(2,window.devicePixelRatio||1)
 if(!out){c.width=c.clientWidth*r;c.height=c.clientHeight*r;$('#scaleLabel').textContent=Math.round(cam.k*100)+'%'}
 g.scale(r,r)
 const w=c.width/r,h=c.height/r
 g.fillStyle='#242524';g.fillRect(0,0,w,h)
 const step=32*v.k*(v.k<.35?8:1)
 g.fillStyle='#464844';for(let x=v.x%step;x<w;x+=step)for(let y=v.y%step;y<h;y+=step)g.fillRect(x,y,1.5,1.5)
 if(!pg.nodes.length){g.font='600 19px sans-serif';g.textAlign='center';g.fillStyle='#e7e4dc';g.fillText('Дважды нажми для заметки',w/2,h/2,w-16)}
 g.translate(v.x,v.y);g.scale(v.k,v.k)
 const nodes=new Map(pg.nodes.map(p=>[p.id,p]))
 for(const [a,b] of pg.edges)drawWire(g,nodes.get(a),nodes.get(b))
 if(!out&&penMode==='wire'&&wireTip&&focusNode()){
 const dest=pg.nodes.slice().reverse().find(p=>p.id!==focusCard&&inside(p,...wireTip))
 drawWire(g,focusNode(),dest||{x:wireTip[0],y:wireTip[1],w:0,h:0},true)
 }
 for(const p of pg.nodes){
 g.save();g.translate(p.x,p.y)
 const {kind,color,w,h}=p
 g.fillStyle=color;g.lineWidth=3;g.strokeStyle=color
 if(kind==='ink'){
 g.beginPath();for(const [x,y] of p.points)g.lineTo(x,y);g.stroke()
 }else if(kind==='image'){
 const url=urlOf(p.asset)
 if(url){
 if(!pictures.has(url)){const im=new Image();im.onload=()=>paintIdeas();pictures.set(url,im);im.src=url}
 const im=pictures.get(url)
 if(im.naturalWidth){const q=Math.min(w/im.naturalWidth,h/im.naturalHeight);g.drawImage(im,(w-im.naturalWidth*q)/2,0,im.naturalWidth*q,im.naturalHeight*q)}
 }
 }else if(kind==='note'){
 const fold=Math.min(22,w/4,h/4)
 g.shadowColor='#0009';g.shadowBlur=14;g.shadowOffsetY=7
 g.beginPath();g.moveTo(0,0);g.lineTo(w,0);g.lineTo(w,h-fold);g.lineTo(w-fold,h);g.lineTo(0,h);g.closePath();g.fill()
 g.shadowBlur=g.shadowOffsetY=0;g.fillStyle='#50300024';g.fillRect(0,0,w,18)
 g.beginPath();g.moveTo(w-fold,h);g.lineTo(w-fold,h-fold);g.lineTo(w,h-fold);g.closePath();g.fillStyle='#fff9';g.fill()
 g.fillStyle='#f9eed991';g.rotate(-.05);g.fillRect(w*.28,-4,w*.44,18)
 }else if(kind==='block'){
 g.beginPath();g.roundRect(0,0,w,h,10);g.fillStyle='#18252e';g.fill();g.lineWidth=2;g.stroke()
 g.fillStyle=color;g.beginPath();g.roundRect(7,8,5,h-16,3);g.fill()
 }else{
 g.beginPath()
 if(kind==='circle')g.ellipse(w/2,h/2,w/2,h/2,0,0,Math.PI*2)
 else g.roundRect(0,0,w,h,kind==='block'?17:4)
 if(kind==='frame')g.stroke()
 else if(kind!=='text'){g.shadowColor='#0006';g.shadowBlur=10;g.shadowOffsetY=6;g.fill();g.shadowBlur=g.shadowOffsetY=0}
 }
 g.fillStyle=kind==='block'?'#f3f5fc':['frame','text','image','ink'].includes(kind)?color:'#20251f'
 g.font='600 17px sans-serif'
 const margin=kind==='circle'?25:kind==='block'?22:14
 let y=kind==='image'?h+18:kind==='note'?42:margin+15
 for(const line of p.text.split('\n')){
 let buf=''
 for(const ch of line){
 if(g.measureText(buf+ch).width>w-2*margin){if(y<h-4)g.fillText(buf,margin,y);buf='';y+=21}
 buf+=ch
 }
 if(y<h-4||kind==='image'&&y===h+18)g.fillText(buf,margin,y);y+=21
 }
 if(p.comment||p.lock){g.font='bold 12px sans-serif';g.fillText((p.lock?'◆ ':'')+(p.comment?'● Комментарий':''),8,h-7,w-12)}
 if(!out&&p.id===focusCard){
 g.strokeStyle='#a5ff63';g.lineWidth=2/v.k;g.strokeRect(-4,-4,w+8,h+8)
 g.fillStyle='#a5ff63';if(!p.lock&&kind!=='ink')g.fillRect(w-6/v.k,h-6/v.k,13/v.k,13/v.k)
 }
 g.restore()
 }
}
function drawIdeas(){
 const next=f.id+'|'+boardScope(),reset=next!==pageId
 if(reset){pageId=next;focusCard=searchTerm='';penMode='select';pictures.clear()}
 const btn=(k,label,ic,lit)=>b('ideaTool:'+k,label,ic,'hard '+(lit?'latched':''))
 const select=Object.entries({scene:'Сцена',episode:'Серия',film:'Весь фильм'}).map(([v,n])=>b('scope:'+v,n,'','hard '+(pageScope===v?'latched':''))).join('')
 const colors=papers.map((v,i)=>'<button class="swatch" aria-label="Цвет '+(i+1)+'" style="background:'+v+'" data-op="paperColor:'+i+'"></button>').join('')
 $('#app').innerHTML=side()+'<div class="work">'+header()+'<main class="ideasMain"><div class="boardTop"><h2>Доска идей</h2>'+select+b('episodes',sceneTitle(),'down','scene hard')+'<input id="ideaSearch" value="'+esc(searchTerm)+'" placeholder="Поиск по доске">'+btn('png','PNG','export')+'</div><div class="boardTop">'+
 btn('note','Стикер','plus')+btn('text','Текст')+btn('block','Блок')+btn('circle','Круг')+btn('frame','Рамка')+btn('ink','Кисть','pen',penMode==='ink')+btn('wire',penMode==='wire'?'Отмена связи':'Соединить','right',penMode==='wire')+'<span id="wireHelp" role="status"></span>'+b('chooseAsset:idea','Архив','archive','hard')+b('ideaFile','С диска','upload','hard')+btn('story','Планы сцены','frames')+'</div>'+
 '<div class="universe"><canvas id="ideaPaper" tabindex="0" aria-label="Доска. Двойной щелчок создаёт или открывает заметку."></canvas><div class="zoomBar">'+btn('minus','−')+'<span id="scaleLabel"></span>'+btn('plus','+')+btn('fit','Показать всё')+'</div></div>'+
 '<div class="boardTop">'+colors+btn('edit','Править','pen')+btn('copy','Копия','copy')+btn('unlink','Снять связи')+btn('delete','Удалить','x')+'<small>'+(penMode==='wire'?'Выбери две карточки подряд':penMode==='ink'?'Зажми и рисуй. Нажми «Кисть» для выхода.':'Тяни фон для перемещения, угол — для размера. Масштаб меняется колесом.')+'</small></div></main></div>'
 const c=paper()
 wireTip=null;c.dataset.mode=penMode
 const hint=()=>{$('#wireHelp').textContent=penMode==='wire'?(focusNode()?'② Куда? Нажми вторую карточку · Esc':'① Откуда? Выбери первую карточку · Esc'):''}
 hint()
 const world=e=>[(e.offsetX-cam.x)/cam.k,(e.offsetY-cam.y)/cam.k]
 const hit=(x,y)=>pageData().nodes.slice().reverse().find(p=>inside(p,x,y))
 c.addEventListener('pointermove',ev=>{
 if(penMode==='wire'&&focusNode()){wireTip=world(ev);paintIdeas()}
 })
 c.ondblclick=e=>{if(busy||penMode!=='select')return;const pos=world(e),p=hit(...pos);if(p){focusCard=p.id;editNote()}else newCard('note','','',pos)}
 c.onwheel=e=>{e.preventDefault();zoomIdeas(Math.exp(-e.deltaY*.0015),e.offsetX,e.offsetY)}
 c.onpointerdown=e=>{
 if(busy||e.button>1)return
 const [x,y]=world(e),p=hit(x,y),chosen=focusNode()
 if(penMode==='wire'){
 if(!p){focusCard='';wireTip=null;hint();paintIdeas();return}
 if(chosen&&chosen!==p){
 if(!pageData().edges.some(([a,b])=>a===chosen.id&&b===p.id))change(()=>pageData().edges.push([chosen.id,p.id]),false)
 focusCard='';penMode='select';drawIdeas()
 }else{focusCard=p.id;wireTip=null;hint();paintIdeas()}return
 }
 c.setPointerCapture(e.pointerId)
 let moved=false,line=null
 if(penMode==='ink'){
 remember()
 line={id:uid(),kind:'ink',text:'',comment:'',points:[[x,y]],x,y,w:0,h:0,color:papers[penColor]};pageData().nodes.push(line)
 }
 focusCard=line?.id||p?.id||''
 const resize=p&&p.kind!=='ink'&&Math.hypot(x-p.x-p.w,y-p.y-p.h)<17/cam.k
 const target=p&&!p.lock&&e.button===0
 const orig={...p},base={...cam}
 const group=target&&!resize&&p.kind==='frame'?pageData().nodes.filter(n=>!n.lock&&n!==p&&inside(p,...center(n))).map(n=>[n,n.x,n.y]):[]
 c.onpointermove=ev=>{
 const dx=(ev.clientX-e.clientX)/cam.k,dy=(ev.clientY-e.clientY)/cam.k
 if(line){if(line.points.length<5000)line.points.push(world(ev))}
 else if(target){
 if(!moved)remember()
 if(resize){p.w=Math.max(80,orig.w+dx);p.h=Math.max(60,orig.h+dy)}
 else{p.x=orig.x+dx;p.y=orig.y+dy;for(const [n,u,v] of group){n.x=u+dx;n.y=v+dy}}
 }else{cam.x=base.x+dx*cam.k;cam.y=base.y+dy*cam.k}
 moved=true
 if(line){line.x=line.y=0}
 paintIdeas()
 }
 c.onlostpointercapture=()=>{
 c.onpointermove=null
 if(line){
 line.x=Math.min(...line.points.map(pt=>pt[0]))-3;line.y=Math.min(...line.points.map(pt=>pt[1]))-3
 line.points=line.points.map(([u,v])=>[u-line.x,v-line.y])
 line.w=Math.max(...line.points.map(pt=>pt[0]))+3;line.h=Math.max(...line.points.map(pt=>pt[1]))+3
 }
 if(moved&&target||line)persist()
 paintIdeas()
 }
 paintIdeas()
 }
 if(reset)fitAll();else paintIdeas()
 saved(token?'На диске':'В браузере')
}
function zoomIdeas(factor,x=paper().clientWidth/2,y=paper().clientHeight/2){
 const k=Math.max(.035,Math.min(4,cam.k*factor))
 cam={x:x-(x-cam.x)*k/cam.k,y:y-(y-cam.y)*k/cam.k,k}
 paintIdeas()
}
function ideaCommand(op,k,z){
 if(op==='scope'){pageScope=k;return drawIdeas()}
 if(op==='paperColor'){penColor=+k;if(focusNode())change(()=>focusNode().color=papers[penColor]);return}
 if(op!=='ideaTool')return copilotCommand(op,k,z)
 const pg=pageData(),p=focusNode()
 if(k==='ink'||k==='wire'){penMode=penMode===k?'select':k;if(penMode!=='wire')focusCard='';return drawIdeas()}
 if(Object.hasOwn(shapes,k))return newCard(k)
 if(k==='fit')return fitAll()
 if(k==='plus'||k==='minus')return zoomIdeas(k==='plus'?1.2:1/1.2)
 if(k==='edit')return editNote()
 if(k==='story'){
 const images=sc.shots.map(x=>asset(f,x.image))
 if(pageScope==='film'&&images.some(a=>a?.episode))throw Error('Для кадров серии выбери доску сцены или серии')
 const [,y,,h]=bounds(),top=pg.nodes.length?y+h+40:340
 change(()=>sc.shots.forEach((x,i)=>pg.nodes.push({id:uid(),kind:images[i]?'image':'note',asset:images[i]?.id||'',text:pad(i+1)+' · '+nameShot(x),comment:x.action,color:papers[0],x:i%4*300,y:top+Math.floor(i/4)*205,w:264,h:149})))
 return fitAll()
 }
 if(k==='png'){
 const [x,y,w,h]=bounds(),q=Math.min(2,4096/Math.max(w,h)),out=document.createElement('canvas')
 out.width=Math.max(1,Math.ceil(w*q));out.height=Math.max(1,Math.ceil(h*q));paintIdeas(out,{x:-x*q,y:-y*q,k:q})
 return out.toBlob(blob=>download('IZT-Board.png',blob))
 }
 if(!p)return toast('Сначала выбери карточку')
 if(k==='copy')return change(()=>{const clone={...jsonCopy(p),x:p.x+36,y:p.y+36,id:uid(),lock:false};pg.nodes.push(clone);focusCard=clone.id})
 if(k==='delete'&&p.lock)return toast('Сними закрепление через «Править»')
 if(k==='delete'||k==='unlink')return change(()=>{pg.edges=pg.edges.filter(edge=>!edge.includes(p.id));if(k==='delete'){pg.nodes=pg.nodes.filter(n=>n!==p);focusCard=''}})
}
window.addEventListener('resize',()=>{if(tab==='ideas')paintIdeas()})


document.addEventListener('keydown',e=>{
 if(tab!=='ideas'||modal.open||busy||e.repeat||e.target.closest?.('input,textarea,select,[contenteditable]'))return
 if(e.key==='Escape'){focusCard='';penMode='select';drawIdeas()}
 if(e.key==='Delete'&&focusNode()){e.preventDefault();ideaCommand('ideaTool','delete')}
})
