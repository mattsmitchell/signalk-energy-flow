// Pure discovery functions shared by the web app and its offline tests.
'use strict'
const Discovery = (() => {
  function scan(tree) {
    const leaves = new Map(), devices = new Map(), banks = []
    function walk(obj, parent) {
      if (!obj || typeof obj !== 'object') return
      if (Object.hasOwn(obj, 'value')) {
        leaves.set(parent, obj)
        return
      }
      for (const [k,v] of Object.entries(obj)) {
        if (k === 'meta' || k.startsWith('$') || !/^[\w-]+$/.test(k)) continue
        walk(v, parent ? parent+'.'+k : k)
      }
    }
    walk(tree,'')
    for (const [path,node] of leaves) {
      const root = path.replace(/\.[^.]+$/, '')
      if (path.endsWith('.capacity.stateOfCharge')) {
        const base = root.slice(0,-9)
        if (leaves.has(base+'.voltage') && leaves.has(base+'.current')) banks.push(base)
      }
      // PGN 127504 can repeat watts in the current field. Never use it as amps.
      if (isOutput(root)) {
        if (/\.(power|realPower)$/.test(path) && (!devices.has(root)||path.endsWith('.realPower')))
          devices.set(root,{root,path,role:'inverter'})
        continue
      }
      if (!/\.(power|current)$/.test(path)) continue
      const src = node.$source || node.source?.label || ''
      let role = 'review'
      if (/^czone\.monitoring\.Solar_/i.test(root) || /^solar\.[^.]+$/i.test(root)) role='solar'
      else if (/^czone\.monitoring\.\w+_Alt_Current$/i.test(root) || /^alternators\.[^.]+$/i.test(root)) role='alt'
      else if (/^chargers\.[^.]+(\.dc)?$/i.test(root)) role='charger'
      else if (/^ac\./i.test(root) || /^CZone-AC/i.test(src)) role='ac'
      else if (/^czone\.[^.]+$/.test(root) && /^CZone-DC/i.test(src)) role='load'
      else if (/^switches\.bank\.\w+\.\w+$/.test(root)) role='review'
      // Battery aliases and unknown monitoring channels require explicit assignment.
      const previous=devices.get(root)
      const preferred=role==='alt' && root.startsWith('czone.') ? '.current' : '.power'
      if (!previous || path.endsWith(preferred)) devices.set(root,{root,path,role})
    }
    return {leaves,devices,banks:banks.sort()}
  }

  function reconcile(history,scan,now) {
    // Do not advance counters on empty responses or transport errors.
    if (!scan.leaves.size) return
    for (const [key,entry] of history) {
      if (!scan.devices.has(key)) {
        entry.misses++
        entry.offline = entry.misses >= 3
      }
    }
    for (const [key,d] of scan.devices) {
      const node=scan.leaves.get(d.path)
      const age=now-Date.parse(node.timestamp)
      const stale=!(age>=-15000 && age<60000 && Number.isFinite(node.value))
      const since=stale?(history.get(key)?.since??now):null
      history.set(key,{...d,misses:0,since,offline:stale && now-since>=300000})
    }
  }

  function active(history,overrides,bank) {
    const result=[]
    for(const [root,d] of history) {
      const rule=overrides[root]
      const role=rule?.role || d.role
      if (d.offline || ['ignore','review'].includes(role) || bank.some(p=>p.startsWith(root+'.'))) continue
      const path=rule?.path || d.path
      result.push({...d,path,role,unit:rule?.unit || (path.endsWith('.current')?'A':'W')})
    }
    return result.sort((a,b)=>a.root.localeCompare(b.root, 'en', {numeric:true}))
  }
  function isOutput(root) {
    return /^(czone\.monitoring\.Inverter_\d+V|inverters\.[^.]+(?:\.[ABC])?)$/i.test(root)
  }

  // A native output and its CZone mirror describe the same physical meter.
  // These two associations are specific to the confirmed CZone installation.
  const czoneOutputs = [
    {instance:'0', volts:120, mirror:'czone.monitoring.Inverter_120V'},
    {instance:'1', volts:230, mirror:'czone.monitoring.Inverter_230V'}
  ]

  function acOutput(devices,read,supply,leaves=new Map(),now=Date.now()) {
    const meters=new Map()
    for(const d of devices) {
      if(!isOutput(d.root)||d.role!=='inverter'||!/[.](realPower|power)$/.test(d.path))continue
      const w=read(d.path)
      const sample=leaves.get(d.path)
      if(sample && !(now-Date.parse(sample.timestamp)<15000))continue
      if(Number.isFinite(w)&&w>=0)meters.set(d.root,{...d,w})
    }
    const outputs=[]
    function take(root) {
      const meter=meters.get(root)
      meters.delete(root)
      return meter
    }
    function add(meter,base,label,volts) {
      if(!meter || meter.w<=0)return
      // A newer shutdown can precede expiry of the last positive power sample.
      const time=Date.parse(leaves.get(meter.path)?.timestamp)
      for(const field of ['enabled','operatingState']) {
        const state=leaves.get(base+'.'+field)
        if(state && (state.value===false||state.value==='disabled') &&
           Date.parse(state.timestamp)>=time)return
      }
      const off=volts&&leaves.get('czone.Inverter_Charger_'+volts+'V_INV.switch.state')
      if(off?.value===false && Date.parse(off.timestamp)>=time)return
      outputs.push({...meter,label,volts})
    }
    for(const {instance,volts,mirror} of czoneOutputs) {
      const base='inverters.'+instance
      const phase=take(base+'.A'), aggregate=take(base), fallback=take(mirror)
      const multi=meters.has(base+'.B')||meters.has(base+'.C')
      const meter=multi ? aggregate||phase : phase||aggregate||fallback
      if(multi&&aggregate){take(base+'.B');take(base+'.C')}
      const known=leaves.has('czone.Water_Heater_Port.current')||leaves.has(mirror+'.power')||fallback||
        leaves.has('czone.Inverter_Charger_'+volts+'V_INV.switch.state')||
        leaves.has('czone.monitoring.Inverter_120V.power')
      add(meter,base,known?'Inverter '+volts+'V':'Inverter '+instance,known?volts:undefined)
    }
    const remaining=[...meters.values()]
    for(const meter of remaining) {
      const base=meter.root.replace(/[.][ABC]$/,'')
      if(base!==meter.root && meters.has(base))continue
      add(meter,base,meter.root.split('.').pop().replaceAll('_',' '))
    }
    const branches=devices.filter(d=>d.role==='ac' && !isOutput(d.root) &&
      !/[.]Inverter_Charger_Supply$/i.test(d.root)).map(d=>({...d,unit:d.unit||(d.path.endsWith('.current')?'A':'W'),value:read(d.path)}))
      .filter(d=>Number.isFinite(d.value)&&d.value>0)
    const line=outputs.find(d=>d.volts===120)
    if(line){
      const voltage=[read('inverters.0.A.voltage'),read('czone.monitoring.Inverter_120V.voltage')]
        .find(v=>v>=90&&v<=140) || 120
      // Only allocate the existing AC output. Never add branch readings to it.
      const direct=branches.filter(b=>b.unit==='W').reduce((n,b)=>n+b.value,0)
      const amps=branches.filter(b=>b.unit==='A').reduce((n,b)=>n+b.value,0)
      const remaining=Math.max(0,line.w-direct)
      const perAmp=amps?Math.min(voltage,remaining/amps):0
      for(const b of branches){
        b.w=b.unit==='A'?b.value*perAmp:b.value
        b.estimated=b.unit==='A'
      }
      // Keep unexplained output visible without spreading it across appliances.
      const remainder=line.w-branches.reduce((sum,b)=>sum+b.w,0)
      if(branches.length && remainder>=0.05){
        branches.push({root:'other120',label:'Other 120V',w:remainder,estimated:true})
      }
    }
    const watts=outputs.reduce((sum,d)=>sum+d.w,0)
    return {outputs,branches:line?branches:[],watts,assigned:supply==='battery'?watts:0}
  }
  return {scan,reconcile,active,isOutput,acOutput}
})()
if (typeof module !== 'undefined') module.exports=Discovery
