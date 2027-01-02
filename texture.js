'use strict'
// A local, tileable cast surface. The UI never needs a photograph or a remote font.
function pourSurface(){
 const edge=512,canvas=document.createElement('canvas')
 canvas.width=canvas.height=edge
 const ctx=canvas.getContext('2d')
 if(!ctx)return
 let state=530
 const random=()=>((state=Math.imul(state,1664525)+1013904223>>>0)/4294967296)
 const field=new Float32Array(edge*edge)
 for(const [cells,strength] of [[5,10],[16,11],[42,10],[104,10],[220,9],[512,10]]){
 const grid=Float32Array.from({length:cells*cells},()=>random()-.5)
 for(let y=0;y<edge;y++){
 const v=y*cells/edge,b=Math.floor(v),t=v-b,r=b*cells,q=(b+1)%cells*cells
 for(let x=0;x<edge;x++){
 const u=x*cells/edge,a=Math.floor(u),j=(a+1)%cells,w=u-a
 field[y*edge+x]+=strength*((1-t)*((1-w)*grid[r+a]+w*grid[r+j])+t*((1-w)*grid[q+a]+w*grid[q+j]))
 }
 }
 }
 const tile=ctx.createImageData(edge,edge)
 for(let i=0;i<field.length;i++){
 const c=field[i]+(random()>.998?18:0)
 tile.data.set(c<0?[33,24,16,Math.min(110,-c*2.35)]:[235,231,214,c*1.68],i*4)
 }
 ctx.putImageData(tile,0,0)
 for(let i=0;i<1430;i++){
 const x=random()*edge,y=random()*edge,r=.28+Math.pow(random(),6)*1.68
 ctx.save();ctx.translate(x,y);ctx.rotate(random()*.8-.4);ctx.scale(1,.55+random()*.72)
 const d=ctx.createRadialGradient(0,-r*.19,0,0,0,r)
 d.addColorStop(0,'rgba(39,29,21,'+(.10+random()*.35)+')');d.addColorStop(.64,'#36291f29');d.addColorStop(1,'#36291f00')
 ctx.fillStyle=d;ctx.fillRect(-r,-r,r*2,r*2)
 if(r>1.3){ctx.beginPath();ctx.arc(0,0,r*.78,.5,2.1);ctx.lineWidth=.53;ctx.strokeStyle='#fffae650';ctx.stroke()}
 ctx.restore()
 }
 // A single short blob URL keeps the full tile out of every computed button style.
 canvas.toBlob(tile=>{
 if(tile)document.documentElement.style.setProperty('--grain','url('+URL.createObjectURL(tile)+')')
 },'image/png')
}
if(typeof document!=='undefined'&&document.createElement)pourSurface()
