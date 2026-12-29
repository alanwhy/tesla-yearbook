'use strict';

const $ = (selector) => document.querySelector(selector);
const all = (selector) => [...document.querySelectorAll(selector)];
const number = (value, digits = 0) => Number(value).toLocaleString('zh-CN', {maximumFractionDigits: digits, minimumFractionDigits: digits});
const monthDay = (date) => `${Number(date.slice(5, 7))} 月 ${Number(date.slice(8, 10))} 日`;
const duration = (minutes) => `${Math.floor(minutes / 60)} 小时 ${minutes % 60} 分钟`;
let report, selectedMonth = 2, selectedMetric = 'km';
let toastTimer, posterUrl;

function toast(message) {
  const element = $('#toast');
  element.textContent = message;
  element.hidden = false;
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => { element.hidden = true; }, 3500);
}

function setText(selector, text) { $(selector).textContent = text; }

function renderSummary() {
  const {summary: s, charging: c, coverage, period, updates} = report;
  setText('#distance-value', number(s.distanceKm));
  setText('#trip-value', number(s.trips));
  setText('#hero-summary', `和 ITesla 一起，回看这 ${number(s.trips)} 次出发。`);
  setText('#calendar-days', s.drivingDays);
  setText('#charge-time', number(c.minutes / 60, 1));
  $('.battery').style.setProperty('--from', c.averageStartPercent + '%');
  $('.battery').style.setProperty('--to', c.averageEndPercent + '%');
  setText('#day-value', number(s.drivingDays));
  setText('#hour-value', number(s.drivingMinutes / 60, 1));
  setText('#period', `${period.start.replaceAll('-', '.')} — ${period.end.replaceAll('-', '.')} · 已记录片段`);
  setText('#energy-value', number(c.energyAddedKwh));
  setText('#charge-value', number(c.sessions));
  setText('#fast-value', number(c.fastSessions));
  setText('#battery-start', `${number(c.averageStartPercent)}%`);
  setText('#battery-end', `${number(c.averageEndPercent)}%`);
  setText('#memory-copy', `${updates.length} 条软件更新记录`);
  setText('#coverage-note', `${coverage.sampleDays} 天有车辆采样。4 月和 7 月缺失，9 月只有 ${report.months[8].sampleDays} 天采样。留白不代表没有出行。`);
  setText('#notes-coverage', `统计期：${period.start} 至 ${period.end}，数据截至 ${period.asOf.slice(0, 16).replace('T', ' ')}。共 ${period.days} 个自然日，其中 ${coverage.sampleDays} 天有车辆采样、${s.drivingDays} 天有行程。4 月、7 月无采样记录，其余月份也有缺口。`);
  setText('#closing-copy', `从 ${number(s.shortTrips)} 次不到 10 公里的短途，到一天开出 ${number(report.highlights.busiestDay.km)} 公里的远行。把这一年，收进一张海报。`);
  const bestMonth = report.months.reduce((a, b) => a.km > b.km ? a : b);
  selectedMonth = bestMonth.month;
  setText('#rhythm-copy', `${bestMonth.month} 月，开得最远`);
}

function renderMonths() {
  const chart = $('#month-chart');
  chart.replaceChildren();
  const max = Math.max(...report.months.map(m => m[selectedMetric]), 1);
  for (const month of report.months) {
    const button = document.createElement('button');
    button.className = `month-bar${month.samples ? '' : ' no-data'}`;
    button.type = 'button';
    button.dataset.month = String(month.month);
    button.setAttribute('aria-pressed', String(selectedMonth === month.month));
    const description = month.samples ? `${number(month.km, 1)} 公里，${month.trips} 次行程` : '没有采样记录';
    button.setAttribute('aria-label', `${month.month} 月：${description}`);
    const fill = document.createElement('span');
    fill.className = 'bar-fill';
    fill.style.height = `${Math.max(4, month[selectedMetric] / max * 82)}%`;
    const value = document.createElement('span');
    value.className = 'bar-value';
    value.textContent = month.samples ? number(month[selectedMetric]) : '无记录';
    fill.append(value);
    const label = document.createElement('span');
    label.className = 'bar-label';
    label.textContent = `${month.month}月`;
    button.append(fill, label);
    button.addEventListener('click', () => { selectedMonth = month.month; updateMonth(); });
    chart.append(button);
  }
  updateMonth();
}

