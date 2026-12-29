// Only the clock is live. The converter previews fixed review cases, never arbitrary input.
window.renderTime = function (root, ui) {
  const copy = label => `<button class="icon-btn" type="button" aria-label="复制${label}" title="复制${label}">${ui.icon('copy', 16)}</button>`;
  const arrow = ui.icon('arrow-right', 15);
  const page = document.createElement('div');
  page.className = 'tm-page';
  page.innerHTML = `
    <div class="tm-clock">
      <div>
        <div class="tm-caption">${ui.icon('clock', 15)} 当前时间戳 <span>秒</span></div>
        <div class="tm-live"><time></time>${copy('当前时间戳')}</div>
      </div>
      <div>
        <div class="tm-caption">系统本地时间 <span class="tm-location"></span></div>
        <div class="tm-live"><time></time>${copy('本地时间')}</div>
      </div>
    </div>
    <div class="tm-toolbar">
      <div class="tm-mode" role="group" aria-label="转换方向">
        <button type="button" aria-pressed="true">时间戳 ${arrow} 日期时间</button>
        <button type="button" aria-pressed="false">日期时间 ${arrow} 时间戳</button>
      </div>
      <label>原型示例
        <select class="tm-case">
          <option value="normal">常规转换</option>
          <option value="gap">夏令时跳时</option>
          <option value="fold">夏令时回拨</option>
          <option value="invalid">非法日期</option>
          <option value="millisecond">毫秒精度 · 1123 ms</option>
          <option value="negative">负时间戳 · -1 ms</option>
          <option value="offsetRange">偏移越界 · +14:30</option>
          <option value="offsetMinute">分钟非法 · +05:60</option>
        </select>
      </label>
    </div>
    <div class="tm-converter">
      <form class="tm-fields" autocomplete="off">
        <label class="tm-field"><span class="tm-label"></span>
          <input class="tm-value" type="text" spellcheck="false">
        </label>
        <div class="tm-pair">
          <label class="tm-field">时间戳单位
            <select class="tm-unit">
              <option value="s">秒 (s)</option>
              <option value="ms">毫秒 (ms)</option>
            </select>
          </label>
          <label class="tm-field">时区
            <select class="tm-zone">
              <option value="local">系统本地</option>
              <option value="utc">UTC</option>
              <option value="east">UTC+08:00</option>
              <option value="fixed">固定偏移</option>
            </select>
          </label>
        </div>
        <label class="tm-field tm-extra" hidden>固定偏移
          <input class="tm-offset" value="+05:30" placeholder="+05:30" spellcheck="false">
        </label>
        <div class="tm-actions">
          <button class="btn primary" type="submit" data-run>转换 ${arrow}</button>
          <button class="icon-btn tm-clear" type="button" title="清空输入和结果" aria-label="清空输入和结果">${ui.icon('trash-2', 16)}</button>
          <button class="btn tm-reset" type="button">重置示例</button>
        </div>
      </form>
      <section class="tm-output" aria-label="转换结果">
        <div class="tm-head"><span>转换结果 · 模拟</span>${copy('转换结果')}</div>
        <div class="tm-preview" role="status"></div>
        <div class="tm-choices" role="group" aria-label="选择具体偏移" hidden>
          <button class="btn" type="button" aria-pressed="false">UTC-04:00 · 05:30 UTC</button>
          <button class="btn" type="button" aria-pressed="false">UTC-05:00 · 06:30 UTC</button>
        </div>
      </section>
    </div>`;
  root.append(page);
  const find = selector => page.querySelector(selector);
  const input = find('.tm-value');
  const unit = find('.tm-unit');
  const zone = find('.tm-zone');
  const offset = find('.tm-offset');
  const example = find('.tm-case');
  const preview = find('.tm-preview');
  const choices = find('.tm-choices');
  const copyResult = find('.tm-head button');
  const directions = page.querySelectorAll('.tm-mode button');
  const region = Intl.DateTimeFormat().resolvedOptions().timeZone;
  const local = new Intl.DateTimeFormat('sv-SE', { dateStyle: 'short', timeStyle: 'medium', hourCycle: 'h23' });
  find('.tm-location').textContent = region;
  const clock = page.querySelectorAll('time');
  function tick() {
    const now = new Date();
    clock[0].textContent = Math.floor(now.getTime() / 1000);
    clock[1].textContent = local.format(now);
  }
  tick();
  const timer = setInterval(() => page.isConnected ? tick() : clearInterval(timer), 1000);
  clock.forEach(time => time.nextElementSibling.onclick = () => ui.copy(time.textContent));

  // The device supplies only the local display of this fixed instant.
  const sample = new Date('2025-01-01T00:00:00Z');
  const zonePart = new Intl.DateTimeFormat('en', { timeZoneName: 'longOffset' })
    .formatToParts(sample).find(part => part.type === 'timeZoneName');
  const localOffset = zonePart?.value.replace('GMT', 'UTC');
  const fixtures = {
    local: [local.format(sample), region + ' · ' + localOffset],
    utc: ['2025-01-01 00:00:00', 'UTC'],
    east: ['2025-01-01 08:00:00', 'UTC+08:00'],
    fixed: ['2025-01-01 05:30:00', 'UTC+05:30']
  };
  const dates = { gap: '2024-03-10 02:30:00', fold: '2024-11-03 01:30:00', invalid: '2025-02-29 00:00:00' };
  const fractions = {
    millisecond: { stamp: '1123', zone: 'east', ms: '1970-01-01 08:00:01.123', s: '1970-01-01 08:18:43' },
    negative: { stamp: '-1', zone: 'utc', ms: '1969-12-31 23:59:59.999', s: '1969-12-31 23:59:59' }
  };
  const invalidOffsets = { offsetRange: '+14:30', offsetMinute: '+05:60' };
  const offsets = ['UTC-04:00', 'UTC-05:00'];
  const repeat = ['1730611800', '1730615400'];
  let reverse = false;
  const dst = () => ['gap', 'fold'].includes(example.value);
  const stamp = seconds => unit.value === 's' ? seconds : seconds + '000';
  function expected() {
    const fraction = fractions[example.value];
    if (fraction) return reverse ? fraction.ms : fraction.stamp;
    return reverse ? dates[example.value] || fixtures[zone.value][0] : stamp('1735689600');
  }
  function message(text, error = false, field = input) {
    copyResult.disabled = true;
    copyResult.onclick = null;
    choices.hidden = true;
    preview.classList.toggle('tm-error', error);
    preview.innerHTML = error ? ui.icon('circle-alert', 17) : '';
    preview.append(text);
    for (const control of [input, offset, unit]) {
      control.setAttribute('aria-invalid', String(error && control === field));
    }
  }
  function showResult(value, label) {
    const detail = document.createElement('div');
    const number = document.createElement('strong');
    number.textContent = value;
    detail.textContent = label;
    preview.replaceChildren(number, detail);
    copyResult.disabled = false;
    copyResult.onclick = () => ui.copy(value);
  }
  function run(choice = null) {
    message('');
    if (!input.value.trim()) return message(reverse ? '请输入日期时间。' : '请输入时间戳。', true);
    if (zone.value === 'fixed') {
      if (offset.value === invalidOffsets.offsetRange) {
        return message('固定偏移超出 UTC-12:00 至 UTC+14:00 的范围。示例可改为 +05:30。', true, offset);
      }
      if (offset.value === invalidOffsets.offsetMinute) {
        return message('固定偏移的分钟必须为 00 至 59。示例可改为 +05:30。', true, offset);
      }
    }
    if (input.value !== expected() || (zone.value === 'fixed' && offset.value !== '+05:30')) {
      return message('当前值不属于固定示例，原型未计算。可重置示例。');
    }
    const fraction = fractions[example.value];
    if (fraction) {
      if (reverse && unit.value === 's') {
        return message('日期时间包含毫秒，转换为整数秒会损失精度。请改用毫秒。', true, unit);
      }
      const label = fixtures[fraction.zone][1];
      if (reverse) return showResult(fraction.stamp, '毫秒 (ms) · ' + label);
      return showResult(fraction[unit.value], label);
    }
    if (example.value === 'invalid') return message('2025 年 2 月没有 29 日，请修正日期。', true);
    if (dst()) {
      if (example.value === 'gap') return message('纽约夏令时跳时，02:30 不存在。请修正时间或改用固定偏移。', true);
      choices.hidden = false;
      [...choices.children].forEach((button, i) => button.setAttribute('aria-pressed', String(i === choice)));
      if (choice === null) {
        preview.textContent = '纽约夏令时回拨，01:30 出现两次。请选择偏移。';
        return;
      }
      return showResult(stamp(repeat[choice]), unit.selectedOptions[0].text + ' · ' + offsets[choice]);
    }
    if (zone.value === 'local' && (!region || !localOffset)) return message('本地时区不可用，请选择 UTC 或固定偏移。', true);
    const [date, label] = fixtures[zone.value];
    if (reverse) showResult(stamp('1735689600'), unit.selectedOptions[0].text + ' · ' + label);
    else showResult(date, label);
  }
  function loadSample() {
    directions.forEach((button, i) => button.setAttribute('aria-pressed', String(Boolean(i) === reverse)));
    find('.tm-label').textContent = reverse ? '日期时间' : 'Unix 时间戳';
    input.placeholder = reverse ? 'YYYY-MM-DD HH:mm:ss' : '输入时间戳';
    zone.options[0].textContent = dst() ? '模拟本地 · 纽约' : '系统本地';
    find('.tm-extra').hidden = zone.value !== 'fixed';
    offset.value = invalidOffsets[example.value] || '+05:30';
    input.value = expected();
    run();
  }
  example.onchange = () => {
    const fraction = fractions[example.value];
    if (example.value !== 'normal') reverse = Boolean(dates[example.value]);
    if (fraction) unit.value = 'ms';
    zone.value = fraction?.zone || (invalidOffsets[example.value] ? 'fixed' : 'local');
    loadSample();
  };
  directions.forEach((button, i) => button.onclick = () => {
    if (reverse === Boolean(i)) return;
    reverse = Boolean(i);
    if (fractions[example.value]) unit.value = 'ms';
    else example.value = 'normal';
    loadSample();
  });
  zone.onchange = () => {
    const preserve = dst() || ![...Object.values(fixtures).map(v => v[0]), stamp('1735689600')].includes(input.value);
    example.value = 'normal';
    if (preserve) {
      zone.options[0].textContent = '系统本地';
      find('.tm-extra').hidden = zone.value !== 'fixed';
      run();
      return;
    }
    loadSample();
  };
  unit.onchange = () => {
    if (!reverse && ['1735689600', '1735689600000'].includes(input.value)) input.value = expected();
    run();
  };
  [...choices.children].forEach((button, i) => button.onclick = () => run(i));
  input.oninput = offset.oninput = () => message('等待转换');
  find('form').onsubmit = event => { event.preventDefault(); run(); };
  find('.tm-reset').onclick = loadSample;
  find('.tm-clear').onclick = () => {
    input.value = '';
    message('等待输入');
    input.focus();
  };
  loadSample();
};
