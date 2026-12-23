'use strict';
'require baseclass';

/*
 * Detects the light/dark state of the active LuCI theme (Bootstrap, Argon or
 * any other theme) and keeps a `data-ts-theme` marker on <html> plus a
 * `data-theme` attribute on the Tailscale app root in sync. Theme changes made
 * while the page is open are picked up automatically.
 */
const DARK = 'dark', LIGHT = 'light';
const MARKERS = ['data-darkmode', 'data-argon-mode', 'data-theme', 'data-mode', 'data-bs-theme', 'data-color-mode'];
const DARK_CLASSES = ['dark', 'dark-mode', 'night', 'night-mode', 'theme-dark'];
let observer = null, timer = null, media = null, listeners = [];

function luminance(value) {
	const match = /rgba?\(\s*(\d+)[,\s]+(\d+)[,\s]+(\d+)(?:[,\s/]+([\d.]+))?/.exec(value || '');
	if (!match)
		return null;
	if (match[4] != null && parseFloat(match[4]) === 0)
		return null;
	const rgb = match.slice(1, 4).map(Number);
	return (0.2126 * rgb[0] + 0.7152 * rgb[1] + 0.0722 * rgb[2]) / 255;
}

function hasClass(node) {
	if (!node || !node.classList)
		return false;
	return DARK_CLASSES.some((name) => node.classList.contains(name));
}

function markerValue(node) {
	if (!node)
		return null;
	for (let i = 0; i < MARKERS.length; i++) {
		const value = (node.getAttribute(MARKERS[i]) || '').toLowerCase();
		if (value === 'dark' || value === 'true')
			return true;
		if (value === 'light' || value === 'false')
			return false;
	}
	return null;
}

function detect() {
	const root = document.documentElement, body = document.body;
	const rootMark = markerValue(root);
	if (rootMark != null)
		return rootMark;
	const bodyMark = markerValue(body);
	if (bodyMark != null)
		return bodyMark;
	if (hasClass(root) || hasClass(body))
		return true;
	const style = window.getComputedStyle(root);
	const scheme = (style.colorScheme || '').toLowerCase();
	if (/dark/.test(scheme) && !/light/.test(scheme))
		return true;
	const bodyLum = luminance(body ? window.getComputedStyle(body).backgroundColor : '');
	if (bodyLum != null)
		return bodyLum < 0.32;
	const rootLum = luminance(style.backgroundColor);
	if (rootLum != null)
		return rootLum < 0.32;
	return !!(window.matchMedia && window.matchMedia('(prefers-color-scheme: dark)').matches);
}

function apply() {
	const mode = detect() ? DARK : LIGHT;
	const changed = document.documentElement.getAttribute('data-ts-theme') !== mode;
	if (changed) {
		document.documentElement.setAttribute('data-ts-theme', mode);
		const app = document.getElementById('app');
		if (app)
			app.setAttribute('data-theme', mode);
		const subs = listeners.slice();
		for (let i = 0; i < subs.length; i++) {
			try { subs[i](mode); } catch (e) {}
		}
	}
	return mode;
}

function watch() {
	if (observer || typeof document === 'undefined' || !document.documentElement)
		return;
	if (typeof MutationObserver === 'function') {
		observer = new MutationObserver(apply);
		observer.observe(document.documentElement, {
			attributes: true,
			attributeFilter: ['class', 'style'].concat(MARKERS)
		});
		if (document.body)
			observer.observe(document.body, { attributes: true, attributeFilter: ['class', 'style'].concat(MARKERS) });
	}
	if (window.matchMedia) {
		media = window.matchMedia('(prefers-color-scheme: dark)');
		const onChange = () => { apply(); setTimeout(apply, 80); };
		if (media.addEventListener)
			media.addEventListener('change', onChange);
		else if (media.addListener)
			media.addListener(onChange);
	}
	if (!timer)
		timer = setInterval(apply, 2000);
	apply();
}

return baseclass.extend({
	init() { watch(); return apply(); },
	refresh() { return apply(); },
	isDark: detect,
	mode() {
		return document.documentElement.getAttribute('data-ts-theme') || (detect() ? DARK : LIGHT);
	},
	onChange(callback) {
		if (typeof callback !== 'function')
			return () => {};
		listeners.push(callback);
		return () => {
			const i = listeners.indexOf(callback);
			if (i >= 0)
				listeners.splice(i, 1);
		};
	}
});