function updateMonth() {
  const month = report.months.find(m => m.month === selectedMonth);
  $('#selected-month').replaceChildren(document.createTextNode(String(selectedMonth).padStart(2, '0')));
  const unit = document.createElement('span'); unit.textContent = '月'; $('#selected-month').append(unit);
  setText('#selected-km', month.samples ? number(month[selectedMetric], selectedMetric === 'km' ? 1 : 0) : '留白');
  setText('#selected-unit', month.samples ? (selectedMetric === 'km' ? '公里' : '次') : '');
  let caption = `${month.drivingDays} 天里出发 ${month.trips} 次，共行驶 ${number(month.km, 1)} 公里。`;
  if (!month.samples) caption = '这个月没有采样记录，实际行驶情况未知。';
  else if (month.sampleDays <= 3) caption = `本月只有 ${month.sampleDays} 天采样，不能代表整个月。`;
  setText('#month-caption', caption);
  all('.month-bar').forEach(b => b.setAttribute('aria-pressed', String(Number(b.dataset.month) === selectedMonth)));
}

function renderHours() {
  const peak = report.hours.reduce((a, b) => a.trips > b.trips ? a : b);
  setText('#hour-range', `${String(peak.hour).padStart(2, '0')}:00 – ${String(peak.hour + 1).padStart(2, '0')}:00`);
  setText('#hour-copy', `这一年，有 ${peak.trips} 次在这个时段出发。`);
  const percent = Math.round(report.summary.shortTrips / report.summary.trips * 100);
  setText('#short-copy', `${report.summary.shortTrips} 次行程不到 10 公里，占全部记录的 ${percent}%。`);
  $('#hour-chart').setAttribute('aria-label', `按出发时间统计，${report.hours.map(h => `${h.hour}点${h.trips}次`).join('，')}`);
  for (const hour of report.hours) {
    const bar = document.createElement('span');
    bar.className = `hour-bar${hour.hour === peak.hour ? ' peak' : ''}`;
    bar.style.height = `${Math.max(2, hour.trips / peak.trips * 100)}%`;
    bar.title = `${hour.hour}:00—${hour.hour + 1}:00，${hour.trips} 次出发`;
    $('#hour-chart').append(bar);
  }
}

function renderHighlight(key = 'longestTrip') {
  const h = report.highlights[key];
  setText('#highlight-km', number(h.km, 1));
  let text = `${monthDay(h.date)}，${h.startRegion}至${h.endRegion}，用时 ${duration(h.minutes)}。`;
  if (key === 'busiestDay') text = `${monthDay(h.date)}，${h.trips} 次出发，累计驾驶 ${duration(h.minutes)}。`;
  setText('#highlight-caption', text);
  all('[data-highlight]').forEach(b => b.setAttribute('aria-pressed', String(b.dataset.highlight === key)));
}

function renderRegions() {
  for (const region of report.regions) {
    const button = document.createElement('button');
    button.dataset.region = region.name;
    button.setAttribute('aria-pressed','false');
    button.textContent = `${region.name.slice(0,2)} · ${region.trips} 次`;
    $('.region-buttons').append(button);
  }
  const missing = report.summary.trips - report.summary.addressedTrips;
  setText('#region-note', `按已解析端点统计，可跨省重复计数。${missing} 次行程地址不全。`);
}

