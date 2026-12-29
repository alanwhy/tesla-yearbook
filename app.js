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
  setText('#day-value', number(s.drivingDays));
  setText('#hour-value', number(s.drivingMinutes / 60, 1));
  setText('#period', `${period.start.replaceAll('-', '.')} — ${period.end.replaceAll('-', '.')} · 已记录片段`);
  setText('#energy-value', number(c.energyAddedKwh));
  setText('#charge-value', number(c.sessions));
  setText('#fast-value', number(c.fastSessions));
  setText('#battery-start', `${number(c.averageStartPercent)}%`);
  setText('#battery-end', `${number(c.averageEndPercent)}%`);
  setText('#memory-copy', `${updates.length} 条软件更新记录，${number(coverage.sampleCount / 10000, 1)} 万条车辆采样。小车的变化和你的日常，都留下了一点印记。`);
  setText('#coverage-note', `记录覆盖 ${coverage.sampleDays} 个采样日，${s.drivingDays} 天有行程。${coverage.missingMonths.join(' 月、')} 月没有采样记录；9 月仅有 ${report.months[8].sampleDays} 天采样。留白不代表没有出行，报告不会用估算补齐。`);
  setText('#notes-coverage', `统计期：${period.start} 至 ${period.end}，数据截至 ${period.asOf.slice(0, 16).replace('T', ' ')}。共 ${period.days} 个自然日，其中 ${coverage.sampleDays} 天有车辆采样、${s.drivingDays} 天有行程。4 月、7 月无采样记录，其余月份也有缺口。`);
  setText('#closing-copy', `${number(s.trips)} 次出发里，有 ${number(s.shortTrips)} 次不到 10 公里的小小日常，也有单日 ${number(report.highlights.busiestDay.km)} 公里的远行。那些被记住的路，最后拼成了这一年的你。`);
  const bestMonth = report.months.reduce((a, b) => a.km > b.km ? a : b);
  selectedMonth = bestMonth.month;
  setText('#rhythm-copy', `${bestMonth.month} 月留下了最多的路：${number(bestMonth.km)} 公里。其余的日子，在短途与远行之间，写着不同的生活节奏。`);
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
  setText('#selected-unit', month.samples ? (selectedMetric === 'km' ? '公里，留在这个月' : '次出发，留在这个月') : '这个月，没有采样记录');
  let caption = `有行程的 ${month.drivingDays} 天里，小车陪你出发 ${month.trips} 次。`;
  if (!month.samples) caption = '没有被记录的路，不必用数字填满。这里保留一片真实的留白。';
  else if (selectedMonth === 2) caption = `最长的一天也在这个月。熟悉的日常之外，多了一段远方。`;
  else if (month.sampleDays <= 3) caption = `这个月只留下 ${month.sampleDays} 天采样；这些片段还不足以描述整个月。`;
  setText('#month-caption', caption);
  all('.month-bar').forEach(b => b.setAttribute('aria-pressed', String(Number(b.dataset.month) === selectedMonth)));
}

function renderHours() {
  const peak = report.hours.reduce((a, b) => a.trips > b.trips ? a : b);
  setText('#hour-copy', `最常在 ${String(peak.hour).padStart(2, '0')}:00—${String(peak.hour + 1).padStart(2, '0')}:00 出发，共 ${peak.trips} 次。天刚亮，生活已经在路上。`);
  const percent = Math.round(report.summary.shortTrips / report.summary.trips * 100);
  setText('#short-copy', `${percent}% 的行程不到 10 公里。原来，小小的日常占了这么多。`);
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
  let text = `${monthDay(h.date)}，从${h.startRegion}到${h.endRegion}，用 ${duration(h.minutes)}，留下一段最长的单次旅途。`;
  if (key === 'busiestDay') text = `${monthDay(h.date)}，${h.trips} 次出发，累计驾驶 ${duration(h.minutes)}。这是已记录里程最远的一天。`;
  setText('#highlight-caption', text);
  all('[data-highlight]').forEach(b => b.setAttribute('aria-pressed', String(b.dataset.highlight === key)));
}

