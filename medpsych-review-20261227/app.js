(function(){
'use strict';
const DATA = window.STUDY_DATA;
if(!DATA){ document.body.innerHTML='<div style="padding:40px">数据文件没有加载。请确认 data.js 与 index.html 在同一目录。</div>'; return; }
const P = DATA.points, Q = DATA.questions, SA = DATA.short_answers;
const QMAP = Object.fromEntries(Q.map(q=>[q.uid,q]));
const PMAP = Object.fromEntries(P.map(p=>[p.id,p]));
const SAMAP = Object.fromEntries(SA.map(s=>[s.id,s]));
const qCanonByPoint = {};
Q.filter(q=>!q.dup_of).forEach(q=>{ (qCanonByPoint[q.primary] ||= []).push(q); });
const saByPoint = {};
SA.forEach(s=>s.point_ids.forEach(pid=>{ (saByPoint[pid] ||= []).push(s); }));
const qByPointAll = {};
Q.forEach(q=>{ (qByPointAll[q.primary] ||= []).push(q); });
const CORE = P.filter(p=>p.core);
const TOTAL_Q = Q.filter(q=>!q.dup_of).length;
const CH_NAME = {1:'绪论',2:'心理学基础',3:'心理发展与健康',4:'理论流派',5:'心理评估',6:'心理应激',7:'心身疾病',8:'病人心理与医患关系',9:'心理干预总论',10:'心理干预各论'};
const IMP_ORDER = {S:0,A:1,B:2,C:3,D:4};
const CH_ORDER = {1:1,2:2,3:3,4:4,5:5,6:6,7:7,8:8,9:9,10:10};
const STATUS_CLASS = {'尚未检测':'st-unknown','熟练掌握':'st-good','掌握不牢':'st-mid','蒙对':'st-guess','答错':'st-bad','不适用':'st-na'};
const STORAGE_KEY = 'medpsych-study-2026-v1';

const $ = (id, root=document)=>root.getElementById ? root.getElementById(id) : root.querySelector('#'+id);
const qs = (sel, root=document)=>root.querySelector(sel);
const cssEscape = (s)=> (window.CSS && window.CSS.escape) ? window.CSS.escape(s) : String(s).replace(/[^a-zA-Z0-9_-]/g,'\\$&');
const qsa = (sel, root=document)=>Array.from(root.querySelectorAll(sel));
const esc = (v)=>String(v==null?'':v).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const nl = (v)=>esc(v).replace(/\n/g,'<br>');
const impBadge = (imp)=>`<span class="badge imp-${esc(imp)}">${esc(imp)}</span>`;
const qaBadge = (qa, label='简答')=>{
  if(!qa || qa==='否') return `<span class="badge b-qa-muted">${label}：否</span>`;
  return `<span class="badge b-qa">${label}：${esc(qa)}</span>`;
};
const statusBadge = (st,prefix='')=>{
  if(!st) st='尚未检测';
  return `<span class="status ${STATUS_CLASS[st]||'st-unknown'}">${prefix?esc(prefix)+'：':''}${esc(st)}</span>`;
};
const chapterLabel = (ch)=>`第${ch}章 · ${CH_NAME[ch]||''}`;
const fmtNum = (n)=>Number(n||0).toLocaleString('zh-CN');

// ---------- state ----------
function emptyState(){ return {q:{}, sa:{}, tasks:{}, plan:8}; }
let state = emptyState();
try{
  const raw = localStorage.getItem(STORAGE_KEY);
  if(raw){
    const o = JSON.parse(raw);
    state = Object.assign(emptyState(), {q:o.q||{}, sa:o.sa||{}, tasks:o.tasks||{}, plan:[8,12,16].includes(o.plan)?o.plan:8});
  }
}catch(e){ state = emptyState(); }
let currentTab = 'overview';
let qDiagnostic = false;
let pointLimit = 24;
let qLimit = 20;
const revealed = new Set();
const openSA = new Set();

function save(){ try{ localStorage.setItem(STORAGE_KEY, JSON.stringify(state)); }catch(e){} }

// ---------- mastery ----------
function mcStatus(p){
  const qs = qCanonByPoint[p.id] || [];
  if(!qs.length) return '不适用';
  const res = qs.map(q=>state.q[q.uid]).filter(Boolean);
  if(!res.length) return '尚未检测';
  if(res.includes('wrong')) return '答错';
  if(res.includes('guessed')) return '蒙对';
  if(res.length===qs.length) return '熟练掌握';
  return '掌握不牢';
}
function saStatus(p){
  const sas = saByPoint[p.id] || [];
  if(!sas.length) return '不适用';
  const res = sas.map(s=>state.sa[s.id]).filter(Boolean);
  if(!res.length) return '尚未检测';
  if(res.includes('不会')) return '答错';
  if(res.includes('卡壳')) return '掌握不牢';
  if(res.length===sas.length) return '熟练掌握';
  return '掌握不牢';
}
function overallStatus(p){
  const vals = [mcStatus(p), saStatus(p)].filter(x=>x!=='不适用');
  if(!vals.length) return '尚未检测';
  if(vals.includes('答错')) return '答错';
  if(vals.includes('蒙对')) return '蒙对';
  if(vals.includes('掌握不牢')) return '掌握不牢';
  if(vals.includes('尚未检测')) return '尚未检测';
  return '熟练掌握';
}
function attemptedQCount(){ return Object.keys(state.q).filter(uid=>{const q=QMAP[uid]; return q && !q.dup_of;}).length; }
function saDoneCount(){ return Object.keys(state.sa).filter(id=>SAMAP[id]).length; }
function pointCounts(){
  const c = {'尚未检测':0,'熟练掌握':0,'掌握不牢':0,'蒙对':0,'答错':0};
  P.forEach(p=>{ c[overallStatus(p)] = (c[overallStatus(p)]||0)+1; });
  return c;
}
function priorityScore(p){
  const w = {S:5,A:4,B:2.5,C:1,D:.3}[p.imp] || 0;
  const qa = p.qa==='必背' ? 3 : p.qa==='建议' ? 1 : 0;
  const st = overallStatus(p);
  const gap = {'答错':3.2,'蒙对':2.8,'掌握不牢':2.0,'尚未检测':1.0,'熟练掌握':.05}[st] || 0;
  const recent = Math.min(p.recent||0,5)*0.45;
  const missing = p.cov===0 ? 0.5 : 0;
  const time = Math.max(0, (15-(p.time||10))/15)*0.5;
  return w + qa + gap + recent + missing + time;
}
function priorityPoints(limit=20){
  return P.filter(p=>overallStatus(p)!=='熟练掌握')
    .map(p=>({p, score:priorityScore(p)}))
    .sort((a,b)=> b.score-a.score || (a.p.rank||999)-(b.p.rank||999))
    .slice(0,limit);
}

// ---------- base UI ----------
function renderHeader(){
  const aq = attemptedQCount(), ds = saDoneCount();
  const pc = pointCounts();
  const mastered = pc['熟练掌握']||0;
  const pill = $('progressPill');
  if(pill) pill.textContent = `选择 ${aq}/${TOTAL_Q} · 简答 ${ds}/${SA.length} · 掌握 ${mastered}/${P.length}`;
  const mb = $('masteredBig');
  if(mb) mb.textContent = `${mastered} / ${P.length}`;
  const ms = $('masterySentence');
  if(ms){
    if(aq===0 && ds===0) ms.textContent = '还没有作答数据。所有知识点都按“尚未检测”处理，不编造薄弱点。';
    else ms.textContent = `已练 ${aq} 题、完成 ${ds} 张简答卡；已掌握 ${mastered} 个知识点。`;
  }
}
function renderKPI(){
  const wrap = $('kpiGrid'); if(!wrap) return;
  const pc = pointCounts();
  wrap.innerHTML = [
    ['你的预算','8–16h','目标 85+ / 按得分收益取舍'],
    ['最小知识点', String(P.length), 'S/A/B/C/D 相对排序'],
    ['期末题量','63+7+1+2','客观 70 分 · 主观 30 分'],
    ['当前掌握', `${pc['熟练掌握']||0}/${P.length}`, '以作答和简答回忆为准']
  ].map(([l,n,s])=>`<div class="kpi"><div class="l">${esc(l)}</div><div class="n">${esc(n)}</div><div class="tiny">${esc(s)}</div></div>`).join('');
}
function renderOfficialTable(){
  const el = $('officialTable'); if(!el) return;
  const rows = DATA.exam_format.official_2026.rows;
  const cols = ['章节','分数','单选','多选','简答','论述'];
  el.innerHTML = `<div class="mini-row head">${cols.map(c=>`<span>${c}</span>`).join('')}</div>` +
    rows.map(r=>`<div class="mini-row"><span>${esc(r.chapter)}</span><span>${r.points}</span><span>${r.single}</span><span>${r.multi}</span><span>${r.short}</span><span>${r.essay}</span></div>`).join('');
}
function renderPriority(el, limit){
  if(!el) return;
  const list = priorityPoints(limit);
  if(!list.length){ el.innerHTML = '<div class="empty">当前没有待复习项：要么已全部掌握，要么先做一次摸底。</div>'; return; }
  el.innerHTML = list.map((x,i)=>{
    const p=x.p, st=overallStatus(p);
    return `<div class="prio-item" data-open-point="${esc(p.id)}" role="button" tabindex="0">
      <div class="prio-rank">${String(i+1).padStart(2,'0')}</div>
      <div class="prio-main"><strong>${esc(p.name)}</strong><div class="meta">${esc(p.id)} · 第${esc(p.ch)}章 · 近三年 ${p.recent||0} · 佛脚 ${p.cov||0}题 · ${esc(p.qa)} · ${p.time}min</div></div>
      <div class="prio-right">${statusBadge(st)}<span class="tiny">${esc(p.imp)}</span></div>
    </div>`;
  }).join('');
}
function renderOverview(){
  renderHeader();
  renderKPI();
  renderOfficialTable();
  const c = pointCounts();
  $('masterySentence') && ($('masterySentence').textContent = (attemptedQCount()===0 && saDoneCount()===0)
    ? '还没有作答数据。所有知识点都按“尚未检测”处理，不编造薄弱点。'
    : `已练 ${attemptedQCount()} 题、完成 ${saDoneCount()} 张简答卡；已掌握 ${c['熟练掌握']||0} 个知识点。`);
  renderPriority($('overviewPriority'), 6);
}

// ---------- points ----------
function pointSearchText(p){
  return [p.id,p.name,p.sec,p.reason,p.qa,p.imp,(p.recent_labels||[]).join(' '),(p.exam_notes||[]).join(' '),(p.sources||[]).join(' ')].join(' ').toLowerCase();
}
function filterPoints(){
  const s = ($('pSearch')?.value||'').trim().toLowerCase();
  const ch = $('pChapter')?.value || 'all';
  const imp = $('pImp')?.value || 'all';
  const qa = $('pQa')?.value || 'all';
  const mastery = $('pMastery')?.value || 'all';
  const core = $('pCore')?.checked;
  const unc = $('pUncovered')?.checked;
  return P.filter(p=>{
    if(ch!=='all' && String(p.ch)!==ch) return false;
    if(imp!=='all' && p.imp!==imp) return false;
    if(qa!=='all' && p.qa!==qa) return false;
    if(mastery!=='all' && overallStatus(p)!==mastery) return false;
    if(core && !p.core) return false;
    if(unc && !(['S','A'].includes(p.imp) && p.cov===0)) return false;
    if(s && !pointSearchText(p).includes(s)) return false;
    return true;
  }).sort((a,b)=>(a.rank||999)-(b.rank||999));
}
function pointCard(p){
  const mc = mcStatus(p), sa = saStatus(p), ov = overallStatus(p);
  return `<article class="pcard" data-open-point="${esc(p.id)}" tabindex="0" role="button" aria-label="${esc(p.id)} ${esc(p.name)}">
    <div class="pcard-head">
      <span class="pid">${esc(p.id)}</span>${impBadge(p.imp)}${qaBadge(p.qa)}
      ${p.core?'<span class="badge b-core">核心</span>':''}
      ${(!p.core && ['S','A'].includes(p.imp) && p.cov===0)?'<span class="badge b-qa">0覆盖</span>':''}
    </div>
    <div class="pname">${esc(p.name)}</div>
    <div class="pmeta">
      <span>${esc(p.sec)}</span><span>近三年 ${p.recent||0}</span><span>佛脚 ${p.cov||0}题</span><span>${p.time}min</span><span>首轮优先级 ${p.rank||'—'}</span>
    </div>
    <div class="pstatus">${statusBadge(mc,'选择')}${statusBadge(sa,'简答')}${ov!==mc && ov!==sa ? statusBadge(ov,'综合') : ''}</div>
  </article>`;
}
function renderPoints(){
  const all = filterPoints();
  const el = $('pointGrid'); if(!el) return;
  const shown = all.slice(0, pointLimit);
  $('pCount').textContent = `筛选结果 ${all.length} / ${P.length} · 当前显示 ${shown.length}`;
  el.innerHTML = shown.length ? shown.map(pointCard).join('') : `<div class="empty">没有符合条件的知识点。试试重置筛选，或把掌握状态改回“全部”。</div>`;
  const more = $('pMore');
  if(more) more.classList.toggle('hidden', shown.length>=all.length);
}
function resetPointFilters(){
  $('pSearch').value=''; $('pChapter').value='all'; $('pImp').value='all'; $('pQa').value='all'; $('pMastery').value='all';
  $('pCore').checked=false; $('pUncovered').checked=false; pointLimit=24; renderPoints();
}

// ---------- questions ----------
function qSort(a,b){ return (CH_ORDER[a.ch]||9)-(CH_ORDER[b.ch]||9) || (a.num||0)-(b.num||0); }
function qFilterList(){
  const s = ($('qSearch')?.value||'').trim().toLowerCase();
  const ch = $('qChapter')?.value || 'all';
  const imp = $('qImp')?.value || 'all';
  const st = $('qStatus')?.value || 'all';
  const hideDup = $('qHideDup')?.checked;
  const pureSA = $('qPureSA')?.checked;
  return Q.filter(q=>{
    const p = PMAP[q.primary];
    if(hideDup && q.dup_of) return false;
    if(ch!=='all' && q.ch!==ch) return false;
    if(imp!=='all' && p && p.imp!==imp) return false;
    if(pureSA && p && !['S','A'].includes(p.imp)) return false;
    if(st!=='all'){
      if(st==='unattempted' && state.q[q.uid]) return false;
      if(st!=='unattempted' && state.q[q.uid]!==({wrong:'wrong',guessed:'guessed',correct:'correct'}[st])) return false;
    }
    if(s){
      const hay = [q.uid,q.disp,q.stem,q.options.map(o=>o[1]).join(' '),q.primary,p?.name||''].join(' ').toLowerCase();
      if(!hay.includes(s)) return false;
    }
    return true;
  }).sort(qSort);
}
function qCard(q){
  const p = PMAP[q.primary];
  const answered = !!state.q[q.uid] || revealed.has(q.uid);
  const shownAnswer = answered || revealed.has(q.uid);
  const ans = String(q.answer||'');
  const opts = (q.options||[]).map(([k,v])=>{
    const core = ans.includes(k) && shownAnswer;
    return `<li class="${core?'correct':''}">${esc(k)}. ${esc(v)}</li>`;
  }).join('');
  const primaryVisible = !qDiagnostic || answered;
  const meta = [];
  meta.push(`第${esc(q.ch)}章 第${q.num}题`);
  if(primaryVisible && p){ meta.push(`${esc(p.imp)} · ${esc(p.name)}`); }
  else if(qDiagnostic) meta.push('答案后显示主考点');
  return `<article class="qcard ${q.dup_of?'dup':''} ${qDiagnostic?'diag':''}" data-uid="${esc(q.uid)}">
    <div class="qhead"><div class="qmeta"><span class="qid">${esc(q.disp)}</span><span>${meta.join(' · ')}</span>${q.dup_of?'<span class="badge b-qa-muted">重复题</span>':''}</div>
      ${primaryVisible && p ? `<button class="badge imp-${esc(p.imp)}" data-open-point="${esc(p.id)}" type="button">${esc(p.id)}</button>` : ''}
    </div>
    <div class="qstem">${esc(q.stem)}</div>
    <ul class="qopts">${opts}</ul>
    ${q.quality?`<div class="warnbox">质量备注：${esc(q.quality)}</div>`:''}
    <div class="answer ${shownAnswer?'show':''}"><strong>答案：${esc(q.answer)}</strong>${q.dup_of?`<div class="tiny">重复题，不计分；建议练习：${esc(QMAP[q.dup_of]?.disp||q.dup_of)}</div>`:''}</div>
    <div class="qactions">
      <button class="btn btn-small btn-answer" data-show-answer="${esc(q.uid)}" type="button">${shownAnswer?'收起答案':'显示答案'}</button>
      ${q.dup_of?'<span class="tiny">重复题｜不参与掌握状态</span>':`<button class="btn btn-mark ${state.q[q.uid]==='correct'?'active correct':''}" data-mark="${esc(q.uid)}" data-status="correct" type="button">答对</button>
        <button class="btn btn-mark ${state.q[q.uid]==='guessed'?'active guessed':''}" data-mark="${esc(q.uid)}" data-status="guessed" type="button">蒙对</button>
        <button class="btn btn-mark ${state.q[q.uid]==='wrong'?'active wrong':''}" data-mark="${esc(q.uid)}" data-status="wrong" type="button">答错</button>`}
      ${state.q[q.uid]?statusBadge(state.q[q.uid]==='correct'?'熟练掌握':state.q[q.uid]==='guessed'?'蒙对':'答错'):''}
    </div>
  </article>`;
}
function renderQuestions(){
  const el = $('questionList'); if(!el) return;
  const filters = $('qFilters'), banner = $('diagBanner');
  if(filters) filters.classList.toggle('hidden', qDiagnostic);
  if(banner) banner.classList.toggle('hidden', !qDiagnostic);
  if(qDiagnostic){
    const ids = DATA.diagnostic_ids.filter(id=>QMAP[id]);
    const list = ids.map(id=>QMAP[id]);
    const done = ids.filter(id=>state.q[id]).length;
    $('diagProgress').textContent = `已做 ${done}/30 · 正确 ${ids.filter(id=>state.q[id]==='correct').length} · 蒙对 ${ids.filter(id=>state.q[id]==='guessed').length} · 答错 ${ids.filter(id=>state.q[id]==='wrong').length}`;
    $('qCount').textContent = '摸底模式：只显示 30 道诊断题；作答后才会显示主考点。';
    el.innerHTML = list.map(qCard).join('');
    $('qMore').classList.add('hidden');
    return;
  }
  const all = qFilterList();
  const shown = all.slice(0,qLimit);
  $('qCount').textContent = `筛选结果 ${all.length} / ${Q.length} ${qDiagnostic?'':`(去重后 ${TOTAL_Q} 题)`} · 当前显示 ${shown.length}`;
  el.innerHTML = shown.length ? shown.map(qCard).join('') : '<div class="empty">没有符合条件的题目。可以重置筛选，或取消“隐藏重复题”。</div>';
  $('qMore').classList.toggle('hidden', shown.length>=all.length);
}
function resetQuestionFilters(){
  $('qSearch').value=''; $('qChapter').value='all'; $('qImp').value='all'; $('qStatus').value='all'; $('qHideDup').checked=true; $('qPureSA').checked=false; qLimit=20; qDiagnostic=false; renderQuestions();
}
function startDiag(){
  qDiagnostic = true; qLimit = 30; closeModal(); showTab('questions');
}

// ---------- short answers ----------
function renderShort(){
  const el = $('saList'); if(!el) return;
  const tier = $('saTier')?.value || 'all';
  let list = SA.slice();
  if(tier==='必背'||tier==='建议') list = list.filter(s=>s.tier===tier);
  if(tier==='untested') list = list.filter(s=>!state.sa[s.id]);
  $('saCount').textContent = `显示 ${list.length} / ${SA.length} 张 · 先独立回忆再看参考答案`;
  el.innerHTML = list.length ? list.map(s=>{
    const open = openSA.has(s.id);
    const cur = state.sa[s.id];
    return `<article class="sa-card" data-sa-card="${esc(s.id)}" id="sa-${esc(s.id)}">
      <div class="sa-head"><div><span class="pid">${esc(s.id)}</span> <span class="badge ${s.tier==='必背'?'b-qa':'b-qa-muted'}">${esc(s.tier)}</span></div>
      <div>${statusBadge(cur==='熟练'?'熟练掌握':cur==='卡壳'?'掌握不牢':cur==='不会'?'答错':'尚未检测')}</div></div>
      <div class="sa-title">${esc(s.title)}</div>
      <div class="sa-prompt">${nl(s.prompt)}</div>
      <div class="sa-meta"><strong>定位：</strong>${esc(s.official)} · <strong>记录：</strong>${esc(s.frequency)}</div>
      <div class="sa-answer ${open?'show':''}">${nl(s.answer)}</div>
      <div class="sa-actions">
        <button class="btn btn-small btn-answer" data-show-sa="${esc(s.id)}" type="button">${open?'收起参考答案':'显示参考答案'}</button>
        <button class="btn btn-mark ${cur==='熟练'?'active correct':''}" data-rate-sa="${esc(s.id)}" data-rate="熟练" type="button">熟练</button>
        <button class="btn btn-mark ${cur==='卡壳'?'active guessed':''}" data-rate-sa="${esc(s.id)}" data-rate="卡壳" type="button">卡壳</button>
        <button class="btn btn-mark ${cur==='不会'?'active wrong':''}" data-rate-sa="${esc(s.id)}" data-rate="不会" type="button">不会</button>
      </div>
    </article>`;
  }).join('') : '<div class="empty">没有符合条件的简答卡。</div>';
}

// ---------- plan ----------
function currentTasks(){
  const plan = state.plan||8;
  const out = [];
  DATA.study_plan.base.forEach(t=>out.push({...t, key:`base-${t.order}`, minutes:t.minutes[`${plan}h`], group:`${plan}h基座`}));
  if(plan>=12) DATA.study_plan.add12.forEach(t=>out.push({...t, key:`a12-${t.order}`, minutes:t.minutes, group:'12h加餐'}));
  if(plan>=16) DATA.study_plan.add16.forEach(t=>out.push({...t, key:`a16-${t.order}`, minutes:t.minutes, group:'16h加餐'}));
  return out;
}
function renderPlan(){
  if(!state.plan) state.plan=8;
  qsa('.btn-plan').forEach(b=>b.classList.toggle('active', Number(b.dataset.plan)===Number(state.plan)));
  const tasks = currentTasks();
  const total = tasks.reduce((s,t)=>s+Number(t.minutes||0),0);
  $('planTotal').textContent = `静态任务合计 ${total} 分钟 = ${(total/60).toFixed(1)} 小时 · 先大题，后刷题`;
  renderPriority($('planPriority'), 12);
  let html='', group='';
  tasks.forEach(t=>{
    if(t.group!==group){ group=t.group; html+=`<div class="task-plan-label">${esc(group)}</div>`; }
    const done = !!state.tasks[t.key];
    html+=`<div class="task ${done?'done':''}">
      <input type="checkbox" class="task-check" data-task="${esc(t.key)}" ${done?'checked':''} aria-label="完成任务 ${esc(t.title)}">
      <div><div class="task-title">${t.order}. ${esc(t.title)}</div><div class="task-content">${esc(t.content)}</div><div class="tiny">完成标准：${esc(t.deliverable)}</div></div>
      <div class="task-min">${t.minutes} min</div>
    </div>`;
  });
  $('taskList').innerHTML=html;
}

// ---------- data ----------
function renderData(){
  const gaps = $('gapList'); if(gaps){
    gaps.innerHTML = DATA.data_gaps.map(g=>`<div class="gap"><div class="gap-id">${esc(g.id)}</div><div>${esc(g.desc)}</div></div>`).join('');
  }
  const src = $('sourceList'); if(src){
    src.innerHTML = DATA.sources.map(s=>`<div class="gap"><div class="gap-id">•</div><div><strong>${esc(s.name)}</strong><br><span class="tiny">用途：${esc(s.use)}<br>限制：${esc(s.limitation)}</span></div></div>`).join('');
  }
  const sum = $('dataSummary'); if(sum){
    const pc = pointCounts();
    const aq = attemptedQCount();
    const wrong = Object.values(state.q).filter(x=>x==='wrong').length;
    const guessed = Object.values(state.q).filter(x=>x==='guessed').length;
    const correct = Object.values(state.q).filter(x=>x==='correct').length;
    sum.innerHTML = `<div class="kpi-grid" style="margin:0">
      <div class="kpi"><div class="l">已作答题</div><div class="n">${aq}/${TOTAL_Q}</div><div class="tiny">答对 ${correct} · 蒙对 ${guessed} · 答错 ${wrong}</div></div>
      <div class="kpi"><div class="l">简答卡已检测</div><div class="n">${saDoneCount()}/${SA.length}</div><div class="tiny">熟练/卡壳/不会 分别记录</div></div>
      <div class="kpi"><div class="l">已掌握</div><div class="n">${pc['熟练掌握']||0}/${P.length}</div><div class="tiny">掌握不牢 ${pc['掌握不牢']||0} · 蒙对 ${pc['蒙对']||0} · 答错 ${pc['答错']||0}</div></div>
      <div class="kpi"><div class="l">尚未检测</div><div class="n">${pc['尚未检测']||0}</div><div class="tiny">不是薄弱，是“没有数据”</div></div>
    </div>`;
  }
}

// ---------- modal ----------
function openModal(eyebrow,title,body){
  $('modalEyebrow').textContent=eyebrow||'';
  $('modalTitle').textContent=title||'';
  $('modalBody').innerHTML=body||'';
  $('modal').classList.remove('hidden');
  document.body.style.overflow='hidden';
}
function closeModal(){
  $('modal').classList.add('hidden');
  document.body.style.overflow='';
}
function openPoint(pid){
  const p=PMAP[pid]; if(!p) return;
  const mc=mcStatus(p), sa=saStatus(p), ov=overallStatus(p);
  const recent=(p.recent_labels||[]).length?`<p>${p.recent_labels.map(esc).join('；')}</p>`:'<p class="muted">近三年没有可核实记录。</p>';
  const older=(p.exam_notes||[]).length?`<ul>${p.exam_notes.map(x=>`<li>${esc(x)}</li>`).join('')}</ul>`:'';
  const sources=(p.sources||[]).length?`<ul>${p.sources.map(x=>`<li>${esc(x)}</li>`).join('')}</ul>`:'';
  const qids=(p.qids||[]).map(id=>QMAP[id]).filter(Boolean);
  const qbuttons=qids.length?qids.slice(0,10).map(q=>`<button class="rel-q" data-jump-q="${esc(q.uid)}" type="button">${esc(q.disp)} · ${esc(q.stem.slice(0,42))}${q.stem.length>42?'…':''}</button>`).join(''):'<p class="muted">佛脚主映射 0 题。</p>';
  const saIds=(p.sa_ids||[]).map(id=>SAMAP[id]).filter(Boolean);
  const saButtons=saIds.length?saIds.map(s=>`<button class="rel-q" data-jump-sa="${esc(s.id)}" type="button">${esc(s.id)} · ${esc(s.title)}</button>`).join(''):'';
  openModal(p.id, p.name, `
    <div class="point-detail-badges">${impBadge(p.imp)}${qaBadge(p.qa)}${p.core?'<span class="badge b-core">核心 55</span>':''}${(!p.core&&['S','A'].includes(p.imp)&&p.cov===0)?'<span class="badge b-qa">佛脚 0 覆盖</span>':''}</div>
    <dl class="kv">
      <dt>章节</dt><dd>${esc(p.sec)}</dd>
      <dt>大纲要求</dt><dd>${esc(p.level)}</dd>
      <dt>我的状态</dt><dd>${statusBadge(mc,'选择')} ${statusBadge(sa,'简答')} ${statusBadge(ov,'综合')}</dd>
      <dt>近三年</dt><dd>${p.recent||0} 组 · ${p.recent_labels.map(esc).join('、')||'—'}</dd>
      <dt>佛脚</dt><dd>${p.cov||0} 题（去重后主映射）</dd>
      <dt>首轮估计</dt><dd>${p.time} 分钟 · 优先级 ${p.rank||'—'}</dd>
    </dl>
    <h3>为什么是这个评级</h3><p>${nl(p.reason)}</p>
    <h3>近三年可核实记录</h3>${recent}
    ${older?`<h3>更早/补充记录</h3>${older}`:''}
    ${sources?`<h3>资料出处</h3>${sources}`:''}
    <h3>佛脚关联题</h3><div class="rel-questions">${qbuttons}</div>
    ${saButtons?`<h3>简答卡</h3><div class="rel-questions">${saButtons}</div>`:''}
    ${p.quality_note?`<div class="warnbox">备注：${esc(p.quality_note)}</div>`:''}
  `);
}

// ---------- jumps ----------
function jumpToQuestion(uid){
  const q=QMAP[uid]; if(!q) return;
  closeModal();
  qDiagnostic=false;
  $('qSearch').value=q.disp;
  $('qChapter').value='all'; $('qImp').value='all'; $('qStatus').value='all';
  $('qHideDup').checked=false; $('qPureSA').checked=false;
  qLimit=20;
  showTab('questions');
  // search may produce one; mark the card visually after render
  requestAnimationFrame(()=>{
    const c=document.querySelector(`.qcard[data-uid="${cssEscape(uid)}"]`);
    if(c && c.scrollIntoView) c.scrollIntoView({behavior:'smooth',block:'center'});
  });
}
function jumpToSA(id){
  const s=SAMAP[id]; if(!s) return;
  closeModal();
  qDiagnostic=false;
  $('saTier').value='all'; openSA.add(id);
  showTab('short');
  renderShort();
  requestAnimationFrame(()=>{ const e=document.getElementById('sa-'+id); if(e && e.scrollIntoView) e.scrollIntoView({behavior:'smooth',block:'center'}); });
}

// ---------- events ----------
function showTab(name){
  currentTab=name;
  qsa('.tab').forEach(b=>b.classList.toggle('active', b.dataset.tab===name));
  qsa('.tab-panel').forEach(p=>p.classList.toggle('active', p.id==='tab-'+name));
  if(name!=='questions' && qDiagnostic){ /* keep diag mode if user leaves? yes, banner shows on return */ }
  if(name==='overview') renderOverview();
  else if(name==='points') renderPoints();
  else if(name==='questions') renderQuestions();
  else if(name==='short') renderShort();
  else if(name==='plan') renderPlan();
  else if(name==='data') renderData();
  window.scrollTo(0,0);
}
function markQuestion(uid,status){
  const q=QMAP[uid]; if(!q) return;
  if(q.dup_of){ showToast('重复题不计分，建议跳过'); return; }
  if(state.q[uid]===status) delete state.q[uid]; else state.q[uid]=status;
  revealed.add(uid);
  save();
  renderHeader();
  if(currentTab==='questions') renderQuestions();
  if(currentTab==='overview') renderOverview();
  if(currentTab==='plan') renderPlan();
  if(currentTab==='data') renderData();
  if(currentTab==='points') renderPoints();
  if(qDiagnostic){
    const ids=DATA.diagnostic_ids;
    const done=ids.filter(id=>state.q[id]).length;
    if(done===30) showToast('30 道摸底完成，可以回总览看动态优先级。');
  }
}
function markSA(id,rate){
  if(!SAMAP[id]) return;
  if(state.sa[id]===rate) delete state.sa[id]; else state.sa[id]=rate;
  if(state.sa[id]) openSA.add(id);
  save();
  renderHeader();
  if(currentTab==='short') renderShort();
  if(currentTab==='overview') renderOverview();
  if(currentTab==='plan') renderPlan();
  if(currentTab==='data') renderData();
  if(currentTab==='points') renderPoints();
}
function toggleQAnswer(uid){
  if(revealed.has(uid)) revealed.delete(uid); else revealed.add(uid);
  if(currentTab==='questions') renderQuestions();
}
function toggleSAAnswer(id){
  if(openSA.has(id)) openSA.delete(id); else openSA.add(id);
  if(currentTab==='short') renderShort();
}
let toastTimer = null;

function showToast(msg){
  const t=$('toast'); if(!t) return;
  t.textContent=msg; t.classList.remove('hidden');
  clearTimeout(toastTimer);
  toastTimer=setTimeout(()=>t.classList.add('hidden'),2400);
}
function renderAll(){
  renderHeader(); renderOverview(); renderPoints(); renderQuestions(); renderShort(); renderPlan(); renderData();
}
function exportState(){
  const payload={version:1, exportedAt:new Date().toISOString(), source:'医学心理学互动复习台', q:state.q, sa:state.sa, tasks:state.tasks, plan:state.plan};
  const blob=new Blob([JSON.stringify(payload,null,2)],{type:'application/json'});
  const a=document.createElement('a'); a.href=URL.createObjectURL(blob);
  const d=new Date(); const pad=n=>String(n).padStart(2,'0');
  a.download=`医学心理学_复习记录_${d.getFullYear()}${pad(d.getMonth()+1)}${pad(d.getDate())}.json`;
  document.body.appendChild(a); a.click(); a.remove();
  setTimeout(()=>URL.revokeObjectURL(a.href),1000);
  showToast('已导出当前记录');
}
function importState(file){
  if(!file) return;
  const reader=new FileReader();
  reader.onload=()=>{
    try{
      const o=JSON.parse(reader.result);
      if(!o || typeof o!=='object') throw new Error('格式错误');
      state=Object.assign(emptyState(), {q:(o.q||{}), sa:(o.sa||{}), tasks:(o.tasks||{}), plan:[8,12,16].includes(Number(o.plan))?Number(o.plan):8});
      save(); revealed.clear(); openSA.clear(); renderAll(); showTab(currentTab); showToast('记录已导入');
    }catch(e){ showToast('导入失败：请选择本工具导出的 JSON 文件'); }
    const files=[$('importFile'),$('importFile2')]; files.forEach(f=>{ if(f) f.value=''; });
  };
  reader.readAsText(file,'utf-8');
}
function resetState(){
  if(!confirm('清空本机上的全部作答记录？题库和知识点不会被改变。')) return;
  state=emptyState(); save(); revealed.clear(); openSA.clear(); renderAll(); showTab('overview'); showToast('已清空本机记录');
}


function normalizeQRef(body){
  let b=body.replace(/^佛脚[\s\-—]*/,'').replace(/[。.]+$/,'').replace(/\s+/g,'');
  b=b.replace(/^4[\/、-]9[\/、-]10-/,'4、9、10-');
  b=b.replace(/^佛脚/,'');
  return b;
}
function parseBatchText(text){
  const parts=text.split(/[;；\n]+|[,，]/).map(s=>s.trim()).filter(Boolean);
  const updates=[], errors=[];
  for(const seg of parts){
    const m=seg.match(/(蒙对|答错|答对|正确|错误|不会|卡壳|熟练|清除|错|对)\s*[。.]?$/);
    if(!m){ errors.push(seg); continue; }
    const rawStatus=m[1], body=seg.slice(0,m.index).trim();
    const isSA=/SA-\d+/i.test(body) || /简答|大题/.test(body);
    if(isSA){
      let sm=body.match(/SA-(\d+)/i);
      if(!sm){ const nm=body.match(/(\d{1,2})/); if(nm) sm=['SA-'+nm[1]]; }
      if(!sm){ errors.push(seg); continue; }
      const id='SA-'+String(parseInt(sm[1],10)).padStart(2,'0');
      let rate = ['不会','错误','错','答错'].includes(rawStatus) ? '不会'
        : ['蒙对','卡壳'].includes(rawStatus) ? '卡壳'
        : ['熟练','正确','对','答对'].includes(rawStatus) ? '熟练' : 'clear';
      if(rawStatus==='清除') rate='clear';
      if(!SAMAP[id]){ errors.push(seg); continue; }
      updates.push({kind:'sa',id,status:rate,raw:seg});
    } else {
      const b=normalizeQRef(body);
      const q=QMAP[b];
      if(!q){ errors.push(seg); continue; }
      let status = rawStatus==='蒙对' ? 'guessed'
        : ['错','答错','错误','不会'].includes(rawStatus) ? 'wrong'
        : ['对','答对','正确'].includes(rawStatus) ? 'correct'
        : 'clear';
      if(rawStatus==='清除') status='clear';
      updates.push({kind:'q',id:q.dup_of||q.uid,status,raw:seg});
    }
  }
  return {updates,errors};
}
function applyBatch(){
  const text=$('batchInput')?.value||'';
  const {updates,errors}=parseBatchText(text);
  let nq=0,nsa=0;
  updates.forEach(u=>{
    if(u.kind==='q'){
      if(u.status==='clear') delete state.q[u.id]; else { state.q[u.id]=u.status; revealed.add(u.id); }
      nq++;
    }else{
      if(u.status==='clear') delete state.sa[u.id]; else { state.sa[u.id]=u.status; openSA.add(u.id); }
      nsa++;
    }
  });
  if(nq||nsa){
    save(); renderHeader();
    if(currentTab==='data') renderData();
    if(currentTab==='questions') renderQuestions();
    if(currentTab==='points') renderPoints();
    if(currentTab==='short') renderShort();
    if(currentTab==='overview') renderOverview();
    if(currentTab==='plan') renderPlan();
    showToast(`已更新 ${nq} 道选择题、${nsa} 张简答卡`);
  }
  const el=$('batchResult');
  if(el) el.textContent=`识别 ${updates.length} 条：选择 ${nq}、简答 ${nsa}${errors.length?`；未识别 ${errors.length} 条`:'；全部成功'}`;
  if(errors.length) console.warn('未识别片段', errors);
}

// delegated clicks
document.addEventListener('click', (e)=>{
  const tab=e.target.closest('[data-tab]');
  if(tab){ showTab(tab.dataset.tab); return; }
  const planBtn=e.target.closest('[data-plan]');
  if(planBtn){ state.plan=Number(planBtn.dataset.plan); save(); renderPlan(); return; }
  const showQ=e.target.closest('[data-show-answer]');
  if(showQ){ toggleQAnswer(showQ.dataset.showAnswer); return; }
  const markQ=e.target.closest('[data-mark]');
  if(markQ){ markQuestion(markQ.dataset.mark, markQ.dataset.status); return; }
  const showSA=e.target.closest('[data-show-sa]');
  if(showSA){ toggleSAAnswer(showSA.dataset.showSa); return; }
  const rateSA=e.target.closest('[data-rate-sa]');
  if(rateSA){ markSA(rateSA.dataset.rateSa, rateSA.dataset.rate); return; }
  const jq=e.target.closest('[data-jump-q]');
  if(jq){
    // if answer is not open, don't treat as jump? this element exists only in modal
    jumpToQuestion(jq.dataset.jumpQ); return;
  }
  const jsa=e.target.closest('[data-jump-sa]');
  if(jsa){ jumpToSA(jsa.dataset.jumpSa); return; }
  const open=e.target.closest('[data-open-point]');
  if(open){ openPoint(open.dataset.openPoint); return; }
  const fw=e.target.closest('.framework');
  if(fw){ jumpToSA(fw.dataset.sa); return; }
  if(e.target.closest('#modalClose') || e.target.closest('[data-close]')){ closeModal(); return; }
  if(e.target.closest('#startDiagBtn')){ startDiag(); return; }
  if(e.target.closest('#diagExit')){ qDiagnostic=false; qLimit=20; renderQuestions(); return; }
  if(e.target.closest('#goPointsBtn')){ showTab('points'); return; }
  if(e.target.closest('#goPlanBtn')){ showTab('plan'); return; }
  if(e.target.closest('#pReset')){ resetPointFilters(); return; }
  if(e.target.closest('#qReset')){ resetQuestionFilters(); return; }
  if(e.target.closest('#pMore')){ pointLimit+=24; renderPoints(); return; }
  if(e.target.closest('#qMore')){ qLimit+=20; renderQuestions(); return; }
  if(e.target.closest('#batchApply')){ applyBatch(); return; }
  if(e.target.closest('#batchClear')){ const b=$('batchInput'); if(b) b.value=''; const r=$('batchResult'); if(r) r.textContent=''; return; }
  if(e.target.closest('#exportBtn') || e.target.closest('#exportBtn2')){ exportState(); return; }
  if(e.target.closest('#resetBtn')){ resetState(); return; }
});

// form/filter events
['pSearch','pChapter','pImp','pQa','pMastery','pCore','pUncovered'].forEach(id=>{
  const el=$(id); if(!el) return;
  el.addEventListener('input',()=>{ pointLimit=24; renderPoints(); });
  el.addEventListener('change',()=>{ pointLimit=24; renderPoints(); });
});
['qSearch','qChapter','qImp','qStatus','qHideDup','qPureSA'].forEach(id=>{
  const el=$(id); if(!el) return;
  el.addEventListener('input',()=>{ qLimit=20; renderQuestions(); });
  el.addEventListener('change',()=>{ qLimit=20; renderQuestions(); });
});
['saTier'].forEach(id=>{
  const el=$(id); if(el) el.addEventListener('change',renderShort);
});
document.addEventListener('change',(e)=>{
  const c=e.target.closest('.task-check');
  if(c){ if(c.checked) state.tasks[c.dataset.task]=true; else delete state.tasks[c.dataset.task]; save(); renderPlan(); }
  const file=e.target.closest('#importFile,#importFile2');
  if(file) importState(file.files[0]);
});
document.addEventListener('keydown',(e)=>{
  if(e.key==='Escape') closeModal();
  if((e.key==='Enter'||e.key===' ') && e.target.matches && e.target.matches('[data-open-point][tabindex]')){
    e.preventDefault(); openPoint(e.target.dataset.openPoint);
  }
});
document.addEventListener('click',(e)=>{
  if(e.target.closest('#modalClose')) closeModal();
  if(e.target.id==='modal') closeModal();
});
// no accidental heading click
$('modal').addEventListener('click',(e)=>{ if(e.target.dataset.close) closeModal(); });

// init
renderAll();
showTab('overview');
window.addEventListener('beforeunload', save);
})();
