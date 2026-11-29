const pages = [
  ['总览', 'dashboard', ''],
  ['每日结果', 'results', ''],
  ['待审核', 'pending_review', ''],
  ['候选池', 'pool', ''],
  ['待触达', 'ready', ''],
  ['已触达，等待回复', 'contacted', ''],
  ['已拒绝', 'rejected', ''],
  ['已同意合作', 'accepted', ''],
  ['历史合作红人', 'collaborated', ''],
  ['历史档案', 'legacy', ''],
  ['话术', 'templates', '']
];

const statusNames = {
  ready: '待触达',
  pending_review: '待审核',
  pool: '候选池',
  contacted: '已触达，等待回复',
  rejected: '已拒绝',
  accepted: '已同意合作',
  qualified: '符合要求'
};

const safetyNames = {
  passed: ['安全通过', 'ok'],
  unknown: ['未核验/待查', 'muted'],
  suspected: ['疑似疑点', 'warn'],
  confirmed: ['确认红线', 'bad']
};

const progressOptions = [
  ['', '请选择进度'],
  ['product_selection', '产品选择'],
  ['commission_discussion', '佣金商讨'],
  ['sample_shipping', '样品寄送中'],
  ['awaiting_photos', '等待返图中'],
  ['photos_received', '已返图']
];

const eventLabels = {
  screening_qualified: '筛选合格入库',
  approve: '人工审核通过',
  reject_review: '审核不通过退回',
  reopen: '重新放行审核',
  contact: '登记触达',
  accept: '确认同意合作',
  decline: '标记拒绝',
  collaboration_details: '更新合作资料',
  collaboration_products: '更新合作选品',
  collaboration_progress: '更新合作进度',
  product_review: '审核合作产品',
  address_expired: '收件地址到期清理'
};

let page = 'dashboard';
let resultsMode = 'batch'; // 'batch' | 'summary'
let selectedBatchId = '';
let workflowStore = '';
let workflowDate = '';
let summaryStore = '';
let summaryDate = '';
let listSearch = '';
let listFilter = 'all';
let loadId = 0;
let calendarMonth = '';
let calendarDates = new Set();
let currentRole = 'viewer';
let storeMap = new Map();
let navCounts = {};
let selectedDate = todayShanghai();

const $ = selector => document.querySelector(selector);
const el = (tag, text, cls) => {
  const node = document.createElement(tag);
  if (text !== undefined && text !== null) node.textContent = String(text);
  if (cls) node.className = cls;
  return node;
};

function todayShanghai() {
  return new Date().toLocaleDateString('en-CA', { timeZone: 'Asia/Shanghai' });
}

function dateText(value) {
  const match = String(value || '').match(/^(\d{4})-(\d{2})-(\d{2})/);
  return match ? `${match[1]}年${match[2]}月${match[3]}日` : (value || '暂无数据');
}

function shortDateTime(value) {
  if (!value) return '暂无';
  const m = String(value).match(/^(\d{4}-\d{2}-\d{2})[T ](\d{2}:\d{2})/);
  return m ? `${m[1]} ${m[2]}` : String(value).slice(0, 16);
}

function storeLabel(slug) {
  return storeMap.get(slug) || slug || '待确认';
}

