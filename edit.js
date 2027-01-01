'use strict'
const grades={'':'Исходный цвет',warm:'Тепло',cool:'Прохлада',mono:'Чёрно-белый'}
const filters={warm:'sepia(.25) saturate(1.25)',cool:'hue-rotate(15deg) saturate(.85)',mono:'grayscale(1)'}
const fieldsFor=x=>x.takes.map((t,i)=>t.use&&t.track!=='video'?'<div class="row">'+inp('gain'+i,tracks[t.track]+' · уровень',t.gain,'','number','min="0" max="2" step=".1"')+inp('offset'+i,'Сдвиг, с',t.offset||0,'','number','min="-86399" step=".05"')+'</div>':'').join('')
function editPage(){
 const src=chosen(s,'video'),ratio=f.ratio.replace(':','/')
 return '<div class="editpreview" style="aspect-ratio:'+ratio+'">'+visual(s)+b('play','Смотреть отсюда','play','white')+'</div><div class="panel"><div class="scroll"><div style="min-width:'+Math.max(360,sc.shots.length*65+90)+'px">'+Object.entries(tracks).map(([k,name])=>'<div class="mixline '+k+'"><b>'+ico(k,15)+name+'</b>'+sc.shots.map((x,i)=>{
 const take=chosen(x,k),a=asset(f,take?.asset||(k==='video'?x.image:null))
 return '<button class="'+(a?'pop ':'')+(x===s?'current':'')+'" style="flex-grow:'+x.frames+';flex-basis:0" data-op="select:'+i+'">'+(a&&kind(a)==='image'?img(a):'<span>'+esc(a?.name||'—')+'</span>')+'</button>'
 }).join('')+'</div>').join('')+'</div></div><p>Порядок меняется перетаскиванием внизу. Выбор файлов — в «Дублях». Длина плана задаёт точку выхода.</p>'+group(b('tab:takes','Дубли','takes','white'),b('cut','Разрезать'),b('overlay','Картинка','image'))+'</div>'+
 '<div class="panel"><h3>План '+pad(idx()+1)+'</h3>'+inp('caption','Титр',s.caption,'Подпись поверх кадра')+group(sel('grade','Цвет',s.grade,grades),inp('start','Начало видео, с',s.start,'','number','min="0" step=".01"'))+
 '<label class="row"><input type="checkbox" id="mute" '+(s.mute?'checked':'')+'>Выключить исходный звук видео</label><label class="row"><input type="checkbox" id="fade" '+(s.fade?'checked':'')+'>Переход через чёрный</label>'+fieldsFor(s)+'<p>Уровень 1 — исходная громкость. Ноль отключает дорожку. Отрицательный сдвиг обрезает начало звука.</p></div>'
}
function visual(x){
 const t=chosen(x,'video'),src=t?.asset||x.image
 if(!src)return '<span>Нет кадра</span>'
 const tag=t?'video':'img'
 return '<'+tag+' style="filter:'+filterFor(x)+'" src="'+urlOf(src)+'" '+(t?'playsinline preload="auto"></video>':'>')+(x.overlay?'<img class="over" src="'+urlOf(x.overlay)+'">':'')+'<b>'+esc(x.caption)+'</b>'
}
function overlayBox(){pop('Картинка в правом верхнем углу',sel('pic','Изображение',s.overlay||'',{'':'Без картинки',...Object.fromEntries(showAssets().filter(a=>kind(a)==='image').map(a=>[a.id,a.name]))}),'Применить',()=>change(()=>s.overlay=val('pic')))}
function cutShot(){
 if(s.frames<2)throw Error('Нужно не менее двух кадров')
 pop('Разрезать план',inp('cutAt','После кадра',Math.floor(s.frames/2),'','number','min="1" max="'+(s.frames-1)+'"')+'<p>Обе части получат те же исходники. Стоимость останется в первой части.</p>','Разрезать',()=>{
 const n=+val('cutAt');if(!Number.isInteger(n)||n<1||n>=s.frames)throw Error('Проверь номер кадра')
 change(()=>{
 const x=jsonCopy(s);x.id=uid();x.frames-=n;x.start+=n/f.fps;s.frames=n
 x.takes=x.takes.filter(t=>t.use)
 for(const t of x.takes){t.id=uid();t.cost=0;t.offset=(t.offset||0)-n/f.fps}
 sc.shots.splice(idx()+1,0,x)
 })
 })
}
function playEdit(i){
 return theater(false,sc.shots.slice(0,i).reduce((n,x)=>n+x.frames,0))
}
function exportBox(){
 pop('Экспорт · '+f.name,'<div class="actions">'+b('backup','Фильм со всеми исходниками · JSON','export','white')+b('batch','Промпты сцены · TXT','script')+'</div><p>Копия JSON включает все сезоны и дубли открытого фильма. Для больших архивов на компьютере копируй также папку данных при закрытой студии.</p><div class="actions">'+b('sceneMP4','Сцена · MP4','video','lime','',!token)+b('mp4','Серия · MP4','video','white','',!token)+'</div>'+access())
}
async function renderMovie(all){
 const list=all?ep.scenes.flatMap(c=>c.shots):sc.shots
 const clips=list.map((x,i)=>{
 const src=chosen(x,'video')?.asset||x.image
 if(!src)throw Error('В плане '+pad(i+1)+' нет кадра или видео')
 return {src,frames:x.frames,start:x.start,mute:x.mute,videoGain:gainFor(x,'video'),adjust:x.adjust,grade:x.grade,fade:x.fade,caption:x.caption,overlay:x.overlay,audio:x.takes.filter(t=>t.use&&t.track!=='video').map(t=>({asset:t.asset,gain:mixFor(x,t.track),offset:t.offset||0}))}
 })
 $('#msg').textContent='Собираю монтаж. Не закрывай окно…'
 const blob=await request('run',{op:'film',film:f.id,clips,fps:f.fps,ratio:f.ratio},true)
 download((all?ep.name:sc.name)+'.mp4',blob);modal.close()
}

