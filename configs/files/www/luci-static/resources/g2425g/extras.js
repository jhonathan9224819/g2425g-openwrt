'use strict';
'require baseclass';
'require rpc';

/* Nokia G-2425G-A Modular Extras Frontend (/www/luci-static/resources/g2425g/extras.js)
 * Batches 1-3 + Section 7: Tabs 3/4/5, Offline ISO/IEC 18004 QR SVG, OUI Vendor Lookup,
 * NTP Guard, Auto-Rollback Banner, Snapshots, Guest Wi-Fi, DoH Selector, WireGuard Status,
 * USB Hub + ksmbd SMB2/SMB3 + Web File Browser (g2425g-usb), Theme, Shortcuts & Logs.
 */

var callExtrasRpc = rpc.declare({
	object: 'luci.g2425g_extras',
	method: 'call',
	params: [ 'sub', 'payload' ]
});

function gId(id) { return document.getElementById(id); }
function esc(s) {
	return String(s == null ? '' : s).replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/>/g,'&gt;').replace(/"/g,'&quot;');
}
function fmtSz(b) {
	b = Number(b) || 0;
	if (b < 1024) return b + ' B';
	if (b < 1048576) return (b / 1024).toFixed(1) + ' KB';
	if (b < 1073741824) return (b / 1048576).toFixed(2) + ' MB';
	return (b / 1073741824).toFixed(2) + ' GB';
}
function fmtMb(mb) {
	mb = Number(mb) || 0;
	return mb >= 1024 ? (mb / 1024).toFixed(1) + ' GB' : mb + ' MB';
}
function toast(msg, isErr) {
	var t = gId('jc_ex_toast');
	if (!t) {
		t = document.createElement('div'); t.id = 'jc_ex_toast'; t.className = 'jc-ex-toast';
		document.body.appendChild(t);
	}
	t.textContent = msg;
	t.style.borderColor = isErr ? 'rgba(248,113,113,0.7)' : 'rgba(125,211,252,0.55)';
	t.style.color = isErr ? '#fecaca' : '#e0f2fe';
	t.style.display = 'block';
	clearTimeout(t._tm);
	t._tm = setTimeout(function() { t.style.display = 'none'; }, 3600);
}
function apiEx(sub, payload) {
	return callExtrasRpc(sub, JSON.stringify(payload || {})).catch(function(e) {
		return { ok: false, error: String(e) };
	});
}

/* Compact Offline OUI Vendor Lookup */
var OUI = {
	'3C:22:FB':'Apple','A4:83:E7':'Apple','F0:18:98':'Apple','AC:DE:48':'Apple','78:7B:8A':'Apple',
	'88:66:5A':'Apple','D4:61:9D':'Apple','BC:D0:74':'Apple','60:03:08':'Apple','28:CF:E9':'Apple',
	'00:26:37':'Samsung','50:01:BB':'Samsung','84:25:DB':'Samsung','BC:44:86':'Samsung','D0:22:BE':'Samsung',
	'64:CC:2E':'Xiaomi','7C:1D:D9':'Xiaomi','F8:A4:5F':'Xiaomi','28:6C:07':'Xiaomi','B0:E2:35':'Xiaomi',
	'94:65:2D':'OnePlus','C0:EE:FB':'OnePlus','AC:37:43':'OnePlus','64:A2:F9':'OnePlus',
	'3C:5A:B4':'Google','54:60:09':'Google','F4:F5:D8':'Google','D8:EB:46':'Google',
	'00:1E:67':'Intel','3C:97:0E':'Intel','84:3A:4B':'Intel','A4:34:D9':'Intel','DC:53:60':'Intel',
	'58:11:22':'ASUSTek','04:D4:C4':'ASUSTek','2C:FD:A1':'ASUSTek','F0:2F:74':'ASUSTek',
	'00:E0:4C':'Realtek','B8:27:EB':'Raspberry Pi','DC:A6:32':'Raspberry Pi','E4:5F:01':'Raspberry Pi',
	'50:C7:BF':'TP-Link','C0:4A:00':'TP-Link','B0:BE:76':'TP-Link','D8:0D:17':'TP-Link',
	'24:0A:C4':'Espressif','30:AE:A4':'Espressif','A4:CF:12':'Espressif','7C:9E:BD':'Espressif',
	'44:65:0D':'Amazon','74:C2:46':'Amazon','FC:A6:67':'Amazon','84:D6:D0':'Amazon',
	'D4:BE:D9':'Dell','F8:BC:12':'Dell','3C:D9:2B':'HP','54:EE:75':'Lenovo','00:50:56':'VMware',
	'00:19:C5':'Sony','7C:BB:8A':'Nintendo','00:50:F2':'Microsoft','2C:54:91':'LG','8C:A3:99':'Jio/Sercomm'
};
function lookupVendor(mac) {
	var m = String(mac || '').toUpperCase().replace(/[^0-9A-F]/g, '');
	if (m.length < 6) return '';
	var p = m.slice(0,2) + ':' + m.slice(2,4) + ':' + m.slice(4,6);
	if (OUI[p]) return OUI[p];
	var b0 = parseInt(m.slice(0,2), 16);
	return (!isNaN(b0) && (b0 & 2)) ? 'Private/Random MAC' : '';
}

/* Pure-JS Offline ISO/IEC 18004 QR Code SVG Generator (EC-L Mask 0 = 0x77c4) */
var QR = (function() {
	var EXP = new Array(512), LOG = new Array(256);
	(function() {
		var x = 1;
		for (var i = 0; i < 255; i++) { EXP[i] = x; LOG[x] = i; x <<= 1; if (x & 256) x ^= 0x11d; }
		for (var j = 255; j < 512; j++) EXP[j] = EXP[j - 255];
	})();
	function rsGen(deg) {
		var g = [1];
		for (var i = 0; i < deg; i++) {
			var ng = new Array(g.length + 1); for (var z = 0; z < ng.length; z++) ng[z] = 0;
			for (var j = 0; j < g.length; j++) { ng[j] ^= g[j]; ng[j+1] ^= EXP[LOG[g[j]] + i]; }
			g = ng;
		}
		return g;
	}
	function rsRem(data, ecLen) {
		var g = rsGen(ecLen), res = data.slice();
		for (var k = 0; k < ecLen; k++) res.push(0);
		for (var i = 0; i < data.length; i++) {
			var c = res[i]; if (!c) continue;
			for (var j = 1; j < g.length; j++) res[i + j] ^= EXP[LOG[g[j]] + LOG[c]];
		}
		return res.slice(data.length);
	}
	var VT = [
		[1,21,19,7,1,[]],[2,25,34,10,1,[6,18]],[3,29,55,15,1,[6,22]],
		[4,33,80,20,1,[6,26]],[5,37,108,26,1,[6,30]],[6,41,136,18,2,[6,34]],
		[7,45,156,20,2,[6,22,38]],[8,49,194,24,2,[6,24,42]]
	];
	function bchFormat(fmt) {
		var d = fmt << 10;
		for (var i = 14; i >= 10; i--) if ((d >> i) & 1) d ^= 0x537 << (i - 10);
		return ((fmt << 10) | d) ^ 0x5412;
	}
	function bchVersion(ver) {
		var d = ver << 12;
		for (var i = 17; i >= 12; i--) if ((d >> i) & 1) d ^= 0x1f25 << (i - 12);
		return (ver << 12) | d;
	}
	function makeSvg(text, px) {
		px = px || 150;
		var bytes = [];
		var str = String(text || '');
		for (var i = 0; i < str.length; i++) {
			var c = str.charCodeAt(i);
			if (c < 128) bytes.push(c);
			else if (c < 2048) bytes.push(192|(c>>6), 128|(c&63));
			else bytes.push(224|(c>>12), 128|((c>>6)&63), 128|(c&63));
		}
		var spec = null;
		for (var vi = 0; vi < VT.length; vi++) if (bytes.length + 2 <= VT[vi][2]) { spec = VT[vi]; break; }
		if (!spec) return '<div style="font-size:11px;color:#b91c1c;">Too long for QR</div>';
		var ver = spec[0], sz = spec[1], totalDC = spec[2], ecLen = spec[3], blocks = spec[4], align = spec[5];
		var bits = [];
		function pushB(v, l) { for (var b = l - 1; b >= 0; b--) bits.push((v >> b) & 1); }
		pushB(4, 4); pushB(bytes.length, 8);
		for (var bi = 0; bi < bytes.length; bi++) pushB(bytes[bi], 8);
		for (var t = 0; t < 4 && bits.length < totalDC * 8; t++) bits.push(0);
		while (bits.length % 8) bits.push(0);
		var dc = [];
		for (var p = 0; p < bits.length; p += 8) {
			var v = 0; for (var q = 0; q < 8; q++) v = (v << 1) | bits[p + q]; dc.push(v);
		}
		var pad = [0xec, 0x11], pi = 0;
		while (dc.length < totalDC) dc.push(pad[(pi++) & 1]);
		var blD = [], blE = [], perB = Math.floor(totalDC / blocks);
		for (var bk = 0; bk < blocks; bk++) { var sl = dc.slice(bk*perB, (bk+1)*perB); blD.push(sl); blE.push(rsRem(sl, ecLen)); }
		var st = [];
		for (var ci = 0; ci < perB; ci++) for (var b1 = 0; b1 < blocks; b1++) st.push(blD[b1][ci]);
		for (var ei = 0; ei < ecLen; ei++) for (var b2 = 0; b2 < blocks; b2++) st.push(blE[b2][ei]);
		var mat = [], res = [];
		for (var r = 0; r < sz; r++) { mat.push(new Array(sz)); res.push(new Array(sz)); }
		function setF(rr, cc, val) { if (rr>=0 && rr<sz && cc>=0 && cc<sz) { mat[rr][cc]=val?1:0; res[rr][cc]=1; } }
		function finder(r0, c0) {
			for (var dr=-1; dr<=7; dr++) for (var dc2=-1; dc2<=7; dc2++) {
				setF(r0+dr, c0+dc2, (dr>=0&&dr<=6&&dc2>=0&&dc2<=6)&&(dr===0||dr===6||dc2===0||dc2===6||(dr>=2&&dr<=4&&dc2>=2&&dc2<=4)));
			}
		}
		finder(0,0); finder(0,sz-7); finder(sz-7,0);
		for (var ai=0; ai<align.length; ai++) for (var aj=0; aj<align.length; aj++) {
			if (res[align[ai]][align[aj]]) continue;
			for (var dr2=-2; dr2<=2; dr2++) for (var dc3=-2; dc3<=2; dc3++)
				setF(align[ai]+dr2, align[aj]+dc3, Math.abs(dr2)===2||Math.abs(dc3)===2||(dr2===0&&dc3===0));
		}
		for (var k2=8; k2<sz-8; k2++) { setF(6,k2,(k2%2)===0); setF(k2,6,(k2%2)===0); }
		setF(sz-8, 8, 1);
		for (var fi=0; fi<9; fi++) if (fi!==6) { res[8][fi]=1; res[fi][8]=1; }
		for (var fj=0; fj<8; fj++) { res[8][sz-1-fj]=1; res[sz-1-fj][8]=1; }
		if (ver >= 7) {
			var vb = bchVersion(ver), vbi = 0;
			for (var vr=0; vr<6; vr++) for (var vc=0; vc<3; vc++) {
				var bt = (vb >> vbi++) & 1; setF(vr, sz-11+vc, bt); setF(sz-11+vc, vr, bt);
			}
		}
		var bIdx=0, totB=st.length*8, up=true;
		for (var col=sz-1; col>=1; col-=2) {
			if (col===6) col--;
			for (var step=0; step<sz; step++) {
				var rr2 = up ? (sz-1-step) : step;
				for (var dx=0; dx<2; dx++) {
					var cc2 = col-dx; if (res[rr2][cc2]) continue;
					var dbit = (bIdx<totB) ? ((st[bIdx>>3]>>(7-(bIdx&7)))&1) : 0; bIdx++;
					if (((rr2+cc2)&1)===0) dbit ^= 1;
					mat[rr2][cc2] = dbit;
				}
			}
			up = !up;
		}
		var fmt = bchFormat(8);
		for (var fm=0; fm<15; fm++) {
			var fb = (fmt >> fm) & 1;
			if (fm < 6) setF(fm, 8, fb);
			else if (fm < 8) setF(fm+1, 8, fb);
			else if (fm === 8) setF(8, 7, fb);
			else setF(8, 14-fm, fb);
			if (fm < 8) setF(8, sz-1-fm, fb);
			else if (fm < 9) setF(sz-7, 8, fb);
			else setF(sz-15+fm, 8, fb);
		}
		var q = 3, full = sz + q*2, d = '';
		for (var ry=0; ry<sz; ry++) for (var rx=0; rx<sz; rx++) if (mat[ry][rx]) d += 'M'+(rx+q)+','+(ry+q)+'h1v1h-1z';
		return '<svg xmlns="http://www.w3.org/2000/svg" width="'+px+'" height="'+px+'" viewBox="0 0 '+full+' '+full+'" shape-rendering="crispEdges"><rect width="'+full+'" height="'+full+'" fill="#fff"/><path d="'+d+'" fill="#0f172a"/></svg>';
	}
	return { makeSvg: makeSvg };
})();
function wifiQrPayload(ssid, psk) {
	function qe(s) { return String(s || '').replace(/([\\;,:])/g, '\\$1'); }
	return 'WIFI:T:' + (psk ? 'WPA' : 'nopass') + ';S:' + qe(ssid) + ';P:' + qe(psk || '') + ';;';
}
function sparkSvg(arr, key, color, unit, minV, maxV) {
	var w = 320, h = 72, pad = 6;
	if (!arr || arr.length < 2) return '<div class="jc-empty-box" style="padding:14px;">Collecting uplink samples (every 20s)...</div>';
	var vals = arr.map(function(x) { return Number(x[key]) || 0; });
	var lo = (minV != null) ? minV : Math.min.apply(null, vals);
	var hi = (maxV != null) ? maxV : Math.max.apply(null, vals);
	if (hi <= lo) hi = lo + 1;
	var pts = vals.map(function(v, i) {
		return (pad + (i/(vals.length-1))*(w-pad*2)).toFixed(1) + ',' + (h - pad - ((v-lo)/(hi-lo))*(h-pad*2)).toFixed(1);
	}).join(' ');
	return '<svg viewBox="0 0 '+w+' '+h+'" style="width:100%;height:76px;display:block;background:rgba(2,6,23,0.45);border-radius:10px;border:1px solid rgba(168,199,250,0.14);">' +
		'<polyline fill="none" stroke="'+color+'" stroke-width="2" points="'+pts+'"/>' +
		'<text x="'+(w-8)+'" y="16" text-anchor="end" fill="'+color+'" font-size="11" font-weight="700">'+vals[vals.length-1]+(unit||'')+'</text>' +
		'<text x="8" y="'+(h-6)+'" fill="#94a3b8" font-size="10">min '+lo+' / max '+hi+' ('+vals.length+' samples)</text></svg>';
}

