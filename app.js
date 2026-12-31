'use strict';
async function start(){
const supplement=document.body.dataset.view==='supplement';
async function verifiedJSON(file,expected){
 const res=await fetch('./'+file+'?release='+expected.slice(0,12),{credentials:'omit',cache:'no-store',redirect:'error'});
 if(!res.ok)throw Error('Unavailable snapshot');
 const bytes=await res.arrayBuffer();
 const hash=Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',bytes)),v=>v.toString(16).padStart(2,'0')).join('');
 if(hash!==expected)throw Error('Snapshot mismatch');
 return JSON.parse(new TextDecoder('utf-8',{fatal:true}).decode(bytes));
}
const [D0,contextData]=await Promise.all([
 verifiedJSON('data.json','f8728f8b80b4433b1c41e0e7a81968503d51971718ef82722e6104229b339d77'),
 verifiedJSON('task_context.json','a41c3259c33de70aaf5519a3bb3dbcea84dd1bd323c543a98586cbf4762af76a')
]);
if(D0.version!==contextData.version)throw Error('Task context version mismatch');
document.querySelector('main').hidden=false;
document.querySelector('nav').hidden=false;
document.querySelector('#loading').hidden=true;
const $=id=>document.getElementById(id), out=(id,value)=>$(id).innerHTML=value;
const esc=v=>String(v??'').replace(/[<>&"']/g,c=>({'<':'&lt;','>':'&gt;','&':'&amp;','"':'&quot;',"'":'&#39;'}[c]));
const fmt=(x,n=3)=>x==null||x===''||!Number.isFinite(+x)?'—':Number(x).toFixed(n);
const signed=x=>x>0?'+'+fmt(x):fmt(x);
const pv=x=>x==null?'—':+x<.001?'&lt;0.001':fmt(x);
const ci=a=>a.lower==null?'':`[${fmt(a.lower)}, ${fmt(a.upper)}]`;
const style=a=>a.lower>0?'up':a.upper<0?'down':'neutral';
const show=a=>`<strong class="${style(a)}">${signed(a.estimate)}</strong> <span class="bound">${ci(a)}</span>`;
const count=(rows,col='id')=>new Set(rows.map(r=>r[col])).size;
const options=(list,i=0)=>list.map((n,j)=>`<option value="${i+j}">${esc(n)}</option>`).join('');
const keyed=obj=>Object.entries(obj).map(([v,n])=>`<option value="${esc(v)}">${esc(n)}</option>`).join('');
const doi=(id,title)=>id&&/^10\.\d{4,9}\//.test(id)?`<a href="https://doi.org/${esc(encodeURI(id).replaceAll('#','%23'))}" target="_blank" rel="noreferrer noopener">${esc(title||id)}</a>`:esc(title||id);
const entry=r=>r.doi?doi(r.doi,r.citation):r.source_url?`<a href="${esc(r.source_url)}" target="_blank" rel="noreferrer noopener">${esc(r.citation)}</a>`:esc(r.citation||r.label);
const empty=t=>`<p class="empty">${esc(t)}</p>`;
const label=['Human–AI vs human','AI vs human','Human–AI vs AI'];
const models={network:'Full network · CR2',three_level:'Multilevel · CR2',two_level:'Random effects · CR2',fixed:'Fixed effect · CR2',unweighted:'Unweighted mean · CR2'};
const factors={mod_outcome_family:'Creativity indicator',mod_task_family:'Creative task',mod_domain_breadth:'Domain breadth',mod_design:'Study design',mod_collaboration_family4:'Collaboration type',mod_rater_type:'Rater type'};
const ROOT=D0;
const estimate=ROOT.creator_estimate;
if(estimate.applies_to!==ROOT.version || !estimate.is_estimate || ROOT.unique_creators!==null)throw Error('Creator estimate mismatch');
if(supplement){
 const creatorDisplay='≈'+estimate.estimated_human_creators.toLocaleString('en-US');
 $('creator-value').textContent=creatorDisplay;
 out('creator-method',estimate.description.map(t=>'<p>'+esc(t)+'</p>').join(''));
 $('creator-count').open=location.hash==='#creator-count';
}
function correctionNote(id){
 const note=ROOT.corrections[id];
 if(!note)return '';
 const link=(url,title)=>'<a target="_blank" rel="noopener noreferrer" href="'+esc(url)+'">'+esc(title)+'</a>';
 return '<p class="source-note">'+esc(note.summary)+' '+link(note.url,note.version)+' · '+link(note.source,id==='R151'?'Data':'Analysis code')+'</p>';
}
const modules=[
 ['Person & task',['knowledge','experience','brief','task_context']],
 ['Human–AI collaboration',['collab','init','redirect','phase','entry']],
 ['Creativity assessment',['source2','method3','facet']]
];
// This contrast is separate from the 49-test correction family.
function taskContext(){
 const term=id=>contextData.rows.find(x=>x.model==='primary'&&x.term===id);
 const group=(id,label)=>{
  const x=term(id);
  return {label,g:x.estimate,lo:x.lower,hi:x.upper,p:x.p,articles:x.reports,k:x.effects};
 };
 const c=term('applied_minus_T');
 return {id:'task_context',title:'Task context',type:'categorical',articles:c.reports,k:c.effects,
  F:c.Ftest,df1:1,df2:c.df,p:c.pjoint,
  groups:[group('T','Standardized or adapted creativity test'),group('applied','Domain or practice task')],
  difference:c.estimate,lo:c.lower,hi:c.upper,note:'Practice tasks include coursework, design briefs and workplace tasks.'};
}
const versionNames=Object.fromEntries(ROOT.history.map(h=>[h.id,h.id==='v36'?'v36 · '+h.reports+' papers':h.snapshot]));
let D,ref;

const lookup=v=>D.cases[v];
const pack=(v,s,i,m,part)=>D.packages[part][lookup(v).fits[[s,i,m].join('|')][part]]||[];
const directModel=m=>m==='network'?'three_level':m;
const records=(v,s,i=-1)=>lookup(v).raw.map(k=>D.pool[k]).filter(r=>(i<0||r.edge===D.edges[i]));
const direct=(v,s,i,m)=>pack(v,s,i,directModel(m),'models')[0];
function summary(v,s,i,m){
 const z=lookup(v)[s];
 const a={version:v,subset:s,comparison:D.edges[i],model:m};
 if(m==='network')return {...a,...z.network.find(r=>r.comparison===a.comparison),n:z.network_effects,k:z.reports,inference:direct(v,s,i,m).inference,i2_network:z.I2??null,tau2_network:z.tau2??null};
 return {...a,...direct(v,s,i,m)};
}
function table(head,rows,sel=-1){
 return `<div class="gridbox"><table><thead><tr>${head.map(h=>'<th scope="col">'+h+'</th>').join('')}</tr></thead><tbody>${rows.map((r,j)=>`<tr${j===sel?' class="selected"':''}>${r.map(cell=>`<td>${cell}</td>`).join('')}</tr>`).join('')}</tbody></table></div>`;
}
let state,individual=[],funnelRows=[],visible=[];
let selectedEdge=0;
function selectEdge(value){
 const edge=Number(value);
 if(!Number.isInteger(edge)||!label[edge])throw Error('Invalid comparison');
 selectedEdge=edge;
 if(supplement)$('edge').value=String(edge);
 render();
}
let evidenceScope='all';
const paperOptions='<option value="all">All comparisons</option>'+options(label);
out('scope',paperOptions);
function scopeChange(event){
 const el=event.currentTarget,k=el.value;
 evidenceScope=k==='all'?'all':'edge';
 if(k!=='all'&&state.i!==+k)selectEdge(k);
 else {evidenceOverview();references()}
 if(el.id==='ev-scope')$('ev-scope').focus({preventScroll:true});
}
const units=(n,s)=>n+' '+s+(n===1?'':'s');
function paperCount(n,base){
 return n===base?units(n,'paper'):n+' of '+units(base,'paper');
}
const modelLabels={};
const paperModel=(id,edge='')=>{
 const a=state.meta.get(id);
 if(!a)return {};
 const record=edge&&a.byEdge?a.byEdge[edge]:a;
 if(!record)return {};
 return {...record,...modelLabels[id]?.[edge]};
};
const paperFields=(id,edge='')=>{
 const a=paperModel(id,edge);
 return {model_category:a.model||'',generators:a.detail||a.model||'',search:[a.model,a.detail,a.aliases].filter(Boolean).join(' '),human_ai_tools:a.hai||'',ai_only_generators:a.ai||''};
};
function evidenceOverview(){
 const {v,s,i}=state,rows=evidenceScope==='edge'?state.rows:state.raw;
 const ids=[...new Set(rows.map(r=>r.id))],edge=evidenceScope==='all'?'':D.edges[i];
 const papers=ids.map(id=>({report_id:id,year:ref.get(id).year,...paperModel(id,edge)}));
 const total=papers.length, pct=n=>(100*n/total).toFixed(1)+'%';
 const section=$('evidence');
 const byYear=new Map(),byModel=new Map();
 for(const row of papers){
  if(!Number.isInteger(row.year))throw Error('Publication year missing');
  (byYear.get(row.year)||byYear.set(row.year,[]).get(row.year)).push(row);
  if(row.model)(byModel.get(row.model)||byModel.set(row.model,[]).get(row.model)).push(row);
 }
 const end=Math.max(...byYear.keys()),start=Math.min(...byYear.keys()),bins=end-start+1;
 const years=Array.from({length:bins},(_,j)=>start+j);
 const modelNames=[...byModel.keys()].sort((a,b)=>
   byModel.get(b).length-byModel.get(a).length||a.localeCompare(b,'en',{numeric:true}));
 if(byModel.size && [...byModel.values()].flat().length!==total)throw Error('Incomplete report model labels');
 const max=Math.max(...[...byYear.values()].map(x=>x.length)),step=[1,2,5,10,20,25,50,100,200].find(x=>x>=max/5)||Math.ceil(max/5),cap=step*Math.ceil((max+step*.36)/step), Y=n=>100*n/cap;
 const period=Math.min(end,Number('2026'));const latest=papers.filter(x=>x.year>=period-1&&x.year<=period).length;
 const title=`<div class="ev-head"><h2 id="evidence-heading">Evidence overview</h2><p>${paperCount(total,D.refs.length)}</p><select id="ev-scope" aria-label="Overview comparisons">${paperOptions}</select></div>`;
 const tracks=Array.from({length:Math.round(cap/step)+1},(_,j)=>`<div class="ev-dot-grid" style="bottom:${Y(j*step)}%"><span>${j*step}</span></div>`).join('');
 const cols=years.map(y=>{
  const list=byYear.get(y)||[],n=list.length;
  const summary=esc(y+' · '+n+(n===1?' paper':' papers')+' · '+pct(n));
  return `<div class="ev-year-col"><button class="ev-bar-button" data-year="${y}" title="${summary}" aria-label="${summary}" ${n?'':'disabled'}><div class="ev-bar" style="height:${Y(n)}%;--bar:${y>=period-1&&y<=period?'#216790':'#8db4c9'}"><strong>${n}</strong></div><span class="ev-bar-year">${y}</span></button></div>`;
 }).join('');
 const chart=`<div class="ev-atlas ev-annual"><div class="ev-annual-head"><div><h3>Papers by publication year</h3>${period<end?'<small>Includes a forthcoming journal issue.</small>':''}</div><div class="ev-story"><div><strong data-latest="${latest}">${latest}</strong><span> / ${total}</span></div><p><b>${pct(latest)}</b> appeared in <b>${Math.max(period-1,start)}${bins>1?'–'+period:''}</b></p></div></div><div class="ev-chart"><div class="ev-chart-area"><div class="ev-chart-tracks">${tracks}</div><div class="ev-year-columns" style="--year-count:${bins}">${cols}</div></div></div></div>`;
 // The same paper remains one wedge when it uses several systems.
 const ink={
  'Multiple':'#9cacbf','GPT-4':'#1764a6','GPT-3.5':'#518fcc','GPT-4o':'#097973',
  'ChatGPT':'#7154a1','GPT-3.5 Turbo':'#59a69a','ChatGPT-3':'#7c8d9e',
  'GPT-4.1':'#5073a1','ERNIE Bot':'#ac4b67','GPT-2':'#677993','GPT-3':'#316789','GPT-4 Turbo':'#e29e47',
  'Adobe Firefly':'#a35876','Baidu Wenxiaoyan':'#b49053','ChatGPT-4.2':'#acbac7',
  'DeepSeek':'#296698','DeepSeek-R1':'#619fc0','Doubao':'#448a76','Galileo AI':'#87ad9d',
  'GPT Image 2':'#9a6842','GPT-4.1 mini':'#7b9abb','GPT-4o mini':'#7ec2bc','GPT-5':'#195173',
  'iFlytek SparkDesk':'#c1906a','Kimi':'#475992','majicMIX realistic':'#9685ba',
  'Microsoft Copilot':'#217e98','MYTH AI v4.6':'#c27481','Neural poetry generator':'#697e93',
  'Stable Diffusion 2.1':'#528cbb','ChatGPT 5.2':'#acbac7',
  'Model unverified':'#bcbec4','Not specified':'#d3dde6'
 };
 const limit=6, point=p=>[50+42*Math.sin(p*2*Math.PI),50-42*Math.cos(p*2*Math.PI)].join(' ');
 let running=0,page=0,active=-1,hover=-1;
 // A paper always contributes to the ring. Only identifiable product/model
 // names appear in the paged list. Preserve the paper's wording in tooltips.
 const authorTerms=new Set(['ChatGPT-4.2','ChatGPT-3','ChatGPT 5.2']);
 const showName=name=>!byModel.get(name)[0].unnamed&&name!=='Multiple'&&name!=='ChatGPT'&&
   !authorTerms.has(name)&&name!=='Neural poetry generator';
 // Keep descending paper counts within each part of the ring.
 const ringOrder=[...modelNames.filter(showName),...modelNames.filter(n=>!showName(n))];
 const slices=ringOrder.map((name,j)=>{
  const data=byModel.get(name),n=data.length,color=ink[name]||['#225a84','#6f75a4','#b37142','#208778','#926980','#527f97','#829557'][j%7],r=n/total;
  const start=running/total,end=(running+=n)/total,space=Math.min(.00125,r*.06);
  if(!color)throw Error('No colour for '+name);
  const path=r===1?'M50 8 A42 42 0 1 1 50 92 A42 42 0 1 1 50 8':`M${point(start+space)} A42 42 0 ${r-2*space>.5?1:0} 1 ${point(end-space)}`;
  const author=authorTerms.has(name);
  const caption=name==='ChatGPT'?'ChatGPT (version unspecified)':name;
  const text=esc([caption,units(n,'paper'),pct(n)].join(' · ')+(author?' · authors’ label':''));
  return {name,caption,j,data,n,color,path,text,end,listed:showName(name)};
 });
 const named=slices.filter(x=>x.listed),pages=Math.ceil(named.length/limit);
 const wedges=slices.map(x=>`<path role="button" tabindex="${x.j?-1:0}" data-wedge="${x.j}" d="${x.path}" stroke="${x.color}" aria-label="${x.text}" aria-controls="ev-cohort" aria-expanded="false"/>`).join('');
 const arrow=next=>`<button type="button" data-model-${next?'next':'prev'} aria-label="${next?'Next':'Previous'} AI systems" aria-controls="model-legend"><svg viewBox="0 0 16 16" aria-hidden="true"><path d="${next?'M6 3l5 5-5 5':'M10 3L5 8l5 5'}" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round"/></svg></button>`;
 const pager=pages>1?`<div role="group" class="model-pager" aria-label="Browse named AI systems">${arrow(false)}<span aria-live="polite" aria-atomic="true"></span>${arrow(true)}</div>`:'';
 const ring=!slices.length?'':`<div class="ev-breakdown ev-model-only"><div class="ev-group" data-dimension="model"><h3>AI systems</h3><div class="ev-donut"><svg viewBox="0 0 100 100" role="group" aria-label="AI systems by paper. Use arrow keys to explore and Enter to view papers."><g fill="none" stroke-width="10.5">${wedges}</g></svg><div class="ev-donut-label" aria-hidden="true"></div></div><ul id="model-legend" aria-label="Named AI systems, by paper count"></ul>${pager}</div></div>`;
 section.innerHTML=title+`<div class="ev-overview-pair ${ring?'':'years-only'}">${chart}${ring}<div id="ev-cohort" hidden class="ev-cohort" role="region" aria-label="Papers in group"></div></div>`;
 $('ev-scope').value=evidenceScope==='all'?'all':String(i);
 $('ev-scope').onchange=scopeChange;
 const panel=$('ev-cohort'),list=$('model-legend'),yearButtons=[...section.querySelectorAll('[data-year]:enabled')];
 const paths=[...section.querySelectorAll('[data-wedge]')],dial=section.querySelector('.ev-donut svg'),readout=section.querySelector('.ev-donut-label');
 const prev=section.querySelector('[data-model-prev]'),next=section.querySelector('[data-model-next]');
 let chosenYear='',returnTarget=null;
 function paint(j=-1){
  hover=j;
  if(!slices.length)return;
  const selected=j>=0?j:active;
  const current=slices[selected];
  readout.classList.toggle('is-total',!current);
  readout.innerHTML=current?
    `<b>${pct(current.n)}</b><span>${current.name==='ChatGPT'?'ChatGPT <em>(version unspecified)</em>':esc(current.caption)}</span><small>${units(current.n,'paper')}</small>`:
    `<b>${total}</b><span>${total===1?'paper':'papers'}</span>`;
  paths.forEach((p,k)=>{
   p.setAttribute('aria-expanded',String(active===k));
   p.setAttribute('stroke-width',selected===k?13:10.5);
   p.style.opacity=selected<0||selected===k?'1':'.4';
  });
  for(const el of list.children){
   el.classList.toggle('lit',+el.dataset.group===j);
   el.setAttribute('aria-expanded',String(+el.dataset.group===active));
  }
 }
 function dismiss(){
  active=-1;chosenYear='';panel.hidden=true;panel.replaceChildren();
  yearButtons.forEach(el=>el.setAttribute('aria-expanded','false'));paint();
 }
 function openPapers(el,j,year=''){
  const wasOpen=year?chosenYear===year:j===active;
  dismiss();if(wasOpen)return;
  chosenYear=year;active=j;returnTarget=el;
  const name=year||slices[j].caption,group=year?byYear.get(+year):slices[j].data;
  el.setAttribute('aria-expanded','true');paint();
  const sorted=[...group].sort((a,b)=>ref.get(a.report_id).label.localeCompare(ref.get(b.report_id).label));
  const records=sorted.map(a=>`<button class="link" data-ev-id="${a.report_id}">${esc(ref.get(a.report_id).label)} <small>${esc(a.detail||a.model||a.report_id)}</small>${group.length===1&&a.locator?`<small class="ev-role">${esc(a.note)} <span>${esc(a.locator)}</span></small>`:''}</button>`).join('');
  panel.innerHTML=`<div><strong>${esc(name)} · ${units(group.length,'paper')}</strong><button class="link">Close</button></div><div class="ev-papers">${records}</div>`;
  panel.hidden=false;
  const close=panel.querySelector('button');
  close.onclick=e=>{dismiss();returnTarget.focus();if(e.detail)paint()};
  panel.onkeydown=e=>{if(e.key==='Escape')close.click()};
  for(const b of panel.querySelectorAll('[data-ev-id]'))b.onclick=()=>reportDetail(ref.get(b.dataset.evId),evidenceScope==='all'?'all':'edge');
  close.focus({preventScroll:true});panel.scrollIntoView({block:'nearest'});
 }
 for(const t of yearButtons){
  t.setAttribute('aria-expanded','false');t.setAttribute('aria-controls','ev-cohort');
  t.onclick=()=>openPapers(t,-1,t.dataset.year);
 }
 if(!slices.length)return;
 function showPage(k){
  if(k<0||k>=Math.max(1,pages))return;
  dismiss();page=k;
  const start=k*limit,rows=named.slice(start,start+limit);
  list.innerHTML=rows.map(x=>`<li tabindex="0" role="button" data-group="${x.j}" data-total="${x.n}" aria-label="${x.text}" aria-controls="ev-cohort" aria-expanded="false"><i class="ev-dot" style="background:${x.color}" aria-hidden="true"></i><span>${esc(x.name)}</span><strong>${x.n}</strong><span class="ev-percent">${pct(x.n)}</span></li>`).join('');
  if(prev){
   prev.disabled=k===0;next.disabled=k===pages-1;
   section.querySelector('.model-pager span').textContent=`${start+1}–${start+rows.length} of ${named.length}`;
  }
  for(const item of list.children){
   const j=+item.dataset.group;
   item.onmouseenter=item.onfocus=()=>paint(j);
   item.onmouseleave=item.onblur=()=>paint();
   item.onclick=()=>openPapers(item,j);
   item.onkeydown=e=>{if(['Enter',' '].includes(e.key)){e.preventDefault();item.click()}};
  }
  paint();
 }
 if(prev){
  prev.onclick=()=>{showPage(page-1);if(prev.disabled)next.focus({preventScroll:true})};
  next.onclick=()=>{showPage(page+1);if(next.disabled)prev.focus({preventScroll:true})};
 }
 showPage(0);
 // Extend the hit area radially without changing the represented angle.
 function indexAt(e){
  const node=e.target.closest('[data-wedge]');
  if(node)return +node.dataset.wedge;
  const box=dial.getBoundingClientRect(),x=(e.clientX-box.left)/box.width-.5,y=(e.clientY-box.top)/box.height-.5;
  const radius=Math.hypot(x,y);
  if(radius<.32||radius>.51)return -1;
  const turn=(Math.atan2(x,-y)/(2*Math.PI)+1)%1;
  return slices.findIndex(x=>turn<x.end);
 }
 dial.onpointermove=e=>{if(e.pointerType!=='touch'){const j=indexAt(e);if(j!==hover)paint(j)}};
 dial.onpointerleave=()=>paint();
 function pick(j){
  if(j<0)return;
  const k=named.findIndex(x=>x.j===j);
  if(k>=0&&Math.floor(k/limit)!==page)showPage(Math.floor(k/limit));
  openPapers(paths[j],j);
 }
 dial.onclick=e=>pick(indexAt(e));
 paths.forEach((path,j)=>{
  path.onfocus=()=>{
   paths.forEach((q,k)=>q.setAttribute('tabindex',k===j?'0':'-1'));
   paint(j);
  };
  path.onblur=()=>paint();
  path.onkeydown=e=>{
   const delta=({ArrowRight:1,ArrowDown:1,ArrowLeft:-1,ArrowUp:-1})[e.key];
   if(delta){e.preventDefault();paths[(j+delta+paths.length)%paths.length].focus({preventScroll:true})}
   else if(e.key==='Enter'||e.key===' '){e.preventDefault();e.stopPropagation();pick(j)}
  };
 });

}

function overview(){
 const {v,s,i,m,z,pooled}=state;
 if(supplement){
  const tally=$('creator-count');
  tally.hidden=v!=='main';
  if(tally.hidden)tally.open=false;
 }
 $('release-note').textContent=!supplement?'Living update':v==='main'?'Living update · Not peer reviewed':'Sensitivity only · Includes borderline outcomes · Not peer reviewed';
 const totals=[[z.reports,'papers','studies'],[z.direct_effects,supplement?'direct effects':'effects','forest']];
 if(supplement)totals.push([z.nonredundant,'nonredundant contrasts','network']);
 out('totals',totals.map(([count,title,key])=>`<a href="#${key==='network'?'network':'studies'}" data-count="${key}"><strong>${count}</strong> ${title}</a>`).join(''));
 if(supplement){
  $('context').textContent=`${m==='network'?'Network':models[m].split(' ·')[0]} · ${label[i]}`;
  $('estimate-heading').textContent=m==='network'?'Network estimates':'Pooled results';
 }else{
  pooledTable(pooled);
 }
 out('results',pooled.map((a,j)=>{
  const {n,k}=direct(v,s,j,m);
  const tag=a.df<2?'Sparse · df < 2':a.lower>0?['Human–AI higher','AI higher','Human–AI higher'][j]:a.upper<0?['Human higher','Human higher','AI higher'][j]:'CI includes zero';
  const ht=!supplement||a.i2==null||m==='network'?'':` · I² ${a.i2>99.9?'&gt;99.9':fmt(a.i2,1)}%`;
  const counts=`<small class="inputs">${n} ${supplement?'direct effects':'effects'}</small><small class="reports">${k} papers${ht}</small>`;
  return `<button data-edge="${j}" class="result" aria-pressed="${i===j}"><span class="pair">${label[j]}</span><strong class="${style(a)}">${signed(a.estimate)}</strong>
   <small class="ci">95% CI ${ci(a)}</small>
   ${counts}<b class="${a.df<2?'neutral':style(a)}">${tag}</b></button>`;
 }).join(''));
 $('selection').textContent=m==='network'?'All '+z.network_effects+' observed effects enter the network. Each of the '+z.three_arm_outcomes+' three-arm outcomes contributes three related effects and two nonredundant contrasts, leaving '+z.nonredundant+' nonredundant contrasts overall.':'Positive values favour the first condition.';
}
// Figure 3a. The reference values below set the plotting scale, not the observed counts.
function rankColor(score){
 const blues=[[247,251,255],[222,235,247],[198,219,239],[158,202,225],[107,174,214],[66,146,198],[33,113,181],[8,81,156],[8,48,107]];
 const t=Math.floor(256*(.25+.68*Math.max(0,Math.min(1,score))))*8/255;
 const j=Math.floor(t),f=t-j;
 return 'rgb('+blues[j].map((v,k)=>Math.round(v+(blues[j+1][k]-v)*f)).join(',')+')';
}
function pooledTable(estimates){
 const {i}=state;
 const body=estimates.map((estimate,j)=>{
  return `<tr class="${j===i?'selected':''}">
   <td><button class="link" data-edge="${j}" aria-pressed="${j===i}">${label[j]}</button></td>
   <td>${estimate.k}</td><td>${estimate.n}</td><td>${show(estimate)}</td></tr>`;
 }).join('');
 out('pooled-table',`<div class="gridbox"><table class="model-table" aria-label="Pooled estimates">
  <thead><tr><th scope="col">Comparison</th><th scope="col">Papers</th><th scope="col">Effects</th>
  <th scope="col"><span class="es-unit">Hedges’ <i>g</i></span> <span class="es-confidence">[95% CI]</span></th></tr></thead>
  <tbody>${body}</tbody></table></div>`);
}
function network(){
 const {v,s,i,m,z,raw}=state;
 const layout={
  'AI-only':{x:65,y:54,name:'AI-only'},
  'Human-AI':{x:245,y:54,name:'Human–AI'},
  'Human':{x:155,y:210,name:'Human-only'}
 };
 const directions={'Human-AI vs Human':[1,.57],'AI-only vs Human':[-1,.57],'Human-AI vs AI-only':[0,-1]};
 const nodes=[...z.nodes].sort((a,b)=>a.rank-b.rank).map(row=>{
  const reference=row.node==='Human';
  return {...row,...layout[row.node],color:reference?'#eeeae5':rankColor(row.rank_score),
   outline:reference?'#635f5a':'#123f5d',radius:29*Math.sqrt(row.k_articles/z.reports)};
 });
 const links=D.edges.map((edge,j)=>{
  const rows=raw.filter(r=>r.edge===edge),sets=count(rows,'key');
  const [u,w]=edge.split(' vs ').map(n=>layout[n]);
  const [sx,sy]=directions[edge];
  const x=(u.x+w.x)/2+sx*19,y=(u.y+w.y)/2+sy*(sx?19:14);
  const weight=1.2*(.85+5*Math.sqrt(sets/z.reports));
  const path=`M${u.x} ${u.y}L${w.x} ${w.y}`;
  const tip=`${label[j]} · ${sets} comparison sets`+(supplement?` · ${count(rows)} papers · ${rows.length} direct effects`:'');
  return {j,n:rows.length,svg:`<g class="comparison-line" role="button" data-edge="${j}" tabindex="0" aria-pressed="${j===i}" aria-label="${tip}">
   <title>${tip}</title>
   <path class="ink" d="${path}" fill="none" stroke="#a7adb2" stroke-linecap="round" stroke-width="${weight.toFixed(3)}"/>
   <path class="hit" d="${path}" fill="none" stroke="transparent" stroke-width="50" pointer-events="stroke"/>
   <text class="edge-number" x="${x}" y="${y}" dominant-baseline="central">${sets}</text>
  </g>`};
 });
 const dots=nodes.map(n=>`<g class="paper-node" data-node="${n.node}">
  <title>${n.name} · ${n.k_articles} papers · P-score ${fmt(n.rank_score)}</title>
  <circle cx="${n.x}" cy="${n.y}" r="${n.radius}" fill="${n.color}" stroke="${n.outline}" stroke-width="1.3"/>
  <text x="${n.x}" y="${n.node==='Human'?257:14}">${n.name}</text>
 </g>`).join('');
 out('diagram',(supplement?'':'<h3>Evidence network</h3>')+`<svg class="chart network-plot" viewBox="0 0 310 265" text-anchor="middle" role="group" aria-label="Evidence network">
  <desc>Circle area shows the number of papers. Line weight and numbers show direct comparison sets. Select a line to change the comparison.</desc>
  ${links.map(x=>x.svg).join('')}${dots}
 </svg>`);
 const headers=['Condition','Papers','Effects','Rank','P-score'];
 if(!supplement)headers.push('<span class="metric"><span class="metric-name">Hedges’ </span><i>g</i> vs human</span> <span class="interval">[95% CI]</span>');
 function networkButton(comparison,standalone=false){
  const j=D.edges.indexOf(comparison);
  const a=summary(v,s,j,'network');
  const text=standalone?`<span>${label[j]} · Network <i>g</i></span> `:'';
  return `<button type="button" class="link network-estimate${standalone?' additional':''}" data-edge="${j}" aria-pressed="${j===i}"
   aria-label="Select ${label[j]}, network Hedges’ g ${signed(a.estimate)}, 95% CI ${ci(a)}" aria-controls="forest bias">
   ${text}<span>${show(a)}</span></button>`;
 }
 const ranking=nodes.map(r=>{
  const cells=[
   `<span class="rank-name"><i aria-hidden="true" style="background:${r.color};border-color:${r.outline}"></i>${r.name}</span>`,
   r.k_articles,r.k_effects,r.rank,`<span class="score-value">${fmt(r.rank_score)}<span class="bar" aria-hidden="true"><i style="width:${r.rank_score*100}%"></i></span></span>`
  ];
  if(!supplement)cells.push(r.node==='Human'?'<span class="reference">Reference</span>':networkButton(r.node+' vs Human'));
  return cells;
 });
 const after=supplement?'<p class="note">Each observed effect counts once for each of the two conditions it compares. Papers can also contribute to multiple conditions.</p>'
  :networkButton('Human-AI vs AI-only',true);
 out('ranks','<h3>Network ranking</h3>'+table(headers,ranking)+after);
 if(!supplement)return;
 const rows=links.map(({j,n})=>`<tr class="${j===i?'selected':''}">
  <td><button class="link" data-edge="${j}" aria-pressed="${j===i}">${label[j]}</button></td>
  <td>${n}</td><td>${show(direct(v,s,j,m))}</td><td>${show(summary(v,s,j,'network'))}</td></tr>`).join('');
 out('league',`<div class="gridbox"><table aria-label="Direct and network estimates">
 <thead><tr><th scope="col" rowspan="2">Comparison</th><th scope="col" rowspan="2">Direct effects</th><th colspan="2" scope="colgroup">Hedges’ <i>g</i> [95% CI]</th></tr>
 <tr><th scope="col">Direct</th><th scope="col">Network</th></tr></thead><tbody>${rows}</tbody></table></div>`);
}


function citation(x){
 const r=ref.get(x.id);
 return `${r.label} · ${x.effect+(x.mod_outcome_family?' · '+x.mod_outcome_family:'')} · g = ${fmt(x.g)}`;
}
function details(x){
 const r=ref.get(x.id);
 const fields=[['Paper ID',r.report_id],['Paper’s generators · selected comparison',paperFields(x.id,x.edge).generators],['Outcome',D.annotations[x.effect]?.outcome],['Location',D.annotations[x.effect]?.locator],['Indicator',x.mod_outcome_family],['Task',x.mod_task_family],['Design',x.mod_design],['Rater',x.mod_rater_type],['Domain',x.mod_domain_breadth],['Collaboration',x.mod_collaboration_family4],['Comparison',x.edge],['Generating units',D.annotations[x.effect]?.units],['Effect source',D.annotations[x.effect]?.basis],['Set',x.key],['Effect ID',x.effect],
 ['Direct g',`${fmt(x.g)} · sampling variance ${fmt(x.v,7)}`],
 ['Network g',`${fmt(x.net_g)} · sampling variance ${fmt(x.net_v,7)}`],
 ['Three-arm scale',x.common_sd==null?'':`Pooled SD ${fmt(x.common_sd,5)} · Hedges correction ${fmt(x.common_J,6)}`],
];
 $('detail-title').textContent=r.label;
 out('detail-body',`<p>${entry(r)}</p>${correctionNote(r.report_id)}<dl>${fields.filter(x=>x[1]).map(([title,t])=>`<dt>${title}</dt><dd>${esc(t)}</dd>`).join('')}</dl>`);
 $('detail').showModal();
}
function forest(){
 const {v,s,m}=state,i=+$('forest-edge').value,a=state.pooled[i];
 const order=$('sort').value;
 individual=records(v,s,i).sort((a,b)=>order==='name'?ref.get(a.id).label.localeCompare(ref.get(b.id).label):a[order]-b[order]);
 const lo=Math.min(0,...individual.map(r=>r.g-1.96*Math.sqrt(r.v)));
 const hi=Math.max(0,...individual.map(r=>r.g+1.96*Math.sqrt(r.v)));
 const least=Math.min(...individual.map(x=>x.v));
 const min=Math.floor(Math.min(lo,a.lower??lo)),max=Math.ceil(Math.max(hi,a.upper??hi));
 const X=g=>12+476*(g-min)/(max-min);
 const line=`<path d="M${X(0)} 0V26" stroke="#91a4b6" stroke-width="1.1" stroke-dasharray="3 3" vector-effect="non-scaling-stroke"/>`;
 const graph=(t,axis)=>`<svg viewBox="0 0 500 26" preserveAspectRatio="none" aria-hidden="true">${axis?'':line}${t}</svg>`;
 const plotWidth=Math.max(75,$('forest-frame').clientWidth*(innerWidth<630?.40:.55)),scale=500/plotWidth;
 const row=(tag,attr,left,inner,right,axis=false)=>`<${tag} class="frow" ${attr}><span>${left}</span>${graph(inner,axis)}<span>${right}</span></${tag}>`;
 const ticks=[min,0,max].filter((a,j,r)=>r.indexOf(a)===j).map(g=>`<text x="0" y="17" transform="translate(${X(g)} 0) scale(${scale} 1)" text-anchor="${g===min?'start':g===max?'end':'middle'}" font-size="10" fill="#325575">${g}</text>`).join('');
 out('axis',row('div','',supplement?'Paper':'Direct effects',ticks,'<span class="es-unit">Hedges’ <i>g</i></span> <span class="es-confidence">[95% CI]</span>',true));
 out('rows',individual.map((r,j)=>{
  const gap=1.96*Math.sqrt(r.v),size=3+8*Math.pow(least/r.v,.25);
  return row('button',`data-detail="${j}" title="${esc(citation(r))}"`,esc(ref.get(r.id).label),
  `<path d="M${X(r.g-gap)} 13H${X(r.g+gap)}" stroke="#506475" stroke-width="1.15"/><rect fill="#185b91" x="${X(r.g)-size*scale/2}" y="${13-size/2}" width="${size*scale}" height="${size}"/>`,
  `<b>${fmt(r.g)}</b> [${fmt(r.g-gap)}, ${fmt(r.g+gap)}]`);
 }).join(''));
 $('rows').scrollTop=0;
 $('forest-frame').style.setProperty('--gutter',($('rows').offsetWidth-$('rows').clientWidth)+'px');
 const u=X(a.estimate);
 out('diamond',row('div','',m==='network'?'Network':'Pooled',`<path d="M${X(a.lower)} 13L${u} 5L${X(a.upper)} 13L${u} 21Z" fill="#08736c" stroke="#08736c" stroke-width="1.5"/>`,`<b>${signed(a.estimate)}</b> ${ci(a)}`));
 out('estimate',`<strong class="${style(a)}"><span class="es-unit">Hedges’ <i>g</i></span> = ${signed(a.estimate)} ${ci(a)}</strong>`);
}
function funnel(){
 const {v,s,m}=state,i=+$('funnel-edge').value,a=state.pooled[i];
 funnelRows=records(v,s,i).sort((x,y)=>x.g-y.g);
 const funnelCenter=direct(v,s,i,m)?.estimate;
 const mobile=innerWidth<630,W=mobile?346:630,H=mobile?253:390,L=mobile?53:69,T=16,R=W-20,B=H-46;
 const center=funnelCenter;
 $('funnel').dataset.center=Number.isFinite(center)?String(center):'';
 if(!Number.isFinite(center)){
  out('funnel',empty('Direct estimate unavailable.'));return;
 }
 const high=Math.max(...funnelRows.map(r=>Math.sqrt(r.v)))*1.03;
 const low=Math.min(0,center-1.96*high,...funnelRows.map(r=>r.g)),hi=Math.max(0,center+1.96*high,...funnelRows.map(r=>r.g));
 const x=g=>L+6+(R-L-12)*(g-low)/(hi-low),y=t=>T+(B-T)*t/high;
 let svg=`<path d="M${x(center)} ${T}L${x(center-1.96*high)} ${B}L${x(center+1.96*high)} ${B}Z" fill="#f0f4f8" stroke="#a5b6c2"/>
 <path d="M${x(center)} ${T}V${B}" stroke="#29668f" stroke-dasharray="5 3"/><path d="M${L} ${T}V${B}H${R}" stroke="#758b9d" fill="none"/>`;
 for(let j=0;j<=4;j++){
  const g=low+(hi-low)*j/4,t=high*j/4;
  svg+=`<text x="${x(g)}" y="${B+17}" text-anchor="middle">${fmt(g,1)}</text><text x="${L-7}" y="${y(t)+4}" text-anchor="end">${fmt(t,2)}</text>`;
 }
 svg+=funnelRows.map((r,j)=>`<circle data-detail="${j}" cx="${x(r.g)}" cy="${y(Math.sqrt(r.v))}" r="${mobile?3:4.2}" fill="#19598e" opacity=".46"><title>${esc(citation(r))} · SE ${fmt(Math.sqrt(r.v))}</title></circle>`).join('');

 out('funnel',`<svg class="chart" role="img" aria-label="Funnel plot. ${esc(label[i])}. ${'Direct estimate'}, g = ${fmt(center)}. The shaded region extends 1.96 standard errors on either side." viewBox="0 0 ${W} ${H}" font-size="${mobile?11:13}" style="max-width:610px">${svg}<text x="${(R+L)/2}" y="${H-6}" text-anchor="middle">Hedges’ g</text><text transform="translate(15 ${(T+B)/2}) rotate(-90)" text-anchor="middle">Standard error</text></svg>`);

}
function modTable(rows){
 return table(['Level','<span class="es-unit">Hedges’ <i>g</i></span> <span class="es-confidence">[95% CI]</span>','<i>p</i>','Papers / effects'],rows.map(a=>[esc(a.level).replaceAll('/','/<wbr>'),show({estimate:a.estimate,lower:a.ci_lb,upper:a.ci_ub}),pv(a.p_value),`${a.articles||'—'} / ${a.effect_sizes||'—'}`]));
}
function legacyModerators(){
 const {v,s,i,m}=state,model=directModel(m),factor=$('factor').value;
 const get=part=>pack(v,s,i,model,part);
 const filter=x=>x.moderator===factor;
 const levels=get('levels').filter(filter),omni=get('omnibus'),coverage=get('coverage');
 const c=coverage.find(filter),q=omni.find(filter);
 $('mod-intro').textContent=label[i];
 if(!c){out('mods',empty('No subgroup analysis in this snapshot.'));return}
 const support=`${c.coded_effects}/${c.all_effects} effects coded · ${c.coded_reports}/${c.all_reports} papers · ${c.retained_levels} supported levels`;
 const test=q?.status==='ok'?`F(${q.df_num}, ${fmt(q.df_denom,2)}) = ${fmt(q.Fstat,2)}, p ${q.p_omnibus<.001?'':'= '}${pv(q.p_omnibus)} · ${q.articles} papers, ${q.effect_sizes} effects${q.df_denom<2?' · Very low df':''}`:q?'Insufficient degrees of freedom for the joint test.':'';
 out('mods',`<p class="caption">${support}</p>${test?`<p class="note">${test}</p>`:''}${levels.length?modTable(levels):empty(i===0?'Fewer than two levels meet the five-paper minimum.':'Subgroup estimates are available for Human–AI vs Human.')}`);
}
function moderators(){
 const {v}=state,i=supplement?state.i:0,choice=$('factor');
 $('mod-summary').innerHTML='';
 $('mod-tools').hidden=i!==0;
 if(i!==0){
  $('mod-intro').textContent=label[i];
  out('mods','<p class="mod-scope">Moderator analyses cover human–AI vs human. <button class="link" data-primary>View analysis →</button></p>');
  return;
 }
 const family=D.moderation.all;
 const byId=new Map(family.map(x=>[x.id,x]));
 const groups=supplement
  ?[['Categorical','categorical'],['Continuous','continuous']].map(([name,type])=>[name,family.filter(r=>r.type===type)])
  :modules.map(([name,ids])=>[name,ids.map(id=>id==='task_context'?taskContext():byId.get(id))]);
 const tests=groups.flatMap(([,rows])=>rows);
 if(choice.dataset.mode!==v){
  const before=choice.value;
  choice.innerHTML=groups.map(([title,rows])=>`<optgroup label="${esc(title)}">${rows.map(x=>`<option value="${esc(x.id)}">${esc(x.title)}</option>`).join('')}</optgroup>`).join('');
  const requested=choice.dataset.mode?before:new URLSearchParams(location.search).get('factor');
  choice.value=tests.find(t=>t.id===requested)?.id||tests[0].id;
  choice.dataset.mode=v;
 }
 const r=tests.find(q=>q.id===choice.value)||tests[0];
 const tLabel=r.id.startsWith('by_')?'Interaction':r.type==='categorical'?'Between groups':'Slope';
 const separate=r.id==='task_context';
 const count=family.length;
 const correction=family.every(x=>x.bh>=.05)?'No test met the 5% FDR threshold.':'';
 $('mod-intro').textContent=label[i]+(supplement?' · Exploratory · Multilevel CR2':'');
 if(!supplement)$('supplement-link').href=separate?'./supplement.html':'./supplement.html?factor='+encodeURIComponent(r.id);
 const gcell=(z,lo,hi)=>show({estimate:z,lower:lo,upper:hi});
 const test=`<div class="mod-test">
 <div><small>${tLabel}</small><strong>F(${r.df1}, ${fmt(r.df2)}) = ${fmt(r.F)}</strong></div>
 <div><small>Nominal <i>p</i>${supplement?' / BH-adjusted <i>p</i>':''}</small><strong data-mod-p>${pv(r.p)}${supplement?' / '+pv(r.bh):''}</strong></div>
 <div><small>Evidence</small><strong>${r.articles} papers · ${r.k} effects</strong></div></div>`;
 const tab=table([r.type==='continuous'?'Coefficient':'Level',r.type==='continuous'?'Estimate [95% CI]':'<span class="es-unit">Hedges’ <i>g</i></span> <span class="es-confidence">[95% CI]</span>','<i>p</i>','Papers / effects'],r.groups.map(g=>[esc(g.label),gcell(g.g,g.lo,g.hi),pv(g.p),g.articles+' / '+g.k]));
 const delta=separate?`<p class="note">Practice task minus test · Δ<i>g</i> ${gcell(r.difference,r.lo,r.hi)}</p>`:'';
 const foot=supplement
  ?`Pooled estimates use direct comparisons in a multilevel CR2 model. Moderator tests use that model regardless of the selected view. The main page shows 12 theory-guided exploratory tests with unadjusted <i>p</i> values. Benjamini–Hochberg correction across ${count} tests. ${correction} <a href="./?factor=task_context#moderator">Separate task context test</a>`
  :separate
   ?`Tested separately from the ${count} moderators. <a href="./task_context.json" download>Task context data</a>`
   :'';
 out('mods',test+(r.note?`<p class="caption">${esc(r.note)}</p>`:'')+tab+delta+(foot?`<p class="note" id="mod-note">${foot}</p>`:''));
 const headings=['Moderator','Papers','Effects','<i>p</i>'];
 if(supplement)headings.push('BH <i>p</i>');
 const rows=tests.map(x=>{
  const row=[`<button class="link" data-pick="${esc(x.id)}">${esc(x.title)}</button>`,x.articles,x.k,pv(x.p)];
  if(supplement)row.push(pv(x.bh));
  return row;
 });
 out('mod-summary',`<details id="all-tests"${supplement?' open':''}><summary>${supplement?'All':'Selected'} moderators · ${tests.length} tests</summary>`+table(headings,rows,tests.indexOf(r))+'</details>');
 $('all-tests').querySelectorAll('[data-pick]').forEach(el=>el.onclick=()=>{choice.value=el.dataset.pick;moderators();$('moderator').scrollIntoView({block:'start'});choice.focus({preventScroll:true})});
}
function switchSnapshot(v){
 D=ROOT.variants[v];
 ref=new Map(D.refs.map(a=>[a.report_id,a]));
 $('query').value='';
}

function references(){
 const {v,s,rows,raw}=state;
 const q=$('query').value.trim().toLowerCase().replace(/^https?:\/\/(dx\.)?doi\.org\//,'');
 const all=evidenceScope==='all',r=all?raw:rows;
 $('scope').value=all?'all':String(state.i);
 const idset=new Set(r.map(x=>x.id));
 visible=D.refs.filter(a=>idset.has(a.report_id)&&[a.label,a.citation,a.report_id,a.doi,a.year,paperFields(a.report_id,all?'':D.edges[state.i]).search].join(' ').toLowerCase().includes(q)).sort((a,b)=>a.label.localeCompare(b.label));
 const how=$('bibsort').value,freq=new Map();
 r.forEach(t=>freq.set(t.id,(freq.get(t.id)||0)+1));
 if(how!=='author')visible.sort((x,y)=>how==='count'?freq.get(y.report_id)-freq.get(x.report_id):how==='year'?y.year-x.year:x.year-y.year);
 const matches=$('matches');
 const noun=visible.length===1?'paper':'papers';
 matches.textContent=(q||!all)&&visible.length?visible.length+' '+noun:'';
 out('refs',visible.map((a,j)=>{
  const n=freq.get(a.report_id);
  const name=esc('View '+n+' effect'+(n>1?'s':'')+' for '+a.label);
  return `<div class="ref" data-paper-id="${esc(a.report_id)}">
   <div class="citation">${entry(a)}</div>
   <button type="button" class="effect-link" data-ref="${j}" aria-label="${name}" title="${name}" aria-haspopup="dialog" aria-controls="detail">
   <svg viewBox="0 0 24 24" width="21" height="21" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" aria-hidden="true"><path d="M3 6h11M7 12h14M4 18h13"/><g fill="currentColor" stroke="none"><rect x="6" y="3.5" width="5" height="5" rx=".8"/><rect x="13" y="9.5" width="5" height="5" rx=".8"/><rect x="8" y="15.5" width="5" height="5" rx=".8"/></g></svg></button>
  </div>`;
 }).join('')||'<p class="empty" role="status">No matching papers.</p>');
 $('refs').scrollTop=0;


}
function reportDetail(a,across=false){
 const all=across==='all'||(across!=='edge'&&$('scope').value==='all');
 const rows=(all?state.raw:state.rows).filter(x=>x.id===a.report_id);
 const info=paperModel(a.report_id,all?'':D.edges[state.i]);
 const named=[['AI models',info.model],['Human–AI',info.hai],['AI alone',info.ai],['Generator',!info.hai&&!info.ai&&info.detail],['Use in study',info.locator||all&&state.s==='all'?info.note:''],['Source',info.locator]].filter(x=>x[1]);
 const modelDetails=named.length?'<dl>'+named.map(([k,n])=>'<dt>'+esc(k)+'</dt><dd>'+esc(n)+'</dd>').join('')+'</dl>':'';
 $('detail-title').textContent=a.label;
 const meta=[esc(a.report_id),rows.length+(rows.length===1?' effect':' effects'),a.doi?doi(a.doi):''].filter(Boolean).join(' · ');
 out('detail-body',`<p>${entry(a)}</p><p class="paper-meta">${meta}</p>`+correctionNote(a.report_id)+modelDetails+table(['Effect · indicator','Comparison','g'],rows.map((x,j)=>[`<button class="link" data-source-row="${j}">${esc(x.effect+(x.mod_outcome_family?' · '+x.mod_outcome_family:''))}</button>`,esc(x.edge),fmt(x.g)])));
 $('detail-body').querySelectorAll('[data-source-row]').forEach(b=>b.onclick=()=>details(rows[+b.dataset.sourceRow]));
 $('detail').showModal();
}
function render(event){
 const v=supplement?$('version').value:'main',s='all';
 const m=supplement?$('model').value:'three_level',i=supplement?+$('edge').value:selectedEdge;
 if(supplement&&(v==='v36'||v==='v35'||ROOT.archive_versions.includes(v))){
  const query=new URLSearchParams({snapshot:v,model:m,edge:i});
  $('version').value=ROOT.versions[0];
  location.assign((v==='v36'?'./v36/?':v==='v35'?'./previous/?':'./archive/?')+query);return;
 }
 if(supplement&&event?.target?.id==='version'){
  const url=new URL(location.href);
  url.searchParams.set('snapshot',v);
  history.replaceState(null,'',url);
 }
 if(!state||v!==state.v)switchSnapshot(v);
 const pooled=D.edges.map((_,j)=>summary(v,s,j,m));
 const syncCharts=!state||v!==state.v||i!==state.i||event?.target?.id==='edge'||!event;
 if(syncCharts){$('forest-edge').value=$('funnel-edge').value=String(i)}
 state={v,s,i,m,pooled,meta:new Map(D.evidence[v].map(x=>[x.report_id,x])),selected:pooled[i],z:lookup(v)[s],raw:records(v,s),rows:records(v,s,i)};
 overview();evidenceOverview();network();forest();funnel();moderators();references();
}
out('forest-edge',options(label));out('funnel-edge',options(label));out('factor',keyed(factors));
if(supplement){
 out('model',keyed(models));out('edge',options(label));
 out('version',ROOT.versions.map(v=>`<option value="${v}">${esc(versionNames[v])}</option>`).join(''));
 $('version').value=new URLSearchParams(location.search).get('snapshot')==='boundary'?'boundary':'main';
 for(const id of ['version','model','edge'])$(id).onchange=render;
}
$('sort').onchange=forest;
$('forest-edge').onchange=forest;
$('funnel-edge').onchange=funnel;
$('factor').onchange=moderators;
$('query').oninput=references;
$('scope').onchange=scopeChange;
$('bibsort').onchange=references;
if(supplement){
 $('edit').onclick=()=>{
  const open=$('filters').classList.toggle('open');
  $('edit').textContent=open?'Done':'Filters';$('edit').setAttribute('aria-expanded',String(open));
  if(open&&$('filters').getBoundingClientRect().top>innerHeight/2)$('filters').scrollIntoView({block:'start'});
 };
 $('reset').onclick=()=>{evidenceScope='all';
  if(location.search)history.replaceState(null,'',location.pathname+location.hash);
  selectedEdge=0;
  $('edge').value='0';
  for(const [id,value] of Object.entries({bibsort:'author',version:ROOT.versions[0],model:'network',scope:'all',sort:'g',factor:'P',query:''}))$(id).value=value;
  render();
 };
}
$('close').onclick=()=>$('detail').close();
document.addEventListener('click',event=>{
 const el=event.target.closest('[data-primary],[data-edge],[data-ref],[data-detail],[data-count]');
 if(!el)return;
 const a=el.dataset;
 if('primary' in a){selectEdge(0);$('moderator').scrollIntoView({block:'start'})}
 if('edge' in a){const keep=el.closest('#results,#pooled-table,#diagram,#ranks,#league');selectEdge(a.edge);if(keep)keep.querySelector('[data-edge="'+a.edge+'"]').focus({preventScroll:true})}
 if('count' in a&&['studies','forest'].includes(a.count)){
  evidenceScope='all';$('query').value='';evidenceOverview();references();
 }
 if('detail' in a)details((el.closest('#funnel')?funnelRows:individual)[+a.detail]);
 if('ref' in a)reportDetail(visible[+a.ref]);

});



render();
document.addEventListener('keydown',e=>{
 if((e.key==='Enter'||e.key===' ')&&e.target.matches('svg [tabindex="0"]')){
  e.preventDefault();e.target.dispatchEvent(new MouseEvent('click',{bubbles:true}));
 }
});
/* Keep native anchor navigation and tab order. Account for the actual dock height. */
const rootElement=document.documentElement;
if(supplement){
 const dock=$('filters');
 function measureDock(){
  const gap=parseFloat(getComputedStyle(dock).top)||0;
  const clearance=Math.ceil(dock.getBoundingClientRect().height+gap+14);
  rootElement.style.setProperty('--offset',clearance+'px');
 }
 measureDock();
 new ResizeObserver(measureDock).observe(dock);
 new IntersectionObserver(entries=>{
  const rect=entries[0].boundingClientRect;
  dock.classList.toggle('is-stuck',rect.bottom<0);
 }).observe($('home'));
}else rootElement.style.setProperty('--offset','14px');
let redrawTimer, chartWidth=$('forest').clientWidth;
function redrawForWidth(){
 const width=$('forest').clientWidth;
 if(width===chartWidth)return;
 chartWidth=width;
 const rows=$('rows'), scroll=rows.scrollTop;
 const active=document.activeElement, focus=active?.dataset?.detail;
 forest();funnel();
 if(focus!=null&&/^\d+$/.test(focus))
  rows.querySelector('[data-detail="'+focus+'"]')?.focus({preventScroll:true});
 rows.scrollTop=scroll;
}
new ResizeObserver(()=>{clearTimeout(redrawTimer);redrawTimer=setTimeout(redrawForWidth,80)}).observe($('forest'));
for(const sec of document.querySelectorAll('main > section')){
 const h=sec.querySelector('h2');
 if(h&&!sec.hasAttribute('aria-labelledby')){
  h.id=h.id||sec.id+'-heading';sec.setAttribute('aria-labelledby',h.id);
 }
}
requestAnimationFrame(()=>rootElement.classList.add('ready'));

if(location.hash)document.getElementById(location.hash.slice(1))?.scrollIntoView();
}
start().catch(err=>{console.error(err);
 document.querySelector('main').hidden=true;
 document.querySelector('nav').hidden=true;
 const message=document.querySelector('#loading');
 message.hidden=false;
 message.textContent='The current snapshot could not be loaded. Refresh the page to retry.';
});
