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
