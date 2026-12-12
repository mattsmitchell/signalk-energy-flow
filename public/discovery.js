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
  return {scan,reconcile,active}
})()
if (typeof module !== 'undefined') module.exports=Discovery
