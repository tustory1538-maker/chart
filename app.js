// 보조지표 칸 경계선 잡는 영역 (원래 7px): PC 13px, 터치 21px
window.__SEPH = matchMedia('(pointer:coarse)').matches ? 21 : 13;
(() => {
'use strict';
const { init, dispose, registerLocale, registerIndicator } = klinecharts;
const TK = window.TOOLKIT;
const $ = s => document.querySelector(s);
const LS = {
  get(k, d) { try { const v = localStorage.getItem(k); return v ? JSON.parse(v) : d; } catch { return d; } },
  set(k, v) { try { localStorage.setItem(k, JSON.stringify(v)); } catch {} }
};
const clone = o => JSON.parse(JSON.stringify(o));
const MOCK = new URLSearchParams(location.search).has('mock');

// ───────── 기본값 ─────────
const MARKETS = {
  futures: { rest: 'https://fapi.binance.com/fapi/v1', ws: 'wss://fstream.binance.com/market', badge: '선물' },
  spot:    { rest: 'https://api.binance.com/api/v3',  ws: 'wss://stream.binance.com:9443', badge: '현물' },
  upbit:   { rest: 'https://api.upbit.com/v1',        ws: 'wss://api.upbit.com/websocket/v1', badge: '업비트' },
  hl:      { rest: 'https://api.hyperliquid.xyz/info', ws: 'wss://api.hyperliquid.xyz/ws', badge: '해외' }
};
const TFS = {
  '1m':[{type:'minute',span:1},6e4], '3m':[{type:'minute',span:3},18e4], '5m':[{type:'minute',span:5},3e5],
  '15m':[{type:'minute',span:15},9e5], '30m':[{type:'minute',span:30},18e5], '1h':[{type:'hour',span:1},36e5],
  '2h':[{type:'hour',span:2},72e5], '4h':[{type:'hour',span:4},144e5], '6h':[{type:'hour',span:6},216e5],
  '12h':[{type:'hour',span:12},432e5], '1d':[{type:'day',span:1},864e5], '1w':[{type:'week',span:1},6048e5],
  '1M':[{type:'month',span:1},2592e6]
};
const TF_SHOW = Object.keys(TFS);
const MAIN_INDS = ['MA','EMA','SMA','BOLL','ICHI','SAR','BBI','NWE','WICK','CM','BGM'];
const SUB_INDS = ['VOL','RSI','STOCH','MACD','KDJ','CCI','OBV','DMI','WR','ROC','MTM','TRIX','BIAS'];
const IND_NAMES = { MA:'이동평균', EMA:'지수이동평균', SMA:'평활이동평균', BOLL:'볼린저밴드', ICHI:'일목균형표', SAR:'파라볼릭 SAR', BBI:'BBI', NWE:'나다라야-왓슨 엔벨로프', WICK:'꼬리받기 백테스트 (RSI·CCI 지정가)', CM:'캔들매매법 (기준선·깊이·구간·캔들군 신호)', BGM:'변곡매매 지표 Pro', VOL:'거래량', RSI:'RSI', STOCH:'스토캐스틱 (슬로우)', MACD:'MACD', KDJ:'KDJ', CCI:'CCI', OBV:'OBV', DMI:'DMI', WR:'윌리엄스 %R', ROC:'ROC', MTM:'모멘텀', TRIX:'TRIX', BIAS:'이격도' };
const VAR_PARAMS = ['MA','EMA','SMA','RSI','WR','BIAS'];
const PARAM_NAMES = { BGM: ['신호 판단용 하이킨아시', '청산맵 민감도 1', '청산맵 민감도 2', '🚀/💥 신호 표시'], CM: ['적깊 비율 (파동 높이 대비)', '손익비', '최대 보유 봉 수', '최대 손절 %', '방향 (1=양쪽, 2=매수, 3=매도)', '위치 필터 (1=켬, 0=끔)', '무효 신호 표시 (1=켬, 0=끔)'], WICK: ['RSI 기준(롱≤, 숏≥100-값)', 'CCI 기준(±)', '지정가 간격 %', '대기 봉 수', '손절 ATR 배수', '손익비', '최대 보유 봉 수', '24h 거래대금 하한(백만)', '방향 (1=양쪽, 2=롱, 3=숏)'], NWE: ['대역폭', '배수', '리페인트'], ICHI: ['전환선 기간', '기준선 기간', '선행스팬2 기간', '이동 (선행·후행)'], STOCH: ['%K 기간', '%K 스무딩', '%D 기간'], BOLL: ['기간', '표준편차'], MACD: ['단기', '장기', '시그널'], KDJ: ['기간', 'K', 'D'] };
// 오실레이터 기준선 기본값 (상단·중단·하단)
// 지표별 기본 선 색 (트뷰 원본과 같게)
const IND_LINE_DEF = {
  NWE: [{ color: '#089981', size: 1 }, { color: '#F23645', size: 1 }],
  ICHI: [{ color: '#2962FF', size: 1, line: 'solid' }, { color: '#B71C1C', size: 1, line: 'solid' }, { color: '#43A047', size: 1, line: 'solid' }, { color: '#A5D6A7', size: 1, line: 'solid' }, { color: '#EF9A9A', size: 1, line: 'solid' }],
  BGM: [{ color: '#FFEB3B', size: 1 }, { color: '#FFFFFF', size: 1 }, { color: '#FFFFFF', size: 1 }, { color: '#00B5E2', size: 2 }, { color: '#4DBF56', size: 2 }]
};
const PARAM_BOOL = { NWE: [2], BGM: [0, 1, 2, 3] }; // 켬/끔 체크박스로 보여줄 파라미터
const LEVEL_DEF = { RSI: [70, 50, 30], STOCH: [80, 50, 20], KDJ: [80, 50, 20], CCI: [100, 0, -100], WR: [-20, -50, -80], MACD: [0], ROC: [0], MTM: [0], TRIX: [0], BIAS: [0] };
const FIXED_RANGE = { RSI: [0, 100], STOCH: [0, 100] };
const DRAW_GROUP = 'draw';
const LIMIT = 1000;
const MAGNET = { off: 'normal', weak: 'weak_magnet', strong: 'strong_magnet' };
const GRIDS = { '1': 1, '2h': 2, '2v': 2, '3': 3, '4': 4, '6': 6, '8': 8, '9': 9 };
const GRID_LABEL = { '1': '1', '2h': '2 ┃', '2v': '2 ━', '3': '3', '4': '4', '6': '6', '8': '8', '9': '9' };
const DEF_CELL = { market: 'futures', symbol: 'BTCUSDT', tf: '15m', main: ['EMA'], sub: ['VOL'], params: { EMA: [20, 60, 120] }, indStyles: {}, levels: {} };
const DEF_SETTINGS = {
  theme: 'dark', chartType: 'candle_solid',
  bodyUp: '#26a69a', bodyDown: '#ef5350', borderShow: true, borderUp: '#26a69a', borderDown: '#ef5350', wickShow: true, wickUp: '#26a69a', wickDown: '#ef5350',
  compareRule: 'current_open', lastLine: true, highLow: true,
  statusOHLC: 'tv', statusInd: 'auto', legendFold: 'ind',
  axisPos: 'right', scale: 'normal', invert: false, countdown: true,
  bg: '', gridV: true, gridH: true, gridColor: '', crossColor: '', textSize: 12, textColor: ''
};
function migrateSettings(s) {
  s = Object.assign({}, s || {});
  if (s.up && !s.bodyUp) { s.bodyUp = s.borderUp = s.wickUp = s.up; }
  if (s.down && !s.bodyDown) { s.bodyDown = s.borderDown = s.wickDown = s.down; }
  if (s.grid === false && s.gridV == null) { s.gridV = s.gridH = false; }
  if (!s.statusOHLC || ['auto', 'float', 'follow_cross'].includes(s.statusOHLC)) s.statusOHLC = 'tv';
  delete s.up; delete s.down; delete s.grid;
  return Object.assign(clone(DEF_SETTINGS), s);
}
const DEF_LAYOUT = { v: 3, grid: '1', active: 0, cells: [], settings: DEF_SETTINGS, magnet: 'off', wlOpen: true, sync: { symbol: false, tf: false, crosshair: true } };
const SWATCHES = ['#2962ff', '#f23645', '#089981', '#ff9800', '#f7c948', '#9c27b0', '#00bcd4', '#ffffff', '#787b86'];

// ───────── 업비트 정리: 업비트는 더 이상 안 씀 → 저장된 업비트 종목은 빼고, 업비트를 보던 칸은 BTCUSDT로 ─────────
(() => {
  const isUp = w => w && w.market === 'upbit';
  try {
    const wl = LS.get('watchlist', null); if (Array.isArray(wl) && wl.some(isUp)) LS.set('watchlist', wl.filter(w => !isUp(w)));
    const wls = LS.get('watchlists', null);
    if (Array.isArray(wls) && wls.some(l => (l.items || []).some(isUp))) LS.set('watchlists', wls.map(l => ({ ...l, items: (l.items || []).filter(w => !isUp(w)) })));
    const al = LS.get('alerts', null); if (Array.isArray(al) && al.some(isUp)) LS.set('alerts', al.filter(a => !isUp(a)));
    for (let i = 0; i < localStorage.length; i++) {
      const k = localStorage.key(i); if (!/^layout:/.test(k)) continue;
      const d = LS.get(k, null); if (!d) continue;
      let changed = false;
      const fix = c => { if (c && c.market === 'upbit') { c.market = 'futures'; c.symbol = 'BTCUSDT'; changed = true; } };
      (d.cells || []).forEach(fix); if (d.state) fix(d.state);
      if (changed) LS.set(k, d);
    }
  } catch {}
})();

// ───────── 레이아웃 저장 구조 ─────────
const newId = () => 'L' + Date.now().toString(36) + Math.random().toString(36).slice(2, 5);
let layouts = LS.get('layouts', null);
let curLayout = LS.get('curLayout', null);
if (!Array.isArray(layouts) || !layouts.length) {
  // v1 데이터 옮기기
  const id = newId();
  layouts = [{ id, name: '기본 레이아웃' }];
  LS.set('layout:' + id, { state: LS.get('state', {}), settings: LS.get('settings', {}) });
  const keys = [];
  for (let i = 0; i < localStorage.length; i++) { const k = localStorage.key(i); if (/^draw:(futures|spot):/.test(k)) keys.push(k); }
  keys.forEach(k => { localStorage.setItem('draw:' + id + ':' + k.slice(5), localStorage.getItem(k)); localStorage.removeItem(k); });
  curLayout = id;
  LS.set('layouts', layouts); LS.set('curLayout', id);
}
if (!layouts.some(l => l.id === curLayout)) curLayout = layouts[0].id;

let L = null; // 현재 레이아웃 데이터
function normCell(c) {
  const o = Object.assign(clone(DEF_CELL), c || {});
  ['params', 'indStyles', 'levels'].forEach(k => { if (!o[k] || typeof o[k] !== 'object') o[k] = {}; });
  return o;
}
function readLayout(id) {
  const d = LS.get('layout:' + id, {});
  let lay;
  if (d.v === 3) lay = Object.assign(clone(DEF_LAYOUT), d);
  else { // v2 → v3
    const st = d.state || {};
    lay = clone(DEF_LAYOUT);
    lay.cells = [st];
    lay.settings = d.settings || {};
    lay.magnet = st.magnet; lay.wlOpen = st.wlOpen !== false;
  }
  lay.settings = migrateSettings(lay.settings);
  lay.lockAll = !!lay.lockAll;
  lay.sync = Object.assign({ symbol: false, tf: false, crosshair: true }, lay.sync || {});
  if (lay.magnet === true) lay.magnet = 'weak';
  if (!MAGNET[lay.magnet]) lay.magnet = 'off';
  if (!GRIDS[lay.grid]) lay.grid = '1';
  lay.cells = (lay.cells || []).map(normCell);
  if (!lay.cells.length) lay.cells = [normCell()];
  lay.active = Math.min(lay.active || 0, GRIDS[lay.grid] - 1);
  return lay;
}
const saveLayout = () => LS.set('layout:' + curLayout, L);
const layoutName = () => (layouts.find(l => l.id === curLayout) || {}).name || '';

let watchlist = LS.get('watchlist', [
  { market: 'futures', symbol: 'BTCUSDT' }, { market: 'futures', symbol: 'ETHUSDT' },
  { market: 'futures', symbol: 'SOLUSDT' }, { market: 'futures', symbol: 'XRPUSDT' }
]);

// ───────── 유틸 ─────────
let toastTimer;
function toast(msg, ms = 2500) {
  const t = $('#toast'); t.textContent = msg; t.classList.add('show');
  clearTimeout(toastTimer); toastTimer = setTimeout(() => t.classList.remove('show'), ms);
}
const fmtTime = ts => new Date(ts).toLocaleString('ko-KR', { timeZone: 'Asia/Seoul', year: '2-digit', month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit', hour12: false });
const decimalsOf = s => { s = String(s); if (!s.includes('.')) return 0; return s.replace(/0+$/, '').split('.')[1]?.length || 0; };
const fmtPrice = (p, d) => Number(p).toLocaleString('en-US', { minimumFractionDigits: d, maximumFractionDigits: d });
const trimNum = s => { s = String(s); return s.includes('.') ? s.replace(/0+$/, '').replace(/\.$/, '') : s; };
const fmtKrw = v => v >= 1e12 ? (v / 1e12).toFixed(1) + '조' : v >= 1e8 ? Math.round(v / 1e8).toLocaleString() + '억' : Math.round(v / 1e4).toLocaleString() + '만';
const fmtBig = v => v >= 1e9 ? (v / 1e9).toFixed(2) + 'B' : v >= 1e6 ? (v / 1e6).toFixed(1) + 'M' : v >= 1e3 ? (v / 1e3).toFixed(0) + 'K' : Math.round(v) + '';
const tfOfPeriod = p => Object.keys(TFS).find(k => TFS[k][0].type === p.type && TFS[k][0].span === p.span);
const hexA = (hex, a) => { const h = hex.replace('#', ''); const n = parseInt(h.length === 3 ? h.split('').map(c => c + c).join('') : h, 16); return `rgba(${n >> 16 & 255},${n >> 8 & 255},${n & 255},${a})`; };
const esc = s => String(s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));

// ───────── 데이터 (Binance REST / WS) ─────────
const toBar = k => ({ timestamp: k[0], open: +k[1], high: +k[2], low: +k[3], close: +k[4], volume: +k[5], turnover: +k[7] });
async function fetchKlines(market, symbol, tf, { startTime, endTime, limit = LIMIT } = {}) {
  if (MOCK) return mockKlines(symbol, tf, { startTime, endTime, limit: market === 'upbit' ? Math.min(limit, batchSize(market, tf)) : limit });
  if (market === 'upbit') return upbitKlines(symbol, tf, { startTime, endTime });
  if (market === 'hl') return hlKlines(symbol, tf, { startTime, endTime, limit });
  const q = new URLSearchParams({ symbol, interval: tf, limit });
  if (startTime != null) q.set('startTime', startTime);
  if (endTime != null) q.set('endTime', endTime);
  const r = await fetch(`${MARKETS[market].rest}/klines?${q}`);
  if (!r.ok) throw new Error(r.status === 400 ? '종목 이름을 확인해 주세요' : `HTTP ${r.status}`);
  return (await r.json()).map(toBar);
}
// 한 번에 받는 봉 개수 (이보다 적게 오면 더 이전/이후 데이터가 없다는 뜻)
function batchSize(market, tf) { return market === 'hl' ? 1 : market === 'upbit' ? Math.floor(200 / (UPBIT_TF[tf] ? UPBIT_TF[tf][1] : 1)) - 1 : LIMIT; }

// ───────── 업비트 ─────────
// 브라우저에서 부르는 업비트 REST는 약 10초에 1번으로 제한돼서, 과거 캔들만 REST로 아껴 받고
// 실시간 가격·캔들·목록은 전부 웹소켓으로 받음
const UPBIT_TF = { // 우리 타임프레임 → [업비트 캔들 종류, 몇 개를 합칠지]
  '1m': ['minutes/1', 1], '3m': ['minutes/3', 1], '5m': ['minutes/5', 1], '15m': ['minutes/15', 1], '30m': ['minutes/30', 1],
  '1h': ['minutes/60', 1], '2h': ['minutes/60', 2], '4h': ['minutes/240', 1], '6h': ['minutes/60', 6], '12h': ['minutes/240', 3],
  '1d': ['days', 1], '1w': ['weeks', 1], '1M': ['months', 1]
};
const UPBIT_WS_CANDLE = { '1m': 'candle.1m', '3m': 'candle.3m', '5m': 'candle.5m', '15m': 'candle.15m', '30m': 'candle.30m', '1h': 'candle.60m', '4h': 'candle.240m' };
const upbitQ = { chain: Promise.resolve(), last: 0, waitedToast: 0 };
function upbitGet(path) {
  const run = async () => {
    for (let i = 0; i < 14; i++) {
      const wait = upbitQ.last + 300 - Date.now(); if (wait > 0) await new Promise(r => setTimeout(r, wait));
      upbitQ.last = Date.now();
      const r = await fetch(`${MARKETS.upbit.rest}${path}`);
      if (r.status === 429) {
        if (Date.now() - upbitQ.waitedToast > 8000) { upbitQ.waitedToast = Date.now(); toast('업비트 요청 제한으로 잠깐 기다리는 중…', 3000); }
        await new Promise(r => setTimeout(r, 2000)); continue;
      }
      if (!r.ok) throw new Error(r.status === 404 ? '업비트 종목 이름을 확인해 주세요 (예: KRW-BTC)' : `HTTP ${r.status}`);
      return r.json();
    }
    throw new Error('업비트 요청이 너무 많아요. 잠시 후 다시 시도해 주세요');
  };
  const p = upbitQ.chain.then(run, run);
  upbitQ.chain = p.catch(() => {});
  return p;
}
const isoSec = ts => new Date(ts).toISOString().slice(0, 19) + 'Z';
const upbitBar = x => ({ timestamp: Date.parse(x.candle_date_time_utc + 'Z'), open: +x.opening_price, high: +x.high_price, low: +x.low_price, close: +x.trade_price, volume: +x.candle_acc_trade_volume, turnover: +x.candle_acc_trade_price });
function barStart(ts, tf) {
  if (tf === '1M') { const d = new Date(ts); return Date.UTC(d.getUTCFullYear(), d.getUTCMonth(), 1); }
  if (tf === '1w') return Math.floor((ts - 4 * 864e5) / 6048e5) * 6048e5 + 4 * 864e5; // 월요일 00:00 UTC
  const ms = TFS[tf][1]; return Math.floor(ts / ms) * ms;
}
function aggregate(bars, tf) {
  const out = [];
  for (const b of bars) {
    const t = barStart(b.timestamp, tf), last = out[out.length - 1];
    if (last && last.timestamp === t) { last.high = Math.max(last.high, b.high); last.low = Math.min(last.low, b.low); last.close = b.close; last.volume += b.volume; last.turnover += b.turnover; }
    else out.push({ ...b, timestamp: t });
  }
  return out;
}
async function upbitKlines(code, tf, { startTime, endTime }) {
  const [path, n] = UPBIT_TF[tf], baseMs = n > 1 ? TFS[tf][1] / n : TFS[tf][1];
  let to;
  if (startTime != null) to = Math.min(Date.now(), startTime + 200 * baseMs);      // 리플레이: 시작점 이후 200개
  else if (endTime != null) to = endTime + 1000;                                     // 과거로 스크롤
  const q = `/candles/${path}?market=${encodeURIComponent(code)}&count=200${to ? '&to=' + isoSec(to) : ''}`;
  let bars = (await upbitGet(q)).map(upbitBar).reverse();
  if (n > 1) bars = aggregate(bars, tf);
  if (startTime != null) bars = bars.filter(b => b.timestamp >= startTime);
  if (endTime != null) bars = bars.filter(b => b.timestamp <= endTime);
  return bars;
}
// 웹소켓으로 현재가 한 번 받기 (REST 제한 피하기)
function upbitSnapshot(codes) {
  return new Promise(resolve => {
    const out = {}; let ws;
    const done = () => { try { ws.close(); } catch {} resolve(out); };
    const timer = setTimeout(done, 2500);
    try { ws = new WebSocket(MARKETS.upbit.ws); } catch { clearTimeout(timer); return resolve(out); }
    ws.onopen = () => ws.send(JSON.stringify([{ ticket: 'snap' + Date.now() }, { type: 'ticker', codes, isOnlySnapshot: true }]));
    ws.onmessage = async e => {
      try { const d = JSON.parse(typeof e.data === 'string' ? e.data : await e.data.text()); out[d.code] = d; if (Object.keys(out).length >= codes.length) { clearTimeout(timer); done(); } } catch {}
    };
    ws.onerror = () => { clearTimeout(timer); done(); };
  });
}
function upbitPrecision(code, price) {
  if (code.startsWith('BTC-')) return 8;
  if (code.startsWith('USDT-')) return price >= 100 ? 2 : price >= 1 ? 3 : 6;
  return price >= 1000 ? 0 : price >= 100 ? 1 : price >= 10 ? 2 : price >= 1 ? 3 : price >= 0.1 ? 4 : 5;
}
async function upbitMarkets() {
  const c = LS.get('upbit:markets', null);
  if (c && Date.now() - c.t < 864e5) return c.list;
  const list = (await upbitGet('/market/all?isDetails=false')).map(m => ({ s: m.market, n: m.korean_name }));
  LS.set('upbit:markets', { t: Date.now(), list });
  return list;
}
const infoCache = {};
// ───────── 하이퍼리퀴드 (해외 지수·원자재·주식 무기한, trade.xyz) ─────────
const HL_DEX = 'xyz';
const hlCoin = s => HL_DEX + ':' + s;
const HL_TF = { '1m': ['1m', 1], '3m': ['3m', 1], '5m': ['5m', 1], '15m': ['15m', 1], '30m': ['30m', 1], '1h': ['1h', 1], '2h': ['2h', 1], '4h': ['4h', 1], '6h': ['2h', 3], '12h': ['12h', 1], '1d': ['1d', 1], '1w': ['1w', 1], '1M': ['1M', 1] };
const HL_ALIAS = { XYZ100: 'NAS100' };
const HL_NAMES = { XYZ100: '나스닥100', SP500: 'S&P500', JP225: '니케이225', KR200: '코스피200', NIFTY: '인도 니프티50', IBOV: '브라질 보베스파', DXY: '달러인덱스', VIX: 'VIX 변동성', GOLD: '금', SILVER: '은', PLATINUM: '백금', PALLADIUM: '팔라듐', COPPER: '구리', ALUMINIUM: '알루미늄', CL: 'WTI 원유', BRENTOIL: '브렌트유', NATGAS: '천연가스', URANIUM: '우라늄', CORN: '옥수수', WHEAT: '밀', EUR: '유로/달러', JPY: '달러/엔', GBP: '파운드/달러', KRW: '달러/원', SMSN: '삼성전자', SKHX: 'SK하이닉스', HYUNDAI: '현대차', EWY: '한국 ETF', EWJ: '일본 ETF', TSLA: '테슬라', NVDA: '엔비디아', AAPL: '애플', MSFT: '마이크로소프트', GOOGL: '구글', AMZN: '아마존', META: '메타', AMD: 'AMD', NFLX: '넷플릭스', TSM: 'TSMC', PLTR: '팔란티어', COIN: '코인베이스', MSTR: '스트래티지', INTC: '인텔', MU: '마이크론' };
const hlShow = s => HL_ALIAS[s] || s;
// 해외 목록 분류: 거래소 공식 분류(지수·원자재·환율·주식·비상장) + ETF·국내주식은 따로
const HL_KR = new Set(['SMSN', 'SKHX', 'SKHY', 'HYUNDAI']);
const HL_ETF = new Set(['DRAM', 'EWJ', 'EWT', 'EWY', 'EWZ', 'KORU', 'KSTR', 'LYTE', 'MAGS', 'MUU', 'NCLD', 'SMH', 'SNXX', 'SOXL', 'SOXS', 'TLT', 'TQQQ', 'URNM', 'XBI', 'XLE', 'QQQ', 'SPY', 'IWM', 'GLD', 'SLV', 'USO']);
const HL_GROUPS = [['idx', '지수'], ['cmd', '원자재'], ['fx', '환율'], ['etf', 'ETF'], ['kr', '국내주식'], ['stk', '해외주식'], ['pre', '비상장']];
let hlCats = (LS.get('hlCats', null) || {}).map || { XYZ100: 'indices', SP500: 'indices', JP225: 'indices', KR200: 'indices', NIFTY: 'indices', VIX: 'indices', GOLD: 'commodities', SILVER: 'commodities', CL: 'commodities', BRENTOIL: 'commodities', NATGAS: 'commodities', COPPER: 'commodities', DXY: 'fx', EUR: 'fx', JPY: 'fx', GBP: 'fx', KRW: 'fx' };
function loadHlCats() {
  const c = LS.get('hlCats', null); if (c && Date.now() - c.t < 864e5) return;
  hlPost({ type: 'perpConciseAnnotations' }).then(a => {
    const map = {}; for (const [n, o] of a || []) if (n.startsWith(HL_DEX + ':') && o && o.category) map[n.slice(HL_DEX.length + 1)] = o.category;
    if (Object.keys(map).length) { hlCats = map; LS.set('hlCats', { t: Date.now(), map }); if (AUTO_LISTS[wlCur] && AUTO_LISTS[wlCur].market === 'hl') renderWatchlist(); }
  }).catch(() => {});
}
function hlCatOf(sym) {
  if (HL_KR.has(sym)) return 'kr';
  if (HL_ETF.has(sym)) return 'etf';
  const c = hlCats[sym];
  return c === 'indices' ? 'idx' : c === 'commodities' ? 'cmd' : c === 'fx' ? 'fx' : c === 'preipo' ? 'pre' : 'stk';
}
let hlFold = LS.get('hlFold', {});
const symShow = (market, s) => market === 'hl' ? hlShow(s) : s;
function hlPost(body) {
  return fetch(MARKETS.hl.rest, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(body) })
    .then(r => { if (!r.ok) throw new Error('HTTP ' + r.status); return r.json(); });
}
let hlMetaP = null, hlMetaT = 0;
const hlPrev = {}, hlVol = {};
function hlMeta(force) {
  if (!hlMetaP || (force && Date.now() - hlMetaT > 5000) || Date.now() - hlMetaT > 60000) {
    hlMetaT = Date.now();
    const p = hlMetaP = hlPost({ type: 'metaAndAssetCtxs', dex: HL_DEX }).then(([m, c]) => {
      const out = m.universe.map((u, i) => ({ ...u, s: u.name.slice(HL_DEX.length + 1), ctx: c[i] || {} })).filter(u => !u.isDelisted);
      out.forEach(u => { hlPrev[u.s] = +u.ctx.prevDayPx || null; hlVol[u.s] = +u.ctx.dayNtlVlm || 0; });
      return out;
    });
    p.catch(() => { if (hlMetaP === p) hlMetaP = null; });
  }
  return hlMetaP;
}
const hlBar = x => ({ timestamp: x.t, open: +x.o, high: +x.h, low: +x.l, close: +x.c, volume: +x.v, turnover: +x.v * +x.c });
function aggGroup(arr, gt) {
  let v = 0, q = 0, hi = -Infinity, lo = Infinity;
  for (const x of arr) { v += x.volume; q += x.turnover || 0; if (x.high > hi) hi = x.high; if (x.low < lo) lo = x.low; }
  return { timestamp: gt, open: arr[0].open, high: hi, low: lo, close: arr[arr.length - 1].close, volume: v, turnover: q };
}
const hlTail = {}; // 6h처럼 합쳐 만드는 봉: 마지막 묶음의 조각들 (실시간 이어 붙이기용)
async function hlKlines(symbol, tf, { startTime, endTime, limit = LIMIT }) {
  const [iv, k] = HL_TF[tf], ms = TFS[tf][1], now = Date.now();
  const end = endTime != null ? endTime : startTime != null ? Math.min(now, startTime + limit * ms) : now;
  const start = startTime != null ? startTime : end - limit * ms;
  const raw = await hlPost({ type: 'candleSnapshot', req: { coin: hlCoin(symbol), interval: iv, startTime: Math.max(0, start), endTime: end } });
  let bars = (raw || []).map(hlBar).sort((a, b) => a.timestamp - b.timestamp);
  if (k > 1) {
    const g = new Map();
    for (const b of bars) { const gt = Math.floor(b.timestamp / ms) * ms; (g.get(gt) || g.set(gt, []).get(gt)).push(b); }
    const keys = [...g.keys()].sort((a, b) => a - b);
    if (endTime == null && keys.length) hlTail[symbol + '|' + tf] = g.get(keys[keys.length - 1]);
    bars = keys.map(gt => aggGroup(g.get(gt), gt));
  }
  return bars.slice(-limit);
}
function makeAgg(ms, seed) { // 조각 봉(예: 2h)을 받아 큰 봉(6h)으로
  const parts = new Map(); let g = null;
  (seed || []).forEach(b => { g = Math.floor(b.timestamp / ms) * ms; parts.set(b.timestamp, b); });
  return b => {
    const gt = Math.floor(b.timestamp / ms) * ms;
    if (gt !== g) { if (g != null && gt < g) return null; parts.clear(); g = gt; }
    parts.set(b.timestamp, b);
    return aggGroup([...parts.values()].sort((a, c) => a.timestamp - c.timestamp), gt);
  };
}
const hlSub = (coin, interval) => ws => ws.send(JSON.stringify({ method: 'subscribe', subscription: { type: 'candle', coin, interval } }));
async function symbolInfo(market, symbol) {
  const key = market + ':' + symbol;
  if (infoCache[key]) return infoCache[key];
  if (market === 'hl' && !MOCK) {
    try {
      const u = (await hlMeta()).find(x => x.s === symbol);
      if (u) {
        const px = +u.ctx.markPx || 0, ip = px >= 1 ? Math.floor(Math.log10(px)) + 1 : 0;
        const sig = px > 0 && px < 1 ? 5 - Math.floor(Math.log10(px)) - 1 : 5 - ip;
        const pp = Math.max(0, Math.min(6 - u.szDecimals, Math.max(sig, decimalsOf(u.ctx.markPx || '0'))));
        return (infoCache[key] = { pp, vp: u.szDecimals });
      }
    } catch {}
    return { pp: 2, vp: 3 };
  }
  if (market === 'upbit') {
    let pp = 0;
    if (!MOCK) { const s = (await upbitSnapshot([symbol]))[symbol]; if (s) pp = upbitPrecision(symbol, +s.trade_price); }
    else pp = 2;
    return (infoCache[key] = { pp, vp: 4 });
  }
  if (!MOCK) {
    try {
      const url = market === 'spot' ? `${MARKETS.spot.rest}/exchangeInfo?symbol=${symbol}` : `${MARKETS.futures.rest}/exchangeInfo`;
      if (!infoCache['_p' + url]) infoCache['_p' + url] = fetch(url).then(r => r.json());
      const j = await infoCache['_p' + url];
      for (const s of j.symbols || []) {
        const pf = s.filters.find(f => f.filterType === 'PRICE_FILTER');
        const lf = s.filters.find(f => f.filterType === 'LOT_SIZE');
        infoCache[market + ':' + s.symbol] = { pp: decimalsOf(pf?.tickSize ?? '0.01'), vp: decimalsOf(lf?.stepSize ?? '0.001') };
      }
      if (infoCache[key]) return infoCache[key];
    } catch (e) { console.warn(e); }
  }
  return (infoCache[key] = { pp: 2, vp: 3 });
}
const tickerCache = {};
async function loadTickers(market) {
  const c = tickerCache[market];
  if (c && Date.now() - c.t < 30000) return c.list;
  let list = [];
  if (MOCK) {
    list = (market === 'upbit' ? ['KRW-BTC','KRW-ETH','KRW-XRP','KRW-SOL','KRW-DOGE'] : ['BTCUSDT','ETHUSDT','SOLUSDT','XRPUSDT','BNBUSDT','DOGEUSDT','ADAUSDT','AVAXUSDT','LINKUSDT','SUIUSDT','TRXUSDT','DOTUSDT','LTCUSDT','PEPEUSDT','WIFUSDT'])
      .map((s, i) => ({ s, n: market === 'upbit' ? ['비트코인','이더리움','리플','솔라나','도지코인'][i] : '', p: trimNum((60000 / (i + 1)).toFixed(3)), chg: Math.sin(i * 3) * 6, qv: 1e10 / (i + 1) }));
  } else if (market === 'hl') {
    list = (await hlMeta(true)).map(u => { const p = +u.ctx.markPx, pv = +u.ctx.prevDayPx; return { s: u.s, n: [HL_ALIAS[u.s], HL_NAMES[u.s]].filter(Boolean).join(' '), p: trimNum(u.ctx.markPx), chg: pv ? (p - pv) / pv * 100 : 0, qv: +u.ctx.dayNtlVlm || 0 }; });
  } else if (market === 'upbit') {
    const mk = (await upbitMarkets()).filter(m => m.s.startsWith('KRW-'));
    const snap = await upbitSnapshot(mk.map(m => m.s));
    list = mk.filter(m => snap[m.s]).map(m => { const x = snap[m.s]; return { s: m.s, n: m.n, p: trimNum(x.trade_price), chg: x.signed_change_rate * 100, qv: +x.acc_trade_price_24h }; });
  } else {
    const arr = await (await fetch(`${MARKETS[market].rest}/ticker/24hr`)).json();
    list = arr.filter(x => !x.symbol.includes('_') && +x.quoteVolume > 0)
      .map(x => ({ s: x.symbol, p: trimNum(x.lastPrice), chg: +x.priceChangePercent, qv: +x.quoteVolume }));
  }
  list.sort((a, b) => b.qv - a.qv);
  tickerCache[market] = { t: Date.now(), list };
  return list;
}
// 웹소켓: 끊기면 자동 재연결 + '좀비 연결'(열려 있는데 데이터가 안 오는 상태) 감시
const WS_ALL = new Set();
function openWS(url, onMsg, onReopen, sub, idle = 60000, ping = null) {
  const h = { ws: null, closed: false, timer: null, dropped: false, last: Date.now(), tries: 0, idle };
  if (ping) h.pinger = setInterval(() => { try { h.ws && h.ws.readyState === 1 && h.ws.send(JSON.stringify(ping)); } catch {} }, 30000);
  const connect = () => {
    if (h.closed) return;
    clearTimeout(h.timer); h.last = Date.now();
    let ws; try { ws = h.ws = new WebSocket(url); } catch { h.timer = setTimeout(connect, 3000); return; }
    ws.onopen = () => { if (ws !== h.ws) return; h.last = Date.now(); h.tries = 0; if (sub) typeof sub === 'function' ? sub(ws) : ws.send(JSON.stringify(sub)); if (h.dropped && onReopen) onReopen(); h.dropped = false; };
    ws.onmessage = async e => { if (ws !== h.ws) return; h.last = Date.now(); try { const d = typeof e.data === 'string' ? e.data : await e.data.text(); onMsg(JSON.parse(d)); } catch {} };
    ws.onclose = () => { if (ws !== h.ws || h.closed) return; h.dropped = true; h.timer = setTimeout(connect, Math.min(10000, 500 * 2 ** h.tries++)); };
    ws.onerror = () => { try { ws.close(); } catch {} };
  };
  h.kick = () => { // 지금 바로 다시 연결
    if (h.closed) return; const old = h.ws; h.ws = null; h.dropped = true; h.tries = 0;
    try { old && old.close(); } catch {} connect();
  };
  connect();
  h.close = () => { h.closed = true; WS_ALL.delete(h); clearTimeout(h.timer); clearInterval(h.pinger); try { h.ws && h.ws.close(); } catch {} };
  WS_ALL.add(h);
  return h;
}
setInterval(() => {
  const now = Date.now();
  for (const h of WS_ALL) {
    const st = h.ws ? h.ws.readyState : -1;
    if ((st === 1 && now - h.last > h.idle) || (st === 0 && now - h.last > 10000)) h.kick();
  }
}, 5000);
// 화면 다시 볼 때 · 인터넷 다시 연결될 때 · 절전에서 깨어날 때: 조용했던 연결은 바로 새로 연결
window.__ws = () => ({ openWS, wsWake, WS_ALL });
function wsWake() { const now = Date.now(); for (const h of WS_ALL) if (!h.ws || h.ws.readyState !== 1 || now - h.last > 4000) h.kick(); }
window.addEventListener('online', wsWake);
window.addEventListener('focus', wsWake);
document.addEventListener('visibilitychange', () => { if (!document.hidden) wsWake(); });
let wakeTick = Date.now();
setInterval(() => { const n = Date.now(); if (n - wakeTick > 15000) wsWake(); wakeTick = n; }, 3000); // 타이머가 오래 멈췄다 = 절전 복귀

// ───────── 테스트용 가짜 데이터 (?mock) ─────────
function hash(n) { const x = Math.sin(n * 12.9898) * 43758.5453; return x - Math.floor(x); }
function mockPrice(t, k = 1) { return k * (60000 + 4000 * Math.sin(t / 9e8) + 900 * Math.sin(t / 5e7) + 200 * Math.sin(t / 3e6) + 120 * (hash(Math.floor(t / 6e4)) - .5)); }
const mockK = s => s.startsWith('BTC') ? 1 : s.startsWith('ETH') ? 0.05 : 0.003;
function mockBar(ts, ms, k = 1) {
  const o = mockPrice(ts, k), c = mockPrice(ts + ms, k);
  const r = Math.abs(o - c) * .5 + k * (20 + 60 * hash(ts / 1e3));
  return { timestamp: ts, open: o, close: c, high: Math.max(o, c) + r * hash(ts + 1), low: Math.min(o, c) - r * hash(ts + 2), volume: 50 + 400 * hash(ts + 3) };
}
function mockKlines(symbol, tf, { startTime, endTime, limit }) {
  const ms = TFS[tf][1], now = Math.floor(Date.now() / ms) * ms, out = [], k = mockK(symbol);
  if (startTime != null) { for (let t = Math.ceil(startTime / ms) * ms; t <= now && out.length < limit; t += ms) out.push(mockBar(t, ms, k)); }
  else { const last = Math.min(endTime != null ? Math.floor(endTime / ms) * ms : now, now); for (let t = last - (limit - 1) * ms; t <= last; t += ms) out.push(mockBar(t, ms, k)); }
  return new Promise(r => setTimeout(() => r(out), 50));
}

// ───────── 지표·작도 등록 ─────────
registerLocale('ko-KR', { time: '시간 ', open: '시 ', high: '고 ', low: '저 ', close: '종 ', volume: '거래량 ', change: '변동 ', turnover: '거래대금 ', second: '초', minute: '분', hour: '시간', day: '일', week: '주', month: '월', year: '년' });

// 슬로우 스토캐스틱: %K = SMA(Fast %K, 스무딩), %D = SMA(%K)
// 나다라야-왓슨 엔벨로프 (LuxAlgo 방식: 가우시안 커널 회귀 ± 평균절대오차 × 배수)
// 일목균형표 (트뷰 기본과 같게: 선행은 이동-1봉 앞으로, 후행은 이동-1봉 뒤로)
function calcIchi(list, p) {
  const [a, b, c, d] = p.map(x => Math.max(1, Math.round(+x || 1))), off = d - 1, n = list.length;
  const mid = (i, len) => { if (i < len - 1) return null; let h = -Infinity, l = Infinity; for (let j = i - len + 1; j <= i; j++) { if (list[j].high > h) h = list[j].high; if (list[j].low < l) l = list[j].low; } return (h + l) / 2; };
  const A = new Array(n), B = new Array(n), out = new Array(n);
  for (let i = 0; i < n; i++) {
    const t = mid(i, a), k = mid(i, b); A[i] = t != null && k != null ? (t + k) / 2 : null; B[i] = mid(i, c);
    const r = {}; if (t != null) r.tenkan = t; if (k != null) r.kijun = k;
    if (i + off < n) r.chikou = list[i + off].close;
    if (i - off >= 0) { if (A[i - off] != null) r.spanA = A[i - off]; if (B[i - off] != null) r.spanB = B[i - off]; }
    out[i] = r;
  }
  const fA = [], fB = []; for (let j = 0; j < off; j++) { fA.push(A[n - off + j] ?? null); fB.push(B[n - off + j] ?? null); }
  return { out, fA, fB };
}
function ichiDraw({ ctx, indicator, xAxis, yAxis, bounding }) {
  const res = indicator.result || [], n = res.length, fA = indicator._fA || [], fB = indicator._fB || [];
  const lines = (indicator.styles && indicator.styles.lines) || [];
  const hidA = !!(lines[3] && lines[3].orig), hidB = !!(lines[4] && lines[4].orig);
  const cA = (lines[3] && (lines[3].orig || lines[3].color)) || '#A5D6A7', cB = (lines[4] && (lines[4].orig || lines[4].color)) || '#EF9A9A';
  const cloudOn = !indicator.extendData || indicator.extendData.cloud !== false;
  const SA = i => i < n ? res[i] && res[i].spanA : fA[i - n], SB = i => i < n ? res[i] && res[i].spanB : fB[i - n];
  const from = Math.max(0, Math.floor(xAxis.convertFromPixel(0)) - 1), to = Math.min(n + fA.length - 1, Math.ceil(xAxis.convertFromPixel(bounding.width)) + 1);
  const upF = hexA(cA, 0.22), dnF = hexA(cB, 0.22);
  for (let i = from; i < to && cloudOn && !(hidA && hidB); i++) {
    const a0 = SA(i), b0 = SB(i), a1 = SA(i + 1), b1 = SB(i + 1);
    if (a0 == null || b0 == null || a1 == null || b1 == null) continue;
    const x0 = xAxis.convertToPixel(i), x1 = xAxis.convertToPixel(i + 1);
    const ya0 = yAxis.convertToPixel(a0), yb0 = yAxis.convertToPixel(b0), ya1 = yAxis.convertToPixel(a1), yb1 = yAxis.convertToPixel(b1);
    const d0 = a0 - b0, d1 = a1 - b1;
    const poly = (pts, col) => { ctx.fillStyle = col; ctx.beginPath(); ctx.moveTo(pts[0][0], pts[0][1]); for (let k = 1; k < pts.length; k++) ctx.lineTo(pts[k][0], pts[k][1]); ctx.closePath(); ctx.fill(); };
    if ((d0 >= 0) === (d1 >= 0)) poly([[x0, ya0], [x1, ya1], [x1, yb1], [x0, yb0]], d0 >= 0 ? upF : dnF);
    else { const t = d0 / (d0 - d1), xm = x0 + (x1 - x0) * t, ym = ya0 + (ya1 - ya0) * t; poly([[x0, ya0], [xm, ym], [x0, yb0]], d0 >= 0 ? upF : dnF); poly([[xm, ym], [x1, ya1], [x1, yb1]], d1 >= 0 ? upF : dnF); }
  }
  // 미래 구간 선행스팬 선
  const fut = (get, col, size, ln) => { ctx.strokeStyle = col; ctx.lineWidth = size || 1; ctx.setLineDash(ln && ln.style === 'dashed' ? (ln.dashedValue || [6, 4]) : []); ctx.beginPath(); let on = false;
    for (let i = Math.max(n - 1, from); i <= to; i++) { const v = get(i); if (v == null) { on = false; continue; } const x = xAxis.convertToPixel(i), y = yAxis.convertToPixel(v); on ? ctx.lineTo(x, y) : ctx.moveTo(x, y); on = true; } ctx.stroke(); };
  if (fA.length) { if (!hidA) fut(SA, cA, lines[3] && lines[3].size, lines[3]); if (!hidB) fut(SB, cB, lines[4] && lines[4].size, lines[4]); }
  return false;
}
registerIndicator({
  name: 'ICHI', shortName: '일목균형표', calcParams: [9, 26, 52, 26], series: 'price', precision: 2,
  figures: [
    { key: 'tenkan', title: '전환: ', type: 'line' }, { key: 'kijun', title: '기준: ', type: 'line' }, { key: 'chikou', title: '후행: ', type: 'line' },
    { key: 'spanA', title: '선행1: ', type: 'line' }, { key: 'spanB', title: '선행2: ', type: 'line' }
  ],
  calc: (list, ind) => { const r = calcIchi(list, ind.calcParams); ind._fA = r.fA; ind._fB = r.fB; return r.out; },
  draw: ichiDraw
});
registerIndicator({
  name: 'NWE', shortName: 'Nadaraya-Watson Envelope', calcParams: [8, 3, 1], series: 'price', precision: 2,
  figures: [{ key: 'upper', title: 'Upper: ', type: 'line' }, { key: 'lower', title: 'Lower: ', type: 'line' }],
  calc: (list, ind) => calcNWE(list, ind.calcParams)
});
function calcNWE(list, params) {
  {
    const h = Math.max(0.01, +params[0] || 8), mult = +params[1] || 3, repaint = (params[2] ?? 1) >= 1;
    const n = list.length, W = 500, out = list.map(() => ({}));
    const g = x => Math.exp(-(x * x) / (h * h * 2));
    const src = list.map(k => k.close);
    if (repaint) {
      // 최근 500봉 전체를 앞뒤 봉까지 써서 매끄럽게 (새 봉이 오면 과거 값도 바뀜 = 트뷰 기본값과 동일)
      const start = Math.max(0, n - W), m = n - start; if (m < 2) return out;
      const y = new Array(m); let sae = 0;
      for (let i = 0; i < m; i++) {
        let sum = 0, sw = 0;
        for (let j = 0; j < m; j++) { const w = g(i - j); sum += src[start + j] * w; sw += w; }
        y[i] = sum / sw; sae += Math.abs(src[start + i] - y[i]);
      }
      sae = sae / Math.min(W - 1, m - 1) * mult;
      for (let i = 0; i < m; i++) {
        const k = start + i, up = y[i] + sae, dn = y[i] - sae;
        out[k] = { upper: up, lower: dn };
        if (i > 0) {
          if (src[k] > up && src[k - 1] < up) out[k].sig = -1;       // 위 밴드 돌파 → ▼
          else if (src[k] < dn && src[k - 1] > dn) out[k].sig = 1;   // 아래 밴드 이탈 → ▲
          out[k].at = src[k];
        }
      }
    } else {
      // 리페인트 없음: 각 봉에서 과거 500봉만으로 계산한 끝점 값
      const coef = []; let den = 0;
      for (let i = 0; i < W; i++) { coef.push(g(i)); den += g(i); }
      const est = new Array(n).fill(null), err = new Array(n).fill(null);
      for (let k = 0; k < n; k++) {
        let sum = 0, sw = 0;
        for (let i = 0; i < W && k - i >= 0; i++) { sum += src[k - i] * coef[i]; sw += coef[i]; }
        est[k] = sum / sw; err[k] = Math.abs(src[k] - est[k]);
      }
      let acc = 0; const P = W - 1;
      for (let k = 0; k < n; k++) {
        acc += err[k]; if (k >= P) acc -= err[k - P];
        if (k < 10) continue; // 데이터가 500봉보다 적으면 있는 만큼으로 계산
        const mae = acc / Math.min(P, k + 1) * mult, up = est[k] + mae, dn = est[k] - mae;
        out[k] = { upper: up, lower: dn };
        const pk = out[k - 1];
        if (pk && pk.upper != null) {
          if (src[k] > up && src[k - 1] <= pk.upper) { out[k].sig = -1; out[k].at = list[k].high; }
          else if (src[k] < dn && src[k - 1] >= pk.lower) { out[k].sig = 1; out[k].at = list[k].low; }
        }
      }
    }
    return out;
  }
}

// ───────── 변곡매매 지표 Pro (첨부한 파인스크립트 그대로 옮김) ─────────
// 스위칭 라인·밴드(SMA63 ± 2.4σ), EMA 50/200, 하이킨아시 기준 🚀/💥 신호, 거래량 기반 청산맵 선
const ta = {
  sma(src, n) { const out = new Array(src.length).fill(null); let s = 0, cnt = 0;
    for (let i = 0; i < src.length; i++) { const v = src[i]; if (v == null) { s = 0; cnt = 0; continue; } s += v; cnt++; if (cnt > n) { s -= src[i - n]; cnt = n; } if (cnt === n) out[i] = s / n; } return out; },
  ema(src, n) { const out = new Array(src.length).fill(null), a = 2 / (n + 1); let e = null, seed = 0, cnt = 0;
    for (let i = 0; i < src.length; i++) { const v = src[i]; if (v == null) continue;
      if (e == null) { seed += v; cnt++; if (cnt === n) { e = seed / n; out[i] = e; } } else { e = a * v + (1 - a) * e; out[i] = e; } } return out; },
  stdev(src, n, mean) { return src.map((_, i) => { const m = mean[i]; if (m == null) return null; let s = 0; for (let j = i - n + 1; j <= i; j++) s += (src[j] - m) ** 2; return Math.sqrt(s / n); }); },
  highest(src, n) { return src.map((_, i) => { if (i < n - 1) return null; let m = -Infinity; for (let j = i - n + 1; j <= i; j++) m = Math.max(m, src[j]); return m; }); },
  lowest(src, n) { return src.map((_, i) => { if (i < n - 1) return null; let m = Infinity; for (let j = i - n + 1; j <= i; j++) m = Math.min(m, src[j]); return m; }); }
};
const BGM_SINCE = Date.UTC(2023, 0, 1);
function calcBGM(list, params) {
  const useHA = (params[0] ?? 1) >= 1, show50 = (params[1] ?? 1) >= 1, show100 = (params[2] ?? 0) >= 1;
  const n = list.length, out = list.map(() => ({}));
  const C = list.map(k => k.close), H = list.map(k => k.high), Lo = list.map(k => k.low), V = list.map(k => k.volume || 0);
  // 하이킨아시 (신호 판단용)
  const haC = list.map(k => (k.open + k.high + k.low + k.close) / 4), haO = new Array(n);
  for (let i = 0; i < n; i++) haO[i] = i === 0 ? (list[0].open + list[0].close) / 2 : (haO[i - 1] + haC[i - 1]) / 2;
  // 스위칭 라인 & 밴드 (항상 일반 가격)
  const LEN = 63, MULT = 2.4;
  const basis = ta.sma(C, LEN), dev = ta.stdev(C, LEN, basis);
  const e50 = ta.ema(C, 50), e200 = ta.ema(C, 200);
  let sw = null, lock = false;
  for (let i = 0; i < n; i++) {
    const r = out[i], b = basis[i];
    const up = b != null ? b + MULT * dev[i] : null, dn = b != null ? b - MULT * dev[i] : null;
    const hitH = up != null && H[i] >= up, hitL = dn != null && Lo[i] <= dn;
    const prev = sw;
    if (i > 0) sw = hitH ? H[i - 1] : hitL ? Lo[i - 1] : sw;
    if (sw != null) r.sw = sw;
    if (up != null) { r.upper = up; r.lower = dn; }
    if (e50[i] != null) r.e50 = e50[i];
    if (e200[i] != null) r.e200 = e200[i];
    if (prev != null && sw != null && sw !== prev) lock = false;
    const flat = prev != null && sw === prev;
    const tc = useHA ? haC[i] : C[i], to = useHA ? haO[i] : list[i].open;
    const S = flat && b != null && sw > b && tc < sw && tc < to && !lock;
    const Lg = flat && b != null && sw < b && tc > sw && tc > to && !lock;
    if (S || Lg) lock = true;
    // 얼러트 조건
    r.c = {
      long: Lg, short: S,
      ema50: e50[i] != null && H[i] >= e50[i] && Lo[i] <= e50[i],
      ema200: e200[i] != null && H[i] >= e200[i] && Lo[i] <= e200[i],
      bandUp: up != null && H[i] >= up, bandDn: dn != null && Lo[i] <= dn
    };
    r.c.band = r.c.bandUp || r.c.bandDn;
  }
  // 청산맵: 거래량이 평소보다 클 때 생긴 피벗 고점/저점 위아래에 선을 긋고, 가격이 뚫을 때까지 연장
  const liq = [];
  if (n > 2 && (show50 || show100)) {
    const dwm = list[1].timestamp - list[0].timestamp >= 864e5 - 1, PL = dwm ? 2 : 3;
    const hv = ta.highest(V, 40), lv = ta.lowest(V, 40), avg = hv.map((h, i) => h == null ? null : (h + lv[i]) / 2);
    const avgMean = ta.sma(avg, 50);
    const isPivL = c => { if (c - PL < 0 || c + PL >= n) return false; for (let j = 1; j <= PL; j++) { if (!(Lo[c - j] > Lo[c]) || !(Lo[c + j] >= Lo[c])) return false; } return true; };
    const isPivH = c => { if (c - PL < 0 || c + PL >= n) return false; for (let j = 1; j <= PL; j++) { if (!(H[c - j] < H[c]) || !(H[c + j] <= H[c])) return false; } return true; };
    const arrs = [];
    if (show50) arrs.push({ lev: 50, risk: 0.02, a: 0.4, ratio: 1.1, lines: [], live: [] });
    if (show100) arrs.push({ lev: 100, risk: 0.01, a: 0.5, ratio: 1.2, lines: [], live: [] });
    for (let i = 0; i < n; i++) {
      const c = i - PL, ok = list[i].timestamp >= BGM_SINCE;
      for (const A of arrs) {
        if (ok) {
          const trig = avg[i] != null && avgMean[i] != null && avg[i] >= A.ratio * avgMean[i];
          if (trig && isPivL(c)) { const l = { x1: c, x2: i, y: Lo[c] / (1 + A.risk), dir: 'dn', a: A.a }; if (A.lines.length === 500) A.lines.shift().dead = true; A.lines.push(l); A.live.push(l); }
          if (trig && isPivH(c)) { const l = { x1: c, x2: i, y: H[c] * (1 + A.risk), dir: 'up', a: A.a }; if (A.lines.length === 500) A.lines.shift().dead = true; A.lines.push(l); A.live.push(l); }
          // 연장: 바로 앞 봉까지 이어진 선은 이번 봉이 그 가격을 관통하지 않으면 한 칸 더
          A.live = A.live.filter(l => {
            if (l.dead) return false;
            if (l.x2 === i) return true;
            if (l.x2 === i - 1 && !(H[i] > l.y && Lo[i] < l.y)) { l.x2 = i; return true; }
            return false;
          });
        }
      }
    }
    arrs.forEach(A => liq.push(...A.lines));
  }
  out.liq = liq;
  return out;
}
const BGM_CONDS = [
  ['long', '🚀 롱 시그널'], ['short', '💥 숏 시그널'], ['ema50', 'EMA 50 터치'], ['ema200', 'EMA 200 터치'],
  ['bandUp', '밴드 상단 터치'], ['bandDn', '밴드 하단 터치'], ['band', '밴드 상/하단 터치'], ['newBar', '캔들 갱신 (봉 마감마다)']
];
registerIndicator({
  name: 'BGM', shortName: '변곡매매 지표 Pro', calcParams: [1, 1, 0, 1], series: 'price', precision: 2,
  figures: [
    { key: 'sw', title: '스위칭: ', type: 'line' }, { key: 'upper', title: '상단: ', type: 'line' }, { key: 'lower', title: '하단: ', type: 'line' },
    { key: 'e50', title: 'EMA50: ', type: 'line' }, { key: 'e200', title: 'EMA200: ', type: 'line' }
  ],
  calc: (list, ind) => { const r = calcBGM(list, ind.calcParams); ind._liq = r.liq; return r; }
});

// 꼬리받기 백테스트: RSI·CCI 과매도(과매수) 신호 → 신호 봉 저가(고가) ± n% 지정가 → ATR 손절, 손익비 익절, 시간 청산
// 체결은 지정가보다 0.2% 더 뚫고 지나가야 인정, 체결 봉에서 손절가까지 닿았으면 손실로 처리 (보수적)
const WICK_THRU = 0.002, WICK_COST = 0.0008;
function wickCalc(list, p) {
  const [rsiTh, cciTh, offPct, nwin, atrK, rr, H, liqM, dir] = p;
  const n = list.length, o = list.map(k => k.open), h = list.map(k => k.high), l = list.map(k => k.low), c = list.map(k => k.close);
  // RSI(14) 와일더
  const rsi = new Array(n).fill(null); { let up = 0, dn = 0; const a = 1 / 14;
    for (let i = 0; i < n; i++) { const d = i ? c[i] - c[i - 1] : 0; up = a * Math.max(d, 0) + (1 - a) * up; dn = a * Math.max(-d, 0) + (1 - a) * dn; if (i >= 50) rsi[i] = dn === 0 ? 100 : 100 - 100 / (1 + up / dn); } }
  // CCI(20)
  const cci = new Array(n).fill(null), tp = list.map(k => (k.high + k.low + k.close) / 3);
  for (let i = 19; i < n; i++) { let m = 0; for (let j = i - 19; j <= i; j++) m += tp[j]; m /= 20; let md = 0; for (let j = i - 19; j <= i; j++) md += Math.abs(tp[j] - m); md /= 20; cci[i] = md ? (tp[i] - m) / (0.015 * md) : 0; }
  // ATR(14) 단순평균
  const atr = new Array(n).fill(null); { let s = 0; const tr = i => { const pc = i ? c[i - 1] : c[0]; return Math.max(h[i] - l[i], Math.abs(h[i] - pc), Math.abs(l[i] - pc)); };
    for (let i = 0; i < n; i++) { s += tr(i); if (i >= 14) s -= tr(i - 14); if (i >= 13) atr[i] = s / 14; } }
  // 최근 24시간 거래대금
  const liq = new Array(n).fill(0); { let s = 0, a = 0;
    for (let i = 0; i < n; i++) { s += list[i].turnover || 0; while (list[a].timestamp <= list[i].timestamp - 864e5) { s -= list[a].turnover || 0; a++; } liq[i] = s; } }
  const liqOk = i => !(liqM > 0) || (list[i].timestamp - list[0].timestamp >= 864e5 - 1 && liq[i] >= liqM * 1e6);
  const trades = [];
  const run = side => {
    const sig = i => rsi[i] != null && cci[i] != null && atr[i] != null && liqOk(i) &&
      (side > 0 ? rsi[i] <= rsiTh && cci[i] <= -cciTh : rsi[i] >= 100 - rsiTh && cci[i] >= cciTh);
    // 매 봉: ① 봉이 진행되는 동안 대기 중인 지정가 체결 확인 → ② 봉 마감 후 새 신호면 지정가를 (다시) 건다
    let i = 0, pend = -1;
    while (i < n) {
      if (pend >= 0 && i > pend) {
        const T = trades[trades.length - 1], s = pend;
        if (i - pend > nwin) pend = -1;
        else if (side > 0 ? l[i] * (1 + WICK_THRU) < T.lim : h[i] * (1 - WICK_THRU) > T.lim) {
          pend = -1;
          const e = side > 0 ? Math.min(T.lim, o[i]) : Math.max(T.lim, o[i]);
          const sd = atrK * atr[s];
          if (!(sd > 0) || sd / e > 0.1) { T.skip = true; T.exp = i; }
          else {
            const stop = e - side * sd, tgt = e + side * rr * sd;
            Object.assign(T, { ent: i, e, sl: stop, tp: tgt, exp: i });
            let j = i, R = null, res = null, xp = null;
            if (side > 0 ? l[i] <= stop : h[i] >= stop) { R = -1; res = 'sl'; xp = stop; }
            else {
              for (j = i + 1; j <= Math.min(n - 1, i + H); j++) {
                if (side > 0 ? l[j] <= stop : h[j] >= stop) { R = -1; res = 'sl'; xp = stop; break; }
                if (side > 0 ? h[j] >= tgt : l[j] <= tgt) { R = rr; res = 'tp'; xp = tgt; break; }
              }
              if (res == null) {
                if (i + H <= n - 1) { j = i + H; xp = c[j]; R = side * (xp - e) / sd; res = 'time'; }
                else { j = n - 1; xp = c[j]; R = side * (xp - e) / sd; res = 'open'; }
              }
            }
            Object.assign(T, { x: j, xp, res, R: R - WICK_COST * e / sd });
            i = j + 1; continue;
          }
        }
      }
      if (sig(i)) {
        if (pend >= 0) trades[trades.length - 1].exp = i; // 아직 미체결인 이전 주문은 여기서 새 주문으로 교체
        pend = i;
        trades.push({ side, s: i, lim: side > 0 ? l[i] * (1 - offPct / 100) : h[i] * (1 + offPct / 100), exp: Math.min(n - 1, i + nwin), ent: -1 });
      }
      i++;
    }
  };
  if (dir !== 3) run(1);
  if (dir !== 2) run(-1);
  return trades;
}
registerIndicator({
  name: 'WICK', shortName: '꼬리받기', calcParams: [25, 150, 0.8, 3, 1.5, 1.5, 24, 5, 1], series: 'price', precision: 2, figures: [],
  calc: (list, ind) => {
    const p = ind.calcParams.map(Number);
    const trades = wickCalc(list, [p[0], p[1], p[2], Math.max(1, Math.round(p[3])), p[4], p[5], Math.max(1, Math.round(p[6])), p[7], Math.round(p[8] || 1)]);
    const out = list.map(() => ({}));
    trades.forEach(t => { (out[t.s].tr = out[t.s].tr || []).push(t); });
    if (out.length) out[out.length - 1].all = trades;
    return out;
  }
});

// 캔들매매법: 계산은 candlemaster.js (window.CM). 『캔들(군) 신호』·『파동연상』 규칙을 코드로 옮긴 것
registerIndicator({
  name: 'CM', shortName: '캔들매매법', calcParams: [0.10, 2, 48, 3, 2, 1, 1], series: 'price', precision: 2, figures: [],
  calc: (list, ind) => {
    const out = list.map(() => ({}));
    if (!window.CM || list.length < 60) return out;
    const p = ind.calcParams.map(Number);
    const r = CM.analyze(list, { jk: p[0] > 0 ? p[0] : 0.1, rr: p[1] > 0 ? p[1] : 2, maxHold: Math.max(1, Math.round(p[2] || 48)), maxStopPct: p[3] > 0 ? p[3] : 3, dir: Math.round(p[4] || 1), noFilter: Math.round(p[5]) === 0 });
    r.levels = CM.levelsForDisplay(r, list);
    r.showBad = Math.round(p[6]) !== 0;
    out[out.length - 1].cm = r;
    return out;
  }
});

registerIndicator({
  name: 'STOCH', shortName: 'Stoch', calcParams: [14, 3, 3], precision: 2,
  figures: [{ key: 'k', title: '%K: ', type: 'line' }, { key: 'd', title: '%D: ', type: 'line' }],
  calc: (list, ind) => {
    const [n, sk, sd] = ind.calcParams.map(v => Math.max(1, Math.round(v)));
    const raw = list.map((b, i) => {
      if (i < n - 1) return null;
      let hh = -Infinity, ll = Infinity;
      for (let j = i - n + 1; j <= i; j++) { hh = Math.max(hh, list[j].high); ll = Math.min(ll, list[j].low); }
      return hh === ll ? 50 : (b.close - ll) / (hh - ll) * 100;
    });
    const sma = (arr, p) => arr.map((_, i) => {
      if (i < p - 1) return null;
      let s = 0; for (let j = i - p + 1; j <= i; j++) { if (arr[j] == null) return null; s += arr[j]; }
      return s / p;
    });
    const K = sma(raw, sk), D = sma(K, sd);
    return list.map((_, i) => { const o = {}; if (K[i] != null) o.k = K[i]; if (D[i] != null) o.d = D[i]; return o; });
  }
});

// ───────── 작도 스타일 (도구마다 따로 기억) ─────────
const DRAW_NAMES = Object.keys(TK.NAMES);
const NO_STYLE = TK.NO_STYLE;
function toolStyle(name) { return Object.assign({}, TK.DEFAULT_STYLE, TK.TOOL_DEFAULTS[name] || {}, LS.get('toolStyle:' + name, {})); }
function normSt(st) {
  if (!st) return st;
  st = { ...st };
  if (st.line == null) st.line = st.dashed ? 'dashed' : 'solid';
  delete st.dashed;
  if (st.fill == null) st.fill = 0.15;
  return st;
}
function isLight(c) { // 밝은 색 위엔 어두운 글자
  const m = /^#?([0-9a-f]{6})/i.exec(c || ''); if (!m) return false;
  const n = parseInt(m[1], 16), r = n >> 16, g = (n >> 8) & 255, b = n & 255;
  return 0.299 * r + 0.587 * g + 0.114 * b > 170;
}
function styleFor(st) {
  const c = st.color, s = +st.size, ls = st.line === 'solid' ? 'solid' : 'dashed', dv = st.line === 'dotted' ? [2, 3] : [6, 4], f = st.fill ?? 0.15;
  return {
    line: { color: c, size: s, style: ls, dashedValue: dv },
    polygon: { color: hexA(c, f), borderColor: c, borderSize: s, borderStyle: ls, borderDashedValue: dv },
    rect: { color: hexA(c, f), borderColor: c, borderSize: s },
    circle: { color: hexA(c, f), borderColor: c, borderSize: s },
    arc: { color: c, size: s },
    point: { color: c, borderColor: hexA(c, 0.35), activeColor: c, activeBorderColor: hexA(c, 0.35) },
    text: { backgroundColor: c, borderColor: c, color: isLight(c) ? '#131722' : '#ffffff' },
    rectText: { backgroundColor: c, borderColor: c, color: isLight(c) ? '#131722' : '#ffffff' }
  };
}
// 봉 마감까지 남은 시간
function closeTimeOf(ts, tf) {
  if (tf === '1M') { const d = new Date(ts); return Date.UTC(d.getUTCFullYear(), d.getUTCMonth() + 1, 1); }
  return ts + TFS[tf][1];
}
// 봉 마감 시각이 지났는데 새 봉 데이터가 아직 없으면(체결이 없거나 늦게 옴) 같은 가격으로 새 봉을 먼저 그려둠
setInterval(() => {
  if (R.on || MOCK) return;
  const now = Date.now();
  for (const c of cells) {
    const b = c.lastBar, tf = c.pushTf;
    if (!b || !c.pushBar || tf !== c.st.tf || tf === '1M' || tf === '1w') continue;
    const ms = TFS[tf][1], cur = Math.floor(now / ms) * ms;
    if (cur <= b.timestamp || now < cur + 1200) continue;
    c.pushBar({ timestamp: cur, open: b.close, high: b.close, low: b.close, close: b.close, volume: 0, turnover: 0 });
  }
}, 500);
function fmtCountdown(ms) {
  let s = Math.ceil(ms / 1000);
  const d = Math.floor(s / 86400); s %= 86400;
  const h = Math.floor(s / 3600); s %= 3600;
  const m = Math.floor(s / 60); s %= 60;
  const p = n => String(n).padStart(2, '0');
  if (d) return `${d}일 ${p(h)}:${p(m)}`;
  if (h) return `${p(h)}:${p(m)}:${p(s)}`;
  return `${p(m)}:${p(s)}`;
}

// ───────── 왼쪽 위 상태 표시줄 접기 (기기마다 따로 기억) ─────────
const legendFolded = () => LS.get('legendFolded', false);
function setLegendFold(v) { LS.set('legendFolded', v); cells.forEach(c => c.applyStyles()); }

// ───────── 하이킨아시 ─────────
function haBar(b, p) {
  const c = (b.open + b.high + b.low + b.close) / 4, o = p ? (p.open + p.close) / 2 : (b.open + b.close) / 2;
  return { ...b, open: o, close: c, high: Math.max(b.high, o, c), low: Math.min(b.low, o, c) };
}
function haSeries(list) { const out = []; let p = null; for (const b of list) { p = haBar(b, p); out.push(p); } return out; }
const isHA = () => { const c = cells && cells.length && activeCell(); return c ? c.isHA() : L && L.settings.chartType === 'heikin_ashi'; };

// ───────── 작도 되돌리기 (Ctrl+Z / Ctrl+Y) ─────────
// 작도를 보여줄 타임프레임 (트뷰 '표시' 탭): 분·시간·일·주·월 단위로 켜고 끄기
const tfUnit = tf => /m$/.test(tf) ? 'm' : /h$/.test(tf) ? 'h' : /d$/.test(tf) ? 'd' : /w$/.test(tf) ? 'w' : 'M';
const visOK = (st, tf) => !st || (!st.hide && (!st.vis || st.vis[tfUnit(tf)] !== false));
const drawUid = () => 'd' + Date.now().toString(36) + Math.random().toString(36).slice(2, 6);
let lastOvRC = 0, rcOverlay = null, lastOvTap = 0;
const undoStack = [], redoStack = [];
function pushUndo(key, before, after) {
  const top = undoStack[undoStack.length - 1], now = Date.now();
  if (top && top.key === key && now - top.t < 700) { top.after = after; top.t = now; } // 색 슬라이더처럼 연달아 바뀌면 한 번으로
  else { undoStack.push({ key, before, after, t: now }); if (undoStack.length > 100) undoStack.shift(); }
  redoStack.length = 0;
}
function applyDrawState(key, val) {
  if (val == null) localStorage.removeItem(key); else localStorage.setItem(key, val);
  hideDrawBar();
  cells.forEach(c => { if (c.drawKey() === key) c.restoreDrawings(); });
}
function undoDraw() { const x = undoStack.pop(); if (!x) return toast('되돌릴 작도가 없어요'); redoStack.push(x); applyDrawState(x.key, x.before); }
function redoDraw() { const x = redoStack.pop(); if (!x) return toast('다시 실행할 게 없어요'); undoStack.push({ ...x, t: 0 }); applyDrawState(x.key, x.after); }

// ───────── 리플레이 (모든 분할 화면이 같은 시점으로 움직임) ─────────
const R = { on: false, T: 0, id: 0, playing: false, timer: null };

// ───────── 차트 한 칸 ─────────
let cells = [];
let uidSeq = 0;
let sel = null;            // 선택된 작도 { cell, id }
let drawHidden = false;
let syncing = false;

class Cell {
  constructor(idx) {
    this.idx = idx; this.uid = ++uidSeq;
    this.el = document.createElement('div'); this.el.className = 'cell';
    this.cv = document.createElement('div'); this.cv.className = 'cv';
    this.el.appendChild(this.cv);
    this.fold = document.createElement('button'); this.fold.className = 'lgfold'; this.fold.title = '상태 표시줄 접기/펴기';
    this.fold.addEventListener('pointerdown', e => e.stopPropagation());
    this.fold.addEventListener('click', e => { e.stopPropagation(); setLegendFold(!legendFolded()); });
    this.el.appendChild(this.fold);
    this.lb = document.createElement('div'); this.lb.className = 'clabel';
    this.el.appendChild(this.lb);
    $('#grid').appendChild(this.el);
    this.chart = init(this.cv, { locale: 'ko-KR', timezone: 'Asia/Seoul' });
    this.ws = null; this.lastBar = null; this.pp = 2; this.crosshair = null; this.suppress = false; this.activeTool = null;
    this.rp = { buffer: [], fetchedTo: 0, done: false, fetching: false, cb: null };
    this.crossOn = false; this.open24 = null;
    // 트뷰처럼: 평소엔 현재가·24시간 등락, 십자선을 움직일 땐 그 봉의 시고저종
    const crossOff = () => { if (!this.crossOn) return; cells.forEach(c => { c.crossOn = false; c.chart.executeAction('onCrosshairChange', null); }); };
    this.el.addEventListener('mouseleave', crossOff);
    this.el.addEventListener('touchend', crossOff, { passive: true });
    this.el.addEventListener('touchcancel', crossOff, { passive: true });
    this.chart.subscribeAction('onScroll', () => this.syncTime());
    this.chart.subscribeAction('onZoom', () => this.syncTime());
    this.chart.subscribeAction('onCrosshairChange', c => { this.crosshair = c; if (c && c.x != null) this.crossOn = true; this.syncCrosshair(c); });
    this.chart.setFormatter({ formatExtendText: ({ data }) => {
      if (R.on || !data || !L.settings.countdown) return '';
      const left = closeTimeOf(data.timestamp, this.st.tf) - Date.now();
      return left > 0 && left <= 32 * 864e5 ? fmtCountdown(left) : '';
    } });
    this.el.addEventListener('pointerdown', () => setActive(this.idx), true);
    this.el.addEventListener('mouseleave', () => { if (L.sync.crosshair) cells.forEach(o => o !== this && o.chart.executeAction('onCrosshairChange', null)); });
    this.cv.addEventListener('pointerdown', () => document.body.classList.add('cvdrag'), true);
    // 태블릿·폰(손가락·S펜): 차트 라이브러리가 경계선 끌기를 못 받아서 직접 처리
    const isSep = t => t && t.style && t.style.cursor === 'ns-resize' && t.style.zIndex === '20';
    let sd = null;
    this.el.addEventListener('pointerdown', e => {
      if (e.pointerType === 'mouse' || !isSep(e.target)) return;
      e.preventDefault(); e.stopPropagation();
      const elTop = this.el.getBoundingClientRect().top, sepY = e.target.getBoundingClientRect().top + e.target.offsetHeight / 2 - elTop;
      let best = null; // 경계선 바로 아래 보조지표 칸
      for (const n of this.st.sub) { const ind = this.chart.getIndicators({ name: n })[0]; const sz = ind && this.chart.getSize(ind.paneId); if (!sz) continue; const d = Math.abs(sz.top - sepY); if (!best || d < best.d) best = { d, id: ind.paneId, h: sz.height }; }
      if (!best || best.d > 30) return;
      sd = { id: best.id, h0: best.h, y0: e.clientY, pid: e.pointerId };
      try { e.target.setPointerCapture(e.pointerId); } catch {}
    }, true);
    window.addEventListener('pointermove', e => {
      if (!sd || e.pointerId !== sd.pid) return; e.preventDefault();
      const max = (this.el.clientHeight || 600) * 0.75;
      this.chart.setPaneOptions({ id: sd.id, height: Math.round(Math.max(40, Math.min(max, sd.h0 + (sd.y0 - e.clientY)))) });
    }, { capture: true, passive: false });
    const sdEnd = e => {
      if (!sd || e.pointerId !== sd.pid) return; sd = null;
      const ph = this.st.paneH = this.st.paneH || {};
      for (const n of this.st.sub) { const ind = this.chart.getIndicators({ name: n })[0]; const sz = ind && this.chart.getSize(ind.paneId); if (sz && sz.height) ph[n] = Math.round(sz.height); }
      saveLayout();
    };
    window.addEventListener('pointerup', sdEnd, true); window.addEventListener('pointercancel', sdEnd, true);
    // 보조지표 칸 경계선을 끌어서 바꾼 높이는 기억 (다시 맞춰지지 않게)
    let sepDrag = false;
    this.el.addEventListener('pointerdown', e => { const t = e.target; sepDrag = !!(t && t.style && t.style.cursor === 'ns-resize' && t.style.zIndex === '20'); }, true);
    window.addEventListener('pointerup', () => {
      if (!sepDrag) return; sepDrag = false;
      setTimeout(() => {
        const ph = this.st.paneH = this.st.paneH || {};
        for (const n of this.st.sub) { const ind = this.chart.getIndicators({ name: n })[0]; const sz = ind && this.chart.getSize(ind.paneId); if (sz && sz.height) ph[n] = Math.round(sz.height); }
        saveLayout();
      }, 50);
    }, true);
    this.cv.addEventListener('pointerdown', e => { this.lastPT = e.pointerType; if (!this.chipLive) this.hidePriceChip(); }, true);
    // Ctrl + 작도 끌기 → 원래 자리에 복사본을 남기고 끌고 감 (크기·스타일 그대로)
    let ctrlClone = null;
    this.cv.addEventListener('pointerdown', e => {
      ctrlClone = null;
      if (!(e.ctrlKey || e.metaKey) || e.button !== 0 || activeTool) return;
      const o = this.hoverOv && this.chart.getOverlays({ id: this.hoverOv })[0];
      if (!o || o.groupId !== DRAW_GROUP || o.lock) return;
      ctrlClone = { x: e.clientX, y: e.clientY, name: o.name, st: o.extendData?.st, points: o.points.map(p => ({ timestamp: p.timestamp, value: p.value })) };
      this.chart.overrideOverlay({ id: o.id, mode: 'normal' }); // Ctrl 자석 때문에 복사본 높이가 틀어지지 않게
    }, true);
    this.cv.addEventListener('pointermove', e => {
      if (!ctrlClone || Math.hypot(e.clientX - ctrlClone.x, e.clientY - ctrlClone.y) < 4) return;
      const c = ctrlClone; ctrlClone = null;
      this.createDrawing(c.name, { st: c.st ? JSON.parse(JSON.stringify(c.st)) : undefined, opts: { points: c.points, onDrawEnd: null } });
    }, true);
    this.cv.addEventListener('pointerup', e => { const had = ctrlClone !== null || e.ctrlKey || e.metaKey; ctrlClone = null; if (had) setTimeout(applyMagnet, 0); }, true);
    // 폰에서 꾹 눌러 가격 보기: 메뉴 대신 오른쪽에 작은 '⏰ 알림' 칩 (손 떼고 3초 뒤 사라짐)
    this.pchip = document.createElement('button'); this.pchip.className = 'pchip';
    this.pchip.addEventListener('pointerdown', e => e.stopPropagation(), true);
    this.chipAdd = () => {
      const v = +this.pchip.dataset.v; this.hidePriceChip(); if (!v || R.on) return;
      const st = this.st;
      AL.list.unshift({ id: alUid(), created: Date.now(), on: true, market: st.market, symbol: st.symbol, tf: st.tf, kind: 'price', op: 'cross', tgt: { type: 'value', v }, freq: 'once', msg: '', sound: true });
      alertsChanged(); toast(`${fmtPrice(v, this.pp)} 크로싱 알림 추가 ⏰`); askNotifyPermission();
    };
    this.pchip.addEventListener('click', e => { e.stopPropagation(); this.chipAdd(); });
    this.el.appendChild(this.pchip);
    // 손가락을 시계 위로 옮겨서 떼면 알림 추가, 다른 데서 떼면 그냥 사라짐
    const chipMove = (x, y) => { if (!this.chipLive) return; this.placePriceChip(y); this.chipX = x; this.chipY = y; };
    this.cv.addEventListener('touchmove', e => { const t = e.touches[0]; if (t) chipMove(t.clientX, t.clientY); }, { passive: true });
    this.cv.addEventListener('pointermove', e => { if (e.pointerType === 'pen') chipMove(e.clientX, e.clientY); }, true);
    const chipEnd = () => {
      if (!this.chipLive) return;
      const b = this.pchip.getBoundingClientRect(), x = this.chipX, y = this.chipY, pad = 14;
      const on = x != null && x >= b.left - pad && x <= b.right + pad && y >= b.top - pad && y <= b.bottom + pad;
      if (on) { this.chipAdd(); return; }
      this.chipLive = false; clearTimeout(this.chipT); this.chipT = setTimeout(() => this.hidePriceChip(), 3000);
    };
    this.cv.addEventListener('touchend', chipEnd, { passive: true });
    this.cv.addEventListener('touchcancel', chipEnd, { passive: true });
    this.cv.addEventListener('pointerup', e => { if (e.pointerType === 'pen') chipEnd(); }, true);
    // 알림 가격선: 꾹 누르기(폰) / 우클릭(PC) → 수정·삭제 메뉴
    let alLP = null;
    const alLPoff = () => { if (alLP) { clearTimeout(alLP.t); alLP = null; } };
    this.cv.addEventListener('pointerdown', e => {
      alLPoff(); if (e.pointerType === 'mouse' || activeTool || pendingPos) return;
      const hit = alertLineAt(this, e.clientY, 18); if (!hit) return;
      const ev = { clientX: e.clientX, clientY: e.clientY };
      alLP = { x: e.clientX, y: e.clientY, t: setTimeout(() => { alLP = null; this.alLPAt = Date.now(); try { navigator.vibrate && navigator.vibrate(25); } catch {} openAlertLineMenu(this, hit, ev); }, 550) };
    }, true);
    this.cv.addEventListener('pointermove', e => { if (alLP && Math.hypot(e.clientX - alLP.x, e.clientY - alLP.y) > 10) alLPoff(); }, true);
    this.cv.addEventListener('pointerup', alLPoff, true);
    this.cv.addEventListener('pointercancel', alLPoff, true);
    this.cv.addEventListener('contextmenu', e => {
      e.preventDefault();
      if (Date.now() - (this.alLPAt || 0) < 1500) return; // 꾹 누르기로 이미 메뉴 띄움
      if (Date.now() - (this.noCtx || 0) < 600) return; // 방금 우클릭으로 측정을 지움
      if (!activeTool && !R.on) { const hit = alertLineAt(this, e.clientY, e.pointerType === 'touch' ? 18 : 6); if (hit) { lastOvRC = 0; openAlertLineMenu(this, hit, { clientX: e.clientX, clientY: e.clientY }); return; } }
      // 도구를 들고 있거나 그리는 중이면 우클릭 = 취소
      const drawingNow = activeTool || cells.some(c => c.drawings().some(o => o.currentStep !== -1)) || this.chart.getOverlays({ groupId: 'measure' }).some(o => o.currentStep !== -1);
      if (drawingNow) { cancelDrawing(); this.chart.removeOverlay({ groupId: 'measure' }); rcOverlay = null; toast('그리기 취소', 1000); return; }
      if (this.chart.getOverlays({ groupId: 'measure' }).length) { this.chart.removeOverlay({ groupId: 'measure' }); rcOverlay = null; return; } // 측정 지우기
      const ev = { clientX: e.clientX, clientY: e.clientY };
      setTimeout(() => {
        if (Date.now() - lastOvRC <= 300) { if (rcOverlay && rcOverlay.cell === this) openDrawMenu(this, rcOverlay.id, ev); rcOverlay = null; }
        else if (!R.on) { if (this.lastPT && this.lastPT !== 'mouse') this.showPriceChip(ev.clientY); else openCtxMenu(this, ev); }
      }, 30);
    });
    // 분할 화면: 빈 곳을 두 번 클릭/탭하면 이 칸만 전체화면, 다시 두 번이면 분할로
    let tapDown = null, lastTap = null;
    this.cv.addEventListener('pointerdown', e => { tapDown = { x: e.clientX, y: e.clientY }; }, true);
    this.cv.addEventListener('pointerup', e => {
      const d = tapDown; tapDown = null;
      if (e.button !== 0 || cells.length < 2 || !d || Math.hypot(e.clientX - d.x, e.clientY - d.y) > 8) { lastTap = null; return; }
      if (activeTool || pendingPos || picking) { lastTap = null; return; }
      const r = this.cv.getBoundingClientRect(), now = Date.now();
      if (e.clientX > r.right - 64 || e.clientY > r.bottom - 28) { lastTap = null; return; } // 가격축·시간축은 제외
      if (lastTap && now - lastTap.t < 380 && Math.hypot(e.clientX - lastTap.x, e.clientY - lastTap.y) < 30) {
        lastTap = null;
        setTimeout(() => { if (Date.now() - lastOvTap > 500) { setActive(this.idx); toggleMaximize(); } }, 30); // 작도 더블클릭(설정 창)과 안 겹치게
        return;
      }
      lastTap = { t: now, x: e.clientX, y: e.clientY };
    });
    // 빈 곳을 짧게 탭/클릭하면 작도 선택 풀기 (폰은 차트가 해제 신호를 안 줌)
    let selDown = null;
    this.cv.addEventListener('pointerdown', e => { selDown = { x: e.clientX, y: e.clientY, t: Date.now() }; }, true);
    this.cv.addEventListener('pointerup', e => {
      const d = selDown; selDown = null;
      if (!d || !sel || e.button !== 0 || activeTool || pendingPos) return;
      if (Math.hypot(e.clientX - d.x, e.clientY - d.y) > 8 || Date.now() - d.t > 400) return;
      setTimeout(() => { if (lastOvTap < d.t && sel && !$('#dsModal').classList.contains('show')) { hideDrawBar(); clearChartSel(this); } }, 60);
    });
    // 롱/숏 박스는 선택 전엔 터치를 안 받으니(끌면 차트 이동), 짧게 누르면 여기서 직접 선택
    this.cv.addEventListener('pointerup', e => {
      const d = posTap; posTap = null;
      if (!d || e.button !== 0 || activeTool || pendingPos || Math.hypot(e.clientX - d.x, e.clientY - d.y) > 8 || Date.now() - d.t > 400) return;
      const r = this.cv.getBoundingClientRect(), mx = e.clientX - r.left, my = e.clientY - r.top;
      const px = p => this.chart.convertToPixel({ timestamp: p.timestamp, value: p.value }, { paneId: 'candle_pane' });
      const hit = this.drawings().filter(o => ONE_CLICK.includes(o.name) && o.currentStep === -1 && o.points.length >= 4 && TOOL_CTX.selId !== o.id && o.visible !== false).reverse().find(o => {
        const q = o.points.map(px); if (q.some(v => !v || v.x == null)) return false;
        const xs = [q[0].x, q[3].x], ys = q.map(v => v.y);
        return mx >= Math.min(...xs) && mx <= Math.max(...xs) && my >= Math.min(...ys) && my <= Math.max(...ys);
      });
      if (!hit) return;
      setTimeout(() => {
        if (lastOvTap >= d.t) return; // 다른 작도를 눌렀음
        showDrawBar(this, hit);
      }, 70);
    });
    let posTap = null;
    this.cv.addEventListener('pointerdown', e => { posTap = { x: e.clientX, y: e.clientY, t: Date.now() }; }, true);
    // 롱/숏 한 번 클릭 배치 (끌면 그냥 차트 이동)
    let posDown = null;
    this.cv.addEventListener('pointerdown', e => { if (pendingPos && e.button === 0) posDown = { x: e.clientX, y: e.clientY }; }, true);
    this.cv.addEventListener('pointerup', e => {
      if (!pendingPos || !posDown) return;
      const moved = Math.hypot(e.clientX - posDown.x, e.clientY - posDown.y); posDown = null;
      if (moved < 8) placePosition(this, e.clientX, e.clientY, e.pointerType === 'touch');
    }, true);
    // 커서: 작도 몸통 위 = 이동(✥), 점 위 = 늘리기(↕ ↔ ⤡)
    let pressing = false;
    const setCur = cls => { if (this.curCls === cls) return; this.el.classList.remove('cur-move', 'cur-ns', 'cur-ew', 'cur-nwse'); if (cls) this.el.classList.add(cls); this.curCls = cls; };
    this.cv.addEventListener('pointermove', ev => setTimeout(() => this.updCursor && this.updCursor(ev), 0));
    this.updCursor = e => {
      if (pressing || e.pointerType === 'touch') return;
      const id = this.hoverOv || (sel && sel.cell === this ? sel.id : null);
      const o = id && this.chart.getOverlays({ id })[0];
      if (!o || o.lock || o.currentStep !== -1 || activeTool) return setCur(this.hoverOv && o && !o.lock && !activeTool ? 'cur-move' : null);
      const r = this.cv.getBoundingClientRect(), mx = e.clientX - r.left, my = e.clientY - r.top;
      let near = -1;
      o.points.forEach((p, i) => {
        const q = this.chart.convertToPixel(p.timestamp != null ? { timestamp: p.timestamp, value: p.value } : { dataIndex: p.dataIndex, value: p.value }, { paneId: 'candle_pane' });
        if (q && q.x != null && Math.hypot(q.x - mx, q.y - my) <= 9) near = i;
      });
      if (near < 0) return setCur(this.hoverOv ? 'cur-move' : null);
      const ns = ['horizontalStraightLine', 'horizontalRayLine'].includes(o.name) || (/Position$/.test(o.name) && near > 0);
      setCur(ns ? 'cur-ns' : o.name === 'verticalStraightLine' ? 'cur-ew' : 'cur-nwse');
    };
    this.cv.addEventListener('pointerdown', () => { if (this.curCls) pressing = true; });
    window.addEventListener('pointerup', () => { pressing = false; });
    this.cv.addEventListener('pointerleave', () => { if (!pressing) setCur(null); });
    // 마우스 휠 클릭: 커서 아래 작도 삭제
    this.cv.addEventListener('mousedown', e => {
      if (e.button !== 1) return;
      e.preventDefault();
      const o = this.hoverOv && this.chart.getOverlays({ id: this.hoverOv })[0];
      if (!o || o.groupId !== DRAW_GROUP) {
        const hit = alertLineAt(this, e.clientY, 6);
        if (hit) { AL.list = AL.list.filter(x => x.id !== hit.aid); delete AL.rt[hit.aid]; alertsChanged(); toast('알림 삭제했어요 🗑'); }
        return;
      }
      if (o.lock) return;
      if (e.ctrlKey || e.metaKey) { if (hideFibLevelAt(this, o, e)) return; }
      this.chart.removeOverlay({ id: o.id }); this.hoverOv = null;
    }, true);
    // Shift+클릭: 바로 측정 (다시 클릭하면 사라짐)
    this.cv.addEventListener('pointerdown', e => {
      const m = this.chart.getOverlays({ groupId: 'measure' });
      // 우클릭: 측정(그리는 중이든 다 그렸든) 지우기 / 도구 들고 있거나 그리는 중이면 취소
      if (e.button === 2) {
        const drawingNow = activeTool || cells.some(c => c.drawings().some(o => o.currentStep !== -1));
        if (m.length || drawingNow) {
          e.stopPropagation(); this.noCtx = Date.now();
          this.chart.removeOverlay({ groupId: 'measure' });
          if (drawingNow) { cancelDrawing(); toast('그리기 취소', 1000); }
        }
        return;
      }
      if (m.length && m.every(o => o.currentStep === -1)) { this.chart.removeOverlay({ groupId: 'measure' }); e.stopPropagation(); return; }
      if (e.button === 0 && e.shiftKey && !activeTool && !picking && !m.length) { // 작도 위에서도 측정 (작도는 안 잡힘)
        this.hoverOv = null;
        try { this.chart.getChartStore().setHoverOverlayInfo({ paneId: '', overlay: null, figureType: 'none', figureKey: '', figureIndex: -1, attrsIndex: -1 }); } catch {}
        this.chart.createOverlay({ name: 'tvMeasure', groupId: 'measure', mode: MAGNET[effMagnet()] });
      }
    }, true);
    const self = this;
    this.liveLoader = {
      async getBars({ type, timestamp, symbol, period, callback }) {
        const tok = self.tokenOf(symbol, period), tf = tfOfPeriod(period);
        try {
          let data = [];
          if (type === 'init') {
            data = await fetchKlines(symbol.market, symbol.ticker, tf);
            // 업비트는 한 번에 200개라, 긴 계산이 필요한 지표(변곡 EMA200·NWE)가 켜져 있으면 400개 더
            if (symbol.market === 'upbit' && self.st.main.some(n => n === 'BGM' || n === 'NWE')) {
              for (let k = 0; k < 2 && data.length; k++) {
                const more = await fetchKlines(symbol.market, symbol.ticker, tf, { endTime: data[0].timestamp - 1 });
                if (!more.length || tok !== self.token()) break;
                data = more.filter(x => x.timestamp < data[0].timestamp).concat(data);
              }
            }
          }
          else if (type === 'forward') data = await fetchKlines(symbol.market, symbol.ticker, tf, { endTime: timestamp - 1 });
          if (tok !== self.token()) return;
          callback(type === 'init' ? self.haInit(data) : self.haOlder(data), { forward: data.length >= batchSize(symbol.market, tf), backward: false });
          if (type === 'forward' && self.syncTarget != null) { const t = self.syncTarget; setTimeout(() => { syncing = true; try { self.applyTimeTarget(t); } finally { syncing = false; } }, 0); }
          if (type === 'init') self.afterInit(data);
          if (type === 'init' && self.restoreTs != null) { const t = self.restoreTs; self.restoreTs = null; setTimeout(() => { syncing = true; try { self.applyTimeTarget(t); } finally { syncing = false; } }, 0); }
        } catch (e) { if (tok === self.token()) { toast('데이터 로드 실패: ' + e.message, 4000); callback([], false); } }
      },
      subscribeBar({ symbol, period, callback }) {
        self.ws && self.ws.close();
        const tf = tfOfPeriod(period), ms = TFS[tf][1];
        const push = bar => { const h = self.haLive(bar); if (h) callback(h); self.onBar(bar); };
        self.pushBar = push; self.pushTf = tf;
        if (MOCK) {
          const k = mockK(symbol.ticker);
          const id = setInterval(() => { const ts = Math.floor(Date.now() / ms) * ms; const b = mockBar(ts, ms, k); b.close = mockPrice(Date.now(), k); b.high = Math.max(b.high, b.close); b.low = Math.min(b.low, b.close); push(b); }, 1000);
          self.ws = { close: () => clearInterval(id) };
          return;
        }
        if (symbol.market === 'upbit') {
          const code = symbol.ticker, ctype = UPBIT_WS_CANDLE[tf];
          let cur = self.lastBar ? { ...self.lastBar } : null;
          self.ws = openWS(MARKETS.upbit.ws, m => {
            if (m.code !== code) return;
            if (ctype && m.type === ctype) { const b = upbitBar(m); cur = b; push({ ...b }); return; }
            if (m.type !== 'trade') return;
            const p = +m.trade_price, t = barStart(m.trade_timestamp, tf);
            if (!cur || t > cur.timestamp) cur = { timestamp: t, open: p, high: p, low: p, close: p, volume: 0, turnover: 0 };
            else if (t < cur.timestamp) return;
            cur.high = Math.max(cur.high, p); cur.low = Math.min(cur.low, p); cur.close = p; cur.volume += +m.trade_volume; cur.turnover += p * m.trade_volume;
            push({ ...cur });
          }, null, [{ ticket: 'chart' + Date.now() }, ctype ? { type: ctype, codes: [code] } : { type: 'trade', codes: [code], isOnlyRealtime: true }]);
          return;
        }
        if (symbol.market === 'hl') {
          const [iv, kk] = HL_TF[tf], coin = hlCoin(symbol.ticker), agg = kk > 1 ? makeAgg(ms, hlTail[symbol.ticker + '|' + tf]) : null;
          self.ws = openWS(MARKETS.hl.ws, m => {
            const d = m.channel === 'candle' && m.data; if (!d || d.s !== coin || d.i !== iv) return;
            const b = agg ? agg(hlBar(d)) : hlBar(d); if (b) push(b);
          }, async () => {
            const gap = Date.now() - (self.lastBar ? self.lastBar.timestamp : 0);
            if (gap > ms * 180) { self.chart.resetData(); return; }
            try { (await fetchKlines('hl', symbol.ticker, tf, { limit: 200 })).forEach(push); } catch {}
          }, hlSub(coin, iv), 120000, { method: 'ping' });
          return;
        }
        self.ws = openWS(`${MARKETS[symbol.market].ws}/ws/${symbol.ticker.toLowerCase()}@kline_${tf}`,
          m => { const k = m.k; if (k) push({ timestamp: k.t, open: +k.o, high: +k.h, low: +k.l, close: +k.c, volume: +k.v, turnover: +k.q }); },
          async () => {
            const gap = Date.now() - (self.lastBar ? self.lastBar.timestamp : 0);
            if (gap > ms * 180) { self.chart.resetData(); return; } // 너무 오래 끊겼으면 통째로 다시
            try { (await fetchKlines(symbol.market, symbol.ticker, tf, { limit: 200 })).forEach(push); } catch {}
          });
      },
      unsubscribeBar() { self.ws && self.ws.close(); self.ws = null; self.pushBar = null; }
    };
    this.replayLoader = {
      async getBars({ type, timestamp, symbol, period, callback }) {
        const tok = self.tokenOf(symbol, period), tf = tfOfPeriod(period), ms = TFS[tf][1];
        try {
          if (type === 'init') {
            const past = await fetchKlines(symbol.market, symbol.ticker, tf, { endTime: R.T - ms }); // 리플레이 시점 이전에 완성된 봉만
            if (tok !== self.token()) return;
            Object.assign(self.rp, { buffer: [], done: false, fetching: false, fetchedTo: past.length ? past[past.length - 1].timestamp : R.T - ms });
            callback(self.haInit(past), { forward: past.length >= batchSize(symbol.market, tf), backward: false });
            self.afterInit(past);
            self.refill();
          } else if (type === 'forward') {
            const data = await fetchKlines(symbol.market, symbol.ticker, tf, { endTime: timestamp - 1 });
            if (tok !== self.token()) return;
            callback(self.haOlder(data), { forward: data.length >= batchSize(symbol.market, tf), backward: false });
          } else callback([], false);
        } catch (e) { if (tok === self.token()) { toast('데이터 로드 실패: ' + e.message, 4000); callback([], false); } }
      },
      subscribeBar({ callback }) { self.rp.cb = callback; },
      unsubscribeBar() { self.rp.cb = null; }
    };
  }
  get st() { return L.cells[this.idx]; }
  // 하이킨아시: 처음 받은 데이터는 통째로, 실시간 봉은 직전 봉 기준으로 변환 (원래 가격은 lastBar에 그대로)
  ctype() { return this.st.chartType || L.settings.chartType; }
  isHA() { return this.ctype() === 'heikin_ashi'; }
  haInit(list) { this.haMode = this.isHA(); if (!this.isHA()) return list; const out = haSeries(list); this.haCur = out[out.length - 1] || null; this.haPrev = out[out.length - 2] || null; return out; }
  haOlder(list) { return this.isHA() ? haSeries(list) : list; }
  haLive(bar) {
    if (!this.isHA()) return bar;
    if (this.haCur && bar.timestamp < this.haCur.timestamp) return null;
    if (this.haCur && bar.timestamp > this.haCur.timestamp) this.haPrev = this.haCur;
    return (this.haCur = haBar(bar, this.haPrev));
  }
  get ms() { return TFS[this.st.tf][1]; }
  token() { return [curLayout, this.uid, R.on ? 'r' + R.id : 'l', this.st.market, this.st.symbol, this.st.tf].join('|'); }
  tokenOf(symbol, period) { return [curLayout, this.uid, R.on ? 'r' + R.id : 'l', symbol.market, symbol.ticker, tfOfPeriod(period)].join('|'); }
  destroy() { this.ws && this.ws.close(); dispose(this.cv); this.el.remove(); }

  onBar(bar) {
    if (this.lastBar && bar.timestamp < this.lastBar.timestamp) return; // 늦게 온 지난 봉 조각
    this.lastBar = bar;
    if (this === activeCell()) updatePrice();
  }
  afterInit(data) {
    this.restoreDrawings();
    this.renderAlertMarks();
    if (data && data.length) this.onBar(data[data.length - 1]);
  }
  start() {
    this.label();
    this.chart.setDataLoader(R.on ? this.replayLoader : this.liveLoader);
    this.applyStyles();
    this.applyIndicators();
    this.chart.setPeriod(TFS[this.st.tf][0]);
    this.applySymbol();
  }
  async applySymbol() {
    const st = this.st, tok = st.market + st.symbol;
    this.lastBar = null; if (this === activeCell()) updatePrice();
    if (sel && sel.cell === this) hideDrawBar();
    const info = await symbolInfo(st.market, st.symbol);
    if (tok !== this.st.market + this.st.symbol) return;
    this.pp = info.pp;
    this.removeDrawings();
    this.open24 = null;
    ['NWE', 'BGM'].forEach(n => st.main.includes(n) && this.refreshIndicator(n)); // 가격 소수점 자릿수 맞추기
    this.chart.setStyles({ candle: { tooltip: { title: { template: this.titleTpl() } } } });
    this.chart.setSymbol({ ticker: st.symbol, market: st.market, pricePrecision: info.pp, volumePrecision: info.vp });
    this.fetch24();
  }
  setSymbol(market, symbol) { this.st.market = market; this.st.symbol = symbol; this.applySymbol(); this.label(); }
  setTf(tf) { this.st.tf = tf; this.chart.setPeriod(TFS[tf][0]); this.label(); }
  label() { this.lb.textContent = `${symShow(this.st.market, this.st.symbol)} · ${this.st.tf}${this.st.market === 'spot' ? ' · 현물' : this.st.market === 'upbit' ? ' · 업비트' : this.st.market === 'hl' ? ' · 해외' : ''}`; }

  // 리플레이
  async refill() {
    const rp = this.rp; if (rp.fetching || rp.done) return;
    rp.fetching = true;
    const tok = this.token(), st = this.st, ms = this.ms;
    try {
      const data = await fetchKlines(st.market, st.symbol, st.tf, { startTime: rp.fetchedTo + 1 });
      if (tok !== this.token()) return;
      const now = Date.now();
      const full = data.filter(b => b.timestamp + ms <= now);
      rp.buffer.push(...full);
      if (data.length) rp.fetchedTo = data[data.length - 1].timestamp;
      if (data.length < batchSize(st.market, st.tf) || full.length < data.length) rp.done = true;
    } catch { toast('리플레이 데이터 로드 실패'); }
    finally { if (tok === this.token()) { rp.fetching = false; this.advanceTo(R.T); } }
  }
  advanceTo(T) {
    const rp = this.rp; if (!R.on || !rp.cb) return;
    let last = null;
    while (rp.buffer.length && rp.buffer[0].timestamp + this.ms <= T) { last = rp.buffer.shift(); const h = this.haLive(last); if (h) rp.cb(h); }
    if (last) this.onBar(last);
    if (rp.buffer.length < 200) this.refill();
  }

  // 작도
  drawKey() { return `draw:${curLayout}:${this.st.market}:${this.st.symbol}`; }
  drawEvents() {
    return {
      groupId: DRAW_GROUP,
      onDrawEnd: e => { const id = e.overlay.id, nm = e.overlay.name; if (nm === 'barCount') this.fixBarCount(id);
        // 펜: 우클릭(PC)하거나 펜 버튼을 다시 누를 때까지 계속 그리기
        if (nm === 'brush' && activeTool === 'brush') { setTimeout(() => { this.saveDrawings(); if (activeTool === 'brush') this.createDrawing('brush'); }, 0); return; }
        setTimeout(() => { this.saveDrawings(); setActiveTool(null); const o = this.chart.getOverlays({ id })[0]; if (o) { showDrawBar(this, o); if (TK.TEXT_FIRST.includes(nm)) openDrawSettings('text'); } }, 0); },
      onPressedMoveEnd: e => setTimeout(() => { this.saveDrawings(); if (sel && sel.id === e.overlay.id) { const o2 = this.chart.getOverlays({ id: e.overlay.id })[0]; if (o2) placeDrawBar(this, o2); } }, 0),
      onRemoved: e => { if (sel && sel.id === e.overlay.id) hideDrawBar(); if (!this.suppress) setTimeout(() => this.saveDrawings(), 0); },
      // 트뷰처럼: 우클릭 = 작도 메뉴, 더블클릭 = 설정 창, 마우스 휠 클릭 = 삭제
      onRightClick: e => { e.preventDefault && e.preventDefault(); lastOvRC = Date.now(); rcOverlay = { cell: this, id: e.overlay.id }; },
      onClick: () => { lastOvTap = Date.now(); },
      onDoubleClick: e => { lastOvTap = Date.now(); if (e.overlay.currentStep !== -1) return; showDrawBar(this, e.overlay); openDrawSettings(); },
      onMouseEnter: e => { this.hoverOv = e.overlay.id; },
      onMouseLeave: e => { if (this.hoverOv === e.overlay.id) this.hoverOv = null; },
      onSelected: e => { lastOvTap = Date.now(); if (e.overlay.currentStep === -1) showDrawBar(this, e.overlay); else sel = { cell: this, id: e.overlay.id }; },
      onDeselected: e => { if (sel && (!e.overlay || e.overlay.id === sel.id)) hideDrawBar(); }
    };
  }
  createDrawing(name, extra = {}) {
    if (ONE_CLICK.includes(name) && extra.opts && extra.opts.points && extra.opts.points.length === 3) { // 예전 롱/숏(점 3개) → 4개로
      const [e, t, s] = extra.opts.points; extra.opts.points = [e, t, { ...s, timestamp: t.timestamp }, { timestamp: t.timestamp, value: e.value }];
    }
    let st = extra.st ? normSt(extra.st) : (NO_STYLE.includes(name) ? { o: { ...(LS.get('toolStyle:' + name, {}).o || {}) } } : toolStyle(name));
    if (NO_STYLE.includes(name) && st) { st = { o: st.o || {}, ...(st.vis ? { vis: st.vis } : {}) }; }
    return this.chart.createOverlay({
      name, mode: MAGNET[effMagnet()], visible: !drawHidden && visOK(st, this.st.tf), lock: !!L.lockAll, ...this.drawEvents(),
      ...(st && st.color ? { styles: styleFor(st) } : {}), extendData: { st, uid: extra.uid || drawUid() }, ...extra.opts
    });
  }
  drawings() { return this.chart.getOverlays({ groupId: DRAW_GROUP }); }
  saveDrawings() {
    const list = this.drawings().filter(o => DRAW_NAMES.includes(o.name) && o.currentStep === -1)
      .map(o => ({ name: o.name, points: o.points.map(p => ({ timestamp: p.timestamp, value: p.value })), st: o.extendData?.st || null, uid: o.extendData?.uid, ...(o.lock && !L.lockAll ? { lock: true } : {}) }));
    const key = this.drawKey(), before = localStorage.getItem(key), after = JSON.stringify(list);
    if (before !== after) pushUndo(key, before, after);
    LS.set(key, list);
    // 같은 종목을 띄운 다른 칸에도 반영
    cells.forEach(c => { if (c !== this && c.drawKey() === this.drawKey()) c.restoreDrawings(); });
  }
  removeDrawings() { this.suppress = true; this.chart.removeOverlay({ groupId: DRAW_GROUP }); this.suppress = false; }
  restoreDrawings() {
    if (sel && sel.cell === this) hideDrawBar();
    this.removeDrawings();
    for (const d of LS.get(this.drawKey(), [])) { const id = this.createDrawing(d.name, { st: d.st, uid: d.uid, opts: { points: d.points, onDrawEnd: null, lock: !!(d.lock || L.lockAll) } }); if (d.name === 'barCount' && d.points.length < 3 && id) this.fixBarCount(id); }
  }
  // 이 종목에 걸린 가격 알림을 차트에 점선으로 (끌어서 가격 수정)
  renderAlertMarks() {
    const ch = this.chart; ch.removeOverlay({ groupId: 'alert' });
    if (R.on) return;
    const st = this.st, last = this.lastBar || ch.getDataList().slice(-1)[0]; if (!last) return;
    for (const a of AL.list) {
      if (!a.on || a.kind !== 'price' || a.market !== st.market || a.symbol !== st.symbol) continue;
      const t = a.tgt || {}, marks = t.type === 'value' ? [['v', t.v]] : t.type === 'chv' ? [['up', t.up], ['dn', t.dn]] : [];
      for (const [which, v] of marks) {
        if (v == null || isNaN(v)) continue;
        ch.createOverlay({
          name: 'alertLine', groupId: 'alert', lock: false, points: [{ timestamp: last.timestamp, value: v }],
          extendData: { aid: a.id, which, text: (a.msg || AL_OPS[a.op]) + (a.tf !== st.tf ? ` (${a.tf})` : '') },
          styles: { text: { backgroundColor: '#ff9800', borderColor: '#ff9800', color: '#000000' } },
          onPressedMoveEnd: e => {
            const al = AL.list.find(x => x.id === a.id), nv = +(+e.overlay.points[0].value).toFixed(this.pp); if (!al) return;
            if ((which === 'v' ? al.tgt.v : al.tgt[which]) === nv) return; // 안 움직였음 (꾹 누르기 등)
            if (which === 'v') al.tgt.v = nv; else al.tgt[which] = nv;
            delete AL.rt[al.id]; alertsChanged(); toast(`알림 가격 → ${fmtPrice(nv, this.pp)}`);
          },
          onRightClick: e => { lastOvRC = Date.now(); return true; }
        });
      }
    }
  }
  placePriceChip(clientY) {
    const r = this.cv.getBoundingClientRect(), y = clientY - r.top;
    const pt = this.chart.convertFromPixel([{ x: 10, y }], { paneId: 'candle_pane' })[0];
    if (!pt || pt.value == null || isNaN(pt.value)) return;
    const v = +(+pt.value).toFixed(this.pp);
    this.pchip.dataset.v = v; this.pchip.textContent = '⏰'; this.pchip.title = fmtPrice(v, this.pp) + ' 알림';
    const er = this.el.getBoundingClientRect();
    this.pchip.style.top = Math.max(4, clientY - er.top - 12) + 'px';
  }
  showPriceChip(clientY) {
    clearTimeout(this.chipT); this.chipLive = true; this.chipX = this.chipY = null;
    try { getSelection().removeAllRanges(); } catch {}
    this.placePriceChip(clientY); this.pchip.classList.add('show');
  }
  hidePriceChip() { clearTimeout(this.chipT); this.chipLive = false; this.pchip.classList.remove('show'); }
  // 봉 개수 세기: 가운데 손잡이(3번째 점) 붙이기
  fixBarCount(id) {
    const o = this.chart.getOverlays({ id })[0]; if (!o || o.points.length < 2) return;
    const [a, b] = o.points, list = this.chart.getDataList();
    const ia = a.dataIndex ?? list.findIndex(x => x.timestamp >= a.timestamp), ib = b.dataIndex ?? list.findIndex(x => x.timestamp >= b.timestamp);
    const m = Math.round((ia + ib) / 2), ts = list[m] ? list[m].timestamp : Math.round((a.timestamp + b.timestamp) / 2);
    const v = o.points[2] ? o.points[2].value : a.value;
    this.chart.overrideOverlay({ id, points: [{ timestamp: a.timestamp, value: v }, { timestamp: b.timestamp, value: v }, { timestamp: ts, value: v }] });
  }
  cancelDrawing() { this.drawings().filter(o => o.currentStep !== -1).forEach(o => this.chart.removeOverlay({ id: o.id })); }

  // 지표
  indOpts(n) {
    const st = this.st, o = { name: n };
    if (st.params[n]) o.calcParams = st.params[n];
    const ls = st.indStyles[n] || [], def = IND_LINE_DEF[n] || [];
    if (ls.length || def.length) {
      const base = this.chart.getStyles().indicator.lines;
      const len = Math.max(ls.length, def.length);
      o.styles = { lines: Array.from({ length: Math.max(len, def.length) }, (_, i) => {
        const x = { ...(base[i % base.length]), ...(def[i] || {}), ...(ls[i] || {}) };
        if (x.line) { x.style = x.line === 'solid' ? 'solid' : 'dashed'; x.dashedValue = x.line === 'dotted' ? [2, 3] : [6, 4]; } delete x.line;
        if (x.hide) { x.orig = x.color; x.color = 'rgba(0,0,0,0)'; } delete x.hide; return x;
      }) };
    }
    if (n === 'ICHI') { o.precision = this.pp; o.extendData = { cloud: this.st.ichiCloud !== false }; }
    if (n === 'NWE') {
      o.precision = this.pp;
      const self = this;
      // 밴드 돌파 지점에 ▼(위, 빨강) / ▲(아래, 초록) 표시
      o.draw = ({ ctx, indicator, xAxis, yAxis }) => {
        const res = indicator.result || [], vr = self.chart.getVisibleRange();
        const lines = (indicator.styles && indicator.styles.lines) || [];
        const upC = (lines[0] && lines[0].color) || '#089981', dnC = (lines[1] && lines[1].color) || '#F23645';
        ctx.font = '12px sans-serif'; ctx.textAlign = 'center';
        for (let i = Math.max(0, vr.from - 1); i < Math.min(res.length, vr.to + 1); i++) {
          const r = res[i]; if (!r || !r.sig) continue;
          const x = xAxis.convertToPixel(i), y = yAxis.convertToPixel(r.at);
          if (r.sig < 0) { ctx.fillStyle = dnC; ctx.textBaseline = 'bottom'; ctx.fillText('▼', x, y - 4); }
          else { ctx.fillStyle = upC; ctx.textBaseline = 'top'; ctx.fillText('▲', x, y + 4); }
        }
        return false;
      };
    }
    if (n === 'WICK') {
      o.precision = this.pp;
      const self = this;
      o.draw = ({ ctx, indicator, xAxis, yAxis, bounding }) => {
        const res = indicator.result || [], vr = self.chart.getVisibleRange();
        const all = (res.length && res[res.length - 1].all) || [], data = self.chart.getDataList();
        const X = i => xAxis.convertToPixel(i), Y = v => yAxis.convertToPixel(v);
        const G = '#089981', Rd = '#F23645', B = '#2962FF', Gy = '#787b86';
        const fmtR = r => (r >= 0 ? '+' : '') + r.toFixed(2) + 'R';
        ctx.save();
        ctx.font = '11px sans-serif';
        for (const t of all) {
          const last = t.ent >= 0 ? t.x : t.exp;
          if (last < vr.from - 1 || t.s > vr.to + 1) continue;
          const xs = X(t.s), ys = t.side > 0 ? Y(data[t.s].low) + 10 : Y(data[t.s].high) - 10;
          // 신호 표시
          ctx.fillStyle = t.side > 0 ? G : Rd; ctx.textAlign = 'center'; ctx.textBaseline = t.side > 0 ? 'top' : 'bottom';
          ctx.fillText(t.side > 0 ? '△' : '▽', xs, t.side > 0 ? ys - 6 : ys + 6);
          // 지정가 대기선 (점선)
          const xEnd = X(t.ent >= 0 ? t.ent : t.exp), yl = Y(t.lim);
          ctx.strokeStyle = B; ctx.lineWidth = 1; ctx.setLineDash([3, 3]);
          ctx.beginPath(); ctx.moveTo(xs, yl); ctx.lineTo(xEnd, yl); ctx.stroke(); ctx.setLineDash([]);
          if (t.ent < 0) { ctx.fillStyle = Gy; ctx.textAlign = 'left'; ctx.textBaseline = 'middle'; ctx.fillText(t.skip ? '건너뜀' : '미체결', xEnd + 4, yl); continue; }
          // 포지션 박스 (익절 구간 초록, 손절 구간 빨강)
          const x0 = X(t.ent), x1 = Math.max(X(t.x), x0 + 4), ye = Y(t.e), yt = Y(t.tp), yS = Y(t.sl);
          ctx.fillStyle = 'rgba(8,153,129,0.13)'; ctx.fillRect(x0, Math.min(ye, yt), x1 - x0, Math.abs(yt - ye));
          ctx.fillStyle = 'rgba(242,54,69,0.13)'; ctx.fillRect(x0, Math.min(ye, yS), x1 - x0, Math.abs(yS - ye));
          ctx.lineWidth = 1;
          [[yt, G], [yS, Rd], [ye, Gy]].forEach(([yy, col]) => { ctx.strokeStyle = col; ctx.beginPath(); ctx.moveTo(x0, yy); ctx.lineTo(x1, yy); ctx.stroke(); });
          // 진입점
          ctx.fillStyle = B; ctx.beginPath(); ctx.arc(x0, ye, 3.5, 0, Math.PI * 2); ctx.fill();
          // 청산점 + 결과
          const col = t.res === 'tp' ? G : t.res === 'sl' ? Rd : Gy, yx = Y(t.xp);
          ctx.strokeStyle = col; ctx.lineWidth = 2;
          ctx.beginPath(); ctx.moveTo(x1 - 4, yx - 4); ctx.lineTo(x1 + 4, yx + 4); ctx.moveTo(x1 + 4, yx - 4); ctx.lineTo(x1 - 4, yx + 4); ctx.stroke();
          const lab = { tp: '익절 ', sl: '손절 ', time: '시간청산 ', open: '진행 중 ' }[t.res] + fmtR(t.R);
          ctx.fillStyle = col; ctx.textAlign = 'left'; ctx.textBaseline = 'middle'; ctx.font = 'bold 11px sans-serif';
          ctx.fillText(lab, x1 + 7, yx); ctx.font = '11px sans-serif';
        }
        // 요약 (불러온 데이터 전체 기준)
        const done = all.filter(t => t.ent >= 0 && t.res !== 'open');
        if (done.length || all.length) {
          const win = done.filter(t => t.R > 0).length, sum = done.reduce((a, t) => a + t.R, 0);
          const nl = done.filter(t => t.side > 0).length;
          const txt = done.length
            ? `꼬리받기 · 신호 ${all.length} · 체결 ${done.length} (롱 ${nl} / 숏 ${done.length - nl}) · 승률 ${(win / done.length * 100).toFixed(0)}% · 평균 ${fmtR(sum / done.length)} · 합계 ${fmtR(sum)}`
            : `꼬리받기 · 신호 ${all.length} · 체결 0`;
          ctx.font = '12px sans-serif'; const w = ctx.measureText(txt).width;
          const bx = 8, by = bounding.height - 30;
          ctx.fillStyle = 'rgba(19,23,34,0.75)'; ctx.fillRect(bx, by, w + 16, 22);
          ctx.fillStyle = '#d1d4dc'; ctx.textAlign = 'left'; ctx.textBaseline = 'middle'; ctx.fillText(txt, bx + 8, by + 11);
        }
        ctx.restore();
        return false;
      };
    }
    if (n === 'CM') {
      o.precision = this.pp;
      const self = this;
      o.draw = ({ ctx, indicator, xAxis, yAxis, bounding }) => {
        const res = indicator.result || [], r = res.length && res[res.length - 1].cm;
        if (!r) return false;
        const vr = self.chart.getVisibleRange(), data = self.chart.getDataList(), last = data.length - 1;
        const X = i => xAxis.convertToPixel(i), Y = v => yAxis.convertToPixel(v), W = bounding.width;
        const G = '#089981', Rd = '#F23645', B = '#2962FF', Gy = '#787b86', Or = '#FF9800';
        const fmtR = v => (v >= 0 ? '+' : '') + v.toFixed(2) + 'R', pp = self.pp;
        ctx.save(); ctx.font = '11px sans-serif';
        const tag = (txt, x, y, col, align) => { ctx.font = '11px sans-serif'; const w = ctx.measureText(txt).width; const x0 = align === 'right' ? x - w - 8 : x; ctx.fillStyle = 'rgba(19,23,34,0.7)'; ctx.fillRect(x0, y - 8, w + 8, 16); ctx.fillStyle = col; ctx.textAlign = 'left'; ctx.textBaseline = 'middle'; ctx.fillText(txt, x0 + 4, y); };
        // ① 하이로우 기준선 + 전고·전저의 적깊/비깊/어깊 띠
        const jk = r.P.jk;
        for (const lv of r.levels) {
          const col = lv.t > 0 ? Rd : G, x0 = Math.max(0, X(lv.i)), y = Y(lv.p), big = lv.s >= 2;
          if (big) {
            const step = jk * lv.h, dirn = lv.t > 0 ? 1 : -1;
            [[0, 1, 0.10], [1, 2, 0.07], [2, 3, 0.04]].forEach(([a, b2, al]) => {
              const ya = Y(lv.p + dirn * a * step), yb = Y(lv.p + dirn * b2 * step);
              ctx.fillStyle = lv.t > 0 ? `rgba(242,54,69,${al})` : `rgba(8,153,129,${al})`;
              ctx.fillRect(x0, Math.min(ya, yb), W - x0, Math.abs(yb - ya));
            });
            ctx.fillStyle = col; ctx.textAlign = 'right'; ctx.textBaseline = 'middle'; ctx.font = '10px sans-serif';
            ['적깊', '비깊', '어깊'].forEach((t, k) => ctx.fillText(t, W - 70, Y(lv.p + dirn * (k + 0.5) * step)));
          }
          ctx.strokeStyle = col; ctx.lineWidth = big ? 1.5 : 1; ctx.setLineDash(big ? [] : lv.s === 1 ? [6, 3] : [2, 3]);
          ctx.beginPath(); ctx.moveTo(x0, y); ctx.lineTo(W, y); ctx.stroke(); ctx.setLineDash([]);
          tag(`${lv.name} ${lv.p.toFixed(pp)}`, W - 6, y, col, 'right');
        }
        // ② 구간 + 구간 변경선
        const z = r.zones[last];
        if (z && z.lines) {
          for (const ln of z.lines) { const y = Y(ln.p); ctx.strokeStyle = Or; ctx.lineWidth = 1; ctx.setLineDash([8, 4]); ctx.beginPath(); ctx.moveTo(Math.max(0, X(z.B.i)), y); ctx.lineTo(W, y); ctx.stroke(); ctx.setLineDash([]); tag(ln.t, Math.max(4, X(z.B.i)), y, Or); }
          [z.A, z.B].forEach(pv => { ctx.fillStyle = Or; ctx.beginPath(); ctx.arc(X(pv.i), Y(pv.p), 4, 0, Math.PI * 2); ctx.fill(); });
        }
        if (z) { const zc = { up: G, upBig: G, upBias: G, dn: Rd, dnBig: Rd, range: Or }[z.code] || Gy; const zt = '구간: ' + z.name; ctx.font = '11px sans-serif'; tag(zt, W / 2 - ctx.measureText(zt).width / 2, 14, zc); }
        // ③ 캔들(군) 신호
        for (const sg of r.signals) {
          if (sg.i < vr.from - 1 || sg.i > vr.to + 1) continue;
          if (!sg.ok && !r.showBad) continue;
          const k = data[sg.i], col = !sg.ok ? Gy : sg.side > 0 ? G : Rd, x = X(sg.i);
          const y = sg.side > 0 ? Y(k.low) + 8 : Y(k.high) - 8;
          ctx.fillStyle = col; ctx.textAlign = 'center'; ctx.font = (sg.ok ? 'bold ' : '') + '11px sans-serif';
          ctx.textBaseline = sg.side > 0 ? 'top' : 'bottom';
          const lab = (sg.side > 0 ? '▲매수' : '▼매도') + (sg.ok ? '' : '✕');
          const sub = sg.name + (sg.lv ? ' · ' + sg.lv.name + ' ' + sg.lv.dn : '') + (sg.ok && sg.grade !== '-' ? ' [' + sg.grade + ']' : '');
          if (sg.side > 0) { ctx.fillText(lab, x, y); ctx.font = '10px sans-serif'; ctx.fillText(sub, x, y + 14); }
          else { ctx.fillText(lab, x, y); ctx.font = '10px sans-serif'; ctx.fillText(sub, x, y - 14); }
        }
        // ④ 포지션 (진입·손절·익절·청산)
        for (const t of r.trades) {
          if (t.x < vr.from - 1 || t.ent > vr.to + 1) continue;
          const x0 = X(t.ent), x1 = Math.max(X(t.x), x0 + 4), ye = Y(t.e), yt = Y(t.tp), yS = Y(t.sl);
          ctx.fillStyle = 'rgba(8,153,129,0.13)'; ctx.fillRect(x0, Math.min(ye, yt), x1 - x0, Math.abs(yt - ye));
          ctx.fillStyle = 'rgba(242,54,69,0.13)'; ctx.fillRect(x0, Math.min(ye, yS), x1 - x0, Math.abs(yS - ye));
          ctx.lineWidth = 1;
          [[yt, G], [yS, Rd], [ye, Gy]].forEach(([yy, c]) => { ctx.strokeStyle = c; ctx.beginPath(); ctx.moveTo(x0, yy); ctx.lineTo(x1, yy); ctx.stroke(); });
          ctx.fillStyle = B; ctx.beginPath(); ctx.arc(x0, ye, 3.5, 0, Math.PI * 2); ctx.fill();
          const col = t.res === 'tp' ? G : t.res === 'sl' ? Rd : Gy, yx = Y(t.xp);
          ctx.strokeStyle = col; ctx.lineWidth = 2;
          ctx.beginPath(); ctx.moveTo(x1 - 4, yx - 4); ctx.lineTo(x1 + 4, yx + 4); ctx.moveTo(x1 + 4, yx - 4); ctx.lineTo(x1 - 4, yx + 4); ctx.stroke();
          const lab = { tp: '익절 ', sl: '손절 ', time: '시간청산 ', rev: '반대신호 청산 ', open: '진행 중 ' }[t.res] + fmtR(t.R);
          ctx.fillStyle = col; ctx.textAlign = 'left'; ctx.textBaseline = 'middle'; ctx.font = 'bold 11px sans-serif'; ctx.fillText(lab, x1 + 7, yx);
          if (t.res === 'open') { ctx.font = '11px sans-serif'; tag(`손절 ${t.sl.toFixed(pp)}`, W - 6, yS, Rd, 'right'); tag(`익절 ${t.tp.toFixed(pp)}`, W - 6, yt, G, 'right'); }
        }
        // ⑤ 요약 (불러온 데이터 전체)
        const sm = CM.summary(r.trades), b = CM.summary(r.trades.filter(t => t.side > 0)), s2 = CM.summary(r.trades.filter(t => t.side < 0));
        const nOk = r.signals.filter(x => x.ok).length;
        const txt = `캔들매매법 · 신호 ${r.signals.length} (유효 ${nOk}) · 거래 ${sm.n} · 승률 ${(sm.wr * 100).toFixed(0)}% · 평균 ${fmtR(sm.avg)} · 합계 ${fmtR(sm.sum)}  |  매수 ${b.n}건 ${fmtR(b.avg)} · 매도 ${s2.n}건 ${fmtR(s2.avg)}`;
        ctx.font = '12px sans-serif'; const w = ctx.measureText(txt).width, bx = 8, by = bounding.height - 30;
        ctx.fillStyle = 'rgba(19,23,34,0.75)'; ctx.fillRect(bx, by, w + 16, 22);
        ctx.fillStyle = '#d1d4dc'; ctx.textAlign = 'left'; ctx.textBaseline = 'middle'; ctx.fillText(txt, bx + 8, by + 11);
        ctx.restore();
        return false;
      };
    }
    if (n === 'BGM') {
      o.precision = this.pp;
      const self = this;
      o.draw = ({ ctx, indicator, xAxis, yAxis, bounding }) => {
        const res = indicator.result || [], vr = self.chart.getVisibleRange(), list = self.chart.getDataList();
        // 청산맵 선 (숏 청산 빨강 / 롱 청산 파랑, 두께 3)
        const liq = indicator._liq || res.liq || [];
        ctx.lineWidth = 3; ctx.setLineDash([]);
        for (const l of liq) {
          if (l.x2 < vr.from - 1 || l.x1 > vr.to + 1) continue;
          const y = Math.round(yAxis.convertToPixel(l.y)) + 0.5; if (y < -2 || y > bounding.height + 2) continue;
          ctx.strokeStyle = l.dir === 'up' ? `rgba(242,54,69,${l.a})` : `rgba(41,98,255,${l.a})`;
          ctx.beginPath(); ctx.moveTo(xAxis.convertToPixel(l.x1), y); ctx.lineTo(xAxis.convertToPixel(l.x2), y); ctx.stroke();
        }
        // 🚀 롱(봉 아래) / 💥 숏(봉 위)
        ctx.font = '14px "Apple Color Emoji","Segoe UI Emoji","Noto Color Emoji",sans-serif'; ctx.textAlign = 'center';
        for (let i = Math.max(0, vr.from - 1); i < Math.min(res.length, vr.to + 1); i++) {
          const r = res[i], k = list[i]; if (!r || !r.c || !k) continue;
          const x = xAxis.convertToPixel(i);
          if ((indicator.calcParams[3] ?? 1) < 1) break; // 신호 표시 끔 (알림은 그대로)
          if (r.c.short) { ctx.textBaseline = 'bottom'; ctx.fillText('💥', x, yAxis.convertToPixel(k.high) - 3); }
          if (r.c.long) { ctx.textBaseline = 'top'; ctx.fillText('🚀', x, yAxis.convertToPixel(k.low) + 3); }
        }
        return false;
      };
    }
    if (FIXED_RANGE[n]) { o.minValue = FIXED_RANGE[n][0]; o.maxValue = FIXED_RANGE[n][1]; }
    if (!MAIN_INDS.includes(n)) {
      const self = this;
      o.draw = ({ ctx, bounding, yAxis }) => { self.drawLevels(n, ctx, bounding, yAxis); return false; };
    }
    return o;
  }
  levelsOf(n) {
    const lv = this.st.levels[n];
    return Object.assign({ show: !!LEVEL_DEF[n], vals: LEVEL_DEF[n] || [], color: '#787b86', dashed: true, fill: true }, lv || {});
  }
  drawLevels(n, ctx, bounding, yAxis) {
    const lv = this.levelsOf(n);
    if (!lv.show || !lv.vals.length) return;
    const ys = lv.vals.map(v => Math.round(yAxis.convertToPixel(v)) + 0.5);
    if (lv.fill && ys.length >= 2) {
      const top = Math.max(0, Math.min(...ys)), bot = Math.min(bounding.height, Math.max(...ys));
      if (bot > top) { ctx.fillStyle = hexA(lv.color, 0.07); ctx.fillRect(0, top, bounding.width, bot - top); }
    }
    ctx.strokeStyle = lv.color; ctx.lineWidth = 1; ctx.setLineDash(lv.dashed ? [4, 4] : []);
    ys.forEach(y => { if (y < 0 || y > bounding.height) return; ctx.beginPath(); ctx.moveTo(0, y); ctx.lineTo(bounding.width, y); ctx.stroke(); });
  }
  applyIndicators() {
    const ch = this.chart, st = this.st;
    [...MAIN_INDS, ...SUB_INDS].forEach(n => ch.removeIndicator({ name: n }));
    st.main.forEach(n => ch.createIndicator({ ...this.indOpts(n), paneId: 'candle_pane' }, true));
    const ids = st.sub.map(n => ch.createIndicator(this.indOpts(n)));
    this.fitPanes(ids);
    this.applyAxis();
  }
  // 보조지표 칸 높이: 캔들 영역이 최소 절반은 되게
  fitPanes(ids) {
    const ch = this.chart;
    ids = ids || this.st.sub.map(n => ch.getIndicators({ name: n })[0]?.id);
    const panes = ids.map(id => id && ch.getIndicators({ id })[0]?.paneId).filter(Boolean);
    if (!panes.length) return;
    const h = this.el.clientHeight || 600, ph = this.st.paneH || {};
    const each = Math.round(Math.max(60, Math.min(150, (h * 0.5) / panes.length)));
    ids.forEach((id, k) => { const ind = id && ch.getIndicators({ id })[0]; if (!ind) return;
      const want = ph[ind.name] ? Math.max(40, Math.min(h * 0.7, ph[ind.name])) : each;
      ch.setPaneOptions({ id: ind.paneId, height: Math.round(want) }); });
  }
  refreshIndicator(n) {
    const ind = this.chart.getIndicators({ name: n })[0]; if (!ind) return;
    const o = this.indOpts(n);
    if (!o.calcParams) o.calcParams = ind.calcParams;
    if (!o.styles) o.styles = { lines: this.chart.getStyles().indicator.lines };
    this.chart.overrideIndicator(o);
  }
  applyStyles() {
    const s = L.settings, ch = this.chart;
    if (this.haMode != null && this.haMode !== this.isHA()) { // 하이킨아시 켜고 끌 땐 데이터 다시 받기 — 보던 자리 유지
      this.haMode = this.isHA(); this.haCur = this.haPrev = null;
      const list = ch.getDataList(), diff = ch.getChartStore().getLastBarRightSideDiffBarCount();
      this.restoreTs = list.length && diff < 0 ? list[Math.max(0, Math.floor(list.length - 1 + diff))].timestamp + this.ms - 1 : null;
      ch.resetData();
    }
    ch.setStyles(s.theme);
    const many = GRIDS[L.grid] >= 4;
    const rule = v => v === 'auto' ? (many ? 'follow_cross' : 'always') : v;
    const T = 'rgba(0,0,0,0)';
    const lastText = ch.getStyles().candle.priceMark.last.text;
    const gc = s.gridColor ? { color: s.gridColor } : {};
    const tc = s.textColor ? { color: s.textColor } : {};
    ch.setStyles({
      candle: {
        type: this.isHA() ? 'candle_solid' : this.ctype(),
        bar: {
          compareRule: s.compareRule,
          upColor: s.bodyUp, downColor: s.bodyDown, noChangeColor: s.bodyUp,
          upBorderColor: s.borderShow ? s.borderUp : s.bodyUp, downBorderColor: s.borderShow ? s.borderDown : s.bodyDown, noChangeBorderColor: s.borderShow ? s.borderUp : s.bodyUp,
          upWickColor: s.wickShow ? s.wickUp : T, downWickColor: s.wickShow ? s.wickDown : T, noChangeWickColor: s.wickShow ? s.wickUp : T
        },
        area: { lineColor: s.bodyUp, backgroundColor: [{ offset: 0, color: hexA(s.bodyUp, 0.01) }, { offset: 1, color: hexA(s.bodyUp, 0.25) }] },
        priceMark: {
          high: { show: s.highLow }, low: { show: s.highLow },
          last: {
            show: s.lastLine, upColor: s.bodyUp, downColor: s.bodyDown, noChangeColor: s.bodyUp, line: { show: s.lastLine },
            extendTexts: [{ ...lastText, show: !!s.countdown, position: 'below_price', updateInterval: 1000, backgroundColor: null }]
          }
        },
        tooltip: { offsetLeft: 24, showRule: s.statusOHLC === 'none' ? 'none' : 'always', title: { template: this.titleTpl() }, legend: { template: d => this.statusLegend(d) } }
      },
      indicator: { tooltip: { offsetLeft: 24, showRule: legendFolded() ? 'none' : rule(s.statusInd) }, bars: [{ upColor: hexA(s.bodyUp, 0.6), downColor: hexA(s.bodyDown, 0.6), noChangeColor: hexA(s.bodyUp, 0.6) }] },
      grid: { show: true, horizontal: { show: s.gridH, ...gc }, vertical: { show: s.gridV, ...gc } },
      ...(s.crossColor ? { crosshair: { horizontal: { line: { color: s.crossColor } }, vertical: { line: { color: s.crossColor } } } } : {}),
      xAxis: { tickText: { size: +s.textSize, ...tc } },
      yAxis: { tickText: { size: +s.textSize, ...tc } }
    });
    this.applyAxis();
    this.el.style.background = s.bg || 'var(--bg)';
    this.fold.innerHTML = `<svg viewBox="0 0 12 12" width="12" height="12" style="transform:rotate(${legendFolded() ? -90 : 0}deg)"><path d="M2.5 4.5L6 8l3.5-3.5" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round"/></svg>`;
    this.fold.style.display = s.statusOHLC === 'none' && s.statusInd === 'none' ? 'none' : '';
  }
  titleTpl() { const m = this.st.market; if (m === 'hl') return `${hlShow(this.st.symbol)}${HL_NAMES[this.st.symbol] ? ' ' + HL_NAMES[this.st.symbol] : ''} · {period} · 해외`; return m === 'upbit' ? '{ticker} · {period} · 업비트' : `{ticker}${m === 'futures' ? ' 무기한' : ''} · {period} · 바이낸스${m === 'spot' ? ' 현물' : ''}`; }
  // 상태 표시줄 (차트 왼쪽 위)
  statusLegend(data) {
    const k = data && data.current; if (!k) return [];
    if (legendFolded() && L.settings.legendFold === 'name') return [];
    const s = L.settings, f = v => fmtPrice(v, this.pp), up = s.bodyUp, dn = s.bodyDown;
    const lab = s.theme === 'light' ? '#131722' : '#d1d4dc';
    const chgText = (d, base) => `${d > 0 ? '+' : ''}${f(d)} (${d > 0 ? '+' : ''}${(d / base * 100).toFixed(2)}%)`;
    if (s.statusOHLC === 'tv' && !this.crossOn) {
      const list = this.chart.getDataList(), last = list[list.length - 1] || k;
      let base = this.open24;
      if (!base) { const t = last.timestamp - 864e5; base = (list.find(b => b.timestamp >= t) || list[0] || last).open; }
      const px = this.isHA() && this.lastBar ? this.lastBar.close : last.close; // 하이킨아시여도 현재가는 실제 가격
      const d = px - base, col = d >= 0 ? up : dn;
      return [{ title: '', value: { text: f(px), color: col } }, { title: '', value: { text: chgText(d, base), color: col } }];
    }
    const ref = data.prev ? data.prev.close : k.open, d = k.close - ref;
    const col = k.close >= k.open ? up : dn;
    const L2 = (t, v) => ({ title: { text: t, color: lab }, value: { text: f(v), color: col } });
    return [L2('시', k.open), L2('고', k.high), L2('저', k.low), L2('종', k.close), { title: '', value: { text: chgText(d, ref), color: d >= 0 ? up : dn } }];
  }
  async fetch24() {
    const st = this.st, key = st.market + st.symbol;
    if (MOCK) { this.open24 = null; return; }
    if (st.market === 'upbit') { const x = (await upbitSnapshot([st.symbol]))[st.symbol]; if (x && key === this.st.market + this.st.symbol) this.open24 = +x.prev_closing_price; return; }
    if (st.market === 'hl') { try { await hlMeta(); if (key === this.st.market + this.st.symbol) this.open24 = hlPrev[st.symbol] || null; } catch {} return; }
    try {
      const x = await (await fetch(`${MARKETS[st.market].rest}/ticker/24hr?symbol=${st.symbol}`)).json();
      if (key === this.st.market + this.st.symbol && x && x.openPrice) this.open24 = +x.openPrice;
    } catch {}
  }
  applyAxis() {
    const s = L.settings, ch = this.chart;
    const panes = ['candle_pane', ...ch.getIndicators().map(i => i.paneId)].filter((v, i, a) => v && a.indexOf(v) === i);
    panes.forEach(p => ch.overrideYAxis({ paneId: p, position: s.axisPos, ...(p === 'candle_pane' ? { name: s.scale, reverse: !!s.invert } : {}) }));
  }


  // 십자선 동기화 (같은 시간 위치)
  // 분할 화면 시간 같이 움직이기: 오른쪽 끝 시각을 다른 칸에 맞춤
  syncTime() {
    if (syncing || !L.sync.time || cells.length < 2 || R.on) return;
    if (this.syncRaf) return;
    this.syncRaf = requestAnimationFrame(() => {
      this.syncRaf = 0;
      const list = this.chart.getDataList(); if (!list.length) return;
      const diff = this.chart.getChartStore().getLastBarRightSideDiffBarCount();
      const live = diff >= 0;
      const tsEnd = live ? null : list[Math.max(0, Math.min(list.length - 1, Math.floor(list.length - 1 + diff)))].timestamp + this.ms - 1;
      syncing = true;
      try { for (const o of cells) if (o !== this) o.applyTimeTarget(tsEnd); } finally { syncing = false; }
    });
  }
  applyTimeTarget(tsEnd) {
    const ch = this.chart, list = ch.getDataList(); if (!list.length) return;
    if (tsEnd == null) { this.syncTarget = null; if (ch.getChartStore().getLastBarRightSideDiffBarCount() < 0) ch.scrollToRealTime(); return; }
    let lo = 0, hi = list.length - 1, idx = -1;
    while (lo <= hi) { const m = (lo + hi) >> 1; if (list[m].timestamp <= tsEnd) { idx = m; lo = m + 1; } else hi = m - 1; }
    this.syncTarget = idx < 0 ? tsEnd : null; // 아직 안 불러온 옛날이면 불러온 뒤 다시 맞춤
    ch.scrollToDataIndex(Math.max(0, idx));
  }
  syncCrosshair(c) {
    if (syncing || !L.sync.crosshair || cells.length < 2 || c.x == null) return;
    const pt = this.chart.convertFromPixel([{ x: c.x }], { paneId: 'candle_pane' })[0];
    const ts = pt && pt.timestamp; if (ts == null) return;
    syncing = true;
    for (const o of cells) {
      if (o === this) continue;
      const p = o.chart.convertToPixel({ timestamp: ts }, { paneId: 'candle_pane' });
      if (p && p.x != null) { o.crossOn = true; o.chart.executeAction('onCrosshairChange', { x: p.x, paneId: 'candle_pane' }); }
    }
    syncing = false;
  }
}

const activeCell = () => cells[L.active] || cells[0];
function setActive(i) {
  if (L.active === i || !cells[i]) return;
  L.active = i; saveLayout();
  cells.forEach((c, j) => c.el.classList.toggle('act', j === i));
  if (isMobile()) setTimeout(() => { cells[i].chart.resize(); cells[i].fitPanes(); }, 30);
  updateTopBar();
  if ($('#indModal').classList.contains('show')) { renderIndList(); renderIndEdit(); }
}
function updatePrice() {
  const c = activeCell(), b = c && c.lastBar;
  $('#price').textContent = b ? fmtPrice(b.close, c.pp) : '-';
  $('#price').className = b ? (b.close >= b.open ? 'upc' : 'downc') : '';
  if (b && !R.on) document.title = `${c.st.symbol} ${fmtPrice(b.close, c.pp)}`;
}
function updateTopBar() {
  const st = activeCell().st;
  try { updateTypeBtn(); } catch {}
  $('#symBtn').innerHTML = `${esc(symShow(st.market, st.symbol))}<small>${MARKETS[st.market].badge} ▾</small>`;
  document.querySelectorAll('#tfs button').forEach(b => b.classList.toggle('on', b.dataset.tf === st.tf));
  updatePrice();
  renderWatchlist();
  updateMobileBar();
}

function buildGrid() {
  hideDrawBar();
  $('#grid').classList.remove('max');
  cells.forEach(c => c.destroy()); cells = [];
  const n = GRIDS[L.grid];
  while (L.cells.length < n) L.cells.push(clone(L.cells[L.active] || L.cells[0]));
  L.active = Math.min(L.active, n - 1);
  $('#grid').dataset.g = L.grid;
  $('#grid').classList.toggle('multi', n > 1);
  $('#grid').classList.toggle('many', n >= 4);
  for (let i = 0; i < n; i++) cells.push(new Cell(i));
  cells.forEach((c, j) => c.el.classList.toggle('act', j === L.active));
  cells.forEach(c => c.start());
  updateTopBar();
}

// ───────── 종목·타임프레임 변경 ─────────
function changeSymbol(market, symbol) {
  symbol = symbol.trim().toUpperCase(); if (!symbol) return;
  const targets = L.sync.symbol ? cells : [activeCell()];
  targets.forEach(c => c.setSymbol(market, symbol));
  saveLayout(); updateTopBar();
}
function changeTf(tf) {
  const targets = L.sync.tf ? cells : [activeCell()];
  targets.forEach(c => c.setTf(tf));
  saveLayout(); updateTopBar();
}
$('#tfs').innerHTML = TF_SHOW.map(t => `<button data-tf="${t}">${t}</button>`).join('');
$('#tfs').onclick = e => { const tf = e.target.dataset.tf; if (tf) changeTf(tf); };

// ───────── 리플레이 ─────────
function startReplay(T) {
  replayPause();
  R.on = true; R.T = T; R.id++;
  $('#replayBar').classList.add('show'); $('#rpBadge').style.display = 'inline-block';
  $('#btnReplay').classList.add('on');
  document.title = `[리플레이] ${activeCell().st.symbol}`;
  cells.forEach(c => c.chart.setDataLoader(c.replayLoader));
  updateReplayUI();
}
function exitReplay() {
  replayPause();
  R.on = false; R.id++;
  $('#replayBar').classList.remove('show'); $('#rpBadge').style.display = 'none';
  $('#btnReplay').classList.remove('on');
  cells.forEach(c => c.chart.setDataLoader(c.liveLoader));
}
function replayStep() {
  if (!R.on) return;
  const a = activeCell(), rp = a.rp;
  if (!rp.buffer.length) {
    if (rp.done) { replayPause(); toast('현재 시점까지 모두 재생했어요'); }
    else a.refill();
    return;
  }
  R.T = rp.buffer[0].timestamp + a.ms;  // 활성 차트 기준으로 한 봉
  cells.forEach(c => c.advanceTo(R.T));
  updateReplayUI();
}
function replayPlay() {
  R.playing = true; $('#rpPlay').textContent = '⏸';
  clearInterval(R.timer);
  R.timer = setInterval(replayStep, 1000 / +$('#rpSpeed').value);
}
function replayPause() { R.playing = false; $('#rpPlay').textContent = '▶'; clearInterval(R.timer); }
function updateReplayUI() { $('#rpTime').textContent = fmtTime(R.T - 1); }

let picking = false;
function beginPick() {
  picking = true; replayPause();
  $('#hintText').textContent = '리플레이';
  const d = new Date(Date.now() - 7 * 864e5 + 9 * 36e5).toISOString().slice(0, 16);
  $('#hintExtra').innerHTML = `<input type="datetime-local" id="rpDate" value="${d}"><button id="rpGo">시작</button>`;
  $('#rpGo').onclick = () => { const v = $('#rpDate').value; if (!v) return; endPick(); startReplay(new Date(v + ':00+09:00').getTime()); };
  $('#hint').classList.add('show');
}
function endPick() { picking = false; $('#hint').classList.remove('show'); }
let downPos = null;
$('#grid').addEventListener('pointerdown', e => { downPos = [e.clientX, e.clientY]; }, true);
$('#grid').addEventListener('pointerup', e => {
  if (!picking || !downPos) return;
  if (Math.hypot(e.clientX - downPos[0], e.clientY - downPos[1]) > 5) return;
  const cell = cells.find(c => c.el.contains(e.target)); if (!cell) return;
  const ch = cell.crosshair; if (!ch || ch.x == null) return;
  const pt = cell.chart.convertFromPixel([{ x: ch.x, y: ch.y ?? 0 }], { paneId: ch.paneId || 'candle_pane' })[0] || {};
  const list = cell.chart.getDataList();
  const k = list[Math.min(Math.max(pt.dataIndex ?? -1, 0), list.length - 1)];
  if (!k) return;
  endPick();
  startReplay(k.timestamp + cell.ms);
}, true);
$('#hintCancel').onclick = endPick;
$('#btnReplay').onclick = () => { if (R.on) exitReplay(); else beginPick(); };
$('#rpPlay').onclick = () => R.playing ? replayPause() : replayPlay();
$('#rpStep').onclick = () => { replayPause(); replayStep(); };
$('#rpSpeed').onchange = () => { if (R.playing) replayPlay(); };
$('#rpPick').onclick = beginPick;
$('#rpExit').onclick = () => exitReplay();

// ───────── 종목 검색 패널 ─────────
let symMarket = 'futures', symRows = [], symHl = 0;
function openSymPanel(prefill = '') {
  closeMenus();
  symMarket = activeCell().st.market;
  const p = $('#symPanel'), r = $('#symBtn').getBoundingClientRect();
  p.style.top = (r.bottom + 4) + 'px';
  p.style.left = Math.max(4, Math.min(r.left, innerWidth - 470)) + 'px';
  p.classList.add('show');
  $('#symSearch').value = prefill;
  if (!isMobile() || prefill) $('#symSearch').focus(); else $('#symSearch').blur(); // 폰은 검색칸을 눌러야 키보드가 뜸
  renderSymList();
}
async function renderSymList() {
  document.querySelectorAll('#symPanel .tabs button').forEach(b => b.classList.toggle('on', b.dataset.mk === symMarket));
  const box = $('#symList');
  let list;
  try { list = await loadTickers(symMarket); }
  catch { box.innerHTML = `<div style="padding:14px;color:var(--muted)">목록을 못 불러왔어요. 이름을 정확히 입력하고 Enter를 눌러도 돼요.</div>`; symRows = []; return; }
  const q = $('#symSearch').value.trim().toUpperCase();
  const qr = $('#symSearch').value.trim();
  let rows = q ? list.filter(x => x.s.includes(q) || (x.n && (x.n.includes(qr) || x.n.toUpperCase().includes(q)))) : list;
  if (q) rows = rows.slice().sort((a, b) => (b.s.startsWith(q) - a.s.startsWith(q)) || (b.qv - a.qv));
  symRows = rows.slice(0, 300); symHl = 0;
  const inWl = s => editList().items.some(w => w.market === symMarket && w.symbol === s);
  box.innerHTML = symRows.map((x, i) => `<div class="sym-row ${i === 0 ? 'hl' : ''}" data-s="${x.s}">
    <span class="st ${inWl(x.s) ? 'on' : ''}" data-star="${x.s}" title="관심종목">${inWl(x.s) ? '★' : '☆'}</span>
    <span class="n">${symMarket === 'hl' ? hlShow(x.s) : x.s}${x.n ? ` <small style="color:var(--muted);font-weight:400">${esc(x.n)}</small>` : ''}</span><span class="r">${x.p}</span>
    <span class="r ${x.chg >= 0 ? 'upc' : 'downc'}">${x.chg >= 0 ? '+' : ''}${x.chg.toFixed(2)}%</span>
    <span class="r" style="color:var(--muted)">${symMarket === 'upbit' ? fmtKrw(x.qv) : fmtBig(x.qv)}</span></div>`).join('') ||
    `<div style="padding:14px;color:var(--muted)">검색 결과 없음 — Enter로 "${esc(q)}" 열기</div>`;
}
function hlSym(i) {
  const rows = $('#symList').querySelectorAll('.sym-row'); if (!rows.length) return;
  symHl = (i + rows.length) % rows.length;
  rows.forEach((r, j) => r.classList.toggle('hl', j === symHl));
  rows[symHl].scrollIntoView({ block: 'nearest' });
}
function pickSym(s) { $('#symPanel').classList.remove('show'); changeSymbol(symMarket, s); }
$('#symBtn').onclick = e => { e.stopPropagation(); $('#symPanel').classList.contains('show') ? $('#symPanel').classList.remove('show') : openSymPanel(); };
$('#symSearch').addEventListener('input', renderSymList);
$('#symSearch').addEventListener('keydown', e => {
  if (e.key === 'ArrowDown') { e.preventDefault(); hlSym(symHl + 1); }
  else if (e.key === 'ArrowUp') { e.preventDefault(); hlSym(symHl - 1); }
  else if (e.key === 'Enter') { const r = symRows[symHl]; pickSym(r ? r.s : e.target.value); }
  else if (e.key === 'Escape') $('#symPanel').classList.remove('show');
});
$('#symPanel').addEventListener('click', e => {
  const mk = e.target.closest('[data-mk]');
  if (mk) { symMarket = mk.dataset.mk; renderSymList(); $('#symSearch').focus(); return; }
  const st = e.target.closest('[data-star]');
  if (st) { toggleWatch(symMarket, st.dataset.star); renderSymList(); return; }
  const r = e.target.closest('[data-s]'); if (r) pickSym(r.dataset.s);
});


// ───────── 작도 도구바 (그룹 + 펼침 메뉴) ─────────
const left = $('#left');
const groupCur = LS.get('groupCur', {});
const ICO = d => `<svg viewBox="0 0 24 24">${d}</svg>`;
function groupTool(g) { return groupCur[g.id] && g.tools.includes(groupCur[g.id]) ? groupCur[g.id] : g.tools[0]; }
// 작도 즐겨찾기: ☆ 누른 도구가 왼쪽 툴바 맨 위(폰은 작도 시트 맨 위)에 모임
const drawFavs = () => LS.get('drawFav', []).filter(t => TK.ICONS[t]);
function toggleDrawFav(t) { const f = drawFavs(), i = f.indexOf(t); i >= 0 ? f.splice(i, 1) : f.push(t); LS.set('drawFav', f); renderLeft(); }
function renderLeft() {
  const favs = drawFavs();
  left.innerHTML = `<button id="btnCursor" class="tb" title="커서 (Esc)">${ICO('<path d="M6 3l12 9-5.5 1L16 20l-2.5 1-3-7L6 17z"/>')}</button><div class="sep"></div>` +
    `<button id="btnFavBar" class="tb ${favBarOn() ? 'on' : ''}" title="즐겨찾기 툴바">${ICO('<path d="M12 3l2.7 5.6 6.1.9-4.4 4.3 1 6.1L12 17l-5.4 2.9 1-6.1L3.2 9.5l6.1-.9z"/>')}</button><div class="sep"></div>` +
    TK.GROUPS.map(g => {
      const t = groupTool(g);
      return `<div class="tg" data-g="${g.id}"><button class="tb" data-tool="${t}" title="${TK.NAMES[t]}${TK.SHORTCUTS[t] ? ' (' + TK.SHORTCUTS[t] + ')' : ''}">${TK.ICONS[t]}</button>${g.tools.length > 1 ? `<button class="more" data-more="${g.id}" title="${g.title} 도구 모두 보기">›</button>` : ''}</div>`;
    }).join('') +
    `<div class="sep"></div>
     <button id="btnMagnet" class="tb" title="자석: 끔 → 약자석 → 강자석">${ICO('<path d="M6 4v8a6 6 0 0012 0V4h-4v8a2 2 0 01-4 0V4z"/>')}<span class="lv"></span></button>
     <button id="btnLock" class="tb" title="모든 작도 잠금">${ICO('<rect x="5" y="11" width="14" height="10" rx="2"/><path d="M8 11V7a4 4 0 018 0v4"/>')}</button>
     <button id="btnHideDraw" class="tb" title="작도 숨기기/보이기">${ICO('<path d="M2 12s4-7 10-7 10 7 10 7-4 7-10 7S2 12 2 12z"/><circle cx="12" cy="12" r="3"/>')}</button>
     <button id="btnObjTree" class="tb" title="작도 목록 (오브젝트 트리)">${ICO('<path d="M4 6h3M4 12h3M4 18h3M10 6h10M10 12h10M10 18h10"/>')}</button>
     <button id="btnClearDraw" class="tb" title="이 종목 작도 전체 삭제">${ICO('<path d="M4 7h16M10 11v6M14 11v6M6 7l1 13h10l1-13M9 7V4h6v3"/>')}</button>`;
  setActiveTool(activeTool);
  renderFavBar();
  if (L) { applyMagnetUI(); applyLockUI(); }
  $('#btnHideDraw').classList.toggle('on', drawHidden);
}
// 즐겨찾기 작도: 잡고 옮길 수 있는 가로 플로팅 툴바
const favMob = () => matchMedia('(max-width: 760px), (max-height: 500px) and (pointer: coarse)').matches;
const favBarOn = () => favMob() ? LS.get('favBarOnM', false) : LS.get('favBarOn', true);
const setFavBarOn = v => LS.set(favMob() ? 'favBarOnM' : 'favBarOn', v);
function renderFavBar() {
  let bar = $('#favBar');
  if (!bar) { bar = document.createElement('div'); bar.id = 'favBar'; document.body.appendChild(bar); initFavBar(bar); }
  const favs = drawFavs(), show = favBarOn() && favs.length;
  bar.style.display = show ? 'flex' : 'none'; if (!show) return;
  bar.innerHTML = `<span class="grip" title="옮기기">⋮⋮</span>` + favs.map(t => `<button class="tb ${t === activeTool ? 'on' : ''}" data-tool="${t}" title="${TK.NAMES[t]}${TK.SHORTCUTS[t] ? ' (' + TK.SHORTCUTS[t] + ')' : ''}">${TK.ICONS[t]}</button>`).join('') + `<button class="tb snapBtn tonly ${typeof snapLatch !== 'undefined' && snapLatch ? 'on' : ''}" title="반듯하게 (0·45·90도)">📐</button>`;
  const p = LS.get('favBarPos', null);
  const x = p ? p.x : 56, y = p ? p.y : 52;
  bar.style.left = Math.max(0, Math.min(innerWidth - bar.offsetWidth, x)) + 'px';
  bar.style.top = Math.max(0, Math.min(innerHeight - bar.offsetHeight, y)) + 'px';
}
function initFavBar(bar) {
  let drag = null;
  bar.addEventListener('pointerdown', e => {
    if (e.target.closest('[data-tool], .snapBtn')) return; // 버튼 말고 손잡이·빈 곳을 잡으면 옮김
    e.preventDefault(); const r = bar.getBoundingClientRect(); drag = { dx: e.clientX - r.left, dy: e.clientY - r.top }; bar.setPointerCapture(e.pointerId);
  });
  bar.addEventListener('pointermove', e => {
    if (!drag) return;
    bar.style.left = Math.max(0, Math.min(innerWidth - bar.offsetWidth, e.clientX - drag.dx)) + 'px';
    bar.style.top = Math.max(0, Math.min(innerHeight - bar.offsetHeight, e.clientY - drag.dy)) + 'px';
  });
  const end = () => { if (!drag) return; drag = null; LS.set('favBarPos', { x: parseInt(bar.style.left), y: parseInt(bar.style.top) }); };
  bar.addEventListener('pointerup', end); bar.addEventListener('pointercancel', end);
  bar.addEventListener('click', e => { const b = e.target.closest('[data-tool]'); if (!b) return; e.stopPropagation(); closeMenus(); startTool(b.dataset.tool); });
  window.addEventListener('resize', () => renderFavBar());
}
// 관심종목 패널 폭 조절 (왼쪽 가장자리 끌기)
(() => {
  const right = $('#right'); if (!right) return;
  const w0 = LS.get('rightW', 0); if (w0) right.style.width = w0 + 'px';
  const h = document.createElement('div'); h.id = 'rResize'; right.appendChild(h);
  // 좁아지면 이름은 남기고 오른쪽 칸부터 숨김: 거래대금 → 등락
  const fit = () => { const w = right.getBoundingClientRect().width; right.classList.toggle('nv', w < 345); right.classList.toggle('na', w < 295); };
  try { new ResizeObserver(fit).observe(right); } catch { window.addEventListener('resize', fit); } fit();
  let d = null;
  h.addEventListener('pointerdown', e => { e.preventDefault(); d = { x: e.clientX, w: right.getBoundingClientRect().width }; h.setPointerCapture(e.pointerId); document.body.classList.add('resizing'); });
  h.addEventListener('pointermove', e => { if (!d) return; const w = Math.max(240, Math.min(Math.min(760, innerWidth - 300), d.w + (d.x - e.clientX))); right.style.width = w + 'px'; });
  const end = () => { if (!d) return; d = null; document.body.classList.remove('resizing'); LS.set('rightW', Math.round(right.getBoundingClientRect().width)); try { wlPaint(true); } catch {} cells.forEach(c => c.chart.resize()); };
  h.addEventListener('pointerup', end); h.addEventListener('pointercancel', end);
  h.addEventListener('dblclick', () => { right.style.width = ''; LS.set('rightW', 0); cells.forEach(c => c.chart.resize()); });
})();
let activeTool = null;
function setActiveTool(name) {
  activeTool = name;
  document.querySelectorAll('#left [data-tool], #favBar [data-tool]').forEach(b => b.classList.toggle('on', b.dataset.tool === name));
  const cur = left.querySelector('#btnCursor'); if (cur) cur.classList.toggle('on', !name);
  if (typeof drawHint === 'function') drawHint(name);
}
function cancelDrawing() { pendingPos = null; cells.forEach(c => c.cancelDrawing()); setActiveTool(null); }
// 롱/숏 포지션은 트뷰처럼 클릭 한 번에 진입·목표·손절이 다 있는 상태로 생성 (화면에 보이는 가격 범위에 맞춰 크기 결정)
const ONE_CLICK = ['longPosition', 'shortPosition'];
let pendingPos = null;
function placePosition(cell, clientX, clientY, touch) {
  const name = pendingPos; pendingPos = null;
  const r = cell.cv.getBoundingClientRect(), ch = cell.chart;
  const pt = ch.convertFromPixel([{ x: clientX - r.left, y: clientY - r.top }], { paneId: 'candle_pane' })[0];
  const list = ch.getDataList(); if (!pt || pt.value == null || !list.length) { setActiveTool(null); return; }
  const vr = ch.getVisibleRange(), from = Math.max(0, Math.floor(vr.from)), to = Math.min(list.length, Math.ceil(vr.to));
  let hi = -Infinity, lo = Infinity; for (let i = from; i < to; i++) { hi = Math.max(hi, list[i].high); lo = Math.min(lo, list[i].low); }
  const span = isFinite(hi - lo) && hi > lo ? hi - lo : Math.abs(pt.value) * 0.02;
  const ms = cell.ms, idx = Math.round(pt.dataIndex ?? (list.length - 1));
  const ts = pt.timestamp ?? (list[Math.min(idx, list.length - 1)].timestamp + (idx - list.length + 1) * ms);
  const bars = Math.max(8, Math.round((to - from) / 5)), entry = pt.value, d = name === 'longPosition' ? 1 : -1;
  // 손절폭: 화면 높이의 15% 이상, 손가락으로 잡기 쉽게 최소 60px (폰 80px) · 목표 = 손절 × 2
  const yE = clientY - r.top, pxV = px => { const q = ch.convertFromPixel([{ x: clientX - r.left, y: yE + px }], { paneId: 'candle_pane' })[0]; return q && q.value != null ? Math.abs(q.value - entry) : 0; };
  const sl = Math.max(span * 0.15, pxV(touch ? 80 : 60)), tp = sl * 2;
  const tR = ts + bars * ms;
  const id = cell.createDrawing(name, { opts: { points: [{ timestamp: ts, value: entry }, { timestamp: tR, value: entry + d * tp }, { timestamp: tR, value: entry - d * sl }, { timestamp: tR, value: entry }], onDrawEnd: null } });
  cell.saveDrawings(); setActiveTool(null);
  const o = ch.getOverlays({ id })[0]; if (o) showDrawBar(cell, o);
  // 놓는 탭 때문에 켜진 십자선 끄기 (폰에서 바로 손잡이를 끌 수 있게)
  if (touch) setTimeout(() => { try { const cs = ch.getChartStore(), real = ch.getOverlays({ id })[0]; cs.setCrosshair(); if (real) cs.setHoverOverlayInfo({ paneId: 'candle_pane', overlay: real, figureType: 'other', figureIndex: -1, figure: null }, () => {}, () => {}); } catch {} }, 0);
}
function startTool(name) {
  if (activeTool === name) { cancelDrawing(); return; }
  cancelDrawing();
  if (drawHidden) toggleHide();
  if (L.lockAll) { L.lockAll = false; saveLayout(); applyLock(); toast('작도 잠금을 풀었어요'); }
  hideDrawBar();
  const g = TK.GROUPS.find(g => g.tools.includes(name));
  if (g && groupCur[g.id] !== name) { groupCur[g.id] = name; LS.set('groupCur', groupCur); renderLeft(); }
  if (ONE_CLICK.includes(name)) pendingPos = name; // 롱/숏: 클릭 한 번이면 완성
  else activeCell().createDrawing(name);
  setActiveTool(name);
}
let flyAt = null;
function openFly(gid, anchor) {
  const g = TK.GROUPS.find(x => x.id === gid); if (!g) return;
  const m = $('#toolFly'), favs = drawFavs(); flyAt = gid;
  m.innerHTML = `<div class="t">${g.title}</div>` + g.tools.map(t => `<div class="row fly ${t === activeTool ? 'cur' : ''}" data-fly="${t}"><span class="fi">${TK.ICONS[t]}</span><span style="flex:1">${TK.NAMES[t]}</span><span class="m">${TK.SHORTCUTS[t] || ''}</span><button class="dfav ${favs.includes(t) ? 'on' : ''}" data-dfav="${t}" title="즐겨찾기">${favs.includes(t) ? '★' : '☆'}</button></div>`).join('');
  closeMenus();
  const r = anchor.getBoundingClientRect();
  m.classList.add('show');
  m.style.left = (r.right + 4) + 'px';
  m.style.top = Math.max(4, Math.min(r.top, innerHeight - m.offsetHeight - 8)) + 'px';
}
$('#toolFly').addEventListener('click', e => {
  const f = e.target.closest('[data-dfav]');
  if (f) { // 별표: 메뉴 안 닫고 그대로 다시 그림
    e.stopPropagation(); toggleDrawFav(f.dataset.dfav);
    const tg = left.querySelector(`.tg[data-g="${flyAt}"]`); if (tg) openFly(flyAt, tg); return;
  }
  const r = e.target.closest('[data-fly]'); if (!r) return; closeMenus(); startTool(r.dataset.fly);
});
let lpTimer = null, lpFired = false;
left.addEventListener('pointerdown', e => {
  const tg = e.target.closest('.tg'); lpFired = false;
  if (!tg || !tg.querySelector('.more')) return;
  lpTimer = setTimeout(() => { lpFired = true; openFly(tg.dataset.g, tg); }, 450); // 길게 누르면 펼침
});
['pointerup', 'pointerleave', 'pointercancel'].forEach(ev => left.addEventListener(ev, () => clearTimeout(lpTimer)));
left.addEventListener('contextmenu', e => { const tg = e.target.closest('.tg'); if (tg && tg.querySelector('.more')) { e.preventDefault(); openFly(tg.dataset.g, tg); } });
left.addEventListener('click', e => {
  if (lpFired) { lpFired = false; return; }
  const b = e.target.closest('button'); if (!b) return;
  e.stopPropagation();
  if (b.dataset.more) { const tg = b.closest('.tg'); $('#toolFly').classList.contains('show') ? closeMenus() : openFly(b.dataset.more, tg); return; }
  if (b.dataset.tool) { closeMenus(); startTool(b.dataset.tool); return; }
  if (b.id === 'btnCursor') { cancelDrawing(); hideDrawBar(); return; }
  if (b.id === 'btnFavBar') { setFavBarOn(!favBarOn()); b.classList.toggle('on', favBarOn()); renderFavBar(); return; }
  if (b.id === 'btnMagnet') {
    L.magnet = { off: 'weak', weak: 'strong', strong: 'off' }[L.magnet]; saveLayout(); applyMagnet();
    toast({ off: '자석 끔', weak: '약자석', strong: '강자석' }[L.magnet], 1200);
  } else if (b.id === 'btnLock') {
    L.lockAll = !L.lockAll; saveLayout(); applyLock(); toast(L.lockAll ? '모든 작도 잠금' : '작도 잠금 해제');
  } else if (b.id === 'btnHideDraw') toggleHide();
  else if (b.id === 'btnObjTree') openObjTree();
  else if (b.id === 'btnClearDraw') {
    const c = activeCell();
    if (confirm(`${c.st.symbol} 작도를 모두 지울까요?`)) { c.chart.removeOverlay({ groupId: DRAW_GROUP }); }
  }
});
// Ctrl을 누르고 있는 동안: 자석이 꺼져 있으면 강하게 켜고, 켜져 있으면 끔 (트뷰와 같음)
let ctrlMag = false;
const effMagnet = () => ctrlMag ? (L.magnet === 'off' ? 'strong' : 'off') : L.magnet;
function applyMagnetUI() {
  const b = $('#btnMagnet'); if (!b) return;
  const m = effMagnet();
  b.classList.toggle('on', m !== 'off');
  b.querySelector('.lv').textContent = { off: '', weak: '약', strong: '강' }[m];
}
function applyMagnet() {
  applyMagnetUI();
  const mode = MAGNET[effMagnet()];
  cells.forEach(c => [...c.drawings(), ...c.chart.getOverlays({ groupId: 'measure' })].forEach(o => c.chart.overrideOverlay({ id: o.id, mode })));
}
function setCtrlMag(v) { if (ctrlMag === v || !L) return; ctrlMag = v; applyMagnet(); }
window.addEventListener('keydown', e => { if (e.key === 'Control' && !e.repeat) setCtrlMag(true); }, true);
window.addEventListener('keyup', e => { if (e.key === 'Control') setCtrlMag(false); }, true);
window.addEventListener('blur', () => { setCtrlMag(false); TOOL_CTX.shift = typeof snapLatch !== 'undefined' && snapLatch; });
// 그리는 중 Shift: 선은 0·45·90도로, 사각형·타원은 정사각형·원으로 고정 (tools.js가 이 값을 봄)
const TOOL_CTX = window.TOOL_CTX = { shift: false, chart: () => activeCell() && activeCell().chart };
window.addEventListener('keydown', e => { if (e.key === 'Shift') TOOL_CTX.shift = true; }, true);
window.addEventListener('keyup', e => { if (e.key === 'Shift') TOOL_CTX.shift = snapLatch; }, true);
// 태블릿·폰: 📐 버튼으로 Shift(반듯하게)를 켜둔 채 유지
let snapLatch = false;
document.addEventListener('click', e => { const b = e.target.closest('.snapBtn'); if (!b) return; e.stopPropagation(); snapLatch = !snapLatch; TOOL_CTX.shift = snapLatch; document.querySelectorAll('.snapBtn').forEach(x => x.classList.toggle('on', snapLatch)); }, true);
window.addEventListener('pointermove', e => { TOOL_CTX.shift = e.shiftKey || snapLatch; if (ctrlMag !== (e.ctrlKey || e.metaKey) && !(e.ctrlKey || e.metaKey)) setCtrlMag(false); }, true);
function applyLockUI() { const b = $('#btnLock'); if (b) b.classList.toggle('on', !!L.lockAll); }
function applyLock() {
  applyLockUI(); if (L.lockAll) hideDrawBar();
  cells.forEach(c => c.drawings().forEach(o => c.chart.overrideOverlay({ id: o.id, lock: !!L.lockAll })));
}
function toggleHide() {
  drawHidden = !drawHidden;
  cells.forEach(c => c.drawings().forEach(o => c.chart.overrideOverlay({ id: o.id, visible: !drawHidden && visOK(o.extendData?.st, c.st.tf) })));
  $('#btnHideDraw').classList.toggle('on', drawHidden);
  if (drawHidden) hideDrawBar();
}

// ───────── 선택한 작도 편집 바 (도구마다 따로 저장) ─────────
$('#dbSw').innerHTML = SWATCHES.map(c => `<span class="sw" data-c="${c}" style="background:${c}"></span>`).join('');
// 차트 내부 선택 상태 지우기 (폰에서 빈 곳 탭 했을 때 점 손잡이도 같이 사라지게)
function clearChartSel(cell) { try { cell.chart.getChartStore().setClickOverlayInfo({ paneId: '', overlay: null, figureType: 'none', figureIndex: -1, figure: null }, () => {}, () => {}); } catch {} }
// 선택이 바뀌면 롱/숏 라벨(선택했을 때만 보임)을 다시 그림
// 롱/숏 손잡이 놓으면 가격 점선 지우기
['pointerup', 'pointercancel'].forEach(t => window.addEventListener(t, () => {
  const d = TOOL_CTX.posDrag; if (!d) return; TOOL_CTX.posDrag = null;
  setTimeout(() => cells.forEach(c => c.drawings().forEach(o => { if (/Position$/.test(o.name)) c.chart.overrideOverlay({ id: o.id, extendData: { ...o.extendData } }); })), 0);
}, true));
// 차트에서 끄는 동안엔 위에 떠 있는 작도 툴바 등이 마우스를 가로채지 않게
['pointerup', 'pointercancel'].forEach(t => window.addEventListener(t, () => document.body.classList.remove('cvdrag'), true));
function setSelId(id) {
  const prev = TOOL_CTX.selId; if (prev === id) return;
  TOOL_CTX.selId = id;
  cells.forEach(c => [prev, id].forEach(x => { const o = x && c.chart.getOverlays({ id: x })[0]; if (o && /Position$|^priceRange$|^dateRange$/.test(o.name)) c.chart.overrideOverlay({ id: x, extendData: { ...o.extendData } }); }));
}
function showDrawBar(cell, o) {
  sel = { cell, id: o.id }; lastOvTap = Date.now();
  // 차트 내부 선택도 같이 (코드로 선택했을 때도 점 손잡이를 바로 끌 수 있게)
  // (클릭 처리가 끝난 뒤에 — 바로 하면 이어지는 클릭이 '빈 곳 클릭'으로 선택을 풀어버림)
  setTimeout(() => { if (!sel || sel.id !== o.id) return; try { const st = cell.chart.getChartStore(), cur = st.getClickOverlayInfo(); if (!cur.overlay || cur.overlay.id !== o.id) { const real = cell.chart.getOverlays({ id: o.id })[0] || o; st.setClickOverlayInfo({ paneId: 'candle_pane', overlay: real, figureType: 'other', figureIndex: -1, figure: null }, () => {}, () => {}); } } catch {} }, 120);
  setSelId(o.id);
  const st = o.extendData?.st && o.extendData.st.color ? normSt(o.extendData.st) : null, styled = !!st;
  $('#dbName').textContent = TK.NAMES[o.name] || o.name;
  $('#drawBar').classList.toggle('nostyle', !styled);
  $('#dbFillW').style.display = styled && TK.FILLABLE.includes(o.name) ? '' : 'none';
  if (styled) {
    $('#dbColor').value = st.color.slice(0, 7); $('#dbSize').value = st.size; $('#dbLine').value = st.line;
    $('#dbFill').value = st.fill;
    document.querySelectorAll('#dbSw .sw').forEach(s => s.classList.toggle('on', s.dataset.c.toLowerCase() === st.color.toLowerCase()));
  }
  $('#drawBar').classList.add('show');
  placeDrawBar(cell, o);
}
// 작도 툴바가 손잡이를 가리면 아래로 옮김
function placeDrawBar(cell, o) {
  const bar = $('#drawBar'); bar.classList.remove('low');
  try {
    const br = bar.getBoundingClientRect(), cr = cell.cv.getBoundingClientRect();
    const hit = (o.points || []).some(p => { const q = cell.chart.convertToPixel({ timestamp: p.timestamp, dataIndex: p.dataIndex, value: p.value }, { paneId: 'candle_pane' }); if (!q || q.y == null) return false; const x = q.x + cr.left, y = q.y + cr.top; return x > br.left - 14 && x < br.right + 14 && y > br.top - 14 && y < br.bottom + 14; });
    if (hit) bar.classList.add('low');
  } catch {}
}
function hideDrawBar() { sel = null; $('#drawBar').classList.remove('show'); if (typeof TOOL_CTX !== 'undefined') setSelId(null); }
function selOverlay() { return sel ? sel.cell.chart.getOverlays({ id: sel.id })[0] : null; }
function editSelected(patch) {
  const o = selOverlay(); if (!o || !o.extendData?.st) return;
  const base = o.extendData.st.color ? normSt(o.extendData.st) : { ...o.extendData.st };
  const st = { ...base, ...patch }, cell = sel.cell, id = o.id;
  cell.chart.overrideOverlay({ id, ...(st.color ? { styles: styleFor(st) } : {}), extendData: { ...o.extendData, st }, visible: !drawHidden && visOK(st, cell.st.tf) });
  // 이 도구의 다음 작도에도 같은 스타일 (글자 내용·표시 타임프레임은 빼고)
  const keep = { ...st, o: { ...(st.o || {}) } }; delete keep.o.text; delete keep.vis; delete keep.hide;
  LS.set('toolStyle:' + o.name, keep);
  if (o.name === 'barCount') cell.fixBarCount(id);
  cell.saveDrawings();
  const o2 = cell.chart.getOverlays({ id })[0]; if (o2) showDrawBar(cell, o2);
}
$('#dbSw').addEventListener('click', e => { const s = e.target.closest('[data-c]'); if (s) editSelected({ color: s.dataset.c }); });
$('#dbColor').addEventListener('input', e => editSelected({ color: e.target.value }));
$('#dbSize').addEventListener('change', e => editSelected({ size: +e.target.value }));
$('#dbLine').addEventListener('change', e => editSelected({ line: e.target.value }));
$('#dbFill').addEventListener('input', e => editSelected({ fill: +e.target.value }));
$('#dbClone').addEventListener('click', () => {
  const o = selOverlay(); if (!o) return;
  const cell = sel.cell, shift = 5 * cell.ms;
  cell.createDrawing(o.name, { st: o.extendData?.st, opts: { points: o.points.map(p => ({ timestamp: p.timestamp + shift, value: p.value })), onDrawEnd: null } });
  cell.saveDrawings(); toast('복제했어요');
});
function deleteSelected() { if (sel) sel.cell.chart.removeOverlay({ id: sel.id }); hideDrawBar(); }
$('#dbDel').addEventListener('click', deleteSelected);

// Ctrl+휠 클릭: 피보나치 레벨 하나만 숨기기
function hideFibLevelAt(cell, o, e) {
  if (o.name !== 'fibonacciLine' && o.name !== 'fibTrendExt') return false;
  const st = o.extendData.st || {}, F = curFib(st), p = o.points, y = e.clientY - cell.cv.getBoundingClientRect().top;
  let a, b;
  if (o.name === 'fibonacciLine') { a = F.reverse ? p[0].value : p[1].value; b = F.reverse ? p[1].value : p[0].value; }
  else { if (!p[2]) return false; const mv = p[1].value - p[0].value; a = p[2].value; b = F.reverse ? a - mv : a + mv; }
  let best = -1, bd = 7;
  F.levels.forEach((l, i) => {
    if (!l.on || l.v === '') return;
    const py = cell.chart.convertToPixel({ value: a + (b - a) * +l.v }, { paneId: 'candle_pane' });
    const d = py && py.y != null ? Math.abs(py.y - y) : 99; if (d < bd) { bd = d; best = i; }
  });
  if (best < 0) return false;
  F.levels[best].on = false;
  showDrawBar(cell, o); editSelected({ fib: F }); toast(`레벨 ${F.levels[best].v} 숨김`);
  return true;
}
// 작도 목록 (트뷰 오브젝트 트리): 보이기·잠금·삭제·선택
function openObjTree() { closeMenus(); renderObjTree(); $('#otModal').classList.add('show'); }
function renderObjTree() {
  const cell = activeCell(), list = cell.drawings().filter(o => o.currentStep === -1);
  $('#otTitle').textContent = `작도 목록 · ${cell.st.symbol} (${list.length})`;
  $('#otBody').innerHTML = list.length ? list.slice().reverse().map(o => {
    const st = o.extendData?.st || {}, t = (st.o && st.o.text) || '';
    return `<div class="ot-row ${sel && sel.id === o.id ? 'sel' : ''}" data-ot="${o.id}">
      <span class="ot-i">${TK.ICONS[o.name] || ''}</span><span class="ot-n">${esc(TK.NAMES[o.name] || o.name)}${t ? ` <span class="m">${esc(t.slice(0, 20))}</span>` : ''}</span>
      <button data-ota="hide" title="보이기/숨기기">${st.hide ? '🙈' : '👁'}</button><button data-ota="lock" title="잠금">${o.lock ? '🔒' : '🔓'}</button><button data-ota="del" title="삭제">🗑</button></div>`;
  }).join('') : '<div class="note" style="padding:16px">이 종목에 그린 작도가 없어요</div>';
}
$('#otBody').addEventListener('click', e => {
  const r = e.target.closest('[data-ot]'); if (!r) return;
  const cell = activeCell(), o = cell.chart.getOverlays({ id: r.dataset.ot })[0]; if (!o) return renderObjTree();
  const act = e.target.closest('[data-ota]')?.dataset.ota;
  if (act === 'del') { cell.chart.removeOverlay({ id: o.id }); }
  else if (act === 'lock') { cell.chart.overrideOverlay({ id: o.id, lock: !o.lock }); cell.saveDrawings(); }
  else if (act === 'hide') { showDrawBar(cell, o); editSelected({ hide: !(o.extendData?.st || {}).hide }); hideDrawBar(); }
  else { if ((o.extendData?.st || {}).hide) return toast('숨긴 작도예요'); showDrawBar(cell, o); }
  setTimeout(renderObjTree, 0);
});
$('#otClose').onclick = () => $('#otModal').classList.remove('show');
$('#otModal').addEventListener('click', e => { if (e.target.id === 'otModal') $('#otModal').classList.remove('show'); });

// ───────── 작도 우클릭 메뉴 · 설정 창 (트뷰처럼) ─────────
function openDrawMenu(cell, id, ev) {
  const o = cell.chart.getOverlays({ id })[0]; if (!o) return;
  showDrawBar(cell, o);
  const canAlert = DRAW_LINE.includes(o.name) || DRAW_CH.includes(o.name);
  const m = $('#ctxMenu');
  m.innerHTML = `<div class="t">${esc(TK.NAMES[o.name] || o.name)}</div>
    ${o.extendData?.st ? '<div class="row" data-dm="settings">⚙ 설정… <span class="m">더블클릭</span></div>' : ''}
    <div class="row" data-dm="clone">⧉ 복제</div>
    <div class="row" data-dm="copy">📋 복사 <span class="m">Ctrl+C</span></div>
    <div class="row" data-dm="lock">${o.lock ? '🔓 잠금 풀기' : '🔒 잠그기'}</div>
    ${canAlert ? '<div class="row" data-dm="alert">⏰ 알림 추가</div>' : ''}
    <div class="hr"></div><div class="row" data-dm="del" style="color:var(--down)">🗑 삭제 <span class="m">Del · 휠 클릭</span></div>`;
  m.classList.add('show');
  m.style.left = Math.min(ev.clientX, innerWidth - m.offsetWidth - 6) + 'px';
  m.style.top = Math.min(ev.clientY, innerHeight - m.offsetHeight - 6) + 'px';
}
$('#ctxMenu').addEventListener('click', e => {
  const r = e.target.closest('[data-dm]'); if (!r) return;
  e.stopPropagation(); closeMenus();
  const o = selOverlay(); if (!o) return;
  const act = r.dataset.dm, cell = sel.cell;
  if (act === 'settings') openDrawSettings();
  else if (act === 'clone') $('#dbClone').click();
  else if (act === 'copy') { drawClip = { name: o.name, st: o.extendData?.st, points: o.points.map(p => ({ timestamp: p.timestamp, value: p.value })) }; toast('작도 복사됨'); }
  else if (act === 'lock') { cell.chart.overrideOverlay({ id: o.id, lock: !o.lock }); cell.saveDrawings(); toast(o.lock ? '잠금 풀었어요' : '잠갔어요'); }
  else if (act === 'alert') alertSelectedDrawing();
  else if (act === 'del') deleteSelected();
}, true);

// 설정 창 (트뷰처럼 탭: 스타일 · 글자 · 좌표 · 표시) — 항목은 tools.js의 TOOL_OPTS에서
let dsOrig = null, dsTab = 'style', dsOpenAt = 0;
const DS_TABS = [['style', '스타일'], ['text', '글자'], ['coords', '좌표'], ['vis', '표시']];
function openDrawSettings(tab) {
  const o = selOverlay(); if (!o || !o.extendData?.st) return toast('이 도구는 설정할 게 없어요');
  dsOrig = { st: JSON.stringify(o.extendData.st), pts: JSON.stringify(o.points.map(p => ({ timestamp: p.timestamp, value: p.value }))) };
  const opts = TK.TOOL_OPTS[o.name] || {};
  dsTab = typeof tab === 'string' && (tab !== 'text' || opts.text) ? tab : 'style';
  renderDrawSettings();
  dsOpenAt = Date.now();
  $('#dsModal').classList.add('show');
  if (dsTab === 'text') setTimeout(() => { const t = $('#dsBody textarea'); if (t) { t.focus(); t.select(); } }, 60);
}
function curFib(st) { const f = st.fib || {}; return { ...TK.FIB_DEF, ...f, levels: (f.levels || TK.FIB_DEF.levels).map(l => ({ ...l })) }; }
const optVal = (st, f) => { const v = (st.o || {})[f.k]; return v === undefined ? f.def : v; };
function fieldRow(f, v, st) {
  if (f.t === 'check') return `<div class="dr"><label class="ck"><input type="checkbox" data-o="${f.k}" ${v ? 'checked' : ''}> ${esc(f.l)}</label></div>`;
  if (f.t === 'textarea') return `<div class="dr col"><span>${esc(f.l)}</span><textarea data-o="${f.k}" rows="3" placeholder="글자를 입력하세요">${esc(v || '')}</textarea></div>`;
  const ctl = f.t === 'select' ? `<select data-o="${f.k}">${f.opts.map(([a, b]) => `<option value="${a}" ${String(a) === String(v) ? 'selected' : ''}>${esc(b)}</option>`).join('')}</select>`
    : f.t === 'color' ? `<input type="color" data-o="${f.k}" value="${(v || st.color || '#2962ff').slice(0, 7)}">${f.def === '' ? `<button class="mini" data-oclr="${f.k}" title="선 색 따라가기">${v ? '↺' : '자동'}</button>` : ''}`
    : `<input type="number" step="${f.step || 'any'}" data-o="${f.k}" value="${v}">`;
  return `<div class="dr"><span>${esc(f.l)}</span><span class="ctl">${ctl}</span></div>`;
}
const kstVal = ts => new Date(ts + 9 * 36e5).toISOString().slice(0, 16);
const kstParse = v => Date.parse(v + ':00Z') - 9 * 36e5;
function renderDrawSettings() {
  const o = selOverlay(); if (!o) return;
  const raw = o.extendData.st, st = raw.color ? normSt(raw) : raw, opts = TK.TOOL_OPTS[o.name] || {};
  const sel2 = (id, cur, list) => `<select data-k="${id}">${list.map(([v, t]) => `<option value="${v}" ${String(v) === String(cur) ? 'selected' : ''}>${t}</option>`).join('')}</select>`;
  const ck = (id, on, t) => `<label class="ck"><input type="checkbox" data-k="${id}" ${on ? 'checked' : ''}> ${t}</label>`;
  const SIZES = [[1, '1px'], [2, '2px'], [3, '3px'], [4, '4px']], LINES = [['solid', '━ 실선'], ['dashed', '╍ 파선'], ['dotted', '┈ 점선']];
  $('#dsTitle').textContent = (TK.NAMES[o.name] || o.name) + ' 설정';
  $('#dsTabs').innerHTML = DS_TABS.filter(([k]) => k !== 'text' || opts.text).map(([k, t]) => `<button data-tab="${k}" class="${k === dsTab ? 'on' : ''}">${t}</button>`).join('');
  let h = '';
  if (dsTab === 'style') {
    if (st.color && !TK.DETAIL.includes(o.name)) {
      h += `<div class="dr"><span>선 색</span><input type="color" data-k="color" value="${st.color.slice(0, 7)}"></div>
        <div class="dr"><span>선</span><span class="ctl">${sel2('size', st.size, SIZES)} ${sel2('line', st.line, LINES)}</span></div>
        ${TK.FILLABLE.includes(o.name) ? `<div class="dr"><span>배경 진하기</span><input type="range" data-k="fill" min="0" max="0.6" step="0.02" value="${st.fill}"></div>` : ''}`;
    }
    if (TK.DETAIL.includes(o.name)) {
      const F = curFib(st);
      h += `<div class="dr">${ck('f.trend', F.trend, '추세선')}<input type="color" data-k="f.trendColor" value="${F.trendColor}"></div>
        <div class="dr"><span>레벨 선</span><span class="ctl">${sel2('f.lineSize', F.lineSize, SIZES)} ${sel2('f.lineStyle', F.lineStyle, LINES)}</span></div>
        <div class="fibgrid">${F.levels.map((l, i) => `<div class="fl"><input type="checkbox" data-lv="${i}" data-f="on" ${l.on ? 'checked' : ''}><input type="number" step="any" data-lv="${i}" data-f="v" value="${l.v}"><input type="color" data-lv="${i}" data-f="c" value="${l.c}"></div>`).join('')}</div>
        <div class="dr"><span>모든 레벨 한 색으로</span><span class="ctl">${ck('f.one', !!F.oneColor, '')}<input type="color" data-k="f.oneColor" value="${F.oneColor || '#2962ff'}"></span></div>
        <div class="dr">${ck('f.extL', F.extL, '왼쪽으로 연장')}${ck('f.extR', F.extR, '오른쪽으로 연장')}</div>
        <div class="dr">${ck('f.bg', F.bg, '배경')}<input type="range" data-k="f.bgA" min="0" max="0.5" step="0.01" value="${F.bgA}"></div>
        <div class="dr">${ck('f.reverse', F.reverse, '뒤집기')}${ck('f.prices', F.prices, '가격')}${ck('f.showLevels', F.showLevels, '레벨')}${ck('f.pct', F.pct, '% 로 표시')}</div>
        <div class="dr"><span>라벨 위치</span><span class="ctl">${sel2('f.labelH', F.labelH, [['left', '왼쪽'], ['center', '가운데'], ['right', '오른쪽']])} ${sel2('f.labelV', F.labelV, [['top', '위'], ['middle', '가운데'], ['bottom', '아래']])}</span></div>
        <div class="dr"><span>글자 크기</span>${sel2('f.font', F.font, [[10, '10'], [11, '11'], [12, '12'], [14, '14'], [16, '16'], [20, '20']])}</div>`;
    }
    h += (opts.style || []).map(f => fieldRow(f, optVal(st, f), st)).join('');
    if (!h) h = '<div class="note">이 도구는 바꿀 스타일이 없어요. 좌표·표시 탭을 써 보세요.</div>';
  } else if (dsTab === 'text') {
    h += (opts.text || []).map(f => fieldRow(f, optVal(st, f), st)).join('');
  } else if (dsTab === 'coords') {
    h += o.points.map((p, i) => `<div class="dr"><span>점 ${i + 1}</span><span class="ctl">
      <input type="number" step="any" data-pv="${i}" value="${p.value != null ? +(+p.value).toFixed(activeCell().pp) : ''}" title="가격">
      <input type="datetime-local" data-pt="${i}" value="${p.timestamp ? kstVal(p.timestamp) : ''}" title="시간 (한국 시간)"></span></div>`).join('');
  } else if (dsTab === 'vis') {
    const v = st.vis || {};
    h += `<div class="note">이 작도를 보여줄 타임프레임</div>` + [['m', '분 (1m~30m)'], ['h', '시간 (1h~12h)'], ['d', '일'], ['w', '주'], ['M', '월']]
      .map(([u, t]) => `<div class="dr"><label class="ck"><input type="checkbox" data-vis="${u}" ${v[u] !== false ? 'checked' : ''}> ${t}</label></div>`).join('');
  }
  $('#dsBody').innerHTML = h;
  renderTplSelect(o);
}
$('#dsTabs').addEventListener('click', e => { const b = e.target.closest('[data-tab]'); if (b) { dsTab = b.dataset.tab; renderDrawSettings(); } });
function dsApply(e) {
  const t = e.target, o = selOverlay(); if (!o) return;
  const st = o.extendData.st.color ? normSt(o.extendData.st) : { ...o.extendData.st };
  if (t.dataset.lv != null) {
    const F = curFib(st), l = F.levels[+t.dataset.lv], f = t.dataset.f;
    l[f] = f === 'on' ? t.checked : f === 'v' ? (t.value === '' ? '' : +t.value) : t.value;
    return editSelected({ fib: F });
  }
  if (t.dataset.o) {
    const v = t.type === 'checkbox' ? t.checked : t.type === 'number' ? +t.value : t.tagName === 'SELECT' && /^-?\d+(\.\d+)?$/.test(t.value) ? +t.value : t.value;
    return editSelected({ o: { ...(st.o || {}), [t.dataset.o]: v } });
  }
  if (t.dataset.vis) { const vis = { ...(st.vis || {}), [t.dataset.vis]: t.checked }; return editSelected({ vis }); }
  if (t.dataset.pv != null || t.dataset.pt != null) {
    const i = +(t.dataset.pv ?? t.dataset.pt), pts = o.points.map(p => ({ timestamp: p.timestamp, value: p.value }));
    if (t.dataset.pv != null) { if (t.value === '') return; pts[i].value = +t.value; } else { const ts = kstParse(t.value); if (isNaN(ts)) return; pts[i].timestamp = ts; }
    sel.cell.chart.overrideOverlay({ id: o.id, points: pts }); sel.cell.saveDrawings(); return;
  }
  const k = t.dataset.k; if (!k) return;
  const val = t.type === 'checkbox' ? t.checked : t.type === 'range' || t.type === 'number' || /size|font/i.test(k) ? +t.value : t.value;
  if (k.startsWith('f.')) {
    const F = curFib(st), kk = k.slice(2);
    if (kk === 'one') F.oneColor = val ? ($('#dsBody [data-k="f.oneColor"]').value) : '';
    else if (kk === 'oneColor') { if (!F.oneColor && e.type === 'input') return; F.oneColor = val; }
    else F[kk] = val;
    editSelected({ fib: F });
  } else editSelected({ [k]: val });
}
$('#dsBody').addEventListener('change', e => { if (e.target.tagName !== 'TEXTAREA') dsApply(e); });
$('#dsBody').addEventListener('input', e => { if (e.target.type === 'color' || e.target.type === 'range' || e.target.tagName === 'TEXTAREA') dsApply(e); });
$('#dsBody').addEventListener('click', e => {
  const b = e.target.closest('[data-oclr]'); if (!b) return;
  const o = selOverlay(); if (!o) return;
  editSelected({ o: { ...(o.extendData.st.o || {}), [b.dataset.oclr]: '' } }); renderDrawSettings();
});
$('#dsBody').addEventListener('keydown', e => e.stopPropagation());
function tvDefaultSt(o) {
  const cur = o.extendData.st, text = (cur.o || {}).text;
  const base = TK.NO_STYLE.includes(o.name) ? {} : { ...TK.DEFAULT_STYLE, ...(TK.TOOL_DEFAULTS[o.name] || {}) };
  return { ...base, o: text != null ? { text } : {}, ...(TK.DETAIL.includes(o.name) ? { fib: clone(TK.FIB_DEF) } : {}), ...(cur.vis ? { vis: cur.vis } : {}) };
}
function setWholeSt(st) {
  const o = selOverlay(); if (!o) return;
  sel.cell.chart.overrideOverlay({ id: o.id, ...(st.color ? { styles: styleFor(st) } : {}), extendData: { ...o.extendData, st } });
  editSelected({});
}
$('#dsReset').onclick = () => { const o = selOverlay(); if (!o) return; setWholeSt(tvDefaultSt(o)); renderDrawSettings(); };
$('#dsCancel').onclick = () => {
  const o = selOverlay();
  if (o && dsOrig) {
    const st = JSON.parse(dsOrig.st), cell = sel.cell;
    cell.chart.overrideOverlay({ id: o.id, ...(st.color ? { styles: styleFor(st) } : {}), extendData: { ...o.extendData, st }, points: JSON.parse(dsOrig.pts), visible: !drawHidden && visOK(st, cell.st.tf) });
    const keep = { ...st, o: { ...(st.o || {}) } }; delete keep.o.text; delete keep.vis; delete keep.hide; LS.set('toolStyle:' + o.name, keep);
    cell.saveDrawings();
  }
  $('#dsModal').classList.remove('show');
};
$('#dsOk').onclick = $('#dsClose').onclick = () => $('#dsModal').classList.remove('show');
$('#dsModal').addEventListener('click', e => { if (e.target.id === 'dsModal' && Date.now() - dsOpenAt > 500) $('#dsModal').classList.remove('show'); }); // 더블클릭 두 번째 클릭이 바깥에 떨어져도 안 닫힘
$('#dbSet').addEventListener('click', () => openDrawSettings());
// 템플릿: 도구마다 이름 붙여 저장해 두고 골라 쓰기
function renderTplSelect(o) {
  const list = LS.get('tpl:' + o.name, []);
  $('#dsTpl').innerHTML = `<option value="">템플릿 ▾</option>${list.map((t, i) => `<option value="a${i}">↳ ${esc(t.n)}</option>`).join('')}
    <option value="save">＋ 지금 설정을 템플릿으로 저장…</option>${list.length ? '<option value="del">🗑 템플릿 지우기…</option>' : ''}`;
}
$('#dsTpl').addEventListener('change', e => {
  const o = selOverlay(), v = e.target.value; e.target.value = ''; if (!o || !v) return;
  const key = 'tpl:' + o.name, list = LS.get(key, []);
  if (v === 'save') {
    const n = (prompt('템플릿 이름', `템플릿 ${list.length + 1}`) || '').trim(); if (!n) return;
    const st = clone(o.extendData.st); if (st.o) delete st.o.text; delete st.vis;
    list.push({ n, st }); LS.set(key, list); toast(`"${n}" 템플릿 저장`);
  } else if (v === 'del') {
    const n = prompt('지울 템플릿 이름\n' + list.map(t => t.n).join(', ')); const i = list.findIndex(t => t.n === n); if (i < 0) return;
    list.splice(i, 1); LS.set(key, list);
  } else if (v[0] === 'a') {
    const t = list[+v.slice(1)], cur = o.extendData.st, st = clone(t.st);
    st.o = { ...(st.o || {}) }; if (cur.o && cur.o.text != null) st.o.text = cur.o.text; if (cur.vis) st.vis = cur.vis;
    setWholeSt(st); toast(`"${t.n}" 적용`);
  }
  renderDrawSettings();
});


// ───────── 단축키 (트레이딩뷰와 같게) ─────────
const ALT_KEYS = { KeyT: 'segment', KeyH: 'horizontalStraightLine', KeyJ: 'horizontalRayLine', KeyV: 'verticalStraightLine', KeyC: 'crossLine', KeyF: 'fibonacciLine' };
const ALT_SHIFT_KEYS = { KeyR: 'rectBox' };
const isTyping = e => { const t = (e.target.tagName || '').toLowerCase(); return t === 'input' || t === 'select' || t === 'textarea' || e.target.isContentEditable; };
const overlayOpen = () => !!document.querySelector('.modal.show') || $('#symPanel').classList.contains('show') || $('#tfInput').classList.contains('show');
// 관심종목 넘기기: ↓·Space 다음, ↑·Shift+Space 이전, Home/End 처음/끝
function wlNav(dir) {
  const list = wlDisplay(viewItems()).filter(w => !w.hdr);
  if (!list.length) return toast('관심종목이 비어 있어요');
  const st = activeCell().st, cur = list.findIndex(w => w.market === st.market && w.symbol === st.symbol);
  const i = dir === 'first' ? 0 : dir === 'last' ? list.length - 1 : cur < 0 ? (dir > 0 ? 0 : list.length - 1) : cur + dir;
  const j = (i + list.length) % list.length; if (j === cur) return;
  const w = list[j]; changeSymbol(w.market, w.symbol);
  wlScrollTo(Math.max(0, wlView.findIndex(x => !x.hdr && x.market === w.market && x.symbol === w.symbol)));
}
// 차트 라이브러리의 방향키 동작보다 먼저 가로채기
window.addEventListener('keydown', e => {
  if (isTyping(e)) return;
  const k = e.key, stop = () => { e.preventDefault(); e.stopImmediatePropagation(); };
  if (R.on && e.shiftKey && k === 'ArrowRight') { stop(); replayStep(); return; }
  if (overlayOpen() || e.ctrlKey || e.metaKey || e.altKey) return;
  if ((k === 'ArrowDown' || k === 'ArrowUp') && !e.shiftKey) { stop(); wlNav(k === 'ArrowDown' ? 1 : -1); return; }
  if (k === ' ') { stop(); wlNav(e.shiftKey ? -1 : 1); return; }
  if (k === 'Home' || k === 'End') { stop(); wlNav(k === 'Home' ? 'first' : 'last'); return; }
  if (k === 'Tab' && cells.length > 1) { stop(); setActive((L.active + (e.shiftKey ? cells.length - 1 : 1)) % cells.length); updateMobileBar(); return; }
}, true);
let drawClip = null;
function resetChartView() {
  const ch = activeCell().chart;
  ch.setBarSpace(8); ch.scrollToRealTime();
  activeCell().applyAxis();
}
function snapshot() {
  const c = activeCell();
  try {
    const url = c.chart.getConvertPictureUrl(true, 'png', getComputedStyle(document.body).getPropertyValue('--bg').trim() || '#131722');
    const a = document.createElement('a'); a.href = url; a.download = `${c.st.symbol}_${c.st.tf}_${new Date().toISOString().slice(0, 16).replace(/[-:T]/g, '')}.png`; a.click();
    toast('차트 이미지를 저장했어요');
  } catch { toast('이미지 저장 실패'); }
}
// Ctrl+Shift+S: 차트 화면 전체(분할 포함) 캡처 → 클립보드
function captureCharts() {
  const g = $('#grid'), gr = g.getBoundingClientRect(), dpr = window.devicePixelRatio || 1;
  const bg = getComputedStyle(document.body).getPropertyValue('--bg').trim() || '#131722';
  const vis = cells.filter(c => c.el.offsetParent && c.el.getBoundingClientRect().width > 0);
  vis.forEach(c => { try { c.chart.getChartStore().setCrosshair({ x: -9999, y: -9999, paneId: 'candle_pane' }, { notInvalidate: false }); c.chart.getChartStore().setCrosshair(); } catch {} });
  const frame = () => new Promise(r => requestAnimationFrame(() => requestAnimationFrame(r)));
  const blob = frame().then(() => Promise.all(vis.map(c => new Promise(res => {
    const img = new Image(); img.onload = () => res({ c, img }); img.onerror = () => res(null);
    img.src = c.chart.getConvertPictureUrl(true, 'png', bg);
  })))).then(list => new Promise(res => {
    const cv = document.createElement('canvas'); cv.width = Math.round(gr.width * dpr); cv.height = Math.round(gr.height * dpr);
    const ctx = cv.getContext('2d'); ctx.fillStyle = bg; ctx.fillRect(0, 0, cv.width, cv.height);
    for (const it of list) { if (!it) continue; const r = it.c.cv.getBoundingClientRect(); ctx.drawImage(it.img, (r.left - gr.left) * dpr, (r.top - gr.top) * dpr, r.width * dpr, r.height * dpr); }
    cv.toBlob(res, 'image/png');
  }));
  const save = () => blob.then(b => { const a = document.createElement('a'); a.href = URL.createObjectURL(b); a.download = `chart_${new Date().toISOString().slice(0, 16).replace(/[-:T]/g, '')}.png`; a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 5000); toast('차트 캡처 저장됨'); });
  try {
    if (!navigator.clipboard || !window.ClipboardItem) throw 0;
    navigator.clipboard.write([new ClipboardItem({ 'image/png': blob })]).then(() => toast('차트 캡처 복사됨 📋'), save);
  } catch { save(); }
}
function toggleMaximize() {
  if (cells.length < 2) return;
  const g = $('#grid'); g.classList.toggle('max');
  updateMobileBar();
  setTimeout(() => cells.forEach(c => { c.chart.resize(); c.fitPanes(); }), 30);
}
// Alt 단축키는 캡처 단계에서 먼저 처리 — 캡처 확장 프로그램 등이 같은 키를 가로채지 않게
window.addEventListener('keydown', e => {
  if (!(e.altKey || ((e.ctrlKey || e.metaKey) && e.shiftKey && e.code === 'KeyS')) || isTyping(e) || e.key === 'Alt') return;
  e.stopPropagation(); onKey(e);
}, true);
document.addEventListener('keydown', onKey);
function onKey(e) {
  if (isTyping(e)) return;
  const code = e.code, k = e.key, ctrl = e.ctrlKey || e.metaKey, pd = () => e.preventDefault();
  if (k === 'Escape') {
    cancelDrawing(); endPick(); closeMenus(); hideDrawBar(); document.querySelectorAll('.modal').forEach(m => m.classList.remove('show'));
    if ($('#grid').classList.contains('max')) toggleMaximize();
    return;
  }
  if (overlayOpen()) return;
  if (ctrl && !e.altKey && code === 'KeyZ') { pd(); e.shiftKey ? redoDraw() : undoDraw(); return; }
  if (ctrl && !e.altKey && code === 'KeyY') { pd(); redoDraw(); return; }
  if (ctrl && !e.altKey && code === 'KeyC' && sel) {
    const o = selOverlay(); if (!o) return; pd();
    drawClip = { name: o.name, st: o.extendData?.st, points: o.points.map(p => ({ timestamp: p.timestamp, value: p.value })) };
    toast('작도 복사됨'); return;
  }
  if (ctrl && !e.altKey && code === 'KeyV' && drawClip) {
    pd(); const c = activeCell(), shift = 3 * c.ms;
    c.createDrawing(drawClip.name, { st: drawClip.st, opts: { points: drawClip.points.map(p => ({ timestamp: p.timestamp + shift, value: p.value })), onDrawEnd: null } });
    c.saveDrawings(); return;
  }
  if (ctrl && e.altKey && code === 'KeyH') { pd(); toggleHide(); return; }
  if (ctrl && e.shiftKey && !e.altKey && code === 'KeyS') { pd(); captureCharts(); return; }
  if (ctrl && !e.shiftKey && !e.altKey && code === 'KeyD') {
    pd(); const st = activeCell().st, l = editList();
    if (l.items.some(w => w.market === st.market && w.symbol === st.symbol)) toast(`이미 ${l.name}에 있어요`, 1200);
    else { toggleWatch(st.market, st.symbol); toast(`${l.name}에 추가 ★`, 1200); }
    return;
  }
  if (e.altKey && !ctrl) {
    if (e.shiftKey && ALT_SHIFT_KEYS[code]) { pd(); startTool(ALT_SHIFT_KEYS[code]); return; }
    if (!e.shiftKey && ALT_KEYS[code]) { pd(); startTool(ALT_KEYS[code]); return; }
    if (e.shiftKey) return;
    const act = {
      KeyA: () => openAlertModal(),
      KeyW: () => { const st = activeCell().st; if (editList().items.some(w => w.market === st.market && w.symbol === st.symbol)) toast('이미 관심종목에 있어요'); else { toggleWatch(st.market, st.symbol); toast('관심종목에 추가 ★'); } },
      KeyR: resetChartView,
      KeyI: () => setVal('invert', !L.settings.invert),
      KeyL: () => setVal('scale', L.settings.scale === 'logarithm' ? 'normal' : 'logarithm'),
      KeyP: () => setVal('scale', L.settings.scale === 'percentage' ? 'normal' : 'percentage'),
      KeyS: snapshot,
      Enter: toggleMaximize
    }[code];
    if (act) { pd(); act(); }
    return;
  }
  if (ctrl) return;
  if ((k === 'Delete' || k === 'Backspace') && sel) { pd(); deleteSelected(); return; }
  if (k === '/') { pd(); openIndModal(); return; }
  if (/^[0-9]$/.test(k) || k === ',') { pd(); openTfInput(k === ',' ? '' : k); return; }
  if (/^[a-zA-Z]$/.test(k)) { pd(); openSymPanel(k.toUpperCase()); }
}
// 숫자를 누르면 타임프레임 입력 (트뷰처럼): 5 → 5분, 60 → 1시간, 4h, 1d, 1w, 1M
function parseTf(txt) {
  const m = String(txt).trim().match(/^(\d+)\s*([smhdwSMHDW]?)$/) || String(txt).trim().match(/^()([DWM])$/i);
  if (!m) return null;
  const n = m[1] === '' ? 1 : +m[1], u = m[2];
  if (!u || u === 'm') { if (n % 1440 === 0) return n / 1440 + 'd'; if (n % 60 === 0) return n / 60 + 'h'; return n + 'm'; }
  if (u === 'h' || u === 'H') return n + 'h';
  if (u === 'd' || u === 'D') return n + 'd';
  if (u === 'w' || u === 'W') return n + 'w';
  if (u === 'M') return n + 'M';
  return null;
}
function openTfInput(first) {
  const m = $('#tfInput'), box = $('#tfInputBox');
  closeMenus(); m.classList.add('show');
  m.style.left = Math.round(innerWidth / 2 - m.offsetWidth / 2) + 'px'; m.style.top = Math.round(innerHeight * 0.28) + 'px';
  box.value = first; box.focus();
}
$('#tfInput').addEventListener('click', e => e.stopPropagation());
$('#tfInputBox').addEventListener('keydown', e => {
  if (e.key === 'Escape') { closeMenus(); return; }
  if (e.key !== 'Enter') return;
  const tf = parseTf(e.target.value); closeMenus();
  if (tf && TFS[tf]) changeTf(tf); else toast('지원하지 않는 타임프레임이에요 (' + TF_SHOW.join(', ') + ')', 3500);
});

// ───────── 지표 설정 창 ─────────
let indSel = null;
function openIndModal() {
  closeMenus();
  const st = activeCell().st;
  if (!indSel) indSel = st.sub.find(n => LEVEL_DEF[n]) || st.main[0] || st.sub[0] || null;
  renderIndList(); renderIndEdit();
  $('#indModal').classList.add('show');
}
function renderIndList() {
  const st = activeCell().st;
  const item = (n, on) => `<div class="it ${indSel === n ? 'sel' : ''}" data-n="${n}"><input type="checkbox" data-tg="${n}" ${on ? 'checked' : ''}><span>${n}</span><span class="m">${IND_NAMES[n] && IND_NAMES[n] !== n ? IND_NAMES[n] : ''}</span></div>`;
  $('#indList').innerHTML = (cells.length > 1 ? `<div class="t" style="color:var(--accent)">선택한 차트 (${activeCell().idx + 1}번)에 적용</div>` : '') +
    `<div class="t">메인 차트</div>${MAIN_INDS.map(n => item(n, st.main.includes(n))).join('')}
    <div class="t">보조 지표</div>${SUB_INDS.map(n => item(n, st.sub.includes(n))).join('')}`;
}
// 꺼진 지표 설정 보기용: 숨은 작은 차트에 잠깐 만들어서 파라미터·선 정보 읽기
let protoChart = null;
function protoInd(cell, n) {
  try {
    if (!protoChart) { const d = document.createElement('div'); d.style.cssText = 'position:fixed;left:-9999px;top:0;width:200px;height:200px'; document.body.appendChild(d); protoChart = klinecharts.init(d); }
    protoChart.removeIndicator({ name: n });
    protoChart.createIndicator({ ...cell.indOpts(n), ...(MAIN_INDS.includes(n) ? { paneId: 'candle_pane' } : {}) }, MAIN_INDS.includes(n));
    const ind = protoChart.getIndicators({ name: n })[0];
    const out = ind && { calcParams: (ind.calcParams || []).slice(), figures: (ind.figures || []).slice() };
    protoChart.removeIndicator({ name: n });
    return out;
  } catch { return null; }
}
const indOf = (cell, n) => n && (cell.chart.getIndicators({ name: n })[0] || protoInd(cell, n));
function renderIndEdit() {
  const cell = activeCell(), box = $('#indEdit'), n = indSel;
  const ind = indOf(cell, n);
  if (!ind) { box.innerHTML = ""; return; }
  const params = (ind.calcParams || []).slice();
  if (n === 'BGM') while (params.length < 4) params.push([1, 1, 0, 1][params.length]); // 예전에 저장된 설정엔 '신호 표시' 칸이 없음
  const lineFigs = (ind.figures || []).filter(f => f.type === 'line');
  const base = cell.chart.getStyles().indicator.lines;
  const cur = cell.st.indStyles[n] || [];
  const pn = PARAM_NAMES[n] || [];
  const isSub = !MAIN_INDS.includes(n);
  const lv = cell.levelsOf(n);
  box.innerHTML = `<h4>${n} <span class="m">${IND_NAMES[n] || ''}</span></h4>
    ${params.length ? `<div class="sec">파라미터${pn.length && !PARAM_BOOL[n] ? ' (' + pn.join(' / ') + ')' : ''}</div><div class="prm">${params.map((p, i) => (PARAM_BOOL[n] || []).includes(i)
      ? `<label class="pb"><input type="checkbox" data-pi="${i}" ${+p >= 1 ? 'checked' : ''}> ${esc(pn[i] || '')}</label>`
      : `${PARAM_BOOL[n] && pn[i] ? `<span class="m">${esc(pn[i])}</span>` : ''}<input type="number" min="0" step="any" data-pi="${i}" value="${p}" title="${pn[i] || ''}">`).join('')}
      ${VAR_PARAMS.includes(n) ? `<button id="pAdd" title="기간 추가">＋</button><button id="pDel" title="마지막 기간 삭제">－</button>` : ''}</div>` : ''}
    ${lineFigs.length ? `<div class="sec">선 스타일</div>${lineFigs.map((f, i) => {
      const s = { ...base[i % base.length], ...((IND_LINE_DEF[n] || [])[i] || {}), ...(cur[i] || {}) };
      return `<div class="ln"><label style="display:flex;gap:6px;align-items:center;flex:1"><input type="checkbox" data-lh="${i}" ${s.hide ? '' : 'checked'}><span>${esc((f.title || f.key).replace(/[:：]\s*$/, ''))}</span></label>
        <input type="color" data-lc="${i}" value="${s.color.startsWith('#') ? s.color.slice(0, 7) : '#2962ff'}">
        <select data-lw="${i}">${[1, 2, 3, 4].map(w => `<option value="${w}" ${+s.size === w ? 'selected' : ''}>${w}px</option>`).join('')}</select>
        <select data-ls="${i}">${[['solid', '실선'], ['dashed', '파선'], ['dotted', '점선']].map(([v, t]) => `<option value="${v}" ${(s.line || (s.style === 'dashed' ? ((s.dashedValue || [])[0] <= 2 ? 'dotted' : 'dashed') : 'solid')) === v ? 'selected' : ''}>${t}</option>`).join('')}</select></div>`;
    }).join('')}` : ''}
    ${n === 'ICHI' ? `<div class="sec">구름</div><label class="pb"><input type="checkbox" id="ichiCloud" ${cell.st.ichiCloud !== false ? 'checked' : ''}> 구름 색칠</label>` : ''}
    ${isSub ? `<div class="sec">기준선 (상단·중단·하단)</div>
      <div class="lvrow"><label style="display:flex;gap:4px;align-items:center"><input type="checkbox" id="lvShow" ${lv.show ? 'checked' : ''}> 표시</label>
        ${lv.vals.map((v, i) => `<input type="number" step="any" data-lv="${i}" value="${v}">`).join('')}
        <button id="lvAdd" title="선 추가">＋</button>${lv.vals.length ? '<button id="lvDel" title="마지막 선 삭제">－</button>' : ''}</div>
      <div class="lvrow" style="margin-top:8px"><input type="color" id="lvColor" value="${lv.color}">
        <label style="display:flex;gap:4px;align-items:center"><input type="checkbox" id="lvDash" ${lv.dashed ? 'checked' : ''}> 점선</label>
        <label style="display:flex;gap:4px;align-items:center"><input type="checkbox" id="lvFill" ${lv.fill ? 'checked' : ''}> 사이 배경 채우기</label></div>` : ''}
    <div class="sec"></div><button id="indReset">기본값으로</button>`;
}
function editLevels(fn) {
  const cell = activeCell(), n = indSel, lv = cell.levelsOf(n);
  fn(lv); cell.st.levels[n] = lv; saveLayout(); cell.refreshIndicator(n);
}
$('#indList').addEventListener('click', e => {
  const cell = activeCell(), st = cell.st;
  const tg = e.target.closest('[data-tg]');
  if (tg) {
    const n = tg.dataset.tg, list = MAIN_INDS.includes(n) ? st.main : st.sub;
    const i = list.indexOf(n); i >= 0 ? list.splice(i, 1) : list.push(n);
    if (i < 0) indSel = n;
    saveLayout(); cell.applyIndicators(); renderIndList(); renderIndEdit();
    return;
  }
  const it = e.target.closest('[data-n]');
  if (it) {
    indSel = it.dataset.n; renderIndList(); renderIndEdit();
  }
});
$('#indEdit').addEventListener('change', e => {
  const cell = activeCell(), n = indSel, t = e.target;
  if (t.dataset.pi != null) {
    const arr = [...$('#indEdit').querySelectorAll('[data-pi]')].map(x => x.type === 'checkbox' ? (x.checked ? 1 : 0) : +x.value).filter(v => !isNaN(v) && v >= 0);
    if (arr.length) cell.st.params[n] = arr;
    saveLayout(); cell.refreshIndicator(n); renderIndEdit();
  } else if (t.id === 'ichiCloud') {
    cell.st.ichiCloud = t.checked; saveLayout(); cell.refreshIndicator(n);
  } else if (t.dataset.ls != null) {
    const i = +t.dataset.ls; cell.st.indStyles[n] = cell.st.indStyles[n] || [];
    cell.st.indStyles[n][i] = { ...(cell.st.indStyles[n][i] || {}), line: t.value };
    saveLayout(); cell.refreshIndicator(n);
  } else if (t.dataset.lh != null) {
    const i = +t.dataset.lh; cell.st.indStyles[n] = cell.st.indStyles[n] || [];
    cell.st.indStyles[n][i] = { ...(cell.st.indStyles[n][i] || {}), hide: !t.checked };
    saveLayout(); cell.refreshIndicator(n);
  } else if (t.dataset.lw != null) {
    const i = +t.dataset.lw; cell.st.indStyles[n] = cell.st.indStyles[n] || [];
    cell.st.indStyles[n][i] = { ...(cell.st.indStyles[n][i] || {}), size: +t.value };
    saveLayout(); cell.refreshIndicator(n);
  } else if (t.dataset.lv != null) {
    editLevels(lv => { lv.vals = [...$('#indEdit').querySelectorAll('[data-lv]')].map(x => +x.value).filter(v => !isNaN(v)); });
  } else if (t.id === 'lvShow') editLevels(lv => { lv.show = t.checked; });
  else if (t.id === 'lvDash') editLevels(lv => { lv.dashed = t.checked; });
  else if (t.id === 'lvFill') editLevels(lv => { lv.fill = t.checked; });
});
$('#indEdit').addEventListener('input', e => {
  const t = e.target, cell = activeCell(), n = indSel;
  if (t.id === 'lvColor') { editLevels(lv => { lv.color = t.value; }); return; }
  if (t.dataset.lc == null) return;
  const i = +t.dataset.lc; cell.st.indStyles[n] = cell.st.indStyles[n] || [];
  cell.st.indStyles[n][i] = { ...(cell.st.indStyles[n][i] || {}), color: t.value };
  saveLayout(); cell.refreshIndicator(n);
});
$('#indEdit').addEventListener('click', e => {
  const cell = activeCell(), n = indSel; if (!n) return;
  const ind = indOf(cell, n); if (!ind) return;
  const id = e.target.id;
  if (id === 'pAdd') { const p = [...ind.calcParams]; p.push(Math.round((p[p.length - 1] || 10) * 2)); cell.st.params[n] = p; }
  else if (id === 'pDel') { const p = [...ind.calcParams]; if (p.length > 1) p.pop(); cell.st.params[n] = p; }
  else if (id === 'lvAdd') { editLevels(lv => { lv.show = true; lv.vals.push(lv.vals.length ? lv.vals[lv.vals.length - 1] : 0); }); renderIndEdit(); return; }
  else if (id === 'lvDel') { editLevels(lv => { lv.vals.pop(); }); renderIndEdit(); return; }
  else if (id === 'indReset') { delete cell.st.params[n]; delete cell.st.indStyles[n]; delete cell.st.levels[n]; saveLayout(); cell.applyIndicators(); renderIndEdit(); return; }
  else return;
  saveLayout(); cell.refreshIndicator(n); renderIndEdit();
});
$('#indClose').onclick = () => $('#indModal').classList.remove('show');
$('#indModal').addEventListener('click', e => { if (e.target.id === 'indModal') $('#indModal').classList.remove('show'); });
$('#btnInd').onclick = e => { e.stopPropagation(); openIndModal(); };


// ───────── 차트 설정 창 ─────────
const STATUS_OPTS = [['auto', '자동 (4분할 이상은 마우스 올릴 때)'], ['always', '항상'], ['follow_cross', '마우스 올릴 때만'], ['none', '숨김']];
const SET_TABS = [
  { id: 'symbol', t: '종목', items: [
    { type: 'select', k: 'chartType', label: '차트 종류', opts: [['candle_solid', '캔들'], ['candle_stroke', '속 빈 캔들'], ['candle_up_stroke', '양봉만 속 빈 캔들'], ['heikin_ashi', '하이킨아시'], ['ohlc', '바 (OHLC)'], ['area', '영역']] },
    { type: 'sec', label: '캔들 색 (양봉 / 음봉)' },
    { type: 'pair', label: '몸통', k1: 'bodyUp', k2: 'bodyDown' },
    { type: 'pair', label: '테두리', k1: 'borderUp', k2: 'borderDown', chk: 'borderShow' },
    { type: 'pair', label: '꼬리', k1: 'wickUp', k2: 'wickDown', chk: 'wickShow' },
    { type: 'select', k: 'compareRule', label: '양봉·음봉 기준', opts: [['current_open', '시가 대비'], ['previous_close', '전봉 종가 대비']] },
    { type: 'buttons', items: [['preset:default', '기본 색'], ['preset:kr', '한국식 (빨강/파랑)'], ['preset:mono', '흑백']] },
    { type: 'sec', label: '표시' },
    { type: 'check', k: 'lastLine', label: '현재가 선·라벨' },
    { type: 'check', k: 'countdown', label: '봉 마감 카운트다운 (현재가 라벨 아래)' },
    { type: 'check', k: 'highLow', label: '화면 안 최고가·최저가 표시' }
  ] },
  { id: 'status', t: '상태 표시줄', items: [
    { type: 'select', k: 'statusOHLC', label: '시고저종 정보', opts: [['tv', '트뷰처럼 (평소 현재가, 십자선 땐 시고저종)'], ['always', '시고저종 항상'], ['none', '숨김']] },
    { type: 'select', k: 'statusInd', label: '지표 값', opts: STATUS_OPTS },
    { type: 'select', k: 'legendFold', label: '▾ 버튼으로 접을 때', opts: [['ind', '지표만 접기'], ['name', '종목 이름만 남기고 모두 접기']] }
  ] },
  { id: 'scale', t: '스케일', items: [
    { type: 'select', k: 'axisPos', label: '가격 축 위치', opts: [['right', '오른쪽'], ['left', '왼쪽']] },
    { type: 'select', k: 'scale', label: '가격 스케일', opts: [['normal', '일반'], ['logarithm', '로그'], ['percentage', '퍼센트 (%)']] },
    { type: 'check', k: 'invert', label: '가격 축 뒤집기' },
    { type: 'check', k: 'countdown', label: '봉 마감 카운트다운' }
  ] },
  { id: 'look', t: '모양', items: [
    { type: 'select', k: 'theme', label: '테마', opts: [['dark', '다크'], ['light', '라이트']] },
    { type: 'color', k: 'bg', label: '배경색', reset: true },
    { type: 'check', k: 'gridV', label: '세로 그리드' },
    { type: 'check', k: 'gridH', label: '가로 그리드' },
    { type: 'color', k: 'gridColor', label: '그리드 색', reset: true },
    { type: 'color', k: 'crossColor', label: '십자선 색', reset: true },
    { type: 'select', k: 'textSize', label: '축 글자 크기', opts: [[10, '10'], [11, '11'], [12, '12'], [13, '13'], [14, '14']] },
    { type: 'color', k: 'textColor', label: '축 글자 색', reset: true }
  ] },
  { id: 'data', t: '앱·백업', items: [{ type: 'custom', render: () => dataTabHTML() }] }
];
let setTab = 'symbol';
function openSetModal() { closeMenus(); renderSetModal(); $('#setModal').classList.add('show'); }
function defColor(k) {
  const dark = L.settings.theme !== 'light';
  return { bg: dark ? '#131722' : '#ffffff', gridColor: dark ? '#292c38' : '#ececec', crossColor: dark ? '#758696' : '#9598a1', textColor: dark ? '#d1d4dc' : '#131722' }[k] || '#888888';
}
function renderSetModal() {
  const s = L.settings, tab = SET_TABS.find(t => t.id === setTab);
  $('#setTabs').innerHTML = SET_TABS.map(t => `<div class="it ${t.id === setTab ? 'sel' : ''}" data-tab="${t.id}">${t.t}</div>`).join('');
  $('#setBody').innerHTML = tab.items.map(it => {
    switch (it.type) {
      case 'sec': return `<div class="sec">${it.label}</div>`;
      case 'select': return `<label class="srow"><span>${it.label}</span><select data-k="${it.k}">${it.opts.map(([v, l]) => `<option value="${v}" ${String(s[it.k]) === String(v) ? 'selected' : ''}>${l}</option>`).join('')}</select></label>`;
      case 'check': return `<label class="srow"><span>${it.label}</span><input type="checkbox" data-k="${it.k}" ${s[it.k] ? 'checked' : ''}></label>`;
      case 'color': return `<label class="srow"><span>${it.label}</span><span><input type="color" data-k="${it.k}" value="${(s[it.k] || defColor(it.k)).slice(0, 7)}">${it.reset ? ` <button data-reset="${it.k}" title="기본값">↺</button>` : ''}</span></label>`;
      case 'pair': return `<div class="srow"><span>${it.chk ? `<input type="checkbox" data-k="${it.chk}" ${s[it.chk] ? 'checked' : ''}> ` : ''}${it.label}</span><span><input type="color" data-k="${it.k1}" value="${s[it.k1]}"> <input type="color" data-k="${it.k2}" value="${s[it.k2]}"></span></div>`;
      case 'buttons': return `<div class="srow btns">${it.items.map(([a, l]) => `<button data-act="${a}">${l}</button>`).join('')}</div>`;
      case 'custom': return it.render();
    }
    return '';
  }).join('');
  if (setTab === 'data') bindDataTab();
}
function setVal(k, v) { if (k === 'chartType') return setChartType(v); L.settings[k] = v; applySettings(); }
function setChartType(v) {
  cells.forEach(c => { if (!c.st.chartType) c.st.chartType = L.settings.chartType; });
  const targets = L.sync.ctype !== false ? cells : [activeCell()];
  targets.forEach(c => { c.st.chartType = v; c.applyStyles(); });
  if (L.sync.ctype !== false) L.settings.chartType = v;
  saveLayout(); updateTypeBtn();
}
$('#setTabs').addEventListener('click', e => { const t = e.target.closest('[data-tab]'); if (t) { setTab = t.dataset.tab; renderSetModal(); } });
$('#setBody').addEventListener('change', e => {
  const t = e.target, k = t.dataset.k; if (!k) return;
  if (t.type === 'checkbox') setVal(k, t.checked);
  else if (t.tagName === 'SELECT') setVal(k, k === 'textSize' ? +t.value : t.value);
  if (k === 'theme') { L.settings.bg = ''; L.settings.gridColor = ''; L.settings.crossColor = ''; L.settings.textColor = ''; applySettings(); cells.forEach(c => c.applyIndicators()); renderSetModal(); }
});
$('#setBody').addEventListener('input', e => { const t = e.target, k = t.dataset.k; if (k && t.type === 'color') setVal(k, t.value); });
$('#setBody').addEventListener('click', e => {
  const r = e.target.closest('[data-reset]');
  if (r) { setVal(r.dataset.reset, ''); renderSetModal(); return; }
  const a = e.target.closest('[data-act]'); if (!a) return;
  const P = { default: ['#26a69a', '#ef5350'], kr: ['#f23645', '#2962ff'], mono: [L.settings.theme === 'light' ? '#ffffff' : '#d1d4dc', L.settings.theme === 'light' ? '#131722' : '#5d606b'] };
  const pr = a.dataset.act.split(':')[1];
  if (P[pr]) {
    const [u, d] = P[pr];
    Object.assign(L.settings, { bodyUp: u, bodyDown: d, borderUp: pr === 'mono' ? '#787b86' : u, borderDown: pr === 'mono' ? '#787b86' : d, wickUp: pr === 'mono' ? '#787b86' : u, wickDown: pr === 'mono' ? '#787b86' : d });
    applySettings(); renderSetModal();
  }
});
$('#setReset').onclick = () => {
  if (!confirm('차트 설정을 기본값으로 되돌릴까요? (작도·지표는 그대로)')) return;
  L.settings = clone(DEF_SETTINGS); applySettings(); cells.forEach(c => c.applyIndicators()); renderSetModal();
};
$('#setClose').onclick = () => $('#setModal').classList.remove('show');
$('#setModal').addEventListener('click', e => { if (e.target.id === 'setModal') $('#setModal').classList.remove('show'); });

function applySettings() {
  const s = L.settings;
  document.body.classList.toggle('light', s.theme === 'light');
  { const tc = document.querySelector('meta[name="theme-color"]'); if (tc) tc.content = document.body.classList.contains('light') ? '#ffffff' : '#131722'; } // 앱 창 맨 위 제목줄 색
  document.documentElement.style.setProperty('--up', s.bodyUp);
  document.documentElement.style.setProperty('--down', s.bodyDown);
  cells.forEach(c => c.applyStyles());
  updateTypeBtn();
  saveLayout();
}

// 차트 종류 빠른 선택 (상단)
const TYPE_ICON = {
  candle_solid: '<svg viewBox="0 0 24 24"><path d="M7 3v4M7 15v5M17 6v3M17 17v3"/><rect x="5" y="7" width="4" height="8" fill="currentColor"/><rect x="15" y="9" width="4" height="8"/></svg>',
  candle_stroke: '<svg viewBox="0 0 24 24"><path d="M7 3v4M7 15v5M17 6v3M17 17v3"/><rect x="5" y="7" width="4" height="8"/><rect x="15" y="9" width="4" height="8"/></svg>',
  candle_up_stroke: '<svg viewBox="0 0 24 24"><path d="M7 3v4M7 15v5M17 6v3M17 17v3"/><rect x="5" y="7" width="4" height="8"/><rect x="15" y="9" width="4" height="8" fill="currentColor"/></svg>',
  heikin_ashi: '<svg viewBox="0 0 24 24"><path d="M7 5v14M17 4v15"/><rect x="5" y="8" width="4" height="7" fill="currentColor"/><rect x="15" y="6" width="4" height="9" fill="currentColor"/><path d="M11 12h2" stroke-dasharray="1 1"/></svg>',
  ohlc: '<svg viewBox="0 0 24 24"><path d="M8 4v16M5 8h3M8 16h3M16 6v14M13 9h3M16 17h3"/></svg>',
  area: '<svg viewBox="0 0 24 24"><path d="M3 17l5-6 4 3 6-8 3 3v11H3z" fill="currentColor" opacity=".35"/><path d="M3 17l5-6 4 3 6-8 3 3"/></svg>'
};
// 차트 종류: ☆ 누른 것만 위쪽 바에 따로 (트뷰 즐겨찾기처럼)
const typeFavs = () => LS.get('typeFav', []);
function renderTypeMenu() {
  const opts = SET_TABS[0].items[0].opts, fav = typeFavs();
  $('#typeMenu').innerHTML = `<div class="t">차트 종류 <span class="m">☆ = 위쪽 바에 고정</span></div>` + opts.map(([v, l]) => `<div class="row ${activeCell().ctype() === v ? 'cur' : ''}" data-type="${v}"><span class="fi">${TYPE_ICON[v]}</span><span style="flex:1">${l}</span><button class="tfav ${fav.includes(v) ? 'on' : ''}" data-fav="${v}" title="위쪽 바에 고정">${fav.includes(v) ? '★' : '☆'}</button></div>`).join('');
}
$('#typeMenu').addEventListener('click', e => {
  const f = e.target.closest('[data-fav]');
  if (f) { e.stopPropagation(); const v = f.dataset.fav, fav = typeFavs(), i = fav.indexOf(v); i >= 0 ? fav.splice(i, 1) : fav.push(v); LS.set('typeFav', fav); renderTypeMenu(); updateTypeBtn(); return; }
  const r = e.target.closest('[data-type]'); if (!r) return; setVal('chartType', r.dataset.type); updateTypeBtn(); closeMenus();
});
function updateTypeBtn() {
  $('#btnType').innerHTML = TYPE_ICON[activeCell().ctype()] || TYPE_ICON.candle_solid;
  const opts = SET_TABS[0].items[0].opts, fav = opts.filter(([v]) => typeFavs().includes(v));
  $('#typeFavs').innerHTML = fav.map(([v, l]) => `<button data-ft="${v}" class="${activeCell().ctype() === v ? 'on' : ''}" title="${esc(l)}">${TYPE_ICON[v]}</button>`).join('');
}
$('#typeFavs').addEventListener('click', e => { const b = e.target.closest('[data-ft]'); if (b) { setVal('chartType', b.dataset.ft); updateTypeBtn(); } });

// ───────── 앱 설치 · 백업 ─────────
let installEvt = null;
window.addEventListener('beforeinstallprompt', e => { e.preventDefault(); installEvt = e; });
if ('serviceWorker' in navigator && location.protocol.startsWith('http')) navigator.serviceWorker.register('sw.js').catch(() => {});
const isStandalone = () => matchMedia('(display-mode: standalone)').matches || navigator.standalone === true;
function installGuide() {
  const ua = navigator.userAgent;
  if (isStandalone()) return '지금 앱으로 실행 중이에요.';
  if (location.protocol === 'file:') return '파일로 열었을 때는 설치할 수 없어요. 웹 주소(깃허브 페이지)로 열면 설치할 수 있어요.';
  if (/iPhone|iPad|iPod/.test(ua) || (/Macintosh/.test(ua) && navigator.maxTouchPoints > 1)) return '사파리 아래쪽 <b>공유 버튼(□↑)</b> → <b>홈 화면에 추가</b>를 누르세요.';
  if (/Android/.test(ua)) return '크롬 오른쪽 위 <b>⋮ 메뉴</b> → <b>앱 설치</b> (또는 홈 화면에 추가)를 누르세요.';
  return '크롬/엣지 주소창 오른쪽의 <b>설치 아이콘(⊕)</b>을 누르거나, 아래 버튼을 누르세요.';
}
function dataTabHTML() {
  const m = Sync.meta(), on = !!Sync.token();
  return `<div class="sec">기기 동기화 (깃허브)</div>
    <p class="note">${on ? `연결됨 · 마지막 동기화 <b>${m.lastSyncAt ? new Date(m.lastSyncAt).toLocaleString('ko-KR', { hour12: false }) : '-'}</b><br>설정·지표·작도·레이아웃·관심종목이 바뀌면 몇 초 안에 자동으로 올라가고, 다른 기기에서 앱을 열면 자동으로 받아와요.` :
      `깃허브 토큰(gist 권한)을 넣으면 태블릿·폰·PC가 같은 설정과 작도를 써요. 기기마다 한 번씩만 넣으면 돼요.`}</p>
    ${on ? `<div class="srow btns"><button id="syncNow">🔄 지금 동기화</button><button id="syncOff">연결 해제</button></div>` :
      `<div class="srow"><input type="password" id="syncToken" placeholder="ghp_로 시작하는 토큰 붙여넣기" style="flex:1" autocomplete="off"><button id="syncOn">연결</button></div>`}
    <p class="note" id="syncMsg">${Sync.lastError ? '⚠ ' + esc(Sync.lastError) : ''}</p>
    <div class="sec">앱으로 설치</div>
    <p class="note">${installGuide()}</p>
    <div class="srow btns"><button id="btnInstall" ${installEvt ? '' : 'disabled'}>📲 앱 설치</button></div>
    <div class="sec">백업 (기기끼리 옮기기)</div>
    <p class="note">레이아웃·작도·지표·관심종목은 기기마다 따로 저장돼요. 내보낸 파일을 다른 기기에서 가져오면 똑같이 옮겨져요.</p>
    <div class="srow btns"><button id="btnExport">⬇ 내보내기</button><button id="btnImport">⬆ 가져오기</button><input type="file" id="importFile" accept=".json,application/json" hidden></div>`;
}
const BACKUP_KEY = /^(layouts|curLayout|layout:|draw:|watchlist|wlSort$|toolStyle:|tpl:|groupCur|alerts$|typeFav$|drawFav$)/;
function bindDataTab() {
  if ($('#syncOn')) $('#syncOn').onclick = async () => {
    const t = $('#syncToken').value.trim(); if (!t) return;
    $('#syncMsg').textContent = '연결 중…';
    try { await Sync.connect(t); renderSetModal(); toast('동기화 연결됨'); }
    catch (e) { $('#syncMsg').textContent = '⚠ ' + e.message; }
  };
  if ($('#syncNow')) $('#syncNow').onclick = async () => { $('#syncMsg').textContent = '동기화 중…'; await Sync.sync(true); renderSetModal(); };
  if ($('#syncOff')) $('#syncOff').onclick = () => { if (confirm('이 기기의 동기화를 끌까요? (저장된 데이터는 그대로)')) { Sync.disconnect(); renderSetModal(); } };
  $('#btnInstall').onclick = async () => { if (!installEvt) return; installEvt.prompt(); await installEvt.userChoice; installEvt = null; renderSetModal(); };
  $('#btnExport').onclick = () => {
    saveLayout();
    const data = {};
    for (let i = 0; i < localStorage.length; i++) { const k = localStorage.key(i); if (BACKUP_KEY.test(k)) data[k] = localStorage.getItem(k); }
    const blob = new Blob([JSON.stringify({ app: 'my-chart', v: 4, at: new Date().toISOString(), data }, null, 1)], { type: 'application/json' });
    const a = document.createElement('a');
    a.href = URL.createObjectURL(blob);
    a.download = `chart-backup-${new Date().toISOString().slice(0, 10)}.json`;
    document.body.appendChild(a); a.click(); a.remove();
    setTimeout(() => URL.revokeObjectURL(a.href), 5000);
  };
  $('#btnImport').onclick = () => $('#importFile').click();
  $('#importFile').onchange = async e => {
    const f = e.target.files[0]; if (!f) return;
    try {
      const j = JSON.parse(await f.text());
      if (!j || j.app !== 'my-chart' || !j.data) throw new Error();
      if (!confirm('이 기기의 레이아웃·작도를 백업 파일 내용으로 바꿀까요?')) return;
      const del = [];
      for (let i = 0; i < localStorage.length; i++) { const k = localStorage.key(i); if (BACKUP_KEY.test(k)) del.push(k); }
      del.forEach(k => localStorage.removeItem(k));
      Object.entries(j.data).forEach(([k, v]) => { if (BACKUP_KEY.test(k)) localStorage.setItem(k, v); });
      location.reload();
    } catch { toast('백업 파일이 아니에요'); }
  };
}

// ───────── 화면 분할 메뉴 ─────────
function renderGridMenu() {
  $('#gridMenu').innerHTML = `<div class="t">화면 분할</div>
    <div class="gridpick">${Object.keys(GRIDS).map(g => `<button data-g="${g}" class="${L.grid === g ? 'on' : ''}">${GRID_LABEL[g]}</button>`).join('')}</div>
    <div class="t">동기화 (분할 화면끼리)</div>
    <label>종목 같이 바꾸기 <input type="checkbox" data-sync="symbol" ${L.sync.symbol ? 'checked' : ''}></label>
    <label>타임프레임 같이 바꾸기 <input type="checkbox" data-sync="tf" ${L.sync.tf ? 'checked' : ''}></label>
    <label>십자선 같이 움직이기 <input type="checkbox" data-sync="crosshair" ${L.sync.crosshair ? 'checked' : ''}></label>
    <label>차트 종류 같이 바꾸기 <input type="checkbox" data-sync="ctype" ${L.sync.ctype !== false ? 'checked' : ''}></label>
    <label>시간(스크롤) 같이 움직이기 <input type="checkbox" data-sync="time" ${L.sync.time ? 'checked' : ''}></label>`;
}
$('#gridMenu').addEventListener('click', e => {
  const g = e.target.closest('[data-g]');
  if (g) { L.grid = g.dataset.g; saveLayout(); buildGrid(); renderGridMenu(); }
});
$('#gridMenu').addEventListener('change', e => {
  const k = e.target.dataset.sync; if (!k) return;
  L.sync[k] = e.target.checked; saveLayout();
});

// ───────── 레이아웃 메뉴 ─────────
function renderLayMenu() {
  $('#layMenu').innerHTML = `<div class="t">저장된 레이아웃</div>` +
    layouts.map(l => `<div class="row ${l.id === curLayout ? 'cur' : ''}" data-lid="${l.id}"><span>${l.id === curLayout ? '● ' : ''}${esc(l.name)}</span></div>`).join('') +
    `<div class="hr"></div>
     <div class="row" data-act="new">＋ 새 레이아웃</div>
     <div class="row" data-act="dup">⧉ 현재 레이아웃 복제 (작도 포함)</div>
     <div class="row" data-act="ren">✎ 이름 바꾸기</div>
     <div class="row" data-act="del" style="color:var(--down)">🗑 이 레이아웃 삭제</div>
     <div class="t">분할·종목·타임프레임·지표·색상·작도가 레이아웃마다 따로 자동 저장돼요</div>`;
}
function updateLayBtn() { $('#btnLayout').textContent = '▦ ' + layoutName(); }
function saveLayouts() { LS.set('layouts', layouts); LS.set('curLayout', curLayout); }
function loadLayout(id) {
  if (R.on) { replayPause(); R.on = false; R.id++; $('#replayBar').classList.remove('show'); $('#rpBadge').style.display = 'none'; $('#btnReplay').classList.remove('on'); }
  curLayout = id; saveLayouts();
  L = readLayout(id);
  updateLayBtn();
  document.body.classList.toggle('light', L.settings.theme === 'light');
  { const tc = document.querySelector('meta[name="theme-color"]'); if (tc) tc.content = document.body.classList.contains('light') ? '#ffffff' : '#131722'; } // 앱 창 맨 위 제목줄 색
  document.documentElement.style.setProperty('--up', L.settings.bodyUp);
  document.documentElement.style.setProperty('--down', L.settings.bodyDown);
  applyWl();
  buildGrid();
  applyMagnet();
  applyLockUI();
  updateTypeBtn();
}
function switchLayout(id) {
  if (id === curLayout) return;
  saveLayout();
  loadLayout(id);
  toast(`"${layoutName()}" 레이아웃`);
}
function copyDrawings(fromId, toId) {
  const pre = 'draw:' + fromId + ':', keys = [];
  for (let i = 0; i < localStorage.length; i++) { const k = localStorage.key(i); if (k.startsWith(pre)) keys.push(k); }
  keys.forEach(k => localStorage.setItem('draw:' + toId + ':' + k.slice(pre.length), localStorage.getItem(k)));
}
$('#layMenu').addEventListener('click', e => {
  const r = e.target.closest('[data-lid]');
  if (r) { closeMenus(); switchLayout(r.dataset.lid); return; }
  const a = e.target.closest('[data-act]'); if (!a) return;
  const act = a.dataset.act;
  closeMenus();
  if (act === 'new') {
    const name = prompt('새 레이아웃 이름', `레이아웃 ${layouts.length + 1}`); if (!name) return;
    const id = newId(), st = activeCell().st;
    LS.set('layout:' + id, { ...clone(DEF_LAYOUT), cells: [{ ...clone(DEF_CELL), market: st.market, symbol: st.symbol }], settings: clone(L.settings) });
    layouts.push({ id, name }); saveLayouts(); switchLayout(id);
  } else if (act === 'dup') {
    const name = prompt('복제할 레이아웃 이름', layoutName() + ' 복사본'); if (!name) return;
    saveLayout();
    const id = newId();
    LS.set('layout:' + id, clone(L));
    copyDrawings(curLayout, id);
    layouts.push({ id, name }); saveLayouts(); switchLayout(id);
  } else if (act === 'ren') {
    const name = prompt('레이아웃 이름', layoutName()); if (!name) return;
    layouts.find(l => l.id === curLayout).name = name; saveLayouts(); updateLayBtn();
  } else if (act === 'del') {
    if (layouts.length === 1) return toast('레이아웃이 하나뿐이라 삭제할 수 없어요');
    if (!confirm(`"${layoutName()}" 레이아웃을 삭제할까요? (작도도 함께 지워져요)`)) return;
    const old = curLayout;
    layouts = layouts.filter(l => l.id !== old);
    switchLayout(layouts[0].id);
    localStorage.removeItem('layout:' + old);
    const pre = 'draw:' + old + ':', keys = [];
    for (let i = 0; i < localStorage.length; i++) { const k = localStorage.key(i); if (k.startsWith(pre)) keys.push(k); }
    keys.forEach(k => localStorage.removeItem(k));
    saveLayouts();
  }
});

// 메뉴 열고 닫기
function closeMenus() { document.querySelectorAll('.menu').forEach(m => m.classList.remove('show')); }
function toggleMenu(menu, btn, render) {
  const show = !menu.classList.contains('show');
  closeMenus();
  if (!show) return;
  render();
  const r = btn.getBoundingClientRect();
  menu.style.top = (r.bottom + 4) + 'px';
  menu.style.left = Math.max(4, Math.min(r.left, innerWidth - 250)) + 'px';
  menu.classList.add('show');
}
$('#btnSettings').onclick = e => { e.stopPropagation(); openSetModal(); };
$('#btnType').onclick = e => { e.stopPropagation(); toggleMenu($('#typeMenu'), e.currentTarget, renderTypeMenu); };
$('#btnLayout').onclick = e => { e.stopPropagation(); toggleMenu($('#layMenu'), e.currentTarget, renderLayMenu); };
$('#btnGrid').onclick = e => { e.stopPropagation(); toggleMenu($('#gridMenu'), e.currentTarget, renderGridMenu); };
document.querySelectorAll('.menu').forEach(m => m.addEventListener('click', e => e.stopPropagation()));
document.addEventListener('click', e => { if (!e.target.closest('.menu')) closeMenus(); });
// 차트는 터치를 직접 처리해서 click이 안 생김 → 손가락이 닿는 순간 메뉴 닫기 (메뉴 여는 버튼은 제외)
document.addEventListener('pointerdown', e => {
  if (e.target.closest('.menu, #top button, #wlPick, .sheet, .modal')) return;
  closeMenus();
}, true);

// ───────── 관심종목 (여러 목록 · 바이낸스 전체 목록 · 정렬) ─────────
const wlPrices = {};
let wlSockets = [], wlSockSig = '';
const AUTO_LISTS = { 'all:futures': { name: '바이낸스 선물 전체', market: 'futures' }, 'all:hl': { name: '해외 전체', market: 'hl' } };
for (const [k, n] of HL_GROUPS) AUTO_LISTS['hl:' + k] = { name: '해외 ' + n, market: 'hl', cat: k, short: n };
AUTO_LISTS['all:spot'] = { name: '바이낸스 현물 전체 (USDT)', market: 'spot' };
let wlLists = LS.get('watchlists', []); if (!Array.isArray(wlLists)) wlLists = [];
let wlCur = LS.get('wlCur', 'main');
let wlSort = LS.get('wlSort', {}); if (!wlSort || typeof wlSort !== 'object') wlSort = {};
const autoItems = {};
function listById(id) {
  if (id === 'main') return { id, name: '관심종목', items: watchlist, editable: true };
  if (AUTO_LISTS[id]) { const a = AUTO_LISTS[id]; return { id, name: a.name, items: a.cat ? (autoItems['all:hl'] || []).filter(w => hlCatOf(w.symbol) === a.cat) : autoItems[id] || [], auto: true }; }
  const l = wlLists.find(x => x.id === id); return l ? { ...l, editable: true } : null;
}
function curList() { return listById(wlCur) || listById('main'); }
const myLists = () => [listById('main'), ...wlLists.map(l => listById(l.id))];
// 자동 목록을 보고 있을 땐 마지막으로 넣었던 목록에 추가 (Alt+W·검색 ☆ 포함)
function editList() { const l = curList(); return l.editable ? l : (listById(LS.get('wlTarget', 'main')) || listById('main')); }
function saveList(l) {
  if (l.id === 'main') { watchlist = l.items; LS.set('watchlist', watchlist); }
  else { const x = wlLists.find(y => y.id === l.id); if (x) { x.items = l.items; LS.set('watchlists', wlLists); } }
}
function setWlCur(id) {
  wlCur = id; LS.set('wlCur', id);
  if (AUTO_LISTS[id]) loadAutoList(id);
  renderWatchlist(); connectWatchlist(); $('#wl').scrollTop = 0;
}
// 바이낸스 전체: 지금 거래 중인 USDT 종목 (24시간 시세에서 최근 하루 안에 거래된 것만)
async function loadAutoList(id, force) {
  if (AUTO_LISTS[id].cat) { await loadAutoList('all:hl', force); if (wlCur === id) { renderWatchlist(); connectWatchlist(); } return; }
  const m = AUTO_LISTS[id].market, ck = LS.get('wlAll:' + m, null);
  if (!force && autoItems[id] && autoItems[id].length) return;
  if (!force && ck && Date.now() - ck.t < 6 * 36e5 && !MOCK) { autoItems[id] = ck.list.map(s => ({ market: m, symbol: s })); if (wlCur === id) { renderWatchlist(); connectWatchlist(); } }
  if (m === 'hl') {
    loadHlCats();
    try {
      const list = await loadTickers('hl');
      list.forEach(x => setWlPrice('hl:' + x.s, x.p, hlPrev[x.s], x.chg, hlPrev[x.s] ? +(x.p - hlPrev[x.s]).toFixed(decimalsOf(x.p)) : null, x.qv, true));
      autoItems[id] = list.map(x => ({ market: 'hl', symbol: x.s }));
      if (wlCur === id) { renderWatchlist(); connectWatchlist(); }
    } catch { if (!autoItems[id]) toast('전체 목록을 못 불러왔어요'); }
    return;
  }
  try {
    let arr;
    if (MOCK) arr = (await loadTickers(m)).map(x => ({ symbol: x.s, lastPrice: x.p, priceChangePercent: x.chg, quoteVolume: x.qv, priceChange: 0, closeTime: Date.now() }));
    else arr = await (await fetch(`${MARKETS[m].rest}/ticker/24hr`)).json();
    const now = Date.now();
    const ok = arr.filter(x => x.symbol.endsWith('USDT') && !x.symbol.includes('_') && +x.quoteVolume > 0 && (!x.closeTime || now - x.closeTime < 864e5));
    ok.sort((a, b) => b.quoteVolume - a.quoteVolume);
    ok.forEach(x => setWlPrice(m + ':' + x.symbol, x.lastPrice, null, +x.priceChangePercent, x.priceChange, +x.quoteVolume, true));
    autoItems[id] = ok.map(x => ({ market: m, symbol: x.symbol }));
    LS.set('wlAll:' + m, { t: now, list: ok.map(x => x.symbol) });
    if (wlCur === id) { renderWatchlist(); connectWatchlist(); }
  } catch { if (!autoItems[id]) toast('전체 목록을 못 불러왔어요'); }
}
const wlBase = w => w.market === 'hl' ? hlShow(w.symbol) : w.market === 'upbit' ? (w.symbol.split('-')[1] || w.symbol) : w.symbol.replace(/USDT$/, '');
const wlVolUsd = (w, p) => p && p.qv != null ? (w.market === 'upbit' ? p.qv / 1400 : p.qv) : null; // 정렬용 (원화는 대략 달러로)
function viewItems() {
  const l = curList(), s = wlSort[l.id], items = l.items.slice();
  if (!s || !s.k) return items;
  const val = w => {
    if (s.k === 'name') return wlBase(w);
    const p = wlPrices[w.market + ':' + w.symbol]; if (!p) return null;
    return s.k === 'chg' ? p.chg : s.k === 'vol' ? wlVolUsd(w, p) : +p.c;
  };
  const vals = new Map(items.map(w => [w, val(w)]));
  return items.sort((a, b) => {
    const x = vals.get(a), y = vals.get(b);
    if (x == null || y == null) return (x == null) - (y == null);
    return (typeof x === 'string' ? x.localeCompare(y) : x - y) * s.d;
  });
}
function wlCells(p, w) {
  if (!p) return { p: '-', a: '', r: '', v: '', cls: '' };
  const cls = p.chg > 0 ? 'upc' : p.chg < 0 ? 'downc' : '';
  const sg = p.chg > 0 ? '+' : '';
  return { p: p.c, a: p.amt != null ? sg + trimNum(p.amt) : '', r: sg + (+p.chg).toFixed(2) + '%', v: p.qv != null ? (w && w.market === 'upbit' ? fmtKrw(p.qv) : fmtBig(p.qv)) : '', cls };
}
let wlRowMap = new Map(), wlOrderSig = '', wlView = [], wlRange = '', wlDragEnd = 0;
const wlRowH = () => isMobile() ? 42 : 34;
// 보이는 줄만 그리기 (전체 목록 수백 개여도 화면에 보이는 30~40줄만 DOM에 둠)
// 관심종목 퀵슬롯: '전'(선물 전체) 고정 + 내 목록 첫 글자
function renderWlQuick() {
  const ids = ['all:futures', 'all:hl', ...myLists().map(l => l.id)];
  const sig = ids.map(id => id + '=' + (listById(id)?.name || '')).join('|') + '#' + wlCur;
  const q = $('#wlQuick'); if (!q || q.dataset.sig === sig) return; q.dataset.sig = sig;
  q.innerHTML = ids.map(id => { const l = listById(id); if (!l) return ''; const ch = id === 'all:futures' ? '전' : id === 'all:hl' ? '해' : ([...(l.name || '?').trim()][0] || '?');
    return `<button data-q="${esc(id)}" class="${id === wlCur || (id === 'all:hl' && AUTO_LISTS[wlCur] && AUTO_LISTS[wlCur].cat) ? 'on' : ''}" title="${esc(l.name)}">${esc(ch)}</button>`; }).join('');
  const on = q.querySelector('.on'); if (on) on.scrollIntoView({ block: 'nearest', inline: 'nearest' });
}
$('#wlQuick').addEventListener('click', e => { const b = e.target.closest('[data-q]'); if (!b) return; e.stopPropagation(); if (b.dataset.q !== wlCur) setWlCur(b.dataset.q); });
function wlDisplay(items) {
  if (curList().id !== 'all:hl') return items;
  const g = {}; for (const w of items) (g[hlCatOf(w.symbol)] = g[hlCatOf(w.symbol)] || []).push(w);
  const out = [];
  for (const [k, name] of HL_GROUPS) { const arr = g[k]; if (!arr) continue; out.push({ hdr: k, name, n: arr.length }); if (!hlFold[k]) out.push(...arr); }
  return out;
}
function renderWatchlist() {
  const l = curList(), s = wlSort[l.id] || {};
  wlView = wlDisplay(viewItems());
  $('#wlPick').innerHTML = `${esc(l.name)} <span class="m">${l.items.length}</span> ▾`;
  renderWlQuick();
  $('#wlAdd').style.display = l.auto ? 'none' : '';
  const hd = (k, t) => `<span data-sort="${k}" class="${s.k === k ? 'on' : ''}">${t}${s.k === k ? (s.d > 0 ? ' ▲' : ' ▼') : ''}</span>`;
  $('#wl').innerHTML = wlView.length
    ? `<div class="wl-head">${hd('name', '종목')}${hd('price', '현재가')}<span class="a">등락</span>${hd('chg', '등락률')}${hd('vol', '거래대금')}<span></span></div><div class="wl-virt" style="height:${wlView.length * wlRowH()}px"></div>`
    : `<div style="padding:14px;color:var(--muted)">${l.auto ? '불러오는 중…' : '종목 검색창에서 ☆를 누르거나, 위 ＋ 추가로 넣어요'}</div>`;
  wlOrderSig = viewItems().map(w => w.symbol).join(',');
  wlRange = ''; wlPaint(true);
}
function wlRowHTML(w, i, st, l, mainSet) {
  if (w.hdr) return `<div class="wl-row wl-hdr" data-hdr="${w.hdr}" style="top:${i * wlRowH()}px"><span>${hlFold[w.hdr] ? '▸' : '▾'} ${esc(w.name)} <span class="m">${w.n}</span></span></div>`;
  const k = w.market + ':' + w.symbol, c = wlCells(wlPrices[k], w);
  const cur = w.market === st.market && w.symbol === st.symbol;
  const btn = l.auto ? `<button class="x st ${mainSet.has(k) ? 'on' : ''}" data-star="${k}" title="내 목록에 추가/빼기">${mainSet.has(k) ? '★' : '☆'}</button>` : `<button class="x" data-del="${k}" title="삭제">×</button>`;
  return `<div class="wl-row ${cur ? 'cur' : ''}${wlDrag && wlDrag.on && wlDrag.k === k ? ' dragsrc' : ''}" data-k="${k}" style="top:${i * wlRowH()}px">
    <span class="sn">${w.market === 'upbit' ? `<span class="s">${esc(wlBase(w))}</span><span class="m">${w.symbol.startsWith('KRW-') ? '원화' : esc(w.symbol.split('-')[0])}·업비트</span>` : `<span class="s">${esc(wlBase(w))}</span>${w.symbol.endsWith('USDT') || w.market === 'hl' ? '' : `<span class="m">${esc(w.symbol.replace(/^.*?(USDC|FDUSD|BTC|ETH|BNB)$/, '$1'))}</span>`}${w.market === 'spot' && !l.auto ? '<span class="m">현물</span>' : ''}${w.market === 'hl' && !l.auto ? '<span class="m">해외</span>' : ''}`}</span>
    <span class="p">${c.p}</span><span class="a">${c.a}</span><span class="c">${c.r}</span><span class="v">${c.v}</span>${btn}</div>`;
}
function wlPaint(force) {
  const box = $('#wl'), virt = box.querySelector('.wl-virt'); if (!virt) { wlRowMap = new Map(); return; }
  const h = wlRowH(), head = box.querySelector('.wl-head'), top = Math.max(0, box.scrollTop - (head ? head.offsetHeight : 0));
  const from = Math.max(0, Math.floor(top / h) - 8), to = Math.min(wlView.length, Math.ceil((top + (box.clientHeight || 800)) / h) + 8);
  const key = from + ':' + to; if (!force && key === wlRange) return;
  wlRange = key;
  const st = L && activeCell() ? activeCell().st : {}, l = curList();
  const mainSet = l.auto ? new Set(myLists().flatMap(x => x.items.map(w => w.market + ':' + w.symbol))) : null; // 내 목록 중 하나라도 들어 있으면 ★
  let html = '';
  for (let i = from; i < to; i++) html += wlRowHTML(wlView[i], i, st, l, mainSet);
  virt.innerHTML = html;
  wlRowMap = new Map([...virt.children].map(r => [r.dataset.k, r]));
}
let wlScrollRaf = 0;
$('#wl').addEventListener('scroll', () => { if (!wlScrollRaf) wlScrollRaf = requestAnimationFrame(() => { wlScrollRaf = 0; wlPaint(); }); }, { passive: true });
function wlScrollTo(i) {
  const box = $('#wl'), h = wlRowH(), head = box.querySelector('.wl-head'), hh = head ? head.offsetHeight : 0;
  const y = i * h, vis = box.clientHeight - hh;
  if (y < box.scrollTop) box.scrollTop = y;
  else if (y + h > box.scrollTop + vis) box.scrollTop = y + h - vis;
}
// 시세는 모아뒀다가 한 프레임에 한 번만 화면에 반영 (보이는 줄만)
const wlDirty = new Map();
let wlFlushRaf = 0;
function updateWl(k, prev) {
  if (!wlDirty.has(k)) wlDirty.set(k, prev);
  if (!wlFlushRaf) wlFlushRaf = requestAnimationFrame(flushWl);
}
function flushWl() {
  wlFlushRaf = 0;
  for (const [k, prev] of wlDirty) {
    const row = wlRowMap.get(k); if (!row) continue;
    const p = wlPrices[k], c = wlCells(p, { market: k.slice(0, k.indexOf(':')) });
    const q = row.children; // sn, p, a, c, v, btn
    if (q[1].textContent !== c.p) q[1].textContent = c.p;
    if (q[2].textContent !== c.a) q[2].textContent = c.a;
    if (q[3].textContent !== c.r) q[3].textContent = c.r;
    if (q[4].textContent !== c.v) q[4].textContent = c.v;
    if (prev != null && +p.c !== +prev) {
      // 깜빡임: 애니메이션 이름을 번갈아 바꿔서 다시 시작 (강제 레이아웃 없이)
      const up = +p.c > +prev, alt = row._fa = !row._fa;
      const cls = (up ? 'fl-up' : 'fl-dn') + (alt ? '2' : '');
      for (let j = 1; j <= 3; j++) { q[j].classList.remove('fl-up', 'fl-dn', 'fl-up2', 'fl-dn2'); q[j].classList.add(cls); }
    }
  }
  wlDirty.clear();
}
function setWlPrice(k, c, open, chg, amt, qv, quiet) {
  const old = wlPrices[k], prev = old ? old.c : null;
  wlPrices[k] = { c: trimNum(c), chg: +chg, amt: amt != null ? +amt : open != null ? c - open : null, qv: qv != null ? +qv : old ? old.qv : null, t: Date.now() };
  if (!quiet && wlRowMap.has(k)) updateWl(k, prev);
}
// 실시간 시세: 종목이 많으면 거래소 전체 묶음 스트림 하나로
function connectWatchlist() {
  if (MOCK) return;
  const items = curList().items;
  const fut = items.filter(w => w.market === 'futures').map(w => w.symbol), spot = items.filter(w => w.market === 'spot').map(w => w.symbol);
  const up = items.filter(w => w.market === 'upbit').map(w => w.symbol);
  const hl = items.filter(w => w.market === 'hl').map(w => w.symbol);
  const sig = [fut.length > 40 ? 'F*' : fut.join(','), spot.length > 40 ? 'S*' : spot.join(','), up.join(','), hl.length ? 'H' : ''].join('|');
  if (sig === wlSockSig) return;
  wlSockSig = sig; wlSockets.forEach(s => s.close()); wlSockets = [];
  const onMini = market => m => {
    const arr = Array.isArray(m) ? m : m && m.data ? (Array.isArray(m.data) ? m.data : [m.data]) : [];
    for (const d of arr) {
      if (!d || !d.s) continue;
      const pp = decimalsOf(d.c);
      setWlPrice(market + ':' + d.s, d.c, +d.o, (d.c - d.o) / d.o * 100, +(d.c - d.o).toFixed(pp), +d.q);
    }
  };
  [['futures', fut], ['spot', spot]].forEach(([market, syms]) => {
    if (!syms.length) return;
    const url = syms.length > 40 ? `${MARKETS[market].ws}/ws/!miniTicker@arr` : `${MARKETS[market].ws}/stream?streams=${syms.map(s => s.toLowerCase() + '@miniTicker').join('/')}`;
    wlSockets.push(openWS(url, onMini(market), null, null, syms.length > 40 ? 20000 : 90000));
  });
  if (hl.length) {
    hlMeta().catch(() => {});
    wlSockets.push(openWS(MARKETS.hl.ws, m => {
      if (m.channel !== 'allMids' || !m.data || !m.data.mids) return;
      const mids = m.data.mids;
      for (const w of curList().items) {
        if (w.market !== 'hl') continue;
        const v = mids[hlCoin(w.symbol)]; if (v == null) continue;
        const pv = hlPrev[w.symbol], c = +v;
        setWlPrice('hl:' + w.symbol, v, pv, pv ? (c - pv) / pv * 100 : 0, pv ? +(c - pv).toFixed(decimalsOf(v)) : null, hlVol[w.symbol]);
      }
    }, null, ws => ws.send(JSON.stringify({ method: 'subscribe', subscription: { type: 'allMids', dex: HL_DEX } })), 120000, { method: 'ping' }));
  }
  if (up.length) wlSockets.push(openWS(MARKETS.upbit.ws, d => {
    if (d.type !== 'ticker') return;
    setWlPrice('upbit:' + d.code, d.trade_price, +d.prev_closing_price, d.signed_change_rate * 100, d.signed_change_price, +d.acc_trade_price_24h);
  }, null, [{ ticket: 'wl' + Date.now() }, { type: 'ticker', codes: up }]));
}
if (MOCK) setInterval(() => curList().items.forEach((w, i) => { const base = 60000 / (i + 1), c = (base * (1 + Math.sin(Date.now() / 7000 + i) * 0.01)).toFixed(2); setWlPrice(w.market + ':' + w.symbol, c, base, (c - base) / base * 100, +(c - base).toFixed(2), 1e9 / (i + 1) * (1 + Math.sin(i))); }), 1000);
// 실시간이 안 들어오는 종목은 5초마다 직접 조회 (많으면 한 번에 전체 조회)
async function pollWatchlist() {
  if (MOCK || document.hidden || !L || (!L.wlOpen && !isMobile())) return;
  const now = Date.now();
  if (curList().items.some(w => w.market === 'hl') && now - hlMetaT > 60000) hlMeta(true).catch(() => {});
  for (const market of ['futures', 'spot']) {
    const stale = curList().items.filter(w => w.market === market && !(wlPrices[w.market + ':' + w.symbol] && now - wlPrices[w.market + ':' + w.symbol].t < 8000));
    if (!stale.length) continue;
    try {
      const list = stale.length > 5 ? await (await fetch(`${MARKETS[market].rest}/ticker/24hr`)).json()
        : await Promise.all(stale.map(async w => (await fetch(`${MARKETS[market].rest}/ticker/24hr?symbol=${w.symbol}`)).json()));
      const want = new Set(stale.map(w => w.symbol));
      for (const x of list) if (x && x.lastPrice && want.has(x.symbol)) { const k = market + ':' + x.symbol; setWlPrice(k, x.lastPrice, +x.openPrice, +x.priceChangePercent, x.priceChange, +x.quoteVolume); wlPrices[k].t = now - 3000; }
    } catch {}
  }
}
setInterval(pollWatchlist, 5000);
setTimeout(pollWatchlist, 2500);
// 등락률·거래대금 정렬 중이면 3초마다 순서 다시 맞추기
setInterval(() => {
  const s = wlSort[curList().id];
  if (!s || !s.k || s.k === 'name' || document.hidden || $('#right').classList.contains('hide') || rTab !== 'wl') return;
  if (viewItems().map(w => w.symbol).join(',') !== wlOrderSig) { const t = $('#wl').scrollTop; renderWatchlist(); $('#wl').scrollTop = t; wlPaint(true); }
}, 3000);
function toggleWatch(market, symbol, list = editList()) {
  const i = list.items.findIndex(w => w.market === market && w.symbol === symbol);
  if (i >= 0) list.items.splice(i, 1); else list.items.push({ market, symbol });
  saveList(list); renderWatchlist(); connectWatchlist();
  return i < 0;
}
let wlRaf = 0;
function scheduleWlRender() { if (!wlRaf) wlRaf = requestAnimationFrame(() => { wlRaf = 0; renderWatchlist(); }); }
$('#wl').addEventListener('click', e => {
  const hh = e.target.closest('[data-hdr]');
  if (hh) { const k = hh.dataset.hdr; hlFold[k] = !hlFold[k]; LS.set('hlFold', hlFold); const t = $('#wl').scrollTop; renderWatchlist(); $('#wl').scrollTop = t; wlPaint(true); return; }
  const hs = e.target.closest('[data-sort]');
  if (hs) { // 같은 칸을 누를 때마다: 정렬 → 반대로 → 정렬 해제
    const id = curList().id, k = hs.dataset.sort, s = wlSort[id] || {}, def = k === 'name' ? 1 : -1;
    wlSort[id] = s.k !== k ? { k, d: def } : s.d === def ? { k, d: -def } : {};
    LS.set('wlSort', wlSort); renderWatchlist(); return;
  }
  const star = e.target.closest('[data-star]');
  if (star) {
    e.stopPropagation(); const [m, s] = star.dataset.star.split(':');
    if (!wlLists.length) { const added = toggleWatch(m, s, listById('main')); toast(added ? '관심종목에 추가 ★' : '관심종목에서 뺐어요'); return; }
    openStarMenu(star, m, s); return;
  }
  const del = e.target.closest('[data-del]');
  if (del) { e.stopPropagation(); const [m, s] = del.dataset.del.split(':'); toggleWatch(m, s, curList()); return; }
  const r = e.target.closest('[data-k]'); if (!r) return;
  const [m, s] = r.dataset.k.split(':');
  changeSymbol(m, s);
});
// 꾹 누르고(마우스는 그냥 누르고) 끌어서 순서 바꾸기
let wlDrag = null;
(() => {
  const box = $('#wl');
  const idxAt = y => { const virt = box.querySelector('.wl-virt'); if (!virt) return 0; const r = virt.getBoundingClientRect(); return Math.max(0, Math.min(wlView.length - 1, Math.floor((y - r.top) / wlRowH()))); };
  const lineAt = i => { const virt = box.querySelector('.wl-virt'); if (!virt) return; const r = virt.getBoundingClientRect(), b = box.getBoundingClientRect(), d = wlDrag, h = wlRowH();
    const y = r.top + (i > d.from ? i + 1 : i) * h; d.line.style.top = Math.max(b.top, Math.min(b.bottom, y)) - 1 + 'px'; d.line.style.left = b.left + 'px'; d.line.style.width = b.width + 'px'; };
  const begin = () => {
    const d = wlDrag; d.on = true; d.moved = true;
    try { navigator.vibrate && navigator.vibrate(20); } catch {}
    const row = wlRowMap.get(d.k), rr = row ? row.getBoundingClientRect() : { left: 0, top: d.y, width: 300, height: wlRowH() };
    d.ghost = row ? row.cloneNode(true) : document.createElement('div');
    d.ghost.className = 'wl-row wl-ghost'; Object.assign(d.ghost.style, { left: rr.left + 'px', width: rr.width + 'px', height: rr.height + 'px', top: rr.top + 'px' });
    d.off = d.y - rr.top;
    d.line = document.createElement('div'); d.line.className = 'wl-dropline';
    $('#right').append(d.ghost, d.line);
    d.to = d.from; lineAt(d.to);
    if (row) row.classList.add('dragsrc');
  };
  const move = (x, y) => {
    const d = wlDrag; d.lx = x; d.ly = y;
    d.ghost.style.top = y - d.off + 'px';
    d.to = idxAt(y); lineAt(d.to);
  };
  const autoScroll = () => {
    const d = wlDrag; if (!d || !d.on) return;
    const b = box.getBoundingClientRect(), edge = 40;
    let v = 0; if (d.ly < b.top + edge) v = -(b.top + edge - d.ly) / 3; else if (d.ly > b.bottom - edge) v = (d.ly - (b.bottom - edge)) / 3;
    if (v) { box.scrollTop += v; d.to = idxAt(d.ly); lineAt(d.to); }
    d.raf = requestAnimationFrame(autoScroll);
  };
  const end = drop => {
    const d = wlDrag; if (!d) return; wlDrag = null;
    clearTimeout(d.t); cancelAnimationFrame(d.raf);
    if (!d.on) return;
    d.ghost.remove(); d.line.remove(); wlDragEnd = Date.now();
    if (!drop || d.to === d.from) { wlPaint(true); return; }
    const l = curList(); if (!l.editable) { wlPaint(true); return; }
    const order = wlView.slice(), [it] = order.splice(d.from, 1); order.splice(d.to, 0, it);
    l.items.splice(0, l.items.length, ...order); saveList(l);
    if (wlSort[l.id] && wlSort[l.id].k) { wlSort[l.id] = {}; LS.set('wlSort', wlSort); }
    const t = box.scrollTop; renderWatchlist(); box.scrollTop = t; wlPaint(true);
  };
  box.addEventListener('pointerdown', e => {
    if (wlDrag || e.button !== 0) return;
    const r = e.target.closest('.wl-row[data-k]'); if (!r || e.target.closest('button,[data-sort]')) return;
    if (!curList().editable) return;
    const from = wlView.findIndex(w => w.market + ':' + w.symbol === r.dataset.k); if (from < 0) return;
    wlDrag = { k: r.dataset.k, from, x: e.clientX, y: e.clientY, lx: e.clientX, ly: e.clientY, mouse: e.pointerType === 'mouse', on: false, id: e.pointerId };
    if (!wlDrag.mouse) wlDrag.t = setTimeout(() => { if (wlDrag && !wlDrag.on) { begin(); move(wlDrag.lx, wlDrag.ly); autoScroll(); } }, 400);
  });
  window.addEventListener('pointermove', e => {
    const d = wlDrag; if (!d || e.pointerId !== d.id) return;
    if (!d.on) {
      const dist = Math.hypot(e.clientX - d.x, e.clientY - d.y);
      if (d.mouse) { if (dist > 6) { begin(); autoScroll(); } else return; }
      else { if (dist > 8) { clearTimeout(d.t); wlDrag = null; } else { d.lx = e.clientX; d.ly = e.clientY; } return; }
    }
    move(e.clientX, e.clientY);
  });
  // 끄는 중엔 목록 스크롤 막기 (손가락)
  box.addEventListener('touchmove', e => { if (wlDrag && wlDrag.on) { e.preventDefault(); const t = e.touches[0]; if (t) move(t.clientX, t.clientY); } }, { passive: false });
  window.addEventListener('pointerup', e => { if (wlDrag && e.pointerId === wlDrag.id) end(true); });
  window.addEventListener('pointercancel', e => { if (wlDrag && e.pointerId === wlDrag.id && !wlDrag.on) end(false); });
  box.addEventListener('touchend', () => { if (wlDrag && wlDrag.on) end(true); });
  box.addEventListener('contextmenu', e => { if (e.target.closest('.wl-row')) e.preventDefault(); });
  // 끈 직후 클릭(종목 바뀜) 막기
  box.addEventListener('click', e => { if (Date.now() - wlDragEnd < 300) { e.stopPropagation(); e.preventDefault(); } }, true);
})();
$('#wlAdd').onclick = () => {
  const st = activeCell().st, l = editList();
  if (l.items.some(w => w.market === st.market && w.symbol === st.symbol)) return toast('이미 있어요');
  toggleWatch(st.market, st.symbol, l);
};
// ☆ 누르면: 어느 목록에 넣을지 고르기 (여러 개 동시에 가능)
let starTarget = null;
function renderStarMenu() {
  const { m, s } = starTarget, has = l => l.items.some(w => w.market === m && w.symbol === s);
  $('#starMenu').innerHTML = `<div class="t">${esc(s.replace(/USDT$/, ''))} · 넣을 목록</div>` +
    myLists().map(l => `<div class="row" data-sl="${l.id}"><span>${esc(l.name)}</span><span class="${has(l) ? 'ck on' : 'ck'}">${has(l) ? '✓' : ''}</span></div>`).join('');
}
function openStarMenu(btn, m, s) {
  starTarget = { m, s };
  closeMenus(); renderStarMenu();
  const r = btn.getBoundingClientRect(), mm = $('#starMenu');
  mm.classList.add('show');
  mm.style.left = Math.max(4, Math.min(r.right - mm.offsetWidth, innerWidth - mm.offsetWidth - 6)) + 'px';
  mm.style.top = (r.bottom + mm.offsetHeight + 8 > innerHeight ? r.top - mm.offsetHeight - 4 : r.bottom + 4) + 'px';
}
$('#starMenu').addEventListener('click', e => {
  e.stopPropagation();
  const r = e.target.closest('[data-sl]'); if (!r || !starTarget) return;
  const l = listById(r.dataset.sl); if (!l) return;
  const added = toggleWatch(starTarget.m, starTarget.s, l);
  if (added) LS.set('wlTarget', l.id);
  toast(added ? `"${l.name}"에 추가 ★` : `"${l.name}"에서 뺐어요`, 1500);
  renderStarMenu();
});
// 목록 고르기 · 만들기 · 이름 바꾸기 · 삭제
function renderWlMenu() {
  const row = (id, name, n) => `<div class="row ${id === wlCur ? 'cur' : ''}" data-wl="${id}"><span>${esc(name)}</span><span class="m">${n}</span></div>`;
  const cur = curList();
  $('#wlMenu').innerHTML = `<div class="t">내 목록</div>${row('main', '관심종목', watchlist.length)}${wlLists.map(l => row(l.id, l.name, l.items.length)).join('')}
    <div class="t">자동 목록</div>${Object.entries(AUTO_LISTS).map(([id, a]) => { if (!a.cat) return row(id, a.name, (autoItems[id] || []).length || ''); const n = listById(id).items.length; return n || !autoItems['all:hl'] ? row(id, '　└ ' + a.short, n || '') : ''; }).join('')}
    <div class="hr"></div><div class="row" data-wla="new">＋ 새 목록 만들기</div>
    ${cur.editable && cur.id !== 'main' ? `<div class="row" data-wla="rename">✎ 이름 바꾸기</div><div class="row" data-wla="del" style="color:var(--down)">🗑 이 목록 삭제</div>` : ''}
    ${cur.auto ? `<div class="row" data-wla="reload">↻ 종목 목록 새로 받기</div>` : ''}`;
}
$('#wlPick').onclick = e => { e.stopPropagation(); toggleMenu($('#wlMenu'), e.currentTarget, renderWlMenu); };
$('#wlMenu').addEventListener('click', e => {
  const r = e.target.closest('[data-wl]');
  if (r) { closeMenus(); setWlCur(r.dataset.wl); return; }
  const a = e.target.closest('[data-wla]')?.dataset.wla; if (!a) return;
  closeMenus();
  const cur = curList();
  if (a === 'new') { const name = (prompt('새 목록 이름', '목록 ' + (wlLists.length + 2)) || '').trim(); if (!name) return; const id = 'w' + Date.now().toString(36); wlLists.push({ id, name, items: [] }); LS.set('watchlists', wlLists); setWlCur(id); }
  else if (a === 'rename') { const name = (prompt('목록 이름', cur.name) || '').trim(); if (!name) return; wlLists.find(x => x.id === cur.id).name = name; LS.set('watchlists', wlLists); renderWatchlist(); }
  else if (a === 'del') { if (!confirm(`"${cur.name}" 목록을 지울까요?`)) return; wlLists = wlLists.filter(x => x.id !== cur.id); LS.set('watchlists', wlLists); setWlCur('main'); }
  else if (a === 'reload') loadAutoList(cur.id, true);
});
if (AUTO_LISTS[wlCur]) loadAutoList(wlCur);
$('#btnWl').onclick = () => { if (L.wlOpen && rTab === 'wl') L.wlOpen = false; else { L.wlOpen = true; setRTab('wl'); } saveLayout(); applyWl(); };
function applyWl() { $('#right').classList.toggle('hide', isMobile() ? mView !== 'watch' : !L.wlOpen); applyRTab(); setTimeout(() => { cells.forEach(c => c.chart.resize()); wlPaint(true); }, 0); }

// ───────── 알림 (앱이 켜져 있는 동안 실시간 감시 → 소리·팝업·시스템 알림) ─────────
const AL_OPS = {
  cross: '크로싱', crossUp: '상향 돌파', crossDown: '하향 돌파', gt: '보다 큼', lt: '보다 작음',
  enterCh: '채널 진입', exitCh: '채널 이탈', inCh: '채널 안', outCh: '채널 밖',
  moveUp: '상승 (가격)', moveDown: '하락 (가격)', moveUpPct: '상승 %', moveDownPct: '하락 %'
};
const LINE_OPS = ['cross', 'crossUp', 'crossDown', 'gt', 'lt'], CH_OPS = ['enterCh', 'exitCh', 'inCh', 'outCh'], MOVE_OPS = ['moveUp', 'moveDown', 'moveUpPct', 'moveDownPct'];
const AL_FREQ = { once: '한 번만', bar: '봉마다 한 번', close: '봉 마감 시 한 번', min: '1분에 한 번' };
const IND_CONDS = { BGM: BGM_CONDS, NWE: [['up', '▲ 하단 밴드 이탈'], ['dn', '▼ 상단 밴드 돌파']] };
const IND_DEF_PARAMS = { MA: [5, 10, 30, 60], EMA: [6, 12, 20], BOLL: [20, 2], NWE: [8, 3, 1], BGM: [1, 1, 0] };
// 알림 기준으로 쓸 수 있는 지표 선 / 채널
const LINE_SRC = {
  MA: p => p.map((v, i) => ({ key: 'ma' + (i + 1), label: 'MA ' + v })),
  EMA: p => p.map((v, i) => ({ key: 'ema' + (i + 1), label: 'EMA ' + v })),
  BOLL: () => [{ key: 'up', label: 'BOLL 상단' }, { key: 'mid', label: 'BOLL 중간' }, { key: 'dn', label: 'BOLL 하단' }],
  NWE: () => [{ key: 'upper', label: 'NWE 상단' }, { key: 'lower', label: 'NWE 하단' }],
  BGM: () => [{ key: 'sw', label: '변곡 스위칭 라인' }, { key: 'upper', label: '변곡 밴드 상단' }, { key: 'lower', label: '변곡 밴드 하단' }, { key: 'e50', label: 'EMA 50 (변곡)' }, { key: 'e200', label: 'EMA 200 (변곡)' }]
};
const CH_SRC = { BOLL: ['up', 'dn', '볼린저밴드'], NWE: ['upper', 'lower', 'NWE 엔벨로프'], BGM: ['upper', 'lower', '변곡 밴드'] };
const DRAW_LINE = ['segment', 'rayLine', 'straightLine', 'infoLine', 'trendAngle', 'arrowLine', 'horizontalStraightLine', 'horizontalRayLine', 'crossLine'];
const DRAW_CH = ['parallelChannel', 'rectBox', 'flatTopBottom'];

function calcLines(name, params, list) {
  const C = list.map(k => k.close);
  if (name === 'MA' || name === 'EMA') {
    const arrs = params.map(v => (name === 'MA' ? ta.sma : ta.ema)(C, Math.max(1, Math.round(v))));
    return list.map((_, i) => { const o = {}; arrs.forEach((a, j) => { o[name.toLowerCase() + (j + 1)] = a[i]; }); return o; });
  }
  if (name === 'BOLL') {
    const n = Math.max(1, Math.round(params[0] || 20)), k = params[1] || 2, mid = ta.sma(C, n), sd = ta.stdev(C, n, mid);
    return list.map((_, i) => mid[i] == null ? {} : { mid: mid[i], up: mid[i] + k * sd[i], dn: mid[i] - k * sd[i] });
  }
  if (name === 'NWE') return calcNWE(list, params);
  if (name === 'BGM') return calcBGM(list, [params[0] ?? 1, 0, 0]); // 알림 판단엔 청산맵 필요 없음
  return list.map(() => ({}));
}
// 작도의 특정 시각 값
function lineAt(p0, p1, ts) {
  if (!p1 || p1.timestamp === p0.timestamp) return p0.value;
  return p0.value + (p1.value - p0.value) * (ts - p0.timestamp) / (p1.timestamp - p0.timestamp);
}
function findDrawing(t) { return (LS.get(t.key, []) || []).find(d => d.uid === t.uid) || null; }
function drawValue(d, ts) {
  const p = d.points || [];
  if (!p.length) return null;
  if (['horizontalStraightLine', 'horizontalRayLine', 'crossLine'].includes(d.name)) return p[0].value;
  if (DRAW_LINE.includes(d.name)) return lineAt(p[0], p[1], ts);
  if (d.name === 'rectBox' && p.length >= 2) return { up: Math.max(p[0].value, p[1].value), dn: Math.min(p[0].value, p[1].value) };
  if (d.name === 'parallelChannel' && p.length >= 3) { const a = lineAt(p[0], p[1], ts), off = p[2].value - lineAt(p[0], p[1], p[2].timestamp); return { up: Math.max(a, a + off), dn: Math.min(a, a + off) }; }
  if (d.name === 'flatTopBottom' && p.length >= 3) { const a = lineAt(p[0], p[1], ts); return { up: Math.max(a, p[2].value), dn: Math.min(a, p[2].value) }; }
  return null;
}

const AL = { list: LS.get('alerts', []), log: LS.get('alertLog', []), rt: {} };
if (!Array.isArray(AL.list)) AL.list = [];
const alertsDevice = () => LS.get('alerts:device', true);
const alUid = () => 'a' + Date.now().toString(36) + Math.random().toString(36).slice(2, 5);
function persistAlerts() { LS.set('alerts', AL.list); }
function alertsChanged() { persistAlerts(); renderAlerts(); syncFeeds(); cells.forEach(c => c.renderAlertMarks()); }
function fmtA(a, v) { return v == null || isNaN(v) ? '-' : fmtPrice(v, (infoCache[a.market + ':' + a.symbol] || {}).pp ?? 2); }
function tgtLabel(a) {
  const t = a.tgt || {};
  if (t.type === 'value') return fmtA(a, t.v);
  if (t.type === 'line') return ((LINE_SRC[t.ind] ? LINE_SRC[t.ind](t.params || []) : []).find(x => x.key === t.key) || {}).label || t.ind;
  if (t.type === 'draw') return (TK.NAMES[t.name] || '작도') + (findDrawing(t) ? '' : ' (지워짐)');
  if (t.type === 'chv') return `${fmtA(a, t.dn)} ~ ${fmtA(a, t.up)}`;
  if (t.type === 'chind') return (CH_SRC[t.ind] || [])[2] || t.ind;
  return '';
}
function describeAlert(a) {
  if (a.kind === 'bar') return `${a.tf} 봉 마감${a.freq === 'once' ? ' (다음 한 번)' : ''}`;
  if (a.kind === 'ind') return `${IND_NAMES[a.ind] || a.ind} · ${((IND_CONDS[a.ind] || []).find(c => c[0] === a.cond) || [])[1] || a.cond}`;
  if (MOVE_OPS.includes(a.op)) return `가격 ${a.bars}봉 안에 ${AL_OPS[a.op].split(' ')[0]} ${a.op.endsWith('Pct') ? a.amt + '%' : fmtA(a, a.amt)}`;
  return `가격 ${AL_OPS[a.op]} ${tgtLabel(a)}`;
}
const symLabel = a => `${symShow(a.market, a.symbol)} · ${a.tf}${a.market === 'spot' ? ' · 현물' : a.market === 'upbit' ? ' · 업비트' : a.market === 'hl' ? ' · 해외' : ''}`;

// ── 데이터 공급 (알림 종목·타임프레임마다 하나) ──
const Feeds = {};
const feedKey = a => `${a.market}|${a.symbol}|${a.tf}`;
let feedSocks = { futures: null, spot: null, upbit: null, hl: null }, feedSig = {};
function syncFeeds() {
  const need = new Set(AL.list.filter(a => a.on).map(feedKey));
  for (const k of Object.keys(Feeds)) if (!need.has(k)) { Feeds[k].stop && Feeds[k].stop(); delete Feeds[k]; }
  for (const k of need) if (!Feeds[k]) { const [market, symbol, tf] = k.split('|'); Feeds[k] = { key: k, market, symbol, tf, bars: [], ready: false, closedTs: 0, lastEval: 0 }; loadFeed(Feeds[k]); }
  connectFeeds();
}
async function loadFeed(f) {
  try {
    if (!infoCache[f.market + ':' + f.symbol]) symbolInfo(f.market, f.symbol).then(() => renderAlerts()).catch(() => {});
    let bars = await fetchKlines(f.market, f.symbol, f.tf);
    if (f.market === 'upbit') { // 업비트는 한 번에 200개라 두 번 더 받아서 EMA200 계산에 충분하게
      for (let k = 0; k < 2 && bars.length; k++) {
        const more = await fetchKlines(f.market, f.symbol, f.tf, { endTime: bars[0].timestamp - 1 });
        if (!more.length) break;
        bars = more.filter(b => b.timestamp < bars[0].timestamp).concat(bars);
      }
    }
    if (Feeds[f.key] !== f) return;
    f.bars = bars.slice(-1500); f.ready = true; f.err = '';
    const last = f.bars[f.bars.length - 1], ms = TFS[f.tf][1];
    f.closedTs = last ? (closeTimeOf(last.timestamp, f.tf) <= Date.now() ? last.timestamp : (f.bars[f.bars.length - 2] || {}).timestamp || 0) : 0;
    if (MOCK) {
      const k = mockK(f.symbol);
      if (last && closeTimeOf(last.timestamp, f.tf) > Date.now()) last.close = mockPrice(Date.now(), k);
      const id = setInterval(() => { const ts = Math.floor(Date.now() / ms) * ms; const b = mockBar(ts, ms, k); b.close = mockPrice(Date.now(), k); b.high = Math.max(b.high, b.close); b.low = Math.min(b.low, b.close); feedBar(f, b); }, 1000);
      f.stop = () => clearInterval(id);
    }
    evalFeed(f, 'tick');
  } catch (e) {
    f.err = e.message;
    setTimeout(() => { if (Feeds[f.key] === f) loadFeed(f); }, 30000);
  }
}
function connectFeeds() {
  if (MOCK) return;
  const list = Object.values(Feeds);
  for (const m of ['futures', 'spot']) {
    const streams = [...new Set(list.filter(f => f.market === m).map(f => f.symbol.toLowerCase() + '@kline_' + f.tf))].sort();
    const sig = streams.join('/');
    if (feedSig[m] === sig) continue;
    feedSig[m] = sig; feedSocks[m] && feedSocks[m].close(); feedSocks[m] = null;
    if (!streams.length) continue;
    feedSocks[m] = openWS(`${MARKETS[m].ws}/stream?streams=${sig}`, msg => {
      const d = msg.data, k = d && d.k; if (!k) return;
      const f = Feeds[`${m}|${d.s}|${k.i}`]; if (!f || !f.ready) return;
      feedBar(f, { timestamp: k.t, open: +k.o, high: +k.h, low: +k.l, close: +k.c, volume: +k.v, turnover: +k.q }, k.x);
    }, () => list.filter(f => f.market === m).forEach(async f => { // 끊겼다 다시 붙으면 빈 구간 채우기
      try { (await fetchKlines(m, f.symbol, f.tf, { limit: 200 })).forEach(b => feedBar(f, b, false, true)); } catch {}
    }));
  }
  const hls = list.filter(f => f.market === 'hl'), hsig = [...new Set(hls.map(f => f.symbol + '|' + f.tf))].sort().join(',');
  if (feedSig.hl !== hsig) {
    feedSig.hl = hsig; feedSocks.hl && feedSocks.hl.close(); feedSocks.hl = null;
    if (hls.length) {
      const aggs = {};
      const subs = [...new Set(hls.map(f => hlCoin(f.symbol) + '|' + HL_TF[f.tf][0]))];
      feedSocks.hl = openWS(MARKETS.hl.ws, m => {
        const d = m.channel === 'candle' && m.data; if (!d) return;
        for (const f of Object.values(Feeds)) {
          if (f.market !== 'hl' || !f.ready || hlCoin(f.symbol) !== d.s || HL_TF[f.tf][0] !== d.i) continue;
          let b = hlBar(d);
          if (HL_TF[f.tf][1] > 1) { const ag = aggs[f.key] || (aggs[f.key] = makeAgg(TFS[f.tf][1], hlTail[f.symbol + '|' + f.tf])); b = ag(b); if (!b) continue; }
          feedBar(f, b);
        }
      }, () => hls.forEach(async f => { try { (await fetchKlines('hl', f.symbol, f.tf, { limit: 200 })).forEach(b => feedBar(f, b, false, true)); } catch {} }),
      ws => subs.forEach(x => { const [coin, iv] = x.split('|'); hlSub(coin, iv)(ws); }), 120000, { method: 'ping' });
    }
  }
  const codes = [...new Set(list.filter(f => f.market === 'upbit').map(f => f.symbol))].sort(), usig = codes.join(',');
  if (feedSig.upbit !== usig) {
    feedSig.upbit = usig; feedSocks.upbit && feedSocks.upbit.close(); feedSocks.upbit = null;
    if (codes.length) feedSocks.upbit = openWS(MARKETS.upbit.ws, m => {
      if (m.type !== 'trade') return;
      const p = +m.trade_price;
      for (const f of Object.values(Feeds)) {
        if (f.market !== 'upbit' || f.symbol !== m.code || !f.ready) continue;
        const t = barStart(m.trade_timestamp, f.tf), last = f.bars[f.bars.length - 1];
        let b;
        if (!last || t > last.timestamp) b = { timestamp: t, open: p, high: p, low: p, close: p, volume: +m.trade_volume, turnover: p * m.trade_volume };
        else if (t === last.timestamp) b = { ...last, high: Math.max(last.high, p), low: Math.min(last.low, p), close: p, volume: last.volume + +m.trade_volume };
        else continue;
        feedBar(f, b);
      }
    }, null, [{ ticket: 'al' + Date.now() }, { type: 'trade', codes, isOnlyRealtime: true }]);
  }
}
// 새 시세 반영 → 봉이 바뀌었으면 이전 봉 마감 처리 → 실시간 판단
function feedBar(f, b, closed, quiet) {
  const bars = f.bars, last = bars[bars.length - 1];
  if (last && b.timestamp < last.timestamp) {
    const i = bars.findIndex(x => x.timestamp === b.timestamp); if (i >= 0) bars[i] = b; return;
  }
  if (last && b.timestamp === last.timestamp) bars[bars.length - 1] = b;
  else {
    if (last && last.timestamp > f.closedTs && !quiet) closeFeedBar(f, last.timestamp);
    bars.push(b); if (bars.length > 1600) bars.splice(0, bars.length - 1500);
  }
  if (quiet) return;
  if (closed) closeFeedBar(f, b.timestamp);
  const now = Date.now();
  if (now - f.lastEval >= 300) evalFeed(f, 'tick');
}
function closeFeedBar(f, ts) {
  if (ts <= f.closedTs) return;
  f.closedTs = ts;
  const i = f.bars.findIndex(x => x.timestamp === ts);
  if (i > 0) evalFeed(f, 'close', i);
}
// 1초마다: 거래가 없어서 다음 봉이 안 와도 시간이 지나면 봉 마감으로 처리
setInterval(() => {
  const now = Date.now();
  for (const f of Object.values(Feeds)) {
    const last = f.bars[f.bars.length - 1];
    if (f.ready && last && last.timestamp > f.closedTs && closeTimeOf(last.timestamp, f.tf) + 1500 <= now) closeFeedBar(f, last.timestamp);
  }
}, 1000);

function evalFeed(f, mode, idx) {
  if (!f.ready || f.bars.length < 2) return;
  if (mode === 'tick') f.lastEval = Date.now();
  const alerts = AL.list.filter(a => a.on && feedKey(a) === f.key);
  if (!alerts.length) return;
  const list = mode === 'close' ? f.bars.slice(0, idx + 1) : f.bars, i = list.length - 1;
  const cache = {};
  const ind = (name, params) => { const k = name + JSON.stringify(params); return cache[k] || (cache[k] = calcLines(name, params, list)); };
  let changed = false;
  for (const a of alerts) {
    try { if (checkAlert(a, f, mode, list, i, ind)) { fireAlert(a, list[i]); changed = true; } } catch (e) { console.warn('alert', e); }
  }
  if (changed) { persistAlerts(); renderAlerts(); if (AL.list.some(a => !a.on && Feeds[feedKey(a)])) syncFeeds(); cells.forEach(c => c.renderAlertMarks()); }
}
function tgtAt(a, list, j, ind) {
  const t = a.tgt || {}, ts = list[j].timestamp;
  if (t.type === 'value') return t.v;
  if (t.type === 'chv') return { up: Math.max(t.up, t.dn), dn: Math.min(t.up, t.dn) };
  if (t.type === 'line') { const v = (ind(t.ind, t.params)[j] || {})[t.key]; return v == null ? null : v; }
  if (t.type === 'chind') { const r = ind(t.ind, t.params)[j] || {}, [u, d] = CH_SRC[t.ind]; return r[u] == null ? null : { up: r[u], dn: r[d] }; }
  if (t.type === 'draw') { const d = findDrawing(t); return d ? drawValue(d, ts) : null; }
  return null;
}
const inside = (v, c) => v >= c.dn && v <= c.up;
function checkAlert(a, f, mode, list, i, ind) {
  const bar = list[i], rt = AL.rt[a.id] || (AL.rt[a.id] = {});
  const realtime = a.freq !== 'close';
  if (a.kind === 'bar') return mode === 'close' && allowFire({ ...a, freq: 'close' }, bar); // 봉이 마감될 때마다
  if (a.kind === 'ind') {
    if (a.cond === 'newBar') return mode === 'close';
    if (realtime !== (mode === 'tick')) return false;
    const r = ind(a.ind, a.params || IND_DEF_PARAMS[a.ind])[i] || {};
    const hit = a.ind === 'NWE' ? (a.cond === 'up' ? r.sig === 1 : r.sig === -1) : !!(r.c && r.c[a.cond]);
    return hit && allowFire(a, bar);
  }
  if (realtime !== (mode === 'tick')) return false;
  const cv = bar.close;
  if (MOVE_OPS.includes(a.op)) {
    const ref = list[i - Math.max(1, a.bars || 1)]; if (!ref) return false;
    const d = a.op.endsWith('Pct') ? (cv - ref.close) / ref.close * 100 : cv - ref.close;
    const hit = a.op.startsWith('moveUp') ? d >= a.amt : -d >= a.amt;
    return hit && allowFire(a, bar);
  }
  const ct = tgtAt(a, list, i, ind);
  let pv, pt;
  if (mode === 'close') { pv = list[i - 1].close; pt = tgtAt(a, list, i - 1, ind); }
  else { pv = rt.pv; pt = rt.pt; rt.pv = cv; rt.pt = ct; }
  if (ct == null) return false;
  const isCh = typeof ct === 'object';
  let hit = false;
  if (!isCh && LINE_OPS.includes(a.op)) {
    if (a.op === 'gt') hit = cv > ct;
    else if (a.op === 'lt') hit = cv < ct;
    else if (pv != null && pt != null && typeof pt !== 'object') {
      const up = pv < pt && cv >= ct, dn = pv > pt && cv <= ct;
      hit = a.op === 'cross' ? up || dn : a.op === 'crossUp' ? up : dn;
    }
  } else if (isCh && CH_OPS.includes(a.op)) {
    const nowIn = inside(cv, ct);
    if (a.op === 'inCh') hit = nowIn;
    else if (a.op === 'outCh') hit = !nowIn;
    else if (pv != null && pt && typeof pt === 'object') { const wasIn = inside(pv, pt); hit = a.op === 'enterCh' ? !wasIn && nowIn : wasIn && !nowIn; }
  }
  return hit && allowFire(a, bar);
}
function allowFire(a, bar) {
  if (a.freq === 'bar' && a.lfBar === bar.timestamp) return false;
  if (a.freq === 'min' && Date.now() - (a.lf || 0) < 60000) return false;
  if (a.freq === 'close' && a.lfBar === bar.timestamp) return false;
  return true;
}
function fireAlert(a, bar) {
  a.lf = Date.now(); a.lfBar = bar.timestamp; a.n = (a.n || 0) + 1;
  if (a.freq === 'once') a.on = false;
  const text = a.msg || describeAlert(a);
  const price = fmtA(a, bar.close);
  AL.log.unshift({ t: a.lf, id: a.id, market: a.market, symbol: a.symbol, tf: a.tf, text, price });
  AL.log = AL.log.slice(0, 60); LS.set('alertLog', AL.log);
  if (!alertsDevice()) return;
  // 백그라운드면 시스템 알림을 제일 먼저 — 소리/진동은 알림 자체 것을 써서 배너와 동시에
  const bg = document.hidden || !document.hasFocus();
  if (bg) sysNotify(`⏰ ${symLabel(a)}`, `${text}\n가격 ${price}`, a.id + ':' + a.lf);
  if (!document.hidden) {
    if (a.sound !== false) beep();
    try { navigator.vibrate && navigator.vibrate([200, 100, 200]); } catch {}
  }
  showAlertPop(a, text, price);
}

// ── 소리 · 팝업 · 시스템 알림 ──
let actx = null;
const unlockAudio = () => { try { if (!actx) actx = new (window.AudioContext || window.webkitAudioContext)(); if (actx.state === 'suspended') actx.resume(); } catch {} };
document.addEventListener('pointerdown', unlockAudio, true);
document.addEventListener('keydown', unlockAudio, true);
function beep() {
  try {
    unlockAudio(); if (!actx) return;
    const t = actx.currentTime + 0.02;
    [[880, 0], [1175, 0.17], [1568, 0.34]].forEach(([fq, d]) => {
      const o = actx.createOscillator(), g = actx.createGain();
      o.type = 'sine'; o.frequency.value = fq;
      g.gain.setValueAtTime(0.0001, t + d); g.gain.exponentialRampToValueAtTime(0.35, t + d + 0.02); g.gain.exponentialRampToValueAtTime(0.0001, t + d + 0.16);
      o.connect(g); g.connect(actx.destination); o.start(t + d); o.stop(t + d + 0.18);
    });
  } catch {}
}
let swReg = null;
if (navigator.serviceWorker) navigator.serviceWorker.ready.then(r => { swReg = r; }).catch(() => {});
async function sysNotify(title, body, tag) {
  if (!('Notification' in window) || Notification.permission !== 'granted') return;
  try {
    const reg = swReg || (navigator.serviceWorker && await navigator.serviceWorker.getRegistration());
    if (reg) { await reg.showNotification(title, { body, tag, renotify: true, icon: 'icon-192.png', badge: 'badge-96.png', vibrate: [200, 100, 200, 100, 200], silent: false, timestamp: Date.now(), requireInteraction: false }); return; }
  } catch {}
  try { new Notification(title, { body, tag, icon: 'icon-192.png' }); } catch {}
}
async function askNotifyPermission() {
  if (!('Notification' in window)) return 'unsupported';
  if (Notification.permission === 'default') { try { await Notification.requestPermission(); } catch {} }
  renderAlerts();
  return Notification.permission;
}
function showAlertPop(a, text, price) {
  const box = $('#alPops'), el = document.createElement('div');
  el.className = 'alpop';
  el.innerHTML = `<div class="ah"><b>⏰ ${esc(symLabel(a))}</b><button class="ax" title="닫기">✕</button></div>
    <div>${esc(text)}</div><div class="am">가격 ${esc(price)} · ${fmtTime(Date.now())}</div>
    <div class="ab"><button class="ago">차트 보기</button></div>`;
  el.querySelector('.ax').onclick = () => el.remove();
  el.querySelector('.ago').onclick = () => { el.remove(); goAlertChart(a); };
  box.prepend(el);
  while (box.children.length > 5) box.lastChild.remove();
}
function goAlertChart(a) {
  if (isMobile()) setView('chart');
  const c = activeCell();
  if (c.st.market !== a.market || c.st.symbol !== a.symbol) changeSymbol(a.market, a.symbol);
  if (c.st.tf !== a.tf) changeTf(a.tf);
}

// ── 알림 목록 (오른쪽 패널 '알림' 탭) ──
let rTab = LS.get('rtab', 'wl');
function applyRTab() {
  document.querySelectorAll('#rtabs [data-rt]').forEach(b => b.classList.toggle('on', b.dataset.rt === rTab));
  $('#wlPane').style.display = rTab === 'wl' ? '' : 'none';
  $('#alPane').style.display = rTab === 'al' ? '' : 'none';
  $('#btnAlert').classList.toggle('on', !isMobile() && L && L.wlOpen && rTab === 'al');
  $('#btnWl').classList.toggle('on', !isMobile() && L && L.wlOpen && rTab === 'wl');
}
function setRTab(t) { rTab = t; LS.set('rtab', t); applyRTab(); if (t === 'wl') setTimeout(() => wlPaint(true), 0); }
$('#rtabs').addEventListener('click', e => { const b = e.target.closest('[data-rt]'); if (b) setRTab(b.dataset.rt); });
function renderAlerts() {
  const active = AL.list.filter(a => a.on).length;
  $('#alCnt').textContent = active ? active : '';
  if (!$('#alPane')) return;
  const perm = 'Notification' in window ? Notification.permission : 'unsupported';
  const dev = alertsDevice();
  const ago = t => { const s = (Date.now() - t) / 1000; return s < 60 ? '방금' : s < 3600 ? Math.floor(s / 60) + '분 전' : s < 86400 ? Math.floor(s / 3600) + '시간 전' : fmtTime(t); };
  const rows = AL.list.map(a => {
    const bad = a.kind !== 'ind' && a.tgt && a.tgt.type === 'draw' && !findDrawing(a.tgt);
    const f = Feeds[feedKey(a)];
    return `<div class="al-row ${a.on ? '' : 'off'}" data-aid="${a.id}">
      <div class="al-main"><div class="al-s">${esc(symLabel(a))}${f && f.err ? ' <span class="downc">· 연결 오류</span>' : ''}</div>
        <div class="al-d ${bad ? 'downc' : ''}">${esc(a.msg ? a.msg : describeAlert(a))}</div>
        <div class="al-m">${AL_FREQ[a.freq] || ''}${a.n ? ` · ${a.n}번 울림 · 마지막 ${ago(a.lf)}` : ''}${a.on ? '' : ' · 멈춤'}</div></div>
      <div class="al-b"><button data-act="toggle" title="${a.on ? '멈추기' : '다시 켜기'}">${a.on ? '⏸' : '▶'}</button><button data-act="edit" title="수정">✎</button><button data-act="del" title="삭제">×</button></div></div>`;
  }).join('');
  $('#alPane').innerHTML = `<h3>알림 <span>
      <button id="alDev" title="이 기기에서 알림 받기">${dev ? '🔔 켜짐' : '🔕 꺼짐'}</button>
      <button id="alNew" title="새 알림 (Alt+A)">＋ 만들기</button></span></h3>
    ${perm === 'default' ? `<div class="al-note">앱을 안 보고 있을 때도 알림 창이 뜨게 하려면 <button id="alPerm">시스템 알림 허용</button></div>` : ''}
    ${perm === 'denied' ? `<div class="al-note">시스템 알림이 차단돼 있어요. 브라우저(앱) 설정 → 알림에서 허용해 주세요. 앱이 켜져 있으면 소리·팝업은 그대로 와요.</div>` : ''}
    <div id="alList">${rows || `<div class="al-empty">아직 알림이 없어요.<br>가격축 근처를 우클릭하거나 Alt+A, 작도를 고르고 ⏰ 버튼으로 만들 수 있어요.</div>`}</div>
    <div class="al-logh"><span>기록</span>${AL.log.length ? '<button id="alLogClr">지우기</button>' : ''}</div>
    <div id="alLog">${AL.log.slice(0, 30).map((l, i) => `<div class="al-lg" data-li="${i}"><span class="t">${fmtTime(l.t)}</span><span><b>${esc(l.symbol)}</b> ${esc(l.tf)} · ${esc(l.text)} <span class="m">@ ${esc(l.price)}</span></span></div>`).join('') || '<div class="al-empty" style="padding:10px">울린 알림이 여기에 남아요</div>'}</div>
    <div class="al-note">앱(창)이 켜져 있는 동안 감시해요. 컴퓨터는 창을 내려놔도 되지만, 폰은 앱을 닫거나 오래 백그라운드에 두면 멈출 수 있어요.</div>`;
}
$('#alPane').addEventListener('click', e => {
  const id = e.target.id;
  if (id === 'alNew') return openAlertModal();
  if (id === 'alPerm') return askNotifyPermission();
  if (id === 'alDev') { LS.set('alerts:device', !alertsDevice()); renderAlerts(); return; }
  if (id === 'alLogClr') { AL.log = []; LS.set('alertLog', []); renderAlerts(); return; }
  const lg = e.target.closest('[data-li]'); if (lg) { goAlertChart(AL.log[+lg.dataset.li]); return; }
  const row = e.target.closest('[data-aid]'); if (!row) return;
  const a = AL.list.find(x => x.id === row.dataset.aid); if (!a) return;
  const act = e.target.closest('[data-act]')?.dataset.act;
  if (act === 'toggle') { a.on = !a.on; if (a.on) delete AL.rt[a.id]; alertsChanged(); }
  else if (act === 'del') { AL.list = AL.list.filter(x => x !== a); delete AL.rt[a.id]; alertsChanged(); }
  else if (act === 'edit') openAlertModal({ edit: a });
  else goAlertChart(a);
});
setInterval(() => { if (rTab === 'al' && !document.hidden) renderAlerts(); }, 30000);

// ── 알림 만들기 / 수정 창 ──
let alDraft = null;
function chartIndsFor(cell) { return (cell ? cell.st.main : []).filter(n => LINE_SRC[n]); }
function paramsOf(cell, n) { return (cell && cell.st.params[n]) || IND_DEF_PARAMS[n]; }
function openAlertModal(opt = {}) {
  closeMenus(); closeSheets && closeSheets();
  const cell = activeCell();
  if (opt.edit) alDraft = clone(opt.edit);
  else {
    const st = cell.st, price = opt.price ?? (cell.lastBar ? cell.lastBar.close : 0);
    alDraft = { market: st.market, symbol: st.symbol, tf: st.tf, kind: 'price', op: 'cross', tgt: { type: 'value', v: +(+price).toFixed(cell.pp) }, amt: 1, bars: 1, freq: 'once', msg: '', sound: true, on: true };
    if (opt.draw) {
      alDraft.tgt = { type: 'draw', key: opt.draw.key, uid: opt.draw.uid, name: opt.draw.name };
      alDraft.op = DRAW_CH.includes(opt.draw.name) ? 'enterCh' : 'cross';
    }
  }
  renderAlertModal();
  $('#alModal').classList.add('show');
}
function renderAlertModal() {
  const d = alDraft, cell = activeCell(), pp = (infoCache[d.market + ':' + d.symbol] || {}).pp ?? cell.pp;
  const inds = chartIndsFor(cell.st.market === d.market && cell.st.symbol === d.symbol ? cell : cell);
  const opt = (v, t, cur) => `<option value="${esc(v)}" ${v === cur ? 'selected' : ''}>${esc(t)}</option>`;
  const srcVal = d.kind === 'ind' ? 'ind:' + d.ind : d.kind === 'bar' ? 'bar' : 'price';
  // 지표 알림은 지금 차트에 띄운 지표만 (수정 중인 알림의 지표는 계속 보이게)
  const indSrc = Object.keys(IND_CONDS).filter(n => cell.st.main.includes(n) || cell.st.sub.includes(n) || (d.kind === 'ind' && d.ind === n));
  const isDraw = d.tgt && d.tgt.type === 'draw';
  const drawCh = isDraw && DRAW_CH.includes(d.tgt.name);
  let html = `<div class="ar"><label>종목</label><div><b>${esc(d.symbol)}</b> <span class="m">${MARKETS[d.market].badge}</span></div></div>
    <div class="ar"><label>타임프레임</label><select id="afTf">${TF_SHOW.map(t => opt(t, t, d.tf)).join('')}</select></div>
    <div class="ar"><label>조건</label><select id="afSrc">${opt('price', '가격', srcVal)}${opt('bar', '봉 마감', srcVal)}${indSrc.map(n => opt('ind:' + n, IND_NAMES[n], srcVal)).join('')}</select></div>
    ${indSrc.length < Object.keys(IND_CONDS).length && d.kind !== 'ind' ? `<div class="ar"><label></label><span class="m" style="font-size:11px">지표 알림은 그 지표를 차트에 띄워야 나와요</span></div>` : ''}`;
  if (d.kind === 'bar') {
    html += `<div class="ar"><label></label><span class="m">${esc(d.tf)} 봉이 마감될 때 울려요</span></div>`;
  } else if (d.kind === 'ind') {
    html += `<div class="ar"><label></label><select id="afCond">${IND_CONDS[d.ind].map(([k, t]) => opt(k, t, d.cond)).join('')}</select></div>`;
  } else {
    const ops = isDraw ? (drawCh ? CH_OPS : LINE_OPS) : [...LINE_OPS, ...CH_OPS, ...MOVE_OPS];
    html += `<div class="ar"><label></label><select id="afOp">${ops.map(o => opt(o, AL_OPS[o], d.op)).join('')}</select></div>`;
    if (LINE_OPS.includes(d.op)) {
      const tv = d.tgt.type === 'value' ? 'value' : d.tgt.type === 'draw' ? 'draw' : `line:${d.tgt.ind}:${d.tgt.key}`;
      html += `<div class="ar"><label>기준</label><select id="afTgt">${isDraw ? opt('draw', '작도: ' + (TK.NAMES[d.tgt.name] || ''), tv) : opt('value', '값 (직접 입력)', tv) +
        inds.map(n => LINE_SRC[n](paramsOf(cell, n)).map(x => opt(`line:${n}:${x.key}`, x.label, tv)).join('')).join('')}</select></div>`;
      if (d.tgt.type === 'value') html += `<div class="ar"><label>값</label><input id="afV" type="number" step="any" value="${d.tgt.v}"></div>`;
    } else if (CH_OPS.includes(d.op)) {
      const tv = d.tgt.type === 'chv' ? 'chv' : d.tgt.type === 'draw' ? 'draw' : 'chind:' + d.tgt.ind;
      html += `<div class="ar"><label>채널</label><select id="afTgt">${isDraw ? opt('draw', '작도: ' + (TK.NAMES[d.tgt.name] || ''), tv) : opt('chv', '직접 입력 (위·아래 값)', tv) +
        inds.filter(n => CH_SRC[n]).map(n => opt('chind:' + n, CH_SRC[n][2], tv)).join('')}</select></div>`;
      if (d.tgt.type === 'chv') html += `<div class="ar"><label>위 / 아래</label><div class="two"><input id="afUp" type="number" step="any" value="${d.tgt.up}"><input id="afDn" type="number" step="any" value="${d.tgt.dn}"></div></div>`;
    } else {
      html += `<div class="ar"><label>${d.op.endsWith('Pct') ? '변화 %' : '변화 가격'}</label><input id="afAmt" type="number" step="any" min="0" value="${d.amt}"></div>
        <div class="ar"><label>봉 개수</label><input id="afBars" type="number" step="1" min="1" value="${d.bars}"></div>`;
    }
  }
  const freqs = d.kind === 'bar' ? [['once', '한 번만'], ['close', '봉 마감마다']] : Object.entries(AL_FREQ);
  html += `<div class="ar"><label>빈도</label><select id="afFreq">${freqs.map(([k, t]) => opt(k, t, d.freq)).join('')}</select></div>
    <div class="ar"><label>메시지</label><input id="afMsg" type="text" placeholder="${esc(describeAlert(d))}" value="${esc(d.msg || '')}"></div>
    <div class="ar"><label>알림 방식</label><div><label class="ck"><input type="checkbox" id="afSound" ${d.sound !== false ? 'checked' : ''}> 소리</label><span class="m">+ 팝업 · 시스템 알림</span></div></div>`;
  $('#alBody').innerHTML = html;
  $('#alTitle').textContent = d.id ? '알림 수정' : '알림 만들기';
  $('#alOk').textContent = d.id ? '저장' : '만들기';
  void pp;
}
function readAlertForm() {
  const d = alDraft, cell = activeCell(), v = id => $(id) ? $(id).value : null;
  d.tf = v('#afTf') || d.tf;
  const src = v('#afSrc'), prevKind = d.kind;
  if (src === 'bar') {
    if (d.kind !== 'bar') { d.kind = 'bar'; d.freq = 'once'; }
  } else if (src && src.startsWith('ind:')) {
    const n = src.slice(4);
    if (d.kind !== 'ind' || d.ind !== n) { d.kind = 'ind'; d.ind = n; d.params = paramsOf(cell, n); d.cond = IND_CONDS[n][0][0]; if (prevKind !== 'ind') d.freq = 'once'; }
    else d.cond = v('#afCond') || d.cond;
  } else if (src === 'price') {
    if (d.kind !== 'price') { d.kind = 'price'; d.op = 'cross'; d.tgt = { type: 'value', v: cell.lastBar ? +cell.lastBar.close.toFixed(cell.pp) : 0 }; d.freq = 'once'; }
    else {
      const prevOp = d.op; d.op = v('#afOp') || d.op;
      const grp = o => LINE_OPS.includes(o) ? 'l' : CH_OPS.includes(o) ? 'c' : 'm';
      const price = cell.lastBar ? cell.lastBar.close : 0;
      if (d.tgt.type !== 'draw' && grp(prevOp) !== grp(d.op)) {
        if (grp(d.op) === 'l') d.tgt = { type: 'value', v: +price.toFixed(cell.pp) };
        else if (grp(d.op) === 'c') d.tgt = { type: 'chv', up: +(price * 1.01).toFixed(cell.pp), dn: +(price * 0.99).toFixed(cell.pp) };
      } else if (d.tgt.type !== 'draw') {
        const tv = v('#afTgt');
        if (tv === 'value') d.tgt = { type: 'value', v: d.tgt.type === 'value' ? +v('#afV') : +price.toFixed(cell.pp) };
        else if (tv && tv.startsWith('line:')) { const [, n, key] = tv.split(':'); d.tgt = { type: 'line', ind: n, key, params: paramsOf(cell, n) }; }
        else if (tv === 'chv') d.tgt = d.tgt.type === 'chv' ? { type: 'chv', up: +v('#afUp'), dn: +v('#afDn') } : { type: 'chv', up: +(price * 1.01).toFixed(cell.pp), dn: +(price * 0.99).toFixed(cell.pp) };
        else if (tv && tv.startsWith('chind:')) { const n = tv.slice(6); d.tgt = { type: 'chind', ind: n, params: paramsOf(cell, n) }; }
      }
      if ($('#afAmt')) d.amt = Math.max(0, +v('#afAmt') || 0);
      if ($('#afBars')) d.bars = Math.max(1, Math.round(+v('#afBars') || 1));
    }
  }
  if (d.kind === prevKind) d.freq = v('#afFreq') || d.freq; // 조건 종류를 바꾼 순간엔 그 종류의 기본 빈도로
  d.msg = (v('#afMsg') || '').trim();
  d.sound = $('#afSound') ? $('#afSound').checked : d.sound;
}
$('#alBody').addEventListener('change', () => { readAlertForm(); renderAlertModal(); });
$('#alOk').onclick = () => {
  readAlertForm();
  const d = alDraft;
  if (d.kind === 'price' && d.tgt.type === 'value' && !(d.tgt.v > 0)) return toast('값을 입력해 주세요');
  if (d.kind === 'price' && MOVE_OPS.includes(d.op) && !(d.amt > 0)) return toast('변화량을 입력해 주세요');
  if (d.id) { const i = AL.list.findIndex(x => x.id === d.id); if (i >= 0) AL.list[i] = { ...d, on: true }; delete AL.rt[d.id]; }
  else AL.list.unshift({ ...d, id: alUid(), created: Date.now(), on: true });
  $('#alModal').classList.remove('show');
  alertsChanged();
  toast(d.id ? '알림을 고쳤어요' : '알림을 만들었어요 ⏰');
  askNotifyPermission();
};
$('#alCancel').onclick = $('#alClose').onclick = () => $('#alModal').classList.remove('show');
$('#alModal').addEventListener('click', e => { if (e.target.id === 'alModal') $('#alModal').classList.remove('show'); });
$('#btnAlert').onclick = () => {
  if (L.wlOpen && rTab === 'al') { L.wlOpen = false; } else { L.wlOpen = true; setRTab('al'); }
  saveLayout(); applyWl();
};
// 선택한 작도에 알림 걸기
function alertSelectedDrawing() {
  const o = selOverlay(); if (!o) return;
  if (!DRAW_LINE.includes(o.name) && !DRAW_CH.includes(o.name)) return toast('이 작도는 알림을 걸 수 없어요');
  const cell = sel.cell;
  cell.saveDrawings(); // 작도 번호(uid)를 저장해 두기
  openAlertModal({ draw: { key: cell.drawKey(), uid: o.extendData.uid, name: o.name } });
}
$('#dbAlert').addEventListener('click', alertSelectedDrawing);

// 차트 우클릭 메뉴: 그 가격에 알림
function openCtxMenu(cell, ev) {
  const r = cell.cv.getBoundingClientRect();
  const pt = cell.chart.convertFromPixel([{ x: ev.clientX - r.left, y: ev.clientY - r.top }], { paneId: 'candle_pane' })[0];
  if (!pt || pt.value == null || isNaN(pt.value)) return;
  const price = +(+pt.value).toFixed(cell.pp), m = $('#ctxMenu');
  m.innerHTML = `<div class="row" data-cx="quick">⏰ ${fmtPrice(price, cell.pp)} 크로싱 알림 바로 추가</div>
    <div class="row" data-cx="dlg">⏰ 알림 만들기… <span class="m">Alt+A</span></div>
    <div class="hr"></div><div class="row" data-cx="list">알림 목록 보기</div>`;
  m.dataset.price = price;
  m.classList.add('show');
  m.style.left = Math.min(ev.clientX, innerWidth - m.offsetWidth - 6) + 'px';
  m.style.top = Math.min(ev.clientY, innerHeight - m.offsetHeight - 6) + 'px';
}
$('#ctxMenu').addEventListener('click', e => {
  e.stopPropagation();
  const r = e.target.closest('[data-cx]'); if (!r) return;
  const price = +$('#ctxMenu').dataset.price, cell = activeCell(), st = cell.st;
  closeMenus();
  if (r.dataset.cx === 'quick') {
    AL.list.unshift({ id: alUid(), created: Date.now(), on: true, market: st.market, symbol: st.symbol, tf: st.tf, kind: 'price', op: 'cross', tgt: { type: 'value', v: price }, freq: 'once', msg: '', sound: true });
    alertsChanged(); toast(`${fmtPrice(price, cell.pp)} 크로싱 알림 추가 ⏰`); askNotifyPermission();
  } else if (r.dataset.cx === 'dlg') openAlertModal({ price });
  else { L.wlOpen = true; setRTab('al'); saveLayout(); applyWl(); if (isMobile()) setView('watch'); }
});

// 알림 가격선 찾기 / 메뉴
function alertLineAt(cell, clientY, tol) {
  const r = cell.cv.getBoundingClientRect(), y = clientY - r.top;
  let best = null;
  for (const o of cell.chart.getOverlays({ groupId: 'alert' })) {
    const p = o.points[0]; if (!p) continue;
    const c = cell.chart.convertToPixel({ timestamp: p.timestamp, value: p.value }, { paneId: 'candle_pane' });
    if (!c || c.y == null) continue;
    const d = Math.abs(c.y - y);
    if (d <= tol && (!best || d < best.d)) best = { d, aid: o.extendData?.aid, which: o.extendData?.which, v: p.value };
  }
  return best && best.aid ? best : null;
}
function openAlertLineMenu(cell, hit, ev) {
  const a = AL.list.find(x => x.id === hit.aid); if (!a) return;
  closeMenus(); try { getSelection().removeAllRanges(); } catch {}
  const m = $('#ctxMenu');
  m.innerHTML = `<div class="t">⏰ ${esc(a.msg || describeAlert(a))}</div>
    <div class="row" data-am="edit">✏️ 알림 수정…</div>
    <div class="row" data-am="off">⏸ 알림 끄기</div>
    <div class="hr"></div><div class="row" data-am="del" style="color:var(--down)">🗑 알림 삭제</div>
    <div class="row" data-am="x" style="color:var(--muted)">취소</div>`;
  m.dataset.aid = a.id;
  m.classList.add('show');
  m.style.left = Math.max(6, Math.min(ev.clientX, innerWidth - m.offsetWidth - 6)) + 'px';
  m.style.top = Math.max(6, Math.min(ev.clientY, innerHeight - m.offsetHeight - 6)) + 'px';
}
$('#ctxMenu').addEventListener('click', e => {
  const r = e.target.closest('[data-am]'); if (!r) return;
  e.stopPropagation(); closeMenus();
  const a = AL.list.find(x => x.id === $('#ctxMenu').dataset.aid); if (!a) return;
  const act = r.dataset.am;
  if (act === 'edit') openAlertModal({ edit: a });
  else if (act === 'off') { a.on = false; alertsChanged(); toast('알림 껐어요'); }
  else if (act === 'del') { AL.list = AL.list.filter(x => x !== a); delete AL.rt[a.id]; alertsChanged(); toast('알림 삭제했어요 🗑'); }
}, true);

// 차트 위 알림 가격선 (끌어서 가격 바꾸기)
klinecharts.registerOverlay({
  name: 'alertLine', totalStep: 2, needDefaultPointFigure: false, needDefaultXAxisFigure: false, needDefaultYAxisFigure: true,
  createPointFigures: ({ coordinates: c, bounding, overlay: o }) => !c.length ? [] : [
    { type: 'line', attrs: { coordinates: [{ x: 0, y: c[0].y }, { x: bounding.width, y: c[0].y }] }, styles: { style: 'dashed', dashedValue: [4, 4], color: '#ff9800', size: 1 } },
    { type: 'text', ignoreEvent: true, attrs: { x: bounding.width - 8, y: c[0].y - 3, text: '⏰ ' + ((o.extendData && o.extendData.text) || ''), align: 'right', baseline: 'bottom' },
      styles: { color: '#ff9800', backgroundColor: 'transparent', borderSize: 0, size: 11, paddingLeft: 0, paddingRight: 0, paddingTop: 0, paddingBottom: 0 } }
  ]
});

// ───────── 기기 동기화 (깃허브 Gist에 저장) ─────────
const Sync = (() => {
  // 동기화 규칙: ① 항상 먼저 받아오고 그다음 올림 ② 시계 대신 버전 번호(v)로 판단
  // ③ 저장 항목(관심종목·레이아웃·종목별 작도·도구 스타일…)마다 따로 비교해서 바뀐 것만 반영
  // ④ 같은 항목을 양쪽에서 바꿨으면 나중에 바꾼 쪽 우선
  const SYNC_KEY = /^(layouts|layout:|draw:|watchlist|wlSort$|toolStyle:|tpl:|groupCur|alerts$|typeFav$|drawFav$)/; // curLayout은 기기마다 따로
  const FILE = 'my-chart-sync.json', DESC = 'my-chart sync (내 차트 동기화 데이터)';
  const API = 'https://api.github.com';
  let busy = false, timer = null, timer2 = null, started = false, again = false;
  const api = { lastError: '' };
  const token = () => localStorage.getItem('sync:token') || '';
  const meta = () => LS.get('sync:meta', {});
  const setMeta = m => LS.set('sync:meta', { ...meta(), ...m });
  const NONE = '∅';
  const h = str => { if (str == null) return NONE; let x = 0; for (let i = 0; i < str.length; i++) x = (x * 31 + str.charCodeAt(i)) | 0; return x + ':' + str.length; };
  function collect() {
    const data = {};
    for (let i = 0; i < localStorage.length; i++) { const k = localStorage.key(i); if (SYNC_KEY.test(k)) data[k] = localStorage.getItem(k); }
    return data;
  }
  const hashes = data => Object.fromEntries(Object.entries(data).map(([k, v]) => [k, h(v)]));
  async function gh(path, opt = {}, tk = token()) {
    const r = await fetch(API + path, { cache: 'no-store', ...opt, headers: { Accept: 'application/vnd.github+json', Authorization: 'Bearer ' + tk, ...(opt.body ? { 'Content-Type': 'application/json' } : {}) } });
    if (r.status === 401) throw new Error('토큰이 틀렸거나 만료됐어요');
    if (r.status === 403 || r.status === 404) throw new Error('토큰에 gist 권한이 없어요 (HTTP ' + r.status + ')');
    if (!r.ok) throw new Error('깃허브 응답 오류 (HTTP ' + r.status + ')');
    return r.status === 204 ? null : r.json();
  }
  async function readRemote(id) {
    const g = await gh('/gists/' + id);
    const f = g.files && g.files[FILE]; if (!f) return { v: 0, data: {}, at: {} };
    let text = f.content;
    if (f.truncated && f.raw_url) text = await (await fetch(f.raw_url, { cache: 'no-store' })).text();
    const j = JSON.parse(text);
    return { v: j.v || 0, data: j.data || {}, at: j.at || {} };
  }
  async function writeRemote(id, doc) {
    await gh('/gists/' + id, { method: 'PATCH', body: JSON.stringify({ files: { [FILE]: { content: JSON.stringify({ app: 'my-chart', ...doc }) } } }) });
  }
  // 받아온 항목을 이 기기에 반영 (앱을 새로고침하지 않고 필요한 부분만 다시 그림)
  function applyLocal(changes) {
    const keys = Object.keys(changes); if (!keys.length) return;
    keys.forEach(k => changes[k] == null ? localStorage.removeItem(k) : localStorage.setItem(k, changes[k]));
    if (keys.some(k => k === 'watchlist' || k === 'watchlists' || k === 'wlSort')) {
      watchlist = LS.get('watchlist', []); wlLists = LS.get('watchlists', []); wlSort = LS.get('wlSort', {});
      if (!listById(wlCur)) wlCur = 'main';
      renderWatchlist(); connectWatchlist();
    }
    if (keys.includes('typeFav')) updateTypeBtn();
    if (keys.includes('drawFav')) renderLeft();
    if (keys.includes('alerts')) { AL.list = LS.get('alerts', []); AL.rt = {}; renderAlerts(); syncFeeds(); cells.forEach(c => c.renderAlertMarks()); }
    if (keys.includes('groupCur')) { Object.keys(groupCur).forEach(k => delete groupCur[k]); Object.assign(groupCur, LS.get('groupCur', {})); renderLeft(); }
    if (keys.includes('layouts') || keys.includes('layout:' + curLayout)) {
      layouts = LS.get('layouts', layouts);
      if (!layouts.some(l => l.id === curLayout)) curLayout = layouts[0].id;
      loadLayout(curLayout);
    } else cells.forEach(c => { if (keys.includes(c.drawKey())) c.restoreDrawings(); });
    toast('다른 기기 변경 내용을 받아왔어요');
  }
  // 한 번의 동기화: 받기 → 항목별 비교 → 이 기기 반영 → (바뀐 게 있으면) 올리기
  async function sync(force) {
    const m = meta(); if (!token() || !m.gistId) return;
    if (busy) { again = true; return; }
    busy = true;
    try {
      const remote = await readRemote(m.gistId);
      const local = collect(), base = m.base || {}, dirtyAt = m.dirtyAt || {};
      const now = Date.now();
      const take = {}, merged = { ...remote.data }, at = { ...remote.at };
      let push = false;
      const keys = new Set([...Object.keys(local), ...Object.keys(remote.data), ...Object.keys(base)]);
      for (const k of keys) {
        const lv = local[k], rv = remote.data[k];
        const lh = h(lv), rh = h(rv), bh = base[k] || NONE;
        if (lh === rh) continue;
        const lChanged = lh !== bh, rChanged = rh !== bh;
        let useLocal;
        if (lChanged && !rChanged) useLocal = true;
        else if (rChanged && !lChanged) useLocal = false;
        else useLocal = (dirtyAt[k] || 0) > (remote.at[k] || 0); // 둘 다 바뀜 → 나중에 바꾼 쪽
        if (useLocal) { if (lv == null) delete merged[k]; else merged[k] = lv; at[k] = dirtyAt[k] || now; push = true; }
        else take[k] = rv == null ? null : rv;
      }
      let ver = remote.v;
      if (push) { ver = remote.v + 1; await writeRemote(m.gistId, { v: ver, at, data: merged }); }
      applyLocal(take);
      setMeta({ ver, base: hashes(merged), dirtyAt: {}, lastSyncAt: now });
      api.lastError = '';
      if (force) toast(push || Object.keys(take).length ? '동기화 완료' : '이미 최신이에요');
    } catch (e) { api.lastError = e.message; if (force) toast('동기화 실패: ' + e.message); }
    finally {
      busy = false;
      if (again) { again = false; setTimeout(() => sync(), 300); }
    }
  }
  // 4초마다: 이 기기에서 바뀐 항목이 있으면 동기화 (먼저 받고 올림)
  function tick() {
    const m = meta(); if (!m.gistId || document.hidden) return;
    const base = m.base || {}, local = collect(), dirtyAt = { ...(m.dirtyAt || {}) };
    let dirty = false;
    for (const k of new Set([...Object.keys(local), ...Object.keys(base)])) {
      if (h(local[k]) !== (base[k] || NONE)) { dirty = true; if (!dirtyAt[k]) dirtyAt[k] = Date.now(); }
    }
    if (dirty) { setMeta({ dirtyAt }); sync(); }
  }
  async function connect(tk) {
    const user = await gh('/user', {}, tk);
    let found = null;
    for (let page = 1; page <= 5 && !found; page++) {
      const list = await gh('/gists?per_page=100&page=' + page, {}, tk);
      found = list.find(g => g.files && g.files[FILE]);
      if (list.length < 100) break;
    }
    localStorage.setItem('sync:token', tk);
    api.lastError = '';
    if (found) {
      setMeta({ gistId: found.id, user: user.login });
      const remote = await readRemote(found.id);
      if (confirm('다른 기기에서 저장한 동기화 데이터가 있어요.\n\n[확인] 그 데이터를 이 기기로 가져오기\n[취소] 이 기기 데이터로 덮어쓰기')) {
        const local = collect(), take = {};
        new Set([...Object.keys(local), ...Object.keys(remote.data)]).forEach(k => { if (local[k] !== remote.data[k]) take[k] = remote.data[k] ?? null; });
        applyLocal(take);
        setMeta({ ver: remote.v, base: hashes(remote.data), dirtyAt: {}, lastSyncAt: Date.now() });
      } else {
        const data = collect(), now = Date.now();
        await writeRemote(found.id, { v: remote.v + 1, at: Object.fromEntries(Object.keys(data).map(k => [k, now])), data });
        setMeta({ ver: remote.v + 1, base: hashes(data), dirtyAt: {}, lastSyncAt: now });
      }
    } else {
      const data = collect(), now = Date.now();
      const g = await gh('/gists', { method: 'POST', body: JSON.stringify({ description: DESC, public: false, files: { [FILE]: { content: JSON.stringify({ app: 'my-chart', v: 1, at: Object.fromEntries(Object.keys(data).map(k => [k, now])), data }) } } }) }, tk);
      setMeta({ gistId: g.id, user: user.login, ver: 1, base: hashes(data), dirtyAt: {}, lastSyncAt: now });
    }
    start();
  }
  // 예전 방식(통째로 저장)에서 넘어올 때 기준점 만들기
  async function migrate() {
    const m = meta(); if (m.base || !m.gistId) return;
    const remote = await readRemote(m.gistId), local = collect();
    const localUnchanged = m.lastHash && (() => { const keys = Object.keys(local).sort(); const o = {}; keys.forEach(k => { o[k] = local[k]; }); const str = JSON.stringify(o); let x = 0; for (let i = 0; i < str.length; i++) x = (x * 31 + str.charCodeAt(i)) | 0; return (x + ':' + str.length) === m.lastHash; })();
    // 이 기기가 마지막 동기화 뒤로 안 바뀌었으면 → 다른 기기 것이 최신으로 간주
    setMeta({ base: localUnchanged ? hashes(local) : hashes(remote.data), dirtyAt: {} });
  }
  function start() {
    if (started) return; started = true;
    timer = setInterval(tick, 4000);
    timer2 = setInterval(() => { if (!document.hidden) sync(); }, 60000);
    document.addEventListener('visibilitychange', () => { if (!document.hidden) sync(); });
  }
  function disconnect() { clearInterval(timer); clearInterval(timer2); started = false; localStorage.removeItem('sync:token'); localStorage.removeItem('sync:meta'); }
  async function init() {
    if (!token() || !meta().gistId) return;
    try { await migrate(); } catch (e) { api.lastError = e.message; }
    await sync();   // 켜자마자 먼저 받아오기
    start();
  }
  return Object.assign(api, { token, meta, connect, sync, pull: f => sync(f), push: () => sync(), disconnect, init });
})();

// 24시간 등락 기준값 1분마다 새로 고침
setInterval(() => { if (!document.hidden) cells.forEach(c => c.fetch24()); }, 60000);

// ───────── 폰 전용 화면 (트뷰 모바일처럼) ─────────
const MQ = matchMedia('(max-width: 760px), (max-height: 500px) and (pointer: coarse)');
let mView = 'chart';
function isMobile() { return MQ.matches; }
const NAV_IC = {
  watch: '<svg viewBox="0 0 24 24"><path d="M4 6h16M4 12h16M4 18h10"/></svg>',
  chart: '<svg viewBox="0 0 24 24"><path d="M7 3v4M7 15v5M17 6v3M17 17v3"/><rect x="5" y="7" width="4" height="8"/><rect x="15" y="9" width="4" height="8"/></svg>',
  draw: '<svg viewBox="0 0 24 24"><path d="M4 20l4-1L19 8l-3-3L5 16z"/><path d="M14 7l3 3"/></svg>',
  ind: '<svg viewBox="0 0 24 24"><path d="M3 17l5-6 4 4 8-9"/><path d="M3 21h18"/></svg>',
  more: '<svg viewBox="0 0 24 24"><circle cx="5" cy="12" r="1.5"/><circle cx="12" cy="12" r="1.5"/><circle cx="19" cy="12" r="1.5"/></svg>'
};
function renderNav() {
  $('#mnav').innerHTML = [['watch', '관심종목'], ['chart', '차트'], ['draw', '작도'], ['ind', '지표'], ['more', '메뉴']]
    .map(([k, t]) => `<button data-nav="${k}" class="${(k === mView) ? 'on' : ''}">${NAV_IC[k]}<span>${t}</span></button>`).join('');
}
function setView(v) { mView = v; renderNav(); applyWl(); }
function closeSheets() { document.querySelectorAll('.sheet').forEach(s => s.classList.remove('show')); $('#sheetDim').classList.remove('show'); }
function openSheet(id, render) { closeMenus(); render(); $('#sheetDim').classList.add('show'); $(id).classList.add('show'); }
$('#sheetDim').onclick = closeSheets;
$('#mnav').addEventListener('click', e => {
  const b = e.target.closest('[data-nav]'); if (!b) return;
  const k = b.dataset.nav;
  closeSheets(); closeMenus(); $('#symPanel').classList.remove('show');
  if (k === 'watch') setView(mView === 'watch' ? 'chart' : 'watch');
  else if (k === 'chart') setView('chart');
  else if (k === 'draw') { setView('chart'); openSheet('#toolSheet', renderToolSheet); }
  else if (k === 'ind') { setView('chart'); openIndModal(); }
  else if (k === 'more') openSheet('#moreSheet', renderMoreSheet);
});
function renderToolSheet() {
  const favs = drawFavs();
  const tbtn = (t, star) => `<button data-st="${t}" class="${t === activeTool ? 'on' : ''}">${TK.ICONS[t]}<span>${TK.NAMES[t]}</span>${star ? `<i class="dfav ${favs.includes(t) ? 'on' : ''}" data-dfav="${t}">${favs.includes(t) ? '★' : '☆'}</i>` : ''}</button>`;
  $('#toolSheet').innerHTML = '<div class="grab"></div>' +
    `<h5>★ 즐겨찾기</h5>` + (favs.length ? `<div class="tgrid">${favs.map(t => tbtn(t, false)).join('')}</div>` : '') +
    TK.GROUPS.map(g => `<h5>${g.title}</h5><div class="tgrid">${g.tools.map(t => tbtn(t, true)).join('')}</div>`).join('') +
    `<h5>작도 관리</h5><div class="tgrid">
      <button data-sa="favbar" class="${favBarOn() ? 'on' : ''}"><span style="font-size:20px">★</span><span>즐겨찾기 툴바${favBarOn() ? ' 끄기' : ' 켜기'}</span></button>
      <button data-sa="magnet" class="${L.magnet !== 'off' ? 'on' : ''}"><span style="font-size:20px">🧲</span><span>자석: ${{ off: '끔', weak: '약', strong: '강' }[L.magnet]}</span></button>
      <button data-sa="lock" class="${L.lockAll ? 'on' : ''}"><span style="font-size:20px">🔒</span><span>${L.lockAll ? '잠금 풀기' : '모두 잠금'}</span></button>
      <button data-sa="hide" class="${drawHidden ? 'on' : ''}"><span style="font-size:20px">👁</span><span>${drawHidden ? '보이기' : '숨기기'}</span></button>
      <button data-sa="tree"><span style="font-size:20px">☰</span><span>작도 목록</span></button>
      <button data-sa="clear"><span style="font-size:20px">🗑</span><span>이 종목 전체 삭제</span></button></div>`;
}
$('#toolSheet').addEventListener('click', e => {
  const f = e.target.closest('[data-dfav]');
  if (f) { e.stopPropagation(); const sc = $('#toolSheet').scrollTop; toggleDrawFav(f.dataset.dfav); renderToolSheet(); $('#toolSheet').scrollTop = sc; return; }
  const t = e.target.closest('[data-st]');
  if (t) { closeSheets(); startTool(t.dataset.st); return; }
  const a = e.target.closest('[data-sa]'); if (!a) return;
  if (a.dataset.sa === 'tree') { closeSheets(); openObjTree(); return; }
  if (a.dataset.sa === 'favbar') { setFavBarOn(!favBarOn()); renderFavBar(); renderToolSheet(); return; }
  const id = { magnet: 'btnMagnet', lock: 'btnLock', hide: 'btnHideDraw', clear: 'btnClearDraw' }[a.dataset.sa];
  $('#' + id).click();
  renderToolSheet();
});
function renderMoreSheet() {
  const n = GRIDS[L.grid];
  $('#moreSheet').innerHTML = `<div class="grab"></div>
    <div class="mrow" data-m="alert">⏰ 알림 만들기</div>
    <div class="mrow" data-m="alerts">🔔 알림 목록${AL.list.filter(a => a.on).length ? ` · ${AL.list.filter(a => a.on).length}개 켜짐` : ''}</div>
    <div class="mrow" data-m="tx">📉 추세 소진 판정판</div>
    <div class="mrow" data-m="replay">⏪ ${R.on ? '리플레이 종료' : '리플레이'}</div>
    <div class="mrow" data-m="settings">⚙ 차트 설정</div>
    <div class="mrow" data-m="layout">▦ 레이아웃 · <b>${esc(layoutName())}</b></div>
    <div class="mrow" data-m="grid">⊞ 화면 분할 · ${n}칸</div>
    <div class="mrow" data-m="star">${editList().items.some(w => w.market === activeCell().st.market && w.symbol === activeCell().st.symbol) ? '★ 관심종목에서 빼기' : '☆ 관심종목에 추가'}</div>`;
}
$('#moreSheet').addEventListener('click', e => {
  const r = e.target.closest('[data-m]'); if (!r) return;
  const m = r.dataset.m; closeSheets(); setView('chart');
  if (m === 'replay') R.on ? exitReplay() : beginPick();
  else if (m === 'alert') openAlertModal();
  else if (m === 'alerts') { setRTab('al'); setView('watch'); }
  else if (m === 'tx') { if (typeof txToggle === 'function') txToggle(); }
  else if (m === 'settings') openSetModal();
  else if (m === 'layout') setTimeout(() => toggleMenu($('#layMenu'), $('#symBtn'), renderLayMenu), 0);
  else if (m === 'grid') setTimeout(() => toggleMenu($('#gridMenu'), $('#symBtn'), renderGridMenu), 0);
  else if (m === 'star') { const st = activeCell().st; toggleWatch(st.market, st.symbol); toast('관심종목 변경됨'); }
});
// 타임프레임 버튼 / 분할 칸 바꾸기
function updateMobileBar() {
  if (!L || !cells.length) return;
  $('#mTf').textContent = activeCell().st.tf;
  const n = cells.length;
  void n;
}
$('#mTf').onclick = e => {
  e.stopPropagation();
  toggleMenu($('#tfMenu'), e.currentTarget, () => {
    const cur = activeCell().st.tf;
    $('#tfMenu').innerHTML = `<div class="t">타임프레임</div><div class="gridpick">${TF_SHOW.map(t => `<button data-tf="${t}" class="${t === cur ? 'on' : ''}">${t}</button>`).join('')}</div>`;
  });
  const m = $('#tfMenu'); m.style.left = Math.max(4, Math.min(m.getBoundingClientRect().left, innerWidth - m.offsetWidth - 6)) + 'px';
};
$('#tfMenu').addEventListener('click', e => { const b = e.target.closest('[data-tf]'); if (b) { changeTf(b.dataset.tf); closeMenus(); } });
$('#mPrev').onclick = () => wlNav(-1);
$('#mNext').onclick = () => wlNav(1);
// 관심종목 화면에서 종목을 고르면 차트로 돌아가기
$('#wl').addEventListener('click', e => { if (isMobile() && e.target.closest('.wl-row[data-k]') && !e.target.closest('[data-del],[data-star]')) setView('chart'); });
// 폰에서 그리는 중에는 위에 안내 + 취소 버튼
let drawHintOn = false;
function drawHint(name) {
  if (!isMobile() || picking) { if (drawHintOn) { $('#hint').classList.remove('show'); drawHintOn = false; } return; }
  if (name) {
    $('#hintText').textContent = TK.NAMES[name] || '';
    $('#hintExtra').innerHTML = '';
    $('#hint').classList.add('show'); drawHintOn = true;
  } else if (drawHintOn) { $('#hint').classList.remove('show'); drawHintOn = false; }
}
$('#hintCancel').addEventListener('click', () => { if (drawHintOn) cancelDrawing(); });
function applyMobile() {
  document.body.classList.toggle('mobile', isMobile());
  if (!isMobile()) mView = 'chart';
  renderNav(); applyWl(); updateMobileBar(); try { renderFavBar(); } catch {}
  setTimeout(() => cells.forEach(c => { c.chart.resize(); c.fitPanes(); }), 60);
}
MQ.addEventListener('change', applyMobile);

// ───────── 시작 ─────────
let rsTimer;
window.addEventListener('resize', () => { clearTimeout(rsTimer); rsTimer = setTimeout(() => cells.forEach(c => c.chart.resize()), 50); });
let fitTimer;
new ResizeObserver(() => { cells.forEach(c => c.chart.resize()); clearTimeout(fitTimer); fitTimer = setTimeout(() => cells.forEach(c => c.fitPanes()), 150); }).observe($('#grid'));
connectWatchlist();
renderLeft();
renderAlerts(); syncFeeds();
document.body.classList.toggle('mobile', isMobile()); renderNav();
loadLayout(curLayout);
applyMobile();
if (innerWidth < 700 && !LS.get('seen', false)) { L.wlOpen = false; applyWl(); }
LS.set('seen', true);
Sync.init();
if (MOCK) toast('테스트 모드 (가짜 데이터)');
window.__startTool = startTool; window.__wl = { setWlPrice, renderWatchlist, autoItems, setWlCur }; window.__AL = AL; window.__feeds = Feeds; window.__alertsChanged = alertsChanged;
window.__cells = () => cells; window.__L = () => L; window.__sync = Sync;
Object.defineProperty(window, '__chart', { get: () => activeCell().chart });
// ───────── 추세 소진 반등 매매론: 다중 시간봉 판정판 + 신호 알림 ─────────
// 기본값: ADX(DMI) 14 · CCI 20 · 기준 L=37 · 유효 K=50봉
// 자리: 일·4h·1h·30m(완성봉) 모두 추세 소진(같은 방향) + CCI ≤ -100(롱) / ≥ +100(숏)
// 준비: 5분 CCI가 최근 3봉 안에 -150~-100(롱) / +100~+150(숏)
// 방아쇠: 1분 CCI가 -100 위로(롱) / +100 아래로(숏) 다시 들어옴
const TX = {
  cfg: Object.assign({ adx: 14, cci: 20, L: 37, K: 50 }, LS.get('txCfg', {})),
  big: ['1d', '4h', '1h', '30m'], small: ['5m', '1m'],
  cache: {}, watch: LS.get('txWatch', []), fired: {}, open: false, timer: null, mon: null
};
const TF_KO = { '1d': '일봉', '4h': '4시간', '1h': '1시간', '30m': '30분', '5m': '5분', '1m': '1분' };

function txDMI(b, n) {
  const N = b.length, adx = Array(N).fill(null), pdi = Array(N).fill(null), mdi = Array(N).fill(null);
  let sT = 0, sP = 0, sM = 0, sDX = 0, cDX = 0, a = null;
  for (let i = 1; i < N; i++) {
    const h = b[i].high, l = b[i].low, pc = b[i - 1].close, up = h - b[i - 1].high, dn = b[i - 1].low - l;
    const T = Math.max(h - l, Math.abs(h - pc), Math.abs(l - pc)), P = up > dn && up > 0 ? up : 0, M = dn > up && dn > 0 ? dn : 0;
    if (i <= n) { sT += T / n; sP += P / n; sM += M / n; if (i < n) continue; }
    else { sT = (sT * (n - 1) + T) / n; sP = (sP * (n - 1) + P) / n; sM = (sM * (n - 1) + M) / n; }
    const p = sT ? 100 * sP / sT : 0, m = sT ? 100 * sM / sT : 0, dx = p + m ? 100 * Math.abs(p - m) / (p + m) : 0;
    pdi[i] = p; mdi[i] = m;
    if (a == null) { sDX += dx; cDX++; if (cDX === n) { a = sDX / n; adx[i] = a; } }
    else { a = (a * (n - 1) + dx) / n; adx[i] = a; }
  }
  return { adx, pdi, mdi };
}
function txCCI(b, n) {
  const N = b.length, out = Array(N).fill(null), tp = b.map(x => (x.high + x.low + x.close) / 3);
  for (let i = n - 1; i < N; i++) {
    let s = 0; for (let j = i - n + 1; j <= i; j++) s += tp[j];
    const ma = s / n; let md = 0; for (let j = i - n + 1; j <= i; j++) md += Math.abs(tp[j] - ma); md /= n;
    out[i] = md ? (tp[i] - ma) / (0.015 * md) : 0;
  }
  return out;
}
// 네 가지 확인
function txExhaust(d, e, L, K) {
  const { adx, pdi, mdi } = d;
  if (e < 0 || adx[e] == null) return { st: 'na' };
  if (adx[e] >= L) return { st: 'strong', adx: adx[e] };
  let j = e - 1; while (j >= 0 && adx[j] != null && adx[j] < L) j--;
  if (j < 0 || adx[j] == null) return { st: 'none', adx: adx[e] };
  const since = e - j;
  if (since > K) return { st: 'old', adx: adx[e], since };
  let s = j, p = j; while (s - 1 >= 0 && adx[s - 1] != null && adx[s - 1] >= L) { s--; if (adx[s] > adx[p]) p = s; }
  return { st: 'ex', adx: adx[e], since, side: mdi[p] > pdi[p] ? 'long' : 'short' };
}
async function txBars(market, symbol, tf, maxAge) {
  const k = market + ':' + symbol + ':' + tf, c = TX.cache[k];
  if (c && Date.now() - c.t < maxAge) return c.bars;
  const bars = await fetchKlines(market, symbol, tf, { limit: tf === '1m' || tf === '5m' ? 150 : 400 });
  TX.cache[k] = { t: Date.now(), bars };
  return bars;
}
async function txEval(market, symbol) {
  const { adx: na, cci: nc, L, K } = TX.cfg, now = Date.now(), rows = {};
  for (const tf of TX.big) {
    const b = await txBars(market, symbol, tf, 60000);
    const last = b[b.length - 1], e = last && last.timestamp + TFS[tf][1] > now ? b.length - 2 : b.length - 1; // 완성봉
    const ex = txExhaust(txDMI(b, na), e, L, K), cc = txCCI(b, nc)[e];
    rows[tf] = { ...ex, cci: cc };
  }
  for (const tf of TX.small) {
    const b = await txBars(market, symbol, tf, tf === '1m' ? 4000 : 8000), cc = txCCI(b, nc), N = b.length;
    rows[tf] = { cci: cc[N - 1], prev: cc[N - 2], last3: [cc[N - 1], cc[N - 2], cc[N - 3]], bar: b[N - 1] };
  }
  const sig = side => {
    const s = side === 'long' ? 1 : -1;
    const spot = TX.big.every(tf => rows[tf].st === 'ex' && rows[tf].side === side && rows[tf].cci != null && rows[tf].cci * s <= -100);
    const prep = rows['5m'].last3.some(v => v != null && v * s <= -100 && v * s >= -150);
    const r1 = rows['1m'], fire = r1.prev != null && r1.cci != null && r1.prev * s <= -100 && r1.cci * s > -100;
    return { spot, prep, fire, all: spot && prep && fire };
  };
  return { rows, long: sig('long'), short: sig('short'), price: rows['1m'].bar && rows['1m'].bar.close, t: now };
}

// ── 판정판 ──
function txPanel() {
  let p = $('#txPanel'); if (p) return p;
  p = document.createElement('div'); p.id = 'txPanel'; document.body.appendChild(p);
  const pos = LS.get('txPos', null); if (pos) { p.style.left = pos.x + 'px'; p.style.top = pos.y + 'px'; p.style.right = 'auto'; }
  let d = null;
  p.addEventListener('pointerdown', e => { if (!e.target.closest('.txh') || e.target.closest('button')) return; const r = p.getBoundingClientRect(); d = { dx: e.clientX - r.left, dy: e.clientY - r.top }; p.setPointerCapture(e.pointerId); });
  p.addEventListener('pointermove', e => { if (!d) return; p.style.right = 'auto'; p.style.left = Math.max(0, Math.min(innerWidth - p.offsetWidth, e.clientX - d.dx)) + 'px'; p.style.top = Math.max(0, Math.min(innerHeight - 40, e.clientY - d.dy)) + 'px'; });
  const end = () => { if (!d) return; d = null; LS.set('txPos', { x: parseInt(p.style.left), y: parseInt(p.style.top) }); };
  p.addEventListener('pointerup', end); p.addEventListener('pointercancel', end);
  p.addEventListener('click', e => {
    const b = e.target.closest('[data-tx]'); if (!b) return;
    const st = activeCell().st, k = st.market + ':' + st.symbol;
    if (b.dataset.tx === 'close') txToggle(false);
    else if (b.dataset.tx === 'watch') {
      const i = TX.watch.findIndex(w => w.market + ':' + w.symbol === k);
      if (i >= 0) TX.watch.splice(i, 1); else { TX.watch.push({ market: st.market, symbol: st.symbol }); askNotifyPermission(); }
      LS.set('txWatch', TX.watch); txMonitor(); txRender(TX.last);
    } else if (b.dataset.tx === 'cfg') { p.classList.toggle('cfg'); }
  });
  p.addEventListener('change', e => {
    const k = e.target.dataset.txc; if (!k) return;
    const v = Math.max(1, Math.round(+e.target.value || 0)); TX.cfg[k] = v; LS.set('txCfg', TX.cfg); TX.cache = {}; txTick();
  });
  return p;
}
function txRender(res) {
  const p = txPanel(), st = activeCell().st, k = st.market + ':' + st.symbol;
  const watching = TX.watch.some(w => w.market + ':' + w.symbol === k);
  const f = v => v == null ? '—' : (Math.abs(v) >= 100 ? Math.round(v) : v.toFixed(1));
  const exTxt = r => r.st === 'ex' ? `<b class="${r.side}">${r.side === 'long' ? '롱' : '숏'} 소진</b> <span class="m">${r.since}봉 전</span>` : r.st === 'strong' ? '<span class="m">추세 진행 중</span>' : r.st === 'old' ? `<span class="m">${r.since}봉 지남</span>` : r.st === 'na' ? '<span class="m">—</span>' : '<span class="m">강한 추세 없음</span>';
  const chk = b => b ? '<b class="ok">✓</b>' : '<span class="m">✗</span>';
  let body = '';
  if (!res) body = `<div class="m" style="padding:10px">계산 중…</div>`;
  else {
    const R = res.rows;
    body = `<table><tr><th>시간봉</th><th>ADX</th><th>상태</th><th>CCI</th></tr>` +
      TX.big.map(tf => `<tr><td>${TF_KO[tf]}</td><td>${f(R[tf].adx)}</td><td>${exTxt(R[tf])}</td><td class="${R[tf].cci <= -100 ? 'long' : R[tf].cci >= 100 ? 'short' : ''}">${f(R[tf].cci)}</td></tr>`).join('') +
      TX.small.map(tf => `<tr><td>${TF_KO[tf]}</td><td></td><td></td><td class="${R[tf].cci <= -100 ? 'long' : R[tf].cci >= 100 ? 'short' : ''}">${f(R[tf].cci)}</td></tr>`).join('') + `</table>` +
      ['long', 'short'].map(sd => { const s = res[sd]; return `<div class="txs ${s.all ? 'hit ' + sd : ''}"><b class="${sd}">${sd === 'long' ? '롱' : '숏'}</b> 자리 ${chk(s.spot)} 준비 ${chk(s.prep)} 방아쇠 ${chk(s.fire)}</div>`; }).join('');
  }
  p.innerHTML = `<div class="txh"><b>추세 소진</b> <span class="m">${esc(symShow(st.market, st.symbol))}</span><span style="flex:1"></span>
      <button data-tx="watch" class="${watching ? 'on' : ''}" title="이 종목 신호 알림">🔔</button><button data-tx="cfg" title="설정">⚙</button><button data-tx="close" title="닫기">✕</button></div>
    <div class="txc">${[['adx', 'ADX'], ['cci', 'CCI'], ['L', '기준 L'], ['K', '유효 K']].map(([k2, t]) => `<label>${t} <input type="number" data-txc="${k2}" value="${TX.cfg[k2]}"></label>`).join('')}</div>${body}`;
}
async function txTick() {
  if (!TX.open) return;
  const st = activeCell().st, key = st.market + ':' + st.symbol;
  try { const r = await txEval(st.market, st.symbol); if (activeCell().st.market + ':' + activeCell().st.symbol !== key) return; TX.last = r; txRender(r); txCheck(st.market, st.symbol, r); }
  catch { if (!TX.last) txRender(null); }
}
function txToggle(on) {
  TX.open = on == null ? !TX.open : on; LS.set('txOpen', TX.open);
  const p = txPanel(); p.style.display = TX.open ? '' : 'none';
  document.querySelectorAll('#btnTx').forEach(b => b.classList.toggle('on', TX.open));
  clearInterval(TX.timer);
  if (TX.open) { TX.last = null; txRender(null); txTick(); TX.timer = setInterval(txTick, 5000); }
}
// 신호 알림 (1분봉 하나에 한 번)
function txCheck(market, symbol, r) {
  if (!TX.watch.some(w => w.market === market && w.symbol === symbol)) return;
  for (const sd of ['long', 'short']) {
    if (!r[sd].all) continue;
    const bt = r.rows['1m'].bar ? r.rows['1m'].bar.timestamp : 0, k = market + ':' + symbol + ':' + sd;
    if (TX.fired[k] === bt) continue; TX.fired[k] = bt;
    const a = { id: 'tx-' + k, market, symbol, tf: '1m', msg: `추세 소진 ${sd === 'long' ? '롱' : '숏'} 신호 (자리·준비·방아쇠)`, freq: 'every', sound: true };
    fireAlert(a, { timestamp: bt, close: r.price });
  }
}
function txMonitor() {
  clearInterval(TX.mon);
  if (!TX.watch.length) return;
  const run = async () => {
    const cur = activeCell().st;
    for (const w of TX.watch) {
      if (TX.open && w.market === cur.market && w.symbol === cur.symbol) continue; // 판정판이 이미 보고 있음
      try { txCheck(w.market, w.symbol, await txEval(w.market, w.symbol)); } catch {}
    }
  };
  run(); TX.mon = setInterval(run, 10000);
}
// 버튼
(() => {
  const top = $('#btnAlert');
  if (top) { const b = document.createElement('button'); b.id = 'btnTx'; b.className = 'donly'; b.title = '추세 소진 판정판'; b.textContent = '📉 소진'; top.after(b); b.addEventListener('click', () => txToggle()); }
  if (LS.get('txOpen', false)) setTimeout(() => txToggle(true), 1500);
  txMonitor();
  // 종목 바뀌면 바로 다시 계산
  let lastKey = '';
  setInterval(() => { const st = activeCell().st, k = st.market + ':' + st.symbol; if (k !== lastKey) { lastKey = k; if (TX.open) { TX.last = null; txRender(null); txTick(); } } }, 700);
})();
window.__tx = { TX, txToggle, txExhaust, txDMI, txCCI, txEval };
})();

// 폰은 세로 고정(매니페스트), 태블릿은 회전 허용
try {
  if (Math.min(screen.width, screen.height) >= 600 && screen.orientation && screen.orientation.lock)
    screen.orientation.lock('any').catch(() => {});
} catch {}
