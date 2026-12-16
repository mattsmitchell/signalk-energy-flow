const assert = require('node:assert/strict')
const {scan,reconcile,active}=require('../public/discovery.js')
const now=Date.now()
const leaf=(value,src)=>({value,timestamp:new Date(now).toISOString(),$source:src})
const bank={capacity:{stateOfCharge:leaf(.8)},current:leaf(10),voltage:leaf(13)}
const base={batteries:{house:bank},chargers:{1:{enabled:leaf(true)}}}
const full={...base,solar:{roof:{current:leaf(2),power:leaf(26)}},
  czone:{Lamp:{current:leaf(0,'CZone-DC.6')},Heater:{current:leaf(8,'CZone-AC.1')},
    monitoring:{Port_Alt_Current:{power:leaf(0),current:leaf(5)},House_Battery:{power:leaf(130)}}}}
const state=new Map()
const tick=(data,time=now)=>reconcile(state,scan(data),time)
const selected=(rules={})=>active(state,rules,['batteries.house.current'])
tick(base)
assert.equal(selected().length,0)
tick(full)
assert.deepEqual(scan(full).banks,['batteries.house'])
assert.deepEqual(selected().map(d=>d.path),['czone.Heater.current','czone.Lamp.current','czone.monitoring.Port_Alt_Current.current','solar.roof.power'])
assert.deepEqual(selected().map(d=>d.role),['ac','load','alt','solar'])
const excluded={'czone.Lamp':{role:'ignore'}}
assert.equal(selected(excluded).length,3)
tick(base);tick({});tick(base)
assert.equal(selected().length,4)
tick(base)
assert.equal(selected().length,0)
tick(full)
assert.equal(selected(excluded).length,3)
assert.equal(selected().length,4)
tick(full,now+61000)
assert.equal(selected().length,4)
tick(full,now+362000)
assert.equal(selected().length,0)
tick(full)
assert.equal(selected().length,4)
assert.equal(scan({solar:{one:{power:leaf(0),current:leaf(0)}}}).devices.get('solar.one').path,'solar.one.power')
console.log('discovery passed')

const {acOutput}=require('../public/discovery.js')
const sample=scan({
  czone:{
    monitoring:{Inverter_120V:{current:leaf(904),power:leaf(904),voltage:leaf(120.1)}},
    Water_Heater_Port:{current:leaf(8,'CZone-AC.11')},
    Inverter_Charger_Supply:{current:leaf(8,'CZone-AC.11')}
  },
  inverters:{0:{A:{current:leaf(904),realPower:leaf(904)},operatingState:leaf('ac passthru')}}
})
const meters=[...sample.devices.values()]
const read=p=>sample.leaves.get(p)?.value
const onBattery=acOutput(meters,read,'battery')
assert.equal(onBattery.watts,904)
assert.equal(onBattery.assigned,904)
assert.equal(onBattery.outputs.length,1)
assert.equal(onBattery.branches.length,1)
assert.equal(onBattery.branches[0].value,8)
assert.equal(acOutput(meters,read,'shore').assigned,0)
assert.equal(acOutput(meters,read,'unknown').assigned,0)
assert.equal(acOutput(meters,p=>p.startsWith('czone.monitoring')?null:read(p),'battery').assigned,904)
assert.equal(acOutput(meters,()=>null,'battery').assigned,0)
assert.equal(scan({inverters:{0:{A:{current:leaf(904)}}}}).devices.size,0)
console.log('inverter accounting passed')

// Reproduce the 120 V heater and a second inverter with independent readings.
function replay(standard,mirror,second,enabled=true,age=0) {
  const power=val=>({...leaf(val),timestamp:new Date(now-age).toISOString()})
  const capture=scan({
    czone:{monitoring:{Inverter_120V:{power:power(mirror),current:leaf(904)}},
      Water_Heater_Port:{current:leaf(8,'CZone-AC.11')}},
    inverters:{0:{enabled:leaf(enabled),operatingState:leaf('ac passthru'),
      A:{realPower:power(standard),current:leaf(904)}},1:{A:{realPower:power(second)}}}
  })
  const registry=new Map()
  reconcile(registry,capture,now)
  return acOutput(active(registry,{},[]),p=>capture.leaves.get(p)?.value,'battery',capture.leaves,now)
}
assert.equal(replay(904,0,0).assigned,904)
assert.equal(replay(0,904,0).assigned,0)
assert.equal(replay(904,904,0).outputs[0].path,'inverters.0.A.realPower')
assert.deepEqual(replay(904,904,230).outputs.map(d=>d.volts),[120,230])
assert.equal(replay(904,904,230).assigned,1134)
assert.equal(replay(904,904,230,false,2000).assigned,230)
assert.equal(replay(904,904,230,true,15000).assigned,0)
assert.equal(replay(null,904,0).assigned,904)
assert.equal(replay(null,null,0).assigned,0)
console.log('dual inverter and shutdown tests passed')

const heaterTest=replay(904,904,230)
assert.equal(heaterTest.branches[0].w,904)
assert.equal(heaterTest.branches[0].estimated,true)
assert.equal(heaterTest.assigned,1134)
const mixed=acOutput([...meters,{role:'ac',unit:'A',root:'czone.Washer',path:'czone.Washer.current'}].map(d=>({...d,unit:'A'})),
 p=>p==='czone.Washer.current'?2:read(p),'battery',sample.leaves,now)
assert.equal(mixed.branches[0].w,723.2)
assert.equal(mixed.assigned,904)
assert.equal(mixed.branches.reduce((sum,d)=>sum+d.w,0),904)

assert.equal(replay(0,0,230).branches.length,0)
assert.equal(replay(904,904,230,false,2000).branches.length,0)
const partial=replay(1200,1200,0)
assert.equal(partial.branches[1].label,'Other 120V')
assert.equal(partial.branches.reduce((s,d)=>s+d.w,0),1200)
assert.equal(partial.assigned,1200)
console.log('AC parent and branch accounting passed')
