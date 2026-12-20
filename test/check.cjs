const fs = require('node:fs')
const assert = require('node:assert/strict')
const vm = require('node:vm')
const pkg = require('../package.json')
assert(pkg.keywords.includes('signalk-webapp'))
for (const page of ['index','demo']) {
  const html = fs.readFileSync('public/'+page+'.html','utf8')
  const script = html.match(/<script>([\s\S]*?)<\/script>/)[1]
  new vm.Script(script)
  const ids = [...html.matchAll(/\sid=["']?([\w-]+)/g)].map(m=>m[1])
  assert.equal(ids.length,new Set(ids).size)
  if (page==='index') {
    assert(script.includes('/signalk/v1/api/vessels/self/electrical'))
    const context = {}
    vm.runInNewContext(script.slice(script.indexOf('function friendly('),script.indexOf('function sourceInfo(')),context)
    assert.equal(context.friendly('czone.monitoring.Solar_Arch_Port.power'),'Solar Arch Port')
    assert.equal(context.friendly('czone.Inverter_Charger_230V_CHG.switch.state'),'Inverter Charger 230V CHG')
  }
  console.log(page+' passed')
}
require('./discovery.cjs')

assert.equal(pkg.name,'signalk-energy-flow-preview')
const html=fs.readFileSync('public/index.html','utf8')
const ctx={cfg:{hold:15,reserve:5}}
vm.runInNewContext(html.slice(html.indexOf('const seen=new Map()'),html.indexOf('function symbol(')),ctx)
const a={key:'pump',w:20},b={key:'fridge',w:10}
function layout(order,time,limit=2){
  const shown=order.slice()
  ctx.stabilize(shown,[a,b],limit,time)
  return shown.map(d=>d.key)
}
assert.deepEqual(layout([a,b],0),['pump','fridge'])
assert.deepEqual(layout([b,a],100),['pump','fridge'])
a.w=0
assert.deepEqual(layout([b],1000),['pump','fridge'])
assert.deepEqual(layout([b],2000,1),['fridge'])
assert.deepEqual(layout([b],16000),['fridge'])
a.w=1
assert.deepEqual(layout([b,a],20000),['pump','fridge'])
assert.deepEqual(layout([b,a],400000),['fridge','pump'])
console.log('Preview hold, priority and position tests passed')
