// Map of one SLAM-Cart drive. Data comes from scripts/mesh-map.py; every square is a 1 m spot the cart passed.
const DIRECT = '#3987e5', RELAY = '#d95926', NONE = '#4a5a66'
const RAMP = ['#1d4f8f', '#2f74c6', '#5b9fe8', '#97c5f5', '#dcecfd'], LO = -80, HI = -30
const signal = v => v == null ? NONE : RAMP[Math.min(4, Math.max(0, Math.floor((v - LO) / (HI - LO) * 5)))]

export async function meshMap() {
  const r = await fetch('/mesh/floor.json'); if (!r.ok) throw Error(r.status)
  const { extent: [x0, x1, y0, y1], nodes, cells, summary } = await r.json()
  const $ = s => document.querySelector(s), names = Object.keys(nodes).sort(), key = c => c[0] + ',' + c[1]
  const by = Object.fromEntries(names.map(n => [n, new Map(cells[n].map(c => [key(c), c]))]))
  const spots = [...new Set(names.flatMap(n => [...by[n].keys()]))], fy = y => y1 - y
  const plot = $('.map-plot'), tip = $('.map .tip'), box = $('#map')
  plot.innerHTML = `<svg viewBox="0 0 ${x1 - x0} ${y1 - y0}" role="img" aria-label="Floor map with the cart's path and the three fixed routers. The table below has the totals.">
    <image href="/mesh/walls.webp" width="${x1 - x0}" height="${y1 - y0}"/>
    ${spots.map(k => { const [x, y] = k.split(',').map(Number); return `<rect class="cell" data-k="${k}" x="${x - x0 - .44}" y="${fy(y) - .44}" width=".88" height=".88" rx=".2"/>` }).join('')}
    <rect class="mark" width="1.5" height="1.5" rx=".3" fill="none" stroke="#fff" stroke-width=".25" visibility="hidden"/>
    ${names.map(n => `<g class="router" data-n="${n}" transform="translate(${nodes[n][0] - x0} ${fy(nodes[n][1])})"><circle r="1.5"/><text y=".6">${n}</text></g>`).join('')}</svg>`
  const svg = plot.firstChild, rects = [...svg.querySelectorAll('.cell')], mark = svg.querySelector('.mark')
  let node = 'C', view = 'hop'
  const hide = () => { tip.hidden = true; mark.setAttribute('visibility', 'hidden') }
  function paint() {
    for (const e of rects) { const c = by[node].get(e.dataset.k); e.style.fill = !c ? 'none' : view === 'rssi' ? signal(c[2]) : c[5] === 'direct' ? DIRECT : RELAY }
    svg.querySelectorAll('.router').forEach(g => g.classList.toggle('on', g.dataset.n === node))
    document.querySelectorAll('.map-bar button').forEach(b => b.setAttribute('aria-pressed', b.dataset.node === node || b.dataset.view === view))
    $('#legend').innerHTML = view === 'hop' ? `<span><i style="background:${DIRECT}"></i>Direct to ${node}</span><span><i style="background:${RELAY}"></i>Relayed through another node</span>`
      : `<span>Weak, ${LO} dBm<i class="ramp" style="background:linear-gradient(90deg,${RAMP.map((c, i) => `${c} ${i * 20}% ${i * 20 + 20}%`)})"></i>Strong, ${HI} dBm</span><span><i style="background:${NONE}"></i>Too few readings</span>`
    const s = summary[node]
    $('#map-note').textContent = view === 'hop' ? `${Math.round(100 * s.relayed / s.spots)}% of locations mostly reached ${node} through a relay.` : `RSSI to ${node} ranged from ${s.lo} to ${s.hi} dBm.`
    hide()
  }
  document.querySelectorAll('.map-bar button').forEach(b => b.addEventListener('click', () => { node = b.dataset.node || node; view = b.dataset.view || view; paint() }))
  const over = e => {
    const r = svg.getBoundingClientRect(), k = r.width / (x1 - x0), x = (e.clientX - r.left) / k + x0, y = y1 - (e.clientY - r.top) / k
    let best, d = 2
    for (const c of by[node].values()) { const q = Math.hypot(c[0] - x, c[1] - y); if (q < d) { d = q; best = c } }
    if (!best) return hide()
    const [cx, cy, rssi, loss, rtt, hop] = best, px = (cx - x0) * k, py = fy(cy) * k
    mark.setAttribute('x', cx - x0 - .75); mark.setAttribute('y', fy(cy) - .75); mark.setAttribute('visibility', 'visible')
    tip.innerHTML = `<b>${hop === 'direct' ? `Direct to ${node}` : `To ${node} via ${hop}`}</b>${rssi == null ? '' : `RSSI ${rssi} dBm<br>`}${loss == null ? '' : `${loss}% packet loss`}${rtt == null ? '' : `<br>${rtt} ms RTT`}`
    tip.hidden = false
    tip.style.left = Math.min(Math.max(0, px + 16), box.clientWidth - tip.offsetWidth) + 'px'; tip.style.top = (py > tip.offsetHeight + 20 ? py - tip.offsetHeight - 16 : py + 20) + 'px'
  }
  svg.addEventListener('pointermove', over); svg.addEventListener('pointerdown', over); svg.addEventListener('pointerleave', e => { if (e.pointerType === 'mouse') hide() })
  $('#map-table').innerHTML = `<thead><tr>${['Node', 'Pings sent', 'Packet loss', 'Median RSSI', 'Min RSSI', 'Max RSSI', 'Locations relayed'].map(t => `<th scope="col">${t}</th>`).join('')}</tr></thead><tbody>${names.map(n => { const s = summary[n]; return `<tr><th scope="row">${n}</th><td>${s.pings.toLocaleString('en')}</td><td>${s.loss}%</td><td>${s.rssi} dBm</td><td>${s.lo} dBm</td><td>${s.hi} dBm</td><td>${s.relayed} of ${s.spots}</td></tr>` }).join('')}</tbody>`
  paint()
}
