// Fixed design fixtures only. Never parse, transform or execute user input.
window.renderStudio = (id, root, {icon,ib,copy,toast}) => {
  const $ = s => root.querySelector(s);
  const fixed = (s) => s.replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;');
  const mainButton=(name,label)=>'<button class="btn primary" data-run>'+icon(name,16)+label+'</button>';
  const clearButton=ib('trash-2','清空','data-empty');
  const segments=(values,attr)=>'<div class="seg">'+values.map((v,i)=>'<button '+attr+'="'+i+'" aria-pressed="'+(!i)+'">'+v+'</button>').join('')+'</div>';
  if(id==='uuid'){
    const values=['ee9db297-48c6-4974-92ff-68eabeabf9d1','a2766c4e-1b7b-48fb-8e98-cd52ab31aad2','3bb48a28-962b-437f-83fe-60fc62232727'];
    let idx=0;
    root.innerHTML='<div class="bar"><h2>UUID v4</h2><span class="tag">模拟输出</span><div class="push"></div>'+mainButton('refresh-cw','生成示例')+'</div>'+
      '<div class="uuid-field"><output>'+values[0]+'</output>'+ib('copy','复制示例','data-copy')+clearButton+'</div>';
    $('[data-run]').onclick=()=>{$('output').textContent=values[++idx%values.length];$('[data-copy]').disabled=false};
    $('[data-copy]').onclick=()=>copy($('output').textContent);
    $('[data-empty]').onclick=()=>{$('output').textContent='';$('[data-copy]').disabled=true};
    return;
  }

  const json='{"project":"DevBox","version":"0.1",\n"local":true,"tools":["JSON","UUID"],\n"settings":{"theme":"light","indent":2}}';
  const full='{\n  "project": "DevBox",\n  "version": "0.1",\n  "local": true,\n  "tools": [\n    "JSON",\n    "UUID"\n  ],\n  "settings": {\n    "theme": "light",\n    "indent": 2\n  }\n}';
  const large='{"z":9007199254740993,"a":1e+30,"z":-0,"n":1.00,"s":"\\u4E2D\\/文"}';
  const largePretty='{\n  "z": 9007199254740993,\n  "a": 1e+30,\n  "z": -0,\n  "n": 1.00,\n  "s": "\\u4E2D\\/文"\n}';
  const before='{\n  "app": "DevBox",\n  "version": "0.1",\n  "theme": "light",\n  "indent": 2,\n  "debug": false\n}';
  const after='{\n  "app": "DevBox",\n  "version": "0.1",\n  "theme": "dark",\n  "indent": 2,\n  "offline": true\n}';
  const isDiff=id==='diff', isRegex=id==='regex', isCodec=['encoding','url'].includes(id);
  const presets={
    json:[
      ['常规示例',json,full,'{"project":"DevBox","version":"0.1","local":true,"tools":["JSON","UUID"],"settings":{"theme":"light","indent":2}}'],
      ['保真示例',large,largePretty,large],
      ['语法错误','{\n  "name": "DevBox",\n}',null,'第 3 行，第 1 列：请移除上一行末尾的逗号'],
      ['输入超限',json,null,'输入超限 · 5 MiB > 4 MiB，缩小输入后重试（模拟）'],
      ['输出超限',json,null,'输出超限 · 排版结果超过 4 MiB，未输出。可改用压缩或校验（模拟）']
    ],
    encoding:[['常规示例','中文','5Lit5paH'],['非法编码','YQ=!',null,'Base64 字符或填充无效']],
    url:[['常规示例','中 文+/','%E4%B8%AD%20%E6%96%87%2B%2F'],['非法编码','%G1',null,'无效的百分号编码']],
    hash:[['标准样例','abc','ba7816bf8f01cfea414140de5dae2223b00361a396177a9cb410ff61f20015ad','900150983cd24fb0d6963f7d28e17f72']],
    regex:[['捕获组示例','a1 a2','01    a1    位置 0    组 1: 1\n02    a2    位置 3    组 1: 2'],['无匹配','abc',''],['语法错误','a1 a2',null,'表达式错误：缺少右方括号'],['超时','a1 a2',null,'超过示例时间预算 · 匹配已停止']],
    diff:[['修改示例',before,after],['无差异',before,before],['换行差异',before,before],['超限',before,after]]
  }[id];
  const runLabels={json:['align-left','格式化'],encoding:['play','执行'],url:['play','执行'],hash:['hash','计算'],regex:['play','测试'],diff:['git-compare-arrows','对比']};
  const extras={
    json:'<button class="btn" data-action="compact">'+icon('minimize-2',15)+'压缩</button><button class="btn" data-action="check">'+icon('circle-check',16)+'校验</button>',
    encoding:segments(['编码','解码'],'data-mode'),url:segments(['编码','解码'],'data-mode'),
    hash:segments(['SHA-256','MD5'],'data-mode'),
    regex:'<span class="tag">ECMAScript</span>',
    diff:ib('arrow-right-left','交换左右','data-swap')
  };
  function editor(side,title,readOnly) {
    return '<section class="editor '+side+'"><div class="ed-title"><strong>'+title+'</strong><span class="ed-meta"></span>'+
      ib('copy','复制'+title,'data-copy')+'</div><div class="ed-frame">'+
      '<pre class="gutter" aria-hidden="true"></pre><pre class="ink" aria-hidden="true"></pre>'+
      '<textarea spellcheck="false" wrap="off" autocomplete="off" aria-label="'+title+'" '+(readOnly?'readonly':'')+'></textarea></div>'+
      '<div class="ed-foot"><span></span><span>UTF-8</span></div></section>';
  }
  root.classList.add('studio');
  root.innerHTML='<div class="bar">'+
    (isCodec?'<div class="seg"><a href="encoding.html" aria-current="'+(id==='encoding')+'">Base64</a><a href="encoding.html#url" aria-current="'+(id==='url')+'">URL</a></div>':'')+
    mainButton(...runLabels[id])+(extras[id]||'')+'<div class="push"></div>'+
    '<select aria-label="原型示例">'+presets.map((x,i)=>'<option value="'+i+'">'+x[0]+'</option>').join('')+'</select>'+
    ib('rotate-ccw','重置当前示例','data-reset')+clearButton+'</div>'+
    (isRegex?'<div class="pattern"><label for="pat">表达式</label><input id="pat" autocomplete="off" spellcheck="false">'+
    ['全局','忽略大小写','多行'].map((n,i)=>'<button class="btn" aria-pressed="'+!i+'" title="'+n+'" aria-label="'+n+'">'+'gim'[i]+'</button>').join('')+'</div>':'')+
    '<div class="split">'+editor('left',isDiff?'原始文本':isRegex?'测试文本':'输入',false)+
    '<div class="divider" tabindex="0" role="separator" aria-label="调整分栏" aria-orientation="vertical" aria-valuenow="50" aria-valuemin="30" aria-valuemax="70">'+icon('grip-vertical',14)+'</div>'+
    editor('right',isDiff?'对比文本 · 模拟':isRegex?'匹配结果 · 模拟':'输出 · 模拟',!isDiff)+'</div>'+
    '<div class="message" role="status"></div>'+
    (id==='hash'?'<small class="caution">MD5 仅作兼容校验，不适用于密码存储或安全认证。</small>':'');
  const left=$('.left textarea'),right=$('.right textarea'), notice=$('.message'), pick=$('select');
  let sample, timer, mode=0, swapped=false, matched=false;
  const paintJSON=line=>fixed(line).replace(/("(?:[^"\\]|\\.)*")(\s*:)?|(-?\d+(?:\.\d+)?(?:e[+-]?\d+)?|true|false|null)/gi,(v,str,colon)=>
    '<span class="'+(colon?'prop':str?'string':'digit')+'">'+v+'</span>');
  function paint(input) {
    const pane=input.closest('.editor'), value=input.value, rows=value.split('\n');
    const marked=isDiff&&matched && pick.value==='0';
    const style=id==='json'||isDiff?paintJSON:fixed;
    pane.querySelector('.ink').innerHTML=rows.map((line,i)=>{
      if(marked && (i===3||i===5))return '<span class="change">'+style(line)+'</span>';
      return style(line);
    }).join('\n')+'\n';
    pane.querySelector('.gutter').textContent=rows.map((_,i)=>marked&&(i===3||i===5)?(input===left?'− ':'+ ')+(i+1):i+1).join('\n');
    pane.querySelector('[data-copy]').disabled=!value;
    pane.querySelector('.ed-foot span').textContent=rows.length+' 行 · '+value.length+' 码元';
    pane.querySelector('.ed-meta').textContent=isDiff?(pick.value==='2'&&((input===left)!==swapped)?'CRLF':'LF'):id==='json'?'JSON':id==='hash'&&input===right?(mode?'MD5':'SHA-256'):'';
    input.onscroll();
  }
  function say(kind,message) {
    const symbols={ok:'circle-check',error:'circle-alert',idle:'info',busy:'loader-circle'};
    notice.className='message '+kind;
    notice.innerHTML=icon(symbols[kind],16)+'<span>'+(kind==='ok'?'模拟 · ':'')+message+'</span>'+(kind==='busy'?'<button class="subtle" data-stop>取消</button>':'');
    if(kind==='busy')$('[data-stop]').onclick=()=>invalidate('已取消');
  }
  function invalidate(text='输入已更改 · 待执行') {
    clearTimeout(timer);matched=false;
    if(!isDiff)right.value='';
    say('idle',text);paint(left);paint(right);
  }
  function show(action) {
    let [label,input,out,other]=sample;
    if(swapped)[input,out]=[out,input];
    if(isCodec && mode && out!==null)[input,out]=[out,input];
    if(!left.value&&!right.value){
      if(id==='hash'){
        right.value=mode?'d41d8cd98f00b204e9800998ecf8427e':'e3b0c44298fc1c149afbf4c8996fb92427ae41e4649b934ca495991b7852b855';
        paint(right);
        return say('ok','空串摘要 · 示例结果');
      }
      if(isCodec)return say('ok','空串示例 · 结果为空串');
      return say(isDiff?'ok':'idle',isDiff?'两侧均为空 · 无差异':'请输入文本');
    }
    if(left.value!==input || (isDiff&&right.value!==out) ||
       (isRegex&&($('#pat').value!==(pick.value==='2'?'[':'a(\\d)')||[...root.querySelectorAll('.pattern button')].some((b,i)=>b.getAttribute('aria-pressed')!==String(!i)))))
      return say('idle','仅内置示例提供模拟结果，当前内容未计算');
    if(isDiff && pick.value==='3')return say('error','右侧文本超限 · 未执行对比（模拟）');
    if(id==='json'&&pick.value==='4'&&action!=='run')out=other=presets[0][3];
    if(out===null)return say('error',other);
    if(id==='json'&&action==='check')return say('ok','校验通过 · 示例 JSON 有效');
    matched=true;
    if(!isDiff) right.value=(id==='hash'&&mode)||action==='compact'?other:out;
    paint(left);paint(right);
    say('ok',isDiff?['2 行修改 · LF','无差异','换行风格不同 · 文本内容相同'][Number(pick.value)]:
      isRegex?(out?'2 项匹配 · 示例捕获组':'0 项匹配'):id==='json'?(action==='compact'?'已压缩':'已格式化')+' · 示例 JSON 有效':'示例结果 · '+label);
  }
  function run(action='run') {
    invalidate();say('busy','模拟处理中…');
    timer=setTimeout(()=>show(action),isRegex&&pick.value==='3'?1500:550);
  }
  function loadSample() {
    invalidate();swapped=false;sample=presets[Number(pick.value)];
    if(isCodec&&sample[2]===null)mode=1;
    root.querySelectorAll('[data-mode]').forEach(b=>b.setAttribute('aria-pressed',mode===Number(b.dataset.mode)));
    left.value=isCodec&&mode&&sample[2]!==null?sample[2]:sample[1];
    if(isDiff)right.value=sample[2];
    if(isRegex){
      $('#pat').value=pick.value==='2'?'[':'a(\\d)';
      root.querySelectorAll('.pattern button').forEach((b,i)=>b.setAttribute('aria-pressed',!i));
    }
    paint(left);paint(right);show('run');
  }
  [left,right].forEach(input=>{
    const pane=input.closest('.editor');
    input.onscroll=()=>{
      pane.querySelector('.gutter').style.transform='translateY(-'+input.scrollTop+'px)';
      const ink=pane.querySelector('.ink');
      ink.style.transform='translate(-'+input.scrollLeft+'px,-'+input.scrollTop+'px)';
      ink.style.setProperty('--scroll',input.scrollLeft+'px');
    };
    input.oninput=()=>invalidate();
    pane.querySelector('[data-copy]').onclick=()=>copy(input.value);
  });
  if(isRegex){
    $('#pat').oninput=()=>invalidate();
    root.querySelectorAll('.pattern button').forEach(b=>b.onclick=()=>{b.setAttribute('aria-pressed',b.getAttribute('aria-pressed')!=='true');invalidate()});
  }
  if(isDiff)$('[data-swap]').onclick=()=>{
    [left.value,right.value]=[right.value,left.value];swapped=!swapped;run();
  };
  pick.onchange=loadSample;$('[data-reset]').onclick=loadSample;
  $('[data-run]').onclick=()=>run();
  root.querySelectorAll('[data-action]').forEach(b=>b.onclick=()=>run(b.dataset.action));
  root.querySelectorAll('[data-mode]').forEach(b=>b.onclick=()=>{
    const previous=mode;
    mode=Number(b.dataset.mode);
    if(previous===mode)return;
    const prior=isCodec&&previous&&sample[2]!==null?sample[2]:sample[1];
    if(left.value!==prior){
      root.querySelectorAll('[data-mode]').forEach(c=>c.setAttribute('aria-pressed',b===c));
      invalidate('选项已更改 · 待执行');
      return;
    }
    if(isCodec&&pick.value==='1'&&!mode)pick.value='0';
    loadSample();
  });
  $('[data-empty]').onclick=()=>{
    left.value=right.value=''; if(isRegex)$('#pat').value='';
    invalidate('已清空');left.focus();
  };
  const split=$('.split'), grip=$('.divider');
  let ratio=50;
  function size(n) {
    ratio=Math.max(30,Math.min(70,Math.round(n)));
    split.style.setProperty('--share',ratio+'%');grip.setAttribute('aria-valuenow',ratio);
  }
  grip.onpointerdown=e=>grip.setPointerCapture(e.pointerId);
  grip.onpointermove=e=>{
    if(!grip.hasPointerCapture(e.pointerId))return;
    const rect=split.getBoundingClientRect();
    size((e.clientX-rect.left)/rect.width*100);
  };
  grip.ondblclick=()=>size(50);
  grip.onkeydown=e=>{
    if(['ArrowLeft','ArrowRight','Home','End'].includes(e.key)){
      e.preventDefault();size(({ArrowLeft:ratio-5,ArrowRight:ratio+5,Home:30,End:70})[e.key]);
    }
  };
  loadSample();
};
