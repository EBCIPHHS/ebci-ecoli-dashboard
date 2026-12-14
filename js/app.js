function drawReviewChart(element,traces,layout,config){
  layout={...layout,font:{family:'Segoe UI, system-ui, sans-serif',size:13,color:'#40594b'},title:undefined,paper_bgcolor:'#f3f6ed',plot_bgcolor:'#f3f6ed',margin:{l:65,r:32,t:38,b:58},hoverlabel:{bgcolor:'#f3f6ed',bordercolor:'#bdcbb5',font:{color:'#263f32'}}};
  if(layout.xaxis)layout.xaxis={...layout.xaxis,gridcolor:'#e5eadd',showgrid:!!layout.yaxis?.ticktext,showline:false,zeroline:false,tickangle:0,nticks:4};
  if(layout.yaxis)layout.yaxis={...layout.yaxis,gridcolor:'#e5eadd',zeroline:false,nticks:5};
  if(traces[0]?.orientation==='h' || layout.yaxis?.ticktext)layout.margin.l=window.innerWidth<600?145:220;
  traces=traces.map(t=>t.type==='scatter'?{...t,line:{...t.line,color:t.line?.color||'#426f5b',width:2.5},marker:{...t.marker,color:t.marker?.color||'#426f5b',size:t.marker?.size||7,line:t.marker?.line||{color:'#f3f6ed',width:1.5}}}:t);
  return Plotly.newPlot(element,traces,layout,{...config,displayModeBar:false,responsive:true});
}
// EBCI Water Quality — public-facing dashboard helpers
function gm(values){
  const v = values.filter(x => x > 0 && isFinite(x));
  if (!v.length) return null;
  const s = v.reduce((a,x)=>a + Math.log(x), 0);
  return Math.exp(s / v.length);
}
function parseSampleDate(x){

  const s = String(x).trim();
  let m;
  m = s.match(/^(\d{4})-(\d{2})-(\d{2})(?:[ T](\d{1,2}):(\d{2})(?::(\d{2}))?)?$/);
  if (m){
    const Y=+m[1], M=+m[2]-1, D=+m[3], h=+(m[4]||0), mi=+(m[5]||0), se=+(m[6]||0);
    return checkedDate(Y,M,D,h,mi,se);
  }
  m = s.match(/^(\d{1,2})\/(\d{1,2})\/(\d{4})(?:\s+(\d{1,2}):(\d{2})(?::(\d{2}))?\s*(AM|PM)?)?$/i);
  if (m){
    let M=+m[1], D=+m[2], Y=+m[3]; if(Y<100) Y=2000+Y;
    let h=+(m[4]||0), mi=+(m[5]||0), se=+(m[6]||0); const ap=(m[7]||'').toUpperCase();
    if(ap && (h<1 || h>12))return null;    if(ap==='PM'&&h<12)h+=12; if(ap==='AM'&&h===12)h=0;
    return checkedDate(Y,M-1,D,h,mi,se);
  }
  return null;

}
function checkedDate(y,m,d,h,min,sec){
  const date=new Date(y,m,d,h,min,sec);
  return y>=2000 && date.getFullYear()===y && date.getMonth()===m && date.getDate()===d &&
    h<24 && min<60 && sec<60 ? date : null;
}
// Include the collection date and 29 preceding calendar dates, across clock changes.
function windowStart(date){
  return new Date(date.getFullYear(),date.getMonth(),date.getDate()-29);
}
function limitKind(rows){
  const above=rows.some(r=>r.__qual==='>'), below=rows.some(r=>r.__qual==='<');
  return above ? (below?'mixed':'lower') : (below?'upper':'');
}
function summaryText(value,kind){
  if(value==null)return 'Not enough collections';
  // Round bounds outward. A rounded lower bound must never overstate the minimum.
  if(kind==='lower')return 'at least '+Math.floor(value*10)/10;
  if(kind==='upper')return 'at most '+Math.ceil(value*10)/10;
  return (kind==='mixed'?'estimate of ':'')+formatNumber(value);
}
function unavailable(){
  const el=document.getElementById('dataAge');
  if(el)el.textContent='Collection results are unavailable. Follow posted advisories.';
  for(const id of ['snapshotText','latestAdvisorySitesList','gmAdvisorySitesList','cautionSitesList','siteStatusCards','chartStatusNote']){
    const target=document.getElementById(id);
    if(target)target.textContent='Results unavailable.';
  }
}
function norm(s){ return String(s||'').toLowerCase().replace(/[^a-z0-9]/g,''); }
function escapeHtml(s){
  return String(s ?? '').replace(/[&<>"]/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'}[c]));
}
function pickKey(row, aliases){
  const keys = Object.keys(row||{});
  for (const k of keys){ const n = norm(k); if (aliases.some(a => n===a || n.endsWith(a))) return k; }
  for (const k of keys){ const n = norm(k); if (aliases.some(a => n.includes(a))) return k; }
  return null;
}
function thresholds(){
  return (window.EBCI_CONFIG && window.EBCI_CONFIG.thresholds) || { stv:410, gm:126, legacy_single_sample:235 };
}
function palette(){
  return (window.EBCI_CONFIG && window.EBCI_CONFIG.palette) || { ok:'#2E7D32', caution:'#B45309', advisory:'#B91C1C', gmAdvisory:'#C2410C' };
}
function statusFor(val, gm30, n30){
  const T = thresholds();
  const P = palette();
  if(!Number.isFinite(val)||val<=0)return {code:'Unavailable',color:'#778477'};
  if (isFinite(val) && val >= T.stv) return {code:'Advisory', color:P.advisory};
  if (n30 >= 2 && gm30 != null && gm30 >= T.gm) return {code:'Advisory', color:(P.gmAdvisory || '#C2410C')};
  if (isFinite(val) && val >= T.legacy_single_sample && val < T.stv) return {code:'Caution', color:P.caution};
  return {code:'Good', color:P.ok};
}
function statusRank(status){ return {Advisory:0, Caution:1, Good:2}[status] ?? 3; }
function statusClass(status){ return String(status||'good').toLowerCase(); }
function siteStatusClass(siteOrStatus){
  if (siteOrStatus && typeof siteOrStatus === 'object') {
    if (siteOrStatus.status === 'Advisory' && siteOrStatus.driver === '30-day GM') return 'advisory gm-advisory';
    return statusClass(siteOrStatus.status);
  }
  return statusClass(siteOrStatus);
}
function publicGuidance(status){return 'Historical collection only. Follow posted advisories; today’s conditions are not established.';}

function statusDetails(val, gm30, n30, status, qualifier, kind){
  const T=thresholds();
  const high=val>=T.stv, raised=n30>=2 && gm30>=T.gm;
  const driver=high?'Latest collection':raised?'30-day GM':'Latest collection';
  const band=high?'at or above '+T.stv:val>=T.legacy_single_sample?'from '+T.legacy_single_sample+' to below '+T.stv:'below '+T.legacy_single_sample;
  const result='The last collection was '+qualifier+formatNumber(val)+' per 100 mL ('+band+'). ';
  const mean=n30<2?'A 30-day summary needs at least two collections.':
    'The 30-day geometric mean was '+summaryText(gm30,kind)+' per 100 mL. The dashboard compares this summary with '+T.gm+'.';
  return {driver,reason:result+mean};
}

function snapshotSentence(advCount,cauCount,total){return total+' monitored sites · Dated collection history, not a current swimming advisory.';}
function latestBandLabel(){return 'Last collection';}

function renderSiteChipList(id, sites, status, emptyText, metric=false){
  const el = document.getElementById(id);
  if(!el) return;
  el.classList.remove('loading');
  if(!sites.length){
    el.classList.add('empty');
    el.textContent = emptyText;
    return;
  }
  el.classList.remove('empty');
  el.innerHTML = sites.map(s => {
    const cls = status==='Caution'?'caution':siteStatusClass(s);
    const gmText = summaryText(s.gm30,s.limit);
    const title = `${escapeHtml(s.waterbody)} • ${formatDate(s.latest_dt)} • ${escapeHtml(s.reason)}`;
    if(metric){
      return `<span class="site-chip metric ${cls}" title="${title}"><strong>${escapeHtml(s.site_name)}</strong><span>${latestBandLabel(s.latest_value)}: ${escapeHtml(s.qualifier||'')}${formatNumber(s.reported_value)}</span><span>30-day GM: ${gmText}</span></span>`;
    }
    return `<span class="site-chip ${cls}" title="${title}">${escapeHtml(s.site_name)}</span>`;
  }).join('');
}
function formatDate(d){ return d instanceof Date && !isNaN(d) ? d.toLocaleDateString() : '—'; }
function formatNumber(x){
  if(x == null || !isFinite(x)) return '—';
  return Number(x).toLocaleString('en-US',{maximumFractionDigits:3});

}
function setKpi(boxId, labelId, valueId, count, singular, plural, colorClass){
  const box = document.getElementById(boxId);
  const label = document.getElementById(labelId);
  const value = document.getElementById(valueId);
  if (!box || !label || !value) return;
  value.textContent = count;
  label.textContent = (count === 1 ? singular : plural);
  box.classList.remove('advisory','caution');
  if (colorClass && count > 0) box.classList.add(colorClass);
}

async function main(){
  const csvUrl = `data/ecoli_samples.csv?v=${Date.now()}`;
  let text = '';
  try{
    const response=await fetch(csvUrl,{cache:'no-store'}); if(!response.ok)throw new Error('Source request failed'); text=await response.text();
  } catch(err){
    return unavailable();

  }

  const parsed = Papa.parse(text, {header:true, dynamicTyping:false, skipEmptyLines:true});
  const allRows = parsed.data || [];
  if(parsed.errors.length || !allRows.length || !parsed.meta.fields.includes('qualifier'))return unavailable();

  const FIRST = allRows.find(r=>r && Object.keys(r).length>0) || allRows[0];
  const ecoliAliases = ['ecolicfu100ml','ecolimpn100ml','ecoli100ml','ecoli','e.coli(cfu/100ml)','ecolicfu','ecoli(cfu/100ml)','ecolicfu/100ml','ecolimpn','ecoliresult','result'];
  const dateAliases = ['sampledatetimelocal','sampledate','date','sample_date','collectiondate','datecollected'];
  const qualifierAliases = ['qualifier','qual','flag','symbol','ineq'];
  const siteNameAliases = ['sitename','location','site','monitoringsite'];
  const siteIdAliases = ['siteid','site_id','stationid','station'];

  const ecoliKey = pickKey(FIRST, ecoliAliases) || 'ecoli_cfu_100ml';
  const dateKey = pickKey(FIRST, dateAliases) || 'sample_datetime_local';
  const qualKey = pickKey(FIRST, qualifierAliases) || 'qualifier';
  const siteNameKey = pickKey(FIRST, siteNameAliases) || 'site_name';
  const siteIdKey = pickKey(FIRST, siteIdAliases) || 'site_id';

  const rows = allRows.filter(r=>r && (r[siteIdKey] || r[siteNameKey]));
  rows.forEach(r=>{
    r.__date = parseSampleDate(r[dateKey]);
    const cell=String(r[ecoliKey]??'').trim();
    const v=/^\d+(?:\.\d+)?$/.test(cell)?Number(cell):NaN;

    const q = String(r[qualKey]||'').trim();

    r.__reported = v; r.__qual = q;
    r.__value = Number.isFinite(v) && v>0 && ['', '<', '>'].includes(q) ? v : null;
    r.__site_name = r[siteNameKey] || r[siteIdKey] || 'Site';
    r.__site_id = r[siteIdKey] || r.__site_name.toLowerCase().replace(/\s+/g,'-');
    r.lat = (r.lat==='' || r.lat==null)? null : Number(r.lat);
    r.lon = (r.lon==='' || r.lon==null)? null : Number(r.lon);
    r.waterbody = (r.waterbody && String(r.waterbody).trim().length>0) ? String(r.waterbody).trim() : 'Unspecified';
  });

  const bySite = Object.create(null);
  const seen=new Set();
  if(rows.length!==allRows.length)return unavailable();
  for (const r of rows){
    if(!r.__date || r.__value==null || r.__date>new Date())return unavailable();
    const key=JSON.stringify([r.__site_id,+r.__date]);
    if(seen.has(key))return unavailable();
    seen.add(key);
    (bySite[r.__site_id] ||= {meta:r, samples:[]});
    bySite[r.__site_id].samples.push(r);
  }
  for (const s of Object.values(bySite)){
    s.samples = s.samples.filter(x=>x.__date instanceof Date && !isNaN(x.__date) && Number.isFinite(x.__value));
    s.samples.sort((a,b)=> b.__date - a.__date);
  }

  const siteSummaries = [];
  let mostRecent = null;
  for (const [site_id, o] of Object.entries(bySite)){
    if(!o.samples.length) continue;
    const latest = o.samples[0];
    if(!mostRecent || latest.__date > mostRecent) mostRecent = latest.__date;
    const cutoff=windowStart(latest.__date);
    const vals30 = o.samples.filter(s=>s.__date >= cutoff).map(s=>s.__value);
    const n30 = vals30.filter(v => isFinite(v) && v > 0).length;
    const gm30 = gm(vals30);
    const stat = statusFor(latest.__value, gm30, n30);
    const limit=limitKind(o.samples.filter(r=>r.__date>=cutoff));
    const detail=statusDetails(latest.__value,gm30,n30,stat.code,latest.__qual,limit);
    siteSummaries.push({
      site_id,
      site_name: latest.__site_name,
      waterbody: latest.waterbody || 'Unspecified',
      lat: latest.lat,
      lon: latest.lon,
      latest_value: latest.__value,
      reported_value:latest.__reported, qualifier:latest.__qual,
      windowStart:cutoff, limit,
      latest_dt: latest.__date,
      gm30,
      n30,
      status: stat.code,
      display_status: stat.code==='Good' ? 'Past result: below comparison bands' : stat.code==='Caution' ? 'Past result: elevated' : 'Past result: at or above a comparison level',
      driver: detail.driver,
      reason: detail.reason,
      color: stat.color,
      guidance: publicGuidance(stat.code),
      series: o.samples.slice().reverse()
    });
  }

  window.EBCI_REVIEW_SUMMARIES=siteSummaries;
  const T = thresholds();
  const latestAdvisorySites = siteSummaries.filter(s=>s.status==='Advisory' && isFinite(s.latest_value) && s.latest_value >= T.stv);
  const gmAdvisorySites=siteSummaries.filter(s=>s.n30>=2 && s.gm30>=T.gm);
  const cautionSites=siteSummaries.filter(s=>s.latest_value>=T.legacy_single_sample && s.latest_value<T.stv);
  const advCount=siteSummaries.filter(s=>s.status==='Advisory').length;
  const cauCount = cautionSites.length;
  setKpi('kpi-total-box','kpi-total-label','kpi-total', siteSummaries.length, 'Site monitored', 'Sites monitored', null);
  setKpi('kpi-adv-box','kpi-adv-label','kpi-adv', advCount, 'Site in Advisory', 'Sites in Advisory', 'advisory');
  setKpi('kpi-cau-box','kpi-cau-label','kpi-cau', cauCount, 'Site in Caution', 'Sites in Caution', 'caution');
  const dateString = formatDate(mostRecent);
  const lastUpdated = document.getElementById('lastUpdated');
  const kpiDate = document.getElementById('kpi-date');
  if(lastUpdated) lastUpdated.textContent = dateString;
  if(kpiDate) kpiDate.textContent = dateString;
  const snapshot = document.getElementById('snapshotText');
  if(snapshot) snapshot.textContent = snapshotSentence(advCount,cauCount,siteSummaries.length);
  const asOf=new Date(); const cutoffNow=windowStart(asOf); const recent=siteSummaries.filter(s=>s.latest_dt>=cutoffNow).length;
  document.getElementById('dataAge').textContent='Latest recorded collection: '+formatDate(mostRecent)+' · '+recent+' of '+siteSummaries.length+' sites with collections in the past 30 days. The 30-day count describes availability, not a safety rule.';
  siteSummaries.forEach(s=>{s.ageDays=Math.floor((asOf-s.latest_dt)/86400000);s.color='#778477';});
  document.getElementById('kpi-adv-label').textContent='Sites with collections in past 30 days';document.getElementById('kpi-adv').textContent=recent;
  document.getElementById('kpi-cau-label').textContent='Historical collection results';document.getElementById('kpi-cau').textContent=rows.length;

  siteSummaries.sort((a,b)=> statusRank(a.status)-statusRank(b.status) || b.latest_value-a.latest_value || a.site_name.localeCompare(b.site_name, 'en', {sensitivity:'base'}));
  latestAdvisorySites.sort((a,b)=> b.latest_value-a.latest_value || a.site_name.localeCompare(b.site_name, 'en', {sensitivity:'base'}));
  gmAdvisorySites.sort((a,b)=> (b.gm30||0)-(a.gm30||0) || a.site_name.localeCompare(b.site_name, 'en', {sensitivity:'base'}));
  cautionSites.sort((a,b)=> b.latest_value-a.latest_value || a.site_name.localeCompare(b.site_name, 'en', {sensitivity:'base'}));

  renderSiteChipList('latestAdvisorySitesList', latestAdvisorySites, 'Advisory', 'No sites in this group.', true);
  renderSiteChipList('gmAdvisorySitesList', gmAdvisorySites, 'Advisory', 'No sites in this group.', true);
  renderSiteChipList('cautionSitesList', cautionSites, 'Caution', 'No sites in this group.', true);

  const siteStatusCards=document.getElementById('siteStatusCards');
  if(siteStatusCards){
    const ordered=[...siteSummaries].sort((x,y)=>x.site_name.localeCompare(y.site_name));
    siteStatusCards.innerHTML=ordered.map(s=>`<details class="site-result-row" data-search="${escapeHtml((s.site_name+' '+s.waterbody).toLowerCase())}"><summary><span class="site-name"><strong>${escapeHtml(s.site_name)}</strong><small>${escapeHtml(s.waterbody)}</small></span><span class="site-date">${formatDate(s.latest_dt)}<small>${s.ageDays} days ago</small></span><span class="site-result">${escapeHtml(s.qualifier||'')}${formatNumber(s.reported_value)}</span></summary><div class="site-expanded"><p><strong>Past result:</strong> ${escapeHtml(s.display_status.replace('Past result: ',''))}</p><p><strong>30-day summary:</strong> ${s.n30>=2?summaryText(s.gm30,s.limit):'Not enough collections'} · ${s.n30} collections · ${formatDate(s.windowStart)}–${formatDate(s.latest_dt)}</p><details><summary>Calculation details</summary><p>${escapeHtml(s.reason)}</p></details><button type="button" class="history-link" data-site="${escapeHtml(s.site_name)}">View collection history</button></div></details>`).join('');
    siteStatusCards.addEventListener('click',event=>{const button=event.target.closest('[data-site]');if(!button)return;const selector=document.getElementById('siteFilter');selector.value=button.dataset.site;selector.dispatchEvent(new Event('change'));document.getElementById('history').scrollIntoView({behavior:'smooth',block:'start'});});
  }

  const mapDiv=document.getElementById('map'),mapNote=document.getElementById('map-note');
  if(mapDiv){
    if(!window.L){mapDiv.innerHTML='<div class="map-fallback"><strong>Map could not load.</strong><p>All site results are available in the site list above.</p></div>';if(mapNote)mapNote.textContent='The map library was unavailable.';}
    else try{
      const map=L.map('map',{scrollWheelZoom:false}).setView([35.47,-83.3],9),tiles=L.tileLayer('https://tile.openstreetmap.org/{z}/{x}/{y}.png',{maxZoom:19,attribution:'&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors'});tiles.on('tileerror',()=>{if(mapNote)mapNote.textContent='Background map unavailable. Sampling pins and the site list still show the available locations.';});tiles.addTo(map);
      const positions=[];siteSummaries.forEach(s=>{if(!Number.isFinite(s.lat)||!Number.isFinite(s.lon)||Math.abs(s.lat)>90||Math.abs(s.lon)>180)return;positions.push([s.lat,s.lon]);L.circleMarker([s.lat,s.lon],{radius:8,color:'#f3f6ed',fillColor:'#436c5c',fillOpacity:1,weight:2}).addTo(map).bindPopup('<strong>'+escapeHtml(s.site_name)+'</strong><br>'+escapeHtml(s.waterbody)+'<br>Collected '+formatDate(s.latest_dt)+'<br>Result: '+escapeHtml(s.qualifier||'')+formatNumber(s.reported_value)+' /100 mL<br><small>Past collection; follow posted advisories.</small>');});
      if(positions.length)map.fitBounds(L.latLngBounds(positions),{padding:[28,28]});
      setTimeout(()=>map.invalidateSize(),0);window.addEventListener('resize',()=>map.invalidateSize());
    }catch(error){mapDiv.innerHTML='<div class="map-fallback"><strong>Map could not load.</strong><p>Use the sampling-site list for results.</p></div>';if(mapNote)mapNote.textContent='The site list remains available.';console.error('Map initialization failed',error);}
  }

  const tbody = document.querySelector('#results tbody');
  if(tbody){
    tbody.innerHTML = '';
    for (const s of siteSummaries){
      const gmStr = (s.n30 >= 2 && s.gm30 && isFinite(s.gm30)) ? summaryText(s.gm30,s.limit) : '—';
      const tr = document.createElement('tr');
      tr.innerHTML =
        `<td><strong>${escapeHtml(s.site_name)}</strong></td>`+
        `<td>${escapeHtml(s.waterbody)}</td>`+
        `<td>${formatDate(s.latest_dt)}</td>`+
        `<td><span class="result-value">${escapeHtml(s.qualifier||'')}${formatNumber(s.reported_value)}</span><br><span class="note">E. coli /100 mL</span></td>`+
        `<td>${gmStr}<br><span class="note">n=${s.n30}; ${formatDate(s.windowStart)}–${formatDate(s.latest_dt)}</span></td>`+
        `<td><span class="badge ${siteStatusClass(s)}">${escapeHtml(s.display_status)}</span></td>`+
        `<td class="guidance-text">${escapeHtml(s.guidance)}</td>`;
      tbody.appendChild(tr);
    }
  }

  const siteSelect = document.getElementById('siteFilter');
  const latestChartDiv = document.getElementById('latestSampleChart');
  const gmChartDiv = document.getElementById('gmTrendChart');
  const latestChartTitle = document.getElementById('latestChartTitle');
  const gmChartTitle = document.getElementById('gmChartTitle');
  const siteNames = [...new Set(siteSummaries.map(s=>s.site_name))].sort((a,b)=>a.localeCompare(b));

  if(siteSelect && latestChartDiv && window.Plotly){
    const gmChartPanel = gmChartDiv?.closest('.trend-chart-panel');
    const latestChartPanel = latestChartDiv.closest('.trend-chart-panel');

    siteSelect.innerHTML =
      '<option value="__ALL_LATEST__">All sites — latest collection results</option>' +
      '<option disabled>──────────</option>' +
      siteNames.map(n=>`<option value="${escapeHtml(n)}">${escapeHtml(n)}</option>`).join('');

    function sampleBand(v){
      const T = thresholds();
      if(isFinite(v) && v >= T.stv) return {label:'Advisory range', color:palette().advisory};
      if(isFinite(v) && v >= T.legacy_single_sample) return {label:'Caution range', color:palette().caution};
      return {label:'Below comparison band', color:palette().ok};
    }

    function chartConfig(){
      return {
        responsive:true,
        displaylogo:false,
        modeBarButtonsToRemove:['lasso2d','select2d','autoScale2d']
      };
    }

    function showSingleChartMode(){
      if(latestChartPanel) latestChartPanel.style.display = '';
      if(gmChartPanel) gmChartPanel.style.display = 'none';
      if(gmChartDiv) Plotly.purge(gmChartDiv);
    }

    function showTwoChartMode(){
      if(latestChartPanel) latestChartPanel.style.display = '';
      if(gmChartPanel) gmChartPanel.style.display = '';
    }

    function baseHorizontalBarLayout(title, xTitle, height, shapes, annotations){
      return {
        title:{text:title, x:0.02, font:{size:18}},
        xaxis:{title:xTitle, zeroline:false, gridcolor:'#e8eef4', rangemode:'tozero'},
        yaxis:{title:'', automargin:true, autorange:'reversed'},
        margin:{l:210,r:110,t:58,b:68},
        height,
        paper_bgcolor:'rgba(0,0,0,0)',
        plot_bgcolor:'#f3f6ed',
        shapes:shapes || [],
        annotations:annotations || [],
        hoverlabel:{align:'left'},
        showlegend:false
      };
    }

    function noDataLayout(title, message){
      return {
        title:{text:title, x:0.02, font:{size:18}},
        xaxis:{visible:false},
        yaxis:{visible:false},
        margin:{l:40,r:30,t:60,b:40},
        height:280,
        paper_bgcolor:'rgba(0,0,0,0)',
        plot_bgcolor:'#f3f6ed',
        annotations:[{text:message, x:0.5, y:0.5, xref:'paper', yref:'paper', showarrow:false, font:{size:14, color:'#475569'}, align:'center'}]
      };
    }

    function renderAllSitesLatestChart(){
      const ordered=[...siteSummaries].sort((x,y)=>x.site_name.localeCompare(y.site_name));
      const positions=ordered.map((s,i)=>i),labels=ordered.map(s=>escapeHtml(s.site_name)+'<br>'+formatDate(s.latest_dt));
      latestChartDiv.style.height=Math.max(560,ordered.length*48+100)+'px';
      if(latestChartTitle)latestChartTitle.textContent='Last collection and 30-day summary by site';
      const note=document.getElementById('chartStatusNote');if(note)note.textContent='Sites have different collection dates. Bars show historical results. Select a bar for dates and reporting limits.';
      drawReviewChart(latestChartDiv,[
        {type:'bar',orientation:'h',name:'Last collected result',x:ordered.map(s=>s.latest_value),y:positions,marker:{color:'#426f5b'},customdata:ordered.map(s=>[formatDate(s.latest_dt),(s.qualifier||'')+formatNumber(s.reported_value),s.site_name]),hovertemplate:'<b>%{customdata[2]}</b><br>Collected %{customdata[0]}<br>Result: %{customdata[1]} /100 mL<extra></extra>'},
        {type:'bar',orientation:'h',name:'30-day summary',x:ordered.map(s=>s.n30>=2?s.gm30:null),y:positions,marker:{color:'#aa783c'},customdata:ordered.map(s=>[formatDate(s.latest_dt),summaryText(s.gm30,s.limit),s.site_name]),hovertemplate:'<b>%{customdata[2]}</b><br>30 days through %{customdata[0]}<br>Summary: %{customdata[1]} /100 mL<extra></extra>'}
      ],{barmode:'group',bargap:.32,bargroupgap:.12,xaxis:{title:'E. coli per 100 mL',rangemode:'tozero'},yaxis:{range:[ordered.length-.5,-.5],tickmode:'array',tickvals:positions,ticktext:labels,automargin:true,showgrid:false},showlegend:true,legend:{orientation:'h',x:0,y:-.09},hovermode:'closest'},chartConfig());
    }

    function rollingGmSeries(points){
      return points.map(p=>{
        const cutoff=windowStart(p.__date);
        const vals = points.filter(q=>q.__date >= cutoff && q.__date <= p.__date).map(q=>q.__value);
        const n = vals.filter(v=>isFinite(v) && v>0).length;
        return n >= 2 ? gm(vals) : null;
      });
    }

    function renderSingleSiteCharts(site){
      const points=site.series.filter(p=>p.__date instanceof Date && Number.isFinite(p.__value));
      const rolling=rollingGmSeries(points),xs=points.map(p=>p.__date),sampleY=points.map(p=>p.__value);
      const summaryX=[],summaryY=[],summaryHover=[];
      points.forEach((p,i)=>{if(i && p.__date-points[i-1].__date>30*86400000){summaryX.push(new Date((+p.__date + +points[i-1].__date)/2));summaryY.push(null);summaryHover.push(['','']);}
        const cutoff=windowStart(p.__date),window=points.filter(q=>q.__date>=cutoff && q.__date<=p.__date);
        summaryX.push(p.__date);summaryY.push(rolling[i]);summaryHover.push([window.length,summaryText(rolling[i],limitKind(window))]);});
      const T=thresholds(),ymax=Math.max(...sampleY,...rolling.filter(v=>v!==null),T.stv,1)*1.18;
      latestChartDiv.style.height=window.innerWidth<600?'410px':'460px';
      if(latestChartTitle)latestChartTitle.textContent=site.site_name+' · collection history';
      const note=document.getElementById('chartStatusNote');if(note)note.innerHTML='<strong>Dots:</strong> individual collections. <strong>Dashed line:</strong> 30-day geometric mean (a summary of recent collections). Each uses its own reference lines. Long gaps are left open. Reporting-limit signs are retained in hover details.';
      const shapes=[{value:T.gm,label:'30-day summary reference: 126',color:'#92723e'},{value:T.legacy_single_sample,label:'Collection reference: 235',color:'#a28b58'},{value:T.stv,label:'Collection reference: 410',color:'#9b6554'}];
      drawReviewChart(latestChartDiv,[
        {type:'scatter',mode:'markers',name:'Collected results',x:xs,y:sampleY,marker:{color:'#426f5b',size:8,symbol:points.map(p=>p.__qual==='>'?'triangle-up':p.__qual==='<'?'triangle-down':'circle')},customdata:points.map(p=>(p.__qual||'')+formatNumber(p.__reported)),hovertemplate:'<b>Collected result</b><br>%{x|%b %d, %Y}<br>Reported result: %{customdata} /100 mL<extra></extra>'},
        {type:'scatter',mode:'lines',name:'30-day summary',x:summaryX,y:summaryY,connectgaps:false,line:{color:'#aa783c',width:2.5,dash:'dash'},customdata:summaryHover,hovertemplate:'<b>30-day summary</b><br>Through %{x|%b %d, %Y}<br>%{customdata[1]} /100 mL<br>%{customdata[0]} collections<extra></extra>'}
      ],{xaxis:{title:'Collection date',type:'date',tickformat:'%b %Y'},yaxis:{title:'E. coli per 100 mL',range:[0,ymax]},shapes:shapes.map(s=>({type:'line',xref:'paper',x0:0,x1:1,y0:s.value,y1:s.value,line:{color:s.color,width:1,dash:'dot'}})),annotations:shapes.map((s,i)=>({xref:'paper',x:1,yref:'y',y:s.value,text:s.label,showarrow:false,xanchor:'right',yanchor:'bottom',bgcolor:'#f3f6ed',font:{size:10,color:s.color}})),showlegend:true,legend:{orientation:'h',x:0,y:-.2},hovermode:'closest'},chartConfig());
    }

    function renderSiteChart(){
      const val = siteSelect.value;
      if(val === '__ALL_LATEST__' || val === '__ALL__'){
        renderAllSitesLatestChart();
        return;
      }
      if(val === '__ALL_GM__'){
        renderAllSitesLatestChart();
        return;
      }
      const site = siteSummaries.find(s=>s.site_name===val);
      if(site) renderSingleSiteCharts(site);
    }

    siteSelect.value='__ALL_LATEST__';
    siteSelect.addEventListener('change', renderSiteChart);
    renderSiteChart();
  }

}

document.addEventListener('DOMContentLoaded', ()=>main().catch(err=>{console.error(err);unavailable();}));
