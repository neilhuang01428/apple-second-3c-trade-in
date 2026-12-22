(function () {
  var board = document.getElementById('tr-board');
  if (!board) return;
  var $ = function (s, el) { return (el || document).querySelector(s); };
  var $$ = function (s, el) { return [].slice.call((el || document).querySelectorAll(s)); };
  var esc = function (s) { return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) { return {'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]; }); };
  var fmt = function (n) { return Number(n).toLocaleString('en-US'); };
  var nt = function (n) { return 'NT$' + fmt(n); };
  var mobile = matchMedia('(max-width:760px)'), reduced = matchMedia('(prefers-reduced-motion:reduce)');
  var page = board.dataset.page, data = null, loading = null, request = 0, counter = 0;
  var bar = $('.tr-sticky'), observer = null, seen = true;
  var arrow = '<svg width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" aria-hidden="true"><path d="M5 12h14m-6-6 6 6-6 6"/></svg>';
  var check = '<svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" aria-hidden="true"><path d="m5 12 4 5L19 7"/></svg>';
  var line = board.dataset.line;
  board.classList.add('is-enhanced');
  function load() {
    if (data) return Promise.resolve(data);
    if (!loading) loading = fetch(board.dataset.json).then(function (r) { if (!r.ok) throw new Error(r.status); return r.json(); }).then(function (j) { data = j; return j; }, function (e) { loading = null; throw e; });
    return loading;
  }
  function group(s) { return data && data.g.find(function (g) { return g.s === s; }); }
  function model(s) { if (!data) return null; for (var i=0;i<data.g.length;i++) { var m=data.g[i].m.find(function (m) { return m.s===s; }); if(m) return {g:data.g[i],m:m}; } return null; }
  function art(kind, h) {
    var boxes = {phone:[176,220],'phone-pro':[176,220],tablet:[220,164],laptop:[240,160],mini:[210,150]};
    var box=boxes[kind]||boxes.laptop;
    return '<svg class="dev" width="'+(h*box[0]/box[1])+'" height="'+h+'" viewBox="0 0 '+box.join(' ')+'" aria-hidden="true" focusable="false"><use href="#device-'+esc(kind)+'"/></svg>';
  }
  function question(n,title,hint) { return '<div class="q-head"><div class="q-k">0'+n+'　'+['選擇品類','選擇型號','選擇規格'][n-1]+'</div><h2 class="q" tabindex="-1">'+esc(title)+'</h2><p class="q-h">'+hint+'</p></div>'; }
  function focusStage() {
    window.scrollTo({top:Math.max(0,board.getBoundingClientRect().top+window.scrollY-(mobile.matches?78:92)),behavior:reduced.matches?'auto':'smooth'});
    var h=$('.tr-c'+Math.min(Number(board.dataset.step),3)+' .q, .tr-c3 .res-name',board);
    if(Number(board.dataset.step)===4) h=$('.res-name',board);
    if(h) h.focus({preventScroll:true});
  }
  function summary(form, radio) {
    var cat=$('.tr-cat[data-cat="'+board.dataset.cat+'"]',board);
    $('[data-sum=cat]',board).classList.toggle('ph',!cat);
    $('[data-sum=model]',board).classList.toggle('ph',!form);
    $('[data-sum=spec]',board).classList.toggle('ph',!radio);
    $('[data-sum=cat]',board).textContent=cat?cat.dataset.label:'—';
    $('[data-sum=model]',board).textContent=form?form.dataset.model:'尚未選擇';
    $('[data-sum=spec]',board).textContent=radio?radio.dataset.label:'尚未選擇';
    var amount=$('[data-sum=price]',board);
    amount.className=radio&&radio.dataset.price!==''?'v num':'ph';
    amount.innerHTML=radio&&radio.dataset.price!==''?'<span class="c">NT$</span>'+fmt(radio.dataset.price):form?(form.querySelector('input:not(:disabled)')?'選擇容量後顯示收購價':'請洽客服估價'):'先從型號清單選一個型號';
  }
  function step(n, scroll) {
    cancelAnimationFrame(counter);
    board.dataset.step=n;
    for(var i=1;i<=3;i++) $('.tr-c'+i,board).hidden=i!==Math.min(n,3);
    $$('.prog-bars i',board).forEach(function (b,i) { b.classList.toggle('done',i<Math.min(n,3)); b.classList.toggle('fin',n===4); });
    $('.stepno',board).innerHTML=n===4?'<b>完成</b>':'<b>0'+n+'</b> / 03';
    var back=$('.back',board); back.setAttribute('aria-disabled',String(n===1)); back.tabIndex=n===1?-1:0;
    var cat=$('.tr-cat[data-cat="'+board.dataset.cat+'"]',board), form=$('.tr-q',board), r=form&&$('input:checked',form);
    var trail=[];
    if(n>1&&cat) trail.push('<a href="'+esc(board.dataset.home)+'" data-jump="1">'+esc(cat.dataset.label)+'</a>');
    if(n>2&&form) trail.push('<a href="'+esc(cat?cat.href:board.dataset.home)+'" class="tr-change">'+esc(form.dataset.model)+'</a>');
    if(n===4&&r) trail.push('<button type="button" data-jump="3">'+esc(r.dataset.label)+'</button>');
    $('.trail',board).innerHTML=trail.length?trail.join('<span class="sep">›</span>'):'只要三步，知道你的 Apple 值多少';
    $('.tr-status',board).textContent=n===4&&form?'估價結果：'+form.dataset.model+'，'+(r?r.dataset.label+'，'+nt(r.dataset.price):'請洽客服估價'):'第 '+n+' 步，共三步。';
    summary(n>=3?form:null,n===4?r:null);
    observeAction();
    if(scroll) focusStage();
  }
  function clearQuote() { board.dataset.model=''; board.classList.remove('has-model'); $('.tr-q-host',board).innerHTML=''; }
  function setCat(slug, scroll) {
    var g=group(slug); if(!g) return false;
    clearQuote(); board.dataset.cat=g.s;
    var series=[]; g.m.forEach(function(m){if(series.indexOf(m.r)<0)series.push(m.r);});
    var html=question(2,'是哪一款 '+g.l+'？','先選系列縮小範圍，再點你的型號。');
    if(series.length>1) html+='<div class="tr-chips chips" role="group" aria-label="篩選系列"><button class="chip" type="button" data-ser="" aria-pressed="true">全部</button>'+series.map(function(s){return '<button class="chip" type="button" data-ser="'+esc(s)+'" aria-pressed="false">'+esc(s)+'</button>';}).join('')+'</div>';
    html+='<ul class="tr-mlist models">'+g.m.map(function(m){return '<li data-ser="'+esc(m.r)+'"><a class="tr-model model" href="'+esc(m.h)+'" data-slug="'+esc(m.s)+'"><span class="th">'+art(m.a,43)+'</span><span class="mt"><b>'+esc(m.n)+'</b><small>'+m.v.length+' 種規格</small></span>'+arrow+'</a></li>';}).join('')+'</ul>';
    $('.tr-c2',board).innerHTML=html; step(2,scroll); return true;
  }
  function quoteHtml(g,m) {
    var prices=m.v.filter(function(v){return v[1]!=null;}).map(function(v){return v[1];});
    var min=Math.min.apply(null,prices),max=Math.max.apply(null,prices),groups=[];
    var range=!prices.length?'請洽客服估價':min===max?nt(max):nt(min)+'～'+nt(max);
    m.v.forEach(function(v){if(groups.indexOf(v[3]||'')<0)groups.push(v[3]||'');});
    var list=groups.map(function(gr){return (gr?'<p class="tr-og">'+esc(gr)+'</p>':'')+'<div class="tr-ol vars">'+m.v.filter(function(v){return (v[3]||'')===gr;}).map(function(v){return '<label class="tr-opt var'+(v[1]!=null&&v[1]===max&&m.v.length>1?' top':'')+(v[1]==null?' unavailable':'')+'"><input type="radio" name="sku" value="'+esc(v[2])+'"'+(v[1]==null?' disabled':' required')+(m.v.length===1&&v[1]!=null?' checked':'')+' data-price="'+(v[1]==null?'':v[1])+'" data-label="'+esc(v[4]||v[0])+'"><span class="vl">'+esc(v[0])+'</span><span class="vp"><small>'+(v[1]==null?'個別估價':'最高收購價')+'</small><b class="num">'+(v[1]==null?'請洽客服估價':nt(v[1]))+'</b></span></label>';}).join('')+'</div>';}).join('');
    return '<form class="tr-q'+(m.v.length>6?' is-many':'')+'" action="'+esc(data.apply)+'" method="get" data-model="'+esc(m.n)+'" data-slug="'+esc(m.s)+'" data-art="'+esc(m.a)+'" data-range="'+esc(range)+'">'+question(3,g.s==='mac'?'你的 Mac 是什麼規格？':'容量是多少？','選擇容量與規格，查看你的最高收購價。')+'<div class="tr-picked picked"><span class="th">'+art(m.a,34)+'</span><span><small>已選擇的型號</small><b>'+esc(m.n)+'</b></span><a class="tr-change change" href="'+esc(g.h)+'">更換型號</a></div><fieldset><legend class="sr-only">'+esc(m.n)+' 規格</legend>'+list+'</fieldset>'+(m.v.some(function(v){return v[1]==null;})?'<p class="tr-null-note">未提供報價的規格，請<a href="'+esc(line)+'" target="_blank" rel="noopener nofollow">洽 LINE 客服估價</a>。</p>':'')+'<div class="tr-result" aria-live="polite"></div></form>';
  }
  function setModel(slug,scroll) {
    var x=model(slug);if(!x)return false;
    board.dataset.cat=x.g.s;board.dataset.model=slug;board.classList.add('has-model');
    $('.tr-q-host',board).innerHTML=quoteHtml(x.g,x.m);initForm($('.tr-q',board));
    if(scroll)focusStage();return true;
  }
  function applyLink(form,r) { return '<a class="tr-btn btn btn-o gg-apply" rel="nofollow" href="'+esc(form.action+'?sku='+encodeURIComponent(r.value))+'" data-sku="'+esc(r.value)+'" data-model="'+esc(form.dataset.model)+'" data-price="'+esc(r.dataset.price)+'">線上收購申請 '+arrow+'</a>'; }
  function countUp(el,to) {
    cancelAnimationFrame(counter);if(reduced.matches){el.textContent=fmt(to);return;}
    el.textContent='0';var start=performance.now();
    function tick(now){var p=Math.min(1,(now-start)/850);el.textContent=fmt(p===1?to:Math.floor(to*(1-Math.pow(1-p,3))));if(p<1)counter=requestAnimationFrame(tick);}
    counter=requestAnimationFrame(tick);
  }
  function result(form,scroll) {
    var r=$('input:checked:not(:disabled)',form),available=$('input:not(:disabled)',form),box=$('.tr-result',form);
    if(!r&&available){form.classList.remove('has-result');box.hidden=true;box.innerHTML='';step(3,scroll);return;}
    form.classList.add('has-result');box.hidden=false;
    box.innerHTML='<div class="result"><div class="res-art">'+art(form.dataset.art,249)+'</div><div><span class="res-badge"><i>'+check+'</i>估價結果</span><h2 class="res-name" tabindex="-1">'+esc(form.dataset.model)+'</h2><p class="res-spec">'+(r?esc(r.dataset.label)+' · 機況良好':'請傳規格與機況照片，由客服個別估價')+'</p><p class="res-pl">果果最高收購價</p>'+(r?'<div class="res-price" aria-label="最高收購價 '+nt(r.dataset.price)+'"><span class="cur">NT$</span><span class="amt num" aria-hidden="true">'+fmt(r.dataset.price)+'</span></div>':'<div class="res-price is-range">請洽客服估價</div>')+'<div class="res-cta">'+(r?applyLink(form,r):'<a class="tr-btn btn btn-line line" href="'+esc(line)+'" target="_blank" rel="noopener nofollow">LINE 估價</a>')+'<a class="btn btn-g tr-again" href="'+esc(board.dataset.home)+'">重新估價</a></div><div class="res-note"><span>'+check+'驗機後最終報價</span><span>'+check+'不滿意免運費寄回</span></div></div></div>';
    step(4,scroll);if(r)countUp($('.amt',box),Number(r.dataset.price));
  }
  function initForm(form) { if(!form)return;form.addEventListener('change',function(){result(form,true);});result(form,false); }
  function navigate(a,fn) {
    var id=++request;board.classList.add('is-loading');
    load().then(function(){if(id===request&&!fn())location.assign(a.href);},function(){if(id===request)location.assign(a.href);}).finally(function(){if(id===request)board.classList.remove('is-loading');});
  }
  function resetSpecs() {var form=$('.tr-q',board);if(!form)return;$$('input',form).forEach(function(r){r.checked=false;});form.classList.remove('has-result');$('.tr-result',form).hidden=true;step(3,true);}
  document.addEventListener('click',function(e){
    var a=e.target.closest('a,button');if(!a||e.metaKey||e.ctrlKey||e.shiftKey||e.altKey||e.button>0)return;
    if(a.classList.contains('tr-cat')){if(page==='model')return;e.preventDefault();navigate(a,function(){return setCat(a.dataset.cat,true);});}
    else if(a.classList.contains('tr-model')&&a.dataset.slug&&(board.contains(a)||a.closest('.tr-search'))){if(page==='model')return;e.preventDefault();closeSearch();navigate(a,function(){return setModel(a.dataset.slug,true);});}
    else if(a.hasAttribute('data-ser')&&board.contains(a)){var s=a.dataset.ser;$$('.tr-chips button',board).forEach(function(b){b.setAttribute('aria-pressed',String(b===a));});$$('.tr-mlist li',board).forEach(function(li){li.hidden=!!s&&li.dataset.ser!==s;});}
    else if(a.classList.contains('tr-change')){if(page==='model')return;e.preventDefault();navigate(a,function(){return setCat(board.dataset.cat,true);});}
    else if(a.classList.contains('tr-again')){if(page==='model')return;e.preventDefault();++request;clearQuote();board.dataset.cat='';step(1,true);}
    else if(board.contains(a)&&(a.classList.contains('back')||a.dataset.jump)){
      var n=a.dataset.jump?Number(a.dataset.jump):Number(board.dataset.step)-1;
      if(n<1){e.preventDefault();return;}if(n===3){e.preventDefault();resetSpecs();return;}if(page==='model')return;
      e.preventDefault();if(n===1){++request;clearQuote();board.dataset.cat='';step(1,true);}else navigate(a,function(){return setCat(board.dataset.cat,true);});
    }
  });
  function sticky() {
    if(!bar)return;var form=$('.tr-q',board),r=form&&$('input:checked:not(:disabled)',form);
    var show=!!form&&mobile.matches&&!seen&&Number(board.dataset.step)>=3;
    bar.hidden=!show;bar.setAttribute('aria-hidden',String(!show));document.body.classList.toggle('has-sticky',show);
    if(!show)return;
    var available=$('input:not(:disabled)',form);
    bar.innerHTML='<div class="w"><small>'+esc(form.dataset.model+(r?'・'+r.dataset.label:''))+'</small><b'+(r?'':' class="is-range"')+'>'+(r?nt(r.dataset.price):esc(form.dataset.range))+'</b></div>'+(r?applyLink(form,r):available?'<a class="tr-btn btn btn-o" href="#tr-board">選擇規格</a>':'<a class="tr-btn btn btn-line line" href="'+esc(line)+'" target="_blank" rel="noopener nofollow">LINE 估價</a>');
  }
  function observeAction() {
    if(!bar)return;if(observer)observer.disconnect();seen=true;sticky();
    var target=$('.tr-result:not([hidden]) .tr-btn',board)||$('.tr-q fieldset',board);
    if(target&&'IntersectionObserver'in window){observer=new IntersectionObserver(function(es){seen=es[0].isIntersecting;sticky();},{rootMargin:'-72px 0px 0px 0px',threshold:0});observer.observe(target);}
  }
  if(bar)bar.addEventListener('click',function(e){var a=e.target.closest('a');if(a&&a.getAttribute('href')==='#tr-board'){e.preventDefault();focusStage();var r=$('.tr-q input:not(:disabled)',board);if(r)r.focus({preventScroll:true});}});
  if(mobile.addEventListener)mobile.addEventListener('change',sticky);
  initForm($('.tr-q',board));
  var q=$('#tr-q'),sr=$('#tr-sr'),at=-1,hits=[],searchRequest=0;
  var norm=function(s){return String(s).normalize('NFKC').toLowerCase().replace(/[\s()（）吋+・]/g,'');};
  function closeSearch(){if(!sr)return;++searchRequest;sr.hidden=true;sr.innerHTML='';hits=[];at=-1;q.setAttribute('aria-expanded','false');q.removeAttribute('aria-activedescendant');}
  function paint(){var as=$$('a',sr);as.forEach(function(a,i){a.setAttribute('aria-selected',String(i===at));});if(as[at])q.setAttribute('aria-activedescendant',as[at].id);}
  function search(){
    if(!q)return;var words=q.value.split(/[\s,，、]+/).map(norm).filter(Boolean);if(!words.length){closeSearch();return;}
    var id=++searchRequest;
    load().then(function(){if(id!==searchRequest)return;hits=[];data.g.forEach(function(g){g.m.forEach(function(m){if(words.every(function(w){return norm(m.n).indexOf(w)>-1;}))hits.push({m:m,g:g});});});hits.sort(function(a,b){return a.m.n.length-b.m.n.length;});hits=hits.slice(0,8);at=hits.length?0:-1;
      sr.innerHTML=hits.length?hits.map(function(x,i){return '<li role="presentation"><a role="option" tabindex="-1" id="tr-search-'+i+'" class="tr-model" href="'+esc(x.m.h)+'" data-slug="'+esc(x.m.s)+'">'+art(x.m.a,30)+'<b>'+esc(x.m.n)+'</b><small>'+esc(x.g.l)+'</small></a></li>';}).join(''):'<li class="none" role="status">找不到這個型號，可以用 LINE 問我們</li>';
      sr.hidden=false;q.setAttribute('aria-expanded','true');paint();
    },function(){if(id!==searchRequest)return;sr.innerHTML='<li class="none" role="status">暫時無法搜尋，請使用下方型號連結。</li>';sr.hidden=false;q.setAttribute('aria-expanded','true');});
  }
  if(q&&sr){
    q.addEventListener('focus',function(){load().catch(function(){});if(q.value.trim())search();});q.addEventListener('input',search);
    q.addEventListener('keydown',function(e){if(e.isComposing)return;var as=$$('a',sr);if(e.key==='ArrowDown'||e.key==='ArrowUp'){e.preventDefault();if(sr.hidden){search();return;}if(!as.length)return;at=(at+(e.key==='ArrowDown'?1:-1)+as.length)%as.length;paint();}else if(e.key==='Enter'){e.preventDefault();if(!sr.hidden&&as[at<0?0:at])as[at<0?0:at].click();else search();}else if(e.key==='Escape')closeSearch();});
    $('.search-submit').addEventListener('click',function(){var as=$$('a',sr);if(!sr.hidden&&as[at<0?0:at])as[at<0?0:at].click();else{q.focus();search();}});
    document.addEventListener('pointerdown',function(e){if(!e.target.closest('.tr-search'))closeSearch();});
    q.addEventListener('blur',function(){setTimeout(function(){if(!document.activeElement.closest('.tr-search'))closeSearch();},120);});
    document.addEventListener('keydown',function(e){if(e.key==='/'&&!e.ctrlKey&&!e.metaKey&&!e.altKey&&!e.target.closest('input,textarea,select,[contenteditable]')){e.preventDefault();q.focus();q.scrollIntoView({behavior:reduced.matches?'auto':'smooth',block:'center'});}});
  }
})();