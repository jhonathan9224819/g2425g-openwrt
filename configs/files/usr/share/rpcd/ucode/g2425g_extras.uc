'use strict';
// /usr/share/rpcd/ucode/g2425g_extras.uc
// Modular OpenWrt rpcd/ucode backend for Nokia G-2425G-A Advanced Features (Batches 1-3 + Section 7)
// Zero hardcoding — dynamically discovers interfaces, mounts, channels, thermal sensors, and LAN IPs.

import { readfile, writefile, access, popen, unlink, lsdir, stat } from 'fs';
import { cursor } from 'uci';
import { connect } from 'ubus';

const SETTINGS_PATH = '/etc/g2425g_settings.json';
const CONTROLS_PATH = '/etc/g2425g_controls.json';
const SNAP_DIR = '/etc/g2425g_snapshots';
const EVENTS_FILE = '/etc/g2425g_events.json';
const OUTAGES_FILE = '/etc/g2425g_outages.json';
const SIG_HIST = '/tmp/g2425g_sig_hist.json';
const ROLLBACK_FILE = '/var/run/g2425g_rollback.pending';
const WATCHLIST_FILE = '/etc/g2425g_watchlist.json';
const DNS_LOG = '/tmp/g2425g_dns.log';
const GUEST_META = '/etc/g2425g_guest.json';

function trim(s) {
	return replace(replace('' + (s ?? ''), /^\s+/, ''), /\s+$/, '');
}
function sh_quote(s) {
	return "'" + replace('' + (s ?? ''), /'/g, "'\"'\"'") + "'";
}
function cmd_out(c) {
	let p = popen('PATH=/usr/sbin:/usr/bin:/sbin:/bin ' + c + ' 2>/dev/null');
	if (!p) return '';
	let d = p.read('all') || '';
	p.close();
	return d;
}
function norm_mac(raw) {
	let h = lc(replace('' + (raw ?? ''), /[^0-9a-fA-F]/g, ''));
	if (length(h) != 12) return '';
	return `${substr(h,0,2)}:${substr(h,2,2)}:${substr(h,4,2)}:${substr(h,6,2)}:${substr(h,8,2)}:${substr(h,10,2)}`;
}
function is_ipv4(s) {
	let m = match('' + (s ?? ''), /^(\d+)\.(\d+)\.(\d+)\.(\d+)$/);
	if (!m) return false;
	return int(m[1])<=255 && int(m[2])<=255 && int(m[3])<=255 && int(m[4])<=255;
}
function load_json(p, fallback) {
	let raw = readfile(p);
	if (!raw) return fallback;
	try { return json(raw); } catch (e) { return fallback; }
}
function save_json(p, obj) {
	writefile(p, sprintf('%J\n', obj));
	return true;
}
function now_epoch() {
	return clock(true)[0];
}
function log_event(kind, msg) {
	let ts = trim(cmd_out("date '+%Y-%m-%d %H:%M:%S'"));
	let lines = [];
	for (let ln in split(readfile(EVENTS_FILE) || '', '\n')) {
		if (trim(ln)) push(lines, ln);
	}
	push(lines, `${ts}|${kind || 'info'}|${replace('' + (msg ?? ''), /[|\r\n]/g, ' ')}`);
	while (length(lines) > 150) shift(lines);
	writefile(EVENTS_FILE, join('\n', lines) + '\n');
}
function get_settings() {
	let s = load_json(SETTINGS_PATH, {});
	return (type(s) == 'object') ? s : {};
}
function get_lan_ip() {
	let ip = trim(cmd_out("ip -4 addr show br-lan | awk '/inet /{split($2,a,\"/\"); print a[1]; exit}'"));
	if (!ip) {
		let ctx = cursor();
		let lip = ctx.get('network', 'lan', 'ipaddr') || '';
		ip = split('' + lip, '/')[0];
	}
	return ip;
}
function discover_confdir() {
	let d = trim(cmd_out("uci -q get dhcp.@dnsmasq[0].confdir"));
	if (d) return d;
	let c = trim(cmd_out("ls -d /tmp/dnsmasq*.d 2>/dev/null | head -n 1"));
	return c || '/tmp/dnsmasq.d';
}
function create_snapshot(label) {
	system(`mkdir -p ${sh_quote(SNAP_DIR)}`);
	let stamp = trim(cmd_out("date '+%Y%m%d_%H%M%S'"));
	let safe = replace('' + (label || 'auto'), /[^A-Za-z0-9_-]/g, '');
	let id = `${stamp}_${safe || 'auto'}`;
	let dir = `${SNAP_DIR}/${id}`;
	system(`mkdir -p ${sh_quote(dir)}`);
	for (let f in [ 'network', 'wireless', 'dhcp', 'firewall', 'system', 'ksmbd', 'https-dns-proxy' ]) {
		let src = `/etc/config/${f}`;
		if (access(src)) system(`cp -f ${sh_quote(src)} ${sh_quote(dir + '/' + f)}`);
	}
	for (let jf in [ 'g2425g_aliases.json', 'g2425g_uplinks.json', 'g2425g_controls.json', 'g2425g_settings.json', 'g2425g_watchlist.json', 'g2425g_guest.json' ]) {
		let src = `/etc/${jf}`;
		if (access(src)) system(`cp -f ${sh_quote(src)} ${sh_quote(dir + '/' + jf)}`);
	}
	let list = sort(lsdir(SNAP_DIR) || []);
	while (length(list) > 5) {
		let old = shift(list);
		system(`rm -rf ${sh_quote(SNAP_DIR + '/' + old)}`);
	}
	return id;
}
function list_snapshots() {
	let out = [];
	let dirs = lsdir(SNAP_DIR) || [];
	sort(dirs);
	for (let i = length(dirs) - 1; i >= 0; i--) {
		let d = dirs[i];
		push(out, { id: d });
	}
	return out;
}
function list_usb_block_devs() {
	let out = [];
	let raw = cmd_out('block info 2>/dev/null');
	for (let ln in split(raw, '\n')) {
		let m = match(ln, /^(\/dev\/sd[a-z]\d*):(.*)$/);
		if (!m) continue;
		let dev = m[1], rest = m[2];
		let lm = match(rest, /LABEL="([^"]*)"/);
		let tm = match(rest, /TYPE="([^"]*)"/);
		let mm = match(rest, /MOUNT="([^"]*)"/);
		let um = match(rest, /UUID="([^"]*)"/);
		let sz_b = trim(readfile(`/sys/class/block/${replace(dev, '/dev/', '')}/size`) || '0');
		let info = {
			dev: dev,
			label: lm ? lm[1] : replace(dev, '/dev/', ''),
			fstype: tm ? tm[1] : 'unknown',
			uuid: um ? um[1] : '',
			mount: mm ? mm[1] : '',
			size_mb: int(int(sz_b) / 2048),
			total_mb: 0, used_mb: 0, avail_mb: 0, pct: 0
		};
		if (info.mount) {
			let df = cmd_out(`df -k ${sh_quote(info.mount)} | tail -n 1`);
			let dm = match(df, /\S+\s+(\d+)\s+(\d+)\s+(\d+)\s+(\d+)%/);
			if (dm) {
				info.total_mb = int(int(dm[1]) / 1024);
				info.used_mb = int(int(dm[2]) / 1024);
				info.avail_mb = int(int(dm[3]) / 1024);
				info.pct = int(dm[4]);
			}
		}
		push(out, info);
	}
	return out;
}
function is_valid_usb_mount(mnt) {
	if (!match('' + (mnt || ''), /^\/mnt\/[A-Za-z0-9_-]+$/)) return false;
	let ms = readfile('/proc/mounts') || '';
	return index(ms, ` ${mnt} `) >= 0;
}
function is_safe_rel(rel) {
	rel = '' + (rel || '');
	if (!rel) return true;
	if (substr(rel, 0, 1) == '/' || index(rel, '..') >= 0 || index(rel, '\\') >= 0) return false;
	return true;
}
function is_safe_name(nm) {
	nm = '' + (nm || '');
	if (!nm || nm == '.' || nm == '..') return false;
	if (index(nm, '/') >= 0 || index(nm, '\\') >= 0 || index(nm, '..') >= 0) return false;
	return true;
}