function renderMemory() {
  for (const update of report.updates) {
    const item = document.createElement('div'); item.className = 'update-item';
    const date = document.createElement('strong'); date.textContent = monthDay(update.date);
    const version = document.createElement('span'); version.textContent = update.version;
    item.append(date, version); $('#update-timeline').append(item);
  }
  const byDate = new Map(report.days.map(day => [day.date, day]));
  const first = new Date(`${report.period.start}T00:00:00Z`);
  const last = new Date(`${report.period.end}T00:00:00Z`);
  for (let day = new Date(first); day <= last; day.setUTCDate(day.getUTCDate() + 1)) {
    const key = day.toISOString().slice(0, 10);
    const entry = byDate.get(key);
    const dot = document.createElement('span'); dot.className = 'calendar-dot';
    dot.dataset.level = entry ? (entry.km >= 100 ? 4 : entry.km >= 35 ? 3 : entry.km >= 15 ? 2 : 1) : 0;
    dot.title = `${key}：${entry ? `${number(entry.km, 1)} 公里，${entry.trips} 次行程` : '无行程记录'}`;
    $('#calendar').append(dot);
  }
}

function bindNavigation() {
  const sections = all('[data-chapter]');
  const nav = $('.chapter-nav');
  const links = sections.map(section => {
    const link = document.createElement('a');
    link.href = '#' + section.id;
    link.textContent = section.dataset.chapter;
    nav.append(link);
    return link;
  });
  const frames = sections.map(section => section.querySelector('.copy'));
  let scheduled = false;
  const clamp = n => Math.max(0, Math.min(n, 1));
  const update = () => {
    scheduled = false;
    const bounds = sections.map(section => section.getBoundingClientRect());
    const index = Math.max(0, bounds.findLastIndex(rect => rect.top <= 1));
    const here = bounds[index];
    const p = Math.min(sections.length - 1, index + clamp(1 - here.bottom / innerHeight));
    const current = Math.round(p);
    window.driveChapter = p;
    nav.style.setProperty('--progress', p / (sections.length - 1));
    for (let i = 0; i < sections.length; i++) {
      const section = sections[i];
      const rel = bounds[i].top / innerHeight;
      const shift = rel > 0 ? rel : Math.min(0, rel + bounds[i].height / innerHeight - 1);
      const amount = clamp((.75 - Math.abs(shift)) / .48);
      const opacity = amount * amount * (3 - 2 * amount);
      frames[i].parentElement.style.setProperty('--clip', -shift * innerHeight + 'px');
      frames[i].style.setProperty('--fade', opacity);
      frames[i].style.setProperty('--reveal', clamp(1 - Math.max(0, shift) * 1.55));
      frames[i].style.setProperty('--drift', -Math.max(-1, Math.min(1, shift)) * 24 + 'vh');
      section.inert = i !== current;
      if (i === current) links[i].setAttribute('aria-current', 'true');
      else links[i].removeAttribute('aria-current');
    }
    window.dispatchEvent(new Event('drive:scroll'));
  };
  addEventListener('scroll', () => {
    if (!scheduled) { scheduled = true; requestAnimationFrame(update); }
  }, {passive: true});
  addEventListener('resize', update);
  addEventListener('pageshow', update);
  update();
}

function startDrive() {
  const host = $('#drive-scene');
  const loader = $('#ignition');
  const start = performance.now();
  let loaded = false, sceneReady = false, finished = false;
  function progress(value, caption) {
    if (finished) return;
    loader.style.setProperty('--percent', value + '%');
    setText('#start-percent', Math.floor(value) + '%');
    setText('#start-caption', caption);
  }
  function depart() {
    if (!loaded || !sceneReady || finished) return;
    clearTimeout(watchdog);
    progress(100, '准备就绪，出发！');
    finished = true;
    setTimeout(() => {
      document.body.classList.remove('starting');
      document.documentElement.dataset.ready = 'true';
      $('#report').setAttribute('aria-busy', 'false');
      document.querySelector('.site-head').inert = $('#report').inert = $('.dashboard').inert = false;
      setTimeout(() => loader.remove(), 650);
    }, Math.max(220, 1050 - (performance.now() - start)));
  }
  function fallback() {
    if (host.dataset.state === 'fallback') return;
    host.dataset.state = 'fallback';
    $('#still').src = 'scene-still.png?v=5';
    $('#still').hidden = false;
    $('#scenery').hidden = true;
    $('#scene-status').hidden = false;
    all('.tools .choices, #motion').forEach(el => el.hidden = true);
    $('#still').decode().catch(() => {}).finally(() => { sceneReady = true; depart(); });
    setTimeout(() => { sceneReady = true; depart(); }, 3500);
  }
  document.querySelector('.site-head').inert = $('#report').inert = $('.dashboard').inert = true;
  const watchdog = setTimeout(() => { if (!sceneReady) fallback(); }, 30000);
  addEventListener('drive:progress', e => progress(e.detail.progress, e.detail.label));
  addEventListener('drive:fallback', fallback);
  addEventListener('yearbook:scene-ready', () => { sceneReady = true; depart(); }, {once:true});
  addEventListener('yearbook:ready', () => { loaded = true; depart(); }, {once:true});
  progress(4, '唤醒 ITesla');
  import('./scene.js?v=5').catch(error => { console.warn(error); fallback(); });
  import('./map-view.js?v=5').catch(() => { setText('#map-loading', '地图未能载入，请刷新重试。'); });
}

