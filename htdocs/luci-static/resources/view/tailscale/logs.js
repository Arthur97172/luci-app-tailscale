'use strict';
'require view';
'require tailscale.common as common';

let saveAction = null;
let resetAction = null;
let captureAction = null;

return view.extend({
	handleSave() {
		if (!saveAction)
			return Promise.resolve();
		return common.main.stageUci(saveAction()).then(() => {
			if (captureAction)
				captureAction();
		});
	},
	handleSaveApply(ev, mode) {
		return this.handleSave(ev).then(() => common.main.applyUci(mode));
	},
	handleReset() {
		return resetAction ? (resetAction(), Promise.resolve()) : Promise.resolve();
	},
	load() {
		return common.api.getConfig('main').catch(() => ({})).then((o) => ({
			loading: true,
			config: (o && o.config) || {}
		}));
	},
	render(g) {
		g = g || {};
		const M = g.config || {};
		const on = (v) => v === '1' || v === 1 || v === true;
		const val = (v) => common.main.esc(v == null ? '' : v);
		const logLoading = g.loading ? _('Loading logs') : '';
		const body =
			'<div class="grid" style="gap:14px">' +
			'<div class="card glass"><h3>' + common.icons.icon('doc') + ' ' + _('Log center') + '</h3>' +
			'<div class="desc">' + _('Runtime and tailnet status') + '</div>' +
			'<div class="seg glass log-seg" id="logSeg"><button type="button" class="on" data-l="run">' + _('Runtime log') + '</button>' +
			'<button type="button" data-l="cmd">' + _('Backend commands') + '</button>' +
			'<button type="button" data-l="st">' + _('Tailnet status') + '</button></div>' +
			'<div class="btnrow" style="margin-top:0">' +
			'<button type="button" class="btn sm" id="logRefresh">' + common.icons.icon('refresh') + ' <span>' + _('Refresh') + '</span></button>' +
			'<button type="button" class="btn sm" id="logClear">' + common.icons.icon('x') + ' <span>' + _('Clear logs') + '</span></button>' +
			'<button type="button" class="btn sm" id="logExport">' + common.icons.icon('download') + ' <span>' + _('Export diag') + '</span></button></div>' +
			'<pre class="log" id="log-run">' + common.main.esc(g.logread || logLoading) + '</pre>' +
			'<pre class="log" id="log-cmd" style="display:none">' + common.main.esc(g.backend_log || '') + '</pre>' +
			'<pre class="log" id="log-st" style="display:none">' + common.main.esc(g.status || '') + '</pre></div>' +
			'<div class="card glass"><h3>' + common.icons.icon('doc') + ' ' + _('Log settings') + '</h3>' +
			'<div class="trow"><div class="t"><b>' + _('Enable daemon and Tailscale command logs') + '</b><span class="setting-desc">' + _('Write daemon and Tailscale command output to the local log.') + '</span></div><label class="switch"><input type="checkbox" id="t_log_enabled"' + (on(M.log_enabled) ? ' checked' : '') + '><span class="sw"></span></label></div>' +
			'<div class="collapse' + (on(M.log_enabled) ? ' open' : '') + '" id="logFields">' +
			'<div class="field"><label>' + _('Log size limit') + '</label><input id="f_log_limit_kb" inputmode="numeric" value="' + val(M.log_limit_kb || '300') + '"><div class="stat-s setting-desc">' + _('Maximum retained log size in kilobytes; older output is truncated.') + '</div></div>' +
			'<div class="trow"><div class="t"><b>' + _('Keep warnings and errors only') + '</b><span class="setting-desc">' + _('Keep only warnings and errors in the command log.') + '</span></div><label class="switch"><input type="checkbox" id="t_log_errors_only"' + (on(M.log_errors_only) ? ' checked' : '') + '><span class="sw"></span></label></div></div></div>' +
			'<div class="card glass"><h3>' + common.icons.icon('info') + ' ' + _('State collect') + '</h3>' +
			'<div class="desc">' + _('Troubleshooting kit') + '</div>' +
			'<table class="tbl"><tr><th>tailscale --version</th><td id="probeVer">' + common.main.esc((g.version || '').split('\n')[0] || '—') + '</td></tr></table>' +
			'<div class="btnrow"><button type="button" class="btn sm" id="probeStatus">' + _('View full status') + '</button>' +
			'<button type="button" class="btn sm" id="probeExport">' + common.icons.icon('download') + ' <span>' + _('Export diag') + '</span></button></div>' +
			'</div></div>';
		const d = document.createElement('div');
		d.innerHTML = common.main.shell('logs', body);
		const root = d.querySelector('#app');
		resetAction = null;
		captureAction = null;
		let initialState = common.main.snapshotFields(root);
		const captureResetState = () => {
			initialState = common.main.snapshotFields(root);
		};
		captureAction = captureResetState;
		saveAction = () => [['main', {
			log_enabled: root.querySelector('#t_log_enabled').checked ? '1' : '0',
			log_limit_kb: root.querySelector('#f_log_limit_kb').value.trim() || '300',
			log_errors_only: root.querySelector('#t_log_errors_only').checked ? '1' : '0'
		}]];
		let logRequest = 0;
		let statusRequest = 0;
		let statusLoaded = false;
		let statusInFlight = false;
		let currentTab = 'run';
		const statusLoadingText = _('Loading status');
		const paintVersion = (o) => {
			const v = ((o && o.version) || '').split('\n')[0];
			if (v)
				root.querySelector('#probeVer').textContent = v;
		};
		const paintLogs = (o) => {
			o = o || {};
			root.querySelector('#log-run').textContent = o.logread || '';
			root.querySelector('#log-cmd').textContent = o.backend_log || '';
			paintVersion(o);
		};
		const paintStatus = (o) => {
			o = o || {};
			root.querySelector('#log-st').textContent = o.status || '';
			paintVersion(o);
			statusLoaded = true;
		};
		const fetchLogs = (notify) => {
			const request = ++logRequest;
			return common.api.getLogs(200, 'logs').then((o) => {
				if (!root.isConnected || request !== logRequest)
					return;
				paintLogs(o);
				if (notify && currentTab !== 'st')
					common.main.toast(_('Refreshed'));
			}).catch(() => {
				if (!root.isConnected || request !== logRequest)
					return;
				if (notify)
					common.main.toast(_('Refresh failed'));
				else
					root.querySelector('#log-run').textContent = '';
			});
		};
		const fetchStatus = (notify) => {
			const request = ++statusRequest;
			statusInFlight = true;
			const el = root.querySelector('#log-st');
			if (!statusLoaded)
				el.textContent = statusLoadingText;
			return common.api.getLogs(200, 'status').then((o) => {
				if (!root.isConnected || request !== statusRequest)
					return;
				statusInFlight = false;
				paintStatus(o);
				if (notify && currentTab === 'st')
					common.main.toast(_('Refreshed'));
			}).catch(() => {
				if (!root.isConnected || request !== statusRequest)
					return;
				statusInFlight = false;
				if (el.textContent === statusLoadingText)
					el.textContent = '';
				if (notify)
					common.main.toast(_('Refresh failed'));
			});
		};
		setTimeout(() => {
			if (!root.isConnected) return;
			common.main.wire('logs', root);
			common.login.init(root);
			const logEnabled = root.querySelector('#t_log_enabled');
			logEnabled.addEventListener('change', (e) => {
				root.querySelector('#logFields').classList.toggle('open', e.target.checked);
			});
			resetAction = () => {
				common.main.restoreFields(root, initialState);
				root.querySelector('#logFields').classList.toggle('open', root.querySelector('#t_log_enabled').checked);
			};
			const showSeg = (v) => {
				currentTab = v;
				const btns = root.querySelectorAll('#logSeg button');
				for (let i = 0; i < btns.length; i++)
					btns[i].classList.toggle('on', btns[i].getAttribute('data-l') === v);
				root.querySelector('#log-run').style.display = v === 'run' ? '' : 'none';
				root.querySelector('#log-cmd').style.display = v === 'cmd' ? '' : 'none';
				root.querySelector('#log-st').style.display = v === 'st' ? '' : 'none';
			};
			const btns = root.querySelectorAll('#logSeg button');
			for (let i = 0; i < btns.length; i++)
				btns[i].addEventListener('click', () => showSeg(btns[i].getAttribute('data-l')));
			root.querySelector('#logRefresh').addEventListener('click', () => {
				fetchLogs(true);
				fetchStatus(true);
			});
			root.querySelector('#logClear').addEventListener('click', () => {
				logRequest++;
				common.api.clearLogs().then((o) => {
					if (!o || !o.ok)
						throw new Error('clear');
					root.querySelector('#log-run').textContent = '';
					root.querySelector('#log-cmd').textContent = '';
					common.main.toast(_('Logs cleared'));
				}).catch(() => common.main.toast(_('Clear logs failed')));
			});
			const doExport = () => {
				common.api.diag().then((o) => {
					const t = (o && o.text) || '';
					if (!t) {
						common.main.toast(_('Empty diag'));
						return;
					}
					const blob = new Blob([t], { type: 'text/plain' });
					const a = document.createElement('a');
					a.href = URL.createObjectURL(blob);
					a.download = 'tailscale-diag.txt';
					document.body.appendChild(a);
					a.click();
					setTimeout(() => {
						URL.revokeObjectURL(a.href);
						document.body.removeChild(a);
					}, 500);
					common.main.toast(_('Diag exported'));
				}).catch(() => common.main.toast(_('Export failed')));
			};
			root.querySelector('#logExport').addEventListener('click', doExport);
			root.querySelector('#probeExport').addEventListener('click', doExport);
			root.querySelector('#probeStatus').addEventListener('click', () => {
				showSeg('st');
				root.querySelector('#log-st').scrollIntoView({ block: 'center' });
				if (!statusLoaded && !statusInFlight)
					fetchStatus(false);
			});
			fetchLogs(false);
			fetchStatus(false);
		}, 0);
		return d;
	}
});