function handle_extras(sub, args) {
	args = (type(args) == 'object') ? args : {};

	if (sub == 'sys_health') {
		let st = get_settings();
		let mem_raw = readfile('/proc/meminfo') || '';
		let mt = match(mem_raw, /MemTotal:\s*(\d+)/);
		let ma = match(mem_raw, /MemAvailable:\s*(\d+)/) || match(mem_raw, /MemFree:\s*(\d+)/);
		let mem_tot = mt ? int(int(mt[1]) / 1024) : 0;
		let mem_av = ma ? int(int(ma[1]) / 1024) : 0;
		let ct_cnt = int(trim(readfile('/proc/sys/net/netfilter/nf_conntrack_count') || '0'));
		let ct_max = int(trim(readfile('/proc/sys/net/netfilter/nf_conntrack_max') || '1'));
		let t_raw = trim(cmd_out('ls /sys/class/thermal/thermal_zone*/temp >/dev/null 2>&1 && head -n 1 /sys/class/thermal/thermal_zone*/temp 2>/dev/null || echo 0') || '0');
		let tv = int(t_raw);
		let temp_c = (tv > 1000) ? (int(tv / 100) / 10.0) : tv;
		let df = cmd_out('df -k /overlay | tail -n 1');
		let dm = match(df, /\S+\s+(\d+)\s+(\d+)\s+(\d+)\s+(\d+)%/);
		let yr = int(trim(cmd_out("date '+%Y'")) || '2024');
		let load1 = (match(readfile('/proc/loadavg') || '0', /^([\d.]+)/) || [ '', '0.00' ])[1];
		let now_str = trim(cmd_out("date '+%Y-%m-%d %H:%M:%S'"));
		let utc_str = trim(cmd_out("date -u '+%Y-%m-%d %H:%M:%S'"));
		let tz_abbr = trim(cmd_out("date '+%Z'"));
		let tz_offset = trim(cmd_out("date '+%z'"));
		let tz_off_min = 0;
		let om = match(tz_offset, /^([+-])(\d\d)(\d\d)$/);
		if (om) tz_off_min = (om[1] == '-' ? -1 : 1) * (int(om[2]) * 60 + int(om[3]));
		let ntp_running = (trim(cmd_out("pidof ntpd 2>/dev/null || pgrep ntpd 2>/dev/null")) != '');
		let ctx = cursor();
		let tz_posix = trim('' + (ctx.get('system', '@system[0]', 'timezone') ?? 'UTC0'));
		let tz_name = trim('' + (ctx.get('system', '@system[0]', 'zonename') ?? 'UTC'));
		let rb_raw = readfile(ROLLBACK_FILE);
		let rb = null;
		if (rb_raw) {
			let ex = match(rb_raw, /EXPIRES=(\d+)/);
			let sn = match(rb_raw, /SNAP=([^\r\n]+)/);
			if (ex && int(ex[1]) > now_epoch()) rb = { expires_in: int(ex[1]) - now_epoch(), snap: sn ? sn[1] : '' };
		}
		let key_cnt = 0;
		for (let ln in split(readfile('/etc/dropbear/authorized_keys') || '', '\n')) {
			if (match(ln, /^(ssh-|ecdsa-)/)) key_cnt++;
		}
		let pw_auth = trim('' + (ctx.get('dropbear', '@dropbear[0]', 'PasswordAuth') ?? 'on'));
		let alerts = [];
		if (yr < 2025) push(alerts, { level: 'warn', text: `Clock unsynced (${now_str}) — click Sync Time & TZ from Browser.` });
		if (mem_tot > 0 && ((mem_av * 1.0) / mem_tot) < 0.15) push(alerts, { level: 'err', text: 'Low free RAM (< 15%)' });
		if (ct_max > 0 && ((ct_cnt * 1.0) / ct_max) > 0.8) push(alerts, { level: 'warn', text: 'High conntrack usage (> 80%)' });
		if (temp_c >= 80) push(alerts, { level: 'err', text: `High SoC temperature: ${temp_c} °C` });
		return {
			ok: true,
			now_epoch: now_epoch(),
			now_str: now_str,
			utc_str: utc_str,
			tz_abbr: tz_abbr,
			tz_offset: tz_offset,
			tz_offset_min: tz_off_min,
			tz_posix: tz_posix,
			tz_name: tz_name,
			ntp_running: ntp_running,
			year: yr,
			clock_synced: (yr >= 2025),
			load1: load1,
			mem_total_mb: mem_tot,
			mem_avail_mb: mem_av,
			conntrack_count: ct_cnt,
			conntrack_max: ct_max,
			temp_c: temp_c,
			data_total_mb: dm ? int(int(dm[1]) / 1024) : 0,
			data_used_mb: dm ? int(int(dm[2]) / 1024) : 0,
			data_avail_mb: dm ? int(int(dm[3]) / 1024) : 0,
			ssh_keys_count: key_cnt,
			ssh_password_auth: (pw_auth != 'off' && pw_auth != '0'),
			rollback: rb,
			alerts: alerts,
			lan_ip: get_lan_ip(),
			settings: {
				leds_off: (st.leds_off == '1' || st.leds_off === true),
				led_night_enabled: (st.led_night_enabled == '1' || st.led_night_enabled === true),
				led_night_start: st.led_night_start || '23:00',
				led_night_end: st.led_night_end || '06:30',
				reboot_sched_enabled: (st.reboot_sched_enabled == '1' || st.reboot_sched_enabled === true),
				reboot_sched_time: st.reboot_sched_time || '04:00',
				reboot_sched_days: st.reboot_sched_days || 'sun',
				webhook_url: st.webhook_url || '',
				dns_query_log: (st.dns_query_log == '1' || st.dns_query_log === true),
				sticky_rssi: int(st.sticky_rssi || -75)
			}
		};
	}

	if (sub == 'sync_time') {
		let ep = int(args.epoch || 0);
		if (ep < 1700000000 || ep > 2200000000) return { ok: false, error: 'Invalid epoch' };
		let tz_changed = false;
		let tz_posix = '';
		let zname = trim('' + (args.zonename || ''));
		if (args.tz_offset_min != null && ('' + args.tz_offset_min) != '') {
			let off = int(args.tz_offset_min);
			if (off >= -720 && off <= 840) {
				// POSIX TZ sign is inverted relative to ISO offset (e.g. UTC+05:30 -> <+0530>-5:30)
				let p_sign = (off > 0) ? '-' : ((off < 0) ? '+' : '');
				let aoff = (off < 0) ? -off : off;
				let hh = int(aoff / 60);
				let mm = aoff % 60;
				let iso_s = (off >= 0) ? '+' : '-';
				let abbr = (off == 0) ? 'UTC' : sprintf('<%s%02d%02d>', iso_s, hh, mm);
				if (off == 0) tz_posix = 'UTC0';
				else if (mm == 0) tz_posix = sprintf('%s%s%d', abbr, p_sign, hh);
				else tz_posix = sprintf('%s%s%d:%02d', abbr, p_sign, hh, mm);
				if (!match(zname, /^[A-Za-z0-9_/+.-]{1,64}$/)) zname = (off == 0) ? 'UTC' : sprintf('Etc/GMT%s%d', (off > 0 ? '-' : '+'), hh);
				let ctx = cursor();
				let cur_tz = trim('' + (ctx.get('system', '@system[0]', 'timezone') ?? ''));
				let cur_zn = trim('' + (ctx.get('system', '@system[0]', 'zonename') ?? ''));
				if (cur_tz != tz_posix || cur_zn != zname) {
					ctx.set('system', '@system[0]', 'timezone', tz_posix);
					ctx.set('system', '@system[0]', 'zonename', zname);
					ctx.commit('system');
					writefile('/tmp/TZ', tz_posix + '\n');
					system('/etc/init.d/system reload >/dev/null 2>&1 || true');
					system('/etc/init.d/cron restart >/dev/null 2>&1 || true');
					tz_changed = true;
				}
			}
		}
		system(`date -u -s @${ep} >/dev/null 2>&1`);
		let new_now = trim(cmd_out("date '+%Y-%m-%d %H:%M:%S'"));
		let new_utc = trim(cmd_out("date -u '+%Y-%m-%d %H:%M:%S'"));
		let new_abbr = trim(cmd_out("date '+%Z'"));
		let new_off = trim(cmd_out("date '+%z'"));
		log_event('time', `Clock synced from browser to ${new_now} (${new_abbr} ${new_off})${tz_changed ? ' [TZ updated]' : ''}`);
		return {
			ok: true,
			now_str: new_now,
			utc_str: new_utc,
			tz_abbr: new_abbr,
			tz_offset: new_off,
			tz_posix: tz_posix,
			tz_name: zname,
			tz_changed: tz_changed,
			year: int(trim(cmd_out("date '+%Y'")))
		};
	}

	if (sub == 'set_sys_settings') {
		let st = get_settings();
		for (let k in [ 'leds_off', 'led_night_enabled', 'reboot_sched_enabled', 'dns_query_log', 'fm_autoupdate' ]) {
			if (args[k] == '1' || args[k] == '0') st[k] = args[k];
		}
		for (let k in [ 'led_night_start', 'led_night_end', 'reboot_sched_time' ]) {
			if (match('' + (args[k] || ''), /^\d\d:\d\d$/)) st[k] = args[k];
		}
		if (args.reboot_sched_days != null) st.reboot_sched_days = replace(lc('' + args.reboot_sched_days), /[^a-z,]/g, '');
		if (args.webhook_url != null) st.webhook_url = substr(replace(trim('' + args.webhook_url), /["'\s]/g, ''), 0, 240);
		if (args.sticky_rssi != null && trim('' + args.sticky_rssi) != '') {
			let v = int(args.sticky_rssi);
			if (v > -40) v = -40;
			if (v < -95) v = -95;
			st.sticky_rssi = v;
		}
		save_json(SETTINGS_PATH, st);
		if (args.ssh_password_auth == '0' || args.ssh_password_auth == '1') {
			let ctx = cursor();
			ctx.set('dropbear', '@dropbear[0]', 'PasswordAuth', (args.ssh_password_auth == '1') ? 'on' : 'off');
			ctx.set('dropbear', '@dropbear[0]', 'RootPasswordAuth', (args.ssh_password_auth == '1') ? 'on' : 'off');
			ctx.commit('dropbear');
			system('/etc/init.d/dropbear reload >/dev/null 2>&1 || true');
		}
		if (args.dns_query_log == '1' || args.dns_query_log == '0') {
			let cd = discover_confdir();
			let lf = `${cd}/96-g2425g-qlog.conf`;
			if (args.dns_query_log == '1') writefile(lf, `log-queries\nlog-facility=${DNS_LOG}\n`);
			else if (access(lf)) unlink(lf);
			system('/etc/init.d/dnsmasq reload >/dev/null 2>&1 || true');
		}
		system('/usr/sbin/g2425g-extras-tick >/dev/null 2>&1 &');
		log_event('settings', 'Updated system settings');
		return { ok: true, message: 'System settings saved & applied.' };
	}

	if (sub == 'change_password') {
		let pw = '' + (args.password || '');
		if (length(pw) < 8 || match(pw, /['"\r\n]/)) return { ok: false, error: 'Password must be >= 8 chars without quotes/newlines.' };
		let p = popen('chpasswd 2>/dev/null || passwd 2>/dev/null', 'w');
		if (!p) return { ok: false, error: 'chpasswd unavailable' };
		p.write(`root:${pw}\n`);
		p.close();
		log_event('security', 'Root SSH / LuCI password updated');
		return { ok: true, message: 'Root password updated.' };
	}

	if (sub == 'integrity') {
		let files = [
			'/usr/share/rpcd/ucode/g2425g',
			'/usr/share/rpcd/ucode/g2425g_extras.uc',
			'/usr/share/rpcd/acl.d/luci-app-g2425g-modes.json',
			'/www/luci-static/resources/view/network/g2425g-modes.js',
			'/www/luci-static/resources/view/network/g2425g-portal.js',
			'/www/luci-static/resources/g2425g/extras.js',
			'/www/luci-static/resources/g2425g/extras.css',
			'/www/cgi-bin/g2425g-usb',
			'/usr/libexec/g2425g-controls',
			'/usr/libexec/g2425g-leds',
			'/usr/sbin/g2425g-extras-tick'
		];
		let items = [], all_ok = true;
		for (let fp in files) {
			let line = trim(cmd_out(`sha256sum ${sh_quote(fp)} 2>/dev/null || openssl dgst -sha256 ${sh_quote(fp)} 2>/dev/null`));
			let hm = match(line, /=\s*([0-9a-fA-F]{32,})/) || match(line, /^([0-9a-fA-F]{32,})/);
			let sz = int(trim(cmd_out(`wc -c < ${sh_quote(fp)}`)));
			let ok = (hm && sz > 0);
			if (!ok) all_ok = false;
			push(items, { path: fp, size: sz, sha256: hm ? uc(hm[1]) : '', ok: ok });
		}
		return { ok: all_ok, files: items };
	}

	if (sub == 'wifi_intel') {
		let hist = [];
		for (let ln in split(readfile(SIG_HIST) || '', '\n')) {
			let p = split(trim(ln), '|');
			if (length(p) == 7 && match(p[0], /^\d+$/)) {
				push(hist, { ts: int(p[0]), rssi: int(p[1]), noise: int(p[2]), snr: int(p[3]), ch: int(p[4]), rtt: +p[5], loss: int(p[6]) });
			}
		}
		let st = get_settings();
		let thresh = int(st.sticky_rssi || -75);
		let weak = [];
		let ap_raw = cmd_out("iw dev 2>/dev/null | awk '/Interface /{i=$2} /type AP/{print i}'");
		for (let ifn in split(ap_raw, '\n')) {
			ifn = trim(ifn); if (!ifn) continue;
			let sd = cmd_out(`iw dev ${sh_quote(ifn)} station dump`);
			let cur_mac = '';
			for (let sl in split(sd, '\n')) {
				let mm = match(sl, /^Station\s+([0-9a-fA-F:]{17})/);
				if (mm) cur_mac = uc(mm[1]);
				let rm = match(sl, /signal:\s+(-?\d+)/);
				if (rm && cur_mac && int(rm[1]) < thresh) {
					let freq_m = match(cmd_out(`iw dev ${sh_quote(ifn)} info`), /channel \d+ \((\d+) MHz/);
					let band = (freq_m && int(freq_m[1]) > 4000) ? '5G' : '2.4G';
					push(weak, { mac: cur_mac, iface: ifn, band: band, rssi: int(rm[1]) });
					cur_mac = '';
				}
			}
		}
		let cong = { channels: [], best_2g: 1, best_5g: 36 };
		if (args.scan == '1') {
			let counts = {};
			let sraw = cmd_out("iw dev 2>/dev/null | awk '/Interface /{i=$2} /type (AP|managed)/{print i}'");
			let seen_phy = {};
			for (let ifn in split(sraw, '\n')) {
				ifn = trim(ifn); if (!ifn) continue;
				let phy_m = match(cmd_out(`iw dev ${sh_quote(ifn)} info`), /wiphy (\d+)/);
				let pk = phy_m ? phy_m[1] : ifn;
				if (seen_phy[pk]) continue;
				seen_phy[pk] = true;
				let res = cmd_out(`iwinfo ${sh_quote(ifn)} scan 2>/dev/null`);
				let ch = 0, sig = -95;
				for (let ln in split(res, '\n')) {
					let cm = match(ln, /Channel:\s*(\d+)/);
					if (cm) ch = int(cm[1]);
					let sm = match(ln, /Signal:\s*(-?\d+)\s*dBm/);
					if (sm) {
						sig = int(sm[1]);
						if (ch > 0) {
							let band = (ch <= 14) ? '2g' : '5g';
							let key = `${band}:${ch}`;
							if (!counts[key]) counts[key] = { band: band, ch: ch, count: 0, max_rssi: -100, score: 0 };
							counts[key].count++;
							if (sig > counts[key].max_rssi) counts[key].max_rssi = sig;
							let w = int((sig + 100) / 5); if (w < 1) w = 1;
							counts[key].score += w;
						}
						ch = 0; sig = -95;
					}
				}
			}
			for (let k in keys(counts)) push(cong.channels, counts[k]);
			sort(cong.channels, (a, b) => (a.band != b.band) ? (a.band < b.band ? -1 : 1) : (a.ch - b.ch));
			let bs2 = 999999;
			for (let c in [ 1, 6, 11 ]) {
				let sc = counts[`2g:${c}`] ? counts[`2g:${c}`].score : 0;
				if (sc < bs2) { bs2 = sc; cong.best_2g = c; }
			}
			let bs5 = 999999;
			for (let c in [ 36, 40, 44, 48, 149, 153, 157, 161 ]) {
				let sc = counts[`5g:${c}`] ? counts[`5g:${c}`].score : 0;
				if (sc < bs5) { bs5 = sc; cong.best_5g = c; }
			}
		}
		return { ok: true, history: hist, weak_clients: weak, sticky_threshold: thresh, congestion: cong };
	}

	if (sub == 'guest_wifi_get') {
		let gm = load_json(GUEST_META, {});
		return {
			ok: true,
			enabled: (gm.enabled === true || gm.enabled == '1'),
			ssid: gm.ssid || '',
			psk: gm.psk || '',
			band: gm.band || 'both',
			expire_at: int(gm.expire_at || 0)
		};
	}

	if (sub == 'guest_wifi_set') {
		let en = (args.enabled == '1' || args.enabled === true);
		let ssid = substr(trim('' + (args.ssid || '')), 0, 32);
		let psk = '' + (args.psk || '');
		let band = (args.band == '2g' || args.band == '5g') ? args.band : 'both';
		let hrs = int(args.expire_hours || 0); if (hrs < 0) hrs = 0;
		if (en && !ssid) return { ok: false, error: 'Guest SSID required' };
		if (en && psk && length(psk) < 8) return { ok: false, error: 'Guest password must be >= 8 chars (or empty for Open)' };
		let exp = (en && hrs > 0) ? (now_epoch() + hrs * 3600) : 0;
		save_json(GUEST_META, { enabled: en, ssid: ssid, psk: psk, band: band, expire_at: exp });
		let ctx = cursor();
		// Ensure isolated guest bridge/DHCP/firewall exist cleanly when enabled
		if (en) {
			if (!ctx.get('network', 'guest')) {
				ctx.set('network', 'guest', 'interface');
				ctx.set('network', 'guest', 'proto', 'static');
				ctx.set('network', 'guest', 'ipaddr', '192.168.188.1');
				ctx.set('network', 'guest', 'netmask', '255.255.255.0');
			}
			if (!ctx.get('dhcp', 'guest')) {
				ctx.set('dhcp', 'guest', 'dhcp');
				ctx.set('dhcp', 'guest', 'interface', 'guest');
				ctx.set('dhcp', 'guest', 'start', '100');
				ctx.set('dhcp', 'guest', 'limit', '100');
				ctx.set('dhcp', 'guest', 'leasetime', '2h');
			}
			ctx.set('firewall', 'jc_guest_zone', 'zone');
			ctx.set('firewall', 'jc_guest_zone', 'name', 'guest');
			ctx.set('firewall', 'jc_guest_zone', 'network', [ 'guest' ]);
			ctx.set('firewall', 'jc_guest_zone', 'input', 'REJECT');
			ctx.set('firewall', 'jc_guest_zone', 'output', 'ACCEPT');
			ctx.set('firewall', 'jc_guest_zone', 'forward', 'REJECT');
			ctx.set('firewall', 'jc_guest_fwd', 'forwarding');
			ctx.set('firewall', 'jc_guest_fwd', 'src', 'guest');
			ctx.set('firewall', 'jc_guest_fwd', 'dest', 'wan');
			ctx.set('firewall', 'jc_guest_dns', 'rule');
			ctx.set('firewall', 'jc_guest_dns', 'name', 'Allow-Guest-DNS');
			ctx.set('firewall', 'jc_guest_dns', 'src', 'guest');
			ctx.set('firewall', 'jc_guest_dns', 'dest_port', '53');
			ctx.set('firewall', 'jc_guest_dns', 'target', 'ACCEPT');
			ctx.set('firewall', 'jc_guest_dhcp', 'rule');
			ctx.set('firewall', 'jc_guest_dhcp', 'name', 'Allow-Guest-DHCP');
			ctx.set('firewall', 'jc_guest_dhcp', 'src', 'guest');
			ctx.set('firewall', 'jc_guest_dhcp', 'proto', 'udp');
			ctx.set('firewall', 'jc_guest_dhcp', 'dest_port', '67-68');
			ctx.set('firewall', 'jc_guest_dhcp', 'target', 'ACCEPT');
		}
		for (let p in [ [ 'guest_2g', 'radio0', '2g' ], [ 'guest_5g', 'radio1', '5g' ] ]) {
			let sec = p[0], dev = p[1], b = p[2];
			if (en && (band == 'both' || band == b)) {
				ctx.set('wireless', sec, 'wifi-iface');
				ctx.set('wireless', sec, 'device', dev);
				ctx.set('wireless', sec, 'mode', 'ap');
				ctx.set('wireless', sec, 'network', 'guest');
				ctx.set('wireless', sec, 'ssid', ssid);
				ctx.set('wireless', sec, 'encryption', psk ? 'psk2' : 'none');
				if (psk) ctx.set('wireless', sec, 'key', psk);
				ctx.set('wireless', sec, 'isolate', '1');
				ctx.set('wireless', sec, 'disabled', '0');
			} else if (ctx.get('wireless', sec)) {
				ctx.delete('wireless', sec);
			}
		}
		ctx.commit('network'); ctx.commit('dhcp'); ctx.commit('firewall'); ctx.commit('wireless');
		system('(sleep 1; /etc/init.d/network reload; /etc/init.d/firewall reload; /etc/init.d/dnsmasq reload; wifi reload) >/tmp/g2425g_guest.log 2>&1 &');
		log_event('wifi', en ? `Enabled isolated Guest Wi-Fi: ${ssid}` : 'Disabled Guest Wi-Fi');
		return { ok: true, message: en ? 'Guest Wi-Fi applying (isolated zone)...' : 'Guest Wi-Fi disabled.' };
	}

	if (sub == 'dns_extras_get') {
		let ctrl = load_json(CONTROLS_PATH, {});
		let db = ctrl?.dns_block || {};
		let ctx = cursor();
		let resolvers = [];
		ctx.foreach('https-dns-proxy', 'https-dns-proxy', function(s) {
			push(resolvers, { name: s['.name'], url: s.resolver_url || '' });
		});
		return {
			ok: true,
			allow_domains: db.allow_domains || [],
			safesearch: (db.safesearch === true),
			doh_installed: access('/usr/sbin/https-dns-proxy'),
			doh_resolvers: resolvers,
			dns_log_enabled: (get_settings().dns_query_log == '1' || get_settings().dns_query_log === true)
		};
	}

	if (sub == 'dns_extras_set') {
		let ctrl = load_json(CONTROLS_PATH, { devices: {}, dns_block: { categories: [], domains: [] } });
		ctrl.dns_block ??= {};
		let allows = [];
		for (let tok in split(lc('' + (args.allow_domains || '')), /[\s,;]+/)) {
			tok = replace(replace(replace(tok, /^https?:\/\//, ''), /\/.*$/, ''), /^www\./, '');
			if (match(tok, /^[a-z0-9][a-z0-9-]*\.[a-z0-9.-]*[a-z0-9]$/)) push(allows, tok);
		}
		ctrl.dns_block.allow_domains = allows;
		ctrl.dns_block.safesearch = (args.safesearch == '1' || args.safesearch === true);
		save_json(CONTROLS_PATH, ctrl);
		system('/usr/libexec/g2425g-controls apply >/dev/null 2>&1 || true');
		return { ok: true, allow_domains: allows, safesearch: ctrl.dns_block.safesearch };
	}

	if (sub == 'doh_set') {
		let url = trim('' + (args.resolver_url || ''));
		if (!match(url, /^https:\/\/[A-Za-z0-9.:\/_-]+$/)) return { ok: false, error: 'Invalid DoH resolver URL' };
		let ctx = cursor();
		let first_sec = '';
		ctx.foreach('https-dns-proxy', 'https-dns-proxy', function(s) {
			if (!first_sec) first_sec = s['.name'];
		});
		if (!first_sec) return { ok: false, error: 'No https-dns-proxy instance configured' };
		ctx.set('https-dns-proxy', first_sec, 'resolver_url', url);
		ctx.commit('https-dns-proxy');
		system('/etc/init.d/https-dns-proxy restart >/dev/null 2>&1 &');
		log_event('dns', `Updated DoH resolver to ${url}`);
		return { ok: true, message: `DoH resolver updated to ${url}` };
	}

	if (sub == 'dns_test') {
		let dom = replace(lc(trim('' + (args.domain || ''))), /[^a-z0-9.-]/g, '');
		if (!dom) return { ok: false, error: 'Invalid domain' };
		let res = cmd_out(`nslookup ${sh_quote(dom)} 127.0.0.1 2>&1`);
		let blocked = (index(res, '0.0.0.0') >= 0);
		return { ok: true, domain: dom, blocked: blocked, output: substr(res, 0, 1200) };
	}

	if (sub == 'dns_query_log') {
		let entries = [];
		if (access(DNS_LOG)) {
			for (let ln in split(cmd_out(`tail -n 60 ${sh_quote(DNS_LOG)}`), '\n')) {
				let m = match(ln, /query\[A+\]\s+(\S+)\s+from\s+(\S+)/);
				if (m) push(entries, { domain: m[1], client: m[2] });
			}
		}
		return { ok: true, enabled: (get_settings().dns_query_log == '1' || get_settings().dns_query_log === true), entries: entries };
	}

	if (sub == 'portfwd_get') {
		let ctx = cursor(), rules = [];
		ctx.foreach('firewall', 'redirect', function(s) {
			if (match(s['.name'], /^jc_pf_/)) {
				push(rules, {
					name: s.name || s['.name'],
					proto: s.proto || 'tcp',
					ext_port: int(s.src_dport || 0),
					dest_ip: s.dest_ip || '',
					int_port: int(s.dest_port || s.src_dport || 0)
				});
			}
		});
		return { ok: true, rules: rules };
	}

	if (sub == 'portfwd_set') {
		let rules = [];
		try { rules = (type(args.rules) == 'array') ? args.rules : json(args.rules || '[]'); } catch (e) { return { ok: false, error: 'Invalid rules JSON' }; }
		let ctx = cursor();
		let old = [];
		ctx.foreach('firewall', 'redirect', function(s) { if (match(s['.name'], /^jc_pf_/)) push(old, s['.name']); });
		for (let nm in old) ctx.delete('firewall', nm);
		let idx = 0;
		for (let r in rules) {
			let ep = int(r.ext_port || 0), ip = int(r.int_port || ep);
			if (ep < 1 || ep > 65535 || !is_ipv4(r.dest_ip)) continue;
			idx++;
			let sid = `jc_pf_${idx}`;
			ctx.set('firewall', sid, 'redirect');
			ctx.set('firewall', sid, 'name', substr('' + (r.name || sid), 0, 32));
			ctx.set('firewall', sid, 'src', 'wan');
			ctx.set('firewall', sid, 'dest', 'lan');
			ctx.set('firewall', sid, 'proto', (r.proto == 'udp') ? 'udp' : 'tcp');
			ctx.set('firewall', sid, 'src_dport', '' + ep);
			ctx.set('firewall', sid, 'dest_ip', r.dest_ip);
			ctx.set('firewall', sid, 'dest_port', '' + ip);
			ctx.set('firewall', sid, 'target', 'DNAT');
		}
		ctx.commit('firewall');
		system('/etc/init.d/firewall reload >/dev/null 2>&1 &');
		log_event('firewall', `Updated port forwarding (${idx} active)`);
		return { ok: true, active_count: idx };
	}

	if (sub == 'routes_hosts_get') {
		let ctx = cursor(), lines = [];
		ctx.foreach('dhcp', 'domain', function(s) {
			if (s.name && s.ip) push(lines, `${s.name} ${s.ip}`);
		});
		return { ok: true, hostnames_raw: join('\n', lines) };
	}

	if (sub == 'routes_hosts_set') {
		let ctx = cursor(), old = [];
		ctx.foreach('dhcp', 'domain', function(s) { if (match(s['.name'], /^jc_host_/)) push(old, s['.name']); });
		for (let nm in old) ctx.delete('dhcp', nm);
		let idx = 0;
		for (let ln in split('' + (args.hostnames || ''), '\n')) {
			let m = match(trim(ln), /^([A-Za-z0-9.-]+)\s+(\d+\.\d+\.\d+\.\d+)$/);
			if (m && is_ipv4(m[2])) {
				idx++;
				let sid = `jc_host_${idx}`;
				ctx.set('dhcp', sid, 'domain');
				ctx.set('dhcp', sid, 'name', m[1]);
				ctx.set('dhcp', sid, 'ip', m[2]);
			}
		}
		ctx.commit('dhcp');
		system('/etc/init.d/dnsmasq reload >/dev/null 2>&1 &');
		return { ok: true, message: `Saved ${idx} local hostname(s) & reloaded dnsmasq.` };
	}

	if (sub == 'ipv6_set') {
		let dis = (args.disable == '1' || args.disable === true);
		let ctx = cursor();
		ctx.set('dhcp', 'lan', 'ra', dis ? 'disabled' : 'server');
		ctx.set('dhcp', 'lan', 'dhcpv6', dis ? 'disabled' : 'server');
		ctx.commit('dhcp');
		system(`echo ${dis ? 1 : 0} > /proc/sys/net/ipv6/conf/all/disable_ipv6 2>/dev/null || true`);
		system('/etc/init.d/odhcpd reload >/dev/null 2>&1 || true');
		return { ok: true, ipv6_disabled: dis };
	}

	if (sub == 'wireguard_status') {
		let wg_out = trim(cmd_out('wg show 2>/dev/null'));
		let ifaces = [];
		let ctx = cursor();
		ctx.foreach('network', 'interface', function(s) {
			if (s.proto == 'wireguard') push(ifaces, s['.name']);
		});
		return { ok: true, installed: access('/usr/bin/wg'), interfaces: ifaces, wg_show: wg_out };
	}

	if (sub == 'diagnostics_bundle') {
		let gw = trim(cmd_out("ip route show default | awk '/via /{print $3; exit}'"));
		let p_gw = gw ? cmd_out(`ping -c 2 -W 1 ${sh_quote(gw)}`) : 'No default gateway';
		let p_cf = cmd_out('ping -c 2 -W 2 1.1.1.1');
		let dns_t = cmd_out('nslookup cloudflare.com 127.0.0.1');
		let mtu = 0;
		for (let sz in [ 1472, 1464, 1452, 1420, 1400, 1372, 1300 ]) {
			if (system(`ping -c 1 -W 1 -s ${sz} 1.1.1.1 >/dev/null 2>&1`) == 0) { mtu = sz + 28; break; }
		}
		let v6_ok = (system('ping6 -c 1 -W 2 2606:4700:4700::1111 >/dev/null 2>&1') == 0);
		let routes = trim(cmd_out('ip route'));
		return { ok: true, gateway: gw, ping_gw: p_gw, ping_cf: p_cf, dns: dns_t, detected_mtu: mtu, ipv6_internet: v6_ok, routes: routes };
	}

	if (sub == 'conflicts_and_security') {
		let dups = [], seen = {}, gw_mac = '';
		let gw = trim(cmd_out("ip route show default | awk '/via /{print $3; exit}'"));
		for (let ln in split(readfile('/proc/net/arp') || '', '\n')) {
			let m = match(ln, /^(\d+\.\d+\.\d+\.\d+)\s+\S+\s+\S+\s+([0-9a-fA-F:]{17})/);
			if (m && m[2] != '00:00:00:00:00:00') {
				let ip = m[1], hw = lc(m[2]);
				if (ip == gw) gw_mac = hw;
				if (seen[ip] && seen[ip] != hw) push(dups, { ip: ip, macs: [ seen[ip], hw ] });
				seen[ip] = hw;
			}
		}
		let prev_gw = trim(readfile('/tmp/g2425g_gw_mac') || '');
		let spoof = (gw_mac && prev_gw && prev_gw != gw_mac);
		if (gw_mac) writefile('/tmp/g2425g_gw_mac', gw_mac + '\n');
		let ssh_audit = [];
		for (let ln in split(cmd_out("logread | grep -i dropbear | tail -n 25"), '\n')) {
			if (trim(ln)) push(ssh_audit, ln);
		}
		return { ok: true, duplicate_ips: dups, gateway: gw, gateway_mac: gw_mac, arp_spoof_warning: spoof, ssh_audit: ssh_audit };
	}

	if (sub == 'snapshots') return { ok: true, snapshots: list_snapshots() };
	if (sub == 'snapshot_create') {
		let id = create_snapshot(args.label || 'manual');
		log_event('backup', `Created snapshot ${id}`);
		return { ok: true, id: id, snapshots: list_snapshots() };
	}
	if (sub == 'snapshot_restore') {
		let id = replace(trim('' + (args.id || '')), /[^A-Za-z0-9_-]/g, '');
		let dir = `${SNAP_DIR}/${id}`;
		if (!id || !access(`${dir}/network`)) return { ok: false, error: 'Snapshot not found' };
		create_snapshot('pre_restore');
		system(`for f in network wireless dhcp firewall system ksmbd https-dns-proxy; do [ -f ${sh_quote(dir)}/$f ] && cp -f ${sh_quote(dir)}/$f /etc/config/; done`);
		system(`for f in ${sh_quote(dir)}/g2425g_*.json; do [ -f "$f" ] && cp -f "$f" /etc/; done`);
		system('(sleep 1; /etc/init.d/firewall reload; /etc/init.d/dnsmasq restart; /etc/init.d/network reload; wifi reload) >/tmp/g2425g_restore.log 2>&1 &');
		log_event('backup', `Restored snapshot ${id}`);
		return { ok: true, message: `Restored snapshot ${id} — applying...` };
	}
	if (sub == 'rollback_arm') {
		let secs = int(args.seconds || 90);
		if (secs < 30) secs = 30; if (secs > 180) secs = 180;
		let snap = create_snapshot('pre_change');
		writefile(ROLLBACK_FILE, `EXPIRES=${now_epoch() + secs}\nSNAP=${snap}\n`);
		return { ok: true, expires_in: secs, snap: snap };
	}
	if (sub == 'rollback_confirm') {
		if (access(ROLLBACK_FILE)) unlink(ROLLBACK_FILE);
		return { ok: true, message: 'Changes kept — auto-rollback cancelled.' };
	}
	if (sub == 'rollback_revert') {
		let raw = readfile(ROLLBACK_FILE) || '';
		let sm = match(raw, /SNAP=([^\r\n]+)/);
		if (access(ROLLBACK_FILE)) unlink(ROLLBACK_FILE);
		if (sm && access(`${SNAP_DIR}/${sm[1]}/network`)) {
			let dir = `${SNAP_DIR}/${sm[1]}`;
			system(`for f in network wireless dhcp firewall system; do [ -f ${sh_quote(dir)}/$f ] && cp -f ${sh_quote(dir)}/$f /etc/config/; done`);
			system('(sleep 1; /etc/init.d/firewall reload; /etc/init.d/dnsmasq restart; /etc/init.d/network reload; wifi reload) >/tmp/g2425g_rollback.log 2>&1 &');
			return { ok: true, message: `Reverted to snapshot ${sm[1]}` };
		}
		return { ok: false, error: 'No pending rollback snapshot' };
	}

	if (sub == 'export_backup') {
		let data = { exported_at: trim(cmd_out("date -u '+%Y-%m-%dT%H:%M:%SZ'")), model: 'G-2425G-A' };
		for (let f in [ 'network', 'wireless', 'dhcp', 'firewall' ]) data[f] = readfile(`/etc/config/${f}`) || '';
		for (let jf in [ 'g2425g_aliases.json', 'g2425g_uplinks.json', 'g2425g_controls.json', 'g2425g_settings.json' ]) {
			data[jf] = readfile(`/etc/${jf}`) || '';
		}
		return { ok: true, backup: data };
	}
	if (sub == 'import_backup') {
		let parsed = null;
		try { parsed = (type(args.payload) == 'object') ? args.payload : json(args.payload || ''); } catch (e) { return { ok: false, error: 'Invalid backup JSON' }; }
		if (!parsed || !parsed.network) return { ok: false, error: 'Missing OpenWrt network config in backup JSON' };
		create_snapshot('pre_import');
		for (let f in [ 'network', 'wireless', 'dhcp', 'firewall' ]) {
			if (type(parsed[f]) == 'string' && parsed[f]) writefile(`/etc/config/${f}`, parsed[f]);
		}
		for (let jf in [ 'g2425g_aliases.json', 'g2425g_uplinks.json', 'g2425g_controls.json', 'g2425g_settings.json' ]) {
			if (type(parsed[jf]) == 'string' && parsed[jf]) writefile(`/etc/${jf}`, parsed[jf]);
		}
		system('(sleep 1; /etc/init.d/firewall reload; /etc/init.d/dnsmasq restart; /etc/init.d/network reload; wifi reload) >/tmp/g2425g_import.log 2>&1 &');
		log_event('backup', 'Imported configuration backup JSON');
		return { ok: true, message: 'Backup imported & applying (previous state saved to Snapshots).' };
	}

	if (sub == 'events_and_outages') {
		let evs = [], outs = [];
		for (let ln in split(readfile(EVENTS_FILE) || '', '\n')) {
			let m = match(ln, /^([^|]+)\|([^|]+)\|(.*)$/);
			if (m) push(evs, { ts: m[1], kind: m[2], msg: m[3] });
		}
		for (let ln in split(readfile(OUTAGES_FILE) || '', '\n')) {
			let m = match(ln, /^(\d+)\|([^|]+)\|([^|]+)\|(.*)$/);
			if (m) push(outs, { epoch: int(m[1]), ts: m[2], event: m[3], mode: m[4] });
		}
		let log_tail = cmd_out('logread | tail -n 55');
		return { ok: true, events: evs, outages: outs, mode_log: log_tail };
	}

	if (sub == 'watchlist_get') return { ok: true, items: load_json(WATCHLIST_FILE, []) };
	if (sub == 'watchlist_set') {
		let items = [];
		try { items = (type(args.items) == 'array') ? args.items : json(args.items || '[]'); } catch (e) { return { ok: false, error: 'Invalid JSON' }; }
		save_json(WATCHLIST_FILE, items);
		return { ok: true };
	}
	if (sub == 'watchlist_check') {
		let items = load_json(WATCHLIST_FILE, []), out = [];
		for (let it in items) {
			if (!is_ipv4(it.ip)) continue;
			let rtt = trim(cmd_out(`ping -c 1 -W 1 ${sh_quote(it.ip)} | awk -F'time=' 'NF>1{split($2,a," "); print a[1]; exit}'`));
			push(out, { name: it.name || it.ip, ip: it.ip, online: !!rtt, rtt_ms: rtt ? +rtt : 0 });
		}
		return { ok: true, results: out };
	}

	if (sub == 'webhook_test') {
		let url = trim('' + (args.url || get_settings().webhook_url || ''));
		if (!match(url, /^https?:\/\//)) return { ok: false, error: 'Enter a valid http(s):// webhook URL first.' };
		let rc = system(`curl -sS --max-time 5 -H 'Content-Type: application/json' -d '{"content":"[Nokia G-2425G-A] Test alert OK","text":"[Nokia G-2425G-A] Test alert OK"}' ${sh_quote(url)} >/dev/null 2>&1`);
		return { ok: (rc == 0), message: (rc == 0) ? 'Test webhook sent!' : 'Webhook request failed.' };
	}

	if (sub == 'safe_portal_reset') {
		create_snapshot('pre_portal_reset');
		save_json(CONTROLS_PATH, { devices: {}, dns_block: { categories: [], domains: [], allow_domains: [], safesearch: false } });
		save_json(SETTINGS_PATH, {});
		system('/usr/libexec/g2425g-controls apply >/dev/null 2>&1 || true');
		system('/usr/sbin/g2425g-extras-tick >/dev/null 2>&1 &');
		log_event('reset', 'Safe portal defaults reset (dropbear SSH keys preserved)');
		return { ok: true, message: 'Portal controls reset cleanly; SSH keys preserved.' };
	}

	if (sub == 'boost_set') {
		let ctrl = load_json(CONTROLS_PATH, { devices: {}, dns_block: { categories: [], domains: [] } });
		let mins = int(args.minutes || 0);
		let mac = norm_mac(args.mac || '');
		let bg = int(args.bg_down_kbps || 5000);
		if (mins <= 0 || !mac) ctrl.boost = { mac: '', until: 0, bg_down_kbps: 0 };
		else ctrl.boost = { mac: mac, until: now_epoch() + mins * 60, bg_down_kbps: bg };
		save_json(CONTROLS_PATH, ctrl);
		system('/usr/libexec/g2425g-controls apply >/dev/null 2>&1 || true');
		return { ok: true, boost: ctrl.boost };
	}

	if (sub == 'bonus_time') {
		let ctrl = load_json(CONTROLS_PATH, { devices: {}, dns_block: { categories: [], domains: [] } });
		let mac = norm_mac(args.mac || '');
		let mins = int(args.minutes || 30);
		if (!mac) return { ok: false, error: 'Invalid MAC' };
		ctrl.devices ??= {};
		ctrl.devices[mac] ??= {};
		ctrl.devices[mac].allow_until = (mins > 0) ? (now_epoch() + mins * 60) : 0;
		save_json(CONTROLS_PATH, ctrl);
		system('/usr/libexec/g2425g-controls apply >/dev/null 2>&1 || true');
		return { ok: true, mac: uc(mac), allow_until: ctrl.devices[mac].allow_until };
	}

	// ── USB Storage Hub, Native ksmbd (SMB2/SMB3) & Built-in Web File Browser ──
	if (sub == 'usb_status') {
		let devs = list_usb_block_devs();
		let smb_run = (trim(cmd_out('pidof ksmbd.mountd')) != '');
		let shares = [];
		let ctx = cursor();
		ctx.foreach('ksmbd', 'share', function(s) {
			push(shares, { name: s.name || s['.name'], path: s.path || '', read_only: (s.read_only == 'yes'), guest_ok: (s.guest_ok == 'yes') });
		});
		return {
			ok: true,
			devices: devs,
			router_ip: get_lan_ip(),
			smb_supported: access('/usr/sbin/ksmbd.mountd'),
			smb_running: smb_run,
			smb_shares: shares
		};
	}

	if (sub == 'usb_mount') {
		let dev = trim('' + (args.dev || ''));
		if (!match(dev, /^\/dev\/sd[a-z]\d+$/)) return { ok: false, error: 'Invalid block device' };
		let part = replace(dev, '/dev/', '');
		let mnt = `/mnt/${part}`;
		system(`mkdir -p ${sh_quote(mnt)}`);
		let bi = cmd_out(`block info ${sh_quote(dev)}`);
		let tm = match(bi, /TYPE="([^"]*)"/);
		let ft = tm ? lc(tm[1]) : '';
		let rc = 1;
		if (ft == 'ntfs') rc = system(`mount -t ntfs3 -o rw,iocharset=utf8 ${sh_quote(dev)} ${sh_quote(mnt)} 2>/dev/null || mount -t ntfs3 ${sh_quote(dev)} ${sh_quote(mnt)} 2>/dev/null`);
		else if (ft == 'exfat') rc = system(`mount -t exfat ${sh_quote(dev)} ${sh_quote(mnt)} 2>/dev/null`);
		else if (ft == 'vfat') rc = system(`mount -t vfat -o rw,utf8 ${sh_quote(dev)} ${sh_quote(mnt)} 2>/dev/null`);
		else rc = system(`mount ${sh_quote(dev)} ${sh_quote(mnt)} 2>/dev/null`);
		if (rc == 0) {
			log_event('usb', `Mounted ${dev} (${ft}) at ${mnt}`);
			return { ok: true, mount: mnt, message: `Mounted ${dev} at ${mnt}` };
		}
		return { ok: false, error: `Failed to mount ${dev} (type=${ft || 'unknown'})` };
	}

	if (sub == 'usb_eject') {
		let mnt = trim('' + (args.mount || ''));
		if (!is_valid_usb_mount(mnt)) return { ok: false, error: 'Invalid mount path' };
		system('sync');
		let rc = system(`umount ${sh_quote(mnt)} 2>/dev/null || umount -l ${sh_quote(mnt)} 2>/dev/null`);
		log_event('usb', `Ejected ${mnt}`);
		return { ok: (rc == 0), message: (rc == 0) ? `Safely ejected ${mnt}` : 'Drive busy' };
	}

	if (sub == 'smb_set') {
		let en = (args.enabled == '1' || args.enabled === true);
		let sname = replace(trim('' + (args.share_name || 'USB')), /[^A-Za-z0-9_-]/g, '');
		let mnt = trim('' + (args.mount || ''));
		let ro = (args.read_only == '1' || args.read_only === true) ? 'yes' : 'no';
		let guest = (args.guest_ok == '1' || args.guest_ok === true) ? 'yes' : 'no';
		if (!en) {
			system('/etc/init.d/ksmbd stop >/dev/null 2>&1 || true');
			system('/etc/init.d/ksmbd disable >/dev/null 2>&1 || true');
			log_event('usb', 'Stopped ksmbd SMB server');
			return { ok: true, smb_running: false, message: 'SMB file sharing stopped.' };
		}
		if (!is_valid_usb_mount(mnt)) return { ok: false, error: 'Mount the USB drive first before enabling SMB.' };
		let ctx = cursor();
		let old = [];
		ctx.foreach('ksmbd', 'share', function(s) { if (match(s['.name'], /^jc_share_/)) push(old, s['.name']); });
		for (let k in old) ctx.delete('ksmbd', k);
		ctx.set('ksmbd', 'jc_share_1', 'share');
		ctx.set('ksmbd', 'jc_share_1', 'name', sname || 'USB');
		ctx.set('ksmbd', 'jc_share_1', 'path', mnt);
		ctx.set('ksmbd', 'jc_share_1', 'read_only', ro);
		ctx.set('ksmbd', 'jc_share_1', 'guest_ok', guest);
		ctx.set('ksmbd', 'jc_share_1', 'create_mask', '0666');
		ctx.set('ksmbd', 'jc_share_1', 'dir_mask', '0777');
		ctx.commit('ksmbd');
		system('/etc/init.d/ksmbd enable >/dev/null 2>&1; /etc/init.d/ksmbd restart >/dev/null 2>&1');
		system('sleep 1');
		let running = (trim(cmd_out('pidof ksmbd.mountd')) != '');
		log_event('usb', `Started ksmbd SMB share \\\\${get_lan_ip()}\\${sname}`);
		return { ok: running, smb_running: running, message: running ? `SMB active at \\\\${get_lan_ip()}\\${sname}` : 'ksmbd failed to start' };
	}

	if (sub == 'usb_list') {
		let mnt = trim('' + (args.mount || ''));
		let rel = trim('' + (args.path || ''));
		if (!is_valid_usb_mount(mnt) || !is_safe_rel(rel)) return { ok: false, error: 'Invalid USB path' };
		let dir = rel ? `${mnt}/${rel}` : mnt;
		let items = [];
		for (let nm in (lsdir(dir) || [])) {
			if (!nm || nm == '.' || nm == '..' || match(nm, /\.g24part$/)) continue;
			let st = stat(`${dir}/${nm}`);
			let is_dir = (st && st.type == 'directory');
			push(items, { name: nm, is_dir: is_dir, size: is_dir ? 0 : (st ? st.size : 0), mtime: st ? st.mtime : 0 });
		}
		sort(items, (a, b) => (a.is_dir != b.is_dir) ? (a.is_dir ? -1 : 1) : (lc(a.name) < lc(b.name) ? -1 : 1));
		return { ok: true, mount: mnt, path: rel, items: items };
	}
	if (sub == 'usb_mkdir') {
		let mnt = trim('' + (args.mount || '')), rel = trim('' + (args.path || '')), nm = trim('' + (args.name || ''));
		if (!is_valid_usb_mount(mnt) || !is_safe_rel(rel) || !is_safe_name(nm)) return { ok: false, error: 'Invalid folder name' };
		let base = rel ? `${mnt}/${rel}` : mnt;
		let target = `${base}/${nm}`;
		if (access(target)) return { ok: false, error: 'Folder or file already exists' };
		let rc = system(`mkdir -p ${sh_quote(target)}`);
		system('sync');
		return { ok: (rc == 0), name: nm, error: (rc == 0) ? '' : 'Failed to create folder' };
	}
	if (sub == 'usb_rename') {
		let mnt = trim('' + (args.mount || '')), rel = trim('' + (args.path || '')), oldn = trim('' + (args.old_name || '')), newn = trim('' + (args.new_name || ''));
		if (!is_valid_usb_mount(mnt) || !is_safe_rel(rel) || !is_safe_name(oldn) || !is_safe_name(newn)) return { ok: false, error: 'Invalid name' };
		let base = rel ? `${mnt}/${rel}` : mnt;
		if (!access(`${base}/${oldn}`)) return { ok: false, error: 'Source item not found' };
		if (access(`${base}/${newn}`)) return { ok: false, error: 'Target name already exists' };
		let rc = system(`mv ${sh_quote(base + '/' + oldn)} ${sh_quote(base + '/' + newn)}`);
		system('sync');
		return { ok: (rc == 0), name: newn, error: (rc == 0) ? '' : 'Rename failed' };
	}
	if (sub == 'usb_delete') {
		let mnt = trim('' + (args.mount || '')), rel = trim('' + (args.path || '')), nm = trim('' + (args.name || ''));
		if (!is_valid_usb_mount(mnt) || !is_safe_rel(rel) || !is_safe_name(nm)) return { ok: false, error: 'Invalid target' };
		let base = rel ? `${mnt}/${rel}` : mnt;
		let target = `${base}/${nm}`;
		if (target == mnt || target == mnt + '/') return { ok: false, error: 'Cannot delete mount root' };
		if (!access(target)) return { ok: false, error: 'Item not found' };
		let rc = system(`rm -rf ${sh_quote(target)}`);
		system('sync');
		return { ok: (rc == 0), error: (rc == 0) ? '' : 'Delete failed' };
	}
	if (sub == 'usb_read') {
		let mnt = trim('' + (args.mount || '')), rel = trim('' + (args.path || ''));
		if (!is_valid_usb_mount(mnt) || !is_safe_rel(rel) || !rel) return { ok: false, error: 'Invalid file path' };
		let target = `${mnt}/${rel}`;
		let st = stat(target);
		if (!st || st.type != 'file') return { ok: false, error: 'File not found' };
		if (st.size > 2097152) return { ok: false, too_large: true, size: st.size, error: 'File larger than 2 MB — use Download stream' };
		let nm_p = split(rel, '/');
		let fname = nm_p[length(nm_p) - 1] || 'file';
		let ep = split(fname, '.');
		let ext = (length(ep) > 1) ? lc(ep[length(ep) - 1]) : '';
		let b64 = replace(cmd_out(`base64 ${sh_quote(target)} 2>/dev/null || openssl base64 -A -in ${sh_quote(target)} 2>/dev/null`), /\s+/g, '');
		if (!b64 && st.size > 0) {
			let raw_b = readfile(target);
			if (raw_b != null) b64 = b64enc(raw_b);
		}
		let is_text = (ext in ['txt','log','md','json','csv','xml','conf','ini','cfg','yaml','yml','sh','lua','uc','py','js','css','html','htm','guid','toml','env','sql','ts','go','rs','c','h']) || (st.size <= 4096 && !(ext in ['png','jpg','jpeg','gif','webp','bmp','ico','svg','pdf','mp4','m4v','webm','mkv','mov','ogv','mp3','wav','ogg','m4a','flac','aac','zip','tar','gz','xz','7z','rar','bin','iso']));
		let mime = 'application/octet-stream';
		if (ext == 'png') mime = 'image/png';
		else if (ext == 'jpg' || ext == 'jpeg') mime = 'image/jpeg';
		else if (ext == 'gif') mime = 'image/gif';
		else if (ext == 'webp') mime = 'image/webp';
		else if (ext == 'bmp') mime = 'image/bmp';
		else if (ext == 'ico') mime = 'image/x-icon';
		else if (ext == 'svg') mime = 'image/svg+xml';
		else if (ext == 'pdf') mime = 'application/pdf';
		else if (ext == 'mp4' || ext == 'm4v') mime = 'video/mp4';
		else if (ext == 'webm') mime = 'video/webm';
		else if (ext == 'ogv') mime = 'video/ogg';
		else if (ext == 'mp3') mime = 'audio/mpeg';
		else if (ext == 'wav') mime = 'audio/wav';
		else if (ext == 'ogg') mime = 'audio/ogg';
		else if (ext == 'm4a') mime = 'audio/mp4';
		else if (ext == 'flac') mime = 'audio/flac';
		else if (ext == 'aac') mime = 'audio/aac';
		else if (is_text) mime = 'text/plain; charset=utf-8';
		return { ok: true, name: fname, size: st.size, mime: mime, ext: ext, is_text: is_text, b64: b64 };
	}
	if (sub == 'usb_write') {
		let mnt = trim('' + (args.mount || '')), rel = trim('' + (args.path || ''));
		if (!is_valid_usb_mount(mnt) || !is_safe_rel(rel) || !rel) return { ok: false, error: 'Invalid file path' };
		let content = (args.content != null) ? ('' + args.content) : '';
		if (length(content) > 1048576) return { ok: false, error: 'File too large for inline editor (max 1 MB)' };
		let target = `${mnt}/${rel}`;
		let st = stat(target);
		if (st && st.type == 'symlink') return { ok: false, error: 'Symlinks disallowed' };
		if (st && st.type == 'directory') return { ok: false, error: 'Target is a directory' };
		let ok = writefile(target, content);
		system('sync');
		let nst = stat(target);
		return { ok: (ok != null && nst != null), size: nst ? nst.size : length(content), error: (ok != null) ? '' : 'Write failed' };
	}
	if (sub == 'usb_copymove') {
		let mode = (args.mode == 'cut' || args.mode == 'move') ? 'move' : 'copy';
		let mnt = trim('' + (args.mount || '')), src_rel = trim('' + (args.src || '')), dst_dir_rel = trim('' + (args.dst_dir || ''));
		if (!is_valid_usb_mount(mnt) || !is_safe_rel(src_rel) || !src_rel || !is_safe_rel(dst_dir_rel)) return { ok: false, error: 'Invalid path' };
		let src = `${mnt}/${src_rel}`;
		let dst_dir = dst_dir_rel ? `${mnt}/${dst_dir_rel}` : mnt;
		if (!access(src) || !access(dst_dir)) return { ok: false, error: 'Source or destination missing' };
		let sp = split(src_rel, '/');
		let nm = sp[length(sp) - 1] || '';
		if (!is_safe_name(nm)) return { ok: false, error: 'Invalid filename' };
		let dst = `${dst_dir}/${nm}`;
		if (dst == src && mode == 'move') return { ok: true, message: 'Already in destination folder' };
		if (dst == src && mode == 'copy') {
			let idx = 1;
			while (access(`${dst_dir}/copy${idx}_${nm}`) && idx < 50) idx++;
			dst = `${dst_dir}/copy${idx}_${nm}`;
		}
		if (index(dst_dir + '/', src + '/') == 0) return { ok: false, error: 'Cannot copy/move folder into itself' };
		let rc = (mode == 'move')
			? system(`mv ${sh_quote(src)} ${sh_quote(dst)}`)
			: system(`cp -a ${sh_quote(src)} ${sh_quote(dst)}`);
		system('sync');
		return { ok: (rc == 0), mode: mode, dest: dst, error: (rc == 0) ? '' : `${mode} failed` };
	}
	if (sub == 'fm_status') {
		let st = get_settings();
		let inst = trim(cmd_out("apk info -e luci-app-filemanager >/dev/null 2>&1 && apk list -I luci-app-filemanager 2>/dev/null | head -n1"));
		let cur_v = '';
		let vm = match(inst, /^luci-app-filemanager-([^ \t\r\n]+)/);
		if (vm) cur_v = vm[1];
		let avail = trim(cmd_out("apk search -x luci-app-filemanager 2>/dev/null | head -n1"));
		let am = match(avail, /^luci-app-filemanager-([^ \t\r\n]+)/);
		let lat_v = am ? am[1] : '';
		let has_menu = access('/usr/share/luci/menu.d/luci-app-filemanager.json');
		return {
			ok: true,
			installed: has_menu || (cur_v != ''),
			version: cur_v || (has_menu ? 'installed' : ''),
			latest: lat_v,
			update_avail: (cur_v != '' && lat_v != '' && cur_v != lat_v),
			autoupdate: (st.fm_autoupdate == '1' || st.fm_autoupdate === true),
			last_check: st.fm_last_check || '',
			url: '/cgi-bin/luci/admin/system/filemanager',
			source: 'openwrt/luci (apk)'
		};
	}
	if (sub == 'fm_update') {
		let df_kb = int(trim(cmd_out("df -k /overlay | awk 'NR==2{print $4}'")) || '0');
		if (df_kb < 512) return { ok: false, error: 'Insufficient /overlay space (< 512 KB free)' };
		let out = cmd_out("apk update >/dev/null 2>&1 && apk add --upgrade luci-app-filemanager 2>&1 && rm -rf /tmp/luci-indexcache* /tmp/luci-modulecache/*");
		let st = get_settings();
		st.fm_last_check = trim(cmd_out("date '+%Y-%m-%d %H:%M'"));
		save_json(SETTINGS_PATH, st);
		let ok = access('/usr/share/luci/menu.d/luci-app-filemanager.json');
		let inst = trim(cmd_out("apk list -I luci-app-filemanager 2>/dev/null | head -n1"));
		let vm = match(inst, /^luci-app-filemanager-([^ \t\r\n]+)/);
		log_event('usb', `File Manager update check: ${vm ? vm[1] : 'done'}`);
		return { ok: ok, version: vm ? vm[1] : '', output: substr(trim(out), 0, 320), message: ok ? (`File Manager ready (${vm ? vm[1] : 'updated'})`) : 'Update failed' };
	}

	return { ok: false, error: `Unknown extras subaction: ${sub}` };
}

const methods = {
	call: {
		args: { sub: '', payload: '' },
		call: function(req) {
			let a = req.args || {};
			let sub = trim('' + (a.sub || 'sys_health'));
			let parsed = {};
			if (a.payload) {
				if (type(a.payload) == 'object') parsed = a.payload;
				else try { parsed = json('' + a.payload); } catch (e) { parsed = {}; }
			}
			return handle_extras(sub, parsed);
		}
	}
};

return { 'luci.g2425g_extras': methods };