var JCX = {
	health: null, wifiIntel: null, guest: null, dnsExtras: null, dnsLog: null,
	portfwd: [], hostsRaw: '', secInfo: null, wg: null, watchlist: [], watchRes: [],
	snapshots: [], events: null, diag: null, usb: null, integrity: null,
	usbBrowse: { mount: '', path: '', items: [], search: '', loading: false },
	bookmarks: [], theme: 'dark', collapsed: {},

	lookupVendor: lookupVendor,
	apiEx: apiEx,
	toast: toast,

	ensureCss: function() {
		if (!gId('jc_extras_css')) {
			var lk = document.createElement('link');
			lk.id = 'jc_extras_css'; lk.rel = 'stylesheet';
			lk.href = '/luci-static/resources/g2425g/extras.css?v=4';
			document.head.appendChild(lk);
		}
	},
	loadState: function() {
		try { this.theme = localStorage.getItem('g2425g_theme') || 'dark'; } catch (e) {}
		try { this.bookmarks = JSON.parse(localStorage.getItem('g2425g_routers') || '[]') || []; } catch (e) {}
		try { this.collapsed = JSON.parse(localStorage.getItem('g2425g_coll_' + location.host) || '{}') || {}; } catch (e) {}
		this.applyTheme();
		this.armUsbAuth();
	},
	getSid: function() {
		var s = '';
		try { s = (typeof rpc.getSessionID === 'function' ? rpc.getSessionID() : '') || (window.L && L.env && L.env.sessionid) || ''; } catch (e) {}
		if (!s || /^0+$/.test(s)) return '';
		return s;
	},
	armUsbAuth: function() {
		var s = this.getSid();
		if (!s) return;
		try {
			var x = new XMLHttpRequest();
			x.open('GET', '/cgi-bin/g2425g-usb?op=auth&sid=' + encodeURIComponent(s), true);
			x.withCredentials = true;
			x.send(null);
		} catch (e) {}
	},
	applyTheme: function() {
		var w = document.querySelector('.jc-wrap');
		var cm = gId('jc_ctrl_modal_bg');
		if (w) w.classList.toggle('jc-light', this.theme === 'light');
		if (cm) cm.classList.toggle('jc-light', this.theme === 'light');
	},
	toggleTheme: function() {
		this.theme = (this.theme === 'light') ? 'dark' : 'light';
		try { localStorage.setItem('g2425g_theme', this.theme); } catch (e) {}
		this.applyTheme();
		toast('Theme: ' + (this.theme === 'light' ? 'Light' : 'Dark'));
	},
	copyText: function(txt) {
		if (navigator.clipboard && navigator.clipboard.writeText) navigator.clipboard.writeText(txt).then(function() { toast('Copied: ' + txt); });
		else { var ta = document.createElement('textarea'); ta.value = txt; document.body.appendChild(ta); ta.select(); try { document.execCommand('copy'); toast('Copied: ' + txt); } catch (e) {} document.body.removeChild(ta); }
	},
	downloadQrSvg: function(name, ssid, psk) {
		var blob = new Blob([QR.makeSvg(wifiQrPayload(ssid, psk), 260)], { type: 'image/svg+xml;charset=utf-8' });
		var a = document.createElement('a'); a.href = URL.createObjectURL(blob); a.download = 'wifi-' + String(name||'qr').replace(/[^A-Za-z0-9_-]/g,'_') + '.svg';
		document.body.appendChild(a); a.click(); document.body.removeChild(a);
	},
	calcUptimePct: function(outages) {
		if (!outages || !outages.length) return '100.0';
		var downSec = 0, lastDown = null, now = Math.floor(Date.now()/1000);
		var winStart = outages[0].epoch || (now - 86400);
		outages.forEach(function(o) {
			if (o.event === 'down') lastDown = o.epoch;
			else if (o.event === 'up' && lastDown) { downSec += Math.max(0, o.epoch - lastDown); lastDown = null; }
		});
		if (lastDown) downSec += Math.max(0, now - lastDown);
		return Math.max(0, Math.min(100, ((Math.max(60, now - winStart) - downSec) / Math.max(60, now - winStart)) * 100)).toFixed(1);
	},
	downloadLogsTxt: function() {
		var ev = this.events || { events: [], outages: [], mode_log: '' };
		var lines = ['=== Nokia G-2425G-A SYSTEM & DIAGNOSTICS LOG ===', 'Generated: ' + new Date().toISOString(), '', '--- ISP OUTAGES ---'];
		(ev.outages || []).forEach(function(o) { lines.push(o.ts + ' [' + o.event.toUpperCase() + '] ' + o.mode); });
		lines.push('', '--- SYSTEM EVENTS ---');
		(ev.events || []).forEach(function(e) { lines.push(e.ts + ' [' + e.kind + '] ' + e.msg); });
		lines.push('', '--- LOGREAD (TAIL) ---', ev.mode_log || '(empty)');
		var blob = new Blob([lines.join('\n')], { type: 'text/plain;charset=utf-8' });
		var a = document.createElement('a'); a.href = URL.createObjectURL(blob); a.download = 'g2425g-logs.txt';
		document.body.appendChild(a); a.click(); document.body.removeChild(a);
		toast('Downloaded g2425g-logs.txt');
	},

	/* Universal Expand / Compact across ALL 5 tabs */
	enhanceCards: function(activeTab) {
		var pane = gId('jc_pane_' + (activeTab || 'modes'));
		if (!pane) return;
		pane.querySelectorAll('.jc-card').forEach(function(c, i) {
			var k = c.getAttribute('data-card-id') || ((activeTab || 'modes') + '_c_' + i);
			c.setAttribute('data-card-id', k);
			var hdr = c.querySelector('h3');
			if (hdr && !hdr.getAttribute('data-jc-wired')) {
				hdr.setAttribute('data-jc-wired', '1');
				hdr.classList.add('jc-card-hdr-click');
				var ch = hdr.querySelector('.jc-card-chev');
				if (!ch) {
					ch = document.createElement('span'); ch.className = 'jc-card-chev';
					ch.textContent = JCX.collapsed[k] ? '▸' : '▾';
					var first = hdr.querySelector('span') || hdr;
					if (first !== hdr) first.insertBefore(ch, first.firstChild);
					else hdr.insertBefore(ch, hdr.firstChild);
				}
				if (!hdr.getAttribute('onclick')) {
					hdr.addEventListener('click', function(ev) {
						if (ev.target && ev.target.closest && ev.target.closest('button,a,input,select,label')) return;
						JCX.toggleCard(k, c);
					});
				}
			}
			c.classList.toggle('collapsed', !!JCX.collapsed[k]);
			var ch2 = c.querySelector('.jc-card-chev'); if (ch2) ch2.textContent = JCX.collapsed[k] ? '▸' : '▾';
		});
	},
	toggleCard: function(k, card) {
		var next = !card.classList.contains('collapsed');
		this.collapsed[k] = next;
		card.classList.toggle('collapsed', next);
		var ch = card.querySelector('.jc-card-chev'); if (ch) ch.textContent = next ? '▸' : '▾';
		try { localStorage.setItem('g2425g_coll_' + location.host, JSON.stringify(this.collapsed)); } catch (e) {}
	},
	setAllCollapsed: function(activeTab, state) {
		var pane = gId('jc_pane_' + (activeTab || 'modes'));
		if (!pane) return;
		var cnt = 0;
		pane.querySelectorAll('.jc-card').forEach(function(c, i) {
			if (c.style && c.style.display === 'none') return;
			var k = c.getAttribute('data-card-id') || ((activeTab || 'modes') + '_c_' + i);
			c.setAttribute('data-card-id', k);
			JCX.collapsed[k] = !!state;
			c.classList.toggle('collapsed', !!state);
			var ch = c.querySelector('.jc-card-chev'); if (ch) ch.textContent = state ? '▸' : '▾';
			cnt++;
		});
		try { localStorage.setItem('g2425g_coll_' + location.host, JSON.stringify(this.collapsed)); } catch (e) {}
		toast((state ? 'Compacted ' : 'Expanded ') + cnt + ' section(s).');
	},

	refreshHealth: function() {
		return apiEx('sys_health').then(function(r) {
			if (r && r.ok) { JCX.health = r; JCX.renderBanners(); JCX.renderSwitcher(); }
		});
	},
	renderSwitcher: function() {
		var el = gId('jc_router_switcher'); if (!el) return;
		if (!this.bookmarks.length) { el.style.display = 'none'; el.innerHTML = ''; return; }
		el.style.display = 'flex'; el.style.flexWrap = 'wrap'; el.style.gap = '6px'; el.style.alignItems = 'center';
		el.innerHTML = '<span style="font-size:11px;font-weight:700;color:#94a3b8;text-transform:uppercase;">Routers:</span>' +
			this.bookmarks.map(function(b) {
				return '<a href="'+esc(b.url)+'" target="_blank" rel="noopener" class="jc-m3-btn" style="height:26px !important;padding:0 10px !important;font-size:11px !important;">🔗 '+esc(b.name)+'</a>';
			}).join('');
	},
	renderBanners: function() {
		var box = gId('jc_global_banners'); if (!box || !this.health) return;
		var h = this.health, html = '';
		var brOffMin = -new Date().getTimezoneOffset();
		var tzMismatch = (typeof h.tz_offset_min === 'number' && h.tz_offset_min !== brOffMin);
		if (h.rollback) {
			html += '<div class="jc-alert-bar info"><span>🛡️ <strong>Auto-Rollback Armed:</strong> Reverts in <span class="jc-mono">'+h.rollback.expires_in+'s</span> unless confirmed.</span>' +
				'<span style="display:flex;gap:6px;"><button type="button" class="jc-m3-btn" onclick="JCX.rollbackConfirm();">✓ Keep Changes</button><button type="button" class="jc-m3-btn danger" onclick="JCX.rollbackRevert();">↺ Revert Now</button></span></div>';
		}
		if (!h.clock_synced) {
			html += '<div class="jc-alert-bar"><span>🕒 <strong>Clock Unsynced ('+esc(h.now_str)+'):</strong> Sync time &amp; timezone so schedules &amp; quotas run accurately.</span>' +
				'<button type="button" class="jc-m3-btn filled" onclick="JCX.syncTime();">Sync Time &amp; TZ from Browser</button></div>';
		} else if (tzMismatch) {
			var brZn = '';
			try { brZn = Intl.DateTimeFormat().resolvedOptions().timeZone || ''; } catch (e) {}
			html += '<div class="jc-alert-bar"><span>🌐 <strong>Timezone Mismatch:</strong> Router is <span class="jc-mono">'+esc((h.tz_abbr||'UTC')+' '+(h.tz_offset||'+0000'))+'</span> ('+esc(h.now_str)+'), browser is <span class="jc-mono">'+esc(brZn || (brOffMin >= 0 ? 'UTC+' : 'UTC') + (brOffMin/60))+'</span>. Schedules run on router local time.</span>' +
				'<button type="button" class="jc-m3-btn filled" onclick="JCX.syncTime();">Sync Time &amp; TZ</button></div>';
		}
		(h.alerts || []).forEach(function(a) {
			if (a.text && a.text.indexOf('Clock unsynced') === 0) return;
			html += '<div class="jc-alert-bar '+(a.level==='err'?'err':'')+'"><span>⚠️ '+esc(a.text)+'</span></div>';
		});
		box.innerHTML = html;
	},
	syncTime: function() {
		var tzOffMin = -new Date().getTimezoneOffset();
		var zn = '';
		try { zn = Intl.DateTimeFormat().resolvedOptions().timeZone || ''; } catch (e) {}
		apiEx('sync_time', { epoch: Math.floor(Date.now()/1000), tz_offset_min: tzOffMin, zonename: zn }).then(function(r) {
			if (r && r.ok) {
				toast('Synced: ' + r.now_str + ' ' + (r.tz_abbr || r.tz_offset || '') + (r.tz_changed ? ' (TZ updated)' : ''));
				JCX.refreshHealth();
			} else toast((r && r.error) || 'Sync failed', true);
		});
	},
	armRollback: function() {
		apiEx('rollback_arm', { seconds: 90 }).then(function(r) {
			if (r && r.ok) { toast('Auto-rollback armed (90s) — ' + r.snap); JCX.refreshHealth(); }
		});
	},
	rollbackConfirm: function() { apiEx('rollback_confirm').then(function() { toast('Changes kept.'); JCX.refreshHealth(); }); },
	rollbackRevert: function() { if (confirm('Revert to pre-change snapshot?')) apiEx('rollback_revert').then(function(r) { toast(r.message || r.error, !r.ok); JCX.refreshHealth(); }); },

	onTab: function(tab) {
		this._curTab = tab;
		if (tab === 'wifi') this.loadWifi(false);
		else if (tab === 'security') this.loadSecurity();
		else if (tab === 'system') this.loadSystem();
		setTimeout(function() { JCX.enhanceCards(tab); }, 30);
	},

	/* TAB 3: WI-FI & SIGNAL */
	loadWifi: function(scan) {
		Promise.all([ apiEx('wifi_intel', { scan: scan ? '1' : '0' }), apiEx('guest_wifi_get') ]).then(function(r) {
			if (r[0] && r[0].ok) JCX.wifiIntel = r[0];
			if (r[1] && r[1].ok) JCX.guest = r[1];
			JCX.renderWifi();
		});
	},
	renderWifi: function() {
		var el = gId('jc_wifi_body'); if (!el) return;
		var wi = this.wifiIntel || { history: [], weak_clients: [], sticky_threshold: -75, congestion: { channels: [], best_2g: 1, best_5g: 36 } };
		var gw = this.guest || { enabled: false, ssid: '', psk: '', band: 'both', expire_at: 0 };
		var ap2s = (gId('jc_ap2_ssid') && gId('jc_ap2_ssid').value) || 'G2425G-2G';
		var ap2p = (gId('jc_ap2_key') && gId('jc_ap2_key').value) || '';
		var ap5s = (gId('jc_ap5_ssid') && gId('jc_ap5_ssid').value) || 'G2425G-5G';
		var ap5p = (gId('jc_ap5_key') && gId('jc_ap5_key').value) || '';
		var qrBtns = function(lbl, s, p) {
			return '<div class="jc-qr-actions"><button type="button" class="jc-qr-btn" onclick="JCX.copyText(\''+esc(p).replace(/'/g,"\\'")+'\')">Copy Key</button>' +
				'<button type="button" class="jc-qr-btn" onclick="JCX.downloadQrSvg(\''+esc(lbl).replace(/'/g,"\\'")+'\',\''+esc(s).replace(/'/g,"\\'")+'\',\''+esc(p).replace(/'/g,"\\'")+'\')">⬇ SVG</button></div>';
		};
		var cong = wi.congestion || { channels: [], best_2g: 1, best_5g: 36 };
		var congHtml = (cong.channels && cong.channels.length) ? cong.channels.map(function(c) {
			var pct = Math.min(100, Math.max(6, c.score * 4));
			return '<div style="display:flex;align-items:center;gap:8px;font-size:11.5px;margin-top:5px;"><span class="jc-mono" style="width:78px;">'+c.band.toUpperCase()+' Ch '+c.ch+'</span>' +
				'<div style="flex:1;height:10px;border-radius:6px;background:rgba(148,163,184,0.18);overflow:hidden;"><div style="width:'+pct+'%;height:100%;background:'+(pct>65?'#f87171':(pct>35?'#fbbf24':'#34d399'))+';"></div></div>' +
				'<span style="width:128px;text-align:right;color:#94a3b8;">'+c.count+' APs • '+c.max_rssi+' dBm</span></div>';
		}).join('') : '<div class="jc-empty-box">Click <strong>Scan Channels</strong> to analyze neighbor congestion.</div>';
		var weakHtml = (wi.weak_clients && wi.weak_clients.length) ? wi.weak_clients.map(function(w) {
			return '<div style="display:flex;justify-content:space-between;align-items:center;padding:8px 10px;border-radius:10px;background:rgba(120,53,15,0.22);border:1px solid rgba(251,191,36,0.38);margin-top:6px;">' +
				'<span><strong class="jc-mono">'+esc(w.mac)+'</strong> '+esc(lookupVendor(w.mac))+' • '+w.band+' • <strong>'+w.rssi+' dBm</strong></span>' +
				'<span class="jc-pill warn">Weak Signal</span></div>';
		}).join('') : '<div class="jc-empty-box">No sticky/weak clients below '+wi.sticky_threshold+' dBm.</div>';

		el.innerHTML =
			'<div class="jc-card"><h3><span>📈 Uplink Signal &amp; Latency History</span><button type="button" class="jc-m3-btn" onclick="JCX.loadWifi(false);">↻ Refresh</button></h3>' +
				'<div class="jc-grid3"><div><div style="font-size:11px;font-weight:700;margin-bottom:4px;">RSSI (dBm)</div>'+sparkSvg(wi.history,'rssi','#38bdf8',' dBm',-95,-20)+'</div>' +
				'<div><div style="font-size:11px;font-weight:700;margin-bottom:4px;">SNR (dB)</div>'+sparkSvg(wi.history,'snr','#34d399',' dB',0,55)+'</div>' +
				'<div><div style="font-size:11px;font-weight:700;margin-bottom:4px;">Ping RTT (ms)</div>'+sparkSvg(wi.history,'rtt','#fbbf24',' ms',0,null)+'</div></div></div>' +
			'<div class="jc-card"><h3><span>📊 Channel Congestion Analyzer</span>' +
				'<span style="display:flex;gap:6px;flex-wrap:wrap;"><button type="button" class="jc-m3-btn filled" onclick="JCX.loadWifi(true);">🔍 Scan Channels</button>' +
				'<span class="jc-pill ok">Best 2.4G: Ch '+cong.best_2g+'</span><span class="jc-pill ok">Best 5G: Ch '+cong.best_5g+'</span></span></h3>'+congHtml+'</div>' +
			'<div class="jc-card"><h3><span>📱 Instant Wi-Fi QR Share Cards (Offline)</span><span class="jc-pill ok">ISO/IEC 18004 SVG</span></h3>' +
				'<div style="display:flex;flex-wrap:wrap;gap:14px;">' +
					'<div class="jc-qr-card">'+QR.makeSvg(wifiQrPayload(ap2s,ap2p),146)+'<strong>2.4G: '+esc(ap2s)+'</strong>'+qrBtns('2g-'+ap2s,ap2s,ap2p)+'</div>' +
					'<div class="jc-qr-card">'+QR.makeSvg(wifiQrPayload(ap5s,ap5p),146)+'<strong>5G: '+esc(ap5s)+'</strong>'+qrBtns('5g-'+ap5s,ap5s,ap5p)+'</div>' +
					((gw.enabled && gw.ssid) ? ('<div class="jc-qr-card">'+QR.makeSvg(wifiQrPayload(gw.ssid,gw.psk),146)+'<strong>Guest: '+esc(gw.ssid)+'</strong>'+qrBtns('guest-'+gw.ssid,gw.ssid,gw.psk)+'</div>') : '') +
				'</div></div>' +
			'<div class="jc-card"><h3><span>🧳 Guest Wi-Fi (Isolated UCI Zone)</span><span class="jc-pill '+(gw.enabled?'ok':'')+'">'+(gw.enabled?'Enabled':'Disabled')+'</span></h3>' +
				'<div class="jc-grid3">' +
					'<label style="display:flex;align-items:center;gap:8px;font-size:12px;"><input type="checkbox" id="jc_gw_en"'+(gw.enabled?' checked':'')+'> Enable Isolated Guest Wi-Fi</label>' +
					'<select id="jc_gw_band" class="jc-ex-sel"><option value="both"'+(gw.band==='both'?' selected':'')+'>Dual-Band (2.4G + 5G)</option><option value="2g"'+(gw.band==='2g'?' selected':'')+'>2.4 GHz Only</option><option value="5g"'+(gw.band==='5g'?' selected':'')+'>5 GHz Only</option></select>' +
					'<input id="jc_gw_ssid" class="jc-ex-in" value="'+esc(gw.ssid)+'" placeholder="Guest SSID">' +
					'<input id="jc_gw_psk" class="jc-ex-in" value="'+esc(gw.psk)+'" placeholder="Password (min 8, blank=open)">' +
					'<input id="jc_gw_hrs" type="number" min="0" class="jc-ex-in" value="0" placeholder="Auto-expire hours">' +
					'<button type="button" class="jc-m3-btn filled" onclick="JCX.saveGuest();">✓ Apply Guest Wi-Fi</button>' +
				'</div></div>' +
			'<div class="jc-card"><h3><span>📡 Weak-Signal / Sticky-Client Advisor</span>' +
				'<span style="display:flex;gap:6px;align-items:center;"><input id="jc_st_th" type="number" class="jc-ex-in" style="width:72px;" value="'+wi.sticky_threshold+'"><span>dBm</span><button type="button" class="jc-m3-btn" onclick="JCX.saveSticky();">Save</button></span></h3>'+weakHtml+'</div>';
		this.enhanceCards('wifi');
	},
	saveGuest: function() {
		apiEx('guest_wifi_set', {
			enabled: (gId('jc_gw_en') && gId('jc_gw_en').checked) ? '1' : '0',
			band: (gId('jc_gw_band') && gId('jc_gw_band').value) || 'both',
			ssid: (gId('jc_gw_ssid') && gId('jc_gw_ssid').value.trim()) || '',
			psk: (gId('jc_gw_psk') && gId('jc_gw_psk').value) || '',
			expire_hours: (gId('jc_gw_hrs') && gId('jc_gw_hrs').value) || '0'
		}).then(function(r) { toast(r.message || r.error, !r.ok); if (r.ok) setTimeout(function() { JCX.loadWifi(false); }, 1500); });
	},
	saveSticky: function() {
		apiEx('set_sys_settings', { sticky_rssi: (gId('jc_st_th') && gId('jc_st_th').value) || '-75' }).then(function(r) { toast(r.message || r.error, !r.ok); JCX.loadWifi(false); });
	},

	/* TAB 4: SECURITY & NETWORK */
	loadSecurity: function() {
		Promise.all([
			apiEx('sys_health'), apiEx('dns_extras_get'), apiEx('dns_query_log'),
			apiEx('portfwd_get'), apiEx('routes_hosts_get'), apiEx('conflicts_and_security'),
			apiEx('wireguard_status'), apiEx('watchlist_get')
		]).then(function(r) {
			if (r[0] && r[0].ok) JCX.health = r[0];
			if (r[1] && r[1].ok) JCX.dnsExtras = r[1];
			if (r[2] && r[2].ok) JCX.dnsLog = r[2];
			if (r[3] && r[3].ok) JCX.portfwd = r[3].rules || [];
			if (r[4] && r[4].ok) JCX.hostsRaw = r[4].hostnames_raw || '';
			if (r[5] && r[5].ok) JCX.secInfo = r[5];
			if (r[6] && r[6].ok) JCX.wg = r[6];
			if (r[7] && r[7].ok) JCX.watchlist = r[7].items || [];
			JCX.renderSecurity();
		});
	},
	renderSecurity: function() {
		var el = gId('jc_security_body'); if (!el) return;
		var h = this.health || { ssh_keys_count: 0, ssh_password_auth: true };
		var de = this.dnsExtras || { allow_domains: [], safesearch: false, doh_installed: false, doh_resolvers: [] };
		var dl = this.dnsLog || { enabled: false, entries: [] };
		var si = this.secInfo || { duplicate_ips: [], gateway: '', gateway_mac: '', arp_spoof_warning: false, ssh_audit: [] };
		var wg = this.wg || { installed: false, interfaces: [], wg_show: '' };
		var pfRows = this.portfwd.map(function(r, i) {
			return '<tr><td>'+esc(r.name)+'</td><td>'+esc((r.proto||'tcp').toUpperCase())+'</td><td class="jc-mono">'+r.ext_port+'</td><td class="jc-mono">'+esc(r.dest_ip)+':'+r.int_port+'</td><td><button type="button" class="jc-m3-btn danger" style="height:26px !important;" onclick="JCX.delPf('+i+');">Delete</button></td></tr>';
		}).join('') || '<tr><td colspan="5" style="color:#94a3b8;text-align:center;">No port forwarding rules.</td></tr>';
		var wlRows = this.watchlist.map(function(it, i) {
			var mr = (JCX.watchRes || []).find(function(x) { return x.ip === it.ip; });
			return '<tr><td>'+esc(it.name)+'</td><td class="jc-mono">'+esc(it.ip)+'</td><td>'+(mr?(mr.online?('<span class="jc-pill ok">UP '+mr.rtt_ms+'ms</span>'):'<span class="jc-pill err">DOWN</span>'):'<span class="jc-pill">Pending</span>')+'</td><td><button type="button" class="jc-m3-btn danger" style="height:26px !important;" onclick="JCX.delWl('+i+');">✕</button></td></tr>';
		}).join('') || '<tr><td colspan="4" style="color:#94a3b8;text-align:center;">Add LAN devices to monitor ping uptime.</td></tr>';
		var curDoh = (de.doh_resolvers && de.doh_resolvers[0] && de.doh_resolvers[0].url) || '';

		el.innerHTML =
			'<div class="jc-card"><h3><span>🔒 SSH Access Hardening</span><span class="jc-pill '+(h.ssh_password_auth?'warn':'ok')+'">'+(h.ssh_password_auth?'Password + Key':'Key-Only Hardened')+'</span></h3>' +
				'<div style="display:flex;flex-wrap:wrap;gap:12px;align-items:center;justify-content:space-between;">' +
					'<label style="display:inline-flex;align-items:center;gap:8px;font-size:12px;"><input type="checkbox"'+(h.ssh_password_auth?' checked':'')+' onchange="JCX.setSshPw(this.checked);"> Allow SSH Password Login (turn OFF for key-only security)</label>' +
					'<span class="jc-pill blue">Authorized SSH Keys: '+(h.ssh_keys_count||0)+'</span></div></div>' +
			'<div class="jc-card"><h3><span>🛡️ DNS Allowlist, SafeSearch &amp; DoH Resolver</span><span class="jc-pill '+(de.doh_installed?'ok':'')+'">'+(de.doh_installed?'DoH Active':'Standard DNS')+'</span></h3>' +
				'<div class="jc-grid3">' +
					'<textarea id="jc_dns_allow" class="jc-ex-ta" placeholder="Allowlist domains (one per line)">'+esc((de.allow_domains||[]).join('\n'))+'</textarea>' +
					'<div style="display:flex;flex-direction:column;gap:8px;">' +
						'<label style="display:inline-flex;align-items:center;gap:8px;font-size:12px;"><input type="checkbox" id="jc_dns_ss"'+(de.safesearch?' checked':'')+'> Enforce SafeSearch</label>' +
						'<button type="button" class="jc-m3-btn filled" onclick="JCX.saveDnsExtras();">✓ Save Allowlist &amp; SafeSearch</button>' +
						'<div style="display:flex;gap:6px;"><input id="jc_dns_test_in" class="jc-ex-in" placeholder="Test domain"><button type="button" class="jc-m3-btn" onclick="JCX.runDnsTest();">Test</button></div>' +
					'</div>' +
					(de.doh_installed ? ('<div style="display:flex;flex-direction:column;gap:6px;"><span style="font-size:11px;font-weight:700;">Encrypted DoH Upstream</span>' +
						'<select id="jc_doh_sel" class="jc-ex-sel">' +
						'<option value="https://cloudflare-dns.com/dns-query"'+(curDoh.indexOf('cloudflare')>=0?' selected':'')+'>Cloudflare (1.1.1.1)</option>' +
						'<option value="https://dns.google/dns-query"'+(curDoh.indexOf('google')>=0?' selected':'')+'>Google (8.8.8.8)</option>' +
						'<option value="https://dns.quad9.net/dns-query"'+(curDoh.indexOf('quad9')>=0?' selected':'')+'>Quad9 (Malware Block)</option>' +
						'<option value="https://dns.adguard-dns.com/dns-query"'+(curDoh.indexOf('adguard')>=0?' selected':'')+'>AdGuard DNS (Ad-Block)</option>' +
						'</select><button type="button" class="jc-m3-btn" onclick="JCX.saveDoh();">✓ Apply DoH Provider</button></div>') : '') +
				'</div><pre id="jc_dns_test_out" class="jc-log-pre" style="margin-top:8px;max-height:110px;">Enter a domain above to verify live dnsmasq blocking.</pre></div>' +
			'<div class="jc-card"><h3><span>📜 Opt-In RAM DNS Query Log</span><label style="display:inline-flex;align-items:center;gap:6px;font-size:12px;"><input type="checkbox"'+(dl.enabled?' checked':'')+' onchange="JCX.toggleDnsLog(this.checked);"> Log to /tmp</label></h3>' +
				'<pre class="jc-log-pre">'+esc((dl.entries||[]).slice(-30).reverse().map(function(e){return e.client+' -> '+e.domain;}).join('\n') || (dl.enabled?'Waiting for queries...':'Logging is OFF.'))+'</pre></div>' +
			'<div class="jc-card"><h3><span>🔀 Port Forwarding (UCI Firewall)</span></h3>' +
				'<div style="overflow-x:auto;"><table class="jc-tbl"><thead><tr><th>Name</th><th>Proto</th><th>Ext</th><th>Internal</th><th></th></tr></thead><tbody>'+pfRows+'</tbody></table></div>' +
				'<div style="display:flex;flex-wrap:wrap;gap:6px;margin-top:8px;"><input id="jc_pf_name" class="jc-ex-in" style="width:110px;" placeholder="Name"><select id="jc_pf_proto" class="jc-ex-sel" style="width:82px;"><option value="tcp">TCP</option><option value="udp">UDP</option></select><input id="jc_pf_ep" type="number" class="jc-ex-in" style="width:90px;" placeholder="Ext Port"><input id="jc_pf_ip" class="jc-ex-in" style="width:130px;" placeholder="LAN IP"><input id="jc_pf_ip_p" type="number" class="jc-ex-in" style="width:90px;" placeholder="Int Port"><button type="button" class="jc-m3-btn filled" onclick="JCX.addPf();">+ Add</button></div></div>' +
			'<div class="jc-card"><h3><span>🏷️ Custom *.lan Hostnames &amp; IPv6 Toggle</span><span style="display:flex;gap:6px;"><button type="button" class="jc-m3-btn" onclick="JCX.setV6(false);">Enable IPv6</button><button type="button" class="jc-m3-btn" onclick="JCX.setV6(true);">Disable IPv6</button></span></h3>' +
				'<textarea id="jc_hosts_ta" class="jc-ex-ta" placeholder="nas.lan 192.168.1.50">'+esc(this.hostsRaw)+'</textarea><div style="margin-top:6px;"><button type="button" class="jc-m3-btn filled" onclick="JCX.saveHosts();">✓ Save Hostnames</button></div></div>' +
			'<div class="jc-card"><h3><span>🕵️ ARP / Duplicate-IP Detector &amp; Watchlist</span><button type="button" class="jc-m3-btn" onclick="JCX.checkWl();">⚡ Ping Watchlist</button></h3>' +
				'<div style="margin-bottom:8px;">'+(si.arp_spoof_warning?'<span class="jc-pill err">⚠ Gateway MAC changed!</span>':((si.duplicate_ips&&si.duplicate_ips.length)?'<span class="jc-pill warn">⚠ Duplicate IP detected!</span>':'<span class="jc-pill ok">✓ No ARP spoofs or duplicate IPs</span>'))+' <span class="jc-pill">GW: '+esc(si.gateway||'-')+' ('+esc(si.gateway_mac||'-')+')</span></div>' +
				'<table class="jc-tbl"><thead><tr><th>Name</th><th>IP</th><th>Status</th><th></th></tr></thead><tbody>'+wlRows+'</tbody></table>' +
				'<div style="display:flex;gap:6px;margin-top:8px;flex-wrap:wrap;"><input id="jc_wl_name" class="jc-ex-in" style="width:140px;" placeholder="Label"><input id="jc_wl_ip" class="jc-ex-in" style="width:160px;" placeholder="LAN IP"><button type="button" class="jc-m3-btn filled" onclick="JCX.addWl();">+ Watch</button></div></div>' +
			'<div class="jc-card"><h3><span>🔐 WireGuard VPN &amp; SSH Login Audit</span><span class="jc-pill '+(wg.installed?'ok':'')+'">'+(wg.installed?'WireGuard Native (6.18.55)':'Not Installed')+'</span></h3>' +
				'<pre class="jc-log-pre" style="margin-bottom:8px;">'+esc(wg.wg_show || ('Configured WG interfaces: ' + ((wg.interfaces||[]).join(', ') || 'none — use LuCI Network → Interfaces → Add WireGuard')))+'</pre>' +
				'<pre class="jc-log-pre">'+esc((si.ssh_audit||[]).join('\n') || 'No recent dropbear entries.')+'</pre></div>';
		this.enhanceCards('security');
	},
	setSshPw: function(en) { apiEx('set_sys_settings', { ssh_password_auth: en?'1':'0' }).then(function(r) { toast(r.message||r.error, !r.ok); JCX.loadSecurity(); }); },
	saveDnsExtras: function() { apiEx('dns_extras_set', { allow_domains: (gId('jc_dns_allow')&&gId('jc_dns_allow').value)||'', safesearch: (gId('jc_dns_ss')&&gId('jc_dns_ss').checked)?'1':'0' }).then(function(r) { toast(r.ok?'DNS allowlist & SafeSearch saved.':r.error, !r.ok); }); },
	saveDoh: function() { apiEx('doh_set', { resolver_url: (gId('jc_doh_sel')&&gId('jc_doh_sel').value)||'' }).then(function(r) { toast(r.message||r.error, !r.ok); }); },
	runDnsTest: function() { var d = (gId('jc_dns_test_in')&&gId('jc_dns_test_in').value.trim())||''; if (!d) return; apiEx('dns_test', { domain: d }).then(function(r) { var b = gId('jc_dns_test_out'); if (b) b.textContent = r.ok ? ((r.blocked?'🚫 BLOCKED\n':'✓ ALLOWED\n')+r.output) : r.error; }); },
	toggleDnsLog: function(en) { apiEx('set_sys_settings', { dns_query_log: en?'1':'0' }).then(function() { toast(en?'RAM DNS log ON':'RAM DNS log OFF'); setTimeout(function(){JCX.loadSecurity();},800); }); },
	addPf: function() {
		var ep = parseInt((gId('jc_pf_ep')&&gId('jc_pf_ep').value)||'0',10), dip = (gId('jc_pf_ip')&&gId('jc_pf_ip').value.trim())||'';
		if (!ep || !dip) return toast('Enter ext port & LAN IP', true);
		this.portfwd.push({ name: (gId('jc_pf_name')&&gId('jc_pf_name').value.trim())||'Rule', proto: (gId('jc_pf_proto')&&gId('jc_pf_proto').value)||'tcp', ext_port: ep, dest_ip: dip, int_port: parseInt((gId('jc_pf_ip_p')&&gId('jc_pf_ip_p').value)||ep,10) });
		apiEx('portfwd_set', { rules: this.portfwd }).then(function(r) { toast('Saved '+r.active_count+' port forward rule(s)'); JCX.renderSecurity(); });
	},
	delPf: function(i) { this.portfwd.splice(i,1); apiEx('portfwd_set', { rules: this.portfwd }).then(function() { JCX.renderSecurity(); }); },
	saveHosts: function() { apiEx('routes_hosts_set', { hostnames: (gId('jc_hosts_ta')&&gId('jc_hosts_ta').value)||'' }).then(function(r) { toast(r.message||r.error, !r.ok); }); },
	setV6: function(d) { apiEx('ipv6_set', { disable: d?'1':'0' }).then(function(r) { toast('IPv6 '+(r.ipv6_disabled?'disabled':'enabled')); }); },
	addWl: function() { var ip=(gId('jc_wl_ip')&&gId('jc_wl_ip').value.trim())||''; if(!ip) return; this.watchlist.push({name:(gId('jc_wl_name')&&gId('jc_wl_name').value.trim())||ip, ip:ip}); apiEx('watchlist_set', { items: this.watchlist }).then(function(){ JCX.renderSecurity(); }); },
	delWl: function(i) { this.watchlist.splice(i,1); apiEx('watchlist_set', { items: this.watchlist }).then(function(){ JCX.renderSecurity(); }); },
	checkWl: function() { apiEx('watchlist_check').then(function(r) { if (r.ok) { JCX.watchRes = r.results||[]; JCX.renderSecurity(); } }); },

	/* TAB 5: SYSTEM & DIAGNOSTICS (+ Native ksmbd SMB2/SMB3 & Web File Browser) */
	loadSystem: function() {
		Promise.all([
			apiEx('sys_health'), apiEx('snapshots'), apiEx('events_and_outages'), apiEx('usb_status'), apiEx('integrity'), apiEx('fm_status')
		]).then(function(r) {
			if (r[0] && r[0].ok) JCX.health = r[0];
			if (r[1] && r[1].ok) JCX.snapshots = r[1].snapshots || [];
			if (r[2] && r[2].ok) JCX.events = r[2];
			if (r[3] && r[3].ok) JCX.usb = r[3];
			if (r[4] && r[4].ok) JCX.integrity = r[4];
			if (r[5] && r[5].ok) JCX.fm = r[5];
			JCX.renderBanners(); JCX.renderSystem();
		});
	},
	fmUpdate: function() {
		toast('Checking & updating luci-app-filemanager from OpenWrt feeds...');
		apiEx('fm_update').then(function(r) {
			toast((r && (r.message || r.error)) || 'Update finished', !(r && r.ok));
			JCX.loadSystem();
		});
	},
	fmToggleAuto: function(on) {
		apiEx('set_sys_settings', { fm_autoupdate: on ? '1' : '0' }).then(function(r) {
			toast(on ? 'Weekly auto-update enabled (luci-app-filemanager only).' : 'Weekly auto-update disabled.', !(r && r.ok));
			JCX.loadSystem();
		});
	},
	fxIcon: function(nm, isDir) {
		if (isDir) return { ico: '📁', tag: 'dir' };
		var ext = (String(nm || '').split('.').pop() || '').toLowerCase();
		if (['png','jpg','jpeg','gif','webp','bmp','ico','svg'].indexOf(ext) >= 0) return { ico: '🖼️', tag: 'img' };
		if (['mp4','m4v','webm','mkv','mov','ogv'].indexOf(ext) >= 0) return { ico: '🎬', tag: 'vid' };
		if (['mp3','wav','ogg','m4a','flac','aac'].indexOf(ext) >= 0) return { ico: '🎵', tag: 'aud' };
		if (ext === 'pdf') return { ico: '📕', tag: 'pdf' };
		if (['zip','tar','gz','xz','7z','rar'].indexOf(ext) >= 0) return { ico: '🗜️', tag: 'zip' };
		if (['json','js','css','html','htm','xml','yaml','yml','sh','lua','uc','py','ts','go','rs','c','h','sql'].indexOf(ext) >= 0) return { ico: '💻', tag: 'code' };
		if (['csv'].indexOf(ext) >= 0) return { ico: '📊', tag: 'csv' };
		if (['txt','log','md','conf','ini','cfg','guid','toml','env'].indexOf(ext) >= 0) return { ico: '📝', tag: 'text' };
		return { ico: '📄', tag: ext.slice(0, 6) || 'bin' };
	},
	fxVisible: function() {
		var b = this.usbBrowse, q = (b.search || '').toLowerCase();
		var list = (b.items || []).filter(function(it) { return !q || it.name.toLowerCase().indexOf(q) >= 0; });
		var sk = b.sortKey || 'name', sd = b.sortDir || 1;
		list.sort(function(a, c) {
			if (a.is_dir !== c.is_dir) return a.is_dir ? -1 : 1;
			var v = 0;
			if (sk === 'size') v = (a.size || 0) - (c.size || 0);
			else if (sk === 'mtime') v = (a.mtime || 0) - (c.mtime || 0);
			else if (sk === 'type') v = String(JCX.fxIcon(a.name, a.is_dir).tag).localeCompare(String(JCX.fxIcon(c.name, c.is_dir).tag));
			else v = a.name.toLowerCase().localeCompare(c.name.toLowerCase());
			return v * sd;
		});
		return list;
	},
	fxSort: function(k) {
		var b = this.usbBrowse;
		if (b.sortKey === k) b.sortDir = -(b.sortDir || 1);
		else { b.sortKey = k; b.sortDir = 1; }
		this.renderSystem();
	},
	fxSetView: function(v) {
		this.usbBrowse.view = v;
		try { localStorage.setItem('g2425g_fx_view', v); } catch (e) {}
		this.renderSystem();
	},
	fxToggleSel: function(name, checked) {
		this.usbBrowse.sel = this.usbBrowse.sel || {};
		if (checked) this.usbBrowse.sel[name] = true;
		else delete this.usbBrowse.sel[name];
		this.renderSystem();
	},
	fxBulkDel: function() {
		var b = this.usbBrowse, names = Object.keys(b.sel || {});
		if (!names.length) return;
		if (!confirm('Delete ' + names.length + ' selected item(s)?')) return;
		var i = 0, okC = 0;
		function step() {
			if (i >= names.length) {
				b.sel = {};
				toast('Deleted ' + okC + '/' + names.length + ' item(s).');
				JCX.usbOpen(b.mount, b.path);
				return;
			}
			apiEx('usb_delete', { mount: b.mount, path: b.path, name: names[i++] }).then(function(r) { if (r && r.ok) okC++; step(); });
		}
		step();
	},
	fxClip: function(mode, name) {
		var rel = this.usbBrowse.path ? (this.usbBrowse.path + '/' + name) : name;
		this.usbBrowse.clip = { mode: mode, mount: this.usbBrowse.mount, src: rel, name: name };
		toast((mode === 'move' ? 'Cut: ' : 'Copied: ') + name + ' — navigate to target folder and click Paste.');
		this.renderSystem();
	},
	fxPaste: function() {
		var b = this.usbBrowse, c = b.clip;
		if (!c || c.mount !== b.mount) { toast('Clipboard is empty (or different drive).', true); return; }
		apiEx('usb_copymove', { mode: c.mode, mount: b.mount, src: c.src, dst_dir: b.path }).then(function(r) {
			if (r && r.ok) {
				toast((c.mode === 'move' ? 'Moved ' : 'Copied ') + c.name);
				if (c.mode === 'move') b.clip = null;
				JCX.usbOpen(b.mount, b.path);
			} else toast((r && r.error) || 'Paste failed', true);
		});
	},
	fxNewFile: function() {
		var b = this.usbBrowse;
		var nm = prompt('New file name (e.g. notes.txt, config.json):');
		if (!nm) return;
		nm = nm.trim();
		var rel = b.path ? (b.path + '/' + nm) : nm;
		apiEx('usb_write', { mount: b.mount, path: rel, content: '' }).then(function(r) {
			if (r && r.ok) {
				JCX.usbOpen(b.mount, b.path);
				setTimeout(function() { JCX.usbPreview(rel, nm, 0, true); }, 250);
			} else toast((r && r.error) || 'Create file failed', true);
		});
	},
	fxDrag: function(ev, over) { ev.preventDefault(); ev.stopPropagation(); var w = gId('jc_fx_drop'); if (w) w.classList.toggle('dragover', !!over); },
	fxDrop: function(ev) {
		ev.preventDefault(); ev.stopPropagation();
		var w = gId('jc_fx_drop'); if (w) w.classList.remove('dragover');
		var fs = ev.dataTransfer && ev.dataTransfer.files;
		if (fs && fs.length) this.usbUpload({ files: fs });
	},
	buildUsbHtml: function(usb) {
		usb = usb || { devices: [], smb_supported: false, smb_running: false, smb_shares: [] };
		var devs = usb.devices || [];
		var ip = usb.router_ip || location.hostname;
		var dHtml = devs.length ? devs.map(function(d) {
			var mounted = !!d.mount;
			return '<div class="jc-usb-drive'+(mounted && JCX.usbBrowse.mount===d.mount?' active':'')+'">' +
				'<div style="display:flex;justify-content:space-between;align-items:center;gap:8px;flex-wrap:wrap;">' +
					'<span><strong>💾 '+esc(d.label)+'</strong> <span class="jc-pill blue">'+esc(d.fstype)+'</span> <span class="jc-mono" style="font-size:11px;color:#94a3b8;">'+esc(d.dev)+(mounted?(' → '+esc(d.mount)):' (unmounted)')+'</span></span>' +
					'<span style="display:flex;gap:6px;flex-wrap:wrap;">' +
						(mounted ? ('<button type="button" class="jc-m3-btn filled" onclick="JCX.usbOpen(\''+esc(d.mount)+'\',\'\');">📂 Browse</button>' +
							'<button type="button" class="jc-m3-btn danger" onclick="JCX.usbEject(\''+esc(d.mount)+'\');">⏏ Eject</button>')
							: ('<button type="button" class="jc-m3-btn filled" onclick="JCX.usbMount(\''+esc(d.dev)+'\');">⚡ Mount</button>')) +
					'</span></div>' +
				(mounted ? ('<div style="height:7px;border-radius:99px;background:rgba(148,163,184,0.18);overflow:hidden;margin-top:8px;"><div style="height:100%;width:'+Math.max(2,d.pct)+'%;background:linear-gradient(90deg,#38bdf8,#34d399);"></div></div>' +
					'<div style="display:flex;justify-content:space-between;font-size:11px;color:#94a3b8;margin-top:4px;"><span>Used: '+fmtMb(d.used_mb)+' ('+d.pct+'%)</span><span>Free: <strong>'+fmtMb(d.avail_mb)+'</strong> / '+fmtMb(d.total_mb)+'</span></div>')
					: ('<div style="font-size:11px;color:#94a3b8;margin-top:4px;">Size: '+fmtMb(d.size_mb)+' — click Mount to enable Web File Browser &amp; Windows SMB share.</div>')) +
			'</div>';
		}).join('') : '<div class="jc-empty-box">No USB drives attached.</div>';

		var firstMnt = (devs.find(function(x){return x.mount;}) || {}).mount || '';
		var sh = (usb.smb_shares && usb.smb_shares[0]) || { name: 'USB', read_only: false, guest_ok: true };
		var smbHtml = usb.smb_supported ? (
			'<div style="margin-top:10px;padding:12px;border-radius:12px;border:1px solid rgba(168,199,250,0.18);background:rgba(15,23,42,0.45);">' +
				'<div style="display:flex;justify-content:space-between;align-items:center;flex-wrap:wrap;gap:8px;margin-bottom:8px;">' +
					'<span><strong>🪟 Windows SMB2/SMB3 (ksmbd)</strong> <span class="jc-pill '+(usb.smb_running?'ok':'')+'">'+(usb.smb_running?('Running • \\\\'+esc(ip)+'\\'+esc(sh.name)):'Stopped')+'</span></span>' +
					'<label style="display:inline-flex;align-items:center;gap:6px;font-size:12px;"><input type="checkbox" id="jc_smb_en"'+(usb.smb_running?' checked':'')+'> Enable SMB</label>' +
				'</div>' +
				'<div style="display:flex;flex-wrap:wrap;gap:8px;align-items:center;">' +
					'<input id="jc_smb_name" class="jc-ex-in" style="width:140px;" value="'+esc(sh.name)+'" placeholder="Share name">' +
					'<label style="display:inline-flex;align-items:center;gap:5px;font-size:12px;"><input type="checkbox" id="jc_smb_ro"'+(sh.read_only?' checked':'')+'> Read-Only</label>' +
					'<label style="display:inline-flex;align-items:center;gap:5px;font-size:12px;"><input type="checkbox" id="jc_smb_guest"'+(sh.guest_ok?' checked':'')+'> Guest OK</label>' +
					'<button type="button" class="jc-m3-btn filled" onclick="JCX.smbSave(\''+esc(firstMnt)+'\');">✓ Apply SMB</button>' +
				'</div></div>'
		) : '';

		var brHtml = '';
		if (this.usbBrowse.mount) {
			var b = this.usbBrowse;
			if (!b.view) { try { b.view = localStorage.getItem('g2425g_fx_view') || 'list'; } catch (e) { b.view = 'list'; } }
			b.sel = b.sel || {};
			var vis = this.fxVisible();
			var selCnt = Object.keys(b.sel).length;
			var parts = b.path ? b.path.split('/').filter(Boolean) : [];
			var eMntTop = encodeURIComponent(b.mount);
			var crumbs = '<button type="button" onclick="JCX.usbOpen(decodeURIComponent(\''+eMntTop+'\'),\'\');">💾 '+esc(b.mount)+'</button>';
			parts.forEach(function(pt, i) {
				var cp = parts.slice(0, i + 1).join('/');
				crumbs += ' <span style="opacity:.5;">/</span> <button type="button" onclick="JCX.usbOpen(decodeURIComponent(\''+eMntTop+'\'),decodeURIComponent(\''+encodeURIComponent(cp)+'\'));">'+esc(pt)+'</button>';
			});

			var bodyHtml = '';
			if (b.loading) {
				bodyHtml = '<div style="text-align:center;color:#94a3b8;padding:22px;">Loading directory...</div>';
			} else if (!vis.length) {
				bodyHtml = '<div class="jc-empty-box" style="margin-top:8px;">Empty folder — drag &amp; drop files here, or click <strong>+ File</strong> / <strong>+ Folder</strong> / <strong>⬆ Upload</strong>.</div>';
			} else if (b.view === 'grid') {
				bodyHtml = '<div class="jc-fx-grid">' + vis.map(function(it) {
					var rel = b.path ? (b.path+'/'+it.name) : it.name;
					var eMnt = encodeURIComponent(b.mount), eRel = encodeURIComponent(rel), eName = encodeURIComponent(it.name);
					var ic = JCX.fxIcon(it.name, it.is_dir);
					var chk = b.sel[it.name] ? ' checked' : '';
					var openJs = it.is_dir
						? 'JCX.usbOpen(decodeURIComponent(\''+eMnt+'\'),decodeURIComponent(\''+eRel+'\'));'
						: 'JCX.usbPreview(decodeURIComponent(\''+eRel+'\'),decodeURIComponent(\''+eName+'\'),'+Number(it.size||0)+');';
					return '<div class="jc-fx-tile'+(b.sel[it.name]?' selected':'')+'" ondblclick="'+openJs+'">' +
						'<input type="checkbox" class="jc-fx-chk"'+chk+' onchange="JCX.fxToggleSel(decodeURIComponent(\''+eName+'\'),this.checked);">' +
						'<div class="jc-fx-icon" style="cursor:pointer;" onclick="'+openJs+'">'+ic.ico+'</div>' +
						'<div class="jc-fx-name" style="cursor:pointer;" onclick="'+openJs+'">'+esc(it.name)+'</div>' +
						'<div class="jc-fx-meta"><span class="jc-fx-badge">'+esc(ic.tag)+'</span> '+(it.is_dir?'Folder':fmtSz(it.size))+'</div>' +
						'<div style="display:flex;gap:4px;margin-top:2px;">' +
							(it.is_dir?'':'<button type="button" class="jc-m3-btn" style="height:22px !important;padding:0 6px !important;font-size:10px !important;" title="Download" onclick="JCX.usbDownload(decodeURIComponent(\''+eRel+'\'),decodeURIComponent(\''+eName+'\'),'+Number(it.size||0)+');">⬇</button>') +
							'<button type="button" class="jc-m3-btn" style="height:22px !important;padding:0 6px !important;font-size:10px !important;" title="Rename" onclick="JCX.usbRename(decodeURIComponent(\''+eName+'\'));">✎</button>' +
							'<button type="button" class="jc-m3-btn danger" style="height:22px !important;padding:0 6px !important;font-size:10px !important;" title="Delete" onclick="JCX.usbDel(decodeURIComponent(\''+eName+'\'));">✕</button>' +
						'</div></div>';
				}).join('') + '</div>';
			} else {
				var rows = vis.map(function(it) {
					var rel = b.path ? (b.path+'/'+it.name) : it.name;
					var eMnt = encodeURIComponent(b.mount), eRel = encodeURIComponent(rel), eName = encodeURIComponent(it.name);
					var ic = JCX.fxIcon(it.name, it.is_dir);
					var chk = b.sel[it.name] ? ' checked' : '';
					return '<tr><td style="width:28px;"><input type="checkbox"'+chk+' onchange="JCX.fxToggleSel(decodeURIComponent(\''+eName+'\'),this.checked);"></td>' +
						'<td>'+(it.is_dir
							?'<button type="button" class="jc-usb-link" onclick="JCX.usbOpen(decodeURIComponent(\''+eMnt+'\'),decodeURIComponent(\''+eRel+'\'));">'+ic.ico+' '+esc(it.name)+'</button>'
							:'<button type="button" class="jc-usb-link" style="font-weight:600;" onclick="JCX.usbPreview(decodeURIComponent(\''+eRel+'\'),decodeURIComponent(\''+eName+'\'),'+Number(it.size||0)+');">'+ic.ico+' '+esc(it.name)+'</button>')+'</td>' +
						'<td><span class="jc-fx-badge">'+esc(ic.tag)+'</span></td>' +
						'<td>'+(it.is_dir?'Folder':fmtSz(it.size))+'</td>' +
						'<td style="font-size:11px;color:#94a3b8;white-space:nowrap;">'+(it.mtime?new Date(it.mtime*1000).toLocaleString():'-')+'</td>' +
						'<td style="white-space:nowrap;">'+(it.is_dir?'':('<button type="button" class="jc-m3-btn" style="height:26px !important;padding:0 7px !important;" title="Open / Preview / Edit" onclick="JCX.usbPreview(decodeURIComponent(\''+eRel+'\'),decodeURIComponent(\''+eName+'\'),'+Number(it.size||0)+');">👁</button> <button type="button" class="jc-m3-btn" style="height:26px !important;padding:0 7px !important;" title="Download" onclick="JCX.usbDownload(decodeURIComponent(\''+eRel+'\'),decodeURIComponent(\''+eName+'\'),'+Number(it.size||0)+');">⬇</button> ')) +
						'<button type="button" class="jc-m3-btn" style="height:26px !important;padding:0 7px !important;" title="Copy" onclick="JCX.fxClip(\'copy\',decodeURIComponent(\''+eName+'\'));">📋</button> ' +
						'<button type="button" class="jc-m3-btn" style="height:26px !important;padding:0 7px !important;" title="Cut / Move" onclick="JCX.fxClip(\'move\',decodeURIComponent(\''+eName+'\'));">✂</button> ' +
						'<button type="button" class="jc-m3-btn" style="height:26px !important;padding:0 7px !important;" title="Rename" onclick="JCX.usbRename(decodeURIComponent(\''+eName+'\'));">✎</button> ' +
						'<button type="button" class="jc-m3-btn danger" style="height:26px !important;padding:0 7px !important;" title="Delete" onclick="JCX.usbDel(decodeURIComponent(\''+eName+'\'));">✕</button></td></tr>';
				}).join('');
				bodyHtml = '<div class="jc-tbl-wrap" style="margin-top:8px;"><table class="jc-tbl"><thead><tr>' +
					'<th style="width:28px;"></th>' +
					'<th style="cursor:pointer;" onclick="JCX.fxSort(\'name\');">Name</th>' +
					'<th style="cursor:pointer;" onclick="JCX.fxSort(\'type\');">Type</th>' +
					'<th style="cursor:pointer;" onclick="JCX.fxSort(\'size\');">Size</th>' +
					'<th style="cursor:pointer;" onclick="JCX.fxSort(\'mtime\');">Modified</th>' +
					'<th>Actions</th></tr></thead><tbody>'+rows+'</tbody></table></div>';
			}

			brHtml = '<div id="jc_fx_drop" class="jc-fx-wrap" ondragover="JCX.fxDrag(event,true);" ondragleave="JCX.fxDrag(event,false);" ondrop="JCX.fxDrop(event);">' +
				'<div style="display:flex;flex-wrap:wrap;justify-content:space-between;align-items:center;gap:8px;margin-bottom:8px;">' +
					'<div class="jc-fx-crumb">'+crumbs+'</div>' +
					'<div style="display:flex;gap:5px;flex-wrap:wrap;align-items:center;">' +
						(parts.length?'<button type="button" class="jc-m3-btn" onclick="JCX.usbOpen(decodeURIComponent(\''+eMntTop+'\'),decodeURIComponent(\''+encodeURIComponent(parts.slice(0,-1).join('/'))+'\'));">↑ Up</button>':'') +
						'<input class="jc-ex-in" style="width:128px;height:30px;" placeholder="Search..." value="'+esc(b.search||'')+'" oninput="JCX.usbBrowse.search=this.value;JCX.renderSystem();">' +
						'<button type="button" class="jc-m3-btn'+(b.view==='list'?' filled':'')+'" title="List View" onclick="JCX.fxSetView(\'list\');">☰</button>' +
						'<button type="button" class="jc-m3-btn'+(b.view==='grid'?' filled':'')+'" title="Grid View" onclick="JCX.fxSetView(\'grid\');">⊞</button>' +
						'<button type="button" class="jc-m3-btn" onclick="JCX.fxNewFile();">+ File</button>' +
						'<button type="button" class="jc-m3-btn" onclick="JCX.usbMkdir();">+ Folder</button>' +
						(b.clip?'<button type="button" class="jc-m3-btn tonal" onclick="JCX.fxPaste();">📥 Paste ('+esc(b.clip.name)+')</button>':'') +
						(selCnt?'<button type="button" class="jc-m3-btn danger" onclick="JCX.fxBulkDel();">🗑 Delete ('+selCnt+')</button>':'') +
						'<label class="jc-m3-btn filled">⬆ Upload<input type="file" multiple style="display:none;" onchange="JCX.usbUpload(this);"></label>' +
						'<button type="button" class="jc-m3-btn icon-only" title="Refresh" onclick="JCX.usbOpen(decodeURIComponent(\''+eMntTop+'\'),decodeURIComponent(\''+encodeURIComponent(b.path||'')+'\'));">↻</button>' +
					'</div></div>' +
				'<div id="jc_usb_prog" style="display:none;margin-bottom:6px;font-size:12px;font-weight:600;"></div>' +
				bodyHtml + '</div>';
		}

		var fm = this.fm || {};
		var fmBar = '<div style="margin-top:10px;padding:10px 12px;border-radius:12px;border:1px solid rgba(168,199,250,0.18);background:rgba(15,23,42,0.45);display:flex;flex-wrap:wrap;justify-content:space-between;align-items:center;gap:8px;">' +
			'<span style="font-size:12px;"><strong>🗂 Official OpenWrt File Manager</strong> <span class="jc-pill '+(fm.installed?'ok':'warn')+'">'+(fm.installed?('v'+esc(fm.version||'installed')):'Not installed')+'</span>' +
				(fm.update_avail?' <span class="jc-pill blue">Update: '+esc(fm.latest)+'</span>':'') +
				(fm.last_check?' <span style="font-size:11px;color:#94a3b8;">Checked: '+esc(fm.last_check)+'</span>':'') + '</span>' +
			'<span style="display:flex;gap:7px;flex-wrap:wrap;align-items:center;">' +
				'<label style="display:inline-flex;align-items:center;gap:5px;font-size:11.5px;"><input type="checkbox"'+(fm.autoupdate?' checked':'')+' onchange="JCX.fmToggleAuto(this.checked);"> Weekly Auto-Update</label>' +
				'<button type="button" class="jc-m3-btn" onclick="JCX.fmUpdate();">↻ Check / Update</button>' +
				(fm.installed?'<a href="'+esc(fm.url||'/cgi-bin/luci/admin/system/filemanager')+'" class="jc-m3-btn filled">Open Full File Manager ↗</a>':'') +
			'</span></div>';

		return '<div class="jc-card"><h3><span>💾 USB Storage, File Explorer &amp; SMB2/SMB3</span><button type="button" class="jc-m3-btn" onclick="JCX.loadSystem();">↻ Refresh</button></h3>'+dHtml+brHtml+fmBar+smbHtml+'</div>';
	},
	usbMount: function(dev) { apiEx('usb_mount', { dev: dev }).then(function(r) { toast(r.message||r.error, !r.ok); JCX.loadSystem(); }); },
	usbEject: function(mnt) { if (!confirm('Safely eject '+mnt+'?')) return; apiEx('usb_eject', { mount: mnt }).then(function(r) { if (JCX.usbBrowse.mount===mnt) JCX.usbBrowse={mount:'',path:'',items:[],search:'',loading:false,sel:{},clip:null}; toast(r.message||r.error, !r.ok); JCX.loadSystem(); }); },
	smbSave: function(mnt) { apiEx('smb_set', { enabled: (gId('jc_smb_en')&&gId('jc_smb_en').checked)?'1':'0', share_name: (gId('jc_smb_name')&&gId('jc_smb_name').value.trim())||'USB', read_only: (gId('jc_smb_ro')&&gId('jc_smb_ro').checked)?'1':'0', guest_ok: (gId('jc_smb_guest')&&gId('jc_smb_guest').checked)?'1':'0', mount: this.usbBrowse.mount || mnt }).then(function(r) { toast(r.message||r.error, !r.ok); JCX.loadSystem(); }); },
	usbOpen: function(mnt, path) { this.usbBrowse.mount=mnt; this.usbBrowse.path=path||''; this.usbBrowse.sel={}; this.usbBrowse.loading=true; this.renderSystem(); apiEx('usb_list', { mount: mnt, path: path||'' }).then(function(r) { JCX.usbBrowse.loading=false; if (r.ok) JCX.usbBrowse.items=r.items||[]; else toast(r.error, true); JCX.renderSystem(); }); },
	usbMkdir: function() { var n=prompt('New folder name:'); if(!n)return; apiEx('usb_mkdir',{mount:this.usbBrowse.mount,path:this.usbBrowse.path,name:n.trim()}).then(function(r){toast(r.ok?('Created '+r.name):r.error,!r.ok);JCX.usbOpen(JCX.usbBrowse.mount,JCX.usbBrowse.path);}); },
	usbRename: function(o) { var n=prompt('Rename to:',o); if(!n||n===o)return; apiEx('usb_rename',{mount:this.usbBrowse.mount,path:this.usbBrowse.path,old_name:o,new_name:n.trim()}).then(function(r){toast(r.ok?'Renamed':r.error,!r.ok);JCX.usbOpen(JCX.usbBrowse.mount,JCX.usbBrowse.path);}); },
	usbDel: function(n) { if(!confirm('Delete "'+n+'"?'))return; apiEx('usb_delete',{mount:this.usbBrowse.mount,path:this.usbBrowse.path,name:n}).then(function(r){toast(r.ok?'Deleted':r.error,!r.ok);JCX.usbOpen(JCX.usbBrowse.mount,JCX.usbBrowse.path);}); },
	b64ToBytes: function(b64) { var bin = atob(b64 || ''), len = bin.length, bytes = new Uint8Array(len); for (var i = 0; i < len; i++) bytes[i] = bin.charCodeAt(i); return bytes; },
	b64ToBlob: function(b64, mime) { return new Blob([this.b64ToBytes(b64)], { type: mime || 'application/octet-stream' }); },
	hexDump: function(bytes, maxLen) {
		var n = Math.min(bytes.length, maxLen || 2048), out = [];
		for (var i = 0; i < n; i += 16) {
			var hx = '', asc = '';
			for (var j = 0; j < 16; j++) {
				if (i + j < n) { var v = bytes[i + j]; hx += (v < 16 ? '0' : '') + v.toString(16) + ' '; asc += (v >= 32 && v <= 126) ? String.fromCharCode(v) : '.'; }
				else { hx += '   '; asc += ' '; }
			}
			out.push(('0000' + i.toString(16)).slice(-4) + '  ' + hx + ' |' + asc + '|');
		}
		if (bytes.length > n) out.push('... (' + (bytes.length - n) + ' more bytes truncated)');
		return out.join('\n');
	},
	csvTable: function(txt) {
		var lines = String(txt || '').split(/\r?\n/).filter(Boolean).slice(0, 120);
		if (!lines.length) return '<div class="jc-empty-box">Empty CSV</div>';
		return '<div class="jc-tbl-wrap"><table class="jc-tbl">' + lines.map(function(ln, idx) {
			var cells = ln.split(',').map(function(c) { return (idx===0?'<th>':'<td>') + esc(c.replace(/^"|"$/g,'')) + (idx===0?'</th>':'</td>'); }).join('');
			return '<tr>' + cells + '</tr>';
		}).join('') + '</table></div>';
	},
	usbCloseModal: function() {
		var m = gId('jc_usb_modal_bg');
		if (m) m.remove();
		if (this._fxKeyFn) { window.removeEventListener('keydown', this._fxKeyFn); this._fxKeyFn = null; }
		if (this._fxBlobUrl) { try { URL.revokeObjectURL(this._fxBlobUrl); } catch (e) {} this._fxBlobUrl = ''; }
	},
	usbShowModal: function(title, bodyHtml, footHtml, onNav) {
		var self = this;
		this.usbCloseModal();
		var bg = document.createElement('div');
		bg.id = 'jc_usb_modal_bg';
		bg.className = 'jc-fx-modal-bg';
		bg.onclick = function(ev) { if (ev.target === bg) self.usbCloseModal(); };
		var isLight = (this.theme === 'light');
		bg.innerHTML = '<div class="jc-fx-modal'+(isLight?' jc-light':'')+'" role="dialog" aria-modal="true">' +
			'<div class="jc-fx-modal-hdr"><strong style="font-size:14px;word-break:break-all;">'+esc(title)+'</strong>' +
				'<span style="display:flex;gap:6px;align-items:center;">' +
					(onNav ? '<button type="button" class="jc-m3-btn icon-only" title="Previous (←)" onclick="JCX._fxNav(-1);">‹</button><button type="button" class="jc-m3-btn icon-only" title="Next (→)" onclick="JCX._fxNav(1);">›</button>' : '') +
					'<button type="button" class="jc-m3-btn" onclick="JCX.usbCloseModal();">✕ Close</button>' +
				'</span></div>' +
			'<div class="jc-fx-modal-body" id="jc_fx_mbody">' + bodyHtml + '</div>' +
			'<div class="jc-fx-modal-foot">' + (footHtml || '<span></span>') + '</div></div>';
		document.body.appendChild(bg);
		this._fxNav = onNav || function() {};
		this._fxKeyFn = function(ev) {
			if (ev.target && /INPUT|TEXTAREA|SELECT/.test(ev.target.tagName)) {
				if (ev.key === 'Escape') self.usbCloseModal();
				return;
			}
			if (ev.key === 'Escape') self.usbCloseModal();
			else if (ev.key === 'ArrowLeft' && onNav) onNav(-1);
			else if (ev.key === 'ArrowRight' && onNav) onNav(1);
		};
		window.addEventListener('keydown', this._fxKeyFn);
	},
	usbPreview: function(rel, name, sz, startEdit) {
		var self = this, mnt = this.usbBrowse.mount;
		var files = this.fxVisible().filter(function(x) { return !x.is_dir; });
		var curIdx = files.findIndex(function(x) { return x.name === name; });
		var navFn = files.length > 1 ? function(dir) {
			var ni = (curIdx + dir + files.length) % files.length;
			var nf = files[ni];
			var nrel = self.usbBrowse.path ? (self.usbBrowse.path + '/' + nf.name) : nf.name;
			self.usbPreview(nrel, nf.name, nf.size, false);
		} : null;
		var sid = this.getSid(), sidQ = sid ? ('&sid=' + encodeURIComponent(sid)) : '';
		var directUrl = '/cgi-bin/g2425g-usb?op=preview&mount='+encodeURIComponent(mnt)+'&path='+encodeURIComponent(rel)+sidQ;
		var dlUrl = '/cgi-bin/g2425g-usb?op=download&mount='+encodeURIComponent(mnt)+'&path='+encodeURIComponent(rel)+sidQ;
		var ic = this.fxIcon(name, false);

		// Large media streams directly via authenticated g2425g-usb (zero RAM buffering!)
		if ((ic.tag === 'vid' || ic.tag === 'aud') && (sz || 0) > 524288) {
			this.armUsbAuth();
			var mHtml = ic.tag === 'vid'
				? '<video controls autoplay style="width:100%;max-height:66vh;border-radius:12px;background:#000;" src="'+esc(directUrl)+'"></video>'
				: '<div style="padding:28px;text-align:center;"><div style="font-size:48px;margin-bottom:14px;">🎵</div><audio controls autoplay style="width:100%;" src="'+esc(directUrl)+'"></audio></div>';
			this.usbShowModal(ic.ico + ' ' + name + ' (' + fmtSz(sz) + ')', mHtml,
				'<span class="jc-fx-badge">'+ic.tag+' stream</span><a href="'+esc(dlUrl)+'" download="'+esc(name)+'" class="jc-m3-btn filled">⬇ Download</a>', navFn);
			return;
		}
		if ((sz || 0) > 2097152) {
			this.armUsbAuth();
			this.usbShowModal(ic.ico + ' ' + name + ' (' + fmtSz(sz) + ')',
				'<div class="jc-empty-box">Large file ('+fmtSz(sz)+') — stream or download directly below.</div>',
				'<span class="jc-fx-badge">'+esc(ic.tag)+'</span><span style="display:flex;gap:8px;"><a href="'+esc(directUrl)+'" target="_blank" rel="noopener" class="jc-m3-btn">↗ Open Stream</a><a href="'+esc(dlUrl)+'" download="'+esc(name)+'" class="jc-m3-btn filled">⬇ Download</a></span>', navFn);
			return;
		}

		apiEx('usb_read', { mount: mnt, path: rel }).then(function(r) {
			if (!r || !r.ok) { toast((r && r.error) || 'Failed to read file', true); return; }
			var bytes = self.b64ToBytes(r.b64);
			var burl = URL.createObjectURL(new Blob([bytes], { type: r.mime || 'application/octet-stream' }));
			self._fxBlobUrl = burl;
			var mime = r.mime || '', body = '', leftFoot = '<span class="jc-fx-badge">'+esc(ic.tag)+' • '+fmtSz(r.size)+'</span>', rightFoot = '<a href="'+burl+'" download="'+esc(name)+'" class="jc-m3-btn filled">⬇ Download</a>';

			if (mime.indexOf('image/') === 0) {
				body = '<div style="text-align:center;"><img src="'+burl+'" class="jc-fx-img" alt="'+esc(name)+'" onclick="this.classList.toggle(\'zoomed\');"></div>';
			} else if (mime.indexOf('video/') === 0) {
				body = '<video controls style="width:100%;max-height:66vh;border-radius:12px;background:#000;" src="'+burl+'"></video>';
			} else if (mime.indexOf('audio/') === 0) {
				body = '<div style="padding:28px;text-align:center;"><div style="font-size:48px;margin-bottom:14px;">🎵</div><audio controls style="width:100%;" src="'+burl+'"></audio></div>';
			} else if (mime === 'application/pdf') {
				body = '<iframe src="'+burl+'" style="width:100%;height:70vh;border:0;border-radius:12px;"></iframe>';
			} else if (r.is_text || startEdit) {
				var txt = '';
				try { txt = new TextDecoder('utf-8', { fatal: false }).decode(bytes); } catch (e) { txt = ''; }
				self._fxEdit = { mount: mnt, rel: rel, name: name, text: txt, ext: r.ext || '' };
				if (startEdit) {
					body = '<textarea id="jc_fx_ed" class="jc-fx-editor">'+esc(txt)+'</textarea>';
					rightFoot = (ic.tag === 'code' && (r.ext === 'json') ? '<button type="button" class="jc-m3-btn" onclick="JCX.fxFmtJson();">✨ Format JSON</button> ' : '') +
						'<button type="button" class="jc-m3-btn filled" onclick="JCX.fxSaveEdit();">💾 Save Changes</button> ' + rightFoot;
				} else if (r.ext === 'csv') {
					body = self.csvTable(txt);
					rightFoot = '<button type="button" class="jc-m3-btn" onclick="JCX.usbPreview(JCX._fxEdit.rel,JCX._fxEdit.name,'+r.size+',true);">✎ Edit Raw</button> ' + rightFoot;
				} else {
					var disp = txt;
					if (r.ext === 'json') { try { disp = JSON.stringify(JSON.parse(txt), null, 2); } catch (e) {} }
					body = '<pre class="jc-log-pre" style="max-height:66vh;">'+esc(disp || '(empty file)')+'</pre>';
					rightFoot = '<button type="button" class="jc-m3-btn" onclick="JCX.copyText(JCX._fxEdit.text);">📋 Copy</button> ' +
						'<button type="button" class="jc-m3-btn" onclick="JCX.usbPreview(JCX._fxEdit.rel,JCX._fxEdit.name,'+r.size+',true);">✎ Edit</button> ' + rightFoot;
				}
			} else {
				body = '<div style="font-size:11.5px;color:#94a3b8;margin-bottom:6px;">Binary file — Hex + ASCII preview (first 2 KB):</div><pre class="jc-log-pre" style="max-height:62vh;">'+esc(self.hexDump(bytes, 2048))+'</pre>';
			}
			self.usbShowModal(ic.ico + ' ' + name, body, leftFoot + '<span style="display:flex;gap:7px;flex-wrap:wrap;align-items:center;">' + rightFoot + '</span>', navFn);
		});
	},
	fxFmtJson: function() {
		var ed = gId('jc_fx_ed'); if (!ed) return;
		try { ed.value = JSON.stringify(JSON.parse(ed.value), null, 2); toast('Formatted JSON.'); }
		catch (e) { toast('Invalid JSON: ' + e.message, true); }
	},
	fxSaveEdit: function() {
		var ed = gId('jc_fx_ed'), ctx = this._fxEdit;
		if (!ed || !ctx) return;
		apiEx('usb_write', { mount: ctx.mount, path: ctx.rel, content: ed.value }).then(function(r) {
			if (r && r.ok) {
				toast('Saved ' + ctx.name + ' (' + fmtSz(r.size) + ')');
				JCX.usbOpen(ctx.mount, JCX.usbBrowse.path);
			} else toast((r && r.error) || 'Save failed', true);
		});
	},
	usbDownload: function(rel, name, sz) {
		var self = this, mnt = this.usbBrowse.mount;
		var sid = this.getSid(), sidQ = sid ? ('&sid=' + encodeURIComponent(sid)) : '';
		if ((sz || 0) > 2097152) {
			this.armUsbAuth();
			window.location.href = '/cgi-bin/g2425g-usb?op=download&mount='+encodeURIComponent(mnt)+'&path='+encodeURIComponent(rel)+sidQ;
			return;
		}
		apiEx('usb_read', { mount: mnt, path: rel }).then(function(r) {
			if (!r || !r.ok) { toast((r && r.error) || 'Download failed', true); return; }
			var burl = URL.createObjectURL(self.b64ToBlob(r.b64, r.mime));
			var a = document.createElement('a'); a.href = burl; a.download = name || 'download';
			document.body.appendChild(a); a.click(); document.body.removeChild(a);
			setTimeout(function() { URL.revokeObjectURL(burl); }, 10000);
		});
	},
	usbUpload: function(input) {
		var files = Array.prototype.slice.call((input && input.files) || []);
		try { if (input) input.value = ''; } catch (e) {}
		if (!files.length || !this.usbBrowse.mount) return;
		var sid = this.getSid();
		var sidQ = sid ? ('&sid=' + encodeURIComponent(sid)) : '';
		var idx = 0, okCount = 0, failCount = 0, lastErr = '', prog = gId('jc_usb_prog');
		function next() {
			if (idx >= files.length) {
				if (prog) prog.style.display = 'none';
				if (failCount === 0) toast('Uploaded ' + okCount + ' file(s).');
				else toast('Uploaded ' + okCount + ', failed ' + failCount + (lastErr ? (': ' + lastErr) : ''), true);
				JCX.usbOpen(JCX.usbBrowse.mount, JCX.usbBrowse.path);
				return;
			}
			var f = files[idx++], x = new XMLHttpRequest();
			x.open('POST', '/cgi-bin/g2425g-usb?op=upload&mount='+encodeURIComponent(JCX.usbBrowse.mount)+'&path='+encodeURIComponent(JCX.usbBrowse.path)+'&name='+encodeURIComponent(f.name)+sidQ, true);
			x.withCredentials = true;
			x.upload.onprogress = function(ev) { if (prog && ev.lengthComputable) { var pc = Math.round(ev.loaded/ev.total*100); prog.style.display='block'; prog.innerHTML = 'Uploading '+esc(f.name)+' — '+pc+'%'; } };
			x.onload = function() {
				var ok = false, errMsg = '';
				try {
					var jr = JSON.parse(x.responseText || '{}');
					ok = (x.status >= 200 && x.status < 300 && jr && jr.ok);
					if (!ok) errMsg = (jr && jr.error) || ('HTTP ' + x.status);
				} catch (e) {
					errMsg = 'HTTP ' + x.status;
				}
				if (ok) okCount++;
				else { failCount++; lastErr = errMsg; }
				next();
			};
			x.onerror = function() { failCount++; lastErr = 'Network error'; next(); };
			x.send(f);
		}
		next();
	},

	renderSystem: function() {
		var el = gId('jc_system_body'); if (!el) return;
		var h = this.health || { settings: {} };
		var st = h.settings || {};
		var ev = this.events || { events: [], outages: [], mode_log: '' };
		var ig = this.integrity || { ok: false, files: [] };
		var memPct = h.mem_total_mb ? Math.round(((h.mem_total_mb - h.mem_avail_mb) / h.mem_total_mb) * 100) : 0;
		var snapRows = (this.snapshots || []).map(function(s) {
			return '<tr><td class="jc-mono">'+esc(s.id)+'</td><td><button type="button" class="jc-m3-btn" style="height:26px !important;" onclick="JCX.restoreSnap(\''+esc(s.id)+'\');">↺ Restore</button></td></tr>';
		}).join('') || '<tr><td colspan="2" style="color:#94a3b8;text-align:center;">No snapshots yet.</td></tr>';
		var bmRows = this.bookmarks.map(function(b, i) {
			return '<tr><td>'+esc(b.name)+'</td><td class="jc-mono">'+esc(b.url)+'</td><td><button type="button" class="jc-m3-btn danger" style="height:26px !important;" onclick="JCX.delBm('+i+');">✕</button></td></tr>';
		}).join('') || '<tr><td colspan="3" style="color:#94a3b8;text-align:center;">Add bookmarks for your other routers.</td></tr>';
		var igRows = (ig.files || []).map(function(f) {
			return '<tr><td class="jc-mono">'+esc(f.path)+'</td><td>'+f.size+' B</td><td class="jc-mono" style="font-size:10px;">'+esc((f.sha256||'').slice(0,16))+'…</td><td>'+(f.ok?'<span class="jc-pill ok">OK</span>':'<span class="jc-pill err">MISSING</span>')+'</td></tr>';
		}).join('');
		var diagHtml = this.diag ? ('<div style="display:flex;gap:8px;flex-wrap:wrap;margin:6px 0;"><span class="jc-pill ok">GW: '+esc(this.diag.gateway||'-')+'</span><span class="jc-pill blue">MTU: '+(this.diag.detected_mtu||'-')+'</span><span class="jc-pill '+(this.diag.ipv6_internet?'ok':'warn')+'">IPv6: '+(this.diag.ipv6_internet?'OK':'Off')+'</span></div><pre class="jc-log-pre">'+esc((this.diag.ping_cf||'')+'\n'+(this.diag.dns||'')+'\n'+(this.diag.routes||''))+'</pre>') : '<div class="jc-empty-box">Click Run Full Diagnostics to probe GW, DNS, MTU &amp; IPv6.</div>';

		var brOffMin = -new Date().getTimezoneOffset();
		var tzMismatch = (typeof h.tz_offset_min === 'number' && h.tz_offset_min !== brOffMin);
		var clkNote = h.clock_synced
			? (tzMismatch ? ('⚠ TZ differs (' + esc((h.tz_abbr||'UTC')+' '+(h.tz_offset||'+0000')) + ')') : ('✓ Synced • ' + esc(h.tz_name || h.tz_abbr || 'Local') + (h.ntp_running ? ' • NTP Active' : ' • NTP Off')))
			: '⚠ Unsynced';
		el.innerHTML =
			'<div class="jc-card"><h3><span>❤️ Health &amp; Clock Sync</span><button type="button" class="jc-m3-btn filled" onclick="JCX.syncTime();">🕒 Sync Time &amp; TZ from Browser</button></h3>' +
				'<div class="jc-grid3">' +
					'<div class="jc-usb-drive"><strong>Router Clock</strong><div class="jc-mono" style="font-size:13px;margin-top:3px;">'+esc(h.now_str||'-')+(h.tz_offset?(' ('+esc(h.tz_offset)+')'):'')+'</div><div style="font-size:11px;color:'+(tzMismatch||!h.clock_synced?'#f59e0b':'#94a3b8')+';">'+clkNote+(h.utc_str?(' • UTC '+esc(h.utc_str.slice(11))):'')+'</div></div>' +
					'<div class="jc-usb-drive"><strong>RAM / Load</strong><div style="margin-top:3px;">'+(h.mem_avail_mb||0)+' / '+(h.mem_total_mb||0)+' MB free ('+memPct+'%)</div><div style="font-size:11px;color:#94a3b8;">Load1: '+esc(h.load1||'0')+(h.temp_c?(' • '+h.temp_c+' °C'):'')+'</div></div>' +
					'<div class="jc-usb-drive"><strong>/overlay &amp; Conntrack</strong><div style="margin-top:3px;">'+(h.data_avail_mb||0)+' MB free ('+(h.data_used_mb||0)+'/'+(h.data_total_mb||0)+' MB)</div><div style="font-size:11px;color:#94a3b8;">Flows: '+(h.conntrack_count||0)+' / '+(h.conntrack_max||0)+'</div></div>' +
				'</div></div>' +
			'<div class="jc-card"><h3><span>⚙️ LEDs, Scheduled Reboot &amp; Alerts</span><button type="button" class="jc-m3-btn filled" onclick="JCX.saveSys();">✓ Save Settings</button></h3>' +
				'<div class="jc-grid3">' +
					'<div style="display:flex;flex-direction:column;gap:7px;"><label style="font-size:12px;"><input type="checkbox" id="jc_sy_ledoff"'+(st.leds_off?' checked':'')+'> All LEDs Off (Stealth)</label><label style="font-size:12px;"><input type="checkbox" id="jc_sy_ledn"'+(st.led_night_enabled?' checked':'')+'> LED Night Schedule</label><div style="display:flex;gap:6px;"><input id="jc_sy_ledst" type="time" class="jc-ex-in" value="'+esc(st.led_night_start||'23:00')+'"><input id="jc_sy_leded" type="time" class="jc-ex-in" value="'+esc(st.led_night_end||'06:30')+'"></div></div>' +
					'<div style="display:flex;flex-direction:column;gap:7px;"><label style="font-size:12px;"><input type="checkbox" id="jc_sy_rb"'+(st.reboot_sched_enabled?' checked':'')+'> Scheduled Reboot</label><div style="display:flex;gap:6px;"><input id="jc_sy_rbt" type="time" class="jc-ex-in" value="'+esc(st.reboot_sched_time||'04:00')+'"><input id="jc_sy_rbd" class="jc-ex-in" value="'+esc(st.reboot_sched_days||'sun')+'" placeholder="sun,wed"></div></div>' +
					'<div style="display:flex;flex-direction:column;gap:7px;"><input id="jc_sy_wh" class="jc-ex-in" value="'+esc(st.webhook_url||'')+'" placeholder="Webhook URL (optional)"><button type="button" class="jc-m3-btn" onclick="JCX.testWh();">Send Test Alert</button></div>' +
				'</div></div>' +
			'<div class="jc-card"><h3><span>💾 Snapshots, Backup Import/Export &amp; Auto-Rollback</span>' +
				'<span style="display:flex;gap:6px;flex-wrap:wrap;"><button type="button" class="jc-m3-btn" onclick="JCX.armRollback();">⏱ Arm 90s Rollback</button><button type="button" class="jc-m3-btn filled" onclick="JCX.createSnap();">+ Snapshot</button><button type="button" class="jc-m3-btn" onclick="JCX.exportBk();">⬇ Export JSON</button><label class="jc-m3-btn">⬆ Import JSON<input type="file" accept=".json" style="display:none;" onchange="JCX.importBk(this);"></label></span></h3>' +
				'<table class="jc-tbl"><thead><tr><th>Snapshot ID</th><th></th></tr></thead><tbody>'+snapRows+'</tbody></table></div>' +
			'<div class="jc-card"><h3><span>⚡ Full Diagnostics &amp; Path MTU Probe</span><button type="button" class="jc-m3-btn filled" onclick="JCX.runDiag();">Run Full Diagnostics</button></h3>'+diagHtml+'</div>' +
			'<div class="jc-card"><h3><span>🔑 Root Password &amp; Multi-Router Switcher</span></h3>' +
				'<div class="jc-grid3">' +
					'<div style="display:flex;gap:6px;align-items:center;"><input id="jc_pw_root" type="password" class="jc-ex-in" placeholder="New root password (min 8)"><button type="button" class="jc-m3-btn" onclick="JCX.setPw();">Set</button></div>' +
					'<div style="grid-column:span 2;"><table class="jc-tbl"><thead><tr><th>Router</th><th>URL</th><th></th></tr></thead><tbody>'+bmRows+'</tbody></table>' +
						'<div style="display:flex;gap:6px;margin-top:6px;"><input id="jc_bm_name" class="jc-ex-in" style="width:120px;" placeholder="Name"><input id="jc_bm_url" class="jc-ex-in" placeholder="http://192.168.29.1/"><button type="button" class="jc-m3-btn filled" onclick="JCX.addBm();">+ Add</button></div></div>' +
				'</div></div>' +
			'<div class="jc-card"><h3><span>📅 ISP Outages, Events &amp; Logread</span>' +
				'<span style="display:flex;gap:6px;align-items:center;flex-wrap:wrap;"><span class="jc-pill ok">Uptime: '+this.calcUptimePct(ev.outages||[])+'%</span><button type="button" class="jc-m3-btn" onclick="JCX.downloadLogsTxt();">⬇ Download Logs (.txt)</button></span></h3>' +
				'<div class="jc-grid3"><pre class="jc-log-pre">'+esc((ev.outages||[]).slice(-25).reverse().map(function(o){return o.ts+' ['+o.event.toUpperCase()+']';}).join('\n') || 'No outage flips yet.')+'</pre>' +
				'<pre class="jc-log-pre">'+esc((ev.events||[]).slice(-25).reverse().map(function(e){return e.ts+' ['+e.kind+'] '+e.msg;}).join('\n') || 'No events yet.')+'</pre></div>' +
				'<pre class="jc-log-pre" style="margin-top:8px;">'+esc(ev.mode_log||'Empty')+'</pre></div>' +
			this.buildUsbHtml(this.usb) +
			'<div class="jc-card"><h3><span>✅ Script Integrity (SHA-256)</span><span class="jc-pill '+(ig.ok?'ok':'err')+'">'+(ig.ok?'All Files Verified':'Check Missing')+'</span></h3>' +
				'<div style="overflow-x:auto;"><table class="jc-tbl"><thead><tr><th>Path</th><th>Size</th><th>SHA-256</th><th>State</th></tr></thead><tbody>'+igRows+'</tbody></table></div>' +
				'<div style="margin-top:10px;display:flex;justify-content:space-between;align-items:center;flex-wrap:wrap;gap:8px;"><span style="font-size:11.5px;color:#94a3b8;">Safe Portal Reset clears Device Controls &amp; settings while keeping SSH keys safe.</span><button type="button" class="jc-m3-btn danger" onclick="JCX.safeReset();">↺ Safe Portal Reset</button></div></div>';
		this.enhanceCards('system');
	},
	saveSys: function() { apiEx('set_sys_settings', { leds_off:(gId('jc_sy_ledoff')&&gId('jc_sy_ledoff').checked)?'1':'0', led_night_enabled:(gId('jc_sy_ledn')&&gId('jc_sy_ledn').checked)?'1':'0', led_night_start:(gId('jc_sy_ledst')&&gId('jc_sy_ledst').value)||'23:00', led_night_end:(gId('jc_sy_leded')&&gId('jc_sy_leded').value)||'06:30', reboot_sched_enabled:(gId('jc_sy_rb')&&gId('jc_sy_rb').checked)?'1':'0', reboot_sched_time:(gId('jc_sy_rbt')&&gId('jc_sy_rbt').value)||'04:00', reboot_sched_days:(gId('jc_sy_rbd')&&gId('jc_sy_rbd').value)||'sun', webhook_url:(gId('jc_sy_wh')&&gId('jc_sy_wh').value.trim())||'' }).then(function(r){toast(r.message||r.error,!r.ok);JCX.loadSystem();}); },
	testWh: function() { apiEx('webhook_test', { url:(gId('jc_sy_wh')&&gId('jc_sy_wh').value.trim())||'' }).then(function(r){toast(r.message||r.error,!r.ok);}); },
	setPw: function() { var p=(gId('jc_pw_root')&&gId('jc_pw_root').value)||''; if(p.length<8) return toast('Min 8 chars',true); if(!confirm('Change root password now?')) return; apiEx('change_password',{password:p}).then(function(r){toast(r.message||r.error,!r.ok);if(r.ok&&gId('jc_pw_root'))gId('jc_pw_root').value='';}); },
	createSnap: function() { apiEx('snapshot_create',{label:'manual'}).then(function(r){toast('Snapshot: '+r.id);JCX.loadSystem();}); },
	restoreSnap: function(id) { if(!confirm('Restore '+id+'?'))return; apiEx('snapshot_restore',{id:id}).then(function(r){toast(r.message||r.error,!r.ok);}); },
	exportBk: function() { apiEx('export_backup').then(function(r){ if(!r.ok) return toast('Export failed',true); var b=new Blob([JSON.stringify(r.backup,null,2)],{type:'application/json'}); var a=document.createElement('a'); a.href=URL.createObjectURL(b); a.download='g2425g-backup.json'; document.body.appendChild(a); a.click(); document.body.removeChild(a); }); },
	importBk: function(input) { var f=input&&input.files&&input.files[0]; try{if(input)input.value='';}catch(e){} if(!f)return; var rd=new FileReader(); rd.onload=function(){ apiEx('import_backup',{payload:String(rd.result||'')}).then(function(r){toast(r.message||r.error,!r.ok);}); }; rd.readAsText(f); },
	runDiag: function() { toast('Running diagnostics & Path MTU probe...'); apiEx('diagnostics_bundle').then(function(r){ if(r.ok){JCX.diag=r;JCX.renderSystem();} }); },
	addBm: function() { var n=(gId('jc_bm_name')&&gId('jc_bm_name').value.trim())||'', u=(gId('jc_bm_url')&&gId('jc_bm_url').value.trim())||''; if(!n||!u)return; if(!/^https?:\/\//i.test(u))u='http://'+u; this.bookmarks.push({name:n,url:u}); try{localStorage.setItem('g2425g_routers',JSON.stringify(this.bookmarks));}catch(e){} this.renderSwitcher(); this.renderSystem(); },
	delBm: function(i) { this.bookmarks.splice(i,1); try{localStorage.setItem('g2425g_routers',JSON.stringify(this.bookmarks));}catch(e){} this.renderSwitcher(); this.renderSystem(); },
	safeReset: function() { if(!confirm('Reset Device Controls & settings? SSH keys preserved.'))return; apiEx('safe_portal_reset').then(function(r){toast(r.message||r.error,!r.ok);JCX.loadSystem();}); },
	bonusTime: function(mac, mins) { return apiEx('bonus_time', { mac: mac, minutes: mins }).then(function(r){ toast(r.ok?('Granted +'+mins+'m bonus'):r.error, !r.ok); return r; }); },
	boostDevice: function(mac, mins) { return apiEx('boost_set', { mac: mac, minutes: mins, bg_down_kbps: 5000 }).then(function(r){ toast(r.ok?(mins>0?('Boost active '+mins+'m'):'Boost cleared'):r.error, !r.ok); return r; }); },

	init: function() {
		this.ensureCss();
		this.loadState();
		this.refreshHealth();
		if (!this._keysWired) {
			this._keysWired = true;
			document.addEventListener('keydown', function(e) {
				var tag = (e.target && e.target.tagName || '').toLowerCase();
				if (tag === 'input' || tag === 'textarea' || tag === 'select') return;
				if (e.key === 'Escape') {
					var bg = gId('jc_ctrl_modal_bg');
					if (bg && bg.classList.contains('open')) bg.click();
				} else if (e.key === 'r' || e.key === 'R') {
					if (!e.ctrlKey && !e.metaKey && JCX._curTab) JCX.onTab(JCX._curTab);
				}
			});
			setInterval(function() { JCX.refreshHealth(); }, 30000);
		}
	}
};

window.JCX = JCX;
return baseclass.extend(JCX);
