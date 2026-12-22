const fs = require('node:fs');
const dir = '.github/topdeals-weekly';
const read = f => JSON.parse(fs.readFileSync(dir+'/'+f,'utf8'));
const write = (f,v) => fs.writeFileSync(dir+'/'+f,JSON.stringify(v,null,2)+'\n');
const plan=read('run-plan.json');
const log=read('publication-log.json');
const runId=process.env.GITHUB_RUN_ID || 'local';
const outcomes=JSON.parse(process.env.STEP_OUTCOMES || '{}');
const record={runId,runAttempt:Number(process.env.GITHUB_RUN_ATTEMPT || 1),
  runUrl:process.env.GITHUB_SERVER_URL && process.env.GITHUB_REPOSITORY ?
    process.env.GITHUB_SERVER_URL+'/'+process.env.GITHUB_REPOSITORY+'/actions/runs/'+runId : null,
  date:plan.date,mode:plan.mode,selected:plan.selected,considered:plan.considered,
  publishedProducts:outcomes.live==='success' && plan.mode==='scheduled' ? plan.selected : [],
  catalogueCount:plan.catalogueCount,queueStatus:plan.queueStatus || null,stepOutcomes:outcomes,
  errors:Object.entries(outcomes).filter(([,v])=>['failure','cancelled'].includes(v)).map(([k,v])=>k+': '+v),
  deliveryStatus: plan.mode!=='scheduled' ? 'NOT_SCHEDULED' :
    outcomes.live!=='success' ? 'LIVE_VERIFICATION_INCOMPLETE' :
    plan.queueStatus?.status || 'UNKNOWN_DAILY_TARGET',
  metrics:{traffic:null,affiliateClicks:null,sales:null,commission:null},
  metricsNote:'No analytics or Amazon reporting credentials connected. Null means unavailable.'};
const index=log.findIndex(r=>r.runId===runId && r.runAttempt===record.runAttempt);
if(index<0) log.push(record); else log[index]=record;
write('publication-log.json',log);
const end=Date.parse(plan.date+'T12:00:00Z');
const recent=log.filter(r=>r.date && Date.parse(r.date+'T12:00:00Z')>end-7*86400000 && r.date<=plan.date);
const published=new Map();
for(const r of recent) for(const p of r.publishedProducts || []) published.set(p.id,p);
const errors=recent.flatMap(r=>(r.errors||[]).map(e=>r.date+': '+e));
const summary=['# Top Deals weekly summary','', 'Rolling seven days ending '+plan.date+'.','',
  'New products confirmed live: '+published.size+'.',
  ...Array.from(published.values(),p=>'- '+p.name+' ('+p.id+')'),'',
  'Traffic, affiliate clicks, sales and commission: unavailable until reporting is connected.',
  'Best-performing products: unavailable without per-product metrics.','',
  '## Latest queue state',
  '- Daily delivery: '+record.deliveryStatus,
  '- Confirmed new products this run: '+record.publishedProducts.length,
  '- Remaining distinct preverified candidates (not guaranteed stock): '+(plan.queueStatus?.preverifiedRemaining ?? 'unknown'),
  '- Low-supply warning: '+(plan.queueStatus?.lowPool ? 'REPLENISH BEFORE NEXT RUN' : 'none'),
  '- Missed dated entries: '+(plan.queueStatus?.missedDated?.join(', ') || 'none'),
  '',
  '## Automation errors',...(errors.length?errors.map(e=>'- '+e):['None recorded in available runs.']),'',
  '## Recommendations',
  '- Review candidate evidence and replenish the verified pool before it expires.',
  '- Review Amazon Associates reports and site analytics when available.',''].join('\n');
fs.writeFileSync(dir+'/weekly-summary.md',summary);
console.log(JSON.stringify({recorded:runId,confirmedThisRun:record.publishedProducts.length,weeklyCount:published.size,deliveryStatus:record.deliveryStatus,queueStatus:record.queueStatus}));
