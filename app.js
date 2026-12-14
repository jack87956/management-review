"use strict";
const main = document.querySelector("main");
const key = "zhixi.management.v1";
const types = ["单选题","判断题"];
const SETS = [
 {id:1, tag:"00", name:"绪论", sub:"中国古代管理思想与西方管理理论演进"},
 {id:2, tag:"01", name:"第一篇 · 总论", sub:"管理概念、职能、原理、时代背景与经典学派"},
 {id:3, tag:"02", name:"第二篇 · 决策", sub:"决策过程与类型、环境分析、计划编制与目标管理"},
 {id:4, tag:"03", name:"第三篇 · 组织", sub:"组织设计、组织结构、人员配备与组织文化"},
 {id:5, tag:"04", name:"第四篇 · 领导", sub:"领导理论、权力来源、激励理论、沟通与冲突管理"},
 {id:6, tag:"05", name:"第五篇 · 控制", sub:"控制主体与客体、控制原则、进程、标准与质量控制"},
 {id:7, tag:"06", name:"第六篇 · 创新", sub:"管理创新分类、战略创新、组织学习与环境创新"}
];
const setMap = Object.fromEntries(SETS.map(s=>[s.id,s]));
const modeTitles = {order:"顺序练习",random:"随机练习",wrong:"错题重练",saved:"收藏练习",exam:"模拟测试"};
const icons = {
 book:'<path d="M3 5q4-2 9 1 5-3 9-1v14q-4-2-9 1-5-3-9-1zM12 6v14"/>',
 layers:'<path d="m3 8 9-5 9 5-9 5zM3 12l9 5 9-5M3 16l9 5 9-5"/>',
 list:'<path d="M9 6h12M9 12h12M9 18h12M3 6h1M3 12h1M3 18h1"/>',
 shuffle:'<path d="M3 6h3c4 0 8 12 12 12h3m-3-3 3 3-3 3M3 18h3c1.5 0 3-2 4-4m4-5c2-3 3-3 7-3m-3-3 3 3-3 3"/>',
 clock:'<circle cx="12" cy="12" r="8"/><path d="M12 7v5l3 2"/>',
 error:'<path d="M5 4h14v16H5zM8 4v16m3-11 5 5m0-5-5 5"/>',
 star:'<path d="m12 3 2.8 5.7 6.2.9-4.5 4.4 1.1 6.2-5.6-3-5.6 3 1.1-6.2L3 9.6l6.2-.9z"/>',
 arrow:'<path d="M4 12h15m-6-6 6 6-6 6"/>',right:'<path d="m9 6 6 6-6 6"/>',
 check:'<circle cx="12" cy="12" r="9"/><path d="m8 12 3 3 5-6"/>',chart:'<path d="M4 19h16M6 15v-4m5 4V6m5 9V9"/>',
 pen:'<path d="m4 16 12-12 4 4L8 20l-5 1zM14 6l4 4"/>'
};
const ico = name => '<svg class="ico" aria-hidden="true" viewBox="0 0 24 24">'+icons[name]+'</svg>';
const esc = v => String(v ?? "").replace(/[&<>"']/g,ch=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[ch]));
const pad = n => String(n).padStart(2,"0");
const paper = n => setMap[n]?.name || ("第 "+pad(n)+" 篇");
const source = q => "马工程《管理学》总复习 · "+q.section+" · 第 "+q.page+" 页 · "+q.no;
const statusBadge = q => {
 if(q.status==="原答案勘误") return '<span class="status-badge badge-errata">原答案勘误</span>';
 if(q.status==="原题补全"||q.status==="严谨性说明") return '<span class="status-badge badge-note">'+esc(q.status)+'</span>';
 return '';
};
const renderExp = q => {
 const parts=[];
 if(q.errata) parts.push('<p class="exp-errata"><strong>勘误说明：</strong>'+esc(q.errata)+'</p>');
 if(q.explanation) parts.push('<p><strong>考点解析：</strong>'+esc(q.explanation)+'</p>');
 return parts.length ? '<div class="exp-block">'+parts.join("")+'</div>' : '';
};
const initial = () => ({version:2,records:{}, stars:{}, practice:null, exam:null, reports:[]});
let db=[], byId={}, state=initial(), route="", params=new URLSearchParams(), filterSet="", filterType="", noteTimer;
function readStore(){
 try {
  const v=JSON.parse(localStorage.getItem(key)||"null");
  if(!v?.records||!v.stars||!Array.isArray(v.reports))return initial();
  return {...initial(),...v};
 }
 catch {return initial();}
}
function persist(){
 try {localStorage.setItem(key,JSON.stringify(state));}
 catch {document.querySelector(".device").classList.add("fail");notify("浏览器存储不可用，本次记录仅在当前页面保留。");}
}
function notify(msg){const n=document.querySelector("#notice");n.textContent=msg;clearTimeout(noteTimer);noteTimer=setTimeout(()=>n.textContent="",4000);}
function ask(title,msg,label,action){
 const d=document.querySelector("dialog");
 document.querySelector("#dialog-title").textContent=title;document.querySelector("#dialog-msg").textContent=msg;
 document.querySelector("#confirm-ok").textContent=label;d.returnValue="";
 d.onclose=()=>{if(d.returnValue==="yes")action();};d.showModal();
}
function go(path){if(location.hash==="#"+path)render();else location.hash=path;}
function routeChange(){
 const [next,search=""]=(location.hash.slice(1)||"home").split("?");
 route=next;params=new URLSearchParams(search);filterSet=params.get("set")||"";filterType=params.get("type")||"";
 render();window.scrollTo(0,0);main.focus({preventScroll:true});
}
function shell(title,body){return '<section class="screen"><a class="trail" href="#home">‹ 学习总览</a><div class="panel"><h1>'+title+'</h1>'+body+'</div></section>';}
function btn(action,label,cl="",extra=""){return '<button type="button" data-act="'+action+'" class="'+cl+'" '+extra+'>'+label+'</button>';}
function opt(value,label,current){return '<option value="'+esc(value)+'"'+(String(value)===String(current)?" selected":"")+'>'+esc(label)+'</option>';}
function setOptions(value){return SETS.map(s=>opt(s.id,s.name,value)).join("");}
function record(q,ans){
 if(!full(q,ans))return;
 const ok=grade(q,ans), old=state.records[q.id]||{tries:0,hits:0,misses:0};
 old.tries++;if(ok===true)old.hits++;if(ok===false)old.misses++;
 old.last=ans||[];if(ok===false)old.wrong=true;state.records[q.id]=old;
}
function grade(q,ans=[]){
 if(q.review)return null;
 if(!ans?.length)return false;
 if(q.type==="判断题")return q.options[ans[0]]===q.key;
 return [...ans].sort().join("")===q.key;
}
function full(q,ans){return Boolean(ans?.length);}
function correctLabels(q){return q.type==="判断题"?Object.keys(q.options).filter(k=>q.options[k]===q.key):q.key.split("");}
function readable(q,ans){
 if(!ans?.some(v=>String(v).trim()))return "未作答";
 return ans.map(k=>k+"．"+q.options[k]).join("　");
}
function correctText(q){return readable(q,correctLabels(q));}
const statusLabels={correct:"正确",incorrect:"错误",unanswered:"未答",pending:"待核对",done:"已作答",draft:"未提交"};
function resultStatus(q,ans){
 if(!full(q,ans))return "unanswered";
 if(q.review)return "pending";
 return grade(q,ans)?"correct":"incorrect";
}
function totals(){return Object.values(state.records).reduce((a,v)=>({hits:a.hits+v.hits,misses:a.misses+v.misses}),{hits:0,misses:0});}
function stat(icon,label,num,unit){return '<div class="stat"><span class="statlabel">'+ico(icon)+label+'</span><strong>'+num+'</strong><small>'+unit+'</small></div>';}
function modeCard(href,icon,title,desc,cl){return '<a class="mode" href="#'+href+'"><span class="tileicon '+cl+'">'+ico(icon)+'</span><span class="arrow">'+ico("right")+'</span><h3>'+title+'</h3><small>'+desc+'</small></a>';}
function home(){
 const t=totals(), done=Object.keys(state.records).length, wrong=Object.values(state.records).filter(v=>v.wrong).length;
 const cards=modeCard("train","book","进入练习","选择顺序或随机，按 7 篇章节与题型筛选","")+modeCard("wrong","error","错题重练","收录所有错题，做对后仍保留强化","t3");
 const active=state.practice;
 const heroAction='<a class="btn primary" href="'+(active?'#practice':'#train')+'">'+ico("pen")+(active?'继续练习':'开始练习')+' '+ico("arrow")+'</a>';
 return '<section class="hero"><div class="eyebrow">'+ico("book")+'马工程期末总复习 · 精讲版</div><h1>管理学</h1><p class="meta">7 篇章节题库　/　'+db.length+' 道精题　/　2 种题型</p><div class="buttons">'+heroAction+'<a class="btn" href="#exam">'+ico("clock")+(state.exam?"继续测试":"模拟测试")+'</a></div></section><section class="stats" aria-label="学习统计">'+stat("layers","题库总量",db.length,"题")+stat("check","已练题目",done,"题")+stat("chart","累计正确率",t.hits+t.misses?Math.round(100*t.hits/(t.hits+t.misses)):"—",t.hits+t.misses?"%":"")+stat("error","待练错题",wrong,"题")+'</section><div class="sectionhead"><h2>练习方式</h2></div><div class="modes">'+cards+'</div>';
}
function pool(){
 const list=db.filter(q=>(!filterSet||q.set===+filterSet)&&(!filterType||q.type===filterType)&&(route!=="wrong"||state.records[q.id]?.wrong)&&(route!=="saved"||state.stars[q.id]));
 if(route==="wrong")list.sort((a,b)=>(state.records[b.id].misses||0)-(state.records[a.id].misses||0));
 return list;
}
function filters(){return '<div class="filters"><label>章节分组<select id="set">'+opt("","全部章节",filterSet)+setOptions(filterSet)+'</select></label><label>题型<select id="type">'+opt("","全部题型",filterType)+types.map(t=>opt(t,t,filterType)).join("")+'</select></label></div>';}
function trainView(){
 const list=pool(), random=params.get("mode")==="random";
 const setup='<div class="practice-setup"><div class="mode-switch" role="group" aria-label="练习方式">'+btn("mode",ico("list")+"顺序练习","mode-opt"+(random?"":" chosen"),'data-mode="order" aria-pressed="'+!random+'"')+btn("mode",ico("shuffle")+"随机练习","mode-opt"+(random?" chosen":""),'data-mode="random" aria-pressed="'+random+'"')+'</div>'+btn("start",ico("pen")+"开始练习 "+ico("arrow"),"primary start-btn")+'</div>';
 return shell("练习设置",'<p class="muted">按原书 7 篇章节与题型自由筛选；已补全所有「承上」题干前提，随机刷题每题均可独立作答。</p>'+filters()+'<div class="subhead" style="margin-top:16px"><span class="muted">当前筛选：共 '+list.length+' 题</span></div>'+setup);
}
function renderOptionsBlock(q, userAns, showUserPicked=false){
 const correct=correctLabels(q);
 return '<div class="q-options">'+Object.entries(q.options).map(([k,v])=>{
  const isCorrect=correct.includes(k);
  const isPicked=showUserPicked && userAns?.includes(k);
  let cls="q-opt", mark="";
  if(isCorrect && isPicked){ cls+=" good picked"; mark='<span class="optmark">✓ 正确 · 你的选择</span>'; }
  else if(isCorrect){ cls+=" good"; mark='<span class="optmark">✓ 参考答案</span>'; }
  else if(isPicked){ cls+=" bad picked"; mark='<span class="optmark">× 你的选择</span>'; }
  return '<div class="'+cls+'"><span class="letter">'+k+'</span><span class="opttext">'+esc(v)+'</span>'+mark+'</div>';
 }).join("")+'</div>';
}
function renderQuestionCard(q, opts={}){
 const isWrong=opts.isWrong||false;
 const lastAns=state.records[q.id]?.last||[];
 const rec=state.records[q.id];
 const lastOk=lastAns.length && grade(q, lastAns)===true;
 const missesBadge=isWrong && rec ? '<span class="misses">错过 '+(rec.misses||0)+' 次</span>' : '';
 const solvedBadge=isWrong && lastOk ? '<span class="status-badge solved">✓ 最近已答对</span>' : '';
 const starBtn=btn("star",ico("star")+(state.stars[q.id]?"已收藏":"收藏"),"favorite"+(state.stars[q.id]?" starred":""),'data-id="'+q.id+'" aria-pressed="'+Boolean(state.stars[q.id])+'"');
 const practiceBtn=btn("open-q",ico("pen")+"练习此题","btn-sm",'data-id="'+q.id+'"');
 return '<div class="row q-card" data-id="'+q.id+'">'+
  '<div class="q-head">'+
   '<span class="q-meta"><span class="stamp">'+q.type+'</span> '+esc(q.section)+' · '+esc(q.no)+' · '+q.points+' 分</span>'+
   '<div class="q-head-badges">'+statusBadge(q)+missesBadge+solvedBadge+'</div>'+
   '<div class="q-actions">'+starBtn+practiceBtn+'</div>'+
  '</div>'+
  '<h3 class="q-stem">'+esc(q.stem)+'</h3>'+
  renderOptionsBlock(q, lastAns, isWrong)+
  '<div class="q-ans-box">'+
   (isWrong && lastAns.length ? '<p><strong>最近作答：</strong>'+esc(readable(q,lastAns))+(lastOk?' <span class="text-good">（已做对）</span>':' <span class="text-bad">（作答错误）</span>')+'</p>' : '')+
   '<p><strong>参考答案：</strong><span class="correct-text">'+esc(correctText(q))+'</span></p>'+
   renderExp(q)+
  '</div>'+
  '<div class="source">'+esc(source(q))+'</div>'+
 '</div>';
}
function bankView(){
 if(!filterSet){
  const papers=SETS.map(s=>{
   const g=db.filter(q=>q.set===s.id), count=g.filter(q=>state.records[q.id]).length;
   const mcN=g.filter(q=>q.type==="单选题").length, tfN=g.filter(q=>q.type==="判断题").length;
   return '<a class="paper-card" href="#bank?set='+s.id+'">'+
    '<div class="paper-tag">'+s.tag+'</div>'+
    '<div class="paper-body">'+
     '<h3>'+esc(s.name)+'</h3>'+
     '<small>共 '+g.length+' 题（单选 '+mcN+' · 判断 '+tfN+'）· 已练 '+count+' 题</small>'+
    '</div>'+
    '<span class="paper-arrow">'+ico("right")+'</span>'+
   '</a>';
  }).join("");
  return shell("章节题库浏览",'<p class="muted">完整收录马工程《管理学》总复习 7 篇全部 323 道客观题，已还原判断题对错标记、修正明显印刷错字并附逐题考点解析。</p><div class="paper-grid">'+papers+'</div>');
 }
 const setNum=+filterSet;
 if(!setMap[setNum]){go("bank");return "";}
 const list=db.filter(q=>q.set===setNum && (!filterType || q.type===filterType));
 const rows=list.map(q=>renderQuestionCard(q, {isBank:true})).join("");
 const paperNav='<div class="paper-nav"><a class="trail" href="#bank">‹ 返回全部章节</a><div class="paper-selector"><label>切换章节<select id="set">'+setOptions(setNum)+'</select></label></div></div>';
 const typeFilter='<div class="filters"><label>题型筛选<select id="type">'+opt("","全部题型",filterType)+types.map(t=>opt(t,t,filterType)).join("")+'</select></label></div>';
 return shell(paper(setNum)+" · 整篇浏览",paperNav+'<p class="muted">'+esc(setMap[setNum]?.sub||"")+'。支持按题型筛选，点击右上角可单题练习或加入收藏。</p><div class="bank-bar">'+typeFilter+'<div class="bank-actions">'+btn("start",ico("pen")+"练习本篇题目","primary")+'</div></div><div class="subhead"><span class="muted">共 '+list.length+' 题</span></div>'+(list.length?'<div class="rows question-card-list">'+rows+'</div>':'<div class="empty"><p>该分类下暂无题目。</p></div>'));
}
function listBrowseView(){
 const isWrong=route==="wrong", title=isWrong?"我的错题本":"我的收藏";
 const desc=isWrong?"收录所有作答错误的题目，按错误次数从多到少排列，重做答对后仍保留以供反复巩固。":"答题时点「收藏」，可以在这里集中复习。";
 const list=pool(), random=params.get("mode")==="random";
 const setup='<div class="practice-setup"><div class="mode-switch" role="group" aria-label="练习方式">'+btn("mode",ico("list")+"顺序练习","mode-opt"+(random?"":" chosen"),'data-mode="order" aria-pressed="'+!random+'"')+btn("mode",ico("shuffle")+"随机练习","mode-opt"+(random?" chosen":""),'data-mode="random" aria-pressed="'+random+'"')+'</div>'+btn("start",ico("pen")+(isWrong?"重练错题 ":"开始练习 ")+ico("arrow"),"primary start-btn")+'</div>';
 const rows=list.map(q=>renderQuestionCard(q, {isWrong})).join("");
 return shell(title,'<p class="muted">'+desc+'</p>'+filters()+'<div class="subhead"><span class="muted">共 '+list.length+' 题</span></div>'+(list.length?setup+'<div class="rows question-card-list">'+rows+'</div>':'<div class="empty"><span class="tileicon">'+ico(isWrong?"error":"star")+'</span><h3>暂无符合条件的题目</h3><p>可以调整筛选条件，或前往练习。</p><a class="btn" href="#train">前往练习</a></div>'));
}
function shuffled(arr){const a=arr.slice();for(let i=a.length-1;i>0;i--){const j=Math.floor(Math.random()*(i+1));[a[i],a[j]]=[a[j],a[i]];}return a;}
function makeSession(mode,list,idx=0){return {mode,ids:list.map(q=>q.id),idx,answers:{},locked:{}};}
function begin(mode,list,idx=0,randomize=mode==="random"){
 if(!list.length)return;
 const run=()=>{state.practice=makeSession(mode,randomize?shuffled(list):list,idx);persist();go("practice");};
 if(state.practice)ask("开始新练习？","将替换当前练习位置，已经提交的答题记录、错题和收藏均已保存。","开始练习",run);else run();
}
const examPoints = {"单选题":2,"判断题":1};
function examQuestions(){
 const singles=shuffled(db.filter(q=>q.type==="单选题"&&!q.review)).slice(0,40);
 const judges=shuffled(db.filter(q=>q.type==="判断题"&&!q.review)).slice(0,20);
 if(singles.length<40||judges.length<20)throw new Error("题库可用题目不足");
 return [...singles,...judges];
}
function examSetup(){
 if(state.exam)return quiz(state.exam,true);
 const history=state.reports.slice().reverse().map(r=>btn("report",'<span><small>'+esc(new Date(r.finished).toLocaleString("zh-CN",{hour12:false}))+'</small>'+'模拟测试'+'</span><strong>'+r.earned+' / '+r.max+' 分 ›</strong>',"row",'data-id="'+r.id+'"')).join("");
 return shell("模拟测试",'<p class="muted">从全书 7 篇 323 道题中跨章随机抽题。交卷后立即查看得分、参考答案与逐题考点解析。</p><div class="filters"><label>答题时限<select id="minutes">'+[15,30,45,60,90,120].map(v=>opt(v,v+" 分钟",45)).join("")+'</select></label></div><div class="info"><strong>60 题 · 满分 100 分</strong><p>单选题 40 题，每题 2 分（共 80 分）；判断题 20 题，每题 1 分（共 20 分）。漏答或错答计 0 分。</p><p>离开页面继续计时，到时自动交卷。</p></div>'+btn("start-exam",ico("clock")+"开始考试","primary")+(history?'<div class="sectionhead"><h2>考试记录</h2></div>'+history:""));
}
function answerBlock(q,ans,locked){
 const correct=correctLabels(q);
 return Object.entries(q.options).map(([k,v])=>{const picked=ans.includes(k),show=locked&&!q.review,mark=show&&correct.includes(k)?"参考答案":show&&picked?"你的选择":"";
 return btn("option",'<span class="letter">'+k+'</span><span>'+esc(v)+'</span>'+(mark?'<span class="optmark">'+mark+'</span>':""),"option "+(picked?"chosen ":"")+(show&&correct.includes(k)?"good":show&&picked?"bad":""),'data-letter="'+k+'" aria-pressed="'+picked+'" '+(locked?"disabled":""));}).join("");
}
function feedback(q,ans){
 const status=resultStatus(q,ans);
 const heading={correct:"回答正确",incorrect:"回答错误",pending:"待核对 · 不计分",unanswered:"未作答"}[status];
 return '<div class="feedback '+status+'" role="status"><strong>'+heading+'</strong><p>你的答案　'+esc(readable(q,ans))+'</p><p>参考答案　'+esc(correctText(q))+'</p>'+renderExp(q)+'</div>';
}
function quiz(s,exam){
 const q=byId[s.ids[s.idx]],ans=s.answers[q.id]||[],locked=!exam&&s.locked[q.id],done=s.ids.filter(id=>exam?full(byId[id],s.answers[id]):s.locked[id]).length;
 const sheet=s.ids.map((id,i)=>{
  const answer=s.answers[id],item=byId[id];
  let status="unanswered";
  if(exam && full(item,answer))status="done";
  if(!exam && s.locked[id])status=resultStatus(item,answer);
  else if(!exam && answer?.some(v=>String(v).trim()))status="draft";
  const marker=status==="correct"?"✓":status==="incorrect"?"×":"";
  const label="第 "+(i+1)+" 题 · "+statusLabels[status];
  return btn("jump",(i+1)+(marker?'<span aria-hidden="true">'+marker+'</span>':""),(s.idx===i?"here ":"")+status,'title="'+label+'" aria-label="'+label+'" data-i="'+i+'"');
 }).join("");
 return '<section class="screen"><a class="trail" href="#home">‹ 学习总览</a><div class="quizhead"><h2>'+(modeTitles[s.mode]||"专项练习")+'</h2>'+(exam?'<span id="timer" class="time"></span>':'<span class="muted">已提交 '+done+' / '+s.ids.length+'</span>')+'</div><div class="progress"><i style="width:'+100*done/s.ids.length+'%"></i></div><article class="quiz"><div class="subhead"><span><span class="stamp">'+q.type+'</span> <small>第 '+(s.idx+1)+' / '+s.ids.length+' 题 · '+(exam?examPoints[q.type]:q.points)+' 分</small> '+statusBadge(q)+'</span>'+btn("star",ico("star")+(state.stars[q.id]?"已收藏":"收藏"),"favorite",'aria-pressed="'+Boolean(state.stars[q.id])+'"')+'</div><h2>'+esc(q.stem)+'</h2>'+answerBlock(q,ans,locked)+(locked?feedback(q,ans):"")+'<div class="quizfoot"><span class="source">'+esc(source(q))+'</span><div class="buttons">'+btn("backq","上一题","",s.idx===0?"disabled":"")+(!exam&&!locked?btn("submit","提交答案","primary",full(q,ans)?"":"disabled"):s.idx+1<s.ids.length?btn("nextq","下一题 "+ico("arrow"),"primary"):btn(exam?"turn-in":"finish-practice",exam?"交卷评分":"结束练习","primary"))+'</div></div></article><details><summary>答题卡 · 已'+(exam?'答':'提交')+' '+done+' / '+s.ids.length+'</summary><div class="sheet">'+sheet+'</div></details>'+(exam?'<div class="buttons" style="margin-top:15px">'+btn("turn-in","提前交卷")+'</div>':"")+'</section>';
}
function reportView(r){
 const missing=r.ids.filter(id=>!full(byId[id],r.answers[id])).length;
 const rows=r.ids.map((id,i)=>{
  const q=byId[id],ans=r.answers[id]||[],status=resultStatus(q,ans);
  return '<details class="report-row '+status+'"><summary class="'+status+'">'+(i+1)+'. <b>'+statusLabels[status]+'</b> · '+esc(q.stem)+'</summary>'+
   '<div class="report-q-body">'+
    '<div class="q-stem-row"><span class="stamp">'+q.type+'</span> <span class="q-stem-text">'+esc(q.stem)+'</span></div>'+
    renderOptionsBlock(q, ans, true)+
    feedback(q, ans)+
    '<div class="source">'+esc(source(q))+'</div>'+
   '</div>'+
  '</details>';
 }).join("");
 return shell('模拟测试'+" · 考试成绩",'<div class="score">'+r.earned+' <small>/ '+r.max+' 分</small></div><p>答对 '+r.correct+' 题　·　答错 '+(r.ids.length-r.correct-missing-r.pending)+' 题　·　未答 '+missing+' 题</p><p class="muted">单选题（40 题）每题 2 分，判断题（20 题）每题 1 分，满分 100 分。漏答或错答均计 0 分。</p><div class="buttons"><a class="btn primary" href="#wrong">进入错题本</a><a class="btn" href="#exam">返回模拟测试</a></div><div class="sectionhead"><h2>逐题回顾</h2>'+reviewFilter(r)+'</div><div class="review">'+rows+'<p class="nowrong muted">本场没有答错的题目。</p></div>');
}
function reviewFilter(r){
 const wrongN=r.ids.filter(id=>resultStatus(byId[id],r.answers[id]||[])==="incorrect").length;
 return '<div class="seg" role="group" aria-label="筛选题目">'+btn("review-filter","全部 "+r.ids.length,"",'data-f="all" aria-pressed="true"')+btn("review-filter","只看错题 "+wrongN,"",'data-f="wrong" aria-pressed="false"')+'</div>';
}
function finishExam(auto=false){
 const s=state.exam;if(!s)return;
 let earned=0,max=0,correct=0,pending=0;
 for(const id of s.ids){const q=byId[id],ans=s.answers[id]||[],ok=grade(q,ans);
 if(ok===null)pending++;else{max+=examPoints[q.type];if(ok){earned+=examPoints[q.type];correct++;}}
 record(q,ans);}
 const r={id:s.run,ids:s.ids,answers:s.answers,earned,max,correct,pending,finished:Date.now()};
 state.reports.push(r);state.exam=null;persist();if(auto)notify("答题时间已到，试卷已自动提交。");go("report?id="+r.id);
}
function tick(){
 if(!state.exam)return false;
 const seconds=Math.ceil((state.exam.deadline-Date.now())/1000);
 if(seconds<=0){finishExam(true);return true;}
 const el=document.querySelector("#timer");if(el)el.textContent="剩余 "+pad(Math.floor(seconds/60))+":"+pad(seconds%60);return false;
}
function render(){
 if(!db.length)return;
 if(state.exam&&Date.now()>=state.exam.deadline){finishExam(true);return;}
 document.querySelectorAll("nav a").forEach(a=>a.classList.toggle("on",a.hash==="#"+route));
 if(route==="home")main.innerHTML=home();
 else if(route==="train")main.innerHTML=trainView();
 else if(route==="bank")main.innerHTML=bankView();
 else if(route==="wrong"||route==="saved")main.innerHTML=listBrowseView();
 else if(route==="exam")main.innerHTML=examSetup();
 else if(route==="practice"&&state.practice)main.innerHTML=quiz(state.practice,false);
 else if(route==="report"&&state.reports.some(r=>r.id===params.get("id")))main.innerHTML=reportView(state.reports.find(r=>r.id===params.get("id")));
 else {go("home");return;}tick();
}
function active(){return route==="exam"?state.exam:route==="practice"?state.practice:null;}
main.addEventListener("change",e=>{if(e.target.id==="set"||e.target.id==="type"){
 const p=new URLSearchParams(params);const v=e.target.value;if(v)p.set(e.target.id,v);else p.delete(e.target.id);
 go(route+(p.size?"?"+p:""));}});
main.addEventListener("click",e=>{
 const b=e.target.closest("[data-act]");if(!b||tick())return;
 const action=b.dataset.act,s=active(),q=s&&byId[s.ids[s.idx]];
 switch(action){
 case "mode":{if(b.dataset.mode==="random")params.set("mode","random");else params.delete("mode");history.replaceState(null,"","#"+route+(params.size?"?"+params:""));render();break;}
 case "start":{const random=params.get("mode")==="random";const list=route==="bank"?(filterSet?db.filter(q=>q.set===+filterSet&&(!filterType||q.type===filterType)):db):pool();begin((route==="bank"||route==="train")?(random?"random":"order"):route,list,0,random);break;}
 case "open-q":{const targetQ=byId[b.dataset.id];if(targetQ){const a=pool();const idx=a.findIndex(q=>q.id===targetQ.id);begin("order",a.length&&idx>=0?a:[targetQ],Math.max(0,idx));}break;}
 case "start-exam":{const questions=examQuestions();
 const minutes=Number(document.querySelector("#minutes").value);
 state.exam={...makeSession("exam",questions),deadline:Date.now()+minutes*60000,run:crypto.randomUUID()};persist();render();break;}
 case "report":go("report?id="+b.dataset.id);break;
 case "review-filter":main.querySelector(".review").classList.toggle("only-wrong",b.dataset.f==="wrong");main.querySelectorAll('[data-act="review-filter"]').forEach(x=>x.setAttribute("aria-pressed",String(x===b)));break;
 case "star":{const tid=b.dataset.id||q?.id;if(tid){if(state.stars[tid])delete state.stars[tid];else state.stars[tid]=true;persist();render();}break;}
 case "option":{if(s.locked[q.id])return;const letter=b.dataset.letter;
 s.answers[q.id]=[letter];persist();render();break;}
 case "submit":{const ans=s.answers[q.id];if(!s.locked[q.id]&&full(q,ans)){s.locked[q.id]=true;record(q,ans);persist();render();}break;}
 case "nextq":case "backq":case "jump":s.idx=action==="jump"?Number(b.dataset.i):s.idx+(action==="nextq"?1:-1);persist();render();window.scrollTo(0,0);break;
 case "finish-practice":{const done=Object.keys(s.locked).length;
 const submit=()=>{state.practice=null;persist();go("home");notify("已结束练习，答题记录已保存。");};
 if(done<s.ids.length)ask("结束本轮练习？","本轮已提交 "+done+" / "+s.ids.length+" 题，提交过的答案会保存在本机。","结束练习",submit);else submit();break;}
 case "turn-in":{const left=s.ids.filter(id=>!full(byId[id],s.answers[id])).length;
 ask("确认交卷？",left?"还有 "+left+" 题未作答，交卷后按当前答案评分。":"已完成全部题目，交卷后即可查看逐题结果。","交卷评分",()=>finishExam());break;}
 }
});
document.querySelector("#reset").onclick=()=>ask("重置本机记录？","这会清除本浏览器的进度、考试成绩、错题和收藏。共享题库和其他同学的记录不受影响。","确认清除",()=>{state=initial();persist();go("home");notify("本机记录已清除。");});
window.addEventListener("storage",e=>{if(e.key===key){state=readStore();render();}});
window.addEventListener("hashchange",routeChange);
window.addEventListener("pageshow",()=>{if(db.length){state=readStore();render();}});
document.addEventListener("visibilitychange",()=>{if(!document.hidden&&db.length)tick();});
setInterval(tick,500);
fetch("./questions.json",{cache:"no-cache"}).then(r=>{if(!r.ok)throw Error();return r.json();}).then(data=>{
 db=data;byId=Object.fromEntries(db.map(q=>[q.id,q]));state=readStore();routeChange();
}).catch(()=>{main.innerHTML='<div class="panel"><h2>题库暂时无法加载</h2><p>请检查网络连接，然后刷新页面。</p><button onclick="location.reload()">重新加载</button></div>';});