function splitEvidenceUrls(raw) {
  if (!raw) return [];
  return [...new Set(
    String(raw)
      .split(/[\s,;；]+/)
      .map(s => s.trim())
      .filter(s => /^https?:\/\//i.test(s))
  )];
}

function showToast(message, isError = false) {
  const root = $('#toast-root');
  const toast = el('div', message, 'toast' + (isError ? ' bad' : ''));
  root.append(toast);
  setTimeout(() => {
    toast.style.opacity = '0';
    toast.style.transform = 'translateY(6px)';
    toast.style.transition = 'all .2s ease';
    setTimeout(() => toast.remove(), 220);
  }, 2600);
}

async function copyText(text, label = '内容') {
  try {
    await navigator.clipboard.writeText(text);
    showToast(`已复制${label}`);
  } catch {
    showToast('复制失败，请手动复制', true);
  }
}

async function api(path, options) {
  const response = await fetch('/api/' + path, options);
  const body = await response.json().catch(() => ({}));
  if (!response.ok) throw Object.assign(Error(body.error || '请求失败'), { status: response.status, detail: body });
  return body;
}

/* Modal Framework — always closable via ×, Cancel, Esc, or Backdrop click */
function openModal({ title, subtitle = '', wide = false, buildBody, buildFooter }) {
  const dialog = el('dialog', null, 'glass-modal' + (wide ? ' wide' : ''));
  const shell = el('div', null, 'modal-shell');
  const head = el('div', null, 'modal-head');
  const titleBox = el('div');
  titleBox.append(el('h3', title));
  if (subtitle) titleBox.append(el('div', subtitle, 'modal-sub'));
  const closeBtn = el('button', '×', 'modal-close');
  closeBtn.type = 'button';
  closeBtn.setAttribute('aria-label', '关闭弹窗');
  closeBtn.onclick = () => dialog.close();
  head.append(titleBox, closeBtn);

  const body = el('div', null, 'modal-body');
  const errorBox = el('div', '', 'modal-error');
  errorBox.hidden = true;
  body.append(errorBox);

  const setError = msg => {
    errorBox.textContent = msg || '';
    errorBox.hidden = !msg;
    if (msg) body.scrollTop = 0;
  };

  buildBody(body, { dialog, close: () => dialog.close(), setError });
  shell.append(head, body);

  if (buildFooter) {
    const foot = el('div', null, 'modal-foot');
    buildFooter(foot, { dialog, close: () => dialog.close(), setError });
    shell.append(foot);
  }

  dialog.append(shell);
  dialog.addEventListener('click', event => {
    if (event.target === dialog) dialog.close();
  });
  dialog.addEventListener('close', () => dialog.remove());
  document.body.append(dialog);
  dialog.showModal();
  return dialog;
}

/* Mobile Drawer */
function setDrawer(open) {
  $('#sidebar').classList.toggle('open', open);
  $('#nav-backdrop').hidden = !open;
}
$('#menu-toggle').onclick = () => setDrawer(true);
$('#menu-close').onclick = () => setDrawer(false);
$('#nav-backdrop').onclick = () => setDrawer(false);
document.addEventListener('keydown', e => {
  if (e.key === 'Escape' && $('#sidebar').classList.contains('open')) setDrawer(false);
});

function setNav() {
  const nav = $('#nav');
  nav.replaceChildren();
  const groups = [
    ['工作台', pages.slice(0, 2)],
    ['流程', pages.slice(2, 7)],
    ['资料', pages.slice(7)]
  ];
  for (const [name, items] of groups) {
    const group = el('div', null, 'nav-group');
    group.append(el('p', name));
    for (const [label, key] of items) {
      const button = el('button', null, page === key ? 'active' : '');
      const number = String(pages.findIndex(item => item[1] === key) + 1).padStart(2, '0');
      const left = el('span', null, 'nav-label-wrap');
      left.append(el('span', number, 'nav-num'), el('span', label));
      button.append(left);
      if (typeof navCounts[key] === 'number' && navCounts[key] > 0) {
        button.append(el('span', String(navCounts[key]), 'nav-badge'));
      }
      button.onclick = () => navigateTo(key);
      group.append(button);
    }
    nav.append(group);
  }

  const quick = $('#mobile-quick-nav');
  quick.replaceChildren();
  for (const key of ['dashboard', 'results', 'pending_review', 'ready', 'accepted']) {
    const info = pages.find(p => p[1] === key);
    const btn = el('button', info[0], page === key ? 'active' : '');
    btn.onclick = () => navigateTo(key);
    quick.append(btn);
  }
}

function navigateTo(key) {
  page = key;
  listSearch = '';
  listFilter = 'all';
  if (key === 'results' && resultsMode === 'batch' && !selectedDate) {
    selectedDate = todayShanghai();
  }
  setDrawer(false);
  setNav();
  load();
}

/* Calendar */
function monthShift(offset) {
  const [year, month] = calendarMonth.split('-').map(Number);
  const next = new Date(year, month - 1 + offset, 1);
  calendarMonth = `${next.getFullYear()}-${String(next.getMonth() + 1).padStart(2, '0')}`;
  fetchCalendar();
}

async function fetchCalendar() {
  const store = $('#store').value;
  if (!store) return;
  const month = calendarMonth;
  const data = await api(`calendar?store=${encodeURIComponent(store)}&month=${month}`);
  if (month !== calendarMonth || store !== $('#store').value) return;
  calendarDates = new Set(data);
  drawCalendar();
}

function drawCalendar() {
  const box = $('#calendar');
  box.replaceChildren();
  const [year, month] = calendarMonth.split('-').map(Number);
  const head = el('div', null, 'calendar-head');
  const previous = el('button', '‹');
  const next = el('button', '›');
  previous.type = 'button';
  next.type = 'button';
  previous.setAttribute('aria-label', '上个月');
  next.setAttribute('aria-label', '下个月');
  previous.onclick = () => monthShift(-1);
  next.onclick = () => monthShift(1);
  head.append(previous, el('strong', `${year}年${String(month).padStart(2, '0')}月`), next);
  box.append(head);

  const grid = el('div', null, 'calendar-grid');
  for (const day of ['一', '二', '三', '四', '五', '六', '日']) {
    grid.append(el('span', day, 'weekday'));
  }
  const first = (new Date(year, month - 1, 1).getDay() + 6) % 7;
  for (let i = 0; i < first; i++) grid.append(el('span'));
  const count = new Date(year, month, 0).getDate();
  for (let i = 1; i <= count; i++) {
    const date = `${calendarMonth}-${String(i).padStart(2, '0')}`;
    const button = el('button', String(i), 'day' + (date === selectedDate ? ' selected' : ''));
    button.type = 'button';
    button.setAttribute('aria-label', dateText(date) + (calendarDates.has(date) ? '，有运行记录' : '，无运行记录'));
    if (calendarDates.has(date)) button.append(el('span', null, 'run-dot'));
    button.onclick = () => {
      selectedDate = date;
      selectedBatchId = '';
      $('#date-button').textContent = dateText(selectedDate);
      $('#calendar').hidden = true;
      drawCalendar();
      load();
    };
    grid.append(button);
  }
  box.append(grid);
}

function setupCalendar() {
  calendarMonth = selectedDate.slice(0, 7);
  $('#date-button').textContent = dateText(selectedDate);
  $('#date-button').onclick = () => {
    $('#calendar').hidden = !$('#calendar').hidden;
    if (!$('#calendar').hidden) fetchCalendar().catch(err => showToast(err.message, true));
  };
  document.addEventListener('click', event => {
    if (!event.target.closest('#date-picker')) $('#calendar').hidden = true;
  });
}

function showError(error) {
  const content = $('#content');
  content.replaceChildren(el('div', '加载失败：' + (error.message || '未知错误'), 'error'));
}

async function refreshNavBadges() {
  try {
    const dash = await api('dashboard');
    navCounts = {
      pending_review: dash.pending || 0,
      pool: dash.pool || 0,
      ready: dash.ready || 0,
      contacted: dash.contacted || 0,
      accepted: dash.accepted || 0,
      rejected: dash.rejected || 0
    };
    setNav();
  } catch { /* silent */ }
}

async function load() {
  const id = ++loadId;
  const store = $('#store').value;
  const meta = pages.find(item => item[1] === page);
  $('#title').textContent = page === 'dashboard' ? '红人查找系统' : meta[0];

  const showTopFilters =
    page === 'pending_review' ||
    page === 'pool' ||
    page === 'legacy' ||
    (page === 'results' && resultsMode === 'batch');
  $('#filters').hidden = !showTopFilters;
  $('#date-picker').hidden = !(page === 'results' && resultsMode === 'batch');
  $('#batch').hidden = !(page === 'results' && resultsMode === 'batch');

  $('#tabs').replaceChildren();
  const content = $('#content');
  content.replaceChildren(el('div', '正在加载数据...', 'empty-state'));

  try {
    if (page === 'dashboard') {
      const data = await api('dashboard');
      if (id !== loadId) return;
      navCounts = {
        pending_review: data.pending || 0,
        pool: data.pool || 0,
        ready: data.ready || 0,
        contacted: data.contacted || 0,
        accepted: data.accepted || 0,
        rejected: data.rejected || 0
      };
      setNav();
      renderDashboard(data);
      return;
    }
    if (page === 'templates') {
      const data = await api('templates');
      if (id === loadId) renderTemplates(data);
      return;
    }
    if (page === 'legacy') {
      const data = await api(`legacy-history?store=${encodeURIComponent(store)}`);
      if (id === loadId) renderLegacy(data);
      return;
    }
    if (page === 'collaborated') {
      const data = await api(`collaborations?store=${encodeURIComponent(store)}`);
      if (id === loadId) renderCollaborations(data);
      return;
    }
    if (page === 'results') {
      renderResultsTabs();
      if (resultsMode === 'batch') {
        const q = `results?store=${encodeURIComponent(store)}&date=${encodeURIComponent(selectedDate)}${selectedBatchId ? `&batch=${encodeURIComponent(selectedBatchId)}` : ''}`;
        const data = await api(q);
        if (id === loadId) renderBatchResults(data);
      } else {
        const data = await api('result-summary');
        if (id === loadId) renderResultSummary(data);
      }
      return;
    }
    if (['ready', 'contacted', 'rejected', 'accepted'].includes(page)) {
      const stores = [...$('#store').options];
      const all = await Promise.all(
        stores.map(async option =>
          (await api(`queue?store=${encodeURIComponent(option.value)}&status=${page}`)).map(row => ({
            ...row,
            store: option.value,
            storeName: option.textContent
          }))
        )
      );
      if (id !== loadId) return;
      renderWorkflow(all.flat());
      return;
    }
    const rows = await api(`queue?store=${encodeURIComponent(store)}&status=${page}`);
    if (id !== loadId) return;
    renderStoreQueue(rows);
  } catch (error) {
    if (id === loadId) showError(error);
  }
}

/* Shared UI Helpers */
function makeHandleCell(row, extraSub = '') {
  const wrap = el('div', null, 'cell-handle');
  const btn = el('button', row.handle || '未知账号', 'handle-btn');
  btn.type = 'button';
  btn.onclick = () => inspectCreator(row);
  wrap.append(btn);
  const parts = [];
  if (row.followers) parts.push(`粉丝 ${row.followers}`);
  if (extraSub) parts.push(extraSub);
  if (parts.length) wrap.append(el('span', parts.join(' · '), 'sub-meta'));
  return wrap;
}

function makeLinkWrap(url, label) {
  const wrap = el('div', null, 'link-row');
  if (url) {
    const a = el('a', label || url.replace(/^https?:\/\/(www\.)?/i, '').replace(/\/$/, ''));
    a.href = url;
    a.target = '_blank';
    a.rel = 'noopener noreferrer';
    wrap.append(a);
    const cp = el('button', '复制', 'mini-copy');
    cp.type = 'button';
    cp.onclick = e => {
      e.stopPropagation();
      copyText(url, '主页链接');
    };
    wrap.append(cp);
  } else {
    wrap.append(el('span', '—', 'sub-meta'));
  }
  return wrap;
}

function makeSafetyBadge(flag) {
  const [label, tone] = safetyNames[flag] || [flag || '未知', 'muted'];
  return el('span', label, 'badge ' + tone);
}

function makeReasonPreview(row) {
  const wrap = el('div');
  if (row.reason_code) {
    wrap.append(el('span', row.reason_code, 'badge warn'));
  }
  if (row.reason) {
    const p = el('div', row.reason, 'reason-preview');
    wrap.append(p);
  }
  if (row.reason || row.reason_code || row.evidence_url || row.id) {
    const btn = el('button', row.id ? '详情与证据' : '查看说明', 'reason-link');
    btn.type = 'button';
    btn.onclick = () => inspectCreator(row);
    wrap.append(btn);
  } else {
    wrap.append(el('span', '暂无说明', 'sub-meta'));
  }
  return wrap;
}

function renderResponsiveList({ container, headers, rows, buildTr, buildCard, emptyText = '暂无记录' }) {
  if (!rows.length) {
    container.replaceChildren(el('div', emptyText, 'empty-state'));
    return;
  }
  const wrap = el('div', null, 'table-wrap');
  const scroll = el('div', null, 'table-scroll');
  const table = el('table');
  const thead = el('thead');
  const htr = el('tr');
  headers.forEach(h => htr.append(el('th', h)));
  thead.append(htr);
  const tbody = el('tbody');
  rows.forEach(r => tbody.append(buildTr(r)));
  table.append(thead, tbody);
  scroll.append(table);
  wrap.append(scroll);

  const cards = el('div', null, 'card-list');
  rows.forEach(r => cards.append(buildCard(r)));

  container.replaceChildren(wrap, cards);
}

/* Dashboard */
function animateNumber(node, value) {
  if (matchMedia('(prefers-reduced-motion: reduce)').matches) {
    node.textContent = String(value);
    return;
  }
  const start = performance.now();
  const duration = 520;
  const frame = time => {
    if (!node.isConnected) return;
    const ratio = Math.min((time - start) / duration, 1);
    node.textContent = String(Math.round(value * (1 - Math.pow(1 - ratio, 3))));
    if (ratio < 1) requestAnimationFrame(frame);
  };
  requestAnimationFrame(frame);
}

function renderDashboard(data) {
  const content = $('#content');
  content.replaceChildren();
  const root = el('div', null, 'dashboard');

  const hero = el('section', null, 'hero');
  const heroTop = el('div', null, 'hero-top');
  heroTop.append(el('span', '红人总数'));
  const heroGrid = el('div', null, 'hero-grid');
  const heroLeft = el('div');
  const totalNum = el('strong', '0', 'hero-num');
  animateNumber(totalNum, data.total || 0);
  heroLeft.append(totalNum);

  const funnel = el('div', null, 'funnel-pills');
  const funnelItems = [
    ['候选池', data.pool || 0],
    ['已同意合作', data.accepted || 0],
    ['已拒绝', data.rejected || 0]
  ];
  for (const [label, val] of funnelItems) {
    const pill = el('div', null, 'funnel-pill');
    pill.append(el('span', label), el('strong', String(val)));
    funnel.append(pill);
  }
  heroGrid.append(heroLeft, funnel);
  hero.append(heroTop, heroGrid);
  root.append(hero);

  const metrics = el('div', null, 'metric-grid');
  const cards = [
    ['符合要求', data.qualified || 0, 'results', ''],
    ['待审核', data.pending || 0, 'pending_review', ''],
    ['待触达', data.ready || 0, 'ready', ''],
    ['已触达', data.contacted || 0, 'contacted', '']
  ];
  for (const [label, value, key, sub] of cards) {
    const btn = el('button', null, 'metric');
    btn.type = 'button';
    btn.append(el('span', label, 'metric-label'));
    const num = el('strong', '0');
    animateNumber(num, value);
    btn.append(num);
    btn.onclick = () => {
      if (key === 'results') resultsMode = 'summary';
      navigateTo(key);
    };
    metrics.append(btn);
  }
  root.append(metrics);

  const split = el('div', null, 'dash-split');

  // Store breakdown panel
  const storePanel = el('section', null, 'panel');
  const sh = el('div', null, 'section-heading');
  sh.append(el('h3', '店铺进度分布'));
  storePanel.append(sh);
  const maxPool = Math.max(1, ...(data.stores || []).map(s => s.total || 1));
  for (const item of data.stores || []) {
    const row = el('button', null, 'store-row');
    row.type = 'button';
    const name = el('span', null, 'store-name');
    name.append(el('b', item.name));
    const pool = el('span', null, 'store-pool');
    pool.append(el('b', String(item.pool)));
    const bar = el('span', null, 'store-bar');
    const fill = el('span');
    fill.style.width = `${Math.max(4, Math.round((item.total / maxPool) * 100))}%`;
    bar.append(fill);
    const meta = el('span', null, 'store-meta');
    meta.append(
      el('span', `符合 ${item.qualified}`),
      el('span', `触达 ${item.contacted}`),
      el('span', `合作 ${item.accepted || 0}`)
    );
    row.append(name, pool, bar, meta);
    row.onclick = () => {
      summaryStore = item.store;
      summaryDate = '';
      resultsMode = 'summary';
      navigateTo('results');
    };
    storePanel.append(row);
  }

  // Recent batches + events panel
  const rightCol = el('div', null, 'dashboard');
  const batchPanel = el('section', null, 'panel');
  const bh = el('div', null, 'section-heading');
  bh.append(el('h3', '最近运行批次'));
  batchPanel.append(bh);
  const batchList = el('div', null, 'feed-list');
  const batches = data.recent_batches || [];
  if (!batches.length) {
    batchList.append(el('div', '暂无运行批次', 'sub-meta'));
  } else {
    for (const b of batches) {
      const btn = el('button', null, 'feed-item');
      btn.type = 'button';
      const main = el('div', null, 'feed-main');
      main.append(el('strong', `${storeLabel(b.store_slug)} · ${b.run_id}`), el('span', dateText(b.report_date)));
      const side = el('div', null, 'feed-side');
      side.append(el('div', `符合 ${b.qualified}`), el('div', `待审 ${b.pending}`));
      btn.append(main, side);
      btn.onclick = () => openBatchDetail(b.store_slug, b.report_date, b.id);
      batchList.append(btn);
    }
  }
  batchPanel.append(batchList);

  const eventPanel = el('section', null, 'panel');
  const eh = el('div', null, 'section-heading');
  eh.append(el('h3', '最近操作动态'));
  eventPanel.append(eh);
  const eventList = el('div', null, 'feed-list');
  const events = data.recent_events || [];
  if (!events.length) {
    eventList.append(el('div', '暂无操作动态', 'sub-meta'));
  } else {
    for (const ev of events) {
      const item = el('div', null, 'feed-item');
      const main = el('div', null, 'feed-main');
      main.append(
        el('strong', `${ev.handle} · ${eventLabels[ev.event_type] || ev.event_type}`),
        el('span', `${storeLabel(ev.store_slug)} · ${ev.actor || ''}`)
      );
      const side = el('div', null, 'feed-side');
      side.textContent = shortDateTime(ev.occurred_at);
      item.append(main, side);
      eventList.append(item);
    }
  }
  eventPanel.append(eventList);

  rightCol.append(batchPanel, eventPanel);
  split.append(storePanel, rightCol);
  root.append(split);
  content.append(root);
}

/* Results (Daily Batch Detail + Summary) */
function openBatchDetail(storeSlug, reportDate, batchId = '') {
  $('#store').value = storeSlug;
  selectedDate = reportDate;
  selectedBatchId = batchId;
  calendarMonth = reportDate.slice(0, 7);
  $('#date-button').textContent = dateText(selectedDate);
  resultsMode = 'batch';
  page = 'results';
  setNav();
  fetchCalendar().catch(() => {});
  load();
}

function renderResultsTabs() {
  const tabs = $('#tabs');
  tabs.replaceChildren();
  for (const [key, label] of [['batch', '当天批次明细'], ['summary', '全部运行批次']]) {
    const btn = el('button', label, resultsMode === key ? 'active' : '');
    btn.type = 'button';
    btn.onclick = () => {
      resultsMode = key;
      load();
    };
    tabs.append(btn);
  }
}

function renderBatchResults(data) {
  const batchSelect = $('#batch');
  batchSelect.replaceChildren();
  const batches = data.batches || [];
  if (!batches.length) {
    const opt = el('option', '当天无批次');
    opt.value = '';
    batchSelect.append(opt);
  } else {
    for (const b of batches) {
      const opt = el('option', `${b.run_id} (${shortDateTime(b.created_at).slice(11)})`);
      opt.value = b.id;
      batchSelect.append(opt);
    }
    batchSelect.value = data.selected_batch || batches[0].id;
    selectedBatchId = batchSelect.value;
  }

  const content = $('#content');
  content.replaceChildren();

  const allRows = data.rows || [];
  if (!allRows.length) {
    const box = el('div', null, 'empty-state');
    box.append(el('p', `${storeLabel($('#store').value)} 在 ${dateText(selectedDate)} 暂无上传批次数据。`));
    const switchBtn = el('button', '查看全部历史批次', 'action primary');
    switchBtn.type = 'button';
    switchBtn.onclick = () => {
      resultsMode = 'summary';
      load();
    };
    box.append(switchBtn);
    content.append(box);
    return;
  }

  const toolbar = el('div', null, 'toolbar');
  const left = el('div', null, 'toolbar-group');
  left.append(makeSearchBox(draw));
  const chips = makeChips(
    [
      ['all', `全部 (${allRows.length})`],
      ['qualified', `符合要求 (${allRows.filter(r => r.result === 'qualified').length})`],
      ['pending_review', `待审核 (${allRows.filter(r => r.result === 'pending_review').length})`]
    ],
    draw
  );
  left.append(chips);
  toolbar.append(left);
  content.append(toolbar);

  const holder = el('div');
  content.append(holder);

  function draw() {
    const q = listSearch.trim().toLowerCase();
    const filtered = allRows.filter(r => {
      if (listFilter !== 'all' && r.result !== listFilter) return false;
      if (!q) return true;
      return [r.handle, r.original_url, r.reason, r.reason_code, r.followers].some(v =>
        String(v || '').toLowerCase().includes(q)
      );
    });

    renderResponsiveList({
      container: holder,
      headers: ['账号 / 粉丝', '主页', '筛选结论', '安全核查', '当前状态', '原因与证据', '操作'],
      rows: filtered,
      emptyText: '没有符合筛选条件的记录',
      buildTr: row => {
        const tr = el('tr');
        const resultBadge = el(
          'span',
          row.result === 'qualified' ? '符合要求' : '待审核',
          'badge ' + (row.result === 'qualified' ? 'ok' : 'warn')
        );
        const statusBadge = el('span', statusNames[row.status] || row.status, 'badge muted');
        const actions = el('td', null, 'actions-cell');
        if (row.status === 'pending_review') {
          addAction(actions, '通过', 'approve', row);
          addAction(actions, '退回', 'reject_review', row);
        } else if (row.status === 'ready') {
          addAction(actions, '登记触达', 'contact', row);
        } else {
          const dBtn = el('button', '详情', 'action');
          dBtn.type = 'button';
          dBtn.onclick = () => inspectCreator(row);
          actions.append(dBtn);
        }

        const c1 = el('td');
        c1.append(makeHandleCell(row, row.verified_at ? `核实 ${shortDateTime(row.verified_at)}` : ''));
        const c2 = el('td');
        c2.append(makeLinkWrap(row.original_url));
        const c3 = el('td');
        c3.append(resultBadge);
        const c4 = el('td');
        c4.append(makeSafetyBadge(row.safety_flag));
        const c5 = el('td');
        c5.append(statusBadge);
        const c6 = el('td');
        c6.append(makeReasonPreview(row));

        tr.append(c1, c2, c3, c4, c5, c6, actions);
        return tr;
      },
      buildCard: row => {
        const card = el('article', null, 'm-card');
        const head = el('div', null, 'm-card-head');
        const titleBtn = el('button', row.handle, 'handle-btn m-card-title');
        titleBtn.type = 'button';
        titleBtn.onclick = () => inspectCreator(row);
        const badges = el('div', null, 'm-card-badges');
        badges.append(
          el('span', row.result === 'qualified' ? '符合要求' : '待审核', 'badge ' + (row.result === 'qualified' ? 'ok' : 'warn')),
          makeSafetyBadge(row.safety_flag)
        );
        head.append(titleBtn, badges);

        const meta = el('div', null, 'm-card-meta');
        meta.append(
          el('span', `粉丝: ${row.followers || '未记录'}`),
          el('span', `当前: ${statusNames[row.status] || row.status}`)
        );
        if (row.reason_code) meta.append(el('span', `代码: ${row.reason_code}`));

        const body = el('div', row.reason || '暂无详细说明', 'm-card-body');
        const actions = el('div', null, 'm-card-actions');
        const openLink = el('a', '打开主页', 'action');
        openLink.href = row.original_url;
        openLink.target = '_blank';
        openLink.rel = 'noopener noreferrer';
        openLink.style.textDecoration = 'none';
        actions.append(openLink);
        const detailBtn = el('button', '详情与证据', 'action');
        detailBtn.type = 'button';
        detailBtn.onclick = () => inspectCreator(row);
        actions.append(detailBtn);
        if (row.status === 'pending_review') {
          addAction(actions, '通过', 'approve', row);
          addAction(actions, '退回', 'reject_review', row);
        }
        card.append(head, meta, body, actions);
        return card;
      }
    });
  }

  draw();
}

function renderResultSummary(rows) {
  const content = $('#content');
  content.replaceChildren();

  const toolbar = el('div', null, 'toolbar');
  const group = el('div', null, 'toolbar-group');
  const store = el('select');
  store.setAttribute('aria-label', '筛选店铺');
  const all = el('option', '全部店铺');
  all.value = '';
  store.append(all);
  for (const source of $('#store').options) {
    const opt = el('option', source.textContent);
    opt.value = source.value;
    store.append(opt);
  }
  store.value = summaryStore;

  const date = el('input', null, 'glass-input');
  date.type = 'date';
  date.setAttribute('aria-label', '筛选运行日期');
  date.value = summaryDate;

  const reset = el('button', '清除日期', 'action');
  reset.type = 'button';
  reset.onclick = () => {
    date.value = '';
    draw();
  };

  group.append(store, date, reset);
  toolbar.append(group);
  content.append(toolbar);

  const holder = el('div');
  content.append(holder);

  function draw() {
    summaryStore = store.value;
    summaryDate = date.value;
    const selected = rows.filter(
      row => (!store.value || row.store_slug === store.value) && (!date.value || row.report_date === date.value)
    );

    renderResponsiveList({
      container: holder,
      headers: ['运行日期', '所属店铺', '批次 ID', '符合要求', '待审核', '操作'],
      rows: selected,
      emptyText: '暂无运行批次记录',
      buildTr: row => {
        const tr = el('tr');
        const shop = el('td');
        shop.append(el('span', storeLabel(row.store_slug), 'store-pill store-' + row.store_slug));
        const act = el('td');
        const openBtn = el('button', '查看明细', 'action primary');
        openBtn.type = 'button';
        openBtn.onclick = () => openBatchDetail(row.store_slug, row.report_date, row.batch_id || '');
        act.append(openBtn);
        tr.append(
          el('td', dateText(row.report_date)),
          shop,
          el('td', row.run_id),
          el('td', String(row.qualified)),
          el('td', String(row.pending)),
          act
        );
        return tr;
      },
      buildCard: row => {
        const card = el('article', null, 'm-card');
        const head = el('div', null, 'm-card-head');
        head.append(
          el('strong', dateText(row.report_date), 'm-card-title'),
          el('span', storeLabel(row.store_slug), 'store-pill store-' + row.store_slug)
        );
        const meta = el('div', null, 'm-card-meta');
        meta.append(
          el('span', `批次: ${row.run_id}`),
          el('span', `符合 ${row.qualified}`),
          el('span', `待审 ${row.pending}`)
        );
        const actions = el('div', null, 'm-card-actions');
        const openBtn = el('button', '查看批次明细', 'action primary');
        openBtn.type = 'button';
        openBtn.onclick = () => openBatchDetail(row.store_slug, row.report_date, row.batch_id || '');
        actions.append(openBtn);
        card.append(head, meta, actions);
        return card;
      }
    });
  }

  store.onchange = draw;
  date.onchange = draw;
  draw();
}

/* Search & Chips Builders */
function makeSearchBox(onInput, placeholder = '搜索账号、原因或链接...') {
  const wrap = el('div', null, 'search-box');
  wrap.innerHTML = '<svg width="14" height="14" viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="1.6"><circle cx="7" cy="7" r="4.8"/><path d="m10.7 10.7 3 3"/></svg>';
  const input = el('input');
  input.type = 'search';
  input.placeholder = placeholder;
  input.value = listSearch;
  input.oninput = () => {
    listSearch = input.value;
    onInput();
  };
  wrap.append(input);
  return wrap;
}

function makeChips(items, onChange) {
  const row = el('div', null, 'chip-row');
  const buttons = [];
  for (const [val, label] of items) {
    const btn = el('button', label, 'chip' + (listFilter === val ? ' active' : ''));
    btn.type = 'button';
    btn.onclick = () => {
      listFilter = val;
      buttons.forEach(b => b.classList.toggle('active', b.dataset.val === val));
      onChange();
    };
    btn.dataset.val = val;
    buttons.push(btn);
    row.append(btn);
  }
  return row;
}

/* Single-Store Queues: pending_review, pool */
function renderStoreQueue(rows) {
  const content = $('#content');
  content.replaceChildren();

  const toolbar = el('div', null, 'toolbar');
  const group = el('div', null, 'toolbar-group');
  group.append(makeSearchBox(draw));
  if (page === 'pending_review') {
    group.append(
      makeChips(
        [
          ['all', `全部 (${rows.length})`],
          ['likes', '点赞读取失败'],
          ['links', '外链失败'],
          ['safety', '安全疑点']
        ],
        draw
      )
    );
  }
  toolbar.append(group);
  content.append(toolbar);

  const holder = el('div');
  content.append(holder);

  function draw() {
    const q = listSearch.trim().toLowerCase();
    const filtered = rows.filter(r => {
      if (page === 'pending_review' && listFilter !== 'all') {
        const code = String(r.reason_code || '');
        if (listFilter === 'likes' && !code.includes('点赞')) return false;
        if (listFilter === 'links' && !code.includes('外链')) return false;
        if (listFilter === 'safety' && r.safety_flag !== 'suspected' && !code.includes('安全')) return false;
      }
      if (!q) return true;
      return [r.handle, r.original_url, r.reason, r.reason_code, r.followers].some(v =>
        String(v || '').toLowerCase().includes(q)
      );
    });

    renderResponsiveList({
      container: holder,
      headers: ['账号 / 粉丝', '主页', '安全标记', '原因与证据', '更新时间', '操作'],
      rows: filtered,
      emptyText: `当前店铺「${statusNames[page]}」暂无记录`,
      buildTr: row => {
        const tr = el('tr');
        const c1 = el('td');
        c1.append(makeHandleCell(row, row.report_date ? `批次 ${row.report_date}` : ''));
        const c2 = el('td');
        c2.append(makeLinkWrap(row.original_url));
        const c3 = el('td');
        c3.append(makeSafetyBadge(row.safety_flag));
        const c4 = el('td');
        c4.append(makeReasonPreview(row));
        const c5 = el('td', dateText(row.updated_at));
        const actions = el('td', null, 'actions-cell');
        if (page === 'pending_review') {
          addAction(actions, '通过', 'approve', row);
          addAction(actions, '不通过', 'reject_review', row);
        } else if (page === 'pool') {
          addAction(actions, '重新放行', 'reopen', row);
        }
        tr.append(c1, c2, c3, c4, c5, actions);
        return tr;
      },
      buildCard: row => {
        const card = el('article', null, 'm-card');
        const head = el('div', null, 'm-card-head');
        const hBtn = el('button', row.handle, 'handle-btn m-card-title');
        hBtn.type = 'button';
        hBtn.onclick = () => inspectCreator(row);
        const badges = el('div', null, 'm-card-badges');
        badges.append(makeSafetyBadge(row.safety_flag));
        if (row.reason_code) badges.append(el('span', row.reason_code, 'badge warn'));
        head.append(hBtn, badges);

        const meta = el('div', null, 'm-card-meta');
        meta.append(
          el('span', `粉丝: ${row.followers || '未记录'}`),
          el('span', `更新: ${dateText(row.updated_at)}`)
        );
        const body = el('div', row.reason || '暂无原因说明', 'm-card-body');
        const actions = el('div', null, 'm-card-actions');
        const openLink = el('a', '主页', 'action');
        openLink.href = row.original_url;
        openLink.target = '_blank';
        openLink.rel = 'noopener noreferrer';
        openLink.style.textDecoration = 'none';
        actions.append(openLink);
        const detailBtn = el('button', '详情', 'action');
        detailBtn.type = 'button';
        detailBtn.onclick = () => inspectCreator(row);
        actions.append(detailBtn);
        if (page === 'pending_review') {
          addAction(actions, '通过', 'approve', row);
          addAction(actions, '不通过', 'reject_review', row);
        } else if (page === 'pool') {
          addAction(actions, '重新放行', 'reopen', row);
        }
        card.append(head, meta, body, actions);
        return card;
      }
    });
  }

  draw();
}

/* Multi-store Workflow Queues: ready, contacted, rejected, accepted */
function progressCell(row) {
  const select = el('select', null, 'progress-select');
  select.setAttribute('aria-label', '合作进度');
  for (const [value, label] of progressOptions) {
    const option = el('option', label);
    option.value = value;
    if (!value) option.disabled = true;
    select.append(option);
  }
  select.value = row.collaboration_progress || '';
  select.disabled = currentRole !== 'editor';
  select.onchange = async () => {
    const previous = row.collaboration_progress || '';
    select.disabled = true;
    try {
      await api('collaboration-progress', {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({ id: row.id, progress: select.value })
      });
      row.collaboration_progress = select.value;
      showToast('已更新合作进度');
    } catch (error) {
      select.value = previous;
      showToast('保存失败：' + error.message, true);
    } finally {
      select.disabled = false;
    }
  };
  return select;
}

function makeAcceptedInfoCell(row) {
  const wrap = el('div');
  const bits = [];
  if (row.country) bits.push(row.country);
  if (row.clothing_cost) bits.push(`成本 ${row.clothing_cost}`);
  if (row.shipping_completed_on) bits.push(`寄出 ${row.shipping_completed_on}`);
  const line1 = el('div', bits.length ? bits.join(' · ') : '待填写国家/成本', bits.length ? '' : 'sub-meta');
  const prodText = row.products_count
    ? `选品 ${row.products_count}/3（已通过 ${row.products_approved || 0}）`
    : '尚未添加产品链接';
  const line2 = el('div', prodText, 'sub-meta');
  wrap.append(line1, line2);
  return wrap;
}

function renderWorkflow(rows) {
  const content = $('#content');
  content.replaceChildren();

  const toolbar = el('div', null, 'toolbar');
  const group = el('div', null, 'toolbar-group');

  const store = el('select');
  store.setAttribute('aria-label', '筛选店铺');
  const all = el('option', '全部店铺');
  all.value = '';
  store.append(all);
  for (const source of $('#store').options) {
    const opt = el('option', source.textContent);
    opt.value = source.value;
    store.append(opt);
  }
  store.value = workflowStore;

  const date = el('input', null, 'glass-input');
  date.type = 'date';
  date.setAttribute('aria-label', '筛选状态更新日期');
  date.value = workflowDate;

  const reset = el('button', '清除日期', 'action');
  reset.type = 'button';
  reset.onclick = () => {
    date.value = '';
    draw();
  };

  group.append(makeSearchBox(draw), store, date, reset);
  toolbar.append(group);
  content.append(toolbar);

  const summary = el('div', null, 'summary-strip');
  content.append(summary);

  const holder = el('div');
  content.append(holder);

  function draw() {
    workflowStore = store.value;
    workflowDate = date.value;
    const q = listSearch.trim().toLowerCase();

    const selected = rows.filter(row => {
      if (store.value && row.store !== store.value) return false;
      if (date.value && !String(row.updated_at || '').startsWith(date.value)) return false;
      if (!q) return true;
      return [row.handle, row.original_url, row.reason, row.country, row.approve_note].some(v =>
        String(v || '').toLowerCase().includes(q)
      );
    });

    summary.replaceChildren();
    summary.append(
      el('span', `当前显示 ${selected.length} 条`),
      ...([...$('#store').options].map(opt => {
        const count = selected.filter(r => r.store === opt.value).length;
        return el('span', `${opt.textContent}: ${count}`);
      }))
    );

    const headers =
      page === 'accepted'
        ? ['更新日期', '所属店铺', '账号 / 粉丝', '主页', '合作摘要', '合作进度', '操作']
        : page === 'contacted'
        ? ['更新日期', '所属店铺', '账号 / 粉丝', '主页', '触达信息', '备注/原因', '操作']
        : ['更新日期', '所属店铺', '账号 / 粉丝', '主页', '原因与证据', '操作'];

    renderResponsiveList({
      container: holder,
      headers,
      rows: selected,
      emptyText: `「${statusNames[page]}」暂无匹配记录`,
      buildTr: row => {
        const tr = el('tr');
        const shop = el('td');
        shop.append(el('span', row.storeName, 'store-pill store-' + row.store));

        const handleTd = el('td');
        handleTd.append(makeHandleCell(row, row.approve_note ? '含人工说明' : ''));
        const linkTd = el('td');
        linkTd.append(makeLinkWrap(row.original_url));

        const actions = el('td', null, 'actions-cell');
        if (page === 'ready') addAction(actions, '登记触达', 'contact', row);
        if (page === 'contacted') {
          addAction(actions, '已同意', 'accept', row);
          addAction(actions, '拒绝', 'decline', row);
        }
        if (page === 'accepted') {
          const details = el('button', '合作资料', 'action primary');
          details.type = 'button';
          details.onclick = () => editCollaboration(row);
          actions.append(details);
        }
        if (page === 'rejected') {
          const dBtn = el('button', '详情', 'action');
          dBtn.type = 'button';
          dBtn.onclick = () => inspectCreator(row);
          actions.append(dBtn);
        }

        tr.append(el('td', dateText(row.updated_at)), shop, handleTd, linkTd);

        if (page === 'accepted') {
          const infoTd = el('td');
          infoTd.append(makeAcceptedInfoCell(row));
          const progTd = el('td');
          progTd.append(progressCell(row));
          tr.append(infoTd, progTd, actions);
        } else if (page === 'contacted') {
          const ch = row.contact_channel ? (row.contact_channel === 'dm' ? 'IG DM' : 'Email') : '已触达';
          const cDate = row.contact_date ? dateText(row.contact_date) : dateText(row.updated_at);
          const contactTd = el('td');
          contactTd.append(el('span', ch, 'badge info'), el('div', cDate, 'sub-meta'));
          const reasonTd = el('td');
          reasonTd.append(makeReasonPreview(row));
          tr.append(contactTd, reasonTd, actions);
        } else {
          const reasonTd = el('td');
          reasonTd.append(makeReasonPreview(row));
          tr.append(reasonTd, actions);
        }
        return tr;
      },
      buildCard: row => {
        const card = el('article', null, 'm-card');
        const head = el('div', null, 'm-card-head');
        const hBtn = el('button', row.handle, 'handle-btn m-card-title');
        hBtn.type = 'button';
        hBtn.onclick = () => inspectCreator(row);
        head.append(hBtn, el('span', row.storeName, 'store-pill store-' + row.store));

        const meta = el('div', null, 'm-card-meta');
        meta.append(el('span', `更新: ${dateText(row.updated_at)}`));
        if (row.followers) meta.append(el('span', `粉丝: ${row.followers}`));
        if (page === 'contacted' && row.contact_channel) {
          meta.append(el('span', `渠道: ${row.contact_channel === 'dm' ? 'IG DM' : 'Email'}`));
        }

        const body = el('div', null, 'm-card-body');
        if (page === 'accepted') {
          body.append(makeAcceptedInfoCell(row), progressCell(row));
        } else {
          body.textContent = row.reason || row.approve_note || '—';
        }

        const actions = el('div', null, 'm-card-actions');
        const openLink = el('a', '主页', 'action');
        openLink.href = row.original_url;
        openLink.target = '_blank';
        openLink.rel = 'noopener noreferrer';
        openLink.style.textDecoration = 'none';
        actions.append(openLink);
        const detailBtn = el('button', '详情', 'action');
        detailBtn.type = 'button';
        detailBtn.onclick = () => inspectCreator(row);
        actions.append(detailBtn);
        if (page === 'ready') addAction(actions, '登记触达', 'contact', row);
        if (page === 'contacted') {
          addAction(actions, '已同意', 'accept', row);
          addAction(actions, '拒绝', 'decline', row);
        }
        if (page === 'accepted') {
          const details = el('button', '合作资料', 'action primary');
          details.type = 'button';
          details.onclick = () => editCollaboration(row);
          actions.append(details);
        }
        card.append(head, meta, body, actions);
        return card;
      }
    });
  }

  store.onchange = draw;
  date.onchange = draw;
  draw();
}

/* Templates, Legacy, Collaborations */
function renderLegacy(rows) {
  const content = $('#content');
  content.replaceChildren();
  const toolbar = el('div', null, 'toolbar');
  toolbar.append(el('div', null, 'toolbar-group'));
  toolbar.firstChild.append(makeSearchBox(draw, '搜索历史主页或来源...'));
  content.append(toolbar);
  const holder = el('div');
  content.append(holder);

  function draw() {
    const q = listSearch.trim().toLowerCase();
    const filtered = rows.filter(r => !q || String(r.original_url || '').toLowerCase().includes(q));
    renderResponsiveList({
      container: holder,
      headers: ['主页', '首次发现', '最近记录', '原始触达状态'],
      rows: filtered,
      emptyText: '暂无历史档案记录',
      buildTr: row => {
        const tr = el('tr');
        const linkTd = el('td');
        linkTd.append(makeLinkWrap(row.original_url));
        tr.append(
          linkTd,
          el('td', dateText(row.first_seen_at)),
          el('td', dateText(row.last_reported_at)),
          el('td', row.contact_status === '历史来源记录' ? '历史来源记录，触达状态待确认' : '触达状态待确认')
        );
        return tr;
      },
      buildCard: row => {
        const card = el('article', null, 'm-card');
        card.append(makeLinkWrap(row.original_url));
        const meta = el('div', null, 'm-card-meta');
        meta.append(el('span', `首次: ${dateText(row.first_seen_at)}`), el('span', `最近: ${dateText(row.last_reported_at)}`));
        card.append(meta, el('div', '触达状态待确认', 'sub-meta'));
        return card;
      }
    });
  }
  draw();
}

function renderCollaborations(rows) {
  const content = $('#content');
  content.replaceChildren();
  const toolbar = el('div', null, 'toolbar');
  toolbar.append(el('div', null, 'toolbar-group'));
  toolbar.firstChild.append(makeSearchBox(draw, '搜索合作红人账号、主页或店铺...'));
  content.append(toolbar);
  const holder = el('div');
  content.append(holder);

  function draw() {
    const q = listSearch.trim().toLowerCase();
    const filtered = rows.filter(r =>
      !q || [r.handle, r.original_url, r.store_name].some(v => String(v || '').toLowerCase().includes(q))
    );
    renderResponsiveList({
      container: holder,
      headers: ['红人', '主页', '所属店铺', '历史转化金额（币种待确认）'],
      rows: filtered,
      emptyText: '暂无已确认的合作记录',
      buildTr: row => {
        const tr = el('tr');
        const linkTd = el('td');
        linkTd.append(makeLinkWrap(row.original_url));
        const shopTd = el('td');
        if (row.store_slug) {
          shopTd.append(el('span', storeLabel(row.store_slug), 'store-pill store-' + row.store_slug));
        } else {
          shopTd.textContent = row.store_name || '待确认';
        }
        tr.append(
          el('td', row.handle || '—'),
          linkTd,
          shopTd,
          el('td', row.sales_amount == null ? '暂无数据' : `${row.sales_amount} ${row.currency || ''}`.trim())
        );
        return tr;
      },
      buildCard: row => {
        const card = el('article', null, 'm-card');
        const head = el('div', null, 'm-card-head');
        head.append(el('strong', row.handle || '—', 'm-card-title'), el('span', storeLabel(row.store_slug), 'badge muted'));
        card.append(head, makeLinkWrap(row.original_url), el('div', `转化金额: ${row.sales_amount == null ? '暂无数据' : row.sales_amount}`, 'm-card-meta'));
        return card;
      }
    });
  }
  draw();
}

function renderTemplates(rows) {
  const content = $('#content');
  content.replaceChildren();
  const toolbar = el('div', null, 'toolbar');
  toolbar.append(el('div', null, 'toolbar-group'));
  toolbar.firstChild.append(makeSearchBox(draw, '搜索话术标题或内容...'));
  content.append(toolbar);

  const grid = el('div', null, 'templates');
  content.append(grid);

  function draw() {
    const q = listSearch.trim().toLowerCase();
    const filtered = rows.filter(r =>
      !q || [r.title, r.body, r.template_key].some(v => String(v || '').toLowerCase().includes(q))
    );
    grid.replaceChildren();
    if (!filtered.length) {
      grid.append(el('div', '暂无匹配话术', 'empty-state'));
      return;
    }
    for (const row of filtered) {
      const card = el('article', null, 'template-card');
      const head = el('div', null, 'template-head');
      head.append(el('h3', row.title), el('span', row.template_key || '模板', 'badge muted'));
      const pre = el('pre', row.body);
      const btn = el('button', '复制话术正文', 'action primary');
      btn.type = 'button';
      btn.onclick = () => copyText(row.body, '话术');
      card.append(head, pre, btn);
      grid.append(card);
    }
  }
  draw();
}

/* Creator Detail & Screening Evidence Modal */
async function inspectCreator(row) {
  openModal({
    title: row.handle || '红人详情',
    subtitle: `${row.storeName || storeLabel(row.store_slug || $('#store').value)} · ${statusNames[row.status] || row.status || ''}`,
    wide: true,
    buildBody: (body, { setError }) => {
      const quickSec = el('div', null, 'detail-section');
      quickSec.append(el('h4', '基础信息'));
      const kv = el('div', null, 'detail-kv');
      const addKv = (k, v) => {
        const box = el('div');
        box.append(el('span', k), el('div', v || '暂无'));
        kv.append(box);
      };
      addKv('粉丝数', row.followers || '未记录');
      addKv('安全核查', (safetyNames[row.safety_flag] || [row.safety_flag || '未知'])[0]);
      addKv('原因代码', row.reason_code || '无');
      addKv('核实/更新时间', shortDateTime(row.verified_at || row.updated_at));
      quickSec.append(kv);
      if (row.original_url) {
        quickSec.append(makeLinkWrap(row.original_url, row.original_url));
      }
      body.append(quickSec);

      const reasonSec = el('div', null, 'detail-section');
      reasonSec.append(el('h4', '筛选与审核说明'));
      reasonSec.append(el('div', row.reason || '暂无详细说明', 'reason-body'));
      const urls = splitEvidenceUrls(row.evidence_url);
      if (urls.length) {
        const links = el('div', null, 'evidence-links');
        urls.forEach((u, idx) => {
          const a = el('a', `证据链接 ${idx + 1}`);
          a.href = u;
          a.target = '_blank';
          a.rel = 'noopener noreferrer';
          links.append(a);
        });
        reasonSec.append(links);
      }
      body.append(reasonSec);

      if (row.id) {
        const dynamicSec = el('div', null, 'detail-section');
        dynamicSec.append(el('h4', '工作流时间线与跨店情况'));
        const loadingLine = el('div', '正在加载完整历史记录...', 'sub-meta');
        dynamicSec.append(loadingLine);
        body.append(dynamicSec);

        api(`creator-detail?id=${encodeURIComponent(row.id)}`)
          .then(detail => {
            loadingLine.remove();
            if (detail.cross_store?.length) {
              const cs = el('div', '其他店铺记录：' + detail.cross_store.map(c => `${storeLabel(c.store_slug)}（${statusNames[c.status] || c.status}）`).join('、'), 'badge info');
              dynamicSec.append(cs);
            }
            const tl = el('div', null, 'timeline');
            if (!detail.events?.length) {
              tl.append(el('div', '暂无工作流变更事件', 'sub-meta'));
            } else {
              for (const ev of detail.events) {
                const item = el('div', null, 'timeline-item');
                let extra = '';
                try {
                  const d = JSON.parse(ev.details_json || '{}');
                  if (d.note) extra = ` · ${d.note}`;
                  else if (d.reason) extra = ` · ${d.reason}`;
                  else if (d.channel) extra = ` · ${d.channel} (${d.contact_date || ''})`;
                } catch { /* ignore */ }
                item.append(
                  el('span', `${eventLabels[ev.event_type] || ev.event_type}${extra}`),
                  el('span', shortDateTime(ev.occurred_at), 'sub-meta')
                );
                tl.append(item);
              }
            }
            dynamicSec.append(tl);
          })
          .catch(err => {
            loadingLine.remove();
            setError('加载详情失败：' + err.message);
          });
      }
    },
    buildFooter: (foot, { close }) => {
      const ok = el('button', '关闭', 'action primary');
      ok.type = 'button';
      ok.onclick = close;
      foot.append(ok);
    }
  });
}

/* Action Buttons & Custom Liquid Glass Action Modals (replaces prompt/confirm/alert) */
function addAction(cell, label, action, row) {
  if (currentRole !== 'editor') return;
  const button = el('button', label, 'action' + (['approve', 'accept', 'contact'].includes(action) ? ' primary' : action === 'decline' ? ' danger' : ''));
  button.type = 'button';
  button.onclick = () => {
    if (action === 'approve') return openNoteActionModal({ action, row, title: '人工审核通过', fieldLabel: '审核备注（选填）', placeholder: '', chips: [], submitText: '确认通过' });
    if (action === 'decline') return openNoteActionModal({ action, row, title: '标记为已拒绝', fieldLabel: '拒绝原因（必填）', placeholder: '', chips: ['长期未回复', '报价超出预算', '档期不合适', '红人婉拒合作'], submitText: '确认拒绝', danger: true });
    if (action === 'contact') return openContactModal(row);
    submitAction(row, action, {});
  };
  cell.append(button);
}

async function submitAction(row, action, extra) {
  try {
    await api('action', {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ id: row.id, version: row.version, action, ...extra })
    });
    showToast('操作已保存');
    await Promise.all([load(), refreshNavBadges()]);
  } catch (error) {
    showToast(error.message || '操作失败', true);
  }
}

