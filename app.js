'use strict';
(() => {
const $ = id => document.getElementById(id);
const paths = {
  restart:'<path d="M3 4v6h6M3 10a9 9 0 1 1 1 7"/>',
  help:'<circle cx="12" cy="12" r="9"/><path d="M9.5 9.5a2.6 2.6 0 1 1 4.2 2c-1 .7-1.7 1-1.7 2.5m0 3h.01"/>',
  check:'<path d="m5 12 4 4L19 6"/>',
  cross:'<path d="M6 6l12 12M6 18 18 6"/>',
  flag:'<path d="M5 21V4c5-4 9 4 15 0v10c-6 4-10-4-15 0"/>',
  next:'<path d="M4 12h16m-7-7 7 7-7 7"/>',
  file:'<path d="M13 2H5v20h14V8l-6-6Zm0 1v6h5M10 12l-2 3 2 3m4-6 2 3-2 3"/>',
  down:'<path d="m6 9 6 6 6-6"/>',
  eye:'<path d="M2 12Q12-4 22 12 12 28 2 12Z"/><circle cx="12" cy="12" r="3"/>',
  copy:'<rect x="8" y="8" width="13" height="13" rx="2"/><path d="M5 16H3V3h13v2"/>',
  git:'<circle cx="5" cy="5" r="2.5"/><circle cx="5" cy="19" r="2.5"/><circle cx="19" cy="19" r="2.5"/><path d="M5 8v8M19 16V9q0-4-4-4h-4m3-3-3 3 3 3"/>'
};
const icon = key => '<svg class="icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">'+paths[key]+'</svg>';
const escapeText = text => text.replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;');
const {join,evaluate,totals,money} = Review;
const all = join(fixtures);
let queue = [...all], results = [], flag = null, viewIndex = 0, showFix = true, archived = false;
const app = $('app'), modal = $('modal');
$('restart').innerHTML = icon('restart');
$('help').innerHTML = icon('help')+'How to play';
function popup(title, body, reset=false) {
  $('message').innerHTML='<h2 id="dialog-title">'+title+'</h2>'+body;
  $('close').textContent=reset?'Keep playing':'Got it';
  modal.showModal();
  if(reset) $('yes').onclick=()=>{modal.close();begin();};
}
$('help').onclick=()=>popup('Would you sign off?',`
  <p><b>LGTM</b> means “Looks good to me.” You’re the final reviewer on six AI-generated Python pull requests. Every case passes three basic checks. Some conclusions may still be wrong.</p>
  <ol><li>Read the release goal, inputs and code. Assume imports and data types are correct.</li>
  <li>Approve a sound calculation. If you spot a problem, select the line you’d change and request changes. You can also reject without selecting a line.</li>
  <li>Compare the code and adjust a business assumption after each decision.</li></ol>
  <p>Each correct verdict earns one point. Line accuracy is scored separately. Cost adds simulated losses and missed gains across independent cases. Sliders never change your score.</p>
  <p>One session only. Refreshing clears progress. No sign-in or data collection.</p>`);
$('restart').onclick=()=>popup('Restart the review?', '<p>Your current decisions will be cleared and the cases shuffled.</p><button class="secondary" id="yes">Restart and shuffle</button>',true);
function begin() {
  results=[]; queue=[...all];
  for(let i=queue.length-1;i>0;i--){
    const j=Math.floor(Math.random()*(i+1)); [queue[i],queue[j]]=[queue[j],queue[i]];
  }
  openCase(0);
}
function highlight(line) {
  return escapeText(line).replace(/"[^"]*"|\b(?:def|return|and|or|True|False|None|float|bool)\b|\b\d+(?:\.\d+)?\b|\b[a-zA-Z_]\w*(?=\()|&lt;|&gt;|[+*/=\-]/g, (s, pos, str) => {
    const cls=s[0]==='"'?'str':/^\d/.test(s)?'num':str[pos+s.length]==='('?'fn':/^[a-zA-Z]/.test(s)?'kw':'op';
    return '<i class="'+cls+'">'+s+'</i>';
  });
}
function meter(){
  const t=totals(results);
  return `<div class="meter">
    <div class="stage"><span>Review ${String(viewIndex+1).padStart(2,'0')} <em>/ 06</em></span>
    <div class="tracks" aria-hidden="true">${queue.map((_,i)=>'<i class="'+(results[i]?(results[i].correct?'good':'miss'):i===viewIndex?'current':'')+'"></i>').join('')}</div></div>
    <div class="stats"><span>Correct <b>${t.correct}/6</b></span><span>Cost <b>${money(t.cost)}</b></span></div>
  </div>`;
}
function editor(c,r) {
  const patched = r && showFix && c.line;
  const code = patched ? c.fixed : c.code;
  const lines=code.split('\n').map((line,i)=>{
    const n=i+1, hot=r && c.line===n;
    const css='line'+(hot?(patched?' fix':' bug'):n===flag?' selected':'');
    const inner=`<span class="pin">${n===flag && !hot?icon('flag'):hot?(patched?'+':'−'):''}</span><span class="ln">${n}</span><code>${highlight(line)}</code>`;
    return r?`<div class="${css}">${inner}</div>`:`<button data-line="${n}" class="${css}" aria-pressed="${n===flag}">${inner}</button>`;
  }).join('');
  return `<div class="editor">
    <div class="filebar"><strong>${icon('file')}${c.file}</strong>
     ${r&&c.line?`<button id="toggle">${showFix?'Show original':'Show fix'}</button>`:`<button id="checks" aria-expanded="false">${icon('check')}3 checks passed${icon('down')}</button>`}</div>
    <div id="checks-list" hidden>${c.checks.map(s=>'<span>'+icon('check')+s+'</span>').join('')}</div>
    <div class="source">${lines}</div>
    <div class="editor-foot">${icon(r?'eye':'flag')}<span id="status" aria-live="polite">${r?(c.line?'Line '+c.line+(patched?' · Corrected':' · Original issue')+(r.flagged?' / You flagged '+r.flagged:''):'Original code · No changes needed'):'Select a line to flag a potential issue'}</span>
    ${r?'':'<button id="clear" hidden>Clear</button>'}</div>
   </div>`;
}
function wireEditor(c,r) {
  if($('toggle')) $('toggle').onclick=()=>{
    showFix=!showFix;
    $('code').innerHTML=editor(c,r); wireEditor(c,r); $('toggle').focus({preventScroll:true});
  };
  if($('checks')) $('checks').onclick=()=>{
    const list=$('checks-list');list.hidden=!list.hidden;$('checks').setAttribute('aria-expanded',String(!list.hidden));
  };
  if(r)return;
  const lines=Array.from(app.querySelectorAll('[data-line]'));
  function mark(n){
    flag=flag===n?null:n;
    for(const btn of lines){
      const active=Number(btn.dataset.line)===flag;
      btn.classList.toggle('selected',active);btn.setAttribute('aria-pressed',String(active));
      btn.querySelector('.pin').innerHTML=active?icon('flag'):'';
    }
    $('status').textContent=flag?'Line '+flag+' flagged for review':'Select a line to flag a potential issue';
    $('clear').hidden=!flag;
    $('approve').disabled=!!flag;
    $('decision-note').textContent=flag?'Clear the flag to approve.':'Choose a verdict to reveal the analysis.';
  }
  lines.forEach(btn=>btn.onclick=()=>mark(Number(btn.dataset.line)));
  $('clear').onclick=()=>{const last=flag;mark(null);lines[last-1].focus({preventScroll:true});};
}
function brief(c){
  const max=Math.max(...c.bars.map(b=>b[1]));
  return `<aside class="card report"><div class="kicker">Reported result</div>
   <div class="headline"><strong>${c.metric}</strong><span>${c.unit}</span></div>
   <div class="bars">${c.bars.map(([k,v,txt])=>`<div><span>${k}</span><div class="track"><div style="width:${v/max*100}%"></div></div><b>${txt}</b></div>`).join('')}</div>
   <div class="context"><h3>Data notes</h3><p>${c.brief}</p></div></aside>`;
}
function verdict(c,r) {
  const amount=r.cost||r.gain||r.avoided;
  return `<aside class="card verdict"><div class="badge ${r.correct?'ok':'bad'}">${icon(r.correct?'check':'cross')}${r.correct?'Correct decision':'Incorrect decision'}</div>
     <div class="contrast"><span>${c.metric}</span>${icon('next')}<b>${c.result}</b></div>
     <p>${c.change}</p>
     <div class="effect"><b>${money(amount)}</b> ${r.cost?(c.line?'loss approved':'gain missed'):r.gain?'gain unlocked':'loss avoided'}</div>
     <small>${c.proof}</small></aside>`;
}
function analysis(c) {
  return `<section class="analysis card"><div><div class="kicker">Review notes</div><h2>${c.why}</h2><p>${c.explain}</p></div>
    <div class="lab"><div class="kicker">What if?</div><label for="slider">${c.parameter}<output id="inputval" for="slider"></output></label>
    <input id="slider" type="range" min="${c.range[0]}" max="${c.range[1]}" value="${c.range[2]}" step="${c.range[3]}">
    <div id="chart"></div><div id="outputs" aria-live="polite"></div><small>${c.note}</small></div></section>`;
}
// Scale to this case's range, always including the zero-impact reference line.
function chart(c, x) {
  const [low, high, , step] = c.range;
  const values = Array.from({length: 1 + Math.round((high-low)/step)}, (_,i) => low + i * step);
  const deltas = values.map(v => c.model(v).delta);
  const min = Math.min(...deltas, 0);
  const max = Math.max(...deltas, 0);
  const sx = v => 8 + 364 * (v-low) / (high-low);
  const sy = v => 8 + 62 * (max-v) / (max-min);
  const points = values.map((v,i) => sx(v)+','+sy(deltas[i])).join(' ');
  const y = sy(c.model(x).delta);
  return `<svg viewBox="0 0 380 78" aria-hidden="true">
    <path d="M8 ${sy(0)} H372" stroke="#84988b" stroke-dasharray="4 3"/>
    <polyline points="${points}" fill="none" stroke="#246851" stroke-width="2.3"/>
    <path d="M${sx(x)} 8 V70" stroke="#87978e" stroke-width="1"/>
    <circle cx="${sx(x)}" cy="${y}" r="5" fill="#143d31" stroke="#c7f88b" stroke-width="2.5"/>
  </svg><div><span>${c.fmt(low)}</span><span>${c.id==='experiment'?'Net impact under the null':'Rollout impact'} · dashed line = $0</span><span>${c.fmt(high)}</span></div>`;
}
function update(c) {
  const x=Number($('slider').value), m=c.model(x);
  $('chart').innerHTML=chart(c,x);
  $('inputval').textContent=c.fmt(x);
  $('slider').setAttribute('aria-valuetext',c.fmt(x));
  $('outputs').innerHTML=`<div><b>${m.value}</b>${m.label}</div><div><b class="${Math.round(m.delta)<0?'red':'green'}">${money(m.exposure?-m.delta:m.delta)}</b>${m.exposure?'Expected spend':'Rollout impact'}</div>`;
}
function openCase(i, replay=false) {
  viewIndex=i; archived=replay;
  const c=queue[i], r=results[i];
  showFix=true;flag=r?.flagged??null;
  app.innerHTML=meter()+`<div class="lead"><div class="tag">${icon('git')} PR #${c.pr} <span>/</span> ${c.topic} <span>/</span> AI-generated</div>
   <h1 tabindex="-1">${c.title}</h1><p>${c.intro}</p></div>
   <div class="work"><div id="code">${editor(c,r)}</div>${r?verdict(c,r):brief(c)}</div>
   ${r ? analysis(c)+`<div class="decide"><span>You chose to ${r.approve?'approve':'request changes'}${r.pinpoint?' · Exact line found':''}</span><button class="primary" id="next">${archived?'Back to results':i===5?'See results':'Next review'} ${icon('next')}</button></div>`:
   `<div class="decide"><div><h2>Would you approve this PR?</h2><small id="decision-note">Choose a verdict to reveal the analysis.</small></div>
   <div class="actions"><button class="secondary" id="reject">${icon('flag')}Request changes</button><button class="primary" id="approve">${icon('check')}Approve</button></div></div>`}`;
  wireEditor(c,r);
  if(r) {
    $('slider').oninput=()=>update(c); update(c);
    $('next').onclick=()=>archived||results.length===6?finish():openCase(i+1);
  } else {
    const submit=yes=>{
      if(results.length!==i)return;
      results.push(evaluate(c,yes,flag)); openCase(i);
    };
    $('approve').onclick=()=>submit(true); $('reject').onclick=()=>submit(false);
  }
  focusTop(r?'.verdict':'h1',!!r);
}
function focusTop(selector, review=false) {
  const node=app.querySelector(selector);node.tabIndex=-1;node.focus({preventScroll:true});
  if(review) (innerWidth<800?node:$('code')).scrollIntoView({block:'start'});
  else window.scrollTo(0,0);
}
function finish(){
  const t=totals(results), bugs=all.filter(c=>c.line).length;
  const summary=`I got ${t.correct}/6 reviews right and flagged ${t.pinpoint}/${bugs} statistical bugs on the exact line. My simulated cost was ${money(t.cost)}. The Cost of LGTM` + (location.protocol==='https:'?' — '+location.origin+location.pathname:'');
  app.innerHTML=`<section class="lead"><div class="tag">${icon('check')}Review complete</div>
    <h1>${t.correct} of 6 decisions correct</h1>
    <p>You identified the exact line in ${t.pinpoint} of ${bugs} flawed reviews. Select a case to revisit the reasoning.</p></section>
    <div class="summary card">${[[t.cost,'Total cost'],[t.avoided,'Losses avoided'],[t.gain,'Gains unlocked']].map(([n,l])=>`<div><small>${l}</small><strong>${money(n)}</strong></div>`).join('')}</div>
    <div class="recap card">${results.map((r,i)=>`<button data-review="${i}"><span class="${r.correct?'green':'red'}">${icon(r.correct?'check':'cross')}${r.correct?'Correct':'Missed'}</span><b>${queue[i].topic}</b><span>${r.approve?'Approved':'Changes requested'}</span><strong>${r.cost?money(r.cost)+' cost':'$0 cost'}</strong>${icon('next')}</button>`).join('')}</div>
    <small>Simulated USD across separate decisions. Total cost includes losses approved and gains missed. Scenario sliders do not change the score.</small>
    <div class="decide"><span role="status" id="copied"></span><div class="actions"><button class="secondary" id="copy">${icon('copy')}Copy result</button><button class="primary" id="again">${icon('restart')}Play again</button></div></div>`;
  app.querySelectorAll('[data-review]').forEach(btn=>btn.onclick=()=>openCase(Number(btn.dataset.review),true));
  $('again').onclick=begin;
  $('copy').onclick=async()=>{
    try{await navigator.clipboard.writeText(summary);$('copied').textContent='Result copied.';}
    catch{popup('Copy your result','<p>'+escapeText(summary)+'</p>');}
  };
  focusTop('h1');
}
openCase(0);
})();