function renderRegions() {
  const container = $('#region-trail');
  report.regions.forEach((region, i) => {
    if (i) { const separator = document.createElement('i'); separator.textContent = '·'; separator.setAttribute('aria-hidden', 'true'); container.append(separator); }
    const label = document.createElement('span'); label.textContent = region.name; container.append(label);
  });
  const missing = report.summary.trips - report.summary.addressedTrips;
  setText('#region-note', `已解析的行程端点留下 ${report.regions.length} 个省级地区的足迹。另有 ${missing} 次行程的起止地址不全；这里仅显示已知地点，不表示行车路线。`);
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
  const update = () => {
    const marker = window.innerHeight * .4;
    let active = sections[0].id;
    for (const section of sections) if (section.getBoundingClientRect().top <= marker) active = section.id;
    all('.chapter-nav a').forEach(a => {
      if (a.hash === `#${active}`) a.setAttribute('aria-current', 'true');
      else a.removeAttribute('aria-current');
    });
  };
  let scheduled = false;
  addEventListener('scroll', () => { if (!scheduled) { scheduled = true; requestAnimationFrame(() => { update(); scheduled = false; }); } }, {passive: true});
  addEventListener('resize', update, {passive: true});
  update();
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

function wrapText(ctx, text, x, y, width, lineHeight) {
  let line = '';
  for (const letter of text) {
    if (ctx.measureText(line + letter).width > width) { ctx.fillText(line, x, y); line = letter; y += lineHeight; }
    else line += letter;
  }
  ctx.fillText(line, x, y);
  return y + lineHeight;
}

async function makePoster() {
  const button = $('#poster-button');
  button.disabled = true;
  try {
    if (!posterUrl) {
      const canvas = document.createElement('canvas'); canvas.width = 1080; canvas.height = 1660;
      const ctx = canvas.getContext('2d');
      if (!ctx) throw new Error('Canvas unavailable');
      ctx.fillStyle = '#dce7f8'; ctx.fillRect(0, 0, 1080, 1660);
      const image = new Image(); image.src = new URL('road.svg', location.href).href;
      await image.decode();
      ctx.drawImage(image, 335, 430, 830, 850);
      ctx.fillStyle = '#142b46'; ctx.font = '500 25px sans-serif'; ctx.fillText('Alan × ITesla · 年度行车记忆', 80, 100);
      ctx.font = '600 78px sans-serif'; ctx.fillText('把日子，', 75, 245); ctx.fillText('开成风景。', 75, 350);
      ctx.fillStyle = '#2758b7'; ctx.font = 'italic 128px Georgia'; ctx.fillText('2026', 75, 530);
      ctx.fillStyle = '#142b46'; ctx.font = '110px Georgia'; ctx.fillText(number(report.summary.distanceKm), 75, 690);
      ctx.font = '24px sans-serif'; ctx.fillText('公里，留在这一年的路上', 80, 740);
      ctx.font = '40px Georgia'; ctx.fillText(number(report.summary.trips), 80, 845); ctx.fillText(number(report.summary.drivingDays), 270, 845);
      ctx.font = '21px sans-serif'; ctx.fillStyle = '#526b88'; ctx.fillText('次出发', 80, 884); ctx.fillText('天在路上', 270, 884);
      ctx.fillStyle = '#f7faff'; ctx.fillRect(60, 1230, 960, 305);
      ctx.fillStyle = '#142b46'; ctx.font = '500 30px sans-serif'; ctx.fillText('日常收藏家', 100, 1290);
      ctx.font = '23px sans-serif'; ctx.fillStyle = '#526b88';
      wrapText(ctx, `有 ${report.summary.shortTrips} 次不到 10 公里的日常，也有单日 ${number(report.highlights.busiestDay.km)} 公里的远行。每一程，都让生活多了一点风景。`, 100, 1348, 860, 43);
      ctx.font = '18px sans-serif'; ctx.fillText(`${report.period.start} 至 ${report.period.end} · 已记录片段，存在采集缺口`, 100, 1490);
      ctx.fillStyle = '#526b88'; ctx.font = '21px sans-serif'; ctx.fillText('alanwhy.github.io/tesla-yearbook/', 80, 1590);
      ctx.font = '19px sans-serif'; ctx.textAlign = 'right'; ctx.fillText('明年，也要一起出发。', 1000, 1590);
      const blob = await new Promise(resolve => canvas.toBlob(resolve, 'image/png'));
      if (!blob) throw new Error('PNG unavailable');
      posterUrl = URL.createObjectURL(blob);
      $('#poster-preview').src = posterUrl; $('#poster-download').href = posterUrl;
    }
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
  bindDialogs();
  bindNavigation();
  try {
    const response = await fetch('data.json');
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
    $('#report').setAttribute('aria-busy', 'false');
    document.documentElement.dataset.ready = 'true';
  } catch (error) { console.error('Yearbook loading failed', error); $('#load-error').hidden = false; $('#report').setAttribute('aria-busy', 'false'); }
}

init();
