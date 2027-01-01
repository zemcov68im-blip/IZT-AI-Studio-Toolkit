// Run the exact embedded JS with lightweight stubs. Real browser checks live in test_ui.py.
const fs=require('node:fs'),vm=require('node:vm'),assert=require('node:assert/strict')
const source=fs.readFileSync(__dirname+'/classic.html','utf8').split('<script>')[1].split('</script>')[0]
const nodes={},events={},store={}
const context=vm.createContext({
 document:{documentElement:{},querySelector:k=>nodes[k]??={},addEventListener:(k,fn)=>events[k]=fn},
 window:{addEventListener(){}},localStorage:{getItem:k=>store[k],setItem:(k,v)=>store[k]=v},
 confirm:()=>true,innerWidth:1280
})
const run=s=>vm.runInContext(s,context)
run(source)
assert.ok(run('validate(project)'))
assert.equal(run('ranges()[3][1]'),'00:00:15:00')
assert.equal(run('tc(90001,25)'),'01:00:00:01')
assert.equal(run('csvCell(" =1")'),'"\' =1"')
assert.ok(run('promptFor(project.shots[2])').includes('Пилот'))
for(const expr of ['{...project,fps:0}','{...project,shots:[]}','{...project,shots:[{...shot(),cast:[9]}]}','{...project,shots:[{...shot(),image:"bad"}]}'])assert.equal(run('validate('+expr+')'),false)
const click=action=>events.click({target:{closest:()=>({dataset:{do:action}})}})
async function test(){
 for(let i=0;i<6;i++)await click('tab'+i)
 await click('lang')
 await events.change({target:{id:'fps',value:25}})
 assert.equal(run('ranges()[3][1]'),'00:00:15:00')
 await events.change({target:{id:'duration',value:1.5}})
 assert.equal(run('project.shots[0].frames'),38)
 await click('dup')
 await click('next')
 assert.equal(run('project.shots[2].frames'),38)
 await click('del')
 await click('drop0')
 assert.equal(run('project.shots[2].cast.length'),0)
 assert.ok(run('validate(JSON.parse(localStorage.getItem(key)))'))
 assert.equal(run('csv().split("\\r\\n").length'),5)
 console.log('Timing, exports, validation, views, cast and edits passed')
}
test().catch(err=>{console.error(err);process.exitCode=1})
