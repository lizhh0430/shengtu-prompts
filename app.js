(function(){
'use strict';
var DATA=(window.PROMPT_DATA&&window.PROMPT_DATA.prompts)||null;
var $=function(id){return document.getElementById(id)};
var state={q:'',cat:'',model:'',style:'',src:'',neg:false};
var all=[];

function el(tag,cls,text){var e=document.createElement(tag);if(cls)e.className=cls;if(text!=null)e.textContent=text;return e}
function safeUrl(u){return /^https?:\/\//i.test(u||'')?u:''}
function link(href,text){var a=el('a',null,text);a.href=safeUrl(href);a.target='_blank';a.rel='noopener noreferrer nofollow';return a}
function tags(s){return (s||'').split(/[,，、]/).map(function(x){return x.trim()}).filter(Boolean)}
function toast(msg){var t=$('toast');t.textContent=msg;t.classList.add('show');clearTimeout(toast._t);toast._t=setTimeout(function(){t.classList.remove('show')},1400)}
function copyText(text,btn){
  function done(){if(btn){var o=btn.textContent;btn.textContent='已复制';btn.classList.add('ok');setTimeout(function(){btn.textContent=o;btn.classList.remove('ok')},1200)}toast('已复制到剪贴板')}
  if(navigator.clipboard&&window.isSecureContext){navigator.clipboard.writeText(text).then(done,fallback)}else fallback();
  function fallback(){var ta=document.createElement('textarea');ta.value=text;ta.style.position='fixed';ta.style.opacity='0';document.body.appendChild(ta);ta.select();try{document.execCommand('copy');done()}catch(e){toast('复制失败，请手动选择')}document.body.removeChild(ta)}
}
function uniqCount(list,fn){var m={};list.forEach(function(p){fn(p).forEach(function(k){m[k]=(m[k]||0)+1})});return Object.keys(m).sort(function(a,b){return m[b]-m[a]||a.localeCompare(b,'zh')}).map(function(k){return [k,m[k]]})}
function fillSelect(sel,pairs,limit){pairs.slice(0,limit||999).forEach(function(p){var o=el('option',null,p[0]+' ('+p[1]+')');o.value=p[0];sel.appendChild(o)})}

function block(label,text,key){
  var wrap=el('div');var head=el('div','label');head.appendChild(el('span',null,label));
  var btns=el('div','btns');
  var pre=el('pre',null,text);
  var long=text.length>260||text.split('\n').length>6;
  if(long){pre.classList.add('long');var more=el('button','more','展开');more.type='button';more.addEventListener('click',function(){var o=pre.classList.toggle('open');more.textContent=o?'收起':'展开'});btns.appendChild(more)}
  var c=el('button','copy','复制');c.type='button';c.addEventListener('click',function(){copyText(text,c)});btns.appendChild(c);
  head.appendChild(btns);wrap.appendChild(head);wrap.appendChild(pre);return wrap;
}
function card(p){
  var c=el('article','card');c.id='p-'+p.id;
  if(p.preview&&/^images\/[\w.-]+$/.test(p.preview)){var fig=el('div','thumb');var img=document.createElement('img');img.src=p.preview;img.alt=p.title;img.setAttribute('loading','lazy');img.setAttribute('decoding','async');img.addEventListener('error',function(){fig.remove()});fig.appendChild(img);c.appendChild(fig)}
  c.appendChild(el('h2',null,p.title));
  var b=el('div','badges');
  if(p.category)b.appendChild(el('span','badge',p.category));
  if(p.model_family)b.appendChild(el('span','badge m',p.model_family));
  c.appendChild(b);
  c.appendChild(block('提示词',p.prompt));
  if(p.negative)c.appendChild(block('负面提示词',p.negative));
  if(p.params){var k=el('div','kv');k.appendChild(el('b',null,'参数：'));k.appendChild(document.createTextNode(p.params));c.appendChild(k)}
  if(p.model){var k2=el('div','kv');k2.appendChild(el('b',null,'模型：'));k2.appendChild(document.createTextNode(p.model));c.appendChild(k2)}
  if(p.style){var k3=el('div','kv');k3.appendChild(el('b',null,'风格：'));k3.appendChild(document.createTextNode(p.style));c.appendChild(k3)}
  if(p.added)c.appendChild(el('div','note','收录日期：'+p.added));
  if(p.notes)c.appendChild(el('div','note','备注：'+p.notes));
  var s=el('div','src');
  var au=el('span');au.appendChild(document.createTextNode('作者：'));
  if(safeUrl(p.author_url))au.appendChild(link(p.author_url,p.author));else au.appendChild(document.createTextNode(p.author||'未署名'));
  s.appendChild(au);
  s.appendChild(link(p.source_url,'原始出处 ↗'));
  if(safeUrl(p.original_post))s.appendChild(link(p.original_post,'原帖 ↗'));
  c.appendChild(s);
  return c;
}
function match(p){
  if(state.cat&&p.category!==state.cat)return false;
  if(state.model&&p.model_family!==state.model)return false;
  if(state.src&&p.source_site!==state.src)return false;
  if(state.style&&tags(p.style).indexOf(state.style)<0)return false;
  if(state.neg&&!p.negative)return false;
  if(state.q){var h=(p.title+' '+p.prompt+' '+p.negative+' '+p.author+' '+p.style+' '+p.category+' '+p.model+' '+p.notes+' '+p.source_site).toLowerCase();
    var ws=state.q.toLowerCase().split(/\s+/).filter(Boolean);for(var i=0;i<ws.length;i++)if(h.indexOf(ws[i])<0)return false}
  return true;
}
var PAGE=24;
var filtered=[];
var shown=0;

function updateHash(){
  var h=new URLSearchParams();Object.keys(state).forEach(function(k){if(state[k])h.set(k,state[k]===true?'1':state[k])});
  var s=h.toString();try{history.replaceState(null,'',s?'#'+s:location.pathname+location.search)}catch(e){}
}

function appendPage(){
  if(shown>=filtered.length)return;
  var g=$('grid');
  var frag=document.createDocumentFragment();
  var end=Math.min(shown+PAGE,filtered.length);
  for(var i=shown;i<end;i++)frag.appendChild(card(filtered[i]));
  g.appendChild(frag);
  shown=end;
  var sen=$('sentinel');
  if(sen)sen.hidden=shown>=filtered.length;
}

function nearBottom(){
  var doc=document.documentElement;
  return (window.innerHeight+window.pageYOffset)>=(doc.scrollHeight-800);
}

function onScroll(){
  if(nearBottom())appendPage();
}

function setupInfinite(){
  var sen=$('sentinel');
  if(sen&&'IntersectionObserver' in window){
    var io=new IntersectionObserver(function(entries){
      if(entries.some(function(e){return e.isIntersecting}))appendPage();
    },{root:null,rootMargin:'600px 0px',threshold:0});
    io.observe(sen);
  }
  window.addEventListener('scroll',onScroll,{passive:true});
}

function render(){
  filtered=all.filter(match);
  shown=0;
  $('grid').textContent='';
  $('count').textContent='共 '+filtered.length+' / '+all.length+' 条';
  $('empty').hidden=filtered.length>0;
  var sen=$('sentinel');
  if(sen)sen.hidden=filtered.length===0;
  document.querySelectorAll('.chip').forEach(function(c){c.classList.toggle('on',c.dataset.v===state.cat)});
  updateHash();
  try{window.scrollTo(0,0)}catch(e){}
  appendPage();
}

function init(){
  all=DATA;if(!all){$('count').textContent='数据加载失败';return}
  $('meta').textContent='共收录 '+all.length+' 条 · 最近更新 '+(window.PROMPT_DATA.updated||'');
  var cats=uniqCount(all,function(p){return [p.category]}),models=uniqCount(all,function(p){return [p.model_family]}),srcs=uniqCount(all,function(p){return [p.source_site]}),sts=uniqCount(all,function(p){return tags(p.style)}).filter(function(x){return x[1]>=2});
  fillSelect($('fCategory'),cats);fillSelect($('fModel'),models);fillSelect($('fSource'),srcs);fillSelect($('fStyle'),sts,60);
  var chips=$('chips');cats.forEach(function(c){var b=el('button','chip',c[0]+' '+c[1]);b.type='button';b.dataset.v=c[0];b.addEventListener('click',function(){state.cat=state.cat===c[0]?'':c[0];$('fCategory').value=state.cat;render()});chips.appendChild(b)});
  // restore from hash
  var hp=new URLSearchParams(location.hash.replace(/^#/,''));
  state.q=hp.get('q')||'';state.cat=hp.get('cat')||'';state.model=hp.get('model')||'';state.style=hp.get('style')||'';state.src=hp.get('src')||'';state.neg=hp.get('neg')==='1';
  $('q').value=state.q;$('fCategory').value=state.cat;$('fModel').value=state.model;$('fStyle').value=state.style;$('fSource').value=state.src;$('fNeg').checked=state.neg;
  var t;$('q').addEventListener('input',function(){clearTimeout(t);t=setTimeout(function(){state.q=$('q').value.trim();render()},120)});
  $('fCategory').addEventListener('change',function(){state.cat=this.value;render()});
  $('fModel').addEventListener('change',function(){state.model=this.value;render()});
  $('fStyle').addEventListener('change',function(){state.style=this.value;render()});
  $('fSource').addEventListener('change',function(){state.src=this.value;render()});
  $('fNeg').addEventListener('change',function(){state.neg=this.checked;render()});
  $('reset').addEventListener('click',function(){state={q:'',cat:'',model:'',style:'',src:'',neg:false};$('q').value='';['fCategory','fModel','fStyle','fSource'].forEach(function(i){$(i).value=''});$('fNeg').checked=false;render()});
  setupInfinite();
  render();
}
if(DATA){init()}else{
  fetch('prompts.json').then(function(r){return r.json()}).then(function(d){window.PROMPT_DATA=d;DATA=d.prompts;init()}).catch(function(){$('count').textContent='数据加载失败（请通过 http 服务器打开，或确认 prompts.js 存在）'});
}
})();