function bindDialogs() {
  all('[data-open]').forEach(button => button.addEventListener('click', () => $(`#${button.dataset.open}`).showModal()));
  all('[data-close]').forEach(button => button.addEventListener('click', () => button.closest('dialog').close()));
  all('dialog').forEach(dialog => dialog.addEventListener('click', event => {
    if (event.target !== dialog) return;
    const r = dialog.getBoundingClientRect();
    if (event.clientX < r.left || event.clientX > r.right || event.clientY < r.top || event.clientY > r.bottom) dialog.close();
  }));
}

async function makePoster() {
  const button = $('#poster-button');
  button.disabled = true;
  try {
    if (posterUrl) URL.revokeObjectURL(posterUrl);
    const canvas = document.createElement('canvas'); canvas.width = 1080; canvas.height = 1660;
    const ctx = canvas.getContext('2d');
    if (!ctx) throw new Error('Canvas unavailable');
    ctx.fillStyle = '#0b1321'; ctx.fillRect(0, 0, 1080, 1660);
    const image = new Image();
    const live = window.yearbookScene && $('#drive-scene').dataset.state === 'ready';
    image.src = live ? window.yearbookScene.snapshot() : new URL('scene-still.png?v=5', location.href).href;
    await image.decode();
    const xScale = Math.max((live ? 1080 : 1740) / image.naturalWidth, 670 / image.naturalHeight);
    const drawWidth = image.naturalWidth * xScale, drawHeight = image.naturalHeight * xScale;
    ctx.save(); ctx.beginPath(); ctx.rect(0, 490, 1080, 670); ctx.clip();
    ctx.drawImage(image, live ? (1080 - drawWidth) / 2 : 1080 - drawWidth, 490 + (670 - drawHeight) / 2, drawWidth, drawHeight); ctx.restore();
    const blend = ctx.createLinearGradient(0, 490, 0, 660); blend.addColorStop(0, '#0b1321'); blend.addColorStop(1, '#0b132100'); ctx.fillStyle = blend; ctx.fillRect(0, 490, 1080, 170);
    const lowerBlend = ctx.createLinearGradient(0, 1000, 0, 1160); lowerBlend.addColorStop(0, '#0b132100'); lowerBlend.addColorStop(1, '#0b1321'); ctx.fillStyle = lowerBlend; ctx.fillRect(0, 1000, 1080, 160);
    ctx.fillStyle = '#a6bddd'; ctx.font = '500 24px sans-serif'; ctx.fillText('Alan × ITesla · 年度行车记忆', 80, 95);
    ctx.fillStyle = '#edf3ff'; ctx.font = '550 78px sans-serif'; ctx.fillText('把日子，', 75, 222); ctx.fillText('开成风景。', 75, 327);
    ctx.fillStyle = '#ffdaa6'; ctx.font = 'italic 114px Georgia'; ctx.fillText('2026', 75, 465);
    ctx.fillStyle = '#edf3ff'; ctx.font = '300 108px sans-serif'; ctx.fillText(number(report.summary.distanceKm), 75, 1270);
    ctx.fillStyle = '#91a9c7'; ctx.font = '23px sans-serif'; ctx.fillText('公里，收藏于这一年的路上', 80, 1325);
    ctx.fillStyle = '#c7dcf7'; ctx.font = '300 40px sans-serif'; ctx.fillText(number(report.summary.trips), 80, 1420); ctx.fillText(number(report.summary.drivingDays), 410, 1420); ctx.fillText(number(report.charging.sessions), 750, 1420);
    ctx.font = '20px sans-serif'; ctx.fillStyle = '#819bbb'; ctx.fillText('次出发', 80, 1460); ctx.fillText('天在路上', 410, 1460); ctx.fillText('次充电', 750, 1460);
    ctx.fillStyle = '#293e59'; ctx.fillRect(80, 1510, 920, 1);
    ctx.font = '17px sans-serif'; ctx.fillStyle = '#708bad'; ctx.fillText(`${report.period.start} 至 ${report.period.end} · 已记录片段，存在采集缺口`, 80, 1557);
    ctx.fillStyle = '#a2bddd'; ctx.font = '20px sans-serif'; ctx.fillText('alanwhy.github.io/tesla-yearbook/', 80, 1610);
    ctx.font = '18px sans-serif'; ctx.textAlign = 'right'; ctx.fillText('日常收藏家 · Alan & ITesla', 1000, 1610);
    const blob = await new Promise(resolve => canvas.toBlob(resolve, 'image/png'));
    if (!blob) throw new Error('PNG unavailable');
    posterUrl = URL.createObjectURL(blob);
    $('#poster-preview').src = posterUrl; $('#poster-download').href = posterUrl;
    $('#poster-dialog').showModal();
  } catch (error) { console.error('Poster generation failed', error); toast('海报没有生成成功，请刷新后再试。'); }
  finally { button.disabled = false; }
}

