import './style.css';

const $ = (s, root = document) => root.querySelector(s);
const fmt = (n) => new Intl.NumberFormat('en-IN').format(n);
const pct = (n) => `${n.toFixed(1)}%`;
const money = (n) => '₹' + Math.round(n).toLocaleString('en-IN');
const ZONES = ['Central','North','South','East','West','Outer'];
const CHANNELS = ['Organic','Paid Search','Referral','Push'];
const DEVICES = ['Android','iOS','Web'];
const CATEGORIES = ['Fresh','Dairy','Snacks','Beverages','Household','Personal Care'];

function seeded(seed = 42) {
  let state = seed >>> 0;
  return () => {
    state = (state * 1664525 + 1013904223) >>> 0;
    return state / 4294967296;
  };
}
function gaussian(rand, mean, sd) {
  const a = Math.max(rand(), 1e-9), b = rand();
  return mean + sd * Math.sqrt(-2 * Math.log(a)) * Math.cos(2 * Math.PI * b);
}
function makeData() {
  const rand = seeded(42);
  const start = new Date('2025-01-01T00:00:00');
  const days = 90;
  const orders = [];
  for (let i = 0; i < 25000; i++) {
    const day = Math.floor(rand() * days);
    const hour = Math.floor(rand() * 24);
    const zoneIndex = Math.floor(rand() * ZONES.length);
    const zone = ZONES[zoneIndex];
    const peak = (hour >= 12 && hour <= 14) || (hour >= 18 && hour <= 22);
    const weekend = (new Date(start.getTime() + day * 86400000).getDay() % 6) === 0;
    const prep = Math.max(1.5, gaussian(rand, 6.5 + (peak ? 1.1 : 0) + (weekend ? .4 : 0), 2.2));
    const dispatch = Math.max(.5, gaussian(rand, 2.2, .9));
    const travel = Math.max(2, gaussian(rand, 10.4 + zoneIndex * .58 + (peak ? 1.8 : 0), 4.4));
    const promised = [20,25,30,35][Math.floor(rand()*4)];
    const delivered = rand() > .045;
    const duration = prep + dispatch + travel;
    orders.push({
      id: i + 1, day, hour, zone, store: `ST-${String(Math.floor(rand()*18)+1).padStart(2,'0')}`,
      status: delivered ? 'Delivered' : 'Cancelled', peak,
      prep, dispatch, travel, duration, promised,
      onTime: delivered && duration <= promised,
      value: 180 + rand() * 720,
      category: CATEGORIES[Math.floor(rand()*CATEGORIES.length)],
      unavailable: rand() < .01,
      stockout: rand() < .075
    });
  }
  const sessions = Array.from({length: 36250}, (_, i) => {
    const r = rand();
    return {id:i+1, channel:CHANNELS[Math.floor(rand()*4)], device:DEVICES[Math.floor(rand()*3)],
      outcome:r < .30 ? 'Browsed' : r < .57 ? 'Cart' : r < .77 ? 'Checkout' : 'Ordered'};
  });
  return {orders, sessions};
}
const DATA = makeData();
let state = { zone:'All zones', period:'90d', page:'overview' };
const periodDays = () => state.period === '30d' ? 30 : state.period === '7d' ? 7 : 90;
const selectedOrders = () => DATA.orders.filter(o => o.day >= 90-periodDays() && (state.zone === 'All zones' || o.zone === state.zone));
const delivered = (rows) => rows.filter(o => o.status === 'Delivered');
const average = (arr, fn) => arr.length ? arr.reduce((s,x)=>s+fn(x),0)/arr.length : 0;
const median = (arr) => { const a=arr.map(x=>x.duration).sort((x,y)=>x-y); return a.length ? (a.length%2 ? a[(a.length-1)/2] : (a[a.length/2-1]+a[a.length/2])/2) : 0; };\nconst quantile = (arr, q) => {
  if (!arr.length) return 0;
  const a = arr.map(x=>x.duration).sort((x,y)=>x-y);
  return a[Math.min(a.length-1, Math.floor((a.length-1)*q))];
};
const dayLabel = (day) => new Date(new Date('2025-01-01T00:00:00').getTime()+day*86400000).toLocaleDateString('en-IN',{day:'2-digit',month:'short'});
const svg = (inner, view='0 0 640 240') => `<svg viewBox="${view}" role="img" aria-hidden="true" preserveAspectRatio="none">${inner}</svg>`;
const linePath = (points, x, y) => points.map((p,i)=>`${i?'L':'M'} ${x(i)} ${y(p)}`).join(' ');
function trendChart(rows) {
  const days = periodDays();
  const grouped = Array.from({length:days},(_,i)=>rows.filter(o=>o.day===90-days+i));
  const vals = grouped.map(g=>g.filter(o=>o.status==='Delivered').length);
  const max = Math.max(1,...vals), w=640,h=220,left=38,right=12,top=12,bottom=28;
  const x=i=>left+i*(w-left-right)/Math.max(1,days-1);
  const y=v=>top+(h-top-bottom)*(1-v/max);
  const path=linePath(vals,x,y);
  const area=`${path} L ${x(days-1)} ${h-bottom} L ${x(0)} ${h-bottom} Z`;
  const ticks=[0,.25,.5,.75,1].map(v=>`<line x1="${left}" x2="${w-right}" y1="${y(max*v)}" y2="${y(max*v)}" class="gridline"/><text x="0" y="${y(max*v)+4}" class="axis">${Math.round(max*v)}</text>`).join('');
  const labels=[0,Math.floor((days-1)/3),Math.floor((days-1)*2/3),days-1].map(i=>`<text x="${x(i)}" y="${h-5}" text-anchor="middle" class="axis">${dayLabel(90-days+i)}</text>`).join('');
  return svg(`${ticks}<path d="${area}" class="area-fill"/><path d="${path}" class="line-stroke"/>${labels}`);
}
function barsChart(rows) {
  const stats=ZONES.map(zone=>{const a=delivered(rows.filter(o=>o.zone===zone));return {zone,rate:a.length?100*a.filter(o=>o.onTime).length/a.length:0,count:a.length};});
  const max=100;
  return stats.map(s=>`<div class="bar-row"><span>${s.zone}</span><div class="bar-track"><i style="width:${s.rate/max*100}%"></i></div><b>${pct(s.rate)}</b></div>`).join('');
}
function stageChart(rows) {
  const d=delivered(rows);
  const vals=[average(d,o=>o.prep),average(d,o=>o.dispatch),average(d,o=>o.travel)];
  const max=Math.max(1,...vals);
  return [{label:'Store preparation',v:vals[0],color:'lime'},{label:'Dispatch handoff',v:vals[1],color:'blue'},{label:'Last-mile travel',v:vals[2],color:'orange'}].map(x=>`<div class="stage-row"><div class="stage-head"><span>${x.label}</span><b>${x.v.toFixed(1)} <small>min</small></b></div><div class="stage-track"><i class="${x.color}" style="width:${x.v/max*100}%"></i></div></div>`).join('');
}
function funnelChart() {
  const steps=['Browsed','Cart','Checkout','Ordered'];
  const counts=steps.map(s=>DATA.sessions.filter(x=>x.outcome===s).length);
  const max=Math.max(...counts);
  return steps.map((s,i)=>`<div class="funnel-row"><span>${s}</span><div class="funnel-track"><i style="width:${counts[i]/max*100}%"></i></div><b>${fmt(counts[i])}</b></div>`).join('');
}
function pageContent(rows) {
  const d=delivered(rows), onTime=d.filter(o=>o.onTime).length, cancelled=rows.filter(o=>o.status==='Cancelled').length;
  const totalValue=average(rows,o=>o.value)*rows.length;
  const rate=d.length?onTime/d.length*100:0;
  const p90=quantile(d,.9);
  const dateRange=state.period==='90d'?'Jan 01 — Mar 31, 2025':state.period==='30d'?'Mar 02 — Mar 31, 2025':'Mar 25 — Mar 31, 2025';
  const commonHeader=`<div class="page-heading"><div><div class="eyebrow">OPERATIONS INTELLIGENCE / ${state.page.toUpperCase()}</div><h1>${({overview:'Delivery, at a glance.',delivery:'Find the minutes.',inventory:'Availability is a promise.',funnel:'From intent to order.'})[state.page]}</h1><p>Quick-commerce network simulation · Bengaluru · ${dateRange}</p></div><div class="live-chip"><span></span> SIMULATION MODE</div></div>`;
  if(state.page==='delivery') return commonHeader+`
    <section class="metric-grid three">
      ${metric('Median delivery',median(d).toFixed(1)+' min','Across delivered orders','↗')}
      ${metric('P90 delivery',p90.toFixed(1)+' min','90th percentile','↗')}
      ${metric('On-time rate',pct(rate),'Delivered within promise',rate>=80?'↑':'↓')}
    </section>
    <section class="panel chart-panel"><div class="panel-head"><div><span class="eyebrow">ZONE SERVICE LEVEL</span><h2>Promise kept by zone</h2></div><span class="unit-tag">% on time</span></div><div class="zone-bars">${barsChart(rows)}</div></section>
    <section class="panel"><div class="panel-head"><div><span class="eyebrow">DELIVERY DECOMPOSITION</span><h2>Where the minutes go</h2></div><span class="unit-tag">Average minutes</span></div><div class="stage-list">${stageChart(rows)}</div><p class="note">Stage durations are generated independently from operational assumptions. They are illustrative, not observed rider telemetry.</p></section>`;
  if(state.page==='inventory') {
    const unavailable=rows.filter(o=>o.unavailable).length;
    const stockouts=rows.filter(o=>o.stockout).length;
    const cats=CATEGORIES.map(c=>({name:c,n:rows.filter(o=>o.category===c&&o.unavailable).length})).sort((a,b)=>b.n-a.n);
    return commonHeader+`
      <section class="metric-grid three">${metric('Unavailable item orders',pct(unavailable/Math.max(1,rows.length)*100),'Orders with an unavailable line','!')}${metric('Stockout exposure',pct(stockouts/Math.max(1,rows.length)*100),'Simulated stockout flag','!')}${metric('Estimated order value',money(totalValue),'Synthetic basket value','₹')}</section>
      <section class="panel"><div class="panel-head"><div><span class="eyebrow">CATEGORY SIGNAL</span><h2>Unavailable items by category</h2></div><span class="unit-tag">Order count</span></div><div class="zone-bars">${cats.map(c=>`<div class="bar-row"><span>${c.name}</span><div class="bar-track"><i style="width:${c.n/Math.max(1,cats[0].n)*100}%"></i></div><b>${fmt(c.n)}</b></div>`).join('')}</div></section>
      <section class="panel insight-panel"><span class="insight-mark">↗</span><div><h2>Interpretation guardrail</h2><p>Inventory flags are sampled synthetic signals. They are not a stock ledger and should not be used to infer actual lost sales, replenishment performance or supplier quality.</p></div></section>`;
  }
  if(state.page==='funnel') {
    const ordered=DATA.sessions.filter(s=>s.outcome==='Ordered').length;
    return commonHeader+`
      <section class="metric-grid three">${metric('Total sessions',fmt(DATA.sessions.length),'Synthetic browsing sessions','◎')}${metric('Ordered sessions',fmt(ordered),'Terminal outcome = ordered','↗')}${metric('Ordered-session share',pct(ordered/DATA.sessions.length*100),'Not attributed to order records','%')}</section>
      <section class="panel"><div class="panel-head"><div><span class="eyebrow">SESSION OUTCOME MIX</span><h2>Where sessions end</h2></div><span class="unit-tag">Terminal outcome</span></div><div class="funnel-list">${funnelChart()}</div><p class="note">Sessions have one terminal outcome. There is no session-to-order key in this dataset; this is an outcome mix, not an attributed conversion funnel.</p></section>
      <section class="panel"><div class="panel-head"><div><span class="eyebrow">ACQUISITION CONTEXT</span><h2>Channel distribution</h2></div></div><div class="channel-grid">${CHANNELS.map(c=>{const n=DATA.sessions.filter(s=>s.channel===c).length;return `<div class="channel-card"><span>${c}</span><b>${fmt(n)}</b><small>${pct(n/DATA.sessions.length*100)}</small></div>`}).join('')}</div></section>`;
  }
  const trend=trendChart(rows);
  return commonHeader+`
    <section class="metric-grid">
      ${metric('Orders in scope',fmt(rows.length),'Across selected period','↗')}
      ${metric('On-time delivery',pct(rate),'Of delivered orders',rate>=80?'↑':'↓')}
      ${metric('P90 delivery',p90.toFixed(1)+' min','90th percentile duration','↗')}
      ${metric('Cancellation rate',pct(cancelled/Math.max(1,rows.length)*100),'Of all orders','!')}
    </section>
    <section class="main-grid">
      <div class="panel chart-panel trend-panel"><div class="panel-head"><div><span class="eyebrow">DELIVERY VOLUME</span><h2>Daily delivered orders</h2></div><span class="unit-tag">ORDERS / DAY</span></div><div class="chart-wrap">${trend}</div><div class="chart-foot"><span><i class="legend-dot"></i> Delivered orders</span><span>90-day synthetic series</span></div></div>
      <div class="panel zone-panel"><div class="panel-head"><div><span class="eyebrow">SERVICE LEVEL</span><h2>On-time by zone</h2></div><span class="unit-tag">%</span></div><div class="zone-bars">${barsChart(rows)}</div><div class="chart-foot"><span>Promise: order-specific 20–35 min</span></div></div>
    </section>
    <section class="panel"><div class="panel-head"><div><span class="eyebrow">PROCESS EFFICIENCY</span><h2>Time spent across delivery stages</h2></div><span class="unit-tag">AVERAGE MINUTES</span></div><div class="stage-list compact">${stageChart(rows)}</div></section>
    <section class="panel table-panel"><div class="panel-head"><div><span class="eyebrow">STORE NETWORK</span><h2>Store-level operating snapshot</h2></div><span class="unit-tag">TOP 8 BY VOLUME</span></div>${storeTable(rows)}</section>`;
}
function metric(label,value,sub,signal) {
  return `<article class="metric"><div class="metric-top"><span>${label}</span><span class="metric-signal">${signal}</span></div><strong>${value}</strong><small>${sub}</small></article>`;
}
function storeTable(rows) {
  const stores=Array.from(new Set(rows.map(o=>o.store))).map(store=>{
    const a=rows.filter(o=>o.store===store),d=delivered(a);
    return {store,orders:a.length,rate:d.length?d.filter(o=>o.onTime).length/d.length*100:0,avg:average(d,o=>o.duration)};
  }).sort((a,b)=>b.orders-a.orders).slice(0,8);
  return `<div class="table-scroll"><table><thead><tr><th>STORE ID</th><th>ORDERS</th><th>ON-TIME</th><th>AVG DELIVERY</th><th>STATUS</th></tr></thead><tbody>${stores.map(s=>`<tr><td class="mono">${s.store}</td><td>${fmt(s.orders)}</td><td>${pct(s.rate)}</td><td>${s.avg.toFixed(1)} min</td><td><span class="status ${s.rate>=75?'good':'watch'}">${s.rate>=75?'Within range':'Needs review'}</span></td></tr>`).join('')}</tbody></table></div>`;
}
function render() {
  const rows=selectedOrders();
  const app=$('#app');
  app.innerHTML=`
    <aside class="sidebar">
      <a class="brand" href="#" aria-label="Quickpulse home"><span class="brand-mark">Q<span>.</span></span><span>QUICKPULSE<small>DELIVERY INTELLIGENCE</small></span></a>
      <div class="side-label">WORKSPACE</div>
      <nav class="nav-list">
        ${[['overview','▦','Overview'],['delivery','↗','Delivery performance'],['inventory','◫','Fulfilment & inventory'],['funnel','⌁','Session outcomes']].map(([id,icon,label])=>`<button class="nav-item ${state.page===id?'active':''}" data-page="${id}"><span>${icon}</span>${label}</button>`).join('')}
      </nav>
      <div class="side-bottom"><div class="data-status"><span class="pulse-dot"></span><div><b>Dataset ready</b><small>25,000 orders · seed 42</small></div></div><div class="side-version">QUICKPULSE / 1.0.0</div></div>
    </aside>
    <main class="main">
      <header class="topbar"><div class="crumb">ANALYTICS <span>/</span> <b>${state.page.replace('overview','OVERVIEW').toUpperCase()}</b></div><div class="top-actions"><span class="synthetic-label">SYNTHETIC DATA</span><button id="export" class="export-btn">↓ <span>Export CSV</span></button><div class="avatar">HD</div></div></header>
      <div class="content">
        <div class="toolbar"><div class="filter-label">FILTER VIEW <span>↘</span></div><label class="select-wrap"><span>PERIOD</span><select id="period"><option value="90d" ${state.period==='90d'?'selected':''}>Last 90 days</option><option value="30d" ${state.period==='30d'?'selected':''}>Last 30 days</option><option value="7d" ${state.period==='7d'?'selected':''}>Last 7 days</option></select></label><label class="select-wrap"><span>ZONE</span><select id="zone"><option>All zones</option>${ZONES.map(z=>`<option ${state.zone===z?'selected':''}>${z}</option>`).join('')}</select></label><span class="updated">MODEL REFRESHED <b>LOCALLY · LIVE</b></span></div>
        ${pageContent(rows)}
        <footer class="footer"><span>QUICKPULSE © 2026 · BUILT FOR OPERATIONS CLARITY</span><span>SIMULATED DATA · NOT A REAL RETAILER</span></footer>
      </div>
    </main>
  `;
  document.querySelectorAll('[data-page]').forEach(btn=>btn.addEventListener('click',()=>{state.page=btn.dataset.page;render();}));
  $('#period').addEventListener('change',e=>{state.period=e.target.value;render();});
  $('#zone').addEventListener('change',e=>{state.zone=e.target.value;render();});
  $('#export').addEventListener('click',()=>exportRows(rows));
}
function exportRows(rows) {
  const cols=['id','day','hour','zone','store','status','peak','prep','dispatch','travel','duration','promised','onTime','value','category','unavailable','stockout'];
  const csv=[cols.join(','),...rows.map(r=>cols.map(k=>JSON.stringify(r[k]??'')).join(','))].join('\n');
  const url=URL.createObjectURL(new Blob([csv],{type:'text/csv;charset=utf-8'}));
  const a=document.createElement('a');a.href=url;a.download='quickpulse-orders-synthetic.csv';a.click();URL.revokeObjectURL(url);
}
render();
