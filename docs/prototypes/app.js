// Design prototype: local routes and presentation state only.
(() => {
  const $ = s => document.querySelector(s);
  const page = document.body.dataset.page;
  const root = document.documentElement;
  const mobile = matchMedia('(max-width: 760px)');
  const tools = {
    json: ['JSON 工具', 'braces', '格式化 · 压缩 · 校验', '数据处理', 'json formatter 验证', '#087f72', '#31bba0'],
    timestamp: ['时间戳转换', 'clock-3', 'Unix · 日期时间', '日期时间', 'timestamp unix 日期', '#385fcb', '#648ff2'],
    encoding: ['Base64 编解码', 'binary', 'UTF-8 · Base64', '编码转换', 'base64 encode decode', '#8051c3', '#aa80ea'],
    url: ['URL 编解码', 'link-2', 'URL 组件 · UTF-8', '编码转换', 'url percent 百分号', '#b95320', '#f49048'],
    hash: ['哈希计算', 'hash', 'MD5 · SHA-256', '摘要与标识', 'hash md5 sha256 摘要', '#b7476b', '#ed7899'],
    uuid: ['UUID 生成', 'fingerprint', 'UUID v4', '摘要与标识', 'uuid guid 唯一标识', '#306fad', '#4baae1'],
    regex: ['正则测试', 'regex', 'ECMAScript', '文本处理', 'regex regexp 正则表达式 匹配', '#a4640c', '#eca833'],
    diff: ['文本差异', 'git-compare-arrows', '逐行对比 · 换行符', '文本处理', 'diff compare 文本对比 比较', '#168656', '#41b97c']
  };
  const dirs = {index:['首页','house'],favorites:['我的收藏','star'],recent:['最近使用','history'],settings:['软件设置','settings']};
  const keys = Object.keys(tools);
  const route = id => id === 'url' ? 'encoding.html#url' :
    ['favorites','recent'].includes(id) ? 'index.html#'+id : id+'.html';
  const meta = id => tools[id] || dirs[id];
  const icon = (name, size=18) => '<svg aria-hidden="true" width="'+size+'" height="'+size+'" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round">'+window.devIcons[name]+'</svg>';
  const ib = (name,title,attr='',size=17) => '<button class="icon-btn" title="'+title+'" aria-label="'+title+'" '+attr+'>'+icon(name,size)+'</button>';
  const keyIcon = id => '<span class="keycap" style="--ink:'+tools[id][5]+';--tint:'+tools[id][6]+'">'+icon(tools[id][1],26)+'</span>';
  function read(key, fallback, session=false) {
    try { return JSON.parse((session ? sessionStorage : localStorage).getItem('devbox.p02.'+key)) ?? fallback; }
    catch { return fallback; }
  }
  function save(key,value,session=false) {
    try { (session ? sessionStorage : localStorage).setItem('devbox.p02.'+key,JSON.stringify(value)); }
    catch { toast('无法保存偏好，仅在本页生效'); }
  }
  const ids = (key,session) => {
    const value=read(key,[],session);
    return Array.isArray(value) ? [...new Set(value.filter(i=>keys.includes(i)))] : [];
  };
  let active, fav=ids('stars'), recent=ids('recent',true);
  let list=read('list',false,true), slim=read('slim',false,true), toastTimer;
  root.dataset.theme = read('theme','light')==='dark' ? 'dark':'light';

  $('#app').innerHTML = '<aside id="rail"><a class="brand" href="index.html"><span class="logo">'+icon('square-terminal',30)+'</span><b>DevBox</b></a>'+
    '<nav></nav><div id="footnav"></div></aside><div id="scrim"></div>'+
    '<div id="work"><header id="top">'+ib('panel-left','折叠导航','id="fold" aria-controls="rail"',19)+
    '<div id="crumb"></div><button id="search" aria-label="搜索工具">'+icon('search',16)+'<span>搜索工具</span><kbd>'+(/Mac/.test(navigator.platform)?'⌘ K':'Ctrl K')+'</kbd></button>'+
    '<div class="utilities"><span class="offline" title="仅本地处理，不保存输入和输出">'+icon('shield-check',16)+'<span>本地离线</span></span><i></i>'+
    '<button class="icon-btn" id="theme"></button></div></header><main></main>'+
    '<footer><span>'+icon('flask-conical',14)+'交互原型 · 模拟数据</span><span id="status"></span></footer></div>'+
    '<dialog id="picker" aria-label="搜索工具"><div class="find">'+icon('search',20)+'<input type="search" autocomplete="off" spellcheck="false" aria-label="搜索工具和操作" placeholder="搜索工具和操作...">'+ib('x','关闭搜索','data-close')+'</div><div id="matches"></div></dialog>'+
    '<div id="toast" role="status" hidden></div>';
  function toast(message) {
    const el=$('#toast');
    el.textContent=message; el.hidden=false;
    clearTimeout(toastTimer);
    toastTimer=setTimeout(()=>el.hidden=true,2100);
  }
  async function copy(value) {
    try { await navigator.clipboard.writeText(value); toast('已复制到剪贴板'); }
    catch { toast('剪贴板不可用，请选择文本后手动复制'); }
  }
  function view() {
    const hash=location.hash.slice(1);
    return page==='index' && ['favorites','recent'].includes(hash) ? hash :
      page==='encoding' && hash==='url' ? 'url' : page;
  }
  function drawTheme() {
    const dark=root.dataset.theme==='dark';
    $('#theme').innerHTML=icon(dark?'sun':'moon');
    $('#theme').title=dark?'切换至浅色':'切换至深色';
    $('#theme').setAttribute('aria-label',$('#theme').title);
    document.querySelectorAll('[data-theme-choice]').forEach(btn=>btn.setAttribute('aria-pressed',btn.dataset.themeChoice===root.dataset.theme));
  }
  function setTheme(which) {
    root.dataset.theme=which || (root.dataset.theme==='dark'?'light':'dark');
    drawTheme(); save('theme',root.dataset.theme);
  }
  function navLink(id) {
    const [label,symbol]=meta(id);
    return '<a href="'+route(id)+'" aria-label="'+label+'" title="'+label+'" '+(active===id?'aria-current="page"':'')+'>'+icon(symbol)+'<span>'+label+'</span>'+(id==='favorites'?'<small id="favCount">'+fav.length+'</small>':'')+'</a>';
  }
  function star(id) {
    const on=fav.includes(id);
    return ib('star',(on?'取消收藏':'收藏')+meta(id)[0],'data-star="'+id+'" aria-pressed="'+on+'"',17);
  }
  function recentBlock() {
    return '<section class="recent"><div class="section-head"><h2>'+icon('history',18)+'最近使用</h2>'+
      (recent.length?'<button class="subtle" data-clear>'+icon('trash-2',14)+'清空</button>':'')+'</div>'+
      (recent.length ? recent.map(id=>'<a class="record" href="'+route(id)+'">'+keyIcon(id)+'<strong>'+meta(id)[0]+'</strong><span>'+meta(id)[3]+'</span><span>本次会话</span>'+icon('arrow-up-right',16)+'</a>').join('') :
      '<div class="empty">'+icon('history',24)+'暂无使用记录</div>')+'</section>';
  }
  function home() {
    const ids=active==='favorites'?fav:keys;
    const all=active==='index';
    $('main').innerHTML='<div class="home">'+(active==='recent'?'':'<div class="section-head"><h1>'+(all?'全部工具':'我的收藏')+'<small>'+ids.length+'</small></h1>'+
      '<div class="seg" role="group" aria-label="视图">'+ib('layout-grid','网格视图','data-list="false" aria-pressed="'+!list+'"',16)+ib('list','列表视图','data-list="true" aria-pressed="'+list+'"',17)+'</div></div>'+
      (ids.length?'<div class="tools '+(list?'list':'')+'">'+ids.map(id=>'<article><a href="'+route(id)+'">'+keyIcon(id)+'<strong>'+meta(id)[0]+'</strong><span class="desc">'+meta(id)[2]+'</span></a>'+star(id)+'</article>').join('')+'</div>':
      '<div class="empty">'+icon('star',26)+'暂无收藏<a href="index.html">全部工具</a></div>'))+
      (active!=='favorites'?recentBlock():'')+'</div>';
  }
  function settings() {
    $('main').innerHTML='<div class="prefs"><h1>软件设置</h1><h2>外观</h2><div class="pref"><strong>主题</strong><div class="seg">'+
      '<button data-theme-choice="light">'+icon('sun',16)+'浅色</button><button data-theme-choice="dark">'+icon('moon',16)+'深色</button></div></div>'+
      '<div class="pref"><strong>显示语言</strong><span>简体中文</span></div>'+
      '<div class="pref"><strong>侧边栏</strong><div class="seg">'+['展开','折叠'].map((s,i)=>'<button data-rail="'+i+'" aria-pressed="'+(slim===!!i)+'">'+s+'</button>').join('')+'</div></div>'+
      '<h2>数据与隐私</h2><div class="pref"><strong>处理方式</strong><span class="verified">'+icon('shield-check',16)+'本地离线</span></div>'+
      '<div class="pref"><strong>输入和输出</strong><span>不保存</span></div>'+
      '<div class="pref"><strong>最近使用</strong><span>仅本次会话</span><button class="btn" data-clear '+(!recent.length?'disabled':'')+'>'+icon('trash-2',15)+'清空</button></div>'+
      '<div class="pref"><strong>收藏工具</strong><a href="index.html#favorites">'+fav.length+' 项 '+icon('chevron-right',14)+'</a></div></div>';
    drawTheme();
  }
  function rail(open=false) {
    root.classList.toggle('slim',slim);
    const overlay=mobile.matches && open;
    root.classList.toggle('overlay',overlay);
    $('#rail').inert=mobile.matches&&!overlay;
    $('#work').inert=overlay;
    const expanded=mobile.matches?overlay:!slim;
    $('#fold').title=expanded?'折叠导航':'展开导航';
    $('#fold').setAttribute('aria-expanded',expanded);
    $('#fold').setAttribute('aria-label',$('#fold').title);
    document.querySelectorAll('[data-rail]').forEach(b=>b.setAttribute('aria-pressed',slim===!!Number(b.dataset.rail)));
    if(overlay) $('#rail a').focus();
  }
  function render() {
    active=view();
    if(keys.includes(active)) {
      recent=[active,...recent.filter(i=>i!==active)];
      save('recent',recent,true);
    }
    document.title=meta(active)[0]+' · DevBox 交互原型';
    $('nav').innerHTML=['index','favorites','recent'].map(navLink).join('')+'<div class="group-title"><span>开发工具</span></div>'+keys.map(navLink).join('');
    $('#footnav').innerHTML=navLink('settings');
    $('#crumb').innerHTML='<strong>'+meta(active)[0]+'</strong>'+(tools[active]?star(active):'');
    $('#status').innerHTML=icon('lock-keyhole',13)+'不保存输入与输出';
    $('main').replaceChildren();$('main').scrollTop=0;
    const ui={icon,ib,copy,toast};
    if(page==='index')home();
    else if(page==='settings')settings();
    else {
      const body=document.createElement('div');body.className='canvas';
      $('main').append(body);
      if(page==='timestamp')window.renderTime(body,ui);
      else window.renderStudio(active,body,ui);
    }
    drawTheme(); rail();
  }

  const picker=$('#picker'), field=$('.find input');
  let pos=0;
  function matches() {
    const term=field.value.trim().toLowerCase();
    pos=0;
    const found=[...keys,'index','favorites','recent','settings'].filter(id=>
      [meta(id)[0],meta(id)[2],meta(id)[4],id].join(' ').toLowerCase().includes(term));
    $('#matches').innerHTML=found.map(id=>'<a href="'+route(id)+'">'+icon(meta(id)[1])+'<strong>'+meta(id)[0]+'</strong>'+icon('corner-down-left',15)+'</a>').join('')+
      ('切换主题 深色 浅色 theme'.includes(term)?'<button data-toggle>'+icon('moon')+'<strong>切换主题</strong>'+icon('corner-down-left',15)+'</button>':'');
    if(!$('#matches').children.length)$('#matches').innerHTML='<div class="empty" role="status">没有匹配的工具或操作</div>';
    select(0);
  }
  function select(delta) {
    const rows=[...document.querySelectorAll('#matches :is(a,button)')];
    if(!rows.length)return;
    pos=(pos+delta+rows.length)%rows.length;
    rows.forEach((el,i)=>el.classList.toggle('picked',i===pos));
    rows[pos].scrollIntoView({block:'nearest'});
  }
  function search() {
    rail();field.value='';picker.showModal();matches();field.focus();
  }
  field.oninput=matches;
  field.onkeydown=e=>{
    if(e.isComposing)return;
    if(e.key==='Escape'){e.preventDefault();picker.close();return}
    if(['ArrowDown','ArrowUp','Enter'].includes(e.key)){
      e.preventDefault();
      if(e.key==='Enter')$('#matches .picked')?.click();
      else select(e.key==='ArrowDown'?1:-1);
    }
  };
  picker.onclick=e=>{
    if(e.target.closest('a,[data-close],[data-toggle]')||e.target===picker)picker.close();
    if(e.target.closest('[data-toggle]'))setTheme();
  };
  picker.onclose=()=>{field.value='';$('#matches').replaceChildren()};
  $('#search').onclick=search;
  $('#theme').onclick=()=>setTheme();
  $('#fold').onclick=()=>{
    if(!mobile.matches){slim=!slim;save('slim',slim,true)}
    rail(true);
  };
  $('#scrim').onclick=()=>{rail();$('#fold').focus()};
  mobile.addEventListener('change',()=>rail());
  document.addEventListener('click',e=>{
    if(e.target.closest('#rail a'))rail();
    const b=e.target.closest('button');if(!b)return;
    const d=b.dataset;
    if(d.star) {
      fav=fav.includes(d.star)?fav.filter(id=>id!==d.star):[...fav,d.star];
      save('stars',fav);$('#favCount').textContent=fav.length;
      if(active==='favorites')home();
      else {b.outerHTML=star(d.star);$('[data-star="'+d.star+'"]')?.focus({preventScroll:true})}
    }
    if(d.themeChoice)setTheme(d.themeChoice);
    if(d.rail!==undefined){slim=d.rail==='1';save('slim',slim,true);rail()}
    if(d.list){list=d.list==='true';save('list',list,true);home();$('[data-list="'+list+'"]').focus()}
    if(d.clear!==undefined) {
      recent=[];save('recent',[],true);
      if(page==='settings')settings();else home();
      toast('已清空最近使用');
    }
  });
  document.addEventListener('keydown',e=>{
    if(e.isComposing)return;
    if(e.key==='Escape'&&root.classList.contains('overlay')){rail();$('#fold').focus()}
    if(!(e.ctrlKey||e.metaKey))return;
    if(e.key.toLowerCase()==='k'){e.preventDefault();if(!picker.open)search();return}
    if(picker.open || root.classList.contains('overlay'))return;
    if(e.key==='Enter'){e.preventDefault();$('main [data-run]')?.click()}
    if(e.key.toLowerCase()==='b'){e.preventDefault();$('#fold').click()}
    if(e.key===','){e.preventDefault();location.href=route('settings')}
  });
  addEventListener('hashchange',render);
  addEventListener('pageshow',e=>{if(e.persisted)location.reload()});
  render();
})();