function openNoteActionModal({ action, row, title, fieldLabel, placeholder, chips, submitText, danger = false }) {
  openModal({
    title,
    subtitle: `${row.handle} · ${row.storeName || storeLabel($('#store').value)}`,
    buildBody: (body, { close, setError }) => {
      const wrap = el('label', null, 'field');
      wrap.append(el('span', fieldLabel));
      const textarea = el('textarea');
      textarea.placeholder = placeholder;
      wrap.append(textarea);

      const chipBar = el('div', null, 'chip-row');
      for (const text of chips) {
        const c = el('button', text, 'chip');
        c.type = 'button';
        c.onclick = () => {
          textarea.value = text;
          textarea.focus();
        };
        chipBar.append(c);
      }

      body.append(chipBar, wrap);
      body._getText = () => textarea.value.trim();
      body._focus = () => textarea.focus();
      setTimeout(() => textarea.focus(), 40);
    },
    buildFooter: (foot, { dialog, close, setError }) => {
      const cancel = el('button', '取消', 'action');
      cancel.type = 'button';
      cancel.onclick = close;
      const submit = el('button', submitText, 'action ' + (danger ? 'danger' : 'primary'));
      submit.type = 'button';
      submit.onclick = async () => {
        const val = dialog.querySelector('.modal-body')._getText();
        if (action !== 'approve' && !val) {
          setError('请填写拒绝原因');
          dialog.querySelector('.modal-body')._focus();
          return;
        }
        submit.disabled = true;
        submit.textContent = '提交中...';
        setError('');
        try {
          const payload = action === 'approve' ? { note: val } : { reason: val };
          await api('action', {
            method: 'POST',
            headers: { 'content-type': 'application/json' },
            body: JSON.stringify({ id: row.id, version: row.version, action, ...payload })
          });
          close();
          showToast('状态已更新');
          await Promise.all([load(), refreshNavBadges()]);
        } catch (err) {
          setError(err.message || '提交失败');
          submit.disabled = false;
          submit.textContent = submitText;
        }
      };
      foot.append(cancel, submit);
    }
  });
}

