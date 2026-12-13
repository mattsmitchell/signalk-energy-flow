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