async function share() {
  const url = new URL('.', location.href).href;
  try {
    if (navigator.share) { await navigator.share({title: '把日子，开成风景。｜Alan 的 2026 用车回顾', text: `${report.summary.trips} 次出发，${number(report.summary.distanceKm)} 公里。一起翻开这一年。`, url}); return; }
    await navigator.clipboard.writeText(url); toast('链接已复制，可以分享给朋友了。');
  } catch (error) {
    if (error.name === 'AbortError') return;
    const field = document.createElement('textarea'); field.value = url; field.style.cssText = 'position:fixed;left:-9999px'; document.body.append(field); field.select();
    const copied = document.execCommand('copy'); field.remove();
    if (copied) toast('链接已复制，可以分享给朋友了。');
    else toast('请复制浏览器地址栏中的链接。');
  }
}

async function init() {
  startDrive();
  bindDialogs();
  bindNavigation();
  try {
    const response = await fetch('data.json', {signal:AbortSignal.timeout(30000)});
    if (!response.ok) throw new Error(`Data HTTP ${response.status}`);
    report = await response.json();
    if (!report.summary || report.months?.length !== 12 || !report.charging) throw new Error('Incomplete data');
    renderSummary(); renderMonths(); renderHours(); renderHighlight(); renderRegions(); renderMemory();
    all('[data-metric]').forEach(button => button.addEventListener('click', () => {
      selectedMetric = button.dataset.metric;
      all('[data-metric]').forEach(b => b.setAttribute('aria-pressed', String(b === button)));
      renderMonths();
    }));
    all('[data-highlight]').forEach(button => button.addEventListener('click', () => renderHighlight(button.dataset.highlight)));
    $('#poster-button').addEventListener('click', makePoster);
    $('#share-button').addEventListener('click', share);
    window.yearbookData = report;
    window.dispatchEvent(new CustomEvent('yearbook:ready', {detail: report}));
  } catch (error) { console.error('Yearbook loading failed', error); $('#ignition').hidden = true; $('#load-error').hidden = false; $('#report').setAttribute('aria-busy', 'false'); }
}

init();