function openContactModal(row) {
  let channel = 'dm';
  let needCrossConfirm = false;

  openModal({
    title: '登记触达记录',
    subtitle: `${row.handle} · ${row.storeName || storeLabel($('#store').value)}`,
    buildBody: (body) => {
      const chField = el('div', null, 'field');
      chField.append(el('span', '触达渠道'));
      const seg = el('div', null, 'seg-group');
      const dmBtn = el('button', 'Instagram DM', 'seg-btn active');
      const mailBtn = el('button', 'Email 邮件', 'seg-btn');
      dmBtn.type = 'button';
      mailBtn.type = 'button';
      dmBtn.onclick = () => {
        channel = 'dm';
        dmBtn.classList.add('active');
        mailBtn.classList.remove('active');
      };
      mailBtn.onclick = () => {
        channel = 'email';
        mailBtn.classList.add('active');
        dmBtn.classList.remove('active');
      };
      seg.append(dmBtn, mailBtn);
      chField.append(seg);

      const dateField = el('label', null, 'field');
      dateField.append(el('span', '触达日期'));
      const dateInput = el('input');
      dateInput.type = 'date';
      dateInput.value = todayShanghai();
      dateField.append(dateInput);

      const warnBox = el('div', '', 'modal-error');
      warnBox.hidden = true;

      body.append(chField, dateField, warnBox);
      body._getDate = () => dateInput.value;
      body._warnBox = warnBox;
    },
    buildFooter: (foot, { dialog, close, setError }) => {
      const cancel = el('button', '取消', 'action');
      cancel.type = 'button';
      cancel.onclick = close;
      const submit = el('button', '确认已触达', 'action primary');
      submit.type = 'button';
      submit.onclick = async () => {
        const modalBody = dialog.querySelector('.modal-body');
        const contactDate = modalBody._getDate();
        if (!/^\d{4}-\d{2}-\d{2}$/.test(contactDate || '')) {
          setError('请选择有效的触达日期');
          return;
        }
        submit.disabled = true;
        submit.textContent = '提交中...';
        setError('');
        try {
          await api('action', {
            method: 'POST',
            headers: { 'content-type': 'application/json' },
            body: JSON.stringify({
              id: row.id,
              version: row.version,
              action: 'contact',
              channel,
              contact_date: contactDate,
              confirm_cross_store: needCrossConfirm
            })
          });
          close();
          showToast('已登记触达');
          await Promise.all([load(), refreshNavBadges()]);
        } catch (err) {
          if (err.detail?.error === 'cross_store_contact') {
            needCrossConfirm = true;
            setError(`注意：其他店铺「${storeLabel(err.detail.store)}」已联系过该红人。如确认仍要继续，请再次点击右侧按钮。`);
            submit.textContent = '确认继续登记';
            submit.disabled = false;
            return;
          }
          setError(err.message || '登记失败');
          submit.disabled = false;
          submit.textContent = needCrossConfirm ? '确认继续登记' : '确认已触达';
        }
      };
      foot.append(cancel, submit);
    }
  });
}

