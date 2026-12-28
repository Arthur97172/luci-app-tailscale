'use strict';
'require view';
'require tailscale.common as common';

return view.extend({
	handleSaveApply: null,
	handleSave: null,
	handleReset: null,
	load() {
		return Promise.resolve(common.api.getCachedStatus() || {});
	},
	latMs(s, ip) {
		const dm = s.derp_ms || {};
		if (dm[ip] && dm[ip].ms != null)
			return dm[ip].ms;
		return -2;
	},
	derpText(s) {
		const dm = s.derp_ms || {};
		for (const k in dm) {
			if (dm[k] && dm[k].via && dm[k].via !== 'direct')
				return dm[k].ms + 'ms';
		}
		return '—';
	},
	onlineCount(s) {
		let n = 0;
		for (const p of (s.peers || []))
			if (p.online)
				n++;
		return n;
	},
	topoLabel(value, maxChars) {
		const text = '' + (value || '');
		return text.length > maxChars ? text.slice(0, Math.max(1, maxChars - 1)) + '…' : text;
	},
	topoLinkPath(sx, sy, px, py, compact) {
		const f = (v) => v.toFixed(1);
		if (compact) {
			const dy = py - sy;
			return 'M' + f(sx) + ' ' + f(sy) + 'C' + f(sx) + ' ' + f(sy + dy * .45) + ' ' + f(px) + ' ' + f(py - dy * .45) + ' ' + f(px) + ' ' + f(py);
		}
		const dx = px - sx;
		return 'M' + f(sx) + ' ' + f(sy) + 'C' + f(sx + dx * .45) + ' ' + f(sy) + ' ' + f(px - dx * .45) + ' ' + f(py) + ' ' + f(px) + ' ' + f(py);
	},
	topoSvg(s, width) {
		const W = Math.max(220, Math.round(Number(width) || 900));
		const compact = W < 640;
		const padX = compact ? 8 : 10;
		const padY = compact ? 9 : 10;
		const pillH = compact ? 34 : 38;
		const pillGap = compact ? 8 : 12;
		const rowGap = compact ? 8 : 12;
		const fontName = compact ? 10 : 11;
		const host = { name: s.hostname || _('This host'), sub: _('This host'), me: true, on: true, dot: 'me', linkCls: '' };
		const allPeers = s.peers || [];
		const orderedPeers = allPeers.filter((p) => p && p.online).concat(allPeers.filter((p) => !p || !p.online));
		const peers = [];
		for (const p of orderedPeers.slice(0, 7)) {
			const online = !!p.online;
			const ms = online ? this.latMs(s, p.ip) : -1;
			const dot = online ? 'ok' : 'off';
			const linkCls = online ? '' : ' off';
			peers.push({ name: p.name || p.ip || '', sub: !online ? _('Offline') : ms === -2 ? _('Online') : ms + 'ms', on: online, me: false, dot: dot, linkCls: linkCls });
		}
		let H, selfBox, peerBoxes = [];
		if (compact) {
			const n = peers.length;
			let cols = 1;
			if (n === 2)
				cols = 2;
			else if (n === 3)
				cols = W >= 480 ? 3 : 2;
			else if (n === 4)
				cols = W >= 520 ? 4 : 2;
			else if (n > 4)
				cols = W >= 520 ? 4 : 2;
			const rows = n ? Math.ceil(n / cols) : 0;
			const fitW = n ? Math.floor((W - padX * 2 - (cols - 1) * pillGap) / cols) : W - padX * 2;
			const boxW = Math.max(56, Math.min(190, fitW));
			const gridH = rows ? rows * pillH + (rows - 1) * rowGap : 0;
			const arrowGap = rows ? 16 : 0;
			const contentH = pillH + arrowGap + gridH;
			H = Math.max(88, padY * 2 + contentH);
			const top = (H - contentH) / 2;
			selfBox = { x: (W - boxW) / 2, y: top + pillH / 2, w: boxW, h: pillH };
			let y = top + pillH + arrowGap + pillH / 2;
			for (let r = 0; r < rows; r++) {
				const count = Math.min(cols, n - r * cols);
				const rowW = count * boxW + (count - 1) * pillGap;
				const startX = (W - rowW) / 2;
				for (let c = 0; c < count; c++)
					peerBoxes.push({ x: startX + c * (boxW + pillGap), y: y, w: boxW, h: pillH });
				y += pillH + rowGap;
			}
		}
		else {
			const n = peers.length;
			const selfW = Math.min(178, Math.max(132, Math.round(W * 0.17)));
			const gapX = 28;
			const rightLimit = W - padX;
			let cols = 0, rows = 0;
			if (n) {
				if (n <= 4) {
					cols = n;
					rows = 1;
				}
				else {
					cols = Math.ceil(n / 2);
					rows = 2;
				}
			}
			const availW = Math.max(0, rightLimit - padX - selfW - gapX);
			const fitW = cols ? Math.floor((availW - (cols - 1) * pillGap) / cols) : 0;
			const peerW = Math.min(164, Math.max(96, fitW));
			const rowMax = cols ? cols * peerW + (cols - 1) * pillGap : 0;
			const groupW = selfW + (n ? gapX + rowMax : 0);
			const gridH = rows ? rows * pillH + (rows - 1) * rowGap : 0;
			H = Math.max(92, Math.max(pillH, gridH) + padY * 2);
			const startX = Math.max(padX, (W - groupW) / 2);
			selfBox = { x: startX, y: H / 2, w: selfW, h: pillH };
			const peerStartX = startX + selfW + gapX;
			const gridTop = (H - gridH) / 2 + pillH / 2;
			for (let r = 0; r < rows; r++) {
				const count = Math.min(cols, n - r * cols);
				const rowW = count * peerW + (count - 1) * pillGap;
				const rowX = peerStartX + (rowMax - rowW) / 2;
				for (let c = 0; c < count; c++)
					peerBoxes.push({ x: rowX + c * (peerW + pillGap), y: gridTop + r * (pillH + rowGap), w: peerW, h: pillH });
			}
		}
		let h = '';
		const selfCx = selfBox.x + selfBox.w / 2, selfCy = selfBox.y;
		for (let i = 0; i < peerBoxes.length; i++) {
			const b = peerBoxes[i];
			h += '<path class="tlink' + peers[i].linkCls + '" d="' + this.topoLinkPath(selfCx, selfCy, b.x + b.w / 2, b.y, compact) + '"/>';
		}
		const pulsePad = 4;
		h += '<rect class="me-pulse" x="' + (selfBox.x - pulsePad).toFixed(1) + '" y="' + (selfBox.y - selfBox.h / 2 - pulsePad).toFixed(1) + '" width="' + (selfBox.w + pulsePad * 2).toFixed(1) + '" height="' + (selfBox.h + pulsePad * 2).toFixed(1) + '" rx="' + ((selfBox.h + pulsePad * 2) / 2).toFixed(1) + '"/>';
		const pill = (n, b) => {
			const cy = b.y, cls = 'tnode' + (n.me ? ' me' : n.on ? ' on' : '');
			const maxChars = Math.max(4, Math.floor((b.w - 30) / (fontName * .58)));
			const label = this.topoLabel(n.name, maxChars);
			const tip = common.main.esc(n.name) + (n.sub ? ' · ' + common.main.esc(n.sub) : '');
			h += '<g><title>' + tip + '</title>' +
				'<rect class="' + cls + '" x="' + b.x.toFixed(1) + '" y="' + (cy - b.h / 2).toFixed(1) + '" width="' + b.w.toFixed(1) + '" height="' + b.h.toFixed(1) + '" rx="' + (b.h / 2).toFixed(1) + '"/>' +
				'<circle class="tdot ' + n.dot + '" cx="' + (b.x + 13).toFixed(1) + '" cy="' + cy.toFixed(1) + '" r="3"/>' +
				'<text class="ttxt" x="' + (b.x + 21).toFixed(1) + '" y="' + (cy - 2).toFixed(1) + '">' + common.main.esc(label) + '</text>' +
				'<text class="tsub" x="' + (b.x + 21).toFixed(1) + '" y="' + (cy + 10).toFixed(1) + '">' + common.main.esc(n.sub) + '</text></g>';
		};
		pill(host, selfBox);
		for (let i = 0; i < peers.length; i++)
			pill(peers[i], peerBoxes[i]);
		return { html: h, height: Math.round(H), compact: compact };
	},

	trafficPath(a, max) {
		let d = '';
		for (let j = 0; j < a.length; j++) {
			const x = (j / (a.length - 1)) * 600, y = 155 - (a[j] / max) * 145;
			d += (j ? 'L' : 'M') + x.toFixed(1) + ' ' + y.toFixed(1);
		}
		return d;
	},
	trafficScaleMax(peak) {
		let max = 4;
		const target = Math.max(0, Number(peak) || 0) * 1.15;
		while (max < target)
			max *= 2;
		return max;
	},
	formatTrafficTick(kb) {
		kb = Number(kb) || 0;
		if (!kb)
			return '0';
		if (kb >= 1048576)
			return (kb / 1048576).toFixed(1).replace(/\.0$/, '') + ' GB/s';
		if (kb >= 1024)
			return (kb / 1024).toFixed(2).replace(/\.?0+$/, '') + ' MB/s';
		if (kb >= 1)
			return (kb >= 100 ? kb.toFixed(0) : kb.toFixed(1).replace(/\.0$/, '')) + ' KB/s';
		return Math.round(kb * 1024) + ' B/s';
	},
	render(s) {
		s = s || {};
		const hasInitialStatus = Object.keys(s).length > 0;
		const ips = s.tail_ips || [];
		const initialRun = !hasInitialStatus ? '—' : !s.running ? _('Not running') : s.logged_in ? _('Logged in') : ['Starting', 'NoState'].includes(s.backend_state) ? _('Reconnecting') : _('Not logged in');
		const ring = (id, color, label) => '<div class="ring-box" id="' + id + 'RingBox"><svg width="148" height="148" viewBox="0 0 120 120" class="ring"><circle cx="60" cy="60" r="52" class="ring-bg"/>' +
			'<circle id="' + id + 'Ring" cx="60" cy="60" r="52" class="ring-fg" stroke="' + color + '"/><text x="60" y="56" id="' + id + 'Pct">—</text>' +
			'<text x="60" y="74" class="ring-lab">' + label + '</text><text x="60" y="91" class="ring-sub" id="' + id + 'Abs">—</text></svg></div>';
		const body =
			'<div class="grid" style="gap:14px">' +
			'<div class="card glass core-banner" id="coreBanner" style="display:' + (hasInitialStatus && !s.binary_ok ? '' : 'none') + '"><b>' + common.icons.icon('warn') + ' ' + _('Core missing') + '</b><button type="button" class="btn sm" id="coreInstall">' + _('Click to install core') + '</button></div>' +
			'<div class="grid g4">' +
			'<div class="card glass login-status-card"><div class="login-status-header"><h3>' + common.icons.icon('power') + ' ' + _('Service control') + '</h3><div class="stat-v" id="runState">● ' + common.main.esc(initialRun) + '</div></div>' +
			'<div class="login-status-controls"><button type="button" class="run-power-button breathing' + (s.enabled ? ' is-enabled' : ' is-disabled') + '" id="runToggle" title="' + _('Enable or disable Tailscale') + '" aria-label="' + _('Enable or disable Tailscale') + '" aria-pressed="' + (s.enabled ? 'true' : 'false') + '"' + (hasInitialStatus && s.binary_ok ? '' : ' disabled') + '><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M12 2.5v9"/><path d="M7 5.6a8 8 0 1 0 10 0" stroke-width="3.2"/></svg></button>' +
			'<button type="button" class="iconbtn restart-iconbtn" id="restartBtn" title="' + _('Restart Tailscale service') + '"' + (hasInitialStatus && s.binary_ok ? '' : ' disabled') + '>' + common.icons.icon('refresh') + '</button></div>' +
			'<div class="stat-s" id="runSub"></div><div class="run-transition" id="runTransition"><span class="spinner"></span><span id="transitionText"></span></div></div>' +
			'<div class="card glass" id="verCard"><h3>' + common.icons.icon('download') + ' ' + _('Version info') + '</h3>' +
			'<div class="ver-card-list">' +
			'<div class="ver-card-row"><span>' + _('Tailscale core') + '</span><b id="verNum">' + common.main.esc(s.version ? ('' + s.version).split(/[ \n]/)[0] : '—') + '</b></div>' +
			'<div class="ver-card-row"><span>' + _('LuCI plugin') + '</span><b id="luciVerNum">' + common.main.esc(s.luci_version || '—') + '</b></div>' +
			'</div></div>' +
			'<div class="card glass"><h3>' + common.icons.icon('link') + ' ' + _('Tail IP') + '</h3>' +
			'<div class="stat-v" id="ipNum">' + common.main.esc(ips[0] || '—') + '</div>' +
			'<div class="stat-s" id="hostIpSub"><span id="hostName">' + common.main.esc(s.hostname || '') + '</span><span id="copyIpSep" style="display:' + (ips[0] ? '' : 'none') + '"> · </span><a href="#" id="copyIp" style="display:' + (ips[0] ? '' : 'none') + '">' + _('Copy') + '</a></div></div>' +
			'<div class="card glass" id="tailCard"><h3>' + common.icons.icon('globe') + ' ' + _('Tailnet info') + '</h3>' +
			'<div id="tailOn" style="display:' + (hasInitialStatus && s.logged_in ? '' : 'none') + '"><div class="stat-v" id="tailName">' + common.main.esc(s.tailnet || '—') + '</div>' +
			'<div class="stat-s" id="tailSub"></div></div>' +
			'<div id="tailOff" style="display:' + (hasInitialStatus && !s.logged_in ? '' : 'none') + '"><div class="stat-v tail-off">' + _('Not logged in') + '</div>' +
			'<div class="stat-s">' + _('Click to login') + '</div></div></div></div>' +
			'<div class="card glass traffic-card" id="trafficCard"><h3>' + common.icons.icon('activity') + ' ' + _('Tailscale traffic') + '</h3>' +
			'<div class="traffic-metrics">' +
			'<div class="traffic-group"><div class="traffic-group-title">' + _('Current rates') + '</div><div class="traffic-group-grid">' +
			'<div class="traffic-metric"><div class="traffic-metric-label"><i class="swd traffic-down-bg"></i>' + _('Download') + '</div><div class="traffic-metric-value"><b id="rateDown">0</b><span id="rateDownUnit">B/s</span></div></div>' +
			'<div class="traffic-metric"><div class="traffic-metric-label"><i class="swd traffic-up-bg"></i>' + _('Upload') + '</div><div class="traffic-metric-value"><b id="rateUp">0</b><span id="rateUpUnit">B/s</span></div></div>' +
			'</div></div>' +
			'<div class="traffic-group"><div class="traffic-group-title">' + _('Total since this run') + '</div><div class="traffic-group-grid">' +
			'<div class="traffic-metric"><div class="traffic-metric-label"><i class="swd traffic-down-bg"></i>' + _('Download') + '</div><div class="traffic-metric-value"><b id="totalDown">—</b></div></div>' +
			'<div class="traffic-metric"><div class="traffic-metric-label"><i class="swd traffic-up-bg"></i>' + _('Upload') + '</div><div class="traffic-metric-value"><b id="totalUp">—</b></div></div>' +
			'</div></div></div>' +
			'<div class="traffic-chart-wrap" id="totalTrafficChartWrap">' +
			'<div class="traffic-y-axis" id="totalTrafficYAxis" aria-hidden="true"><span style="top:6.25%">—</span><span style="top:28.90625%">—</span><span style="top:51.5625%">—</span><span style="top:74.21875%">—</span><span style="top:96.875%">—</span></div>' +
			'<div class="traffic-plot"><svg id="totalTrafficChart" class="traffic-mini-chart" viewBox="0 0 600 160" preserveAspectRatio="none" aria-hidden="true">' +
			'<g class="traffic-mini-grid"><line x1="0" y1="10" x2="600" y2="10"/><line x1="0" y1="46.25" x2="600" y2="46.25"/><line x1="0" y1="82.5" x2="600" y2="82.5"/><line x1="0" y1="118.75" x2="600" y2="118.75"/><line x1="0" y1="155" x2="600" y2="155"/><line x1="0" y1="10" x2="0" y2="155"/><line x1="200" y1="10" x2="200" y2="155"/><line x1="400" y1="10" x2="400" y2="155"/><line x1="600" y1="10" x2="600" y2="155"/></g>' +
			'<path id="totalDownLine" class="tline traffic-down-line"/><path id="totalUpLine" class="tline traffic-up-line"/><circle id="totalDownHead" class="traffic-mini-head traffic-down-fill" r="4"/><circle id="totalUpHead" class="traffic-mini-head traffic-up-fill" r="4"/></svg>' +
			'<div class="traffic-hover-guide" id="totalTrafficGuide" hidden aria-hidden="true"></div>' +
			'<div class="traffic-hover-dot traffic-hover-down" id="totalTrafficHoverDown" hidden aria-hidden="true"></div>' +
			'<div class="traffic-hover-dot traffic-hover-up" id="totalTrafficHoverUp" hidden aria-hidden="true"></div>' +
			'<div class="traffic-tooltip" id="totalTrafficTip" hidden></div></div>' +
			'<div class="traffic-x-axis" id="totalTrafficXAxis" aria-hidden="true"><span style="left:0">-90s</span><span style="left:33.333%">-60s</span><span style="left:66.667%">-30s</span><span style="left:100%">' + _('Now') + '</span></div>' +
			'</div></div>' +
			'<div class="card glass"><h3>' + common.icons.icon('dashboard') + ' ' + _('System resources') + '</h3><div class="perf">' +
			ring('sysload', '#f5a524', _('System load')) + ring('sysmem', '#34d399', _('System memory')) +
			ring('cpu', '#4cc2ff', _('Tailscale CPU')) + ring('mem', '#7b61ff', _('Tailscale memory')) + '</div></div>' +
			'<div class="card glass topology-card"><div class="topology-header"><div class="topology-title"><h3>' + common.icons.icon('network') + ' ' + _('Topology') + '</h3>' +
			'<span class="stat-s" id="topoNote"></span></div>' +
			'<div class="tlegend topology-legend">' +
			'<span><i class="swd" style="background:var(--ok)"></i>' + _('Online') + '</span>' +
			'<span><i class="swd" style="background:var(--muted)"></i>' + _('Offline') + '</span></div></div>' +
			'<svg id="topo" class="topology-graph" viewBox="0 0 600 92" aria-hidden="true"></svg></div></div>';
		const d = document.createElement('div');
		d.innerHTML = common.main.shell('overview', body);
		const root = d.querySelector('#app');
		const self = this;
		let busy = false, loginBusy = false, pendingEnabled = null, current = s, lastCpu = 0, prevCpuSample = null, prevRx = -1, prevTx = -1, prevSample = 0;
		const knownAuth = common.api.getKnownAuth() || {};
		let lastKnownLoggedIn = !!s.logged_in || !!knownAuth.logged_in, lastKnownTailnet = s.tailnet || knownAuth.tailnet || '', authGraceUntil = lastKnownLoggedIn ? Date.now() + 90000 : 0;
		let lifecycleTrace = null;
		const coreCount = (st) => {
			const n = Number(st.cpu_cores);
			return Number.isFinite(n) && n > 0 ? n : 1;
		};
		const cpuSample = (st) => {
			const pid = st.tailscale_pid == null ? '' : '' + st.tailscale_pid;
			const proc = Number(st.tailscale_proc_ticks);
			const total = Number(st.cpu_total_ticks);
			const cores = coreCount(st);
			return pid && Number.isFinite(proc) && Number.isFinite(total) && total > 0 ? { pid, proc, total, cores } : null;
		};
		const setRing = (id, frac, pct, abs, title) => {
			root.querySelector('#' + id + 'Ring').style.strokeDashoffset = (326.7 * (1 - Math.max(0, Math.min(1, frac)))).toFixed(1);
			root.querySelector('#' + id + 'Pct').textContent = pct;
			root.querySelector('#' + id + 'Abs').textContent = abs;
			root.querySelector('#' + id + 'RingBox').title = title || '';
		};
		if (s.running)
			prevCpuSample = cpuSample(s);
		const down = [], up = [];
		for (let i = 0; i < 60; i++) {
			down.push(0);
			up.push(0);
		}
		let trafficHoverRatio = null, trafficHoverMax = 4;
		const paintPowerButton = (enabled, waiting) => {
			const button = root.querySelector('#runToggle');
			button.setAttribute('aria-pressed', enabled ? 'true' : 'false');
			button.classList.toggle('is-waiting', !!waiting);
			button.classList.toggle('is-enabled', !!enabled && !waiting);
			button.classList.toggle('is-disabled', !enabled && !waiting);
			button.classList.add('breathing');
		};
		const paintRun = (st) => {
			const el = root.querySelector('#runState'), sub = root.querySelector('#runSub'), toggle = root.querySelector('#runToggle'), restart = root.querySelector('#restartBtn');
			const loggedIn = !!st.display_logged_in, reconnecting = !!st.auth_reconnecting, running = !!st.running;
			el.textContent = '● ' + (!running ? _('Not running') : loggedIn ? _('Logged in') : reconnecting ? _('Reconnecting') : _('Not logged in'));
			el.style.color = !running ? 'var(--muted)' : loggedIn ? 'var(--ok)' : reconnecting ? 'var(--warn)' : 'var(--err)';
			sub.textContent = !st.binary_ok ? _('Core missing') : !running ? '' : reconnecting ? _('Waiting for Tailscale to reconnect') : loggedIn ? '' : _('Running but not logged in, click to login');
			paintPowerButton(pendingEnabled == null ? !!st.enabled : pendingEnabled, reconnecting);
			toggle.disabled = !st.binary_ok || busy;
			restart.disabled = !st.binary_ok || busy;
			const canLogin = !!st.binary_ok && !!st.running && !busy && !reconnecting;
			for (const target of [el, sub]) {
				target.style.cursor = canLogin ? 'pointer' : '';
				if (canLogin) {
					target.setAttribute('role', 'button');
					target.setAttribute('tabindex', '0');
				}
				else {
					target.removeAttribute('role');
					target.removeAttribute('tabindex');
				}
			}
		};
		const updateTrafficTotal = (selector, value) => {
			const el = root.querySelector(selector);
			if (el)
				el.textContent = value;
		};
		const updateTrafficRate = (numberSelector, unitSelector, rate) => {
			const number = root.querySelector(numberSelector), unit = root.querySelector(unitSelector);
			if (!number || !unit)
				return;
			const parts = self.formatTrafficTick(rate).split(' ');
			const value = parts[0], rateUnit = parts[1] || 'B/s';
			if (number.textContent !== value)
				number.textContent = value;
			if (unit.textContent !== rateUnit)
				unit.textContent = rateUnit;
		};
		const hideTrafficHover = () => {
			trafficHoverRatio = null;
			for (const selector of ['#totalTrafficGuide', '#totalTrafficHoverDown', '#totalTrafficHoverUp', '#totalTrafficTip']) {
				const el = root.querySelector(selector);
				if (el)
					el.hidden = true;
			}
		};
		const renderTrafficHover = () => {
			if (trafficHoverRatio == null)
				return;
			const plot = root.querySelector('.traffic-plot');
			const guide = root.querySelector('#totalTrafficGuide'), tip = root.querySelector('#totalTrafficTip');
			const dotDown = root.querySelector('#totalTrafficHoverDown'), dotUp = root.querySelector('#totalTrafficHoverUp');
			if (!plot || !guide || !tip || !dotDown || !dotUp)
				return;
			const rect = plot.getBoundingClientRect();
			if (!rect.width || !rect.height)
				return;
			const n = down.length;
			if (!n)
				return;
			const index = n > 1 ? Math.max(0, Math.min(n - 1, Math.round(trafficHoverRatio * (n - 1)))) : 0;
			const px = n > 1 ? (index / (n - 1)) * rect.width : 0;
			const max = trafficHoverMax || 4;
			const yDown = 155 - (down[index] / max) * 145;
			const yUp = 155 - (up[index] / max) * 145;
			const topPct = (y) => (Math.max(0, Math.min(160, y)) / 160 * 100).toFixed(2) + '%';
			guide.hidden = false;
			guide.style.left = px + 'px';
			dotDown.hidden = false;
			dotDown.style.left = px + 'px';
			dotDown.style.top = topPct(yDown);
			dotUp.hidden = false;
			dotUp.style.left = px + 'px';
			dotUp.style.top = topPct(yUp);
			const secondsAgo = Math.round((n - 1 - index) / (n - 1) * 90);
			const head = index === n - 1 ? _('Now') : '-' + secondsAgo + 's';
			const html = '<div class="traffic-tooltip-head">' + head + '</div>' +
				'<div class="traffic-tooltip-row"><i class="swd traffic-down-bg"></i><span>' + _('Download') + '</span><b>' + self.formatTrafficTick(down[index]) + '</b></div>' +
				'<div class="traffic-tooltip-row"><i class="swd traffic-up-bg"></i><span>' + _('Upload') + '</span><b>' + self.formatTrafficTick(up[index]) + '</b></div>';
			if (tip._html !== html) {
				tip.innerHTML = html;
				tip._html = html;
			}
			tip.hidden = false;
			const tipWidth = tip.offsetWidth || 140;
			let left = px + 12;
			if (left + tipWidth > rect.width)
				left = px - tipWidth - 12;
			tip.style.left = Math.max(0, Math.min(rect.width - tipWidth, left)) + 'px';
			tip.style.top = '8px';
		};
		let lastTopoWidth = 0, topoObserver = null;
		const topoWidth = () => {
			const svg = root.querySelector('#topo');
			if (!svg)
				return 900;
			const rect = typeof svg.getBoundingClientRect === 'function' ? svg.getBoundingClientRect() : null;
			let w = rect && rect.width > 0 ? rect.width : (svg.clientWidth || 0);
			if (!w && svg.parentElement)
				w = Math.max(0, (svg.parentElement.clientWidth || 0) - 32);
			return Math.max(220, Math.round(w || 900));
		};
		const paintTopo = (st) => {
			const svg = root.querySelector('#topo');
			if (!svg)
				return;
			const w = topoWidth();
			lastTopoWidth = w;
			const out = self.topoSvg(st || {}, w);
			svg.setAttribute('viewBox', '0 0 ' + w + ' ' + out.height);
			svg.style.height = out.height + 'px';
			svg.classList.toggle('compact', out.compact);
			svg.innerHTML = out.html;
		};
		if (typeof ResizeObserver !== 'undefined') {
			topoObserver = new ResizeObserver(() => {
				if (!root.isConnected) {
					topoObserver.disconnect();
					return;
				}
				if (topoWidth() !== lastTopoWidth)
					paintTopo(current);
			});
			topoObserver.observe(root.querySelector('#topo'));
		}
		const paintDyn = (st) => {
			const authRejected = ['NeedsLogin', 'NeedsMachineAuth', 'InUseOtherUser'].includes(st.backend_state);
			if (st.logged_in) {
				lastKnownLoggedIn = true;
				lastKnownTailnet = st.tailnet || lastKnownTailnet;
				authGraceUntil = 0;
			}
			else if (authRejected) {
				lastKnownLoggedIn = false;
				lastKnownTailnet = '';
				authGraceUntil = 0;
			}
			const reconnecting = !!st.running && !st.logged_in && !authRejected && (Date.now() < authGraceUntil || ['Starting', 'NoState'].includes(st.backend_state));
			current = Object.assign({}, st, { display_logged_in: !!st.logged_in || reconnecting && lastKnownLoggedIn, auth_reconnecting: reconnecting });
			root.querySelector('#coreBanner').style.display = st.binary_ok ? 'none' : '';
			root.querySelector('#verNum').textContent = st.version ? ('' + st.version).split(/[ \n]/)[0] : '—';
			root.querySelector('#luciVerNum').textContent = st.luci_version || '—';
			if (!busy)
				paintRun(current);
			const ips = Array.isArray(st.tail_ips) ? st.tail_ips : [];
			const ip = ips[0] || '';
			root.querySelector('#ipNum').textContent = ip || '—';
			root.querySelector('#hostName').textContent = st.hostname || '';
			root.querySelector('#copyIpSep').style.display = ip ? '' : 'none';
			root.querySelector('#copyIp').style.display = ip ? '' : 'none';
			root.querySelector('#tailOn').style.display = current.display_logged_in ? '' : 'none';
			root.querySelector('#tailOff').style.display = current.display_logged_in ? 'none' : '';
			root.querySelector('#tailName').textContent = st.tailnet || (current.auth_reconnecting ? lastKnownTailnet : '') || '—';
			root.querySelector('#tailSub').textContent = current.auth_reconnecting ? _('Waiting for Tailscale to reconnect') : _('DERP latency') + ' ' + self.derpText(st) + ' · ' + self.onlineCount(st) + ' ' + _('online units');
			root.querySelector('#tailOff .stat-v').textContent = current.auth_reconnecting ? _('Reconnecting') : _('Not logged in');
			root.querySelector('#tailOff .stat-s').textContent = current.auth_reconnecting ? _('Waiting for Tailscale to reconnect') : _('Click to login');
			paintTopo(st);
			const n = (st.peers || []).length;
			root.querySelector('#topoNote').textContent = n > 7 ? _('Showing 8 of N nodes, see Nodes page').replace('N', '' + (n + 1)) : _('All N nodes shown').replace('N', '' + (n + 1));
			const rx = +st.rx_bytes || 0, tx = +st.tx_bytes || 0, sampleAt = Date.now();
			const elapsed = prevSample ? Math.max(1, (sampleAt - prevSample) / 1000) : 2;
			let vd = 0, vu = 0;
			if (prevRx >= 0) {
				vd = Math.max(0, (rx - prevRx) / elapsed / 1024);
				vu = Math.max(0, (tx - prevTx) / elapsed / 1024);
			}
			prevRx = rx;
			prevTx = tx;
			prevSample = sampleAt;
			down.push(vd);
			down.shift();
			up.push(vu);
			up.shift();
			updateTrafficRate('#rateDown', '#rateDownUnit', vd);
			updateTrafficRate('#rateUp', '#rateUpUnit', vu);
			let peak = 0;
			for (let i = 0; i < 60; i++)
				peak = Math.max(peak, down[i], up[i]);
			const max = self.trafficScaleMax(peak);
			trafficHoverMax = max;
			const yLabels = root.querySelectorAll('#totalTrafficYAxis span');
			const yTicks = [max, max * .75, max * .5, max * .25, 0];
			for (let i = 0; i < yLabels.length && i < yTicks.length; i++)
				yLabels[i].textContent = self.formatTrafficTick(yTicks[i]);
			const dD = self.trafficPath(down, max), dU = self.trafficPath(up, max);
			const totalDownLine = root.querySelector('#totalDownLine');
			const totalUpLine = root.querySelector('#totalUpLine');
			const totalDownHead = root.querySelector('#totalDownHead');
			const totalUpHead = root.querySelector('#totalUpHead');
			if (totalDownLine) totalDownLine.setAttribute('d', dD);
			if (totalUpLine) totalUpLine.setAttribute('d', dU);
			if (totalDownHead) {
				totalDownHead.setAttribute('cx', 600);
				totalDownHead.setAttribute('cy', 155 - (down[59] / max) * 145);
			}
			if (totalUpHead) {
				totalUpHead.setAttribute('cx', 600);
				totalUpHead.setAttribute('cy', 155 - (up[59] / max) * 145);
			}
			renderTrafficHover();
			updateTrafficTotal('#totalDown', common.main.fmtBytes(rx));
			updateTrafficTotal('#totalUp', common.main.fmtBytes(tx));
			if (st.running) {
				const sample = cpuSample(st);
				if (sample) {
					if (prevCpuSample && sample.pid === prevCpuSample.pid) {
						if (sample.total > prevCpuSample.total && sample.proc >= prevCpuSample.proc) {
							const pct = Math.round((sample.proc - prevCpuSample.proc) * sample.cores * 1000 / (sample.total - prevCpuSample.total)) / 10;
							if (Number.isFinite(pct))
								lastCpu = Math.max(0, Math.min(100, pct));
						}
						else if (sample.total < prevCpuSample.total || sample.proc < prevCpuSample.proc) {
							lastCpu = 0;
						}
					}
					else {
						lastCpu = 0;
					}
					prevCpuSample = sample;
				}
				else {
					lastCpu = 0;
					prevCpuSample = null;
				}
			}
			else {
				lastCpu = 0;
				prevCpuSample = null;
			}
			const cpuCores = coreCount(st), cpuVal = lastCpu.toFixed(2);
			setRing('cpu', lastCpu / 100, st.running ? lastCpu.toFixed(1) + '%' : '0%', (st.running ? cpuVal : '0.00') + ' / ' + _('%d cores').format(cpuCores), st.running ? _('tailscaled process current CPU usage: %s of one core').format(cpuVal + '%') : _('Unavailable'));
			const mt = +st.mem_total || 0, rss = +st.tailscale_mem_kb || 0;
			if (mt > 0 && st.running)
				setRing('mem', rss / mt, (Math.max(0, rss / mt) * 100).toFixed(1) + '%', common.main.fmtBytes(rss * 1024), _('Resident memory (RSS) used by the tailscaled process'));
			else
				setRing('mem', 0, st.running ? '—' : '0%', st.running ? '—' : '0 B', _('Resident memory (RSS) used by the tailscaled process'));
			const memTotal = +st.mem_total || 0, memAvail = +st.mem_avail || 0;
			if (memTotal > 0) {
				const used = Math.max(0, memTotal - memAvail), usedText = common.main.fmtBytes(used * 1024), totalText = common.main.fmtBytes(memTotal * 1024);
				setRing('sysmem', used / memTotal, (used / memTotal * 100).toFixed(1) + '%', usedText, _('System memory') + ' · ' + usedText + ' / ' + totalText);
			}
			else {
				setRing('sysmem', 0, '—', _('Unavailable'), '');
			}
			const loadRaw = st.load1;
			const load = loadRaw === '' || loadRaw == null ? NaN : Number(loadRaw);
			const cores = coreCount(st);
			if (Number.isFinite(load)) {
				const loadText = load.toFixed(2), loadPct = Math.min(100, load / Math.max(1, cores) * 100);
				setRing('sysload', load / Math.max(1, cores), loadPct.toFixed(1) + '%', loadText + ' / ' + _('%d cores').format(cores), _('System load') + ' · ' + loadText + ' / ' + _('%d cores').format(cores));
			}
			else {
				setRing('sysload', 0, '—', _('Unavailable'), '');
			}
		};
		const openLogin = () => {
			if (busy || loginBusy)
				return;
			loginBusy = true;
			common.login.open(current).then(() => { loginBusy = false; }, () => { loginBusy = false; });
		};
		const runStatusLogin = (e) => {
			if (e.type === 'keydown') {
				if (e.key !== 'Enter' && e.key !== ' ')
					return;
				e.preventDefault();
			}
			if (!current.binary_ok || !current.running || current.auth_reconnecting)
				return;
			openLogin();
		};
		const showTransition = (text) => {
			busy = true;
			root.querySelector('#transitionText').textContent = text;
			root.querySelector('#runTransition').classList.add('show', 'breathing');
			paintPowerButton(pendingEnabled == null ? !!current.enabled : pendingEnabled, true);
			root.querySelector('#runToggle').disabled = true;
			root.querySelector('#restartBtn').disabled = true;
		};
		const hideTransition = () => {
			busy = false;
			root.querySelector('#runTransition').classList.remove('show', 'breathing');
			paintPowerButton(pendingEnabled == null ? !!current.enabled : pendingEnabled, !!current.auth_reconnecting);
			root.querySelector('#runToggle').disabled = !current.binary_ok;
			root.querySelector('#restartBtn').disabled = !current.binary_ok;
		};
		const recordLifecycleStatus = (trace, st) => {
			st = st || {};
			trace.samples.push({ ms: Date.now() - trace.startedAt, running: !!st.running, logged_in: !!st.logged_in, backend_state: st.backend_state || '', enabled: st.enabled == null ? null : !!st.enabled, pid: st.tailscale_pid || '', fw_iface: !!st.fw_iface, fw_zone: !!st.fw_zone });
		};
		const reportLifecycleTrace = (trace) => {
			if (!trace || trace.reported)
				return;
			trace.reported = true;
			console.info('[Tailscale lifecycle trace]', JSON.stringify({ action: trace.action, elapsed_ms: Date.now() - trace.startedAt, samples: trace.samples }));
			if (lifecycleTrace === trace)
				lifecycleTrace = null;
		};
		const waitState = (want, n, settleAt, checkEnabled, previousProcess, silentTimeout, trace) => {
			if (!root.isConnected)
				return;
			const action = checkEnabled ? (want ? 'start' : 'stop') : 'restart';
			if (!trace) {
				if (lifecycleTrace)
					reportLifecycleTrace(lifecycleTrace);
				trace = { action, startedAt: Date.now(), samples: [], reported: false, observeUntil: 0 };
				lifecycleTrace = trace;
			}
			if (n <= 0) {
				root.querySelector('#restartBtn').classList.remove('is-spinning');
				common.api.getStatus(true).then((cur) => {
					current = cur || {};
					recordLifecycleStatus(trace, current);
					if (pendingEnabled != null && current.enabled != null && !!current.enabled === pendingEnabled)
						pendingEnabled = null;
					hideTransition();
					paintDyn(current);
					common.main.badges(root, current);
					reportLifecycleTrace(trace);
				}).catch((e) => {
					trace.samples.push({ ms: Date.now() - trace.startedAt, error: e && e.message ? e.message : 'status_rpc' });
					hideTransition();
					reportLifecycleTrace(trace);
				});
				if (!silentTimeout)
					common.main.toast(_('Service state timed out'));
				return;
			}
			common.api.getStatus(true).then((cur) => {
				cur = cur || {};
				recordLifecycleStatus(trace, cur);
				const currentStart = +cur.tailscale_start_ticks || 0;
				const pidChanged = !!cur.tailscale_pid && previousProcess && '' + cur.tailscale_pid !== previousProcess.pid;
				const startChanged = !!previousProcess && previousProcess.start != null && currentStart > 0 && currentStart !== previousProcess.start;
				const processChanged = !previousProcess || !previousProcess.pid || pidChanged || startChanged;
				const matched = !!cur.running === want && (!checkEnabled || !!cur.enabled === want) && processChanged;
				if (matched && (!settleAt || Date.now() >= settleAt)) {
					if (checkEnabled)
						pendingEnabled = null;
					hideTransition();
					root.querySelector('#restartBtn').classList.remove('is-spinning');
					current = cur;
					paintDyn(cur);
					common.main.badges(root, cur);
					if (action === 'stop' || cur.logged_in) {
						reportLifecycleTrace(trace);
					}
					else {
						trace.observeUntil = Date.now() + 300000;
					}
					return;
				}
				common.main.badges(root, previousProcess || matched && settleAt ? { restarting: true } : cur);
				setTimeout(() => waitState(want, n - 1, settleAt, checkEnabled, previousProcess, silentTimeout, trace), 1500);
			}).catch((e) => {
				trace.samples.push({ ms: Date.now() - trace.startedAt, error: e && e.message ? e.message : 'status_rpc' });
				setTimeout(() => waitState(want, n - 1, settleAt, checkEnabled, previousProcess, silentTimeout, trace), 1500);
			});
		};

		const setEnabled = (want) => {
			const prev = current.enabled == null ? !!current.running : !!current.enabled;
			const wasRunning = !!current.running;
			const service = (action) => common.api.service(action).then((r) => {
				if (!r || r.accepted === false) {
					const detail = { action, accepted: !!(r && r.accepted), busy: !!(r && r.busy), error: r && r.error || '' };
					console.error('[Tailscale service action rejected]', JSON.stringify(detail));
					throw new Error(detail.busy ? 'busy' : detail.error || 'service');
				}
				return r;
			});
			if (busy || want === prev)
				return;
			if (want && lastKnownLoggedIn)
				authGraceUntil = Date.now() + 90000;
			pendingEnabled = want;
			paintPowerButton(want);
			showTransition(want ? _('Starting service') : _('Stopping service'));
			common.api.setConfig('main', { enabled: want ? '1' : '0' }).then((saved) => {
				if (!saved || saved.ok === false)
					throw new Error(saved && saved.error ? 'config:' + saved.error : 'config');
				if (want)
					return service('enable').then(() => wasRunning ? { accepted: true } : service('start'));
				return (wasRunning ? service('stop') : Promise.resolve({ accepted: true })).then(() => service('disable'));
			}).then((r) => {
				if (!r || r.accepted === false)
					throw new Error('service');
				waitState(want, want ? 40 : 12, null, true);
			}).catch((e) => {
				console.error('[Tailscale service action failed]', e && e.message ? e.message : e);
				pendingEnabled = prev;
				common.api.setConfig('main', { enabled: prev ? '1' : '0' }).catch(() => {}).then(() => service(prev ? 'enable' : 'disable').catch(() => {})).then(() => {
					if (prev && wasRunning)
						return service('start').catch(() => {});
				}).then(() => common.api.getStatus(true)).then((cur) => {
					current = cur || {};
					pendingEnabled = null;
					hideTransition();
					paintDyn(current);
					common.main.badges(root, current);
				}).catch(() => {
					pendingEnabled = null;
					hideTransition();
					paintPowerButton(prev);
				});
				common.main.toast(_('Tailscale service action failed'));
			});
		};
		common.main.wire('overview', root, hasInitialStatus ? s : null);
		common.login.init(root);
		if (hasInitialStatus)
			paintDyn(s);
		root.querySelector('#coreBanner').addEventListener('click', () => { location.href = L.url('admin/services/tailscale/update'); });
		root.querySelector('#coreInstall').addEventListener('click', (e) => {
			e.stopPropagation();
			location.href = L.url('admin/services/tailscale/update');
		});
		root.querySelector('#verCard').addEventListener('click', () => { location.href = L.url('admin/services/tailscale/update'); });
		root.querySelector('#copyIp').addEventListener('click', (e) => {
			e.preventDefault();
			common.main.copy((current.tail_ips || [])[0] || '');
		});
		root.querySelector('#tailCard').addEventListener('click', () => {
			if (current.binary_ok != null && !current.auth_reconnecting)
				openLogin();
		});
		for (const selector of ['#runState', '#runSub']) {
			const target = root.querySelector(selector);
			target.addEventListener('click', runStatusLogin);
			target.addEventListener('keydown', runStatusLogin);
		}
		root.querySelector('#runToggle').addEventListener('click', (e) => setEnabled(e.currentTarget.getAttribute('aria-pressed') !== 'true'));
		const trafficPlot = root.querySelector('.traffic-plot');
		if (trafficPlot) {
			const onTrafficPointer = (e) => {
				const rect = trafficPlot.getBoundingClientRect();
				if (!rect.width)
					return;
				trafficHoverRatio = Math.max(0, Math.min(1, (e.clientX - rect.left) / rect.width));
				renderTrafficHover();
			};
			trafficPlot.addEventListener('pointermove', onTrafficPointer);
			trafficPlot.addEventListener('pointerdown', onTrafficPointer);
			trafficPlot.addEventListener('pointerleave', hideTrafficHover);
			trafficPlot.addEventListener('pointercancel', hideTrafficHover);
		}
		root.querySelector('#restartBtn').addEventListener('click', () => {
			if (busy)
				return;
			if (!current.binary_ok) {
				common.main.toast(_('Please install the core first'));
				return;
			}
			if (lastKnownLoggedIn)
				authGraceUntil = Date.now() + 90000;
			const startTicks = +current.tailscale_start_ticks || 0;
			const previousProcess = current.tailscale_pid ? { pid: '' + current.tailscale_pid, start: startTicks > 0 ? startTicks : null } : null;
			showTransition(_('Restarting Tailscale service'));
			common.main.badges(root, { restarting: true });
			root.querySelector('#restartBtn').classList.add('is-spinning');
			common.api.service('restart').then((r) => {
				if (!r || r.accepted === false)
					throw new Error('service');
				waitState(true, 40, Date.now() + 3000, false, previousProcess, true);
			}).catch(() => {
				hideTransition();
				root.querySelector('#restartBtn').classList.remove('is-spinning');
				common.api.getStatus(true).then((cur) => {
					current = cur || {};
					paintDyn(current);
					common.main.badges(root, current);
				});
			});
		});
		let unsubscribeStatus;
		unsubscribeStatus = common.main.onStatus((cur) => {
			if (!root.isConnected) {
				unsubscribeStatus();
				if (topoObserver)
					topoObserver.disconnect();
				return;
			}
			if (busy || loginBusy || root.querySelector('#loginOverlay').classList.contains('login-busy'))
				return;
			cur = cur || {};
			if (pendingEnabled != null && cur.enabled != null && !!cur.enabled === pendingEnabled)
				pendingEnabled = null;
			if (lifecycleTrace) {
				recordLifecycleStatus(lifecycleTrace, cur);
				if (cur.logged_in || lifecycleTrace.observeUntil && Date.now() >= lifecycleTrace.observeUntil)
					reportLifecycleTrace(lifecycleTrace);
			}
			paintDyn(cur);
		});
		return d;
	}
});