/* Collaboration Details Modal (Liquid Glass, fully closable, clean product cards) */
async function editCollaboration(row) {
  try {
    const [data, products] = await Promise.all([
      api('current-collaboration?id=' + encodeURIComponent(row.id)),
      api('collaboration-products?id=' + encodeURIComponent(row.id))
    ]);

    const readOnly = currentRole !== 'editor';
    const fields = {};
    const items = [];

    openModal({
      title: '合作资料',
      subtitle: `${row.handle} · ${row.storeName || storeLabel(row.store_slug)}`,
      wide: true,
      buildBody: (body) => {
        const grid = el('div', null, 'form-grid');
        const defs = [
          ['country', '国家 / 地区', 'text', ''],
          ['clothing_cost', '服装成本（注明币种）', 'text', ''],
          ['shipping_completed_on', '寄送完成日期', 'date', ''],
          ['address', '收件地址', 'textarea', '']
        ];

        for (const [key, label, type, placeholder] of defs) {
          if (key === 'address' && readOnly) continue;
          const wrap = el('label', null, 'field' + (key === 'address' || key === 'shipping_completed_on' ? ' form-full' : ''));
          wrap.append(el('span', label));
          const input = type === 'textarea' ? el('textarea') : el('input');
          if (type !== 'textarea') input.type = type;
          input.placeholder = placeholder;
          input.value = data[key] || '';
          input.disabled = readOnly;
          wrap.append(input);
          grid.append(wrap);
          fields[key] = input;
        }
        body.append(grid);

        const productsBox = el('div', null, 'product-list');
        productsBox.append(el('strong', '合作产品'));

        for (let i = 1; i <= 3; i++) {
          const previous = products.find(p => p.slot === i) || {};
          const card = el('div', null, 'product-card');
          const top = el('div', null, 'product-top');
          top.append(el('span', `产品 ${i}`, 'field'));

          const choices = el('div', null, 'review-controls');
          const select = { value: previous.decision || '' };
          const badge = el('span', '', 'review-status');
          const buttons = [];

          function updateReview() {
            badge.textContent =
              select.value === 'approved' ? '符合要求' : select.value === 'change_requested' ? '请换款' : '待审核';
            for (const pair of buttons) {
              pair.button.classList.toggle('selected', select.value === pair.value);
              pair.button.setAttribute('aria-pressed', String(select.value === pair.value));
            }
          }

          choices.append(badge);
          for (const [value, text, title] of [
            ['approved', '✓ 符合', '符合要求'],
            ['change_requested', '✕ 换款', '不符合要求']
          ]) {
            const btn = el('button', text, 'review-button');
            btn.type = 'button';
            btn.title = title;
            btn.disabled = readOnly;
            btn.onclick = () => {
              select.value = select.value === value ? '' : value;
              updateReview();
            };
            buttons.push({ button: btn, value });
            choices.append(btn);
          }

          top.append(choices);

          const inputRow = el('div', null, 'product-input-row');
          const input = el('input');
          input.type = 'url';
          input.placeholder = 'https://...';
          input.value = previous.product_url || '';
          input.disabled = readOnly;
          input.className = 'glass-input';

          const openBtn = el('a', '打开', 'action');
          openBtn.target = '_blank';
          openBtn.rel = 'noopener noreferrer';
          openBtn.style.textDecoration = 'none';
          const syncLink = () => {
            const ok = /^https:\/\//i.test(input.value.trim());
            openBtn.hidden = !ok;
            if (ok) openBtn.href = input.value.trim();
          };
          syncLink();

          input.addEventListener('input', () => {
            if (input.value !== previous.product_url) select.value = '';
            syncLink();
            updateReview();
          });

          updateReview();
          inputRow.append(input, openBtn);
          card.append(top, inputRow);
          productsBox.append(card);
          items.push({ input, select });
        }

        body.append(productsBox);
      },
      buildFooter: (foot, { close, setError }) => {
        const cancel = el('button', readOnly ? '关闭' : '取消', 'action');
        cancel.type = 'button';
        cancel.onclick = close;
        foot.append(cancel);

        if (!readOnly) {
          const save = el('button', '保存资料', 'action primary');
          save.type = 'button';
          save.onclick = async () => {
            save.disabled = true;
            save.textContent = '保存中...';
            setError('');
            try {
              await api('current-collaboration', {
                method: 'POST',
                headers: { 'content-type': 'application/json' },
                body: JSON.stringify({
                  id: row.id,
                  product_url: items[0].input.value,
                  ...Object.fromEntries(Object.entries(fields).map(([key, input]) => [key, input.value]))
                })
              });
              await api('collaboration-products', {
                method: 'POST',
                headers: { 'content-type': 'application/json' },
                body: JSON.stringify({
                  id: row.id,
                  products: items.map(item => ({ url: item.input.value, decision: item.select.value }))
                })
              });
              close();
              showToast('合作资料已保存');
              load();
            } catch (error) {
              setError(error.message || '保存失败，请检查输入格式或链接（需为 https://）');
              save.disabled = false;
              save.textContent = '保存资料';
            }
          };
          foot.append(save);
        }
      }
    });
  } catch (error) {
    showToast('读取合作资料失败：' + error.message, true);
  }
}

/* Events & Init */
$('#store').onchange = () => {
  selectedBatchId = '';
  $('#batch').replaceChildren();
  load();
  if (page === 'results' && resultsMode === 'batch') fetchCalendar().catch(err => showToast(err.message, true));
};

$('#batch').onchange = () => {
  selectedBatchId = $('#batch').value;
  load();
};

$('#refresh-btn').onclick = () => {
  load();
  showToast('已刷新');
};

setupCalendar();
setNav();

try {
  const [stores, identity] = await Promise.all([api('stores'), api('me')]);
  storeMap = new Map(stores.map(s => [s.slug, s.name]));
  for (const store of stores) {
    const option = el('option', store.name);
    option.value = store.slug;
    $('#store').append(option);
  }
  $('#user-email').textContent = identity.email;
  currentRole = identity.role;
  const badge = $('#role-badge');
  badge.textContent = currentRole === 'editor' ? '编辑权限' : '只读';
  badge.hidden = false;

  await fetchCalendar().catch(() => {});
  load();
} catch (error) {
  showError(error);
}
