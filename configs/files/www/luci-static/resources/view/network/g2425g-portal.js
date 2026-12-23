'use strict';
'require view';
'require ui';
'require rpc';
'require dom';
'require poll';
'require g2425g.extras as JCX';

var callStatus = rpc.declare({
	object: 'luci.g2425g',
	method: 'status',
	expect: {}
});

var callScan = rpc.declare({
	object: 'luci.g2425g',
	method: 'scan',
	params: [ 'band' ],
	expect: { results: [] }
});

var callApply = rpc.declare({
	object: 'luci.g2425g',
	method: 'apply',
	params: [ 'mode', 'gpon_preset', 'gpon_vlan', 'gpon_id_mode', 'gpon_sn', 'gpon_mac', 'gpon_ploam',
	          'gpon_hw_version', 'gpon_loid', 'gpon_loid_pass', 'gpon_oui', 'wan_mtu',
	          'wan_port', 'wan_proto', 'wan_ip', 'wan_gw', 'wan_dns',
	          'pppoe_user', 'pppoe_pass', 'bridge_ip_mode', 'lan_ip', 'lan_gw',
	          'lan_dns', 'rescue_ip', 'rep_band', 'rep_ssid', 'rep_bssid',
	          'rep_enc', 'rep_key', 'rep_channel',
	          'ap2_enabled', 'ap2_ssid', 'ap2_key', 'ap2_chan', 'ap2_htmode',
	          'ap5_enabled', 'ap5_ssid', 'ap5_key', 'ap5_chan', 'ap5_htmode',
	          'hostname' ],
	expect: {}
});

var callDiagnostics = rpc.declare({
	object: 'luci.g2425g',
	method: 'diagnostics',
	expect: {}
});

var callProtectSysupgrade = rpc.declare({
	object: 'luci.g2425g',
	method: 'protect_sysupgrade',
	expect: {}
});

var callReconnectWwan = rpc.declare({
	object: 'luci.g2425g',
	method: 'reconnect_wwan',
	expect: {}
});

var callCheckUpdate = rpc.declare({
	object: 'luci.g2425g',
	method: 'check_update',
	params: [ 'repo' ],
	expect: {}
});

var callOnlineUpgrade = rpc.declare({
	object: 'luci.g2425g',
	method: 'online_upgrade',
	params: [ 'url', 'expected_sha256', 'keep_settings', 'dry_run' ],
	expect: {}
});

var callUsage = rpc.declare({
	object: 'luci.g2425g',
	method: 'usage',
	params: [ 'period', 'focus_mac' ],
	expect: {}
});

var callUsageDetail = rpc.declare({
	object: 'luci.g2425g',
	method: 'usage_detail',
	params: [ 'mac', 'ip', 'period' ],
	expect: {}
});

var callUsageAction = rpc.declare({
	object: 'luci.g2425g',
	method: 'usage_action',
	params: [ 'action', 'value' ],
	expect: {}
});

var callSetDeviceControl = rpc.declare({
	object: 'luci.g2425g',
	method: 'set_device_control',
	params: [
		'mac', 'blocked_state', 'internet_state', 'pause_minutes', 'pause_until',
		'down_kbps', 'up_kbps', 'priority', 'sched_state', 'sched_start',
		'sched_end', 'sched_days', 'quota_mb', 'quota_period', 'quota_action',
		'lan_isolated_state', 'force_dns_state', 'block_quic_state', 'block_p2p_state',
		'web_only_state', 'blocked_ports', 'update_ports',
		'notes', 'update_notes', 'client_ip', 'confirm_self', 'www_exempt_state', 'speed_exempt_state'
	],
	expect: {}
});

var callSetGlobalWwwBlock = rpc.declare({
	object: 'luci.g2425g',
	method: 'set_global_www_block',
	params: [
		'enabled_state', 'scope', 'allow_cidrs', 'update_cidrs',
		'exempt_mac', 'exempt_state', 'exempt_macs', 'update_exempt'
	],
	expect: {}
});

var callSetGlobalSpeedLimit = rpc.declare({
	object: 'luci.g2425g',
	method: 'set_global_speed_limit',
	params: [
		'enabled_state', 'mode', 'scope', 'allow_cidrs', 'update_cidrs',
		'down_kbps', 'up_kbps', 'exempt_mac', 'exempt_state', 'exempt_macs', 'update_exempt'
	],
	expect: {}
});

var callKickDevice = rpc.declare({
	object: 'luci.g2425g',
	method: 'kick_device',
	params: [ 'mac' ],
	expect: {}
});

var callWolDevice = rpc.declare({
	object: 'luci.g2425g',
	method: 'wol_device',
	params: [ 'mac' ],
	expect: {}
});

var callSetDnsBlock = rpc.declare({
	object: 'luci.g2425g',
	method: 'set_dns_block',
	params: [ 'categories', 'domains' ],
	expect: {}
});

var callSetStaticLease = rpc.declare({
	object: 'luci.g2425g',
	method: 'set_static_lease',
	params: [ 'mac', 'ip', 'name', 'remove' ],
	expect: {}
});

var callBulkControl = rpc.declare({
	object: 'luci.g2425g',
	method: 'bulk_control',
	params: [ 'action', 'mac' ],
	expect: {}
});

var MODE_CARDS = [
	{ id: 'gpon', icon: '🌐', title: 'GPON Fiber WAN', badge: 'Fiber ONT', desc: 'Direct optical FTTH via GPON port (pon0)' },
	{ id: 'router', icon: '🔌', title: 'Ethernet-WAN Router', badge: 'Cable WAN', desc: 'Selectable LAN1–LAN4 WAN port + NAT for remaining ports' },
	{ id: 'ap_bridge', icon: '🔀', title: 'Wired Bridge / AP', badge: 'Zero-NAT', desc: 'All 4 LAN ports + dual-band Wi-Fi bridged to main router' },
	{ id: 'repeater_relayd', icon: '📡', title: 'Wi-Fi Repeater (L2)', badge: 'Recommended', desc: 'Same-subnet wireless extender via relayd + local APs' },
	{ id: 'repeater_wwan', icon: '🛡️', title: 'Wi-Fi Client (NAT)', badge: 'Routed', desc: 'Private subnet behind upstream Wi-Fi hotspot/router' }
];

var CSS = `

/* Cortex theme isolation & high-contrast M3 canvas (works in both Light & Dark Cortex themes) */
.jc-wrap {
  background: radial-gradient(circle at top left, rgba(14,116,144,0.18), transparent 48%), #0b1120 !important;
  padding: 20px 24px 28px 24px !important;
  border-radius: 24px !important;
  border: 1px solid rgba(148,163,184,0.20) !important;
  box-shadow: 0 12px 36px rgba(2,6,23,0.26) !important;
  color: #e2e8f0 !important;
  box-sizing: border-box !important;
}
.jc-wrap p, .jc-wrap span, .jc-wrap td, .jc-wrap th { color: inherit; }
.jc-wrap input[type="text"], .jc-wrap input[type="password"], .jc-wrap input[type="number"], .jc-wrap select {
  background: #0f172a !important;
  color: #f1f5f9 !important;
  border: 1px solid rgba(148, 163, 184, 0.34) !important;
  border-radius: 10px !important;
  padding: 7px 11px !important;
  box-shadow: none !important;
}
.jc-wrap input::placeholder { color: #64748b !important; }
.jc-wrap input:focus, .jc-wrap select:focus {
  border-color: rgba(125, 211, 252, 0.72) !important;
  outline: none !important;
  box-shadow: 0 0 0 2px rgba(56, 189, 248, 0.20) !important;
}
.jc-wrap h2, .jc-wrap h3, .jc-wrap h4, .jc-wrap label { color: #f8fafc !important; }
.jc-wrap .cbi-input-password { background: transparent !important; }
.jc-wrap .jc-modes-grid { display: grid !important; grid-template-columns: repeat(auto-fit, minmax(185px, 1fr)) !important; gap: 12px !important; align-items: stretch !important; }
.jc-wrap .jc-mode-tile { display: flex !important; flex-direction: column !important; align-items: stretch !important; justify-content: flex-start !important; width: 100% !important; height: auto !important; min-height: 112px !important; box-sizing: border-box !important; white-space: normal !important; text-align: left !important; line-height: 1.35 !important; color: #e2e8f0 !important; background: #141d2e !important; }
.jc-wrap .jc-mode-tile.active { background: rgba(14, 116, 144, 0.36) !important; border-color: #7dd3fc !important; }
.jc-wrap .jc-mode-top { display: flex !important; flex-direction: row !important; justify-content: space-between !important; align-items: center !important; width: 100% !important; margin-bottom: 8px !important; }
.jc-wrap .jc-mode-name { color: #f8fafc !important; width: 100% !important; }
.jc-wrap .jc-mode-desc { color: #cbd5e1 !important; width: 100% !important; }
.jc-wrap .jc-hero { background: linear-gradient(135deg, rgba(14,116,144,0.34), rgba(16,185,129,0.20)), #111827 !important; color: #f8fafc !important; }
.jc-wrap .jc-card { background: #111827 !important; color: #e2e8f0 !important; }
.jc-wrap .jc-m3-panel, .jc-wrap .jc-kpi, .jc-wrap .jc-chart-box { background: #141d2e !important; color: #e2e8f0 !important; }
.jc-wrap .jc-nav-tabs { background: #141d2e !important; }
.jc-wrap .jc-tab-btn, .jc-wrap .jc-m3-btn, .jc-wrap .jc-m3-chip, .jc-wrap .jc-seg-btn, .jc-wrap .jc-port-btn, .jc-wrap .jc-copy-btn, .jc-wrap .jc-apply-btn { box-shadow: none; font-family: inherit; width: auto !important; }
.jc-wrap .jc-m3-select { width: auto !important; min-width: 135px !important; max-width: 260px !important; }
.jc-wrap .jc-m3-input { width: auto !important; min-width: 180px !important; }
.jc-wrap #jc_u_focus_sel, .jc-wrap select[id*="focus"] { min-width: 240px !important; max-width: 340px !important; }

:root {
  --m3-surface-1: rgba(17, 24, 39, 0.72);
  --m3-surface-2: rgba(25, 34, 54, 0.78);
  --m3-surface-3: rgba(34, 46, 72, 0.85);
  --m3-outline: rgba(168, 199, 250, 0.16);
  --m3-outline-strong: rgba(125, 211, 252, 0.45);
  --m3-primary: #7dd3fc;
  --m3-primary-container: rgba(14, 116, 144, 0.34);
  --m3-secondary-container: rgba(20, 83, 45, 0.38);
  --m3-tertiary: #d8b4fe;
  --m3-tertiary-container: rgba(88, 28, 135, 0.34);
  --m3-on-surface: #e2e8f0;
  --m3-on-surface-muted: #94a3b8;
}
.jc-wrap { max-width: 1160px; margin: 0 auto; font-family: 'Segoe UI', Roboto, system-ui, -apple-system, sans-serif; color: var(--m3-on-surface); }
.jc-nav-tabs { display: flex; flex-wrap: wrap; gap: 10px; margin-bottom: 16px; padding: 8px 10px; border-radius: 20px; background: var(--m3-surface-2); border: 1px solid var(--m3-outline); align-items: center; justify-content: space-between; box-shadow: 0 4px 20px rgba(2,6,23,0.28); }
.jc-nav-group { display: flex; flex-wrap: wrap; gap: 8px; }
.jc-tab-btn { padding: 10px 18px; border-radius: 14px; border: 1px solid transparent; background: transparent; color: var(--m3-on-surface-muted); font-size: 13.5px; font-weight: 600; cursor: pointer; display: inline-flex; align-items: center; gap: 8px; transition: all .18s cubic-bezier(.2,0,0,1); }
.jc-tab-btn:hover { background: rgba(125,211,252,0.10); color: #f8fafc; }
.jc-tab-btn.active { background: var(--m3-primary-container); border-color: var(--m3-outline-strong); color: #e0f2fe; box-shadow: 0 2px 10px rgba(14,165,233,0.20); }
.jc-hero { padding: 18px 22px; border-radius: 20px; margin-bottom: 16px; background: linear-gradient(135deg, rgba(14,116,144,0.22), rgba(16,185,129,0.14)); border: 1px solid rgba(125,211,252,0.28); box-shadow: 0 6px 24px rgba(2,6,23,0.24); }
.jc-hero-top { display: flex; flex-wrap: wrap; justify-content: space-between; align-items: center; gap: 10px; margin-bottom: 12px; }
.jc-hero-title { font-size: 18px; font-weight: 700; margin: 0; display: flex; align-items: center; gap: 8px; }
.jc-pill { display: inline-flex; align-items: center; gap: 6px; padding: 5px 12px; border-radius: 999px; font-size: 12px; font-weight: 600; background: var(--m3-surface-3); border: 1px solid var(--m3-outline); color: #e2e8f0; }
.jc-pill.ok { background: var(--m3-secondary-container); border-color: rgba(74,222,128,0.45); color: #bbf7d0; }
.jc-pill.warn { background: rgba(180,83,9,0.30); border-color: rgba(251,191,36,0.5); color: #fde68a; }
.jc-pill.err { background: rgba(153,27,27,0.34); border-color: rgba(248,113,113,0.55); color: #fecaca; }
.jc-pill.blue { background: var(--m3-primary-container); border-color: var(--m3-outline-strong); color: #bae6fd; }
.jc-pill.violet { background: var(--m3-tertiary-container); border-color: rgba(192,132,252,0.45); color: #e9d5ff; }
@keyframes jc-pulse { 0%, 100% { opacity: 1; } 50% { opacity: 0.25; } }
.jc-led-dot { width: 9px; height: 9px; border-radius: 50%; display: inline-block; background: #64748b; flex-shrink: 0; }
.jc-led-dot.green { background: #22c55e; box-shadow: 0 0 8px #22c55e; }
.jc-led-dot.red { background: #ef4444; box-shadow: 0 0 8px #ef4444; }
.jc-led-dot.red_blink { background: #ef4444; box-shadow: 0 0 8px #ef4444; animation: jc-pulse 1.1s infinite; }
.jc-led-dot.blue_blink { background: #38bdf8; box-shadow: 0 0 8px #38bdf8; animation: jc-pulse 0.7s infinite; }
.jc-ports { display: flex; flex-wrap: wrap; gap: 8px; margin-bottom: 10px; }
.jc-port { padding: 6px 12px; border-radius: 10px; font-size: 12px; font-weight: 600; display: inline-flex; align-items: center; gap: 6px; border: 1px solid var(--m3-outline); background: var(--m3-surface-2); color: #cbd5e1; }
.jc-port.up { border-color: rgba(74,222,128,0.5); background: var(--m3-secondary-container); color: #bbf7d0; }
.jc-dot { width: 8px; height: 8px; border-radius: 50%; background: #64748b; display: inline-block; flex-shrink: 0; }
.jc-port.up .jc-dot { background: #22c55e; box-shadow: 0 0 6px #22c55e; }
.jc-urls { display: flex; flex-wrap: wrap; gap: 12px; font-size: 12.5px; align-items: center; opacity: 0.95; }
.jc-copy-btn { border: 1px solid var(--m3-outline); background: var(--m3-surface-3); color: #e2e8f0; border-radius: 8px; padding: 3px 9px; font-size: 11px; cursor: pointer; margin-left: 5px; }
.jc-copy-btn:hover { background: var(--m3-primary-container); }
.jc-card { border-radius: 18px; padding: 18px 20px; margin-bottom: 16px; border: 1px solid var(--m3-outline); background: var(--m3-surface-1); box-shadow: 0 4px 16px rgba(2,6,23,0.18); }
.jc-card h3 { margin: 0 0 12px 0; font-size: 15.5px; font-weight: 700; display: flex; align-items: center; justify-content: space-between; gap: 8px; flex-wrap: wrap; }
.jc-modes-grid { display: grid; grid-template-columns: repeat(auto-fit, minmax(185px, 1fr)); gap: 10px; }
.jc-mode-tile { text-align: left; padding: 14px; border-radius: 16px; cursor: pointer; border: 1.5px solid var(--m3-outline); background: var(--m3-surface-2); transition: all .16s cubic-bezier(.2,0,0,1); color: inherit; word-break: normal; overflow-wrap: break-word; white-space: normal; }
.jc-mode-tile:hover { border-color: var(--m3-primary); transform: translateY(-1px); }
.jc-mode-tile.active { border-color: var(--m3-primary); background: var(--m3-primary-container); box-shadow: 0 0 0 2px rgba(125,211,252,0.20); }
.jc-mode-top { display: flex; justify-content: space-between; align-items: center; margin-bottom: 6px; gap: 6px; }
.jc-mode-tag { font-size: 10.5px; font-weight: 700; text-transform: uppercase; padding: 3px 8px; border-radius: 8px; background: var(--m3-primary-container); color: #bae6fd; white-space: nowrap; }
.jc-mode-name { font-size: 14px; font-weight: 700; margin-bottom: 4px; word-break: normal; overflow-wrap: break-word; }
.jc-mode-desc { font-size: 11.5px; opacity: 0.78; line-height: 1.4; word-break: normal; overflow-wrap: break-word; white-space: normal; }
.jc-upd-box { margin-top: 10px; padding: 14px 16px; border-radius: 14px; border: 1px solid var(--m3-outline); background: var(--m3-surface-2); font-size: 12.5px; line-height: 1.45; }
.jc-upd-notes { max-height: 140px; overflow-y: auto; margin: 8px 0; padding: 8px 10px; border-radius: 10px; background: rgba(2,6,23,0.55); font-family: monospace; font-size: 11.5px; white-space: pre-wrap; opacity: 0.9; }
.jc-port-picker { display: flex; flex-wrap: wrap; gap: 8px; }
.jc-port-btn { padding: 8px 14px; border-radius: 12px; border: 1.5px solid var(--m3-outline); background: var(--m3-surface-2); color: inherit; cursor: pointer; font-weight: 600; font-size: 12.5px; }
.jc-port-btn.active { border-color: var(--m3-primary); background: var(--m3-primary-container); color: #fff; }
.jc-scan-table { width: 100%; border-collapse: collapse; margin-top: 10px; max-height: 230px; overflow-y: auto; display: block; border: 1px solid var(--m3-outline); border-radius: 14px; }
.jc-scan-row { display: flex; align-items: center; justify-content: space-between; gap: 10px; padding: 9px 14px; border-bottom: 1px solid var(--m3-outline); cursor: pointer; font-size: 12.5px; }
.jc-scan-row:hover { background: rgba(125,211,252,0.10); }
.jc-scan-row.selected { background: var(--m3-primary-container); border-left: 3px solid var(--m3-primary); }
.jc-apply-bar { display: flex; justify-content: flex-end; gap: 10px; margin-top: 14px; }
.jc-apply-btn { padding: 11px 26px; border-radius: 999px; font-size: 14px; font-weight: 700; border: none; background: linear-gradient(135deg, #0284c7, #059669); color: #fff; cursor: pointer; box-shadow: 0 4px 14px rgba(14,165,233,0.28); }
.jc-apply-btn:disabled { opacity: 0.55; cursor: wait; }

/* Material 3 Controls, Chips, Segmented Buttons & Analytics Cards */
.jc-m3-panel { padding: 16px 18px; border-radius: 20px; margin-bottom: 16px; border: 1px solid var(--m3-outline); background: var(--m3-surface-2); display: flex; flex-direction: column; gap: 12px; }
.jc-m3-row { display: flex; flex-wrap: wrap; gap: 10px; align-items: center; justify-content: space-between; }
.jc-m3-grp { display: flex; flex-wrap: wrap; gap: 8px; align-items: center; }
.jc-ctrl-lbl { font-size: 11px; text-transform: uppercase; letter-spacing: .06em; color: var(--m3-on-surface-muted); font-weight: 700; margin-right: 2px; }
.jc-seg { display: inline-flex; border-radius: 999px; border: 1px solid var(--m3-outline); background: rgba(11,15,23,0.55); overflow: hidden; }
.jc-seg-btn { padding: 6px 12px; border: none; border-right: 1px solid var(--m3-outline); background: transparent; color: var(--m3-on-surface-muted); font-size: 12px; font-weight: 600; cursor: pointer; transition: all .15s ease; white-space: nowrap; }
.jc-seg-btn:last-child { border-right: none; }
.jc-seg-btn:hover { background: rgba(125,211,252,0.10); color: #f8fafc; }
.jc-seg-btn.active { background: var(--m3-primary-container); color: #e0f2fe; }
.jc-m3-chip { height: 32px; padding: 0 12px; border-radius: 10px; border: 1px solid var(--m3-outline); background: var(--m3-surface-1); color: #cbd5e1; font-size: 12px; font-weight: 600; display: inline-flex; align-items: center; gap: 6px; cursor: pointer; transition: all .15s cubic-bezier(.2,0,0,1); white-space: nowrap; }
.jc-m3-chip:hover { background: rgba(125,211,252,0.12); border-color: var(--m3-outline-strong); }
.jc-m3-chip.active { background: var(--m3-primary-container); border-color: var(--m3-primary); color: #e0f2fe; }
.jc-m3-select, .jc-m3-input { height: 34px; padding: 0 12px; border-radius: 10px; border: 1px solid var(--m3-outline); background: rgba(11,15,23,0.65); color: #f1f5f9; font-size: 12.5px; outline: none; }
.jc-m3-select:focus, .jc-m3-input:focus { border-color: var(--m3-primary); box-shadow: 0 0 0 2px rgba(125,211,252,0.18); }
.jc-m3-btn { height: 34px; padding: 0 14px; border-radius: 999px; border: 1px solid var(--m3-outline); background: var(--m3-surface-3); color: #e2e8f0; font-size: 12px; font-weight: 600; cursor: pointer; display: inline-flex; align-items: center; gap: 6px; transition: all .15s ease; white-space: nowrap; }
.jc-m3-btn:hover { background: rgba(125,211,252,0.18); border-color: var(--m3-outline-strong); }
.jc-m3-btn.tonal { background: var(--m3-primary-container); border-color: var(--m3-outline-strong); color: #e0f2fe; }
.jc-m3-btn.filled { background: linear-gradient(135deg, #0284c7, #0d9488); border-color: transparent; color: #fff; }
.jc-m3-btn.danger { background: rgba(153,27,27,0.34); border-color: rgba(248,113,113,0.45); color: #fecaca; }
.jc-focus-banner { padding: 16px 20px; border-radius: 20px; margin-bottom: 16px; background: linear-gradient(135deg, rgba(14,116,144,0.28), rgba(88,28,135,0.20)); border: 1.5px solid var(--m3-outline-strong); display: flex; flex-wrap: wrap; justify-content: space-between; align-items: center; gap: 12px; }
.jc-kpi-grid { display: grid; grid-template-columns: repeat(auto-fit, minmax(225px, 1fr)); gap: 12px; margin-bottom: 16px; }
.jc-kpi { padding: 16px 18px; border-radius: 18px; border: 1px solid var(--m3-outline); background: var(--m3-surface-2); display: flex; flex-direction: column; justify-content: space-between; gap: 6px; }
.jc-kpi-title { font-size: 11px; text-transform: uppercase; letter-spacing: .06em; color: var(--m3-on-surface-muted); font-weight: 700; display: flex; justify-content: space-between; align-items: center; }
.jc-kpi-val { font-size: 24px; font-weight: 800; letter-spacing: -0.02em; color: #f8fafc; line-height: 1.15; }
.jc-kpi-sub { font-size: 12px; color: var(--m3-on-surface-muted); display: flex; flex-wrap: wrap; gap: 10px; }
.jc-chart-box { padding: 16px 18px; border-radius: 18px; border: 1px solid var(--m3-outline); background: var(--m3-surface-2); margin-bottom: 16px; position: relative; }
.jc-tbl-wrap { width: 100%; overflow-x: auto; }
.jc-tbl { width: 100%; border-collapse: collapse; font-size: 12.5px; }
.jc-tbl th { text-align: left; padding: 10px 10px; border-bottom: 1px solid var(--m3-outline); font-size: 11px; text-transform: uppercase; letter-spacing: .05em; color: var(--m3-on-surface-muted); white-space: nowrap; }
.jc-tbl td { padding: 10px 10px; border-bottom: 1px solid rgba(168,199,250,0.08); vertical-align: middle; }
.jc-tbl tr:hover td { background: rgba(125,211,252,0.06); }
.jc-tbl tr.focused-row td { background: rgba(14,116,144,0.22); }
.jc-bar-bg { height: 6px; border-radius: 999px; background: rgba(148,163,184,0.18); overflow: hidden; margin-top: 5px; min-width: 78px; }
.jc-bar-fill { height: 100%; border-radius: 999px; background: linear-gradient(90deg, #38bdf8, #34d399); transition: width .25s ease; }
.jc-bar-fill.warn { background: linear-gradient(90deg, #f59e0b, #fbbf24); }
.jc-bar-fill.over { background: linear-gradient(90deg, #ef4444, #f43f5e); }
.jc-rate-dl { color: #38bdf8; font-weight: 700; font-family: ui-monospace, Menlo, Consolas, monospace; }
.jc-rate-ul { color: #d8b4fe; font-weight: 700; font-family: ui-monospace, Menlo, Consolas, monospace; }
.jc-app-chip { display: inline-block; padding: 2px 7px; border-radius: 7px; font-size: 10.5px; font-weight: 600; background: var(--m3-primary-container); border: 1px solid rgba(125,211,252,0.28); margin: 1px 4px 1px 0; white-space: nowrap; color: #e0f2fe; cursor: pointer; }
.jc-app-chip:hover { border-color: var(--m3-primary); }
.jc-proto-grid { display: grid; grid-template-columns: repeat(auto-fit, minmax(220px, 1fr)); gap: 10px; }
.jc-proto-card { padding: 12px 14px; border-radius: 14px; border: 1px solid var(--m3-outline); background: var(--m3-surface-2); }
.jc-mono { font-family: ui-monospace, SFMono-Regular, Menlo, Consolas, monospace; }
.jc-empty-box { text-align: center; padding: 28px 16px; border-radius: 14px; background: rgba(11,15,23,0.35); border: 1px dashed var(--m3-outline); }
.jc-m3-grid2 { display: grid; grid-template-columns: repeat(auto-fit, minmax(260px, 1fr)); gap: 14px; }
.jc-m3-field { display: flex; flex-direction: column; gap: 6px; margin-bottom: 12px; }
.jc-m3-field-lbl { font-size: 12px; font-weight: 700; color: #e2e8f0; display: flex; align-items: center; justify-content: space-between; gap: 8px; }
.jc-m3-field-hint { font-size: 11.5px; color: var(--m3-on-surface-muted); line-height: 1.38; }
.jc-m3-subcard { padding: 16px; border-radius: 16px; border: 1px solid var(--m3-outline); background: var(--m3-surface-2); }
.jc-m3-subcard-hdr { display: flex; align-items: center; justify-content: space-between; gap: 10px; margin-bottom: 12px; padding-bottom: 10px; border-bottom: 1px solid rgba(168,199,250,0.10); }
.jc-m3-switch { position: relative; display: inline-flex; align-items: center; cursor: pointer; gap: 9px; font-size: 12.5px; font-weight: 600; user-select: none; color: #e2e8f0; }
.jc-m3-switch input[type="checkbox"] { position: absolute !important; opacity: 0 !important; width: 0 !important; height: 0 !important; margin: 0 !important; pointer-events: none !important; }
.jc-m3-track { width: 42px !important; height: 23px !important; border-radius: 999px !important; background: rgba(71,85,105,0.58) !important; border: 1.5px solid rgba(148,163,184,0.48) !important; position: relative !important; transition: background .18s ease, border-color .18s ease !important; flex-shrink: 0 !important; box-shadow: inset 0 1px 2px rgba(0,0,0,0.35) !important; }
.jc-m3-thumb { position: absolute !important; top: 3px !important; left: 3px !important; width: 14px !important; height: 14px !important; border-radius: 50% !important; background: #cbd5e1 !important; transition: transform .18s cubic-bezier(.2,0,0,1), background .18s ease, width .18s ease, height .18s ease !important; }
.jc-m3-switch input[type="checkbox"]:checked + .jc-m3-track { background: #0284c7 !important; border-color: #7dd3fc !important; box-shadow: 0 0 10px rgba(56,189,248,0.35) !important; }
.jc-m3-switch input[type="checkbox"]:checked + .jc-m3-track .jc-m3-thumb { transform: translateX(19px) !important; width: 16px !important; height: 16px !important; top: 2px !important; background: #ffffff !important; }
.jc-m3-switch.danger-sw input[type="checkbox"]:checked + .jc-m3-track { background: #dc2626 !important; border-color: #fca5a5 !important; box-shadow: 0 0 10px rgba(239,68,68,0.38) !important; }
.jc-m3-switch.warn-sw input[type="checkbox"]:checked + .jc-m3-track { background: #d97706 !important; border-color: #fcd34d !important; box-shadow: 0 0 10px rgba(245,158,11,0.34) !important; }
.jc-sw-pill { margin-left: auto; font-size: 9.5px; font-weight: 800; letter-spacing: .04em; padding: 1px 6px; border-radius: 999px; border: 1px solid rgba(148,163,184,0.32); background: rgba(51,65,85,0.55); color: #94a3b8; }
.jc-sw-pill.on { background: rgba(14,165,233,0.24); border-color: rgba(56,189,248,0.55); color: #bae6fd; }
.jc-sw-pill.on.danger { background: rgba(239,68,68,0.26); border-color: rgba(248,113,113,0.55); color: #fecaca; }
.jc-sw-pill.on.warn { background: rgba(245,158,11,0.24); border-color: rgba(251,191,36,0.55); color: #fde68a; }
.jc-m3-dock { position: sticky; bottom: 10px; z-index: 20; display: flex; flex-wrap: wrap; align-items: center; justify-content: space-between; gap: 12px; padding: 14px 18px; border-radius: 20px; background: rgba(17,24,39,0.92); backdrop-filter: blur(10px); border: 1px solid var(--m3-outline-strong); box-shadow: 0 10px 30px rgba(2,6,23,0.48); margin-bottom: 16px; }

/* Collapsible sections & Material 3 Administrator Device Controls */
.jc-sec-hdr { display: flex; align-items: center; justify-content: space-between; gap: 10px; flex-wrap: wrap; cursor: pointer; user-select: none; }
.jc-sec-hdr-left { display: inline-flex; align-items: center; gap: 9px; flex-wrap: wrap; }
.jc-sec-chev { display: inline-flex; align-items: center; justify-content: center; width: 24px; height: 24px; border-radius: 8px; background: rgba(148,163,184,0.14); border: 1px solid var(--m3-outline); font-size: 11px; color: #cbd5e1; transition: transform .18s ease, background .15s ease; }
.jc-sec-chev:hover { background: rgba(125,211,252,0.18); border-color: var(--m3-outline-strong); }
.jc-sec-body { margin-top: 12px; }
.jc-sec-body.collapsed { display: none !important; }
.jc-tbl tr.jc-row-blocked td { background: rgba(127,29,29,0.18); }
.jc-tbl tr.jc-row-paused td { background: rgba(120,53,15,0.16); }
.jc-cbadge { display: inline-flex; align-items: center; gap: 4px; padding: 1px 7px; border-radius: 999px; font-size: 10px; font-weight: 700; letter-spacing: .02em; border: 1px solid transparent; white-space: nowrap; }
.jc-cbadge.blocked { background: rgba(239,68,68,0.22); border-color: rgba(248,113,113,0.52); color: #fecaca; }
.jc-cbadge.paused { background: rgba(245,158,11,0.20); border-color: rgba(251,191,36,0.48); color: #fde68a; }
.jc-cbadge.limit { background: rgba(14,165,233,0.20); border-color: rgba(56,189,248,0.46); color: #bae6fd; }
.jc-cbadge.prio-hi { background: rgba(16,185,129,0.20); border-color: rgba(52,211,153,0.46); color: #a7f3d0; }
.jc-cbadge.prio-lo { background: rgba(148,163,184,0.18); border-color: rgba(148,163,184,0.38); color: #cbd5e1; }
.jc-cbadge.sched { background: rgba(139,92,246,0.20); border-color: rgba(167,139,250,0.46); color: #ddd6fe; }
.jc-cbadge.static { background: rgba(6,182,212,0.18); border-color: rgba(34,211,238,0.42); color: #a5f3fc; }
.jc-cbadge.quota { background: rgba(236,72,153,0.18); border-color: rgba(244,114,182,0.42); color: #fbcfe8; }
@keyframes jcDrawerIn { from { opacity: 0; transform: translateY(-6px); } to { opacity: 1; transform: translateY(0); } }
.jc-ctrl-drawer-row td { padding: 0 !important; border-bottom: 1px solid var(--m3-outline) !important; background: rgba(7,12,24,0.94) !important; }
.jc-ctrl-drawer { padding: 18px 20px 20px 20px; border-left: 3px solid #38bdf8; animation: jcDrawerIn .18s cubic-bezier(.2,0,0,1); }
.jc-ctrl-top { display: flex; flex-wrap: wrap; align-items: center; justify-content: space-between; gap: 10px; margin-bottom: 12px; padding-bottom: 10px; border-bottom: 1px solid rgba(148,163,184,0.16); }
.jc-ctrl-profiles { display: flex; flex-wrap: wrap; align-items: center; gap: 7px; margin-bottom: 14px; padding: 9px 12px; border-radius: 12px; background: rgba(15,23,42,0.72); border: 1px solid rgba(148,163,184,0.18); }
.jc-ctrl-grid { display: grid; grid-template-columns: repeat(auto-fit, minmax(360px, 1fr)); gap: 14px; }
@media (max-width: 820px) { .jc-ctrl-grid { grid-template-columns: 1fr; } }
.jc-ctrl-box { padding: 15px 16px; border-radius: 16px; background: rgba(15,23,42,0.90); border: 1px solid rgba(148,163,184,0.22); display: flex; flex-direction: column; gap: 11px; transition: border-color .15s ease; }
.jc-ctrl-box:hover { border-color: rgba(125,211,252,0.38); }
.jc-ctrl-box h4 { margin: 0 0 2px 0; font-size: 13px; font-weight: 700; color: #f8fafc; display: flex; align-items: center; justify-content: space-between; gap: 6px; padding-bottom: 8px; border-bottom: 1px solid rgba(148,163,184,0.12); }
.jc-ctrl-row { display: flex; flex-wrap: wrap; align-items: center; gap: 8px; }
.jc-ctrl-row.nowrap { flex-wrap: nowrap; }
.jc-ctrl-range { -webkit-appearance: none; appearance: none; flex: 1; min-width: 90px; height: 6px; border-radius: 999px; background: rgba(100,116,139,0.40); outline: none; cursor: pointer; }
.jc-ctrl-range::-webkit-slider-thumb { -webkit-appearance: none; appearance: none; width: 16px; height: 16px; border-radius: 50%; background: #38bdf8; border: 2px solid #fff; cursor: pointer; box-shadow: 0 0 6px rgba(56,189,248,0.55); }
.jc-seg-sm { display: inline-flex; padding: 2px; border-radius: 10px; background: rgba(2,6,23,0.60); border: 1px solid rgba(148,163,184,0.24); gap: 2px; }
.jc-seg-sm button { height: 24px; padding: 0 9px; border-radius: 8px; border: 0; background: transparent; color: #94a3b8; font-size: 11px; font-weight: 700; cursor: pointer; }
.jc-seg-sm button.active { background: #0284c7; color: #ffffff; }
.jc-preset-chip { height: 25px; padding: 0 9px; border-radius: 999px; border: 1px solid rgba(148,163,184,0.34); background: rgba(30,41,59,0.78); color: #cbd5e1; font-size: 11px; font-weight: 600; cursor: pointer; transition: all .14s ease; }
.jc-preset-chip:hover { border-color: #7dd3fc; color: #f0f9ff; background: rgba(14,116,144,0.28); }
.jc-preset-chip.active { background: rgba(14,116,144,0.52); border-color: #38bdf8; color: #e0f2fe; }
.jc-day-chip { min-width: 38px; height: 28px; border-radius: 8px; border: 1px solid rgba(148,163,184,0.30); background: rgba(30,41,59,0.70); color: #94a3b8; font-size: 11px; font-weight: 700; cursor: pointer; padding: 0 6px; }
.jc-day-chip.active { background: #0284c7; border-color: #7dd3fc; color: #fff; }
.jc-cbadge.iso { background: rgba(20,184,166,0.20); border-color: rgba(45,212,191,0.48); color: #99f6e4; }
.jc-cbadge.flt { background: rgba(249,115,22,0.20); border-color: rgba(251,146,60,0.48); color: #fed7aa; }
.jc-cbadge.drop { background: rgba(244,63,94,0.20); border-color: rgba(251,113,133,0.45); color: #fecdd3; }
.jc-nowrap { white-space: nowrap !important; }
.jc-dirty-pill { background: rgba(245,158,11,0.22); border: 1px solid rgba(251,191,36,0.55); color: #fde68a; border-radius: 999px; padding: 2px 9px; font-size: 10.5px; font-weight: 700; }
.jc-ctrl-foot { display: flex; flex-wrap: wrap; align-items: center; justify-content: space-between; gap: 10px; margin-top: 16px; padding-top: 13px; border-top: 1px solid rgba(148,163,184,0.16); }
.jc-ctrl-sumbar { display: flex; flex-wrap: wrap; gap: 8px; align-items: center; margin-bottom: 12px; padding: 10px 14px; border-radius: 14px; background: rgba(15,23,42,0.72); border: 1px solid rgba(148,163,184,0.20); }
.jc-wrap input[type="time"] { background: #0f172a !important; color: #f1f5f9 !important; border: 1px solid rgba(148,163,184,0.34) !important; border-radius: 10px !important; padding: 6px 10px !important; font-size: 12.5px !important; }
.jc-wrap textarea { background: #0f172a !important; color: #f1f5f9 !important; border: 1px solid rgba(148,163,184,0.34) !important; border-radius: 10px !important; padding: 8px 10px !important; font-size: 12px !important; font-family: ui-monospace, Menlo, Consolas, monospace !important; resize: vertical; }

/* Anti-scroll-jump & smooth Material 3 polish for both tabs */
.jc-wrap { overflow-anchor: none !important; }
.jc-wrap .jc-nav-tabs { position: sticky !important; top: 8px !important; z-index: 30 !important; background: rgba(15,23,42,0.88) !important; backdrop-filter: blur(14px) !important; -webkit-backdrop-filter: blur(14px) !important; border: 1px solid rgba(148,163,184,0.26) !important; box-shadow: 0 8px 26px rgba(2,6,23,0.42) !important; }
.jc-tab-btn { position: relative; transition: background .16s ease, border-color .16s ease, color .16s ease, transform .10s ease !important; }
.jc-tab-btn:active, .jc-m3-btn:active, .jc-m3-chip:active, .jc-seg-btn:active, .jc-preset-chip:active, .jc-day-chip:active, .jc-port-btn:active { transform: scale(0.965) !important; }
.jc-tab-btn.active { background: linear-gradient(135deg, rgba(14,116,144,0.52), rgba(2,132,199,0.34)) !important; border-color: rgba(125,211,252,0.68) !important; box-shadow: 0 0 14px rgba(56,189,248,0.24), inset 0 1px 0 rgba(255,255,255,0.12) !important; }
.jc-card, .jc-chart-box, .jc-kpi, .jc-m3-panel, .jc-mode-tile { transition: border-color .18s ease, box-shadow .18s ease, transform .16s ease !important; }
.jc-card:hover, .jc-chart-box:hover, .jc-kpi:hover { border-color: rgba(125,211,252,0.30) !important; }
.jc-mode-tile:hover { transform: translateY(-2px); border-color: rgba(125,211,252,0.48) !important; box-shadow: 0 8px 20px rgba(2,6,23,0.35) !important; }
.jc-mode-tile.active { box-shadow: 0 0 18px rgba(56,189,248,0.24), inset 0 1px 0 rgba(186,230,253,0.22) !important; }
.jc-toast-host { position: fixed; right: 22px; bottom: 22px; z-index: 99999; display: flex; flex-direction: column; gap: 8px; pointer-events: none; max-width: min(400px, calc(100vw - 32px)); }
@keyframes jcToastIn { from { opacity: 0; transform: translateY(14px) scale(0.96); } to { opacity: 1; transform: translateY(0) scale(1); } }
.jc-toast { pointer-events: auto; cursor: pointer; padding: 11px 16px; border-radius: 14px; font-size: 13px; font-weight: 600; line-height: 1.38; color: #f0f9ff; background: rgba(15,23,42,0.96); border: 1px solid rgba(56,189,248,0.55); box-shadow: 0 12px 32px rgba(2,6,23,0.58); backdrop-filter: blur(12px); animation: jcToastIn .18s cubic-bezier(.2,0,0,1); transition: opacity .18s ease, transform .18s ease; font-family: 'Segoe UI', Roboto, system-ui, sans-serif; }
.jc-toast.warn { border-color: rgba(251,191,36,0.65); color: #fef3c7; background: rgba(69,26,3,0.95); }
.jc-toast.err { border-color: rgba(248,113,113,0.68); color: #fee2e2; background: rgba(69,10,10,0.95); }
.jc-toast.out { opacity: 0; transform: translateY(8px) scale(0.97); }
.jc-scrolltop-btn { position: fixed; left: 22px; bottom: 22px; z-index: 9990; height: 36px; padding: 0 14px; border-radius: 999px; border: 1px solid rgba(125,211,252,0.48); background: rgba(15,23,42,0.92); color: #e0f2fe; font-size: 12px; font-weight: 700; cursor: pointer; box-shadow: 0 8px 24px rgba(2,6,23,0.50); backdrop-filter: blur(10px); opacity: 0; pointer-events: none; transform: translateY(8px); transition: opacity .18s ease, transform .18s ease, border-color .15s ease; }
.jc-scrolltop-btn.show { opacity: 1; pointer-events: auto; transform: translateY(0); }
.jc-scrolltop-btn:hover { border-color: #7dd3fc; background: rgba(14,116,144,0.88); }
`;

function fmtKbps(kbps) {
	kbps = Number(kbps) || 0;
	if (kbps <= 0) return 'Unlimited';
	if (kbps >= 1000) {
		var m = kbps / 1000;
		return (m === Math.floor(m) ? m.toFixed(0) : m.toFixed(1)) + ' Mbps';
	}
	return kbps + ' Kbps';
}

function fmtPauseLeft(sec) {
	sec = Number(sec) || 0;
	if (sec <= 0) return '';
	if (sec < 60) return sec + 's';
	var mins = Math.ceil(sec / 60);
	if (mins < 60) return mins + 'm';
	var h = Math.floor(mins / 60);
	var rm = mins % 60;
	return h + 'h' + (rm ? (' ' + rm + 'm') : '');
}


function jcToast(msg, kind) {
	var host = document.getElementById('jc_toast_host');
	if (!host) {
		host = document.createElement('div');
		host.id = 'jc_toast_host';
		host.className = 'jc-toast-host';
		document.body.appendChild(host);
	}
	var k = (kind === 'danger' || kind === 'error') ? 'err' : (kind === 'warning' || kind === 'warn' ? 'warn' : 'info');
	var icon = (k === 'err') ? '⚠ ' : (k === 'warn' ? '⚡ ' : '✓ ');
	var el = document.createElement('div');
	el.className = 'jc-toast ' + k;
	el.textContent = icon + String(msg || '');
	el.title = 'Click to dismiss';
	var remove = function() {
		if (!el.parentNode) return;
		el.classList.add('out');
		setTimeout(function() { if (el.parentNode) el.parentNode.removeChild(el); }, 200);
	};
	el.addEventListener('click', remove);
	host.appendChild(el);
	while (host.children.length > 4) host.removeChild(host.firstChild);
	setTimeout(remove, k === 'err' ? 5200 : 3400);
}

function swapPreserveScroll(el, nodes) {
	if (!el) return;
	var prevY = window.pageYOffset || document.documentElement.scrollTop || 0;
	var prevX = window.pageXOffset || document.documentElement.scrollLeft || 0;
	var prevH = el.offsetHeight || 0;
	if (prevH > 0) el.style.minHeight = prevH + 'px';
	var frag = document.createDocumentFragment();
	var list = Array.isArray(nodes) ? nodes : (nodes != null ? [ nodes ] : []);
	list.forEach(function(n) {
		if (n == null || n === false) return;
		if (typeof n === 'string' || typeof n === 'number') frag.appendChild(document.createTextNode(String(n)));
		else if (n.nodeType) frag.appendChild(n);
	});
	if (typeof el.replaceChildren === 'function') {
		el.replaceChildren(frag);
	} else {
		while (el.firstChild) el.removeChild(el.firstChild);
		el.appendChild(frag);
	}
	var curY = window.pageYOffset || document.documentElement.scrollTop || 0;
	if (Math.abs(curY - prevY) > 1) {
		try { window.scrollTo({ top: prevY, left: prevX, behavior: 'instant' }); }
		catch (e) { window.scrollTo(prevX, prevY); }
	}
	var release = function() {
		el.style.minHeight = '';
		var afterY = window.pageYOffset || document.documentElement.scrollTop || 0;
		if (Math.abs(afterY - prevY) > 2 && prevY > 0) {
			var maxY = Math.max(0, document.documentElement.scrollHeight - window.innerHeight);
			var target = Math.min(prevY, maxY);
			try { window.scrollTo({ top: target, left: prevX, behavior: 'instant' }); }
			catch (e) { window.scrollTo(prevX, target); }
		}
	};
	if (typeof requestAnimationFrame === 'function') requestAnimationFrame(release);
	else setTimeout(release, 16);
}

function fmtBytes(b) {
	b = Number(b) || 0;
	if (b < 0) b = 0;
	if (b < 1024) return b + ' B';
	if (b < 1048576) return (b / 1024).toFixed(1) + ' KB';
	if (b < 1073741824) return (b / 1048576).toFixed(2) + ' MB';
	return (b / 1073741824).toFixed(2) + ' GB';
}

function fmtRate(bps) {
	bps = Number(bps) || 0;
	if (bps <= 0) return '0 B/s';
	if (bps < 1024) return Math.round(bps) + ' B/s';
	if (bps < 1048576) return (bps / 1024).toFixed(1) + ' KB/s';
	return (bps / 1048576).toFixed(2) + ' MB/s';
}

function fmtMbps(bps) {
	var mbps = ((Number(bps) || 0) * 8) / 1000000;
	if (mbps < 0.01) return '0.00 Mbps';
	if (mbps < 10) return mbps.toFixed(2) + ' Mbps';
	return mbps.toFixed(1) + ' Mbps';
}

function fmtDuration(sec) {
	sec = Number(sec) || 0;
	var d = Math.floor(sec / 86400);
	var h = Math.floor((sec % 86400) / 3600);
	var m = Math.floor((sec % 3600) / 60);
	if (d > 0) return d + 'd ' + h + 'h ' + m + 'm';
	if (h > 0) return h + 'h ' + m + 'm';
	return m + 'm ' + (sec % 60) + 's';
}

function mkOpt(val, label, isSel) {
	var a = { value: val };
	if (isSel) a.selected = 'selected';
	return E('option', a, [ label ]);
}

function mkCheck(attrs, isChecked) {
	var a = Object.assign({}, attrs);
	if (isChecked) a.checked = 'checked';
	return E('input', a);
}

function syncSelectOptions(selEl, items, desiredVal) {
	if (!selEl) return;
	var sig = items.map(function(it) { return it.v; }).join('|');
	if (selEl._jcSig !== sig) {
		var nodes = items.map(function(it) {
			return mkOpt(it.v, it.t, it.v === desiredVal);
		});
		dom.content(selEl, nodes);
		selEl._jcSig = sig;
	} else {
		for (var i = 0; i < items.length && i < selEl.options.length; i++) {
			if (selEl.options[i].textContent !== items[i].t) {
				selEl.options[i].textContent = items[i].t;
			}
		}
	}
	if (selEl.value !== desiredVal && items.some(function(it) { return it.v === desiredVal; })) {
		selEl.value = desiredVal;
	}
}

return view.extend({
	scannedNetworks: [],
	selectedMode: 'router',
	selectedWanPort: 'lan4',
	selectedScanIdx: -1,
	scanFilter: 'all',
	scanQuery: '',
	useSavedProfileKey: false,
	lastDiag: null,
	diagRunning: false,
	savedUplinks: [],

	activeTab: 'modes',
	usageData: null,
	usagePollSec: 2,
	usagePollCounter: 0,
	usageScope: 'auto',
	usagePeriod: '',
	usageFilter: 'all',
	usagePortFilter: 'all',
	usageAppFilter: 'all',
	usageMinBytes: 0,
	usageSort: 'total',
	usageSearch: '',
	flowSearch: '',
	focusMac: '',
	showSelfDevices: false,
	peakRxBps: 0,
	peakTxBps: 0,
	rateHistory: [],
	deviceRateHistory: {},
	baseline: null,
	quotasMb: {},
	expandedCtrlMac: '',
	ctrlDrafts: {},
	collapsedSections: {},

	load: function() {
		var openUsage = (window.location.pathname.indexOf('usage') >= 0) ||
			(window.location.search.indexOf('tab=usage') >= 0);
		this.activeTab = openUsage ? 'usage' : 'modes';
		try {
			var b = localStorage.getItem('g2425g_usage_baseline_' + window.location.host);
			if (b) this.baseline = JSON.parse(b);
			var q = localStorage.getItem('g2425g_usage_quotas_' + window.location.host);
			if (q) this.quotasMb = JSON.parse(q) || {};
			var fm = localStorage.getItem('g2425g_focus_mac_' + window.location.host);
			if (fm) this.focusMac = fm;
			var cs = localStorage.getItem('g2425g_collapsed_secs_' + window.location.host);
			if (cs) this.collapsedSections = JSON.parse(cs) || {};
		} catch (e) {}
		return Promise.all([
			callStatus(),
			openUsage ? callUsage('', this.focusMac || '') : Promise.resolve(null)
		]);
	},

	val: function(id) {
		var el = document.getElementById('jc_' + id);
		return el ? el.value : '';
	},

	checked: function(id) {
		var el = document.getElementById('jc_' + id);
		return el ? !!el.checked : false;
	},

	makeInput: function(id, value, placeholder, isPass) {
		var self = this;
		var inp = E('input', {
			id: 'jc_' + id,
			type: isPass ? 'password' : 'text',
			class: 'jc-m3-input',
			style: 'width: 100%; max-width: 380px;',
			value: value || '',
			placeholder: placeholder || '',
			input: function() {
				if (id === 'rep_key') {
					self.useSavedProfileKey = false;
					var kh = document.getElementById('jc_rep_key_hint');
					if (kh) kh.textContent = 'Leave blank only if Open wireless network (or keeping active SSID password).';
				}
				self.updateApplyPreview();
			}
		});
		if (!isPass) return inp;

		var btn = E('button', {
			type: 'button',
			class: 'jc-m3-btn',
			style: 'height:34px; padding:0 12px; flex-shrink:0;',
			click: function() {
				var shown = inp.type === 'text';
				inp.type = shown ? 'password' : 'text';
				btn.textContent = shown ? 'Show' : 'Hide';
			}
		}, [ 'Show' ]);

		return E('span', { style: 'display:inline-flex; align-items:center; gap:6px; width:100%; max-width:440px;' }, [ inp, btn ]);
	},

	makeRow: function(label, control, hint, extraId) {
		var descAttrs = { class: 'jc-m3-field-hint' };
		if (extraId) descAttrs.id = extraId;
		return E('div', { class: 'jc-m3-field' }, [
			E('div', { class: 'jc-m3-field-lbl' }, [ label ]),
			control,
			hint ? E('div', descAttrs, [ hint ]) : E([])
		]);
	},

	makeSwitchRow: function(id, label, checkedBool, onChg) {
		var inp = mkCheck({
			id: 'jc_' + id,
			type: 'checkbox',
			change: function(ev) { if (onChg) onChg(!!ev.target.checked); }
		}, checkedBool);
		return E('label', { class: 'jc-m3-switch' }, [
			inp,
			E('span', { class: 'jc-m3-track' }, [ E('span', { class: 'jc-m3-thumb' }) ]),
			E('span', {}, [ label ])
		]);
	},

	runPingDiagnostics: function() {
		var self = this;
		if (this.diagRunning) return;
		this.diagRunning = true;
		var oldBox = document.getElementById('jc_status_box');
		if (oldBox && this.lastStatus) swapPreserveScroll(oldBox, this.renderStatusBarInner(this.lastStatus));
		return callDiagnostics().then(function(res) {
			self.lastDiag = res || {};
			self.diagRunning = false;
			var box = document.getElementById('jc_status_box');
			if (box && self.lastStatus) swapPreserveScroll(box, self.renderStatusBarInner(self.lastStatus));
		}).catch(function(err) {
			self.diagRunning = false;
			jcToast('Diagnostics error: ' + err.message, 'warning');
			var box = document.getElementById('jc_status_box');
			if (box && self.lastStatus) swapPreserveScroll(box, self.renderStatusBarInner(self.lastStatus));
		});
	},

	makeCopyChip: function(url) {
		return E('span', { style: 'display:inline-flex; align-items:center;' }, [
			E('a', { href: url, target: '_blank', style: 'color:#7dd3fc; font-weight:600;' }, [ url ]),
			E('button', {
				type: 'button',
				class: 'jc-copy-btn',
				click: function(ev) {
					var b = ev.currentTarget;
					if (navigator.clipboard && navigator.clipboard.writeText) {
						navigator.clipboard.writeText(url);
					}
					b.textContent = 'Copied!';
					setTimeout(function() { b.textContent = 'Copy'; }, 1200);
				}
			}, [ 'Copy' ])
		]);
	},

	renderStatusBarInner: function(st) {
		var self = this;
		this.lastStatus = st;
		var modeMeta = MODE_CARDS.find(function(c) { return c.id === st.mode; }) || { title: st.mode, icon: '⚙️' };

		var portEls = (st.ports || []).map(function(p) {
			return E('div', { class: 'jc-port' + (p.up ? ' up' : '') }, [
				E('span', { class: 'jc-dot' }),
				E('span', {}, [ p.name.toUpperCase() + (p.up ? (' ' + (p.speed || 'UP')) : ' —') ])
			]);
		});

		if (st.has_xpon) {
			var xUp = !!st.xpon_carrier && !st.xpon_los;
			portEls.push(E('div', { class: 'jc-port' + (xUp ? ' up' : '') }, [
				E('span', { class: 'jc-dot' }),
				E('span', {}, [ 'GPON: ' + (xUp ? 'O5 UP' : (st.xpon_los ? 'No Fiber (LOS)' : (st.xpon_state || 'Init'))) + (st.gpon_rx_power_dbm != null ? ' (' + st.gpon_rx_power_dbm + ' dBm)' : '') ])
			]));
		}

		var uplinkText = 'Waiting for link';
		var uplinkOk = false;
		if (st.mode === 'gpon') {
			uplinkOk = !!st.wan_live_up;
			uplinkText = 'pon0.' + (st.gpon_vlan || '1015') + ' (' + (st.wan_proto || 'dhcp').toUpperCase() + ') — ' +
				(uplinkOk ? ('Online: ' + (st.wan_live_ip || 'Connected')) : 'Waiting for OLT / DHCP');
		} else if (st.mode === 'router') {
			uplinkOk = !!st.wan_live_up;
			uplinkText = (st.wan_port || '').toUpperCase() + ' (' + (st.wan_proto || 'dhcp').toUpperCase() + ') — ' +
				(uplinkOk ? ('Online: ' + (st.wan_live_ip || 'Connected')) : 'No Ethernet WAN IP yet');
		} else if (st.mode === 'repeater_relayd' || st.mode === 'repeater_wwan') {
			uplinkOk = !!st.wwan_live_up;
			uplinkText = (st.rep_ssid || '?') + ' [' + (st.rep_band || '5g').toUpperCase() + '] — ' +
				(uplinkOk ? ('Connected: ' + (st.wwan_live_ip || 'Up') + (st.wwan_signal != null ? ' (' + st.wwan_signal + ' dBm)' : '')) : 'Connecting...') +
				(st.mode === 'repeater_relayd' ? (st.relayd_running ? ' • relayd Active' : ' • relayd Starting') : '');
		} else {
			uplinkOk = (st.led_state === 'online');
			uplinkText = 'Wired L2 Bridge (' + (st.lan_live_ip || (st.lan_ip || '').split('/')[0]) + ') — ' +
				(uplinkOk ? 'Internet Online' : (st.led_state === 'no_internet' ? 'Gateway Up, No Internet' : 'No Uplink'));
		}

		var ledCol = st.led_color || (uplinkOk ? 'green' : 'red');
		var ledCls = (ledCol === 'green') ? 'ok' : ((ledCol === 'blue_blink') ? 'blue' : 'err');
		var ledTitle = (ledCol === 'green') ? 'LED: Green (Online)'
			: (ledCol === 'red_blink') ? 'LED: Blinking Red (No Internet)'
			: (ledCol === 'blue_blink') ? 'LED: Blinking Blue (Connecting)'
			: (ledCol === 'off') ? 'LED: Off'
			: 'LED: Solid Red (Disconnected)';
		var ledLabel = st.led_reason ? (ledTitle + ' — ' + st.led_reason) : ledTitle;

		var mgmtIp = st.lan_live_ip || (st.lan_ip || '192.168.1.1').split('/')[0];
		var mgmtUrl = window.location.protocol + '//' + mgmtIp + '/';
		var rescueUrl = (st.rescue_ip && (st.mode === 'ap_bridge' || st.mode === 'repeater_relayd'))
			? ('http://' + st.rescue_ip.split('/')[0] + '/') : null;
		var hostUrl = window.location.protocol + '//' + (st.hostname || 'OpenWrt') + '.lan/';

		return [
			E('div', { class: 'jc-hero-top' }, [
				E('div', { class: 'jc-hero-title' }, [
					E('span', {}, [ modeMeta.icon ]),
					E('span', {}, [ 'Active Mode: ' + modeMeta.title ])
				]),
				E('div', { style: 'display:flex; flex-wrap:wrap; gap:6px; align-items:center;' }, [
					E('span', { class: 'jc-pill ' + ledCls, title: ledLabel }, [
						E('span', { class: 'jc-led-dot ' + ledCol }),
						E('span', {}, [ ledLabel ])
					]),
					E('span', { class: 'jc-pill ' + (uplinkOk ? 'ok' : 'warn') }, [ uplinkText ])
				])
			]),
			E('div', { class: 'jc-ports' }, portEls),
			E('div', { class: 'jc-ports', style: 'margin-bottom:8px;' }, [
				E('span', { class: 'jc-pill ' + (st.ap2_enabled && st.ap2_chan ? 'ok' : 'warn') }, [
					'2.4G Wi-Fi: ' + (st.ap2_enabled ? ('Ch ' + (st.ap2_chan || 'Auto') + ' • ' + (st.ap2_clients || 0) + ' clients') : 'Off')
				]),
				E('span', { class: 'jc-pill ' + (st.ap5_enabled && st.ap5_chan ? 'ok' : 'warn') }, [
					'5G Wi-Fi: ' + (st.ap5_enabled ? ('Ch ' + (st.ap5_chan || 'Sync') + ' • ' + (st.ap5_clients || 0) + ' clients') : 'Off')
				]),
				E('span', { class: 'jc-pill blue' }, [
					'FW: ' + (st.cortex_release || st.fw_rev || st.fw_desc || 'OpenWrt') + (st.kernel ? (' • Linux ' + st.kernel) : '')
				]),
				E('span', { class: 'jc-pill ' + (st.sysupgrade_protected ? 'ok' : 'warn') }, [
					st.sysupgrade_protected ? 'Upgrades: Fixes Protected' : 'Upgrades: Unprotected'
				])
			]),
			(st.led_map && Object.keys(st.led_map).length) ? E('div', { class: 'jc-ports', style: 'margin-bottom:8px;' }, (function() {
				var lm = st.led_map;
				var fmt = function(v) {
					if (!v || v === 'off') return 'Off';
					if (v === 'on') return 'Solid';
					if (v === 'slow') return 'Slow Blink';
					if (v === 'fast') return 'Fast Blink';
					if (v.indexOf('blink:') === 0) return 'Pulse ' + v.slice(6).replace(':', '/') + 'ms';
					return v;
				};
				var mk = function(lbl, g, r) {
					var activeR = r && r !== 'off';
					var activeG = g && g !== 'off';
					var col = activeR ? (r === 'on' ? 'red' : 'red_blink') : (activeG ? 'green' : '');
					var txt = activeR ? ('Red ' + fmt(r)) : (activeG ? ('Green ' + fmt(g)) : 'Off');
					return E('span', { class: 'jc-pill', style: 'font-size:11px;padding:3px 9px;' }, [
						E('span', { class: 'jc-led-dot ' + col }),
						E('span', {}, [ lbl + ': ' + txt ])
					]);
				};
				return [
					mk('PWR', lm['green:power'], lm['red:power']),
					mk('INET', lm['green:wan-online'], ''),
					mk('LINK', lm['green:pon'], ''),
					mk('AUTH', lm['green:auth'], ''),
					mk('WPS', lm['green:wps'], lm['red:wps']),
					mk('VOIP', lm['green:voip'], ''),
					mk('TEL1', lm['green:tel-1'], ''),
					mk('USB', lm['green:usb'], '')
				];
			})()) : E([]),
			E('div', { class: 'jc-urls', style: 'justify-content:space-between;' }, [
				E('div', { style: 'display:flex; flex-wrap:wrap; gap:12px; align-items:center;' }, [
					E('span', {}, [ 'Portal: ', this.makeCopyChip(mgmtUrl) ]),
					rescueUrl ? E('span', {}, [ 'Rescue IP: ', this.makeCopyChip(rescueUrl) ]) : E([]),
					E('span', {}, [ 'Local Host: ', this.makeCopyChip(hostUrl) ])
				]),
				E('div', { style: 'display:flex; flex-wrap:wrap; gap:6px; align-items:center;' }, [
					this.lastDiag ? E('span', { class: 'jc-pill ' + (this.lastDiag.gw_ms != null ? 'ok' : 'warn') }, [
						'GW' + (this.lastDiag.default_gw ? (' (' + this.lastDiag.default_gw + ')') : '') + ': ' + (this.lastDiag.gw_ms != null ? (this.lastDiag.gw_ms.toFixed(1) + ' ms') : 'Unreachable')
					]) : E([]),
					this.lastDiag ? E('span', { class: 'jc-pill ' + (this.lastDiag.inet_ms != null ? 'ok' : 'err') }, [
						'Internet (1.1.1.1): ' + (this.lastDiag.inet_ms != null ? (this.lastDiag.inet_ms.toFixed(1) + ' ms') : 'Offline')
					]) : E([]),
					this.lastDiag ? E('span', { class: 'jc-pill ' + (this.lastDiag.dns_ok ? 'ok' : 'err') }, [
						'DNS: ' + (this.lastDiag.dns_ok ? 'Resolving OK' : 'Failed')
					]) : E([]),
					E('button', {
						type: 'button',
						class: 'jc-m3-btn tonal',
						style: 'height:28px; padding:0 12px; font-size:11.5px;',
						disabled: this.diagRunning ? 'disabled' : null,
						click: function() { self.runPingDiagnostics(); }
					}, [ this.diagRunning ? 'Testing Ping & DNS...' : '⚡ Ping & DNS Check' ])
				])
			])
		];
	},

	renderStatusBar: function(st) {
		return E('div', { id: 'jc_status_box', class: 'jc-hero' }, this.renderStatusBarInner(st));
	},

	switchTab: function(tabName) {
		this.activeTab = tabName;
		var tabs = [ 'modes', 'usage', 'wifi', 'security', 'system' ];
		tabs.forEach(function(t) {
			var b = document.getElementById('jc_tab_' + t);
			var p = document.getElementById('jc_pane_' + t);
			if (b) b.classList.toggle('active', t === tabName);
			if (p) p.style.display = (t === tabName) ? '' : 'none';
		});
		if (tabName === 'usage') {
			this.refreshUsageNow();
		} else if (JCX && typeof JCX.onTab === 'function') {
			JCX.onTab(tabName);
		}
		setTimeout(function() { if (JCX && JCX.enhanceCards) JCX.enhanceCards(tabName); }, 30);
	},

	selectMode: function(modeId) {
		this.selectedMode = modeId;
		var curMode = this.currentMode || '';
		var tiles = document.querySelectorAll('.jc-mode-tile');
		tiles.forEach(function(t) {
			var tm = t.getAttribute('data-mode');
			var isSel = tm === modeId;
			var isRunning = tm === curMode;
			t.classList.toggle('active', isSel);
			var chk = t.querySelector('.jc-mode-chk');
			if (chk) {
				if (isRunning) {
					chk.className = 'jc-mode-chk jc-pill ok';
					chk.textContent = '✓ Active';
					chk.style.display = '';
				} else if (isSel) {
					chk.className = 'jc-mode-chk jc-pill warn';
					chk.textContent = '● Selected (not applied)';
					chk.style.display = '';
				} else {
					chk.style.display = 'none';
				}
			}
		});
		this.updateVisibility();
		this.updateApplyPreview();
	},

	selectWanPort: function(portName) {
		this.selectedWanPort = portName;
		var btns = document.querySelectorAll('.jc-port-btn');
		btns.forEach(function(b) {
			b.classList.toggle('active', b.getAttribute('data-port') === portName);
		});
		this.updateApplyPreview();
	},

	updateApplyPreview: function() {
		var el = document.getElementById('jc_apply_summary');
		if (!el) return;
		var mMeta = MODE_CARDS.find(function(c) { return c.id === this.selectedMode; }, this) || { title: this.selectedMode };
		var curMeta = MODE_CARDS.find(function(c) { return c.id === this.currentMode; }, this) || { title: this.currentMode || '' };
		var prefix = (this.currentMode && this.selectedMode !== this.currentMode)
			? ('Pending change: ' + curMeta.title + ' → ' + mMeta.title)
			: mMeta.title;
		var ip = (this.val('lan_ip') || '192.168.1.1').split('/')[0];
		if (this.selectedMode === 'ap_bridge' && this.val('bridge_ip_mode') === 'dhcp') ip = 'DHCP + Rescue';
		var a2 = this.checked('ap2_enabled') ? ('2.4G: ' + (this.val('ap2_ssid') || 'On')) : '2.4G: Off';
		var a5 = this.checked('ap5_enabled') ? ('5G: ' + (this.val('ap5_ssid') || 'On')) : '5G: Off';
		var extra = '';
		if (this.selectedMode === 'router') extra = ' • WAN: ' + (this.selectedWanPort || '').toUpperCase();
		else if (this.selectedMode === 'repeater_relayd' || this.selectedMode === 'repeater_wwan') {
			extra = ' • Uplink: ' + (this.val('rep_ssid') || 'Not set') + ' (' + (this.val('rep_band') || '5g').toUpperCase() + ')';
		}
		el.textContent = prefix + extra + ' • Portal: ' + ip + ' • ' + a2 + ' • ' + a5;
	},

	updateVisibility: function() {
		var m = this.selectedMode;
		var setVis = function(id, cond) {
			var el = document.getElementById(id);
			if (el) el.style.display = cond ? '' : 'none';
		};
		setVis('jc_sec_gpon', m === 'gpon');
		setVis('jc_sec_router', m === 'router');
		setVis('jc_sec_bridge', m === 'ap_bridge');
		setVis('jc_sec_repeater', m === 'repeater_relayd' || m === 'repeater_wwan');

		var gp = this.val('gpon_preset');
		var gpr = this.val('gpon_proto');
		setVis('jc_gpon_custom_rows', m === 'gpon' && gp === 'custom');
		setVis('jc_gpon_pppoe_rows', m === 'gpon' && (gp === 'airtel' || gp === 'bsnl' || (gp === 'custom' && gpr === 'pppoe')));
		setVis('jc_gpon_static_rows', m === 'gpon' && gp === 'custom' && gpr === 'static');
		setVis('jc_gpon_clone_rows', m === 'gpon' && this.val('gpon_id_mode') === 'clone');

		var wp = this.val('wan_proto');
		setVis('jc_wan_static_rows', m === 'router' && wp === 'static');
		setVis('jc_wan_pppoe_rows', m === 'router' && wp === 'pppoe');

		var bm = this.val('bridge_ip_mode');
		setVis('jc_bridge_static_rows', !(m === 'ap_bridge' && bm === 'dhcp'));
		setVis('jc_bridge_extra_rows', m === 'ap_bridge' && bm === 'static');
		setVis('jc_rescue_row', m === 'ap_bridge' || m === 'repeater_relayd');

		var repBand = this.val('rep_band');
		var isRep = (m === 'repeater_relayd' || m === 'repeater_wwan');
		setVis('jc_ap2_sync_note', isRep && repBand === '2g');
		setVis('jc_ap5_sync_note', isRep && repBand !== '2g');
		this.updateApplyPreview();
	},

	renderSavedUplinks: function() {
		var self = this;
		var box = document.getElementById('jc_saved_uplinks');
		if (!box) return;
		var list = this.savedUplinks || [];
		if (!list.length) {
			swapPreserveScroll(box, [ E('span', { style: 'font-size:12px; opacity:0.65;' }, [ 'No saved Wi-Fi uplink profiles yet — applying a Repeater network saves it automatically.' ]) ]);
			return;
		}
		var chips = list.map(function(p) {
			return E('div', { style: 'display:inline-flex; align-items:center; gap:2px;' }, [
				E('button', {
					type: 'button',
					class: 'jc-m3-chip',
					title: 'Load saved Wi-Fi profile: ' + p.ssid,
					click: function() {
						document.getElementById('jc_rep_band').value = p.band || '5g';
						document.getElementById('jc_rep_ssid').value = p.ssid || '';
						document.getElementById('jc_rep_enc').value = p.enc || 'psk2';
						document.getElementById('jc_rep_channel').value = p.channel || 'auto';
						document.getElementById('jc_rep_bssid').value = p.bssid || '';
						document.getElementById('jc_rep_key').value = '';
						self.useSavedProfileKey = !!p.has_key;
						var kh = document.getElementById('jc_rep_key_hint');
						if (kh) kh.textContent = p.has_key ? 'Using stored password for "' + p.ssid + '" (type new password only to replace).' : 'Open network (no password needed).';
						self.updateVisibility();
						jcToast('Loaded saved Wi-Fi profile "' + p.ssid + '" (' + (p.band || '5g').toUpperCase() + '). Click Apply to switch.', 'info');
					}
				}, [
					E('span', { class: 'jc-mode-tag' }, [ (p.band || '5g').toUpperCase() ]),
					E('span', {}, [ p.ssid ]),
					p.has_key ? E('span', { style: 'color:#86efac; font-size:11px;' }, [ '🔑' ]) : E([])
				]),
				E('button', {
					type: 'button',
					class: 'jc-copy-btn',
					style: 'margin-left:0; padding:4px 7px;',
					title: 'Delete saved profile',
					click: function() {
						callUsageAction('delete_uplink', p.id).then(function() {
							self.savedUplinks = (self.savedUplinks || []).filter(function(x) { return x.id !== p.id; });
							self.renderSavedUplinks();
						});
					}
				}, [ '✕' ])
			]);
		});
		swapPreserveScroll(box, chips);
	},

	renderScanResults: function() {
		var self = this;
		var box = document.getElementById('jc_scan_box');
		if (!box) return;
		var q = (this.scanQuery || '').toLowerCase().trim();
		var filtered = this.scannedNetworks.filter(function(n) {
			if (self.scanFilter !== 'all' && n.band !== self.scanFilter) return false;
			if (q && (n.ssid || '').toLowerCase().indexOf(q) < 0 && String(n.channel || '').indexOf(q) < 0) return false;
			return true;
		});
		if (!filtered.length) {
			swapPreserveScroll(box, [ E('div', { style: 'padding:14px; opacity:0.78; font-size:12.5px;' }, [
				this.scannedNetworks.length ? 'No scanned networks match that filter.' : 'Click "Scan 5G & 2.4G Wi-Fi" above to list nearby routers & hotspots.'
			]) ]);
			return;
		}
		var rows = filtered.map(function(net) {
			var origIdx = self.scannedNetworks.indexOf(net);
			var sigBars = net.signal >= -55 ? '▂▄▆█' : (net.signal >= -70 ? '▂▄▆_' : (net.signal >= -82 ? '▂▄__' : '▂___'));
			var sigColor = net.signal >= -65 ? '#4ade80' : (net.signal >= -80 ? '#fbbf24' : '#f87171');
			return E('div', {
				class: 'jc-scan-row' + (self.selectedScanIdx === origIdx ? ' selected' : ''),
				click: function() {
					self.selectedScanIdx = origIdx;
					document.getElementById('jc_rep_band').value = net.band;
					document.getElementById('jc_rep_ssid').value = net.ssid;
					document.getElementById('jc_rep_bssid').value = '';
					document.getElementById('jc_rep_enc').value = net.encryption || 'psk2';
					document.getElementById('jc_rep_channel').value = 'auto';
					self.useSavedProfileKey = (self.savedUplinks || []).some(function(p) { return p.ssid === net.ssid && p.band === net.band && p.has_key; });
					var kh = document.getElementById('jc_rep_key_hint');
					if (kh) kh.textContent = self.useSavedProfileKey ? 'Matched saved password for "' + net.ssid + '" (type new password only to replace).' : 'Enter upstream Wi-Fi password for "' + net.ssid + '".';
					self.renderScanResults();
					self.updateVisibility();
				}
			}, [
				E('div', { style: 'display:flex; align-items:center; gap:8px; min-width:0;' }, [
					E('span', { class: 'jc-mode-tag' }, [ net.band.toUpperCase() ]),
					E('strong', { style: 'overflow:hidden; text-overflow:ellipsis; white-space:nowrap;' }, [ net.ssid ]),
					E('span', { style: 'opacity:0.65; font-size:11px;' }, [ 'Ch ' + net.channel ])
				]),
				E('div', { style: 'display:flex; align-items:center; gap:10px; flex-shrink:0;' }, [
					E('span', { style: 'opacity:0.8; font-size:11px;' }, [ (net.encryption || 'none').toUpperCase() ]),
					E('span', { style: 'font-family:monospace; font-weight:700; color:' + sigColor }, [ sigBars + ' ' + net.signal + ' dBm' ])
				])
			]);
		});
		swapPreserveScroll(box, rows);
	},

	handleScan: function(ev) {
		var self = this;
		var btn = ev.currentTarget;
		btn.disabled = true;
		btn.textContent = 'Scanning 5G & 2.4G...';

		return callScan('all').then(function(res) {
			var list = Array.isArray(res) ? res : (res && res.results ? res.results : []);
			self.scannedNetworks = list;
			self.selectedScanIdx = -1;
			self.renderScanResults();
			jcToast('Discovered ' + list.length + ' Wi-Fi networks across 5 GHz & 2.4 GHz.', 'info');
		}).catch(function(err) {
			jcToast('Wi-Fi scan error: ' + err.message, 'danger');
		}).finally(function() {
			btn.disabled = false;
			btn.textContent = '🔍 Scan 5G & 2.4G Wi-Fi';
		});
	},

	handleReconnectWwan: function(ev) {
		var btn = ev.currentTarget;
		btn.disabled = true;
		btn.textContent = 'Reconnecting...';
		return callReconnectWwan().then(function() {
			jcToast('Triggered upstream Wi-Fi & relayd reconnect.', 'info');
		}).catch(function(err) {
			jcToast('Reconnect failed: ' + err.message, 'danger');
		}).finally(function() {
			setTimeout(function() { btn.disabled = false; btn.textContent = '↻ Reconnect Upstream Wi-Fi'; }, 3000);
		});
	},

	handleProtectSysupgrade: function(ev) {
		var btn = ev.currentTarget;
		btn.disabled = true;
		return callProtectSysupgrade().then(function(res) {
			var badge = document.getElementById('jc_supg_badge');
			if (badge) {
				badge.className = 'jc-pill ok';
				badge.textContent = 'Protected (' + ((res && res.total) || 10) + ' files in /etc/sysupgrade.conf)';
			}
			jcToast('Saved ' + ((res && res.total) || 10) + ' router portal files into /etc/sysupgrade.conf.', 'info');
		}).catch(function(err) {
			jcToast('Failed updating /etc/sysupgrade.conf: ' + err.message, 'danger');
		}).finally(function() {
			btn.disabled = false;
		});
	},

	handleCheckUpdate: function(ev) {
		var self = this;
		var btn = ev.currentTarget;
		var box = document.getElementById('jc_upd_result');
		btn.disabled = true;
		btn.textContent = 'Checking GitHub...';
		return callCheckUpdate(this.val('update_repo').trim()).then(function(res) {
			if (!box) return;
			if (!res || !res.ok) {
				swapPreserveScroll(box, [ E('div', { class: 'jc-upd-box' }, [
					E('span', { class: 'jc-pill err' }, [ 'Check Failed' ]),
					E('p', { style: 'margin:8px 0 0 0;' }, [ (res && res.error) || 'Could not check online releases.' ])
				]) ]);
				return;
			}
			var updBadge = res.update_available
				? E('span', { class: 'jc-pill warn' }, [ 'Update Available: ' + res.latest_tag ])
				: E('span', { class: 'jc-pill ok' }, [ 'Up to Date (' + res.latest_tag + ')' ]);
			swapPreserveScroll(box, [ E('div', { class: 'jc-upd-box' }, [
				E('div', { style: 'display:flex; flex-wrap:wrap; gap:8px; align-items:center; margin-bottom:8px;' }, [
					updBadge,
					E('span', { class: 'jc-pill blue' }, [ (res.prerelease ? 'Pre-release • ' : 'Stable • ') + res.asset_size_mb + ' MB' ]),
					E('span', { style: 'opacity:0.8;' }, [ 'Published: ' + (res.published_at || '').replace('T', ' ').replace('Z', ' UTC') ])
				]),
				E('div', {}, [ E('strong', {}, [ res.latest_name ]), ' — ', E('code', {}, [ res.asset_name ]) ]),
				res.dev_build_note ? E('p', { style: 'color:#fbbf24;margin:8px 0 4px 0;font-weight:600;' }, [ res.dev_build_note ]) : E([]),
				res.expected_sha256 ? E('div', { style: 'font-size:11.5px; opacity:0.8; margin-top:3px;' }, [ 'SHA-256: ', E('code', {}, [ res.expected_sha256 ]) ]) : E([]),
				res.body ? E('div', { class: 'jc-upd-notes' }, [ res.body ]) : E([]),
				E('div', { style: 'display:flex; flex-wrap:wrap; gap:10px; align-items:center; margin-top:8px;' }, [
					E('label', { style: 'display:inline-flex; align-items:center; gap:6px; cursor:pointer;' }, [
						mkCheck({ id: 'jc_upd_keep', type: 'checkbox' }, true),
						'Keep settings, Router Modes & LED customizations'
					]),
					E('button', {
						type: 'button',
						class: 'cbi-button cbi-button-neutral',
						click: function(e2) { self.runOnlineUpgrade(e2.currentTarget, res, true); }
					}, [ 'Download & Verify (Dry-Run)' ]),
					E('button', {
						type: 'button',
						class: 'cbi-button cbi-button-apply',
						click: function(e2) { self.runOnlineUpgrade(e2.currentTarget, res, false); }
					}, [ res.update_available ? 'Download, Verify & Flash Update' : 'Re-flash Verified Build' ])
				])
			]) ]);
		}).catch(function(err) {
			jcToast('Update check error: ' + err.message, 'danger');
		}).finally(function() {
			btn.disabled = false;
			btn.textContent = 'Check Online Updates';
		});
	},

	runOnlineUpgrade: function(btn, relInfo, dryRun) {
		var self = this;
		var keepEl = document.getElementById('jc_upd_keep');
		var keep = keepEl ? !!keepEl.checked : true;
		if (!dryRun && !confirm('Download ' + relInfo.asset_name + ' (' + relInfo.asset_size_mb + ' MB), verify SHA-256, and flash OpenWrt now? Router will reboot (~90s).')) {
			return;
		}
		btn.disabled = true;
		var origTxt = btn.textContent;
		btn.textContent = dryRun ? 'Verifying Image...' : 'Downloading & Flashing...';
		return callOnlineUpgrade(relInfo.asset_url, relInfo.expected_sha256 || '', keep, !!dryRun).then(function(res) {
			if (!res || !res.ok) {
				jcToast('Upgrade aborted: ' + ((res && res.error) || 'Verification failed'), 'danger');
				btn.disabled = false;
				btn.textContent = origTxt;
				return;
			}
			if (dryRun) {
				jcToast('Verified OK! Size: ' + res.bytes + ' bytes, SHA-256: ' + res.sha256 + ', sysupgrade -T valid.', 'info');
				btn.disabled = false;
				btn.textContent = origTxt;
				return;
			}
			var targetUrl = window.location.protocol + '//' + window.location.host + '/';
			ui.showModal('Flashing OpenWrt Firmware', [
				E('p', { id: 'jc_reconn_status', style: 'font-weight:600;' }, [ 'SHA-256 & sysupgrade check passed. Writing flash and rebooting (~90s)...' ]),
				E('p', {}, [ 'Do not power off the router. Custom modes & LED fixes preserved: ' + (keep ? 'Yes' : 'No') ])
			]);
			setTimeout(function() { self.waitAndRedirect(targetUrl); }, 20000);
		}).catch(function(err) {
			jcToast('Upgrade request error: ' + err.message, 'danger');
			btn.disabled = false;
			btn.textContent = origTxt;
		});
	},

	waitAndRedirect: function(targetUrl) {
		var statusEl = document.getElementById('jc_reconn_status');
		var attempts = 0;
		var timer = setInterval(function() {
			attempts++;
			fetch(targetUrl + 'cgi-bin/luci', { mode: 'no-cors', cache: 'no-store' }).then(function() {
				clearInterval(timer);
				if (statusEl) statusEl.textContent = 'Router is online! Redirecting...';
				setTimeout(function() {
					window.location.href = targetUrl + 'cgi-bin/luci/admin/settings/modes';
				}, 800);
			}).catch(function() {
				if (statusEl) statusEl.textContent = 'Applying network & Wi-Fi services (' + attempts * 2 + 's)...';
			});
			if (attempts >= 20) clearInterval(timer);
		}, 2000);
	},

	handleApplyMode: function(ev) {
		var self = this;
		var m = this.selectedMode;
		var btn = ev.currentTarget;

		if ((m === 'repeater_relayd' || m === 'repeater_wwan') && !this.val('rep_ssid').trim()) {
			jcToast('Please scan and select (or type) an Upstream Wi-Fi SSID first.', 'warning');
			return;
		}

		btn.disabled = true;
		btn.textContent = 'Applying Changes...';

		var gpres = this.val('gpon_preset');
		var gpon_proto = (gpres === 'airtel' || gpres === 'bsnl') ? 'pppoe' : ((gpres === 'custom') ? this.val('gpon_proto') : 'dhcp');
		var gpon_vlan = (gpres === 'jio') ? '1015' : ((gpres === 'airtel') ? '100' : ((gpres === 'bsnl') ? '128' : this.val('gpon_vlan').trim()));
		var active_wan_proto = (m === 'gpon') ? gpon_proto : this.val('wan_proto');
		var active_wan_ip = (m === 'gpon') ? this.val('gpon_wan_ip') : this.val('wan_ip');
		var active_wan_gw = (m === 'gpon') ? this.val('gpon_wan_gw') : this.val('wan_gw');
		var active_wan_dns = (m === 'gpon') ? this.val('gpon_wan_dns') : this.val('wan_dns');
		var active_pppoe_u = (m === 'gpon') ? this.val('gpon_pppoe_user') : this.val('pppoe_user');
		var active_pppoe_p = (m === 'gpon') ? this.val('gpon_pppoe_pass') : this.val('pppoe_pass');

		var reqRepKey = this.val('rep_key');
		if (!reqRepKey && this.useSavedProfileKey) reqRepKey = '__USE_SAVED__';

		var hn = this.val('hostname').trim();
		if (hn && !/^[A-Za-z0-9-]{1,32}$/.test(hn)) {
			jcToast('Hostname may only contain letters, digits, and hyphens (max 32 chars).', 'warning');
			btn.disabled = false;
			btn.textContent = '✓ Apply Mode & Settings';
			return;
		}

		return callApply(
			m,
			this.val('gpon_preset'),
			gpon_vlan,
			this.val('gpon_id_mode'),
			this.val('gpon_sn'),
			this.val('gpon_mac'),
			this.val('gpon_ploam'),
			this.val('gpon_hw_version'),
			this.val('gpon_loid'),
			this.val('gpon_loid_pass'),
			this.val('gpon_oui'),
			this.val('gpon_mtu'),
			this.selectedWanPort,
			active_wan_proto,
			active_wan_ip,
			active_wan_gw,
			active_wan_dns,
			active_pppoe_u,
			active_pppoe_p,
			this.val('bridge_ip_mode'),
			this.val('lan_ip'),
			this.val('lan_gw'),
			this.val('lan_dns'),
			this.val('rescue_ip'),
			this.val('rep_band'),
			this.val('rep_ssid'),
			this.val('rep_bssid'),
			this.val('rep_enc'),
			reqRepKey,
			this.val('rep_channel'),
			this.checked('ap2_enabled'),
			this.val('ap2_ssid'),
			this.val('ap2_key'),
			this.val('ap2_chan'),
			this.val('ap2_htmode'),
			this.checked('ap5_enabled'),
			this.val('ap5_ssid'),
			this.val('ap5_key'),
			this.val('ap5_chan'),
			this.val('ap5_htmode'),
			hn
		).then(function(res) {
			if (!res || res.ok === false) {
				jcToast('Apply failed: ' + ((res && res.error) || 'Unknown error'), 'danger');
				btn.disabled = false;
				btn.textContent = 'Apply Mode & Settings';
				return;
			}
			var targetUrl = window.location.protocol + '//' + (res.redirect_ip || window.location.hostname) + '/';
			var rescueIp = self.val('rescue_ip').split('/')[0];
			ui.showModal('Applying Configuration', [
				E('p', { id: 'jc_reconn_status', style: 'font-weight:600;' }, [ 'Reloading firewall, network, and Wi-Fi services...' ]),
				E('p', {}, [
					'Management URL: ',
					E('a', { href: targetUrl + 'cgi-bin/luci/admin/settings/modes' }, [ targetUrl ]),
					((m === 'ap_bridge' || m === 'repeater_relayd') && rescueIp)
						? E('span', {}, [ '  |  Rescue IP: ', E('a', { href: 'http://' + rescueIp + '/' }, [ 'http://' + rescueIp + '/' ]) ])
						: E([])
				]),
				E('div', { class: 'right' }, [
					E('button', {
						class: 'btn cbi-button-action',
						click: function() {
							window.location.href = targetUrl + 'cgi-bin/luci/admin/settings/modes';
						}
					}, [ 'Open Portal Now' ])
				])
			]);
			setTimeout(function() { self.waitAndRedirect(targetUrl); }, 5000);
		}).catch(function(err) {
			jcToast('Error: ' + err.message, 'danger');
			btn.disabled = false;
			btn.textContent = '✓ Apply Mode & Settings';
		});
	},

	// -----------------------------------------------------------------------
	// Material 3 Data Usage & Specific-Device Analytics Engine
	// -----------------------------------------------------------------------
	setFocusDevice: function(mac) {
		this.focusMac = mac || '';
		try {
			if (this.focusMac) localStorage.setItem('g2425g_focus_mac_' + window.location.host, this.focusMac);
			else localStorage.removeItem('g2425g_focus_mac_' + window.location.host);
		} catch (e) {}
		var sel = document.getElementById('jc_u_focus');
		if (sel) sel.value = this.focusMac;
		if (this.focusMac) {
			this.refreshUsageNow();
		} else {
			this.renderUsageDashboard();
		}
	},

	resetAllUsageFilters: function() {
		this.usageFilter = 'all';
		this.usagePortFilter = 'all';
		this.usageAppFilter = 'all';
		this.usageMinBytes = 0;
		this.usageSearch = '';
		this.flowSearch = '';
		var sEl = document.getElementById('jc_u_search'); if (sEl) sEl.value = '';
		var pEl = document.getElementById('jc_u_portflt'); if (pEl) pEl.value = 'all';
		var aEl = document.getElementById('jc_u_appflt'); if (aEl) aEl.value = 'all';
		var mEl = document.getElementById('jc_u_minflt'); if (mEl) mEl.value = '0';
		this.syncChipActiveStates();
		this.renderUsageDashboard();
	},

	syncChipActiveStates: function() {
		var self = this;
		document.querySelectorAll('.jc-m3-chip[data-flt]').forEach(function(c) {
			var on = c.getAttribute('data-flt') === self.usageFilter;
			c.classList.toggle('active', on);
			var chk = c.querySelector('.jc-chip-chk');
			if (chk) chk.style.display = on ? '' : 'none';
		});
		document.querySelectorAll('#jc_seg_poll .jc-seg-btn').forEach(function(b) {
			b.classList.toggle('active', Number(b.getAttribute('data-sec')) === self.usagePollSec);
		});
		document.querySelectorAll('#jc_seg_scope .jc-seg-btn').forEach(function(b) {
			b.classList.toggle('active', b.getAttribute('data-scope') === self.usageScope);
		});
	},

	isSecCollapsed: function(id) {
		return !!this.collapsedSections[id];
	},

	toggleSection: function(id) {
		this.collapsedSections[id] = !this.collapsedSections[id];
		try { localStorage.setItem('g2425g_collapsed_secs_' + window.location.host, JSON.stringify(this.collapsedSections)); } catch (e) {}
		this.renderUsageDashboard();
	},

	setAllSections: function(collapsed) {
		var ids = [ 'kpis', 'chart', 'flows', 'devices', 'dnsblock', 'interfaces', 'apps' ];
		var self = this;
		ids.forEach(function(id) { self.collapsedSections[id] = !!collapsed; });
		try { localStorage.setItem('g2425g_collapsed_secs_' + window.location.host, JSON.stringify(this.collapsedSections)); } catch (e) {}
		this.renderUsageDashboard();
	},

	makeCollapsibleCard: function(secId, titleNode, rightNode, bodyNode, extraCls) {
		var self = this;
		var collapsed = this.isSecCollapsed(secId);
		return E('div', { class: extraCls || 'jc-card', 'data-sec': secId }, [
			E('div', {
				class: 'jc-sec-hdr',
				click: function(ev) {
					if (ev.target && ev.target.closest && ev.target.closest('button,input,select,label,a')) return;
					self.toggleSection(secId);
				}
			}, [
				E('div', { class: 'jc-sec-hdr-left' }, [
					E('button', {
						type: 'button',
						class: 'jc-sec-chev',
						title: collapsed ? 'Expand section' : 'Compact / collapse section',
						click: function(ev) { ev.stopPropagation(); self.toggleSection(secId); }
					}, [ collapsed ? '▸' : '▾' ]),
					titleNode
				]),
				rightNode ? E('div', { style: 'display:flex; gap:8px; align-items:center; flex-wrap:wrap;' }, [ rightNode ]) : E([])
			]),
			E('div', { class: 'jc-sec-body' + (collapsed ? ' collapsed' : '') }, [ bodyNode ])
		]);
	},

	makeCtrlSwitch: function(checked, label, cls, onChange) {
		var self = this;
		var inp = E('input', {
			type: 'checkbox',
			checked: checked ? true : null,
			change: function(ev) {
				onChange(!!ev.target.checked);
				self.renderUsageDashboard();
			}
		});
		var pillCls = 'jc-sw-pill' + (checked ? (' on' + (cls === 'danger-sw' ? ' danger' : (cls === 'warn-sw' ? ' warn' : ''))) : '');
		return E('label', { class: 'jc-m3-switch' + (cls ? (' ' + cls) : ''), style: 'width:100%;' }, [
			inp,
			E('span', { class: 'jc-m3-track' }, [ E('span', { class: 'jc-m3-thumb' }) ]),
			E('span', { style: 'flex:1;' }, [ label ]),
			E('span', { class: pillCls }, [ checked ? 'ON' : 'OFF' ])
		]);
	},

	openCtrlDrawer: function(dev) {
		var mac = dev.mac;
		if (this.expandedCtrlMac === mac) {
			this.expandedCtrlMac = '';
			delete this.ctrlDrafts[mac];
		} else {
			var c = dev.control || {};
			var sc = c.schedule || {};
			this.expandedCtrlMac = mac;
			this.ctrlDrafts[mac] = {
				blocked: !!c.blocked,
				internet_disabled: !!c.internet_disabled,
				lan_isolated: !!c.lan_isolated,
				force_dns: !!c.force_dns,
				block_quic: !!c.block_quic,
				block_p2p: !!c.block_p2p,
				web_only: !!c.web_only,
				www_exempt: !!c.www_exempt,
				speed_exempt: !!c.speed_exempt,
				blocked_ports: c.blocked_ports || '',
				down_val: (c.down_kbps > 0) ? (c.down_kbps >= 1000 && c.down_kbps % 1000 === 0 ? String(c.down_kbps / 1000) : String(c.down_kbps)) : '',
				down_unit: (c.down_kbps > 0 && c.down_kbps % 1000 !== 0) ? 'kbps' : 'mbps',
				up_val: (c.up_kbps > 0) ? (c.up_kbps >= 1000 && c.up_kbps % 1000 === 0 ? String(c.up_kbps / 1000) : String(c.up_kbps)) : '',
				up_unit: (c.up_kbps > 0 && c.up_kbps % 1000 !== 0) ? 'kbps' : 'mbps',
				priority: c.priority || 'normal',
				sched_enabled: !!sc.enabled,
				sched_start: sc.start || '22:00',
				sched_end: sc.end || '07:00',
				sched_days: Array.isArray(sc.days) ? sc.days.slice() : [0,1,2,3,4,5,6],
				quota_mb: c.quota_mb > 0 ? String(c.quota_mb) : '',
				quota_period: c.quota_period || 'daily',
				quota_action: c.quota_action || 'pause',
				notes: c.notes || '',
				dirty: false,
				lease_ip: dev.reserved_ip || dev.ip || '',
				lease_name: dev.reserved_name || (dev.hostname || '').replace(/[^A-Za-z0-9_-]/g, '').slice(0, 24)
			};
		}
		this.renderUsageDashboard();
	},

	applyCtrlProfile: function(mac, prof) {
		var dr = this.ctrlDrafts[mac];
		if (!dr) return;
		if (prof === 'kids') {
			dr.blocked = false; dr.internet_disabled = false; dr.lan_isolated = false;
			dr.force_dns = true; dr.block_p2p = true; dr.block_quic = false; dr.web_only = false;
			dr.down_val = '5'; dr.down_unit = 'mbps'; dr.up_val = '2'; dr.up_unit = 'mbps';
			dr.priority = 'normal';
			dr.sched_enabled = true; dr.sched_start = '21:00'; dr.sched_end = '07:00';
			dr.sched_days = [0,1,2,3,4,5,6];
			dr.quota_mb = '2048'; dr.quota_period = 'daily'; dr.quota_action = 'pause';
		} else if (prof === 'gaming') {
			dr.blocked = false; dr.internet_disabled = false; dr.lan_isolated = false;
			dr.force_dns = false; dr.block_p2p = false; dr.block_quic = false; dr.web_only = false;
			dr.down_val = ''; dr.down_unit = 'mbps'; dr.up_val = ''; dr.up_unit = 'mbps';
			dr.priority = 'high'; dr.sched_enabled = false; dr.quota_mb = '';
		} else if (prof === 'guest') {
			dr.blocked = false; dr.internet_disabled = false; dr.lan_isolated = true;
			dr.force_dns = true; dr.block_p2p = true; dr.block_quic = false; dr.web_only = false;
			dr.down_val = '5'; dr.down_unit = 'mbps'; dr.up_val = '1'; dr.up_unit = 'mbps';
			dr.priority = 'low'; dr.sched_enabled = false;
			dr.quota_mb = '1024'; dr.quota_period = 'daily'; dr.quota_action = 'pause';
		} else if (prof === 'iot') {
			dr.blocked = false; dr.internet_disabled = false; dr.lan_isolated = true;
			dr.force_dns = true; dr.block_p2p = true; dr.block_quic = false; dr.web_only = false;
			dr.down_val = '15'; dr.down_unit = 'mbps'; dr.up_val = '2'; dr.up_unit = 'mbps';
			dr.priority = 'normal'; dr.sched_enabled = false; dr.quota_mb = '';
		} else if (prof === 'work') {
			dr.blocked = false; dr.internet_disabled = false; dr.lan_isolated = false;
			dr.force_dns = false; dr.block_p2p = false; dr.block_quic = false; dr.web_only = false;
			dr.down_val = ''; dr.down_unit = 'mbps'; dr.up_val = ''; dr.up_unit = 'mbps';
			dr.priority = 'high'; dr.sched_enabled = false; dr.quota_mb = '';
		}
		dr.dirty = true;
		this.renderUsageDashboard();
	},

	quickToggleBlock: function(dev, confirmSelf) {
		var self = this;
		var c = dev.control || {};
		var wantBlock = !c.blocked;
		if (wantBlock && !confirmSelf && !confirm('Block "' + (dev.hostname || dev.mac) + '" from ALL Wi-Fi & LAN traffic?\n(Wi-Fi clients will be immediately disconnected and prevented from reconnecting.)')) return;
		callSetDeviceControl(dev.mac, wantBlock ? '1' : '0', '', -1, -1, -1, -1, '', '', '', '', '', -1, '', '', '', '', '', '', '', '', '', '', '', '', confirmSelf ? '1' : '', '').then(function(r) {
			if (r && r.require_confirm) {
				if (confirm(r.error || 'This device appears to be your current admin PC. Proceed anyway?')) {
					self.quickToggleBlock(dev, true);
				}
				return;
			}
			if (r && r.ok) {
				jcToast((wantBlock ? '🚫 Blocked ' : '🔓 Unblocked ') + (dev.hostname || dev.mac) + '.', 'info');
				self.expandedCtrlMac = '';
				self.refreshUsageNow();
			} else {
				jcToast((r && r.error) || 'Failed to update block state.', 'error');
			}
		});
	},

	quickToggleInternet: function(dev, confirmSelf) {
		var self = this;
		var c = dev.control || {};
		var gwb = (this.usageData && this.usageData.global_www_block) || {};
		var gwbOn = !!gwb.enabled;
		var gwbScope = gwb.scope || 'intranet';
		var scopeTxt = (gwbScope === 'lan_only') ? 'this router LAN only' : 'intranet / main & sub-routers allowed';
		var isOff = !!(c.internet_off || c.internet_disabled || c.paused);

		// When router-wide WWW Kill-Switch is ON, per-device ▶/⏸ manages exemption cleanly!
		if (gwbOn) {
			var wantAllow = (!c.www_exempt || isOff);
			callSetDeviceControl(
				dev.mac, '', wantAllow ? '0' : '', wantAllow ? 0 : -1, -1, -1, -1,
				'', '', '', '', '', -1, '', '', '', '', '', '', '', '', '', '', '', '',
				confirmSelf ? '1' : '', wantAllow ? '1' : '0'
			).then(function(r) {
				if (r && r.require_confirm) {
					if (confirm(r.error || 'This device appears to be your current admin PC. Proceed anyway?')) {
						self.quickToggleInternet(dev, true);
					}
					return;
				}
				if (r && r.ok) {
					jcToast((wantAllow ? '▶ Allowed WWW (exempted) for ' : ('⏸ Blocked WWW (' + scopeTxt + ') for ')) + (dev.hostname || dev.mac) + '.', 'info');
					self.refreshUsageNow();
				} else {
					jcToast((r && r.error) || 'Failed to update WWW exemption.', 'error');
				}
			});
			return;
		}

		callSetDeviceControl(dev.mac, '', isOff ? '0' : '1', isOff ? 0 : -1, -1, -1, -1, '', '', '', '', '', -1, '', '', '', '', '', '', '', '', '', '', '', '', confirmSelf ? '1' : '', '').then(function(r) {
			if (r && r.require_confirm) {
				if (confirm(r.error || 'This device appears to be your current admin PC. Proceed anyway?')) {
					self.quickToggleInternet(dev, true);
				}
				return;
			}
			if (r && r.ok) {
				jcToast((isOff ? '▶ WWW enabled for ' : ('⏸ WWW blocked (' + scopeTxt + ') for ')) + (dev.hostname || dev.mac) + '.', 'info');
				self.refreshUsageNow();
			} else {
				jcToast((r && r.error) || 'Failed to toggle internet access.', 'error');
			}
		});
	},

	quickPauseMinutes: function(dev, mins) {
		var self = this;
		callSetDeviceControl(dev.mac, '', mins === 0 ? '0' : '', mins, -1, -1, -1, '', '', '', '', '', -1, '', '', '', '', '', '', '', '', '', '', '', '', '', '').then(function(r) {
			if (r && r.ok) {
				jcToast(mins === 0 ? ('▶ Resumed internet for ' + (dev.hostname || dev.mac) + '.')
						: ('⏳ Paused internet for ' + (dev.hostname || dev.mac) + ' (' + fmtPauseLeft(mins * 60) + ').'), 'info');
				self.refreshUsageNow();
			} else {
				jcToast((r && r.error) || 'Pause failed.', 'error');
			}
		});
	},

	quickKickDevice: function(dev) {
		var self = this;
		callKickDevice(dev.mac).then(function(r) {
			if (r && r.ok) {
				jcToast(r.message || ('Kicked ' + dev.mac), 'info');
				setTimeout(function() { self.refreshUsageNow(); }, 1500);
			} else {
				jcToast((r && r.error) || 'Kick failed.', 'error');
			}
		});
	},

	quickWolDevice: function(dev) {
		callWolDevice(dev.mac).then(function(r) {
			if (r && r.ok) jcToast(r.message || ('Sent Wake-on-LAN to ' + dev.mac), 'info');
			else jcToast((r && r.error) || 'Wake-on-LAN failed.', 'error');
		});
	},

	saveCtrlDrawer: function(dev, confirmSelf) {
		var self = this;
		var mac = dev.mac;
		var dr = this.ctrlDrafts[mac];
		if (!dr) return;
		var dv = parseFloat(dr.down_val);
		var downKbps = (!isNaN(dv) && dv > 0) ? Math.round(dr.down_unit === 'mbps' ? dv * 1000 : dv) : 0;
		var uv = parseFloat(dr.up_val);
		var upKbps = (!isNaN(uv) && uv > 0) ? Math.round(dr.up_unit === 'mbps' ? uv * 1000 : uv) : 0;
		var qmb = parseInt(dr.quota_mb, 10);
		if (isNaN(qmb) || qmb < 0) qmb = 0;

		callSetDeviceControl(
			mac,
			dr.blocked ? '1' : '0',
			dr.internet_disabled ? '1' : '0',
			-1, -1,
			downKbps,
			upKbps,
			dr.priority || 'normal',
			dr.sched_enabled ? '1' : '0',
			dr.sched_start || '22:00',
			dr.sched_end || '07:00',
			(dr.sched_days || [0,1,2,3,4,5,6]).join(','),
			qmb,
			dr.quota_period || 'daily',
			dr.quota_action || 'pause',
			dr.lan_isolated ? '1' : '0',
			dr.force_dns ? '1' : '0',
			dr.block_quic ? '1' : '0',
			dr.block_p2p ? '1' : '0',
			dr.web_only ? '1' : '0',
			dr.blocked_ports || '',
			'1',
			dr.notes || '',
			'1',
			'',
			confirmSelf ? '1' : '',
			dr.www_exempt ? '1' : '0',
			dr.speed_exempt ? '1' : '0'
		).then(function(r) {
			if (r && r.require_confirm) {
				if (confirm(r.error || 'This device appears to be your current admin PC. Save anyway?')) {
					self.saveCtrlDrawer(dev, true);
				}
				return;
			}
			if (r && r.ok) {
				var msg = 'Saved & applied controls for ' + (dev.hostname || mac) + '.';
				if (r.applied && r.applied.offload_paused) msg += ' (PPE hardware offload paused automatically for accurate QoS shaping.)';
				jcToast(msg, 'info');
				self.expandedCtrlMac = '';
				delete self.ctrlDrafts[mac];
				self.refreshUsageNow();
			} else {
				jcToast((r && r.error) || 'Failed to save device controls.', 'error');
			}
		});
	},

	saveStaticLease: function(dev, ip, name, remove) {
		var self = this;
		callSetStaticLease(dev.mac, ip || '', name || '', !!remove).then(function(r) {
			if (r && r.ok) {
				jcToast(r.message || 'Updated static reservation.', 'info');
				self.refreshUsageNow();
			} else {
				jcToast((r && r.error) || 'Static lease error.', 'error');
			}
		});
	},

	resetDeviceControls: function(dev) {
		var self = this;
		if (!confirm('Clear ALL restrictions (block, pause, speed limits, priority, schedule, quota, notes) for "' + (dev.hostname || dev.mac) + '"?')) return;
		callBulkControl('reset_device', dev.mac).then(function(r) {
			if (r && r.ok) {
				jcToast(r.message || 'Controls reset.', 'info');
				self.expandedCtrlMac = '';
				delete self.ctrlDrafts[dev.mac];
				self.refreshUsageNow();
			} else {
				jcToast((r && r.error) || 'Reset failed.', 'error');
			}
		});
	},

	showWwwBlockDialog: function(gwb) {
		var self = this;
		var old = document.getElementById('jc_m3_www_dlg_bg');
		if (old) old.remove();
		var isLight = (window.JCX && JCX.theme === 'light');
		var isLanOnly = (gwb.scope === 'lan_only');
		var devs = ((this.usageData && this.usageData.devices) || []).filter(function(d) { return !d.is_self && d.mac; });
		var exSet = {};
		(gwb.exempt_macs || []).forEach(function(m) { exSet[String(m).toLowerCase()] = true; });

		var closeDlg = function() {
			var el = document.getElementById('jc_m3_www_dlg_bg');
			if (el) el.remove();
			window.removeEventListener('keydown', onKey);
		};
		var onKey = function(ev) { if (ev.key === 'Escape') closeDlg(); };

		var devEls = [];
		var exCountEl = E('span', { style: 'font-size:10.5px; font-weight:700; opacity:0.8; margin-left:6px;' }, [ '' ]);
		var updateExCount = function() {
			var n = Object.keys(exSet).length;
			exCountEl.textContent = n ? ('(' + n + ' selected)') : '(none selected)';
		};
		var devPills = devs.slice(0, 12).map(function(d) {
			var ml = String(d.mac).toLowerCase();
			var chk = E('input', { type: 'checkbox', 'data-mac': ml, style: 'margin:0; accent-color:#16a34a; width:14px; height:14px;' });
			if (exSet[ml]) chk.checked = true;
			var lbl = E('label', { class: 'jc-dlg-devchip' + (exSet[ml] ? ' checked' : '') }, [
				chk,
				E('span', { style: 'font-weight:700;' }, [ d.hostname || d.mac ]),
				d.ip ? E('span', { class: 'jc-mono', style: 'font-size:10.5px; opacity:0.75;' }, [ d.ip ]) : E([])
			]);
			chk.addEventListener('change', function() {
				if (chk.checked) exSet[ml] = true;
				else delete exSet[ml];
				lbl.classList.toggle('checked', chk.checked);
				updateExCount();
			});
			devEls.push({ ml: ml, chk: chk, lbl: lbl });
			return lbl;
		});
		var setAllEx = function(on) {
			if (!on) exSet = {};
			devEls.forEach(function(it) {
				it.chk.checked = !!on;
				if (on) exSet[it.ml] = true;
				else delete exSet[it.ml];
				it.lbl.classList.toggle('checked', !!on);
			});
			updateExCount();
		};
		updateExCount();

		var bg = E('div', {
			id: 'jc_m3_www_dlg_bg',
			class: 'jc-m3-dlg-bg',
			click: function(ev) { if (ev.target === bg) closeDlg(); }
		}, [
			E('div', { class: 'jc-m3-dlg' + (isLight ? ' jc-light' : ''), role: 'dialog', 'aria-modal': 'true' }, [
				E('div', { class: 'jc-m3-dlg-hdr' }, [
					E('div', { style: 'display:flex; align-items:center; gap:12px;' }, [
						E('div', { class: 'jc-m3-dlg-ico warn' }, [ '🌐' ]),
						E('div', {}, [
							E('div', { class: 'jc-m3-dlg-title' }, [ 'Block Public WWW Internet?' ]),
							E('div', { class: 'jc-m3-dlg-sub' }, [
								isLanOnly ? 'Active Scope: This Router LAN Only (strict)' : 'Active Scope: Intranet (Main + Sub-Routers Allowed)'
							])
						])
					]),
					E('button', { type: 'button', class: 'jc-m3-btn icon-only', title: 'Close (Esc)', click: closeDlg }, [ '✕' ])
				]),
				E('div', { class: 'jc-m3-dlg-body' }, [
					E('div', { class: 'jc-m3-dlg-grid' }, [
						E('div', { class: 'jc-m3-dlg-box block' }, [
							E('div', { class: 'jc-m3-dlg-box-h' }, [ '⛔ Blocked (Dropped)' ]),
							E('ul', {}, [
								E('li', {}, [ 'All public WWW sites & apps (IPv4 + IPv6)' ]),
								E('li', {}, [ 'Direct-IP, DoH & QUIC traffic to internet' ]),
								E('li', {}, [ 'Applies to all current & newly connected devices' ])
							])
						]),
						E('div', { class: 'jc-m3-dlg-box allow' }, [
							E('div', { class: 'jc-m3-dlg-box-h' }, [ '✓ Stays Accessible' ]),
							E('ul', {}, [
								E('li', {}, [ 'This router portal, DHCP, ARP & *.lan DNS' ]),
								E('li', {}, [
									isLanOnly
										? 'Devices on this router\'s LAN subnet only'
										: 'Main router & all sub-routers (192.168.x, 10.x, 172.16–31.x, local IPv6)'
								]),
								E('li', {}, [ 'Any devices marked ★ Exempt below' ])
							])
						])
					]),
					devs.length ? E('div', { class: 'jc-m3-dlg-exempt' }, [
						E('div', { style: 'font-size:11.5px; font-weight:700; margin-bottom:7px; display:flex; justify-content:space-between; align-items:center; gap:8px; flex-wrap:wrap;' }, [
							E('span', {}, [ '★ Optional: Exempt devices that should keep WWW access', exCountEl ]),
							E('span', { style: 'display:inline-flex; gap:5px; align-items:center;' }, [
								E('button', { type: 'button', class: 'jc-copy-btn', style: 'margin:0;', click: function() { setAllEx(true); } }, [ 'All' ]),
								E('button', { type: 'button', class: 'jc-copy-btn', style: 'margin:0;', click: function() { setAllEx(false); } }, [ 'None' ])
							])
						]),
						E('div', { style: 'display:flex; flex-wrap:wrap; gap:6px;' }, devPills)
					]) : E('div', { style: 'font-size:11.5px; opacity:0.8; margin-top:10px;' }, [
						'Tip: Mark your admin PC/phone as "★ Exempt" inside ⚙ Controls (or click ▶ on its row) if it needs WWW.'
					])
				]),
				E('div', { class: 'jc-m3-dlg-ftr' }, [
					E('button', { type: 'button', class: 'jc-m3-btn', click: closeDlg }, [ 'Cancel' ]),
					E('button', {
						type: 'button',
						class: 'jc-m3-btn danger filled-danger',
						click: function() {
							var exMacs = Object.keys(exSet);
							closeDlg();
							callSetGlobalWwwBlock('1', '', '', '', '', '', exMacs.join(','), '1').then(function(r) {
								jcToast((r && r.message) || 'WWW blocked for ALL devices.', 'info');
								self.refreshUsageNow();
							});
						}
					}, [ '⛔ Block WWW for ALL Devices' ])
				])
			])
		]);
		document.body.appendChild(bg);
		window.addEventListener('keydown', onKey);
	},

	showSpeedLimitDialog: function(gsl) {
		var self = this;
		var old = document.getElementById('jc_m3_gsl_dlg_bg');
		if (old) old.remove();
		var isLight = (window.JCX && JCX.theme === 'light');
		var mode = (gsl && gsl.mode === 'per_device') ? 'per_device' : 'shared';
		var scope = (gsl && gsl.scope === 'all_traffic') ? 'all_traffic' : 'www_only';
		var cidrsInit = (gsl && Array.isArray(gsl.allow_cidrs)) ? gsl.allow_cidrs.join(', ') : '';
		var dlUnit = (gsl && gsl.down_kbps > 0 && gsl.down_kbps % 1000 !== 0) ? 'kbps' : 'mbps';
		var ulUnit = (gsl && gsl.up_kbps > 0 && gsl.up_kbps % 1000 !== 0) ? 'kbps' : 'mbps';
		var dlVal = (gsl && gsl.down_kbps > 0) ? (dlUnit === 'mbps' ? String(gsl.down_kbps / 1000) : String(gsl.down_kbps)) : '';
		var ulVal = (gsl && gsl.up_kbps > 0) ? (ulUnit === 'mbps' ? String(gsl.up_kbps / 1000) : String(gsl.up_kbps)) : '';
		var devs = ((this.usageData && this.usageData.devices) || []).filter(function(d) { return !d.is_self && d.mac; });
		// Single source of truth: read strictly from gsl.exempt_macs
		var exSet = {};
		((gsl && gsl.exempt_macs) || []).forEach(function(m) { exSet[String(m).toLowerCase()] = true; });

		var closeDlg = function() {
			var el = document.getElementById('jc_m3_gsl_dlg_bg');
			if (el) el.remove();
			window.removeEventListener('keydown', onKey);
		};
		var onKey = function(ev) { if (ev.key === 'Escape') closeDlg(); };

		var modeHintEl = E('div', { style: 'font-size:11.2px; opacity:0.84; margin-top:6px; line-height:1.4;' }, [ '' ]);
		var scopeHintEl = E('div', { style: 'font-size:11.2px; opacity:0.84; margin-top:6px; line-height:1.4;' }, [ '' ]);
		var subEl = E('div', { class: 'jc-m3-dlg-sub' }, [ '' ]);
		var btnShared = E('button', { type: 'button', click: function() { mode = 'shared'; syncModeUI(); } }, [ '🌊 Shared Total Cap' ]);
		var btnPerDev = E('button', { type: 'button', click: function() { mode = 'per_device'; syncModeUI(); } }, [ '👤 Per-Device Cap' ]);
		var btnScopeWww = E('button', { type: 'button', click: function() { scope = 'www_only'; syncModeUI(); } }, [ '🌐 WWW Only (Intranet Full)' ]);
		var btnScopeAll = E('button', { type: 'button', click: function() { scope = 'all_traffic'; syncModeUI(); } }, [ '🌍 All Traffic' ]);
		var cidrsInp = E('input', { type: 'text', value: cidrsInit, placeholder: 'Optional full-speed server IPs/CIDRs (e.g. 100.64.0.10/32)', style: 'width:100%; height:30px; font-size:11.5px; margin-top:7px;' });
		var syncModeUI = function() {
			btnShared.className = (mode === 'shared') ? 'active' : '';
			btnPerDev.className = (mode === 'per_device') ? 'active' : '';
			btnScopeWww.className = (scope === 'www_only') ? 'active' : '';
			btnScopeAll.className = (scope === 'all_traffic') ? 'active' : '';
			subEl.textContent = (mode === 'per_device' ? 'Per-Device Cap' : 'Shared Total Cap') + ' • ' + (scope === 'all_traffic' ? 'All Traffic (incl. local routers)' : 'WWW Only (Main & Sub-Routers Full Speed)');
			modeHintEl.textContent = (mode === 'per_device')
				? 'Caps each non-exempt device individually (good for guest/shared Wi-Fi). Stricter per-device limits still win.'
				: 'Enforces a single router-wide ceiling shared fairly across all non-exempt devices (applies instantly to new devices too).';
			scopeHintEl.textContent = (scope === 'all_traffic')
				? 'Throttles ALL traffic including servers on your main router & sub-routers. Only this router\'s own admin portal & USB stay full speed.'
				: 'Throttles public WWW internet ONLY. This router, main router (192.168.x), sub-routers (10.x, 172.16–31.x, local IPv6) & extra CIDRs below stay at FULL LAN speed.';
		};
		syncModeUI();

		var presets = [
			{ l: 'Unlim', v: '', u: 'mbps' },
			{ l: '512K', v: '512', u: 'kbps' },
			{ l: '1M', v: '1', u: 'mbps' },
			{ l: '2M', v: '2', u: 'mbps' },
			{ l: '5M', v: '5', u: 'mbps' },
			{ l: '10M', v: '10', u: 'mbps' },
			{ l: '25M', v: '25', u: 'mbps' },
			{ l: '50M', v: '50', u: 'mbps' },
			{ l: '100M', v: '100', u: 'mbps' }
		];

		var dlInp = E('input', { type: 'number', min: '0', max: '1000000', step: 'any', value: dlVal, placeholder: 'Unlimited (0)', style: 'width:110px; height:30px; font-size:12px;' });
		var ulInp = E('input', { type: 'number', min: '0', max: '1000000', step: 'any', value: ulVal, placeholder: 'Unlimited (0)', style: 'width:110px; height:30px; font-size:12px;' });
		var dlUnitM = E('button', { type: 'button', class: dlUnit === 'mbps' ? 'active' : '', click: function() { dlUnit = 'mbps'; syncUnits(); syncPresetUI(); } }, [ 'Mbps' ]);
		var dlUnitK = E('button', { type: 'button', class: dlUnit === 'kbps' ? 'active' : '', click: function() { dlUnit = 'kbps'; syncUnits(); syncPresetUI(); } }, [ 'Kbps' ]);
		var ulUnitM = E('button', { type: 'button', class: ulUnit === 'mbps' ? 'active' : '', click: function() { ulUnit = 'mbps'; syncUnits(); syncPresetUI(); } }, [ 'Mbps' ]);
		var ulUnitK = E('button', { type: 'button', class: ulUnit === 'kbps' ? 'active' : '', click: function() { ulUnit = 'kbps'; syncUnits(); syncPresetUI(); } }, [ 'Kbps' ]);
		var syncUnits = function() {
			dlUnitM.className = (dlUnit === 'mbps') ? 'active' : '';
			dlUnitK.className = (dlUnit === 'kbps') ? 'active' : '';
			ulUnitM.className = (ulUnit === 'mbps') ? 'active' : '';
			ulUnitK.className = (ulUnit === 'kbps') ? 'active' : '';
		};
		var dlChipEls = [];
		var ulChipEls = [];
		var syncPresetUI = function() {
			dlChipEls.forEach(function(it) {
				var act = (String(dlInp.value).trim() === it.p.v && (it.p.v === '' || dlUnit === it.p.u));
				it.el.classList.toggle('active', act);
			});
			ulChipEls.forEach(function(it) {
				var act = (String(ulInp.value).trim() === it.p.v && (it.p.v === '' || ulUnit === it.p.u));
				it.el.classList.toggle('active', act);
			});
		};
		dlInp.addEventListener('input', syncPresetUI);
		ulInp.addEventListener('input', syncPresetUI);

		var dlChips = presets.map(function(p) {
			var b = E('button', { type: 'button', class: 'jc-preset-chip', click: function() { dlInp.value = p.v; dlUnit = p.u; syncUnits(); syncPresetUI(); } }, [ p.l ]);
			dlChipEls.push({ p: p, el: b });
			return b;
		});
		var ulChips = presets.map(function(p) {
			var b = E('button', { type: 'button', class: 'jc-preset-chip', click: function() { ulInp.value = p.v; ulUnit = p.u; syncUnits(); syncPresetUI(); } }, [ p.l ]);
			ulChipEls.push({ p: p, el: b });
			return b;
		});
		syncPresetUI();

		var devEls = [];
		var exCountEl = E('span', { style: 'font-size:10.5px; font-weight:700; opacity:0.8; margin-left:6px;' }, [ '' ]);
		var updateExCount = function() {
			var n = Object.keys(exSet).length;
			exCountEl.textContent = n ? ('(' + n + ' selected)') : '(none selected)';
		};
		var devPills = devs.slice(0, 12).map(function(d) {
			var ml = String(d.mac).toLowerCase();
			var chk = E('input', { type: 'checkbox', 'data-mac': ml, style: 'margin:0; accent-color:#16a34a; width:14px; height:14px;' });
			if (exSet[ml]) chk.checked = true;
			var lbl = E('label', { class: 'jc-dlg-devchip' + (exSet[ml] ? ' checked' : '') }, [
				chk,
				E('span', { style: 'font-weight:700;' }, [ d.hostname || d.mac ]),
				d.ip ? E('span', { class: 'jc-mono', style: 'font-size:10.5px; opacity:0.75;' }, [ d.ip ]) : E([])
			]);
			chk.addEventListener('change', function() {
				if (chk.checked) exSet[ml] = true;
				else delete exSet[ml];
				lbl.classList.toggle('checked', chk.checked);
				updateExCount();
			});
			devEls.push({ ml: ml, chk: chk, lbl: lbl });
			return lbl;
		});
		var setAllEx = function(on) {
			if (!on) exSet = {};
			devEls.forEach(function(it) {
				it.chk.checked = !!on;
				if (on) exSet[it.ml] = true;
				else delete exSet[it.ml];
				it.lbl.classList.toggle('checked', !!on);
			});
			updateExCount();
		};
		updateExCount();

		var toKbps = function(raw, unit) {
			var n = parseFloat(String(raw || '').trim());
			if (!isFinite(n) || n <= 0) return 0;
			var k = (unit === 'mbps') ? Math.round(n * 1000) : Math.round(n);
			return Math.min(1000000, Math.max(64, k));
		};

		var errEl = E('div', { style: 'display:none; margin-top:8px; font-size:11.5px; color:#f87171; font-weight:600;' }, [ '' ]);

		var bg = E('div', {
			id: 'jc_m3_gsl_dlg_bg',
			class: 'jc-m3-dlg-bg',
			click: function(ev) { if (ev.target === bg) closeDlg(); }
		}, [
			E('div', { class: 'jc-m3-dlg gsl' + (isLight ? ' jc-light' : ''), role: 'dialog', 'aria-modal': 'true' }, [
				E('div', { class: 'jc-m3-dlg-hdr' }, [
					E('div', { style: 'display:flex; align-items:center; gap:12px;' }, [
						E('div', { class: 'jc-m3-dlg-ico' }, [ '⚡' ]),
						E('div', {}, [
							E('div', { class: 'jc-m3-dlg-title' }, [ 'Global Speed Limiter (Router-Wide QoS)' ]),
							subEl
						])
					]),
					E('button', { type: 'button', class: 'jc-m3-btn icon-only', title: 'Close (Esc)', click: closeDlg }, [ '✕' ])
				]),
				E('div', { class: 'jc-m3-dlg-body' }, [
					E('div', { class: 'jc-m3-dlg-box', style: 'margin-bottom:10px;' }, [
						E('div', { style: 'display:flex; align-items:center; justify-content:space-between; flex-wrap:wrap; gap:8px;' }, [
							E('span', { style: 'font-size:12px; font-weight:800;' }, [ 'Enforcement Mode' ]),
							E('div', { class: 'jc-seg-sm' }, [ btnShared, btnPerDev ])
						]),
						modeHintEl
					]),
					E('div', { class: 'jc-m3-dlg-box', style: 'margin-bottom:10px;' }, [
						E('div', { style: 'display:flex; align-items:center; justify-content:space-between; flex-wrap:wrap; gap:8px;' }, [
							E('span', { style: 'font-size:12px; font-weight:800;' }, [ 'Limit Scope' ]),
							E('div', { class: 'jc-seg-sm' }, [ btnScopeWww, btnScopeAll ])
						]),
						scopeHintEl,
						cidrsInp
					]),
					E('div', { class: 'jc-m3-dlg-box', style: 'margin-bottom:10px;' }, [
						E('div', { style: 'display:flex; align-items:center; gap:8px; flex-wrap:wrap; margin-bottom:6px;' }, [
							E('span', { style: 'font-size:12px; font-weight:800; width:74px;' }, [ '↓ Download' ]),
							dlInp,
							E('div', { class: 'jc-seg-sm' }, [ dlUnitM, dlUnitK ])
						]),
						E('div', { style: 'display:flex; flex-wrap:wrap; gap:5px; margin-bottom:10px;' }, dlChips),
						E('div', { style: 'display:flex; align-items:center; gap:8px; flex-wrap:wrap; margin-bottom:6px;' }, [
							E('span', { style: 'font-size:12px; font-weight:800; width:74px;' }, [ '↑ Upload' ]),
							ulInp,
							E('div', { class: 'jc-seg-sm' }, [ ulUnitM, ulUnitK ])
						]),
						E('div', { style: 'display:flex; flex-wrap:wrap; gap:5px;' }, ulChips),
						errEl
					]),
					devs.length ? E('div', { class: 'jc-m3-dlg-exempt' }, [
						E('div', { style: 'font-size:11.5px; font-weight:700; margin-bottom:7px; display:flex; justify-content:space-between; align-items:center; gap:8px; flex-wrap:wrap;' }, [
							E('span', {}, [ '★ Optional: Exempt devices that keep FULL speed', exCountEl ]),
							E('span', { style: 'display:inline-flex; gap:5px; align-items:center;' }, [
								E('button', { type: 'button', class: 'jc-copy-btn', style: 'margin:0;', click: function() { setAllEx(true); } }, [ 'All' ]),
								E('button', { type: 'button', class: 'jc-copy-btn', style: 'margin:0;', click: function() { setAllEx(false); } }, [ 'None' ])
							])
						]),
						E('div', { style: 'display:flex; flex-wrap:wrap; gap:6px;' }, devPills)
					]) : E('div', { style: 'font-size:11.5px; opacity:0.8; margin-top:8px;' }, [
						'Tip: Mark your admin PC/TV as "★ Exempt from Global Speed Limit" inside ⚙ Controls if it needs full bandwidth.'
					])
				]),
				E('div', { class: 'jc-m3-dlg-ftr' }, [
					E('button', { type: 'button', class: 'jc-m3-btn', click: closeDlg }, [ 'Cancel' ]),
					(gsl && gsl.enabled) ? E('button', {
						type: 'button',
						class: 'jc-m3-btn tonal',
						click: function() {
							closeDlg();
							callSetGlobalSpeedLimit('0', mode, scope, '', '', -1, -1, '', '', '', '').then(function(r) {
								jcToast((r && r.message) || 'Global speed limit disabled.', 'info');
								self.refreshUsageNow();
							});
						}
					}, [ '↺ Disable Limit' ]) : E([]),
					E('button', {
						type: 'button',
						class: 'jc-m3-btn filled',
						click: function() {
							var dk = toKbps(dlInp.value, dlUnit);
							var uk = toKbps(ulInp.value, ulUnit);
							if (dk === 0 && uk === 0) {
								errEl.textContent = 'Set at least a Download or Upload speed limit (or click Disable Limit).';
								errEl.style.display = 'block';
								return;
							}
							var exMacs = Object.keys(exSet);
							var extraCidrs = cidrsInp.value.trim();
							closeDlg();
							callSetGlobalSpeedLimit('1', mode, scope, extraCidrs, '1', dk, uk, '', '', exMacs.join(','), '1').then(function(r) {
								if (r && r.ok) {
									var msg = r.message || 'Global speed limit applied.';
									if (r.applied && r.applied.offload_paused) msg += ' (PPE offload paused for accurate shaping.)';
									jcToast(msg, 'info');
								} else {
									jcToast((r && r.error) || 'Failed to apply global speed limit.', 'error');
								}
								self.refreshUsageNow();
							});
						}
					}, [ '⚡ Apply Speed Limit' ])
				])
			])
		]);
		document.body.appendChild(bg);
		window.addEventListener('keydown', onKey);
	},

	buildCtrlDrawerRow: function(dev) {
		var self = this;
		var mac = dev.mac;
		var dr = this.ctrlDrafts[mac];
		if (!dr) return E([]);
		var c = dev.control || {};
		var dayNames = [ 'Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat' ];

		var dlPresets = [
			{ l: 'Unlim', v: '', u: 'mbps' },
			{ l: '512K', v: '512', u: 'kbps' },
			{ l: '1M', v: '1', u: 'mbps' },
			{ l: '2M', v: '2', u: 'mbps' },
			{ l: '5M', v: '5', u: 'mbps' },
			{ l: '10M', v: '10', u: 'mbps' },
			{ l: '25M', v: '25', u: 'mbps' },
			{ l: '50M', v: '50', u: 'mbps' }
		];

		var nowD = new Date();
		var tomorrow7 = new Date(nowD.getFullYear(), nowD.getMonth(), nowD.getDate() + 1, 7, 0, 0);
		var minsTo7 = Math.max(15, Math.round((tomorrow7.getTime() - nowD.getTime()) / 60000));

		var dlSliderVal = (dr.down_val === '' || isNaN(parseFloat(dr.down_val))) ? 0 : Math.min(100, dr.down_unit === 'mbps' ? parseFloat(dr.down_val) : parseFloat(dr.down_val) / 1000);
		var ulSliderVal = (dr.up_val === '' || isNaN(parseFloat(dr.up_val))) ? 0 : Math.min(100, dr.up_unit === 'mbps' ? parseFloat(dr.up_val) : parseFloat(dr.up_val) / 1000);

		var dlInp = E('input', {
			id: 'jc_cd_dl_' + mac,
			type: 'number',
			min: '0',
			step: '0.5',
			style: 'width:82px; flex-shrink:0;',
			placeholder: '∞',
			value: dr.down_val,
			input: function(ev) {
				dr.down_val = ev.target.value; dr.dirty = true;
				var sl = document.getElementById('jc_cd_dlsl_' + mac);
				if (sl) {
					var v = parseFloat(ev.target.value) || 0;
					sl.value = String(Math.min(100, dr.down_unit === 'mbps' ? v : v / 1000));
				}
			}
		});
		var dlSlider = E('input', {
			id: 'jc_cd_dlsl_' + mac,
			type: 'range',
			min: '0',
			max: '100',
			step: '1',
			class: 'jc-ctrl-range',
			value: String(Math.round(dlSliderVal)),
			input: function(ev) {
				var v = parseInt(ev.target.value, 10) || 0;
				dr.down_unit = 'mbps';
				dr.down_val = v > 0 ? String(v) : '';
				dr.dirty = true;
				dlInp.value = dr.down_val;
			}
		});
		var ulInp = E('input', {
			id: 'jc_cd_ul_' + mac,
			type: 'number',
			min: '0',
			step: '0.5',
			style: 'width:82px; flex-shrink:0;',
			placeholder: '∞',
			value: dr.up_val,
			input: function(ev) {
				dr.up_val = ev.target.value; dr.dirty = true;
				var sl = document.getElementById('jc_cd_ulsl_' + mac);
				if (sl) {
					var v = parseFloat(ev.target.value) || 0;
					sl.value = String(Math.min(100, dr.up_unit === 'mbps' ? v : v / 1000));
				}
			}
		});
		var ulSlider = E('input', {
			id: 'jc_cd_ulsl_' + mac,
			type: 'range',
			min: '0',
			max: '100',
			step: '1',
			class: 'jc-ctrl-range',
			value: String(Math.round(ulSliderVal)),
			input: function(ev) {
				var v = parseInt(ev.target.value, 10) || 0;
				dr.up_unit = 'mbps';
				dr.up_val = v > 0 ? String(v) : '';
				dr.dirty = true;
				ulInp.value = dr.up_val;
			}
		});

		var leaseIpInp = E('input', {
			id: 'jc_cd_lip_' + mac,
			type: 'text',
			style: 'flex:1; min-width:128px;',
			placeholder: 'e.g. 192.168.1.50',
			value: dr.lease_ip,
			input: function(ev) { dr.lease_ip = ev.target.value; }
		});
		var leaseNameInp = E('input', {
			id: 'jc_cd_lnm_' + mac,
			type: 'text',
			style: 'flex:1; min-width:110px;',
			placeholder: 'DHCP name',
			value: dr.lease_name,
			input: function(ev) { dr.lease_name = ev.target.value; }
		});

		var schedDaysSet = dr.sched_days || [0,1,2,3,4,5,6];

		return E('tr', { class: 'jc-ctrl-drawer-row' }, [
			E('td', { colspan: '8' }, [
				E('div', { class: 'jc-ctrl-drawer' }, [
					E('div', { class: 'jc-ctrl-top' }, [
						E('div', { style: 'display:flex; flex-wrap:wrap; gap:8px; align-items:center;' }, [
							E('strong', { style: 'font-size:14.5px; color:#f8fafc;' }, [ '⚙ Admin Controls — ' + (dev.hostname || mac) ]),
							E('span', { class: 'jc-mono', style: 'font-size:11px; opacity:0.78;' }, [ mac + (dev.ip ? (' • ' + dev.ip) : '') ]),
							E('span', { class: 'jc-pill ' + (dev.online ? 'ok' : '') }, [ dev.online ? ('Online • ' + (dev.port || '')) : 'Offline (applies on reconnect)' ]),
							c.dropped_pkts > 0 ? E('span', { class: 'jc-cbadge drop' }, [ '🛡 ' + c.dropped_pkts.toLocaleString() + ' pkts dropped' ]) : E([]),
							dr.dirty ? E('span', { class: 'jc-dirty-pill' }, [ '● Unsaved Changes' ]) : E([]),
							E('span', { class: 'jc-pill blue', style: 'font-size:10px;' }, [ 'Auto-refresh paused' ])
						]),
						E('button', {
							type: 'button',
							class: 'jc-m3-btn',
							style: 'height:28px; padding:0 10px;',
							click: function() { self.expandedCtrlMac = ''; delete self.ctrlDrafts[mac]; self.renderUsageDashboard(); }
						}, [ '✕ Close' ])
					]),

					E('div', { class: 'jc-ctrl-profiles' }, [
						E('span', { style: 'font-size:11.5px; font-weight:700; color:#94a3b8; margin-right:4px;' }, [ 'Quick Profiles:' ]),
						E('button', { type: 'button', class: 'jc-preset-chip', click: function() { self.applyCtrlProfile(mac, 'kids'); } }, [ '👶 Kids Mode' ]),
						E('button', { type: 'button', class: 'jc-preset-chip', click: function() { self.applyCtrlProfile(mac, 'gaming'); } }, [ '🎮 Gaming Boost' ]),
						E('button', { type: 'button', class: 'jc-preset-chip', click: function() { self.applyCtrlProfile(mac, 'guest'); } }, [ '👤 Guest Cap' ]),
						E('button', { type: 'button', class: 'jc-preset-chip', click: function() { self.applyCtrlProfile(mac, 'iot'); } }, [ '📺 Smart TV / IoT' ]),
						E('button', { type: 'button', class: 'jc-preset-chip', click: function() { self.applyCtrlProfile(mac, 'work'); } }, [ '🏢 Work Laptop' ]),
						E('span', { style: 'font-size:10.5px; color:#64748b; margin-left:auto;' }, [ 'Select a template, review below, then click Save & Apply' ])
					]),

					E('div', { class: 'jc-ctrl-grid' }, [
						E('div', { class: 'jc-ctrl-box' }, [
							E('h4', {}, [ E('span', {}, [ '🛡 Access Control & Instant Pause' ]), E('span', { style: 'font-size:10.5px; opacity:0.65; font-weight:500;' }, [ 'L2/L3 enforced' ]) ]),
							self.makeCtrlSwitch(dr.blocked, 'Block Device (Cut ALL Wi-Fi & LAN)', 'danger-sw', function(v) { dr.blocked = v; dr.dirty = true; }),
							self.makeCtrlSwitch(dr.internet_disabled, ((this.usageData && this.usageData.global_www_block && this.usageData.global_www_block.scope === 'lan_only') ? 'Disable WWW (This Router LAN Only)' : 'Disable WWW (Intranet / Local Only)'), 'warn-sw', function(v) { dr.internet_disabled = v; dr.dirty = true; }),
							self.makeCtrlSwitch(dr.www_exempt, '★ Exempt from Router-Wide WWW Block', '', function(v) { dr.www_exempt = v; dr.dirty = true; }),
							self.makeCtrlSwitch(dr.lan_isolated, 'Guest / LAN Isolation (Internet Only)', '', function(v) { dr.lan_isolated = v; dr.dirty = true; }),
							E('div', { style: 'font-size:11px; opacity:0.8; margin-top:2px;' }, [
								'Quick Temporary Pause' + (c.paused ? (' — active: ' + fmtPauseLeft(c.pause_remaining_s) + ' left') : ':')
							]),
							E('div', { class: 'jc-ctrl-row' }, [
								E('button', { type: 'button', class: 'jc-preset-chip', click: function() { self.quickPauseMinutes(dev, 30); } }, [ '30m' ]),
								E('button', { type: 'button', class: 'jc-preset-chip', click: function() { self.quickPauseMinutes(dev, 60); } }, [ '1h' ]),
								E('button', { type: 'button', class: 'jc-preset-chip', click: function() { self.quickPauseMinutes(dev, 120); } }, [ '2h' ]),
								E('button', { type: 'button', class: 'jc-preset-chip', click: function() { self.quickPauseMinutes(dev, minsTo7); } }, [ 'Until 7 AM' ]),
								(c.paused || c.internet_disabled) ? E('button', { type: 'button', class: 'jc-preset-chip active', click: function() { self.quickPauseMinutes(dev, 0); } }, [ '▶ Resume Now' ]) : E([])
							]),
							E('div', { class: 'jc-ctrl-row', style: 'margin-top:2px;' }, [
								E('button', {
									type: 'button',
									class: 'jc-m3-btn tonal',
									style: 'height:29px; font-size:11.5px;',
									click: function() { self.quickKickDevice(dev); }
								}, [ '⏏ Kick Wi-Fi Client' ]),
								!dev.online ? E('button', {
									type: 'button',
									class: 'jc-m3-btn',
									style: 'height:29px; font-size:11.5px;',
									title: 'Send Wake-on-LAN magic packet to this MAC',
									click: function() { self.quickWolDevice(dev); }
								}, [ '⚡ Wake (WoL)' ]) : E([])
							])
						]),

						E('div', { class: 'jc-ctrl-box' }, [
							E('h4', {}, [ E('span', {}, [ '⚡ Speed Limiter & Priority QoS' ]), E('span', { style: 'font-size:10.5px; opacity:0.65; font-weight:500;' }, [ 'HTB + fq_codel' ]) ]),
							E('div', { class: 'jc-ctrl-row nowrap' }, [
								E('span', { style: 'font-size:11.5px; font-weight:600; width:64px; flex-shrink:0;' }, [ 'Download' ]),
								dlSlider,
								dlInp,
								E('div', { class: 'jc-seg-sm', style: 'flex-shrink:0;' }, [
									E('button', { type: 'button', class: dr.down_unit === 'mbps' ? 'active' : '', click: function() { dr.down_unit = 'mbps'; dr.dirty = true; self.renderUsageDashboard(); } }, [ 'Mbps' ]),
									E('button', { type: 'button', class: dr.down_unit === 'kbps' ? 'active' : '', click: function() { dr.down_unit = 'kbps'; dr.dirty = true; self.renderUsageDashboard(); } }, [ 'Kbps' ])
								])
							]),
							E('div', { class: 'jc-ctrl-row' }, dlPresets.map(function(p) {
								var act = (dr.down_val === p.v && dr.down_unit === p.u);
								return E('button', {
									type: 'button',
									class: 'jc-preset-chip' + (act ? ' active' : ''),
									click: function() { dr.down_val = p.v; dr.down_unit = p.u; dr.dirty = true; self.renderUsageDashboard(); }
								}, [ p.l ]);
							})),
							E('div', { class: 'jc-ctrl-row nowrap', style: 'margin-top:4px;' }, [
								E('span', { style: 'font-size:11.5px; font-weight:600; width:64px; flex-shrink:0;' }, [ 'Upload' ]),
								ulSlider,
								ulInp,
								E('div', { class: 'jc-seg-sm', style: 'flex-shrink:0;' }, [
									E('button', { type: 'button', class: dr.up_unit === 'mbps' ? 'active' : '', click: function() { dr.up_unit = 'mbps'; dr.dirty = true; self.renderUsageDashboard(); } }, [ 'Mbps' ]),
									E('button', { type: 'button', class: dr.up_unit === 'kbps' ? 'active' : '', click: function() { dr.up_unit = 'kbps'; dr.dirty = true; self.renderUsageDashboard(); } }, [ 'Kbps' ])
								])
							]),
							E('div', { class: 'jc-ctrl-row' }, dlPresets.map(function(p) {
								var act = (dr.up_val === p.v && dr.up_unit === p.u);
								return E('button', {
									type: 'button',
									class: 'jc-preset-chip' + (act ? ' active' : ''),
									click: function() { dr.up_val = p.v; dr.up_unit = p.u; dr.dirty = true; self.renderUsageDashboard(); }
								}, [ p.l ]);
							})),
							E('div', { class: 'jc-ctrl-row', style: 'margin-top:4px; justify-content:space-between;' }, [
								E('span', { style: 'font-size:11.5px; font-weight:600;' }, [ 'QoS Priority Tier' ]),
								E('div', { class: 'jc-seg-sm' }, [
									E('button', { type: 'button', class: dr.priority === 'high' ? 'active' : '', click: function() { dr.priority = 'high'; dr.dirty = true; self.renderUsageDashboard(); } }, [ '★ High' ]),
									E('button', { type: 'button', class: dr.priority === 'normal' ? 'active' : '', click: function() { dr.priority = 'normal'; dr.dirty = true; self.renderUsageDashboard(); } }, [ 'Normal' ]),
									E('button', { type: 'button', class: dr.priority === 'low' ? 'active' : '', click: function() { dr.priority = 'low'; dr.dirty = true; self.renderUsageDashboard(); } }, [ '▾ Low' ])
								])
							]),
							self.makeCtrlSwitch(dr.speed_exempt, '★ Exempt from Global Speed Limit', '', function(v) { dr.speed_exempt = v; dr.dirty = true; })
						]),

						E('div', { class: 'jc-ctrl-box' }, [
							E('h4', {}, [ E('span', {}, [ '🔒 Protocol & Port Firewall' ]), E('span', { style: 'font-size:10.5px; opacity:0.65; font-weight:500;' }, [ 'Per-device rules' ]) ]),
							self.makeCtrlSwitch(dr.force_dns, 'Force Router DNS (Block DoT 853 & Ext-DNS 53)', '', function(v) { dr.force_dns = v; dr.dirty = true; }),
							self.makeCtrlSwitch(dr.block_p2p, 'Block P2P / BitTorrent Ports', '', function(v) { dr.block_p2p = v; dr.dirty = true; }),
							self.makeCtrlSwitch(dr.block_quic, 'Block QUIC / HTTP3 (UDP 443)', '', function(v) { dr.block_quic = v; dr.dirty = true; }),
							self.makeCtrlSwitch(dr.web_only, 'Strict Web-Only (HTTP/S, DNS & NTP only)', 'warn-sw', function(v) { dr.web_only = v; dr.dirty = true; }),
							E('div', { class: 'jc-ctrl-row nowrap', style: 'margin-top:2px;' }, [
								E('span', { style: 'font-size:11.5px; font-weight:600; white-space:nowrap;' }, [ 'Block Ports:' ]),
								E('input', {
									id: 'jc_cd_bp_' + mac,
									type: 'text',
									style: 'flex:1;',
									placeholder: 'e.g. 22, 3389, 5000-5050',
									value: dr.blocked_ports,
									input: function(ev) { dr.blocked_ports = ev.target.value; dr.dirty = true; }
								})
							])
						]),

						E('div', { class: 'jc-ctrl-box' }, [
							E('h4', {}, [ E('span', {}, [ '🕐 Schedule, Quota, Static IP & Notes' ]), E('span', { style: 'font-size:10.5px; opacity:0.65; font-weight:500;' }, [ 'Auto-enforced' ]) ]),
							self.makeCtrlSwitch(dr.sched_enabled, 'Pause Internet on Bedtime Schedule', 'warn-sw', function(v) { dr.sched_enabled = v; dr.dirty = true; }),
							E('div', { class: 'jc-ctrl-row nowrap' }, [
								E('span', { style: 'font-size:11.5px;' }, [ 'From' ]),
								E('input', {
									type: 'time',
									style: 'flex:1;',
									value: dr.sched_start,
									change: function(ev) { dr.sched_start = ev.target.value; dr.dirty = true; }
								}),
								E('span', { style: 'font-size:11.5px;' }, [ 'To' ]),
								E('input', {
									type: 'time',
									style: 'flex:1;',
									value: dr.sched_end,
									change: function(ev) { dr.sched_end = ev.target.value; dr.dirty = true; }
								})
							]),
							E('div', { class: 'jc-ctrl-row' }, dayNames.map(function(dn, idx) {
								var on = schedDaysSet.indexOf(idx) >= 0;
								return E('button', {
									type: 'button',
									class: 'jc-day-chip' + (on ? ' active' : ''),
									click: function() {
										var pos = dr.sched_days.indexOf(idx);
										if (pos >= 0) { if (dr.sched_days.length > 1) dr.sched_days.splice(pos, 1); }
										else { dr.sched_days.push(idx); dr.sched_days.sort(); }
										dr.dirty = true;
										self.renderUsageDashboard();
									}
								}, [ dn ]);
							})),
							E('div', { class: 'jc-ctrl-row' }, [
								E('button', { type: 'button', class: 'jc-preset-chip', click: function() { dr.sched_days = [0,1,2,3,4,5,6]; dr.dirty = true; self.renderUsageDashboard(); } }, [ 'Every Day' ]),
								E('button', { type: 'button', class: 'jc-preset-chip', click: function() { dr.sched_days = [1,2,3,4,5]; dr.dirty = true; self.renderUsageDashboard(); } }, [ 'Weekdays' ]),
								E('button', { type: 'button', class: 'jc-preset-chip', click: function() { dr.sched_days = [0,6]; dr.dirty = true; self.renderUsageDashboard(); } }, [ 'Weekends' ])
							]),
							E('div', { class: 'jc-ctrl-row nowrap', style: 'margin-top:4px;' }, [
								E('span', { style: 'font-size:11.5px; font-weight:600; width:48px; flex-shrink:0;' }, [ 'Quota' ]),
								E('input', {
									id: 'jc_cd_qt_' + mac,
									type: 'number',
									min: '0',
									style: 'width:94px; flex-shrink:0;',
									placeholder: 'MB (0=∞)',
									value: dr.quota_mb,
									input: function(ev) { dr.quota_mb = ev.target.value; dr.dirty = true; }
								}),
								E('select', {
									style: 'flex:1;',
									change: function(ev) { dr.quota_period = ev.target.value; dr.dirty = true; }
								}, [
									mkOpt('daily', 'Daily', dr.quota_period === 'daily'),
									mkOpt('total', 'Total Cycle', dr.quota_period === 'total')
								]),
								E('select', {
									style: 'flex:1;',
									change: function(ev) { dr.quota_action = ev.target.value; dr.dirty = true; }
								}, [
									mkOpt('pause', 'Auto-Pause', dr.quota_action === 'pause'),
									mkOpt('alert', 'Alert Only', dr.quota_action === 'alert')
								])
							]),
							E('div', { class: 'jc-ctrl-row nowrap', style: 'margin-top:2px;' }, [
								leaseIpInp,
								leaseNameInp,
								E('button', {
									type: 'button',
									class: 'jc-preset-chip active',
									style: 'flex-shrink:0; height:32px; padding:0 11px;',
									click: function() { self.saveStaticLease(dev, dr.lease_ip, dr.lease_name, false); }
								}, [ dev.is_reserved ? '📌 Update IP' : '📌 Reserve IP' ]),
								dev.is_reserved ? E('button', {
									type: 'button',
									class: 'jc-preset-chip',
									style: 'flex-shrink:0; height:32px;',
									click: function() { self.saveStaticLease(dev, '', '', true); }
								}, [ '✕' ]) : E([])
							]),
							E('input', {
								id: 'jc_cd_nt_' + mac,
								type: 'text',
								style: 'width:100%;',
								placeholder: 'Admin note (e.g. Kids TV, Guest phone, Office PC)...',
								value: dr.notes,
								input: function(ev) { dr.notes = ev.target.value; dr.dirty = true; }
							})
						])
					]),

					E('div', { class: 'jc-ctrl-foot' }, [
						E('button', {
							type: 'button',
							class: 'jc-m3-btn danger',
							click: function() { self.resetDeviceControls(dev); }
						}, [ '↺ Reset All Controls for Device' ]),
						E('div', { style: 'display:flex; gap:8px; flex-wrap:wrap; align-items:center;' }, [
							E('button', {
								type: 'button',
								class: 'jc-m3-btn',
								click: function() { self.expandedCtrlMac = ''; delete self.ctrlDrafts[mac]; self.renderUsageDashboard(); }
							}, [ 'Cancel' ]),
							E('button', {
								type: 'button',
								class: 'jc-m3-btn filled',
								click: function() { self.saveCtrlDrawer(dev); }
							}, [ '✓ Save & Apply Controls' ])
						])
					])
				])
			])
		]);
	},

	renameDevicePrompt: function(dev) {
		var self = this;
		var cur = dev.has_alias ? dev.hostname : '';
		var inp = E('input', {
			type: 'text',
			class: 'jc-m3-input',
			style: 'width:100%; max-width:360px;',
			value: cur,
			placeholder: 'Friendly name (leave blank to clear alias)'
		});
		ui.showModal('Rename Device — ' + dev.mac, [
			E('p', { style: 'margin-bottom:8px; font-size:13px;' }, [
				'Set a custom alias stored persistently on the router (works in all modes including Bridge/Repeater):'
			]),
			inp,
			E('div', { class: 'right', style: 'margin-top:14px; display:flex; gap:8px; justify-content:flex-end;' }, [
				E('button', { type: 'button', class: 'jc-m3-btn', click: ui.hideModal }, [ 'Cancel' ]),
				E('button', {
					type: 'button',
					class: 'jc-m3-btn filled',
					click: function() {
						callUsageAction('rename_device', dev.mac + '|' + inp.value.trim()).then(function(r) {
							ui.hideModal();
							if (!r || !r.ok) {
								jcToast((r && r.error) || 'Rename failed', 'danger');
								return;
							}
							jcToast(r.message, 'info');
							self.refreshUsageNow();
						});
					}
				}, [ 'Save Name' ])
			])
		]);
	},

	setQuotaPrompt: function(key, label) {
		var self = this;
		var curMb = this.quotasMb[key] || 0;
		var sel = E('select', { class: 'jc-m3-select', style: 'width:100%; max-width:320px;' }, [
			mkOpt('0', 'Unlimited (No Quota Alert)', curMb === 0),
			mkOpt('100', '100 MB', curMb === 100),
			mkOpt('250', '250 MB', curMb === 250),
			mkOpt('500', '500 MB', curMb === 500),
			mkOpt('1024', '1 GB (1024 MB)', curMb === 1024),
			mkOpt('2048', '2 GB', curMb === 2048),
			mkOpt('5120', '5 GB', curMb === 5120),
			mkOpt('10240', '10 GB', curMb === 10240),
			mkOpt('51200', '50 GB', curMb === 51200)
		]);
		var customInp = E('input', {
			type: 'number',
			class: 'jc-m3-input',
			style: 'width:140px; margin-left:8px;',
			placeholder: 'Custom MB',
			value: (curMb > 0 && [100,250,500,1024,2048,5120,10240,51200].indexOf(curMb) < 0) ? String(curMb) : ''
		});
		ui.showModal('Data Quota Alert — ' + label, [
			E('p', { style: 'margin-bottom:10px; font-size:13px;' }, [
				'Choose a consumption threshold for the active scope (turns amber at 80% and red at 100%):'
			]),
			E('div', { style: 'display:flex; flex-wrap:wrap; gap:8px; align-items:center;' }, [ sel, customInp ]),
			E('div', { class: 'right', style: 'margin-top:14px; display:flex; gap:8px; justify-content:flex-end;' }, [
				E('button', { type: 'button', class: 'jc-m3-btn', click: ui.hideModal }, [ 'Cancel' ]),
				E('button', {
					type: 'button',
					class: 'jc-m3-btn filled',
					click: function() {
						var v = customInp.value.trim() ? parseInt(customInp.value, 10) : parseInt(sel.value, 10);
						if (!v || v <= 0) delete self.quotasMb[key];
						else self.quotasMb[key] = v;
						try { localStorage.setItem('g2425g_usage_quotas_' + window.location.host, JSON.stringify(self.quotasMb)); } catch (e) {}
						ui.hideModal();
						self.renderUsageDashboard();
					}
				}, [ 'Apply Quota' ])
			])
		]);
	},

	getAutoDeviceBytes: function(d) {
		var mode = (this.usageData && this.usageData.mode) || '';
		var isL2 = (mode === 'ap_bridge' || mode === 'repeater_relayd');
		var hrx = d.hist_rx_bytes || 0, htx = d.hist_tx_bytes || 0;
		var srx = d.session_rx_bytes || 0, stx = d.session_tx_bytes || 0;
		if (!isL2 && (hrx + htx) > 0) {
			return { rx: hrx, tx: htx, total: hrx + htx };
		}
		var rx = Math.max(hrx, srx), tx = Math.max(htx, stx);
		return { rx: rx, tx: tx, total: rx + tx };
	},

	getScopedDeviceBytes: function(d) {
		var scope = this.usageScope;
		if (scope === 'nlbw') {
			var hrx = d.hist_rx_bytes || 0, htx = d.hist_tx_bytes || 0;
			return { rx: hrx, tx: htx, total: hrx + htx };
		}
		if (scope === 'session') {
			var srx = d.session_rx_bytes || 0, stx = d.session_tx_bytes || 0;
			return { rx: srx, tx: stx, total: srx + stx };
		}
		var ab = this.getAutoDeviceBytes(d);
		if (scope === 'baseline' && this.baseline && this.baseline.devices) {
			var b = this.baseline.devices[d.mac];
			if (b) {
				var drx = Math.max(0, ab.rx - (b.rx || 0));
				var dtx = Math.max(0, ab.tx - (b.tx || 0));
				return { rx: drx, tx: dtx, total: drx + dtx };
			}
		}
		return ab;
	},

	getScopedIfaceBytes: function(iface) {
		var rx = iface.rx_bytes || 0;
		var tx = iface.tx_bytes || 0;
		if (this.usageScope === 'baseline' && this.baseline && this.baseline.ifaces) {
			var b = this.baseline.ifaces[iface.name];
			if (b) {
				rx = Math.max(0, rx - (b.rx || 0));
				tx = Math.max(0, tx - (b.tx || 0));
			}
		}
		return { rx: rx, tx: tx, total: rx + tx };
	},

	setBaselineNow: function() {
		if (!this.usageData) return;
		var self = this;
		var snap = { ts: Date.now(), label: new Date().toLocaleTimeString(), ifaces: {}, devices: {} };
		(this.usageData.interfaces || []).forEach(function(it) {
			snap.ifaces[it.name] = { rx: it.rx_bytes || 0, tx: it.tx_bytes || 0 };
		});
		(this.usageData.devices || []).forEach(function(d) {
			var ab = self.getAutoDeviceBytes(d);
			snap.devices[d.mac] = { rx: ab.rx, tx: ab.tx };
		});
		this.baseline = snap;
		this.usageScope = 'baseline';
		try { localStorage.setItem('g2425g_usage_baseline_' + window.location.host, JSON.stringify(snap)); } catch (e) {}
		this.syncChipActiveStates();
		this.renderUsageDashboard();
		jcToast('Zero baseline captured at ' + snap.label + '. Showing Δ consumption from now.', 'info');
	},

	clearBaseline: function() {
		this.baseline = null;
		if (this.usageScope === 'baseline') this.usageScope = 'auto';
		try { localStorage.removeItem('g2425g_usage_baseline_' + window.location.host); } catch (e) {}
		this.syncChipActiveStates();
		this.renderUsageDashboard();
	},

	exportUsageCsv: function() {
		var u = this.usageData;
		if (!u) return;
		var rows = [];
		rows.push([ 'Section', 'Name/Hostname', 'MAC/Role', 'IP/Link', 'Download_Bytes', 'Upload_Bytes', 'Total_Bytes', 'Live_DL_Bps', 'Live_UL_Bps', 'Conns' ].join(','));
		var self = this;
		(u.interfaces || []).forEach(function(it) {
			var b = self.getScopedIfaceBytes(it);
			rows.push([
				'Interface',
				'"' + (it.label || it.name).replace(/"/g, '""') + '"',
				'"' + it.role + '"',
				'"' + (it.up ? (it.speed || 'UP') : 'DOWN') + '"',
				b.rx, b.tx, b.total, it.rx_bps || 0, it.tx_bps || 0, 0
			].join(','));
		});
		(u.devices || []).forEach(function(d) {
			if (self.focusMac && d.mac !== self.focusMac) return;
			var b = self.getScopedDeviceBytes(d);
			rows.push([
				d.is_self ? 'RouterSelf' : 'Device',
				'"' + (d.hostname || d.mac).replace(/"/g, '""') + '"',
				d.mac,
				'"' + (d.ip || '') + ' (' + (d.port || '') + ')"',
				b.rx, b.tx, b.total, d.rx_bps || 0, d.tx_bps || 0, d.conns || 0
			].join(','));
		});
		var blob = new Blob([ rows.join('\n') ], { type: 'text/csv;charset=utf-8;' });
		var a = document.createElement('a');
		a.href = URL.createObjectURL(blob);
		a.download = 'g2425g-' + (this.focusMac ? this.focusMac.replace(/:/g, '') : 'all') + '-' + new Date().toISOString().slice(0, 19).replace(/[:T]/g, '-') + '.csv';
		document.body.appendChild(a);
		a.click();
		document.body.removeChild(a);
	},

	openDeviceDetail: function(dev) {
		var self = this;
		ui.showModal('Device Inspector — ' + (dev.hostname || dev.mac), [
			E('p', { class: 'spinning' }, [ 'Loading live connections and protocol stats for ' + (dev.ip || dev.mac) + '...' ])
		]);
		return callUsageDetail(dev.mac, dev.ip || '', this.usagePeriod || '').then(function(det) {
			var metaPills = [
				E('span', { class: 'jc-pill blue jc-mono' }, [ 'MAC: ' + det.mac ]),
				det.ip ? E('span', { class: 'jc-pill ok jc-mono' }, [ 'IPv4: ' + det.ip ]) : E([]),
				det.ipv6 ? E('span', { class: 'jc-pill jc-mono' }, [ 'IPv6: ' + det.ipv6 ]) : E([])
			];
			if (det.wifi) {
				metaPills.push(E('span', { class: 'jc-pill violet' }, [
					(det.wifi.band || '').toUpperCase() + ' (' + (det.wifi.ssid || '') + ') • ' +
					det.wifi.signal + ' dBm • TX ' + det.wifi.tx_mbps + 'M / RX ' + det.wifi.rx_mbps + 'M'
				]));
			}
			var wifiCard = det.wifi ? E('div', { class: 'jc-upd-box', style: 'margin-bottom:12px;' }, [
				E('strong', {}, [ 'Wi-Fi PHY Diagnostics: ' ]),
				'Signal Avg: ' + (det.wifi.signal_avg != null ? det.wifi.signal_avg + ' dBm' : '—') +
				' | Expected Throughput: ' + (det.wifi.expected_mbps || 0) + ' Mbps' +
				' | Connected: ' + fmtDuration(det.wifi.connected_s || 0) +
				' | Inactive: ' + (det.wifi.inactive_ms || 0) + ' ms' +
				' | TX Retries / Failed: ' + (det.wifi.tx_retries || 0) + ' / ' + (det.wifi.tx_failed || 0)
			]) : E([]);

			var appRows = (det.apps || []).slice(0, 15).map(function(a) {
				return E('tr', {}, [
					E('td', {}, [ E('strong', {}, [ a.layer7 || 'Other' ]), ' ', E('span', { style: 'opacity:0.65; font-size:11px;' }, [ '(' + a.proto + ':' + a.port + ')' ]) ]),
					E('td', { class: 'jc-rate-dl' }, [ fmtBytes(a.rx_bytes) ]),
					E('td', { class: 'jc-rate-ul' }, [ fmtBytes(a.tx_bytes) ]),
					E('td', {}, [ fmtBytes(a.rx_bytes + a.tx_bytes) ]),
					E('td', {}, [ String(a.conns || 0) ])
				]);
			});

			var flowRows = (det.flows || []).map(function(f) {
				return E('tr', {}, [
					E('td', {}, [ E('span', { class: 'jc-mode-tag' }, [ f.proto ]), ' ', E('span', { style: 'font-size:11px; opacity:0.8;' }, [ f.state ]) ]),
					E('td', { class: 'jc-mono', style: 'font-size:11.5px;' }, [ ':' + f.local_port + ' → ' + f.remote_ip + ':' + f.remote_port ]),
					E('td', { class: 'jc-rate-dl' }, [ fmtBytes(f.rx_bytes) ]),
					E('td', { class: 'jc-rate-ul' }, [ fmtBytes(f.tx_bytes) ])
				]);
			});

			ui.showModal('Device Inspector — ' + (det.hostname || det.mac), [
				E('div', { style: 'display:flex; flex-wrap:wrap; gap:6px; margin-bottom:10px;' }, metaPills),
				wifiCard,
				E('h4', { style: 'margin:10px 0 6px 0;' }, [ 'Applications & Protocols (nlbwmon)' ]),
				E('div', { style: 'max-height:190px; overflow-y:auto; margin-bottom:12px;' }, [
					appRows.length ? E('table', { class: 'jc-tbl' }, [
						E('thead', {}, [ E('tr', {}, [ E('th', {}, [ 'Service / Port' ]), E('th', {}, [ 'Download' ]), E('th', {}, [ 'Upload' ]), E('th', {}, [ 'Total' ]), E('th', {}, [ 'Conns' ]) ]) ]),
						E('tbody', {}, appRows)
					]) : E('p', { style: 'opacity:0.75;' }, [ 'No nlbwmon protocol records yet for this host (or router is in L2 Bridge/Relayd mode).' ])
				]),
				E('h4', { style: 'margin:10px 0 6px 0;' }, [ 'Live Kernel Connections (' + flowRows.length + ' active flows)' ]),
				E('div', { style: 'max-height:220px; overflow-y:auto; margin-bottom:12px;' }, [
					flowRows.length ? E('table', { class: 'jc-tbl' }, [
						E('thead', {}, [ E('tr', {}, [ E('th', {}, [ 'Proto / State' ]), E('th', {}, [ 'Endpoint' ]), E('th', {}, [ 'Download' ]), E('th', {}, [ 'Upload' ]) ]) ]),
						E('tbody', {}, flowRows)
					]) : E('p', { style: 'opacity:0.75;' }, [ 'No active routed kernel conntrack flows right now.' ])
				]),
				E('div', { class: 'right', style: 'display:flex; gap:8px; justify-content:flex-end;' }, [
					E('button', { type: 'button', class: 'jc-m3-btn tonal', click: function() { ui.hideModal(); self.setFocusDevice(dev.mac); } }, [ 'Focus on Dashboard' ]),
					E('button', { type: 'button', class: 'jc-m3-btn', click: function() { self.renameDevicePrompt(dev); } }, [ 'Rename' ]),
					E('button', { type: 'button', class: 'jc-m3-btn tonal', click: function() { self.openDeviceDetail(dev); } }, [ 'Refresh' ]),
					E('button', { type: 'button', class: 'jc-m3-btn', click: ui.hideModal }, [ 'Close' ])
				])
			]);
		}).catch(function(err) {
			ui.showModal('Device Inspector Error', [
				E('p', {}, [ err.message ]),
				E('div', { class: 'right' }, [ E('button', { class: 'jc-m3-btn', click: ui.hideModal }, [ 'Close' ]) ])
			]);
		});
	},

	buildThroughputSvg: function(hist) {
		var w = 980, h = 162, padL = 68, padR = 14, padT = 14, padB = 24;
		var iw = w - padL - padR, ih = h - padT - padB;
		var maxVal = 10240;
		for (var i = 0; i < hist.length; i++) {
			if (hist[i].rx > maxVal) maxVal = hist[i].rx;
			if (hist[i].tx > maxVal) maxVal = hist[i].tx;
		}
		maxVal = maxVal * 1.15;
		var n = Math.max(hist.length, 2);
		var ptsRx = [], ptsTx = [];
		for (var j = 0; j < hist.length; j++) {
			var x = padL + (hist.length === 1 ? iw : (j / (n - 1)) * iw);
			var yRx = padT + ih - (hist[j].rx / maxVal) * ih;
			var yTx = padT + ih - (hist[j].tx / maxVal) * ih;
			ptsRx.push(x.toFixed(1) + ',' + yRx.toFixed(1));
			ptsTx.push(x.toFixed(1) + ',' + yTx.toFixed(1));
		}
		var rxArea = ptsRx.length ? (padL + ',' + (padT + ih) + ' ' + ptsRx.join(' ') + ' ' + (padL + (hist.length === 1 ? iw : ((hist.length - 1) / (n - 1)) * iw)).toFixed(1) + ',' + (padT + ih)) : '';
		var gridLines = [ 0, 0.5, 1 ].map(function(f) {
			var y = (padT + ih * (1 - f)).toFixed(1);
			var lbl = fmtRate(maxVal * f);
			return '<line x1="' + padL + '" y1="' + y + '" x2="' + (w - padR) + '" y2="' + y + '" stroke="rgba(168,199,250,0.16)" stroke-dasharray="4,4"/>' +
				'<text x="' + (padL - 8) + '" y="' + (Number(y) + 4) + '" fill="#94a3b8" font-size="10.5" text-anchor="end">' + lbl + '</text>';
		}).join('');
		var timeAxis = '<text x="' + padL + '" y="' + (h - 4) + '" fill="#64748b" font-size="10">Oldest</text>' +
			'<text x="' + (padL + iw / 2) + '" y="' + (h - 4) + '" fill="#64748b" font-size="10" text-anchor="middle">' + hist.length + ' samples captured</text>' +
			'<text x="' + (w - padR) + '" y="' + (h - 4) + '" fill="#94a3b8" font-size="10" text-anchor="end">Live Now</text>';

		var svgStr = '<svg viewBox="0 0 ' + w + ' ' + h + '" style="width:100%; height:162px; display:block;">' +
			gridLines + timeAxis +
			(rxArea ? '<polygon points="' + rxArea + '" fill="rgba(56,189,248,0.18)"/>' : '') +
			(ptsRx.length > 1 ? '<polyline fill="none" stroke="#38bdf8" stroke-width="2.4" stroke-linejoin="round" points="' + ptsRx.join(' ') + '"/>' : '') +
			(ptsTx.length > 1 ? '<polyline fill="none" stroke="#d8b4fe" stroke-width="2" stroke-dasharray="5,3" stroke-linejoin="round" points="' + ptsTx.join(' ') + '"/>' : '') +
			'</svg>';
		var wrap = E('div', {});
		wrap.innerHTML = svgStr;
		return wrap;
	},

	refreshUsageNow: function() {
		var self = this;
		var ae = document.activeElement;
		if (this.expandedCtrlMac || (ae && ae.id === 'jc_dns_doms')) return Promise.resolve();
		return callUsage(this.usagePeriod || '', this.focusMac || '').then(function(u) {
			if (!u || !u.interfaces) return;
			self.usageData = u;
			var up = u.uplink_summary || {};
			var rxBps = up.rx_bps || 0;
			var txBps = up.tx_bps || 0;
			if (rxBps > self.peakRxBps) self.peakRxBps = rxBps;
			if (txBps > self.peakTxBps) self.peakTxBps = txBps;
			self.rateHistory.push({ rx: rxBps, tx: txBps, t: Date.now() });
			if (self.rateHistory.length > 60) self.rateHistory.shift();

			(u.devices || []).forEach(function(d) {
				if (!self.deviceRateHistory[d.mac]) self.deviceRateHistory[d.mac] = [];
				self.deviceRateHistory[d.mac].push({ rx: d.rx_bps || 0, tx: d.tx_bps || 0, t: Date.now() });
				if (self.deviceRateHistory[d.mac].length > 60) self.deviceRateHistory[d.mac].shift();
			});

			var badge = document.getElementById('jc_nav_live_pill');
			if (badge) {
				badge.textContent = 'Live: ↓ ' + fmtRate(rxBps) + '  |  ↑ ' + fmtRate(txBps);
			}
			self.renderUsageDashboard();
		}).catch(function() {});
	},

	renderUsageDashboard: function() {
		var self = this;
		var container = document.getElementById('jc_usage_body');
		var u = this.usageData;
		if (!container) return;
		if (!u) {
			swapPreserveScroll(container, [ E('div', { class: 'jc-card' }, [ 'Loading real-time Material 3 telemetry...' ]) ]);
			return;
		}

		var allDevs = u.devices || [];
		var focNorm = (this.focusMac || '').toUpperCase();
		var focusDev = focNorm ? allDevs.find(function(d) { return (d.mac || '').toUpperCase() === focNorm; }) : null;
		if (focNorm && !focusDev) {
			this.focusMac = '';
			focNorm = '';
			try { localStorage.removeItem('g2425g_focus_mac_' + window.location.host); } catch (e) {}
		}

		// Sync Focus Device Selector stably (only rebuilding DOM options if device list changed)
		var focSel = document.getElementById('jc_u_focus');
		if (focSel && document.activeElement !== focSel) {
			var focItems = [ { v: '', t: 'All Connected Devices (Router-Wide)' } ];
			allDevs.forEach(function(d) {
				if (d.is_self && !self.showSelfDevices) return;
				var stDot = d.online ? '🟢 ' : '⚪ ';
				var label = stDot + (d.hostname || d.mac) + ' (' + (d.ip || d.mac) + ' • ' + (d.port || 'Offline') + ' • ' + fmtBytes(self.getScopedDeviceBytes(d).total) + ')';
				focItems.push({ v: d.mac, t: label });
			});
			syncSelectOptions(focSel, focItems, this.focusMac);
		}

		// Populate Period selector stably
		var perSel = document.getElementById('jc_u_period');
		if (perSel && document.activeElement !== perSel) {
			var perItems = [ { v: '', t: 'Current Cycle' } ];
			(u.nlbw_periods || []).forEach(function(p) {
				perItems.push({ v: p, t: p });
			});
			syncSelectOptions(perSel, perItems, this.usagePeriod || '');
		}

		// Populate Port/Radio Filter selector dynamically & stably
		var portSel = document.getElementById('jc_u_portflt');
		if (portSel && document.activeElement !== portSel) {
			var portChoices = [ { v: 'all', t: 'Port/Band: All' }, { v: '5G Wi-Fi', t: '5 GHz Wi-Fi' }, { v: '2.4G Wi-Fi', t: '2.4 GHz Wi-Fi' } ];
			var seenP = { '5G Wi-Fi': true, '2.4G Wi-Fi': true };
			(u.interfaces || []).forEach(function(it) {
				if (/^lan\d+$/.test(it.name)) {
					var lbl = it.name.toUpperCase();
					if (!seenP[lbl]) { seenP[lbl] = true; portChoices.push({ v: lbl, t: 'Wired ' + lbl }); }
				}
			});
			allDevs.forEach(function(d) {
				if (d.port && d.port !== 'Offline' && !seenP[d.port]) {
					seenP[d.port] = true;
					portChoices.push({ v: d.port, t: d.port });
				}
			});
			syncSelectOptions(portSel, portChoices, this.usagePortFilter || 'all');
		}

		// Populate Application/Protocol Filter dynamically & stably
		var appSel = document.getElementById('jc_u_appflt');
		if (appSel && document.activeElement !== appSel) {
			var appItems = [ { v: 'all', t: 'App/Proto: All' } ];
			(u.protocols || []).forEach(function(p) {
				if (p.name) appItems.push({ v: p.name, t: p.name + ' (' + fmtBytes((p.rx_bytes || 0) + (p.tx_bytes || 0)) + ')' });
			});
			syncSelectOptions(appSel, appItems, this.usageAppFilter || 'all');
		}

		var nlbwRefSel = document.getElementById('jc_u_nlbw_ref');
		if (nlbwRefSel && u.nlbw_refresh) nlbwRefSel.value = u.nlbw_refresh;

		// Update M3 Filter Chip live counts & active states
		var gwbTop = u.global_www_block || { enabled: false, scope: 'intranet', allow_cidrs: [], exempt_macs: [], dropped_pkts: 0 };
		var gwbOn = !!gwbTop.enabled;
		var gslTop = u.global_speed_limit || { enabled: false, mode: 'shared', scope: 'www_only', allow_cidrs: [], down_kbps: 0, up_kbps: 0, exempt_macs: [] };
		var gslOn = !!gslTop.enabled;
		var basePool = allDevs.filter(function(d) { return self.showSelfDevices || !d.is_self; });
		var cnts = {
			all: basePool.length,
			online: basePool.filter(function(d) { return d.online; }).length,
			wired: basePool.filter(function(d) { return d.conn_type === 'wired'; }).length,
			wifi5: basePool.filter(function(d) { return d.conn_type === 'wifi5'; }).length,
			wifi2: basePool.filter(function(d) { return d.conn_type === 'wifi2'; }).length,
			active_now: basePool.filter(function(d) { return (d.rx_bps || 0) + (d.tx_bps || 0) > 1024; }).length,
			offline: basePool.filter(function(d) { return !d.online; }).length,
			blocked: basePool.filter(function(d) { return !!(d.control && d.control.blocked); }).length,
			paused: basePool.filter(function(d) {
				var c0 = d.control || {};
				return !!(c0.internet_off || c0.paused || c0.internet_disabled || (gwbOn && !d.is_self && !c0.blocked && !c0.www_exempt));
			}).length,
			limited: basePool.filter(function(d) { return !!(d.control && ((d.control.down_kbps || 0) > 0 || (d.control.up_kbps || 0) > 0)); }).length,
			high_prio: basePool.filter(function(d) { return !!(d.control && d.control.priority === 'high'); }).length,
			scheduled: basePool.filter(function(d) { return !!(d.control && d.control.schedule && d.control.schedule.enabled); }).length,
			reserved: basePool.filter(function(d) { return !!d.is_reserved; }).length
		};
		document.querySelectorAll('.jc-m3-chip[data-flt]').forEach(function(ch) {
			var k = ch.getAttribute('data-flt');
			var cEl = ch.querySelector('.jc-chip-cnt');
			if (cEl && cnts[k] != null) cEl.textContent = '(' + cnts[k] + ')';
		});
		this.syncChipActiveStates();

		var up = u.uplink_summary || {};
		var upIf = (u.interfaces || []).find(function(x) { return x.name === u.uplink_iface; });
		var upBytes = upIf ? this.getScopedIfaceBytes(upIf) : { rx: up.rx_bytes || 0, tx: up.tx_bytes || 0, total: (up.rx_bytes || 0) + (up.tx_bytes || 0) };
		var modeMeta = MODE_CARDS.find(function(c) { return c.id === u.mode; }) || { title: u.mode };

		var clientDevs = basePool;
		var onlineCount = cnts.online;
		var sumDevRx = 0, sumDevTx = 0;
		clientDevs.forEach(function(d) {
			if (d.is_self) return;
			var b = self.getScopedDeviceBytes(d);
			sumDevRx += b.rx;
			sumDevTx += b.tx;
		});
		var shareDenom = Math.max(sumDevRx + sumDevTx, 1);

		// KPI + Chart Target: Specific Focused Device OR Router-Wide
		var kpiConsRx = 0, kpiConsTx = 0, kpiRateRx = 0, kpiRateTx = 0, chartHist = this.rateHistory;
		var kpiPeakRx = 0, kpiPeakTx = 0, kpiAvgRx = 0, kpiAvgTx = 0;
		var quotaKey = focusDev ? focusDev.mac : '_ROUTER_';
		var quotaLimitMb = this.quotasMb[quotaKey] || 0;

		if (focusDev) {
			var fb = this.getScopedDeviceBytes(focusDev);
			kpiConsRx = fb.rx; kpiConsTx = fb.tx;
			kpiRateRx = focusDev.rx_bps || 0; kpiRateTx = focusDev.tx_bps || 0;
			chartHist = this.deviceRateHistory[focusDev.mac] || [ { rx: kpiRateRx, tx: kpiRateTx } ];
		} else {
			kpiConsRx = (this.usageScope === 'nlbw') ? sumDevRx : (upBytes.rx || sumDevRx);
			kpiConsTx = (this.usageScope === 'nlbw') ? sumDevTx : (upBytes.tx || sumDevTx);
			kpiRateRx = up.rx_bps || 0; kpiRateTx = up.tx_bps || 0;
		}
		var kpiTotal = kpiConsRx + kpiConsTx;
		chartHist.forEach(function(h) {
			if (h.rx > kpiPeakRx) kpiPeakRx = h.rx;
			if (h.tx > kpiPeakTx) kpiPeakTx = h.tx;
			kpiAvgRx += h.rx; kpiAvgTx += h.tx;
		});
		if (chartHist.length > 0) {
			kpiAvgRx = kpiAvgRx / chartHist.length;
			kpiAvgTx = kpiAvgTx / chartHist.length;
		}

		// Quota Progress Indicator
		var quotaWidget = E([]);
		if (quotaLimitMb > 0) {
			var qBytes = quotaLimitMb * 1048576;
			var qPct = Math.min(100, (kpiTotal / qBytes) * 100);
			var qCls = qPct >= 100 ? 'over' : (qPct >= 80 ? 'warn' : '');
			quotaWidget = E('div', { style: 'margin-top:4px;' }, [
				E('div', { style: 'display:flex; justify-content:space-between; font-size:11px;' }, [
					E('span', { style: qPct >= 100 ? 'color:#fca5a5; font-weight:700;' : (qPct >= 80 ? 'color:#fde68a; font-weight:700;' : 'opacity:0.85;') }, [
						(qPct >= 100 ? 'QUOTA EXCEEDED: ' : 'Quota: ') + qPct.toFixed(1) + '% of ' + fmtBytes(qBytes)
					])
				]),
				E('div', { class: 'jc-bar-bg' }, [ E('div', { class: 'jc-bar-fill ' + qCls, style: 'width:' + qPct.toFixed(1) + '%;' }) ])
			]);
		}

		// Filter & Sort Devices Table
		var q = (this.usageSearch || '').toLowerCase().trim();
		var filteredDevs = clientDevs.filter(function(d) {
			if (self.usageFilter === 'online' && !d.online) return false;
			if (self.usageFilter === 'wired' && d.conn_type !== 'wired') return false;
			if (self.usageFilter === 'wifi5' && d.conn_type !== 'wifi5') return false;
			if (self.usageFilter === 'wifi2' && d.conn_type !== 'wifi2') return false;
			if (self.usageFilter === 'wifi' && d.conn_type !== 'wifi5' && d.conn_type !== 'wifi2') return false;
			if (self.usageFilter === 'active_now' && ((d.rx_bps || 0) + (d.tx_bps || 0)) <= 1024) return false;
			if (self.usageFilter === 'offline' && d.online) return false;
			if (self.usageFilter === 'blocked' && !(d.control && d.control.blocked)) return false;
			if (self.usageFilter === 'paused') {
				var cp = d.control || {};
				if (!(cp.internet_off || cp.paused || cp.internet_disabled || (gwbOn && !d.is_self && !cp.blocked && !cp.www_exempt))) return false;
			}
			if (self.usageFilter === 'limited' && !(d.control && ((d.control.down_kbps || 0) > 0 || (d.control.up_kbps || 0) > 0))) return false;
			if (self.usageFilter === 'high_prio' && !(d.control && d.control.priority === 'high')) return false;
			if (self.usageFilter === 'scheduled' && !(d.control && d.control.schedule && d.control.schedule.enabled)) return false;
			if (self.usageFilter === 'reserved' && !d.is_reserved) return false;
			if (self.usagePortFilter !== 'all' && d.port !== self.usagePortFilter) return false;
			if (self.usageAppFilter !== 'all') {
				var hasApp = (d.top_apps || []).some(function(a) { return a.name === self.usageAppFilter; });
				if (!hasApp) return false;
			}
			var sb = self.getScopedDeviceBytes(d);
			if (self.usageMinBytes > 0 && sb.total < self.usageMinBytes) return false;
			if (q) {
				var appNames = (d.top_apps || []).map(function(a) { return a.name; }).join(' ');
				var hay = [ d.hostname, d.ip, d.ipv6, d.mac, d.port, d.link_info, appNames ].join(' ').toLowerCase();
				if (hay.indexOf(q) < 0) return false;
			}
			return true;
		});

		filteredDevs.sort(function(a, b) {
			if (a.is_self !== b.is_self) return a.is_self ? 1 : -1;
			var ba = self.getScopedDeviceBytes(a), bb = self.getScopedDeviceBytes(b);
			if (self.usageSort === 'rx_bps') return (b.rx_bps || 0) - (a.rx_bps || 0);
			if (self.usageSort === 'tx_bps') return (b.tx_bps || 0) - (a.tx_bps || 0);
			if (self.usageSort === 'dl') return bb.rx - ba.rx;
			if (self.usageSort === 'ul') return bb.tx - ba.tx;
			if (self.usageSort === 'conns') return (b.conns || 0) - (a.conns || 0);
			return bb.total - ba.total;
		});

		var devRows = [];
		filteredDevs.forEach(function(d) {
			var b = self.getScopedDeviceBytes(d);
			var pct = d.is_self ? 0 : Math.min(100, (b.total / shareDenom) * 100);
			var connBadgeCls = !d.online ? 'jc-pill' : (d.conn_type === 'wifi5' ? 'jc-pill blue' : (d.conn_type === 'wifi2' ? 'jc-pill violet' : 'jc-pill ok'));
			var isFocused = self.focusMac === d.mac;
			var isExpanded = self.expandedCtrlMac === d.mac;
			var c = d.control || {};
			var devQuotaMb = (c.quota_mb > 0) ? c.quota_mb : (self.quotasMb[d.mac] || 0);
			var appMatch = (self.usageAppFilter !== 'all')
				? (d.top_apps || []).find(function(a) { return a.name === self.usageAppFilter; })
				: null;

			var isGlobalWwwOff = (gwbOn && !d.is_self && !c.blocked && !c.www_exempt);
			var isWwwOff = !!(c.internet_off || isGlobalWwwOff);
			var ctrlBadges = [];
			if (c.blocked) ctrlBadges.push(E('span', { class: 'jc-cbadge blocked' }, [ '🚫 BLOCKED' ]));
			else if (c.paused) ctrlBadges.push(E('span', { class: 'jc-cbadge paused' }, [ '⏳ PAUSED ' + fmtPauseLeft(c.pause_remaining_s) ]));
			else if (c.internet_disabled) ctrlBadges.push(E('span', { class: 'jc-cbadge paused' }, [ '⏸ WWW OFF' ]));
			else if (isGlobalWwwOff) ctrlBadges.push(E('span', { class: 'jc-cbadge paused' }, [ gwbTop.scope === 'lan_only' ? '🌐 LAN ONLY (ALL)' : '🌐 WWW OFF (ALL)' ]));
			else if (c.sched_blocked) ctrlBadges.push(E('span', { class: 'jc-cbadge sched' }, [ '🕐 SCHED PAUSED' ]));
			else if (c.quota_paused) ctrlBadges.push(E('span', { class: 'jc-cbadge quota' }, [ '📊 QUOTA PAUSED' ]));
			if ((c.down_kbps || 0) > 0 || (c.up_kbps || 0) > 0) {
				ctrlBadges.push(E('span', { class: 'jc-cbadge limit' }, [
					'↓' + ((c.down_kbps || 0) > 0 ? fmtKbps(c.down_kbps).replace(' ', '') : '∞') +
					' ↑' + ((c.up_kbps || 0) > 0 ? fmtKbps(c.up_kbps).replace(' ', '') : '∞')
				]));
			}
			if (c.priority === 'high') ctrlBadges.push(E('span', { class: 'jc-cbadge prio-hi' }, [ '★ HIGH' ]));
			else if (c.priority === 'low') ctrlBadges.push(E('span', { class: 'jc-cbadge prio-lo' }, [ '▾ LOW' ]));
			if (c.schedule && c.schedule.enabled) ctrlBadges.push(E('span', { class: 'jc-cbadge sched' }, [ '🕐 ' + c.schedule.start + '–' + c.schedule.end ]));
			if (d.is_reserved) ctrlBadges.push(E('span', { class: 'jc-cbadge static' }, [ '📌 STATIC' ]));
			if (c.lan_isolated) ctrlBadges.push(E('span', { class: 'jc-cbadge iso' }, [ '🏝 ISOLATED' ]));
			if (c.force_dns) ctrlBadges.push(E('span', { class: 'jc-cbadge flt' }, [ '🔒 FORCE DNS' ]));
			if (c.block_p2p) ctrlBadges.push(E('span', { class: 'jc-cbadge flt' }, [ '⛔ NO P2P' ]));
			if (c.block_quic) ctrlBadges.push(E('span', { class: 'jc-cbadge flt' }, [ '⛔ NO QUIC' ]));
			if (c.web_only) ctrlBadges.push(E('span', { class: 'jc-cbadge flt' }, [ '🌐 WEB ONLY' ]));
			if (c.blocked_ports) ctrlBadges.push(E('span', { class: 'jc-cbadge flt' }, [ 'PORTS: ' + c.blocked_ports ]));
			if (c.www_exempt) ctrlBadges.push(E('span', { class: 'jc-cbadge prio-hi' }, [ '★ WWW EXEMPT' ]));
			if (c.speed_exempt) ctrlBadges.push(E('span', { class: 'jc-cbadge prio-hi' }, [ '★ SPEED EXEMPT' ]));
			else if (gslOn && !d.is_self && !c.blocked) ctrlBadges.push(E('span', { class: 'jc-cbadge limit', style: 'opacity:0.8;' }, [
				(gslTop.mode === 'per_device' ? '⚡ EACH ' : '⚡ POOL ') +
				'↓' + ((gslTop.down_kbps || 0) > 0 ? fmtKbps(gslTop.down_kbps).replace(' ', '') : '∞') +
				' ↑' + ((gslTop.up_kbps || 0) > 0 ? fmtKbps(gslTop.up_kbps).replace(' ', '') : '∞')
			]));
			if (c.quota_mb > 0) ctrlBadges.push(E('span', { class: 'jc-cbadge quota' }, [ '📊 ' + c.quota_mb + 'MB/' + (c.quota_period === 'total' ? 'tot' : 'd') ]));
			if (c.dropped_pkts > 0) ctrlBadges.push(E('span', { class: 'jc-cbadge drop' }, [ '🛡 ' + c.dropped_pkts.toLocaleString() + ' drops' ]));

			var dotCol = c.blocked ? '#ef4444' : (isWwwOff ? '#f59e0b' : (d.online ? '#22c55e' : '#64748b'));
			var rowCls = (isFocused ? 'focused-row ' : '') + (c.blocked ? 'jc-row-blocked ' : (isWwwOff ? 'jc-row-paused ' : ''));

			var apps = (d.top_apps || []).slice(0, 4).map(function(a) {
				var isSelApp = a.name === self.usageAppFilter;
				return E('span', {
					class: 'jc-app-chip',
					style: isSelApp ? 'border-color:#38bdf8; background:rgba(14,165,233,0.45);' : '',
					title: 'Click to filter by ' + a.name + ' (' + fmtBytes(a.rx + a.tx) + ')',
					click: function(ev) {
						ev.stopPropagation();
						self.usageAppFilter = (self.usageAppFilter === a.name) ? 'all' : a.name;
						var aEl = document.getElementById('jc_u_appflt');
						if (aEl) aEl.value = self.usageAppFilter;
						self.renderUsageDashboard();
					}
				}, [ a.name + (isSelApp ? (' ' + fmtBytes(a.rx + a.tx)) : '') ]);
			});

			devRows.push(E('tr', {
				class: rowCls.trim(),
				style: 'cursor:pointer;',
				click: function() { self.setFocusDevice(isFocused ? '' : d.mac); }
			}, [
				E('td', {}, [
					E('div', { style: 'display:flex; align-items:center; gap:8px;' }, [
						E('span', { class: 'jc-dot', style: 'background:' + dotCol + '; box-shadow:' + (d.online || c.blocked || c.internet_off ? ('0 0 6px ' + dotCol) : 'none') }),
						E('div', {}, [
							E('div', { style: 'display:flex; align-items:center; gap:6px; flex-wrap:wrap;' }, [
								E('strong', {}, [ d.hostname || d.mac ]),
								d.has_alias ? E('span', { class: 'jc-mode-tag', style: 'background:rgba(139,92,246,0.28); color:#e9d5ff;' }, [ 'ALIAS' ]) : E([]),
								d.is_self ? E('span', { class: 'jc-mode-tag' }, [ 'ROUTER' ]) : E([]),
								isFocused ? E('span', { class: 'jc-pill blue', style: 'padding:1px 7px; font-size:10px;' }, [ 'FOCUSED' ]) : E([])
							]),
							E('div', { class: 'jc-mono', style: 'font-size:11px; opacity:0.75;' }, [
								(d.ip || 'No IPv4') + ' • ' + d.mac
							]),
							ctrlBadges.length ? E('div', { style: 'display:flex; gap:4px; flex-wrap:wrap; margin-top:4px;' }, ctrlBadges) : E([]),
							c.notes ? E('div', { style: 'font-size:10.5px; color:#94a3b8; margin-top:2px; font-style:italic;' }, [ 'Note: ' + c.notes ]) : E([])
						])
					])
				]),
				E('td', {}, [
					E('span', { class: connBadgeCls }, [ d.port || 'Offline' ]),
					d.link_info ? E('div', { style: 'font-size:11px; opacity:0.75; margin-top:3px;' }, [ d.link_info ]) : E([])
				]),
				E('td', { class: 'jc-nowrap' }, [
					E('div', { class: 'jc-rate-dl jc-nowrap' }, [ '↓ ' + fmtRate(d.rx_bps) ]),
					E('div', { class: 'jc-rate-ul jc-nowrap' }, [ '↑ ' + fmtRate(d.tx_bps) ])
				]),
				E('td', { class: 'jc-rate-dl jc-nowrap' }, [ fmtBytes(b.rx) ]),
				E('td', { class: 'jc-rate-ul jc-nowrap' }, [ fmtBytes(b.tx) ]),
				E('td', { class: 'jc-nowrap' }, [
					E('strong', {}, [ fmtBytes(b.total) ]),
					appMatch ? E('div', { style: 'font-size:10.5px; color:#7dd3fc;' }, [ appMatch.name + ': ' + fmtBytes((appMatch.rx || 0) + (appMatch.tx || 0)) ]) : E([]),
					devQuotaMb > 0 ? E('div', { style: 'font-size:10.5px; color:#fde68a;' }, [ 'Quota: ' + Math.min(999, ((b.total / (devQuotaMb * 1048576)) * 100)).toFixed(0) + '% of ' + fmtBytes(devQuotaMb * 1048576) ]) : E([]),
					!d.is_self ? E('div', { class: 'jc-bar-bg', title: pct.toFixed(1) + '% of device traffic' }, [
						E('div', { class: 'jc-bar-fill', style: 'width:' + pct.toFixed(1) + '%;' })
					]) : E([])
				]),
				E('td', {}, [
					E('div', {}, apps.length ? apps : [ E('span', { style: 'opacity:0.55; font-size:11px;' }, [ '—' ]) ]),
					E('div', { style: 'font-size:11px; opacity:0.7; margin-top:2px;' }, [ (d.conns || 0) + ' conns' ])
				]),
				E('td', {}, [
					E('div', { style: 'display:flex; gap:4px; flex-wrap:wrap; align-items:center;' }, [
						!d.is_self ? E('button', {
							type: 'button',
							class: 'jc-m3-btn ' + (isWwwOff ? 'filled' : ''),
							style: 'height:27px; padding:0 8px; font-size:11px;',
							title: isGlobalWwwOff ? 'Allow WWW for this device (add exemption)' : (c.internet_off ? 'Restore WWW / Internet' : (gwbOn && c.www_exempt ? 'Block WWW (remove exemption)' : 'Block WWW (Keep Local / Intranet Servers)')),
							click: function(ev) { ev.stopPropagation(); self.quickToggleInternet(d); }
						}, [ isWwwOff ? '▶' : '⏸' ]) : E([]),
						!d.is_self ? E('button', {
							type: 'button',
							class: 'jc-m3-btn ' + (c.blocked ? 'danger' : ''),
							style: 'height:27px; padding:0 8px; font-size:11px;',
							title: c.blocked ? 'Unblock Device' : 'Block Device (All Access)',
							click: function(ev) { ev.stopPropagation(); self.quickToggleBlock(d); }
						}, [ c.blocked ? '🔓' : '🚫' ]) : E([]),
						!d.is_self ? E('button', {
							type: 'button',
							class: 'jc-m3-btn ' + (isExpanded ? 'filled' : 'tonal'),
							style: 'height:27px; padding:0 9px; font-size:11px;',
							title: 'Expand speed limiter, block, schedule, quota & static IP controls',
							click: function(ev) { ev.stopPropagation(); self.openCtrlDrawer(d); }
						}, [ '⚙ Controls ' + (isExpanded ? '▴' : '▾') ]) : E([]),
						E('button', {
							type: 'button',
							class: 'jc-m3-btn ' + (isFocused ? 'filled' : ''),
							style: 'height:27px; padding:0 8px; font-size:11px;',
							click: function(ev) { ev.stopPropagation(); self.setFocusDevice(isFocused ? '' : d.mac); }
						}, [ isFocused ? 'Unfocus' : 'Focus' ]),
						E('button', {
							type: 'button',
							class: 'jc-m3-btn',
							style: 'height:27px; padding:0 8px; font-size:11px;',
							click: function(ev) { ev.stopPropagation(); self.openDeviceDetail(d); }
						}, [ 'Inspect' ]),
						E('button', {
							type: 'button',
							class: 'jc-m3-btn',
							style: 'height:27px; padding:0 8px; font-size:11px;',
							title: 'Rename device',
							click: function(ev) { ev.stopPropagation(); self.renameDevicePrompt(d); }
						}, [ '✎' ])
					])
				])
			]));

			if (isExpanded && !d.is_self) {
				var _drRow = self.buildCtrlDrawerRow(d);
				var _drBox = _drRow && _drRow.querySelector ? _drRow.querySelector('.jc-ctrl-drawer') : null;
				var _bg = document.getElementById('jc_ctrl_modal_bg');
				if (_bg && _drBox) {
					_bg.innerHTML = '';
					_bg.appendChild(_drBox);
					_bg.classList.toggle('jc-light', JCX && JCX.theme === 'light');
					_bg.classList.add('open');
					document.body.classList.add('jc-modal-open');
				} else {
					devRows.push(_drRow);
				}
			}
		});
		if (!this.expandedCtrlMac) {
			var _bgClose = document.getElementById('jc_ctrl_modal_bg');
			if (_bgClose && _bgClose.classList.contains('open')) {
				_bgClose.classList.remove('open');
				_bgClose.innerHTML = '';
				document.body.classList.remove('jc-modal-open');
			}
		}

		var ifRows = (u.interfaces || []).map(function(it) {
			var b = self.getScopedIfaceBytes(it);
			var errTot = (it.rx_errs || 0) + (it.tx_errs || 0);
			return E('tr', {}, [
				E('td', {}, [
					E('div', { style: 'display:flex; align-items:center; gap:7px;' }, [
						E('span', { class: 'jc-dot', style: 'background:' + (it.up ? '#22c55e' : '#64748b') }),
						E('div', {}, [
							E('strong', {}, [ it.label || it.name ]),
							E('div', { class: 'jc-mono', style: 'font-size:11px; opacity:0.7;' }, [ it.name ])
						])
					])
				]),
				E('td', {}, [ E('span', { class: 'jc-mode-tag' }, [ it.role ]) ]),
				E('td', {}, [ E('span', { class: 'jc-pill ' + (it.up ? 'ok' : '') }, [ it.up ? (it.speed || 'UP') : 'DOWN' ]) ]),
				E('td', { class: 'jc-rate-dl' }, [ fmtRate(it.rx_bps) + ' (' + fmtMbps(it.rx_bps) + ')' ]),
				E('td', { class: 'jc-rate-ul' }, [ fmtRate(it.tx_bps) + ' (' + fmtMbps(it.tx_bps) + ')' ]),
				E('td', { class: 'jc-rate-dl' }, [ fmtBytes(b.rx) ]),
				E('td', { class: 'jc-rate-ul' }, [ fmtBytes(b.tx) ]),
				E('td', {}, [ E('strong', {}, [ fmtBytes(b.total) ]) ]),
				E('td', { style: 'font-size:11.5px; opacity:0.8;' }, [
					((it.rx_pkts || 0) + (it.tx_pkts || 0)).toLocaleString() + (errTot > 0 ? (' • ' + errTot + ' err/drop') : '')
				])
			]);
		});

		// Application / Protocol Cards (Scoped to Focus Device if chosen!)
		var protoSource = focusDev
			? (focusDev.top_apps || []).map(function(a) { return { name: a.name, rx_bytes: a.rx, tx_bytes: a.tx, conns: a.conns }; })
			: (u.protocols || []);
		var protoTotal = 1;
		protoSource.forEach(function(p) { protoTotal += (p.rx_bytes || 0) + (p.tx_bytes || 0); });
		var protoCards = protoSource.slice(0, 12).map(function(p) {
			var tot = (p.rx_bytes || 0) + (p.tx_bytes || 0);
			var pct = Math.min(100, (tot / protoTotal) * 100);
			var isAppOn = self.usageAppFilter === p.name;
			return E('div', {
				class: 'jc-proto-card',
				style: 'cursor:pointer;' + (isAppOn ? ' border-color:#38bdf8; background:rgba(14,116,144,0.28);' : ''),
				title: 'Click to filter Connected Devices by ' + (p.name || 'Other'),
				click: function() {
					self.usageAppFilter = isAppOn ? 'all' : p.name;
					var aEl = document.getElementById('jc_u_appflt');
					if (aEl) aEl.value = self.usageAppFilter;
					self.renderUsageDashboard();
				}
			}, [
				E('div', { style: 'display:flex; justify-content:space-between; align-items:center; margin-bottom:4px;' }, [
					E('strong', {}, [ p.name || 'Other' ]),
					E('span', { style: 'font-size:12px; font-weight:700;' }, [ fmtBytes(tot) + ' (' + pct.toFixed(1) + '%)' ])
				]),
				E('div', { style: 'display:flex; justify-content:space-between; font-size:11px; opacity:0.8;' }, [
					E('span', { class: 'jc-rate-dl' }, [ '↓ ' + fmtBytes(p.rx_bytes) ]),
					E('span', { class: 'jc-rate-ul' }, [ '↑ ' + fmtBytes(p.tx_bytes) ]),
					E('span', {}, [ (p.conns || 0) + ' conns' ])
				]),
				E('div', { class: 'jc-bar-bg' }, [ E('div', { class: 'jc-bar-fill', style: 'width:' + pct.toFixed(1) + '%;' }) ])
			]);
		});

		// Specific Device Spotlight Banner + Live Inline Connections
		var focusBanner = focusDev ? E('div', { class: 'jc-focus-banner' }, [
			E('div', {}, [
				E('div', { style: 'display:flex; flex-wrap:wrap; gap:8px; align-items:center; margin-bottom:4px;' }, [
					E('span', { class: 'jc-dot', style: 'width:10px; height:10px; background:' + (focusDev.online ? '#22c55e' : '#64748b') }),
					E('strong', { style: 'font-size:16px;' }, [ focusDev.hostname || focusDev.mac ]),
					E('span', { class: 'jc-pill ok' }, [ focusDev.port || 'Offline' ]),
					focusDev.link_info ? E('span', { class: 'jc-pill blue' }, [ focusDev.link_info ]) : E([])
				]),
				E('div', { class: 'jc-mono', style: 'font-size:12px; opacity:0.85;' }, [
					'MAC: ' + focusDev.mac +
					(focusDev.ip ? ('  |  IPv4: ' + focusDev.ip) : '') +
					(focusDev.ipv6 ? ('  |  IPv6: ' + focusDev.ipv6) : '') +
					(focusDev.connected_s > 0 ? ('  |  Wi-Fi Uptime: ' + fmtDuration(focusDev.connected_s)) : '') +
					(focusDev.tx_retries > 0 ? ('  |  TX Retries: ' + focusDev.tx_retries) : '')
				])
			]),
			E('div', { style: 'display:flex; flex-wrap:wrap; gap:8px; align-items:center;' }, [
				E('button', { type: 'button', class: 'jc-m3-btn tonal', click: function() { self.renameDevicePrompt(focusDev); } }, [ '✎ Rename Device' ]),
				E('button', { type: 'button', class: 'jc-m3-btn tonal', click: function() { self.setQuotaPrompt(focusDev.mac, focusDev.hostname || focusDev.mac); } }, [
					quotaLimitMb > 0 ? ('Quota: ' + fmtBytes(quotaLimitMb * 1048576)) : 'Set Data Quota'
				]),
				E('button', { type: 'button', class: 'jc-m3-btn', click: function() { self.openDeviceDetail(focusDev); } }, [ 'Full Modal' ]),
				E('button', { type: 'button', class: 'jc-m3-btn danger', click: function() { self.setFocusDevice(''); } }, [ '✕ Back to All Devices' ])
			])
		]) : E([]);

		var fq = (this.flowSearch || '').toLowerCase().trim();
		var liveFlowsSection = E([]);
		if (focusDev && Array.isArray(u.focus_flows)) {
			var fList = u.focus_flows.filter(function(f) {
				if (!fq) return true;
				return [ f.proto, f.state, f.remote_ip, String(f.remote_port), String(f.local_port) ].join(' ').toLowerCase().indexOf(fq) >= 0;
			});
			var fRows = fList.map(function(f) {
				return E('tr', {}, [
					E('td', {}, [ E('span', { class: 'jc-mode-tag' }, [ f.proto ]) ]),
					E('td', {}, [ E('span', { class: 'jc-pill ' + (f.state === 'ESTABLISHED' ? 'ok' : '') }, [ f.state ]) ]),
					E('td', { class: 'jc-mono' }, [ ':' + f.local_port ]),
					E('td', { class: 'jc-mono' }, [ f.remote_ip + ':' + f.remote_port ]),
					E('td', { class: 'jc-rate-dl' }, [ fmtBytes(f.rx_bytes) ]),
					E('td', { class: 'jc-rate-ul' }, [ fmtBytes(f.tx_bytes) ]),
					E('td', {}, [ E('strong', {}, [ fmtBytes((f.rx_bytes || 0) + (f.tx_bytes || 0)) ]) ])
				]);
			});
			liveFlowsSection = E('div', { class: 'jc-card' }, [
				E('h3', {}, [
					E('span', {}, [ 'Live Active Connections — ' + (focusDev.hostname || focusDev.mac) + ' (' + fList.length + ' flows)' ]),
					E('input', {
						id: 'jc_u_flowsearch',
						type: 'text',
						class: 'jc-m3-input',
						style: 'width:220px;',
						value: this.flowSearch,
						placeholder: 'Filter remote IP / port / proto...',
						input: function(ev) { self.flowSearch = ev.target.value; self.renderUsageDashboard(); }
					})
				]),
				E('div', { class: 'jc-tbl-wrap', style: 'max-height:280px; overflow-y:auto;' }, [
					fRows.length ? E('table', { class: 'jc-tbl' }, [
						E('thead', {}, [ E('tr', {}, [ E('th', {}, [ 'Proto' ]), E('th', {}, [ 'State' ]), E('th', {}, [ 'Local Port' ]), E('th', {}, [ 'Remote Endpoint' ]), E('th', {}, [ 'Download' ]), E('th', {}, [ 'Upload' ]), E('th', {}, [ 'Total' ]) ]) ]),
						E('tbody', {}, fRows)
					]) : E('div', { class: 'jc-empty-box' }, [ 'No active routed connections match right now.' ])
				])
			]);
		}

		var memFreeMb = u.mem_avail_kb ? Math.round(u.mem_avail_kb / 1024) : 0;
		var memTotMb = u.mem_total_kb ? Math.round(u.mem_total_kb / 1024) : 0;
		var scopeLabel = (this.usageScope === 'baseline' && this.baseline)
			? ('Δ Since ' + this.baseline.label)
			: (this.usageScope === 'nlbw' ? ('Cycle' + (this.usagePeriod ? ' ' + this.usagePeriod : ''))
			: (this.usageScope === 'session' ? 'Port + Wi-Fi Session' : 'Auto (All Modes Best)'));

		var actEl = document.activeElement;
		var refId = (actEl && container.contains(actEl) && actEl.id) ? actEl.id : '';
		var selStart = (refId && typeof actEl.selectionStart === 'number') ? actEl.selectionStart : null;

		// Quick 1-click Device Switcher Chips inside dashboard
		var quickDevPills = [
			E('button', {
				type: 'button',
				class: 'jc-m3-chip' + (!focusDev ? ' active' : ''),
				click: function() { self.setFocusDevice(''); }
			}, [
				!focusDev ? E('span', {}, [ '✓' ]) : E([]),
				E('span', {}, [ 'All Devices (' + clientDevs.length + ')' ])
			])
		];
		clientDevs.slice(0, 10).forEach(function(d) {
			var isF = focusDev && focusDev.mac === d.mac;
			quickDevPills.push(E('button', {
				type: 'button',
				class: 'jc-m3-chip' + (isF ? ' active' : ''),
				click: function() { self.setFocusDevice(isF ? '' : d.mac); }
			}, [
				E('span', { class: 'jc-dot', style: 'background:' + (d.online ? '#22c55e' : '#64748b') }),
				E('span', {}, [ (d.hostname || d.mac) + ' • ' + (d.port || 'Offline') ])
			]));
		});

		var cs = u.controls_summary || {};
		var gwb = u.global_www_block || { enabled: false, scope: 'intranet', allow_cidrs: [], exempt_macs: [], dropped_pkts: 0 };
		var gwbCidrsStr = (gwb.allow_cidrs || []).join(', ');
		var gwbInp = E('input', {
			id: 'jc_gwb_cidrs',
			type: 'text',
			class: 'jc-m3-input',
			style: 'flex:1; min-width:190px; height:30px; font-size:11.5px;',
			placeholder: 'Extra allowed IPs/CIDRs (optional, e.g. 100.64.0.10/32)',
			value: gwbCidrsStr
		});
		var gwbCard = E('div', { class: 'jc-www-card' + (gwb.enabled ? ' active' : '') }, [
			E('div', { style: 'display:flex; flex-wrap:wrap; align-items:center; justify-content:space-between; gap:10px;' }, [
				E('div', { style: 'display:flex; flex-wrap:wrap; align-items:center; gap:8px;' }, [
					E('strong', { style: 'font-size:13px;' }, [ '🌐 WWW Kill-Switch (Local / Intranet Only)' ]),
					E('span', { class: 'jc-pill ' + (gwb.enabled ? 'warn' : 'ok') }, [
						gwb.enabled
							? ('WWW BLOCKED • ' + (gwb.scope === 'lan_only' ? 'This LAN Only' : 'Intranet Allowed') + ' • ' + (gwb.exempt_macs || []).length + ' exempt' + (gwb.dropped_pkts > 0 ? (' • ' + gwb.dropped_pkts.toLocaleString() + ' drops') : ''))
							: 'Normal WWW Access'
					])
				]),
				E('div', { style: 'display:flex; flex-wrap:wrap; align-items:center; gap:6px;' }, [
					E('div', { class: 'jc-seg-sm' }, [
						E('button', {
							type: 'button',
							class: (gwb.scope !== 'lan_only') ? 'active' : '',
							title: 'Allow this router + main router (192.168.x.x) + sub-routers (10.x, 172.16-31.x) + local IPv6',
							click: function() {
								callSetGlobalWwwBlock('', 'intranet', '', '', '', '', '', '').then(function(r) {
									jcToast((r && r.message) || 'Updated scope to Intranet.', 'info');
									self.refreshUsageNow();
								});
							}
						}, [ '🏢 Intranet (Main + Sub-Routers)' ]),
						E('button', {
							type: 'button',
							class: (gwb.scope === 'lan_only') ? 'active' : '',
							title: 'Allow only this router\'s own LAN subnet (strict isolation)',
							click: function() {
								callSetGlobalWwwBlock('', 'lan_only', '', '', '', '', '', '').then(function(r) {
									jcToast((r && r.message) || 'Updated scope to This Router LAN Only.', 'info');
									self.refreshUsageNow();
								});
							}
						}, [ '🔒 This Router LAN Only' ])
					]),
					E('button', {
						type: 'button',
						class: 'jc-m3-btn ' + (gwb.enabled ? 'filled' : 'danger'),
						style: 'height:30px; padding:0 13px; font-size:11.5px;',
						click: function() {
							if (gwb.enabled) {
								callSetGlobalWwwBlock('0', '', '', '', '', '', '', '').then(function(r) {
									jcToast((r && r.message) || 'WWW restored for all devices.', 'info');
									self.refreshUsageNow();
								});
							} else {
								self.showWwwBlockDialog(gwb);
							}
						}
					}, [ gwb.enabled ? '▶ Restore WWW for All' : '⛔ Block WWW for ALL Devices' ])
				])
			]),
			E('div', { style: 'display:flex; flex-wrap:wrap; align-items:center; gap:8px; margin-top:8px;' }, [
				E('span', { style: 'font-size:11px; opacity:0.8;' }, [
					gwb.scope === 'lan_only'
						? 'Active scope allows ONLY this router LAN + DHCP/ARP/mDNS (IPv4/IPv6). Applies to per-device ⏸ Pause too.'
						: 'Active scope allows this router + main router + sub-routers (10.0.0.0/8, 172.16.0.0/12, 192.168.0.0/16, fe80::/10, fd00::/8). Applies to per-device ⏸ Pause too.'
				]),
				E('div', { style: 'display:flex; gap:6px; align-items:center; margin-left:auto; flex:1; max-width:390px; min-width:220px;' }, [
					gwbInp,
					E('button', {
						type: 'button',
						class: 'jc-m3-btn tonal',
						style: 'height:30px; padding:0 11px; font-size:11px;',
						click: function() {
							var el = document.getElementById('jc_gwb_cidrs');
							callSetGlobalWwwBlock('', '', el ? el.value.trim() : '', '1', '', '', '', '').then(function(r) {
								jcToast('Saved extra local allowlist CIDRs.', 'info');
								self.refreshUsageNow();
							});
						}
					}, [ 'Save CIDRs' ])
				])
			])
		]);

		var gsl = u.global_speed_limit || { enabled: false, mode: 'shared', scope: 'www_only', allow_cidrs: [], down_kbps: 0, up_kbps: 0, exempt_macs: [] };
		var gslCidrsStr = (gsl.allow_cidrs || []).join(', ');
		var gslCidrsInp = E('input', {
			id: 'jc_gsl_cidrs',
			type: 'text',
			style: 'flex:1; min-width:190px; height:30px; font-size:11.5px;',
			placeholder: 'Extra full-speed IPs/CIDRs (e.g. 100.64.0.10/32)',
			value: gslCidrsStr
		});
		var gslFmt = function(k) { return (k > 0) ? fmtKbps(k).replace(' ', '') : '∞'; };
		var gslQuick = [
			{ l: '5M / 2M', dk: 5000, uk: 2000 },
			{ l: '10M / 5M', dk: 10000, uk: 5000 },
			{ l: '25M / 10M', dk: 25000, uk: 10000 },
			{ l: '50M / 20M', dk: 50000, uk: 20000 }
		];
		var gslCard = E('div', { class: 'jc-gsl-card' + (gsl.enabled ? ' active' : '') }, [
			E('div', { style: 'display:flex; flex-wrap:wrap; align-items:center; justify-content:space-between; gap:10px;' }, [
				E('div', { style: 'display:flex; flex-wrap:wrap; align-items:center; gap:8px;' }, [
					E('strong', { style: 'font-size:13px;' }, [ '⚡ Global Speed Limiter (Router-Wide QoS)' ]),
					E('span', { class: 'jc-pill ' + (gsl.enabled ? 'blue' : 'ok') }, [
						gsl.enabled
							? ('LIMITED • ' + (gsl.mode === 'per_device' ? 'Per-Device' : 'Shared Total') + ' • ' + (gsl.scope === 'all_traffic' ? 'All Traffic' : 'WWW Only') + ' • ↓' + gslFmt(gsl.down_kbps) + ' / ↑' + gslFmt(gsl.up_kbps) + ' • ' + (gsl.exempt_macs || []).length + ' exempt')
							: 'Unlimited Speed'
					])
				]),
				E('div', { style: 'display:flex; flex-wrap:wrap; align-items:center; gap:6px;' }, [
					E('div', { class: 'jc-seg-sm' }, [
						E('button', {
							type: 'button',
							class: (gsl.mode !== 'per_device') ? 'active' : '',
							title: 'Single router-wide bandwidth pool shared fairly across all non-exempt devices',
							click: function() {
								callSetGlobalSpeedLimit('', 'shared', '', '', '', -1, -1, '', '', '', '').then(function(r) {
									jcToast((r && r.message) || 'Mode set to Shared Total.', 'info');
									self.refreshUsageNow();
								});
							}
						}, [ '🌊 Shared Total' ]),
						E('button', {
							type: 'button',
							class: (gsl.mode === 'per_device') ? 'active' : '',
							title: 'Apply this cap individually to every non-exempt device',
							click: function() {
								callSetGlobalSpeedLimit('', 'per_device', '', '', '', -1, -1, '', '', '', '').then(function(r) {
									jcToast((r && r.message) || 'Mode set to Per-Device.', 'info');
									self.refreshUsageNow();
								});
							}
						}, [ '👤 Per-Device' ])
					]),
					E('div', { class: 'jc-seg-sm' }, [
						E('button', {
							type: 'button',
							class: (gsl.scope !== 'all_traffic') ? 'active' : '',
							title: 'Throttle public WWW only; keep this router, main router & all sub-routers at FULL LAN speed',
							click: function() {
								callSetGlobalSpeedLimit('', '', 'www_only', '', '', -1, -1, '', '', '', '').then(function(r) {
									jcToast((r && r.message) || 'Scope set to WWW Only (Intranet Full Speed).', 'info');
									self.refreshUsageNow();
								});
							}
						}, [ '🌐 WWW Only' ]),
						E('button', {
							type: 'button',
							class: (gsl.scope === 'all_traffic') ? 'active' : '',
							title: 'Throttle all traffic including main router & sub-routers (this router portal stays full speed)',
							click: function() {
								callSetGlobalSpeedLimit('', '', 'all_traffic', '', '', -1, -1, '', '', '', '').then(function(r) {
									jcToast((r && r.message) || 'Scope set to All Traffic.', 'info');
									self.refreshUsageNow();
								});
							}
						}, [ '🌍 All Traffic' ])
					]),
					E('button', {
						type: 'button',
						class: 'jc-m3-btn ' + (gsl.enabled ? 'tonal' : 'filled'),
						style: 'height:30px; padding:0 13px; font-size:11.5px;',
						click: function() { self.showSpeedLimitDialog(gsl); }
					}, [ gsl.enabled ? '✎ Edit Speed Limit' : '⚡ Set Global Limit' ]),
					gsl.enabled ? E('button', {
						type: 'button',
						class: 'jc-m3-btn danger',
						style: 'height:30px; padding:0 11px; font-size:11.5px;',
						click: function() {
							callSetGlobalSpeedLimit('0', '', '', '', '', -1, -1, '', '', '', '').then(function(r) {
								jcToast((r && r.message) || 'Global speed limit removed.', 'info');
								self.refreshUsageNow();
							});
						}
					}, [ '↺ Remove Limit' ]) : E([])
				])
			]),
			E('div', { style: 'display:flex; flex-wrap:wrap; align-items:center; gap:8px; margin-top:8px;' }, [
				E('span', { style: 'font-size:11px; opacity:0.8;' }, [
					gsl.scope === 'all_traffic'
						? 'Scope: All Traffic — caps WWW, main router & sub-routers. Only this router\'s admin portal/USB stays full speed.'
						: 'Scope: WWW Only — caps public internet while keeping this router, main router (192.168.x), sub-routers (10.x, 172.16–31.x, local IPv6) & extra CIDRs at FULL LAN speed.'
				]),
				E('div', { style: 'display:flex; flex-wrap:wrap; gap:5px; align-items:center; margin-left:auto;' }, gslQuick.map(function(p) {
					var act = (gsl.enabled && gsl.down_kbps === p.dk && gsl.up_kbps === p.uk);
					return E('button', {
						type: 'button',
						class: 'jc-preset-chip' + (act ? ' active' : ''),
						title: 'One-click apply ' + p.l + ' (' + (gsl.mode === 'per_device' ? 'Per-Device' : 'Shared Total') + ', ' + (gsl.scope === 'all_traffic' ? 'All Traffic' : 'WWW Only') + ')',
						click: function() {
							callSetGlobalSpeedLimit('1', gsl.mode || 'shared', gsl.scope || 'www_only', '', '', p.dk, p.uk, '', '', '', '').then(function(r) {
								if (r && r.ok) jcToast(r.message || ('Applied ' + p.l), 'info');
								self.refreshUsageNow();
							});
						}
					}, [ p.l ]);
				}))
			]),
			E('div', { style: 'display:flex; flex-wrap:wrap; align-items:center; gap:6px; margin-top:7px;' }, [
				gslCidrsInp,
				E('button', {
					type: 'button',
					class: 'jc-m3-btn tonal',
					style: 'height:30px; padding:0 11px; font-size:11px;',
					click: function() {
						var el = document.getElementById('jc_gsl_cidrs');
						callSetGlobalSpeedLimit('', '', '', el ? el.value.trim() : '', '1', -1, -1, '', '', '', '').then(function(r) {
							jcToast('Saved extra full-speed server CIDRs.', 'info');
							self.refreshUsageNow();
						});
					}
				}, [ 'Save CIDRs' ])
			])
		]);

		var hasAnyCtrl = (gwb.enabled || gsl.enabled || cs.blocked || cs.internet_off || cs.limited || cs.high_prio || cs.low_prio || cs.scheduled || cs.reserved || cs.quota);
		var ctrlSumBar = hasAnyCtrl ? E('div', { class: 'jc-ctrl-sumbar' }, [
			E('strong', { style: 'font-size:12px; color:#f8fafc; margin-right:4px;' }, [ '🛡 Active Policies:' ]),
			gwb.enabled ? E('span', { class: 'jc-cbadge paused' }, [ '🌐 WWW OFF ALL (' + (gwb.scope === 'lan_only' ? 'LAN' : 'INTRANET') + ')' ]) : E([]),
			gsl.enabled ? E('span', { class: 'jc-cbadge limit' }, [ '⚡ GLOBAL ' + (gsl.mode === 'per_device' ? 'EACH' : 'POOL') + ' ↓' + gslFmt(gsl.down_kbps) + ' ↑' + gslFmt(gsl.up_kbps) + ' (' + (gsl.scope === 'all_traffic' ? 'ALL' : 'WWW') + ')' ]) : E([]),
			cs.blocked ? E('span', { class: 'jc-cbadge blocked' }, [ '🚫 ' + cs.blocked + ' Blocked' ]) : E([]),
			cs.internet_off ? E('span', { class: 'jc-cbadge paused' }, [ '⏸ ' + cs.internet_off + ' Internet Off/Paused' ]) : E([]),
			cs.limited ? E('span', { class: 'jc-cbadge limit' }, [ '⚡ ' + cs.limited + ' Speed Limited' ]) : E([]),
			cs.high_prio ? E('span', { class: 'jc-cbadge prio-hi' }, [ '★ ' + cs.high_prio + ' High Prio' ]) : E([]),
			cs.scheduled ? E('span', { class: 'jc-cbadge sched' }, [ '🕐 ' + cs.scheduled + ' Scheduled' ]) : E([]),
			cs.reserved ? E('span', { class: 'jc-cbadge static' }, [ '📌 ' + cs.reserved + ' Static IP' ]) : E([]),
			cs.isolated ? E('span', { class: 'jc-cbadge iso' }, [ '🏝 ' + cs.isolated + ' Isolated' ]) : E([]),
			cs.filtered ? E('span', { class: 'jc-cbadge flt' }, [ '🔒 ' + cs.filtered + ' Filtered' ]) : E([]),
			cs.total_dropped_pkts > 0 ? E('span', { class: 'jc-cbadge drop' }, [ '🛡 ' + cs.total_dropped_pkts.toLocaleString() + ' pkts dropped' ]) : E([]),
			cs.quota ? E('span', { class: 'jc-cbadge quota' }, [ '📊 ' + cs.quota + ' Quota' ]) : E([]),
			cs.offload_paused ? E('span', { class: 'jc-pill blue', style: 'font-size:10px; padding:1px 8px;' }, [ 'QoS Shaping Active (PPE Offload Paused)' ]) : E([]),
			E('div', { style: 'margin-left:auto; display:flex; gap:6px; flex-wrap:wrap;' }, [
				cs.internet_off ? E('button', {
					type: 'button',
					class: 'jc-preset-chip active',
					click: function() {
						callBulkControl('resume_all', '').then(function(r) {
							jcToast((r && r.message) || 'Resumed all.', 'info');
							self.refreshUsageNow();
						});
					}
				}, [ '▶ Resume All' ]) : E([]),
				cs.blocked ? E('button', {
					type: 'button',
					class: 'jc-preset-chip',
					click: function() {
						if (!confirm('Unblock ALL blocked devices?')) return;
						callBulkControl('unblock_all', '').then(function(r) {
							jcToast((r && r.message) || 'Unblocked all.', 'info');
							self.refreshUsageNow();
						});
					}
				}, [ '🔓 Unblock All' ]) : E([]),
				(cs.limited || cs.high_prio || cs.low_prio) ? E('button', {
					type: 'button',
					class: 'jc-preset-chip',
					click: function() {
						if (!confirm('Clear ALL per-device speed limits & QoS priorities (restores hardware offload)?')) return;
						callBulkControl('clear_limits', '').then(function(r) {
							jcToast((r && r.message) || 'Cleared limits.', 'info');
							self.refreshUsageNow();
						});
					}
				}, [ '↺ Clear All Limits' ]) : E([])
			])
		]) : E([]);

		swapPreserveScroll(container, [
			E('div', { style: 'display:flex; flex-wrap:wrap; gap:8px; margin-bottom:10px; align-items:center;' }, [
				E('span', { class: 'jc-pill blue' }, [ 'Mode: ' + modeMeta.title ]),
				E('span', { class: 'jc-pill ok' }, [ 'Uplink: ' + (up.label || u.uplink_iface || 'None') ]),
				E('span', { class: 'jc-pill' }, [ 'Scope: ' + scopeLabel ]),
				u.load_1m ? E('span', { class: 'jc-pill' }, [ 'CPU 1m: ' + u.load_1m + (memTotMb ? (' • Free RAM: ' + memFreeMb + '/' + memTotMb + ' MB') : '') ]) : E([]),
				E('span', { class: 'jc-pill' }, [ 'DB: RAM (tmpfs)' ]),
				up.wifi ? E('span', { class: 'jc-pill violet' }, [
					'Uplink Wi-Fi: ' + up.wifi.signal_dbm + ' dBm • TX ' + up.wifi.tx_mbps + 'M / RX ' + up.wifi.rx_mbps + 'M'
				]) : E([]),
				E('div', { style: 'margin-left:auto; display:flex; gap:6px;' }, [
					E('button', { type: 'button', class: 'jc-preset-chip', click: function() { self.setAllSections(false); } }, [ '▾ Expand All' ]),
					E('button', { type: 'button', class: 'jc-preset-chip', click: function() { self.setAllSections(true); } }, [ '▸ Compact All' ])
				])
			]),
			E('div', { style: 'display:flex; flex-wrap:wrap; gap:7px; margin-bottom:12px; align-items:center;' }, quickDevPills),
			gwbCard,
			gslCard,
			ctrlSumBar,
			focusBanner,

			this.makeCollapsibleCard('kpis',
				E('strong', { style: 'font-size:13.5px;' }, [ focusDev ? ('Device KPI Summary — ' + (focusDev.hostname || focusDev.mac)) : 'Live Router KPI Summary' ]),
				E('span', { style: 'font-size:11.5px; opacity:0.78;' }, [ fmtBytes(kpiTotal) + ' • ↓ ' + fmtRate(kpiRateRx) + ' • ↑ ' + fmtRate(kpiRateTx) ]),
				E('div', { class: 'jc-kpi-grid', style: 'margin-bottom:0;' }, [
					E('div', { class: 'jc-kpi' }, [
						E('div', { class: 'jc-kpi-title' }, [
							E('span', {}, [ focusDev ? 'Device Consumed Data' : 'Router Consumed Data' ]),
							E('button', {
								type: 'button',
								class: 'jc-copy-btn',
								style: 'margin:0;',
								click: function() { self.setQuotaPrompt(quotaKey, focusDev ? (focusDev.hostname || focusDev.mac) : 'Router Total'); }
							}, [ quotaLimitMb > 0 ? 'Edit Quota' : '+ Quota' ])
						]),
						E('div', { class: 'jc-kpi-val' }, [ fmtBytes(kpiTotal) ]),
						E('div', { class: 'jc-kpi-sub' }, [
							E('span', { class: 'jc-rate-dl' }, [ '↓ ' + fmtBytes(kpiConsRx) ]),
							E('span', { class: 'jc-rate-ul' }, [ '↑ ' + fmtBytes(kpiConsTx) ])
						]),
						quotaWidget
					]),
					E('div', { class: 'jc-kpi' }, [
						E('div', { class: 'jc-kpi-title' }, [ focusDev ? 'Device Live Download' : 'Router Live Download' ]),
						E('div', { class: 'jc-kpi-val jc-rate-dl' }, [ fmtRate(kpiRateRx) ]),
						E('div', { class: 'jc-kpi-sub' }, [
							E('span', {}, [ fmtMbps(kpiRateRx) ]),
							E('span', {}, [ 'Avg: ' + fmtRate(kpiAvgRx) ]),
							E('span', {}, [ 'Peak: ' + fmtRate(kpiPeakRx) ])
						])
					]),
					E('div', { class: 'jc-kpi' }, [
						E('div', { class: 'jc-kpi-title' }, [ focusDev ? 'Device Live Upload' : 'Router Live Upload' ]),
						E('div', { class: 'jc-kpi-val jc-rate-ul' }, [ fmtRate(kpiRateTx) ]),
						E('div', { class: 'jc-kpi-sub' }, [
							E('span', {}, [ fmtMbps(kpiRateTx) ]),
							E('span', {}, [ 'Avg: ' + fmtRate(kpiAvgTx) ]),
							E('span', {}, [ 'Peak: ' + fmtRate(kpiPeakTx) ])
						])
					]),
					E('div', { class: 'jc-kpi' }, [
						E('div', { class: 'jc-kpi-title' }, [ focusDev ? 'Device Share & State' : 'Connected Fleet & Kernel' ]),
						E('div', { class: 'jc-kpi-val' }, [
							focusDev
								? ((focusDev.is_self ? 'Router' : Math.min(100, (kpiTotal / shareDenom) * 100).toFixed(1) + '% Share'))
								: (onlineCount + ' Online / ' + clientDevs.length + ' Seen')
						]),
						E('div', { class: 'jc-kpi-sub' }, [
							focusDev
								? E('span', {}, [ 'Conns: ' + (focusDev.conns || 0) + ' • ' + (focusDev.port || 'Offline') ])
								: E('span', {}, [ 'Wired: ' + cnts.wired + ' • 5G: ' + cnts.wifi5 + ' • 2.4G: ' + cnts.wifi2 ]),
							E('span', {}, [ 'Flows: ' + (u.total_conntrack || 0) + ' • Up: ' + fmtDuration(u.uptime_s) ])
						])
					])
				])
			),

			this.makeCollapsibleCard('chart',
				E('strong', { style: 'font-size:14px;' }, [
					focusDev
						? ('Live Throughput History — ' + (focusDev.hostname || focusDev.mac))
						: ('Live Uplink Throughput History — ' + (up.label || u.uplink_iface || 'Router'))
				]),
				E('div', { style: 'display:flex; gap:14px; font-size:12px;' }, [
					E('span', { class: 'jc-rate-dl' }, [ '━━ Download: ' + fmtRate(kpiRateRx) ]),
					E('span', { class: 'jc-rate-ul' }, [ '┈ Upload: ' + fmtRate(kpiRateTx) ])
				]),
				this.buildThroughputSvg(chartHist),
				'jc-chart-box'
			),

			liveFlowsSection,

			this.makeCollapsibleCard('devices',
				E('strong', { style: 'font-size:15px;' }, [ 'Connected & Historical Client Devices (' + filteredDevs.length + ' of ' + clientDevs.length + ')' ]),
				E('span', { style: 'font-size:12px; font-weight:500; opacity:0.75;' }, [ 'Use ⏸ Pause, 🚫 Block or ⚙ Controls ▾ for speed limits, schedules, quotas & static IP' ]),
				E('div', { class: 'jc-tbl-wrap' }, [
					filteredDevs.length ? E('table', { class: 'jc-tbl' }, [
						E('thead', {}, [
							E('tr', {}, [
								E('th', {}, [ 'Device (Hostname / IP / MAC / Policies)' ]),
								E('th', {}, [ 'Port / Wi-Fi Link' ]),
								E('th', {}, [ 'Live Speed' ]),
								E('th', {}, [ 'Download' ]),
								E('th', {}, [ 'Upload' ]),
								E('th', {}, [ 'Total & Share' ]),
								E('th', {}, [ 'Top Apps' ]),
								E('th', {}, [ 'Admin Controls' ])
							])
						]),
						E('tbody', {}, devRows)
					]) : E('div', { class: 'jc-empty-box' }, [
						E('p', { style: 'margin:0 0 10px 0; font-size:13.5px;' }, [ 'No devices match your current filter selection.' ]),
						E('button', { type: 'button', class: 'jc-m3-btn tonal', click: function() { self.resetAllUsageFilters(); } }, [ 'Reset All Filters' ])
					])
				])
			),

			this.makeCollapsibleCard('dnsblock',
				E('strong', { style: 'font-size:15px;' }, [ '🧱 Router-Wide DNS Content & Domain Blocklist' ]),
				E('span', { style: 'font-size:11.5px; opacity:0.75;' }, [
					((u.dns_block && u.dns_block.categories) ? u.dns_block.categories.length : 0) + ' categories • ' +
					((u.dns_block && u.dns_block.domains) ? u.dns_block.domains.length : 0) + ' custom domains (dnsmasq)'
				]),
				(function() {
					var curDb = u.dns_block || { categories: [], domains: [] };
					var selCats = (self._dnsDraftCats != null) ? self._dnsDraftCats : (curDb.categories || []).slice();
					var domText = (self._dnsDraftDoms != null) ? self._dnsDraftDoms : (curDb.domains || []).join('\n');
					var catDefs = [
						{ id: 'ads', l: '🚫 Ads & Trackers' },
						{ id: 'adult', l: '🔞 Adult / NSFW' },
						{ id: 'social', l: '📱 Social Media' },
						{ id: 'streaming', l: '📺 Video & Streaming' },
						{ id: 'gaming', l: '🎮 Gaming' }
					];
					var ta = E('textarea', {
						id: 'jc_dns_doms',
						rows: '3',
						style: 'width:100%;',
						placeholder: 'One domain per line or comma-separated (e.g. tiktok.com, example.net)',
						input: function(ev) { self._dnsDraftDoms = ev.target.value; }
					}, [ domText ]);
					return E('div', { style: 'display:flex; flex-direction:column; gap:12px;' }, [
						E('div', { style: 'font-size:12px; opacity:0.82;' }, [ 'Blocks domains across the entire router via dnsmasq (pairs cleanly with per-device "Force Router DNS" so devices cannot bypass it). ' ]),
						E('div', { style: 'display:flex; flex-wrap:wrap; gap:8px;' }, catDefs.map(function(cd) {
							var on = selCats.indexOf(cd.id) >= 0;
							return E('button', {
								type: 'button',
								class: 'jc-m3-chip' + (on ? ' active' : ''),
								click: function() {
									var next = selCats.slice();
									var p = next.indexOf(cd.id);
									if (p >= 0) next.splice(p, 1);
									else next.push(cd.id);
									self._dnsDraftCats = next;
									self.renderUsageDashboard();
								}
							}, [ on ? '✓ ' : '', cd.l ]);
						})),
						ta,
						E('div', { style: 'display:flex; gap:8px; justify-content:flex-end; flex-wrap:wrap;' }, [
							E('button', {
								type: 'button',
								class: 'jc-m3-btn',
								click: function() {
									self._dnsDraftCats = [];
									self._dnsDraftDoms = '';
									callSetDnsBlock('', '').then(function(r) {
										jcToast((r && r.message) || 'Cleared DNS blocklist.', 'info');
										self._dnsDraftCats = null; self._dnsDraftDoms = null;
										self.refreshUsageNow();
									});
								}
							}, [ 'Clear Blocklist' ]),
							E('button', {
								type: 'button',
								class: 'jc-m3-btn filled',
								click: function() {
									callSetDnsBlock(selCats.join(','), ta.value || '').then(function(r) {
										jcToast((r && r.message) || 'DNS blocklist updated.', r && r.ok ? 'info' : 'error');
										self._dnsDraftCats = null; self._dnsDraftDoms = null;
										self.refreshUsageNow();
									});
								}
							}, [ '✓ Apply DNS Blocklist' ])
						])
					]);
				})()
			),

			this.makeCollapsibleCard('interfaces',
				E('strong', { style: 'font-size:15px;' }, [ 'Physical Ports, Radios & Uplink Interfaces (All Modes)' ]),
				E('span', { style: 'font-size:11.5px; opacity:0.75;' }, [ (u.interfaces || []).length + ' interfaces' ]),
				E('div', { class: 'jc-tbl-wrap' }, [
					E('table', { class: 'jc-tbl' }, [
						E('thead', {}, [
							E('tr', {}, [
								E('th', {}, [ 'Interface' ]),
								E('th', {}, [ 'Mode Role' ]),
								E('th', {}, [ 'Link State' ]),
								E('th', {}, [ 'Live Rx Rate' ]),
								E('th', {}, [ 'Live Tx Rate' ]),
								E('th', {}, [ 'Rx Consumed' ]),
								E('th', {}, [ 'Tx Consumed' ]),
								E('th', {}, [ 'Total' ]),
								E('th', {}, [ 'Packets / Err' ])
							])
						]),
						E('tbody', {}, ifRows)
					])
				])
			),

			this.makeCollapsibleCard('apps',
				E('strong', { style: 'font-size:15px;' }, [
					focusDev
						? ('Applications & Protocols Used by ' + (focusDev.hostname || focusDev.mac))
						: 'Top Applications & Protocols (Router-Wide L7 Analysis)'
				]),
				this.usageAppFilter !== 'all' ? E('button', {
					type: 'button',
					class: 'jc-m3-btn tonal',
					click: function() {
						self.usageAppFilter = 'all';
						var aEl = document.getElementById('jc_u_appflt');
						if (aEl) aEl.value = 'all';
						self.renderUsageDashboard();
					}
				}, [ 'Clear App Filter: ' + this.usageAppFilter + ' ✕' ]) : E('span', { style: 'font-size:11.5px; opacity:0.75;' }, [ protoCards.length + ' protocols' ]),
				protoCards.length ? E('div', { class: 'jc-proto-grid' }, protoCards)
					: E('p', { style: 'opacity:0.75; margin:0;' }, [ 'No L7 protocol records for this scope yet (pure L2 Bridge/Relayd traffic bypasses NAT conntrack; interface & Wi-Fi counters above remain exact).' ])
			)
		]);

		if (refId) {
			var reFocus = document.getElementById(refId);
			if (reFocus) {
				reFocus.focus({ preventScroll: true });
				if (selStart !== null && typeof reFocus.setSelectionRange === 'function') {
					reFocus.setSelectionRange(selStart, selStart);
				}
			}
		}
	},

	renderUsageTabShell: function() {
		var self = this;

		var focusSel = E('select', {
			id: 'jc_u_focus',
			class: 'jc-m3-select',
			style: 'min-width:260px; max-width:420px;',
			change: function(ev) { self.setFocusDevice(ev.target.value); }
		}, [ E('option', { value: '' }, [ 'All Connected Devices (Router-Wide)' ]) ]);

		var pollSeg = E('div', { id: 'jc_seg_poll', class: 'jc-seg' }, [
			{ s: 1, t: '1s' }, { s: 2, t: '2s' }, { s: 5, t: '5s' }, { s: 10, t: '10s' }, { s: 0, t: 'Pause' }
		].map(function(o) {
			return E('button', {
				type: 'button',
				'data-sec': String(o.s),
				class: 'jc-seg-btn' + (self.usagePollSec === o.s ? ' active' : ''),
				click: function() {
					self.usagePollSec = o.s;
					self.usagePollCounter = 0;
					self.syncChipActiveStates();
					if (o.s > 0) self.refreshUsageNow();
				}
			}, [ o.t ]);
		}));

		var scopeSeg = E('div', { id: 'jc_seg_scope', class: 'jc-seg' }, [
			{ id: 'auto', t: 'Auto' },
			{ id: 'nlbw', t: 'Cycle' },
			{ id: 'session', t: 'Session' },
			{ id: 'baseline', t: 'Δ Zero' }
		].map(function(o) {
			return E('button', {
				type: 'button',
				'data-scope': o.id,
				class: 'jc-seg-btn' + (self.usageScope === o.id ? ' active' : ''),
				click: function() {
					self.usageScope = o.id;
					if (o.id === 'baseline' && !self.baseline) {
						self.setBaselineNow();
						return;
					}
					self.syncChipActiveStates();
					self.renderUsageDashboard();
				}
			}, [ o.t ]);
		}));

		var periodSel = E('select', {
			id: 'jc_u_period',
			class: 'jc-m3-select',
			change: function(ev) { self.usagePeriod = ev.target.value; self.refreshUsageNow(); }
		}, [ E('option', { value: '' }, [ 'Current Cycle' ]) ]);

		var portFltSel = E('select', {
			id: 'jc_u_portflt',
			class: 'jc-m3-select',
			change: function(ev) { self.usagePortFilter = ev.target.value; self.renderUsageDashboard(); }
		}, [ E('option', { value: 'all' }, [ 'Port/Band: All' ]) ]);

		var appFltSel = E('select', {
			id: 'jc_u_appflt',
			class: 'jc-m3-select',
			change: function(ev) { self.usageAppFilter = ev.target.value; self.renderUsageDashboard(); }
		}, [ E('option', { value: 'all' }, [ 'App/Proto: All' ]) ]);

		var minBytesSel = E('select', {
			id: 'jc_u_minflt',
			class: 'jc-m3-select',
			change: function(ev) { self.usageMinBytes = parseInt(ev.target.value, 10) || 0; self.renderUsageDashboard(); }
		}, [
			mkOpt('0', 'Usage: Any Size', true),
			mkOpt('1048576', 'Usage > 1 MB', false),
			mkOpt('10485760', 'Usage > 10 MB', false),
			mkOpt('104857600', 'Usage > 100 MB', false),
			mkOpt('1073741824', 'Usage > 1 GB', false)
		]);

		var sortSel = E('select', {
			class: 'jc-m3-select',
			change: function(ev) { self.usageSort = ev.target.value; self.renderUsageDashboard(); }
		}, [
			mkOpt('total', 'Sort: Total Consumed', true),
			mkOpt('rx_bps', 'Sort: Live Download Speed', false),
			mkOpt('tx_bps', 'Sort: Live Upload Speed', false),
			mkOpt('dl', 'Sort: Downloaded', false),
			mkOpt('ul', 'Sort: Uploaded', false),
			mkOpt('conns', 'Sort: Active Conns', false)
		]);

		var searchInp = E('input', {
			id: 'jc_u_search',
			type: 'text',
			class: 'jc-m3-input',
			style: 'width:205px;',
			placeholder: 'Search host / IP / MAC / app...',
			input: function(ev) { self.usageSearch = ev.target.value; self.renderUsageDashboard(); }
		});

		var nlbwRefSel = E('select', {
			id: 'jc_u_nlbw_ref',
			class: 'jc-m3-select',
			title: 'nlbwmon Netlink Harvest Interval',
			change: function(ev) {
				var v = ev.target.value;
				callUsageAction('set_refresh', v).then(function(r) {
					jcToast((r && r.message) || ('nlbwmon refresh -> ' + v), 'info');
					self.refreshUsageNow();
				});
			}
		}, [
			mkOpt('5s', 'nlbw: 5s', false),
			mkOpt('10s', 'nlbw: 10s', false),
			mkOpt('30s', 'nlbw: 30s', true),
			mkOpt('60s', 'nlbw: 60s', false)
		]);

		var chipDefs = [
			{ id: 'all', label: 'All' },
			{ id: 'online', label: 'Online' },
			{ id: 'wired', label: 'Wired LAN' },
			{ id: 'wifi5', label: '5 GHz Wi-Fi' },
			{ id: 'wifi2', label: '2.4 GHz Wi-Fi' },
			{ id: 'active_now', label: 'Active Now' },
			{ id: 'offline', label: 'Offline' },
			{ id: 'blocked', label: '🚫 Blocked' },
			{ id: 'paused', label: '⏸ Internet Off' },
			{ id: 'limited', label: '⚡ Limited' },
			{ id: 'high_prio', label: '★ High Prio' },
			{ id: 'scheduled', label: '🕐 Scheduled' },
			{ id: 'reserved', label: '📌 Reserved' }
		];
		var filterChips = chipDefs.map(function(c) {
			var active = self.usageFilter === c.id;
			return E('button', {
				type: 'button',
				'data-flt': c.id,
				class: 'jc-m3-chip' + (active ? ' active' : ''),
				click: function() {
					self.usageFilter = c.id;
					self.syncChipActiveStates();
					self.renderUsageDashboard();
				}
			}, [
				E('span', { class: 'jc-chip-chk', style: active ? '' : 'display:none;' }, [ '✓' ]),
				E('span', {}, [ c.label ]),
				E('span', { class: 'jc-chip-cnt', style: 'opacity:0.78;' }, [ '(0)' ])
			]);
		});

		return E('div', { id: 'jc_pane_usage', style: this.activeTab === 'usage' ? '' : 'display:none;' }, [
			E('div', { class: 'jc-m3-panel' }, [
				E('div', { class: 'jc-m3-row' }, [
					E('div', { class: 'jc-m3-grp' }, [
						E('span', { class: 'jc-ctrl-lbl' }, [ 'Focus Device' ]),
						focusSel
					]),
					E('div', { class: 'jc-m3-grp' }, [
						E('span', { class: 'jc-ctrl-lbl' }, [ 'Poll' ]), pollSeg,
						E('span', { class: 'jc-ctrl-lbl' }, [ 'Scope' ]), scopeSeg,
						periodSel
					])
				]),
				E('div', { class: 'jc-m3-row' }, [
					E('div', { class: 'jc-m3-grp' }, filterChips),
					E('div', { class: 'jc-m3-grp' }, [
						searchInp,
						E('label', { style: 'display:inline-flex; align-items:center; gap:6px; font-size:12px; cursor:pointer; padding:0 6px;' }, [
							E('input', {
								type: 'checkbox',
								change: function(ev) { self.showSelfDevices = !!ev.target.checked; self.renderUsageDashboard(); }
							}),
							'Show Router Self'
						])
					])
				]),
				E('div', { class: 'jc-m3-row' }, [
					E('div', { class: 'jc-m3-grp' }, [
						portFltSel,
						appFltSel,
						minBytesSel,
						sortSel,
						E('button', { type: 'button', class: 'jc-m3-btn', click: function() { self.resetAllUsageFilters(); } }, [ 'Reset Filters' ])
					]),
					E('div', { class: 'jc-m3-grp' }, [
						nlbwRefSel,
						E('button', { type: 'button', class: 'jc-m3-btn tonal', click: function() { self.refreshUsageNow(); } }, [ '↻ Refresh' ]),
						E('button', { type: 'button', class: 'jc-m3-btn', click: function() { self.setBaselineNow(); } }, [ 'Set Zero Baseline' ]),
						E('button', { type: 'button', class: 'jc-m3-btn', click: function() { self.clearBaseline(); } }, [ 'Clear Baseline' ]),
						E('button', {
							type: 'button',
							class: 'jc-m3-btn',
							click: function() {
								callUsageAction('commit', '').then(function(r) {
									jcToast((r && r.message) || 'Flushed nlbwmon.', 'info');
									self.refreshUsageNow();
								});
							}
						}, [ 'Flush DB' ]),
						E('button', {
							type: 'button',
							class: 'jc-m3-btn danger',
							click: function() {
								if (!confirm('Clear accumulated nlbwmon traffic history and reset delta counters?')) return;
								callUsageAction('reset_nlbw', '').then(function(r) {
									jcToast((r && r.message) || 'History cleared.', 'info');
									self.refreshUsageNow();
								});
							}
						}, [ 'Reset DB' ]),
						E('button', { type: 'button', class: 'jc-m3-btn filled', click: function() { self.exportUsageCsv(); } }, [ '⬇ Export CSV' ])
					])
				])
			]),
			E('div', { id: 'jc_usage_body' })
		]);
	},

	render: function(loaded) {
		var self = this;
		var st = Array.isArray(loaded) ? (loaded[0] || {}) : (loaded || {});
		var uInit = Array.isArray(loaded) ? loaded[1] : null;
		if (uInit) {
			this.usageData = uInit;
			var up = uInit.uplink_summary || {};
			this.rateHistory.push({ rx: up.rx_bps || 0, tx: up.tx_bps || 0, t: Date.now() });
		}

		this.currentMode = st.mode || (st.has_xpon ? 'gpon' : 'router');
		this.selectedMode = this.currentMode;
		this.selectedWanPort = st.wan_port || ((st.ports && st.ports.length) ? st.ports[st.ports.length - 1].name : 'lan4');
		this.savedUplinks = st.saved_uplinks || [];

		var modeTiles = MODE_CARDS.filter(function(c) {
			return c.id !== 'gpon' || st.has_xpon;
		}).map(function(c) {
			var isRunning = self.currentMode === c.id;
			var isSel = self.selectedMode === c.id;
			return E('button', {
				type: 'button',
				'data-mode': c.id,
				class: 'jc-mode-tile' + (isSel ? ' active' : ''),
				click: function() { self.selectMode(c.id); }
			}, [
				E('div', { class: 'jc-mode-top' }, [
					E('span', { style: 'font-size:19px;' }, [ c.icon ]),
					E('span', { style: 'display:inline-flex; align-items:center; gap:5px;' }, [
						E('span', {
							class: 'jc-mode-chk jc-pill ' + (isRunning ? 'ok' : 'warn'),
							style: (isRunning || isSel ? '' : 'display:none;') + ' padding:1px 7px; font-size:10px;'
						}, [ isRunning ? '✓ Active' : '● Selected (not applied)' ]),
						E('span', { class: 'jc-mode-tag' }, [ c.badge ])
					])
				]),
				E('div', { class: 'jc-mode-name' }, [ c.title ]),
				E('div', { class: 'jc-mode-desc' }, [ c.desc ])
			]);
		});

		var wanPortButtons = (st.ports || []).map(function(p) {
			return E('button', {
				type: 'button',
				'data-port': p.name,
				class: 'jc-port-btn' + (self.selectedWanPort === p.name ? ' active' : ''),
				click: function() { self.selectWanPort(p.name); }
			}, [ p.name.toUpperCase() + (p.up ? (' (' + (p.speed || 'UP') + ')') : ' (Free)') ]);
		});

		var gponPresetSel = E('select', {
			id: 'jc_gpon_preset',
			class: 'jc-m3-select',
			style: 'width:100%; max-width:380px;',
			change: function() { self.updateVisibility(); }
		}, [
			mkOpt('jio', 'Reliance JioFiber (VLAN 1015 DHCP + Option 60/61)', st.gpon_preset === 'jio' || !st.gpon_preset),
			mkOpt('airtel', 'Airtel Xstream Fiber (VLAN 100 PPPoE)', st.gpon_preset === 'airtel'),
			mkOpt('bsnl', 'BSNL Bharat Fiber (VLAN 128 PPPoE)', st.gpon_preset === 'bsnl'),
			mkOpt('custom', 'Custom / Any ISP (VLAN 0=Untagged or 1–4094, DHCP / PPPoE / Static)', st.gpon_preset === 'custom')
		]);

		var gponProtoSel = E('select', {
			id: 'jc_gpon_proto',
			class: 'jc-m3-select',
			style: 'width:100%; max-width:380px;',
			change: function() { self.updateVisibility(); }
		}, [
			mkOpt('dhcp', 'DHCP (IPoE)', st.wan_proto === 'dhcp'),
			mkOpt('pppoe', 'PPPoE', st.wan_proto === 'pppoe'),
			mkOpt('static', 'Static IP', st.wan_proto === 'static')
		]);

		var gponIdSel = E('select', {
			id: 'jc_gpon_id_mode',
			class: 'jc-m3-select',
			style: 'width:100%; max-width:380px;',
			change: function() { self.updateVisibility(); }
		}, [
			mkOpt('native', 'Native Hardware Identity', st.gpon_id_mode !== 'clone'),
			mkOpt('clone', 'Clone Registered Router Identity (GPON SN + MAC)', st.gpon_id_mode === 'clone')
		]);

		var wanProtoSelect = E('select', {
			id: 'jc_wan_proto',
			class: 'jc-m3-select',
			style: 'width:100%; max-width:380px;',
			change: function() { self.updateVisibility(); }
		}, [
			mkOpt('dhcp', 'Automatic DHCP (from Modem / Upstream Router)', st.wan_proto === 'dhcp'),
			mkOpt('pppoe', 'PPPoE (ISP Username & Password)', st.wan_proto === 'pppoe'),
			mkOpt('static', 'Static IP', st.wan_proto === 'static')
		]);

		var bridgeIpSelect = E('select', {
			id: 'jc_bridge_ip_mode',
			class: 'jc-m3-select',
			style: 'width:100%; max-width:380px;',
			change: function() { self.updateVisibility(); }
		}, [
			mkOpt('static', 'Static Management IP (Recommended)', st.lan_proto !== 'dhcp'),
			mkOpt('dhcp', 'Automatic DHCP Client (+ Rescue IP fallback)', st.lan_proto === 'dhcp')
		]);

		var repBandSelect = E('select', {
			id: 'jc_rep_band',
			class: 'jc-m3-select',
			style: 'width:100%; max-width:380px;',
			change: function() { self.updateVisibility(); }
		}, [
			mkOpt('5g', '5 GHz (High Speed)', st.rep_band !== '2g'),
			mkOpt('2g', '2.4 GHz (Long Range)', st.rep_band === '2g')
		]);

		var repEncSelect = E('select', { id: 'jc_rep_enc', class: 'jc-m3-select', style: 'width:100%; max-width:380px;' }, [
			mkOpt('psk2', 'WPA2-PSK (psk2)', st.rep_enc === 'psk2' || !st.rep_enc),
			mkOpt('sae-mixed', 'WPA2/WPA3 Mixed (sae-mixed)', st.rep_enc === 'sae-mixed'),
			mkOpt('sae', 'WPA3-SAE (sae)', st.rep_enc === 'sae'),
			mkOpt('psk', 'WPA-PSK (psk)', st.rep_enc === 'psk'),
			mkOpt('none', 'Open (No Password)', st.rep_enc === 'none')
		]);

		var ap2ChanOpts = [ { v: 'auto', t: 'Auto (Recommended)' } ];
		[1,2,3,4,5,6,7,8,9,10,11].forEach(function(ch) { ap2ChanOpts.push({ v: String(ch), t: 'Channel ' + ch }); });
		var ap2ChanSel = E('select', { id: 'jc_ap2_chan', class: 'jc-m3-select', style: 'width:100%;' },
			ap2ChanOpts.map(function(o) { return mkOpt(o.v, o.t, (st.ap2_cfg_chan || 'auto') === o.v); })
		);
		var ap2HtSel = E('select', { id: 'jc_ap2_htmode', class: 'jc-m3-select', style: 'width:100%;' }, [
			mkOpt('HT20', '20 MHz (Cleanest / Stable)', (st.ap2_htmode || 'HT20') === 'HT20'),
			mkOpt('HT40', '40 MHz (High Speed)', st.ap2_htmode === 'HT40')
		]);

		var ap5ChanOpts = [
			{ v: 'auto', t: 'Auto' }, { v: '36', t: 'Ch 36' }, { v: '40', t: 'Ch 40' },
			{ v: '44', t: 'Ch 44 (Default)' }, { v: '48', t: 'Ch 48' },
			{ v: '149', t: 'Ch 149' }, { v: '153', t: 'Ch 153' }, { v: '157', t: 'Ch 157' }, { v: '161', t: 'Ch 161' }
		];
		var ap5ChanSel = E('select', { id: 'jc_ap5_chan', class: 'jc-m3-select', style: 'width:100%;' },
			ap5ChanOpts.map(function(o) { return mkOpt(o.v, o.t, (st.ap5_cfg_chan || '44') === o.v); })
		);
		var ap5HtSel = E('select', { id: 'jc_ap5_htmode', class: 'jc-m3-select', style: 'width:100%;' }, [
			mkOpt('VHT80', '80 MHz VHT80 (Max Throughput)', (st.ap5_htmode || 'VHT80') === 'VHT80'),
			mkOpt('VHT40', '40 MHz VHT40', st.ap5_htmode === 'VHT40'),
			mkOpt('VHT20', '20 MHz VHT20', st.ap5_htmode === 'VHT20')
		]);

		var scanBandSeg = E('div', { id: 'jc_scan_band_seg', class: 'jc-seg' }, [
			{ v: 'all', t: 'All' }, { v: '5g', t: '5 GHz' }, { v: '2g', t: '2.4 GHz' }
		].map(function(b) {
			return E('button', {
				type: 'button',
				'data-band': b.v,
				class: 'jc-seg-btn' + (self.scanFilter === b.v ? ' active' : ''),
				click: function() {
					self.scanFilter = b.v;
					document.querySelectorAll('#jc_scan_band_seg .jc-seg-btn').forEach(function(el) {
						el.classList.toggle('active', el.getAttribute('data-band') === b.v);
					});
					self.renderScanResults();
				}
			}, [ b.t ]);
		}));

		var modesPane = E('div', { id: 'jc_pane_modes', style: this.activeTab === 'modes' ? '' : 'display:none;' }, [
			E('div', { class: 'jc-card' }, [
				E('h3', {}, [
					E('span', {}, [ '1. Choose Operating Mode' ]),
					E('span', { class: 'jc-pill blue', style: 'font-size:11.5px;' }, [ modeTiles.length + ' Hardware-Tuned Profiles' ])
				]),
				E('div', { class: 'jc-modes-grid' }, modeTiles)
			]),

			E('div', { id: 'jc_sec_gpon', class: 'jc-card' }, [
				E('h3', {}, [ '2. GPON Optical Fiber WAN (' + (st.gpon_netdev || 'pon0') + ')' ]),
				E('div', { class: 'jc-m3-grid2' }, [
					this.makeRow('ISP Fiber Preset', gponPresetSel, 'Uses native Nokia g2425g-gpon / g2425g-fibre / OMCI stack — works with any GPON ISP.'),
					this.makeRow('ONT Identity Mode', gponIdSel, 'Clone your active ISP-registered ONT identity if replacing another router/ONT.')
				]),
				E('div', { id: 'jc_gpon_custom_rows', class: 'jc-m3-grid2' }, [
					this.makeRow('GPON VLAN ID', this.makeInput('gpon_vlan', st.gpon_vlan != null ? st.gpon_vlan : '', '0 or blank = untagged, or 1–4094')),
					this.makeRow('GPON Protocol', gponProtoSel),
					this.makeRow('WAN MTU (optional)', this.makeInput('gpon_mtu', st.wan_mtu || '', '1480 PPPoE / 1500 DHCP'))
				]),
				E('div', { id: 'jc_gpon_pppoe_rows', class: 'jc-m3-grid2' }, [
					this.makeRow('Fiber PPPoE Username', this.makeInput('gpon_pppoe_user', st.pppoe_user, 'ISP PPPoE username')),
					this.makeRow('Fiber PPPoE Password', this.makeInput('gpon_pppoe_pass', '', 'Leave blank to keep existing', true))
				]),
				E('div', { id: 'jc_gpon_static_rows', class: 'jc-m3-grid2' }, [
					this.makeRow('Fiber Static IP / CIDR', this.makeInput('gpon_wan_ip', st.wan_ip, 'e.g. 203.0.113.10/24')),
					this.makeRow('Fiber Gateway', this.makeInput('gpon_wan_gw', st.wan_gw, 'e.g. 203.0.113.1')),
					this.makeRow('Fiber DNS', this.makeInput('gpon_wan_dns', st.wan_dns, 'e.g. 1.1.1.1 8.8.8.8'))
				]),
				E('div', { id: 'jc_gpon_clone_rows', class: 'jc-m3-grid2' }, [
					this.makeRow('GPON Serial (Vendor4 + 8 hex)', this.makeInput('gpon_sn', st.gpon_sn, 'e.g. ALCLB1234567')),
					this.makeRow('WAN MAC (optional)', this.makeInput('gpon_mac', st.gpon_mac, 'e.g. AA:BB:CC:DD:EE:FF')),
					this.makeRow('PLOAM Password / Reg ID', this.makeInput('gpon_ploam', st.gpon_ploam || '', 'Saved to ploam_password (mode 0600)')),
					this.makeRow('HW Version (OMCI, optional)', this.makeInput('gpon_hw_version', st.gpon_hw_version || '', 'Matched to replaced ONT label')),
					this.makeRow('OMCI LOID (optional)', this.makeInput('gpon_loid', st.gpon_loid || '', 'For LOID-auth ISPs (e.g. regional/BSNL)')),
					this.makeRow('LOID Password (optional)', this.makeInput('gpon_loid_pass', '', 'Leave blank if unused', true)),
					this.makeRow('TR-069 OUI (6 hex, optional)', this.makeInput('gpon_oui', st.gpon_oui || '', 'First 6 hex digits of replaced base MAC'))
				])
			]),

			E('div', { id: 'jc_sec_router', class: 'jc-card' }, [
				E('h3', {}, [ '2. Ethernet-WAN Settings' ]),
				this.makeRow('Select Physical WAN Port', E('div', { class: 'jc-port-picker' }, wanPortButtons),
					'Selected port acts as WAN; remaining ports serve LAN devices.'),
				this.makeRow('WAN Connection Type', wanProtoSelect),
				E('div', { id: 'jc_wan_static_rows', class: 'jc-m3-grid2' }, [
					this.makeRow('WAN Static IP / CIDR', this.makeInput('wan_ip', st.wan_ip, 'e.g. 192.168.0.50/24')),
					this.makeRow('WAN Gateway', this.makeInput('wan_gw', st.wan_gw, 'e.g. 192.168.0.1')),
					this.makeRow('WAN DNS', this.makeInput('wan_dns', st.wan_dns, 'e.g. 1.1.1.1 8.8.8.8'))
				]),
				E('div', { id: 'jc_wan_pppoe_rows', class: 'jc-m3-grid2' }, [
					this.makeRow('PPPoE Username', this.makeInput('pppoe_user', st.pppoe_user, 'ISP PPPoE username')),
					this.makeRow('PPPoE Password', this.makeInput('pppoe_pass', '', 'ISP PPPoE password', true))
				])
			]),

			E('div', { id: 'jc_sec_bridge', class: 'jc-card' }, [
				E('h3', {}, [ '2. Wired Bridge / Normal AP Settings' ]),
				this.makeRow('Management IP Mode', bridgeIpSelect, 'Router DHCP server turns off so your main router assigns all client IPs.')
			]),

			E('div', { id: 'jc_sec_repeater', class: 'jc-card' }, [
				E('h3', {}, [
					E('span', {}, [ '2. Upstream Wi-Fi Scanner & Repeater Link' ]),
					E('span', { class: 'jc-pill violet', style: 'font-size:11.5px;' }, [ 'Saved Profiles & Dual-Band Scan' ])
				]),
				E('div', { class: 'jc-m3-subcard', style: 'margin-bottom:12px; padding:12px 14px;' }, [
					E('div', { class: 'jc-m3-field-lbl', style: 'margin-bottom:8px;' }, [ 'Saved Upstream Wi-Fi Profiles (1-Click Load)' ]),
					E('div', { id: 'jc_saved_uplinks', style: 'display:flex; flex-wrap:wrap; gap:8px; align-items:center;' })
				]),
				E('div', { style: 'display:flex; gap:8px; flex-wrap:wrap; align-items:center; justify-content:space-between;' }, [
					E('div', { style: 'display:flex; gap:8px; flex-wrap:wrap; align-items:center;' }, [
						E('button', {
							type: 'button',
							class: 'jc-m3-btn filled',
							click: ui.createHandlerFn(this, 'handleScan')
						}, [ '🔍 Scan 5G & 2.4G Wi-Fi' ]),
						scanBandSeg,
						E('input', {
							type: 'text',
							class: 'jc-m3-input',
							style: 'width:185px;',
							placeholder: 'Filter SSID or channel...',
							input: function(ev) { self.scanQuery = ev.target.value; self.renderScanResults(); }
						})
					]),
					E('button', {
						type: 'button',
						class: 'jc-m3-btn tonal',
						click: ui.createHandlerFn(this, 'handleReconnectWwan')
					}, [ '↻ Reconnect Upstream Wi-Fi' ])
				]),
				E('div', { id: 'jc_scan_box', class: 'jc-scan-table' }),
				E('div', { class: 'jc-m3-grid2', style: 'margin-top:14px;' }, [
					this.makeRow('Uplink Radio Band', repBandSelect),
					this.makeRow('Upstream SSID', this.makeInput('rep_ssid', st.rep_ssid, 'Click a scanned network or type SSID')),
					this.makeRow('Upstream Security', repEncSelect),
					this.makeRow('Upstream Wi-Fi Password', this.makeInput('rep_key', '', 'Leave blank only if Open or keeping active/saved password', true),
						'Leave blank to keep active SSID key (or click a Saved Profile above).', 'jc_rep_key_hint'),
					this.makeRow('Upstream Channel', this.makeInput('rep_channel', st.rep_channel || 'auto', 'auto or channel number')),
					this.makeRow('Lock BSSID (Optional)', this.makeInput('rep_bssid', st.rep_bssid, 'Leave blank for any matching AP'))
				])
			]),

			E('div', { class: 'jc-card' }, [
				E('h3', {}, [ '3. Router Identity, Management IP & Dual-Band Wi-Fi' ]),
				E('div', { class: 'jc-m3-grid2' }, [
					this.makeRow('Router Hostname', this.makeInput('hostname', st.hostname || 'OpenWrt', 'e.g. Nokia-G2425G'),
						'Local portal hostname: http://' + (st.hostname || 'OpenWrt') + '.lan/'),
					E('div', { id: 'jc_bridge_static_rows' }, [
						this.makeRow('Management IP / CIDR', this.makeInput('lan_ip', st.lan_ip || '192.168.1.1/24', 'e.g. 192.168.1.1/24 or 192.168.1.250/24'),
							'For Bridge or L2 relayd Repeater, use an unused IP in your main router subnet.')
					])
				]),
				E('div', { id: 'jc_bridge_extra_rows', class: 'jc-m3-grid2' }, [
					this.makeRow('Gateway (Bridge Static)', this.makeInput('lan_gw', st.lan_gw, 'Main router IP e.g. 192.168.1.1')),
					this.makeRow('DNS (Bridge Static)', this.makeInput('lan_dns', st.lan_dns, 'e.g. 192.168.1.1 1.1.1.1'))
				]),
				E('div', { id: 'jc_rescue_row' }, [
					this.makeRow('Always-On Rescue IP', this.makeInput('rescue_ip', st.rescue_ip || '192.168.29.254/24', 'e.g. 192.168.29.254/24'),
						'Secondary LAN IP kept active in Bridge / L2 Repeater so you can always access the portal by cable.')
				]),
				E('div', { class: 'jc-m3-grid2', style: 'margin-top:8px;' }, [
					E('div', { class: 'jc-m3-subcard' }, [
						E('div', { class: 'jc-m3-subcard-hdr' }, [
							E('div', {}, [
								E('strong', { style: 'font-size:14px;' }, [ '2.4 GHz Radio & AP' ]),
								E('div', { id: 'jc_ap2_sync_note', style: 'font-size:11px; color:#7dd3fc; margin-top:2px;' }, [ 'Synced to 2.4G Repeater Uplink Channel' ])
							]),
							this.makeSwitchRow('ap2_enabled', 'Broadcast', st.ap2_enabled !== false, function() { self.updateApplyPreview(); })
						]),
						this.makeRow('2.4 GHz SSID', this.makeInput('ap2_ssid', st.ap2_ssid, '2.4 GHz Wi-Fi Name')),
						this.makeRow('2.4 GHz Password', this.makeInput('ap2_key', st.ap2_key, 'Min 8 chars (or NONE for open)', true)),
						E('div', { class: 'jc-m3-grid2', style: 'gap:10px;' }, [
							this.makeRow('Channel', ap2ChanSel),
							this.makeRow('Bandwidth', ap2HtSel)
						])
					]),
					E('div', { class: 'jc-m3-subcard' }, [
						E('div', { class: 'jc-m3-subcard-hdr' }, [
							E('div', {}, [
								E('strong', { style: 'font-size:14px;' }, [ '5 GHz Radio & AP' ]),
								E('div', { id: 'jc_ap5_sync_note', style: 'font-size:11px; color:#7dd3fc; margin-top:2px;' }, [ 'Synced to 5G Repeater Uplink Channel' ])
							]),
							this.makeSwitchRow('ap5_enabled', 'Broadcast', st.ap5_enabled !== false, function() { self.updateApplyPreview(); })
						]),
						this.makeRow('5 GHz SSID', this.makeInput('ap5_ssid', st.ap5_ssid, '5 GHz Wi-Fi Name')),
						this.makeRow('5 GHz Password', this.makeInput('ap5_key', st.ap5_key, 'Min 8 chars (or NONE for open)', true)),
						E('div', { class: 'jc-m3-grid2', style: 'gap:10px;' }, [
							this.makeRow('Channel', ap5ChanSel),
							this.makeRow('Width', ap5HtSel)
						])
					])
				])
			]),

			E('div', { class: 'jc-m3-dock' }, [
				E('div', { style: 'display:flex; flex-direction:column; gap:2px; min-width:220px;' }, [
					E('span', { class: 'jc-ctrl-lbl' }, [ 'Ready Configuration Preview' ]),
					E('strong', { id: 'jc_apply_summary', style: 'font-size:13px; color:#e0f2fe;' }, [ 'Loading summary...' ])
				]),
				E('div', { style: 'display:flex; flex-wrap:wrap; gap:8px; align-items:center;' }, [
					E('button', {
						type: 'button',
						class: 'jc-m3-btn',
						click: function() { window.location.reload(); }
					}, [ '↺ Discard / Reload' ]),
					E('button', {
						type: 'button',
						class: 'jc-apply-btn',
						click: ui.createHandlerFn(this, 'handleApplyMode')
					}, [ '✓ Apply Mode & Settings' ])
				])
			]),

			E('div', { class: 'jc-card' }, [
				E('h3', {}, [
					E('span', {}, [ '4. Firmware Updates, Packages & System Maintenance' ]),
					E('span', { class: 'jc-pill blue', style: 'font-size:11.5px;' }, [ '/tmp Free: ' + (st.tmp_free_mb || 0) + ' MB' ])
				]),
				E('div', { class: 'jc-m3-grid2', style: 'margin-bottom:10px;' }, [
					this.makeRow('Installed OpenWrt Build', E('div', { class: 'jc-pill', style: 'padding:8px 12px; border-radius:12px;' }, [
						(st.fw_desc || 'OpenWrt') + (st.kernel ? (' • Linux ' + st.kernel) : '')
					])),
					this.makeRow('Sysupgrade Preservation', E('div', { style: 'display:flex; flex-wrap:wrap; gap:8px; align-items:center;' }, [
						E('span', { id: 'jc_supg_badge', class: 'jc-pill ' + (st.sysupgrade_protected ? 'ok' : 'warn') }, [
							st.sysupgrade_protected
								? ('Protected (' + (st.sysupgrade_total || 16) + ' files in /etc/sysupgrade.conf)')
								: 'Warning: Not yet protected'
						]),
						E('button', {
							type: 'button',
							class: 'jc-m3-btn tonal',
							click: ui.createHandlerFn(this, 'handleProtectSysupgrade')
						}, [ '🛡 Protect Customizations' ])
					]), 'Preserves Router Modes, Saved Uplinks, Aliases & LED fixes across sysupgrade flashes.')
				]),
				st.updates_disabled
					? E('div', { style: 'padding:10px 14px; border-radius:12px; border:1px solid rgba(251,191,36,0.45); background:rgba(180,83,9,0.22); color:#fde68a; font-size:12.5px; margin-bottom:10px;' }, [
						'🔒 Online updates are disabled for this customized firmware build to prevent incompatible upstream flashes or system crashes. Use the portable offline upgrader only.'
					])
					: this.makeRow('GitHub Release Repository', this.makeInput('update_repo', st.update_repo || 'dtechterminal/g2425g-openwrt', 'owner/repo'),
						'Upstream GitHub repository checked when looking for new router OpenWrt releases.'),
				E('div', { style: 'display:flex; flex-wrap:wrap; gap:8px; align-items:center; margin-top:10px;' }, [
					st.updates_disabled
						? E('span', { class: 'jc-pill warn' }, [ '🔒 Online Updates Disabled' ])
						: E('button', {
							type: 'button',
							class: 'jc-m3-btn filled',
							click: ui.createHandlerFn(this, 'handleCheckUpdate')
						}, [ '☁ Check Online Updates' ]),
					E('button', {
						type: 'button',
						class: 'jc-m3-btn tonal',
						click: function(ev) {
							var b = ev.currentTarget; b.disabled = true; b.textContent = 'Repairing APK...';
							callUsageAction('repair_apk_feeds', '').then(function(r) {
								jcToast((r && r.ok) ? r.message : ((r && r.error) || 'Repair failed'), (r && r.ok) ? 'info' : 'warning');
							}).finally(function() { b.disabled = false; b.textContent = '📦 Repair APK Feeds'; });
						}
					}, [ '📦 Repair APK Feeds' ]),
					E('a', {
						href: L.url('admin', 'system', 'flash'),
						class: 'jc-m3-btn',
						style: 'text-decoration:none;'
					}, [ '💾 Backup / Manual Flash' ]),
					E('button', {
						type: 'button',
						class: 'jc-m3-btn danger',
						click: function() {
							if (!confirm('Reboot router now? Network connectivity will pause for ~60 seconds.')) return;
							callUsageAction('reboot', '').then(function() {
								var tUrl = window.location.protocol + '//' + window.location.host + '/';
								ui.showModal('Rebooting Router', [
									E('p', { id: 'jc_reconn_status', style: 'font-weight:600;' }, [ 'Reboot command sent. Waiting for router to come back online...' ])
								]);
								setTimeout(function() { self.waitAndRedirect(tUrl); }, 15000);
							});
						}
					}, [ '⏻ Reboot Router' ])
				]),
				E('div', { id: 'jc_upd_result' })
			])
		]);

		var viewNode = E('div', { class: 'jc-wrap' }, [
			E('style', {}, [ CSS ]),
			E('h2', { style: 'margin-bottom:4px;' }, [ (st.board_model || 'OpenWrt Router') + ' — Unified Mode & Telemetry Control Center' ]),
			E('div', { class: 'cbi-map-descr', style: 'margin-bottom:14px;' }, [
				'Switch effortlessly between Optical GPON Fiber, Ethernet-WAN, Wired Bridge, and Wi-Fi Repeater modes — with Material 3 real-time & per-device traffic analytics.'
			]),

			E('div', { class: 'jc-nav-tabs' }, [
				E('div', { class: 'jc-nav-group' }, [
					E('button', { id: 'jc_tab_modes', type: 'button', class: 'jc-tab-btn' + (this.activeTab === 'modes' ? ' active' : ''), click: function() { self.switchTab('modes'); } }, [ '⚙️ Modes & Setup' ]),
					E('button', { id: 'jc_tab_usage', type: 'button', class: 'jc-tab-btn' + (this.activeTab === 'usage' ? ' active' : ''), click: function() { self.switchTab('usage'); } }, [ '📊 Usage & Devices' ]),
					E('button', { id: 'jc_tab_wifi', type: 'button', class: 'jc-tab-btn' + (this.activeTab === 'wifi' ? ' active' : ''), click: function() { self.switchTab('wifi'); } }, [ '📶 Wi-Fi & Signal' ]),
					E('button', { id: 'jc_tab_security', type: 'button', class: 'jc-tab-btn' + (this.activeTab === 'security' ? ' active' : ''), click: function() { self.switchTab('security'); } }, [ '🛡️ Security & Network' ]),
					E('button', { id: 'jc_tab_system', type: 'button', class: 'jc-tab-btn' + (this.activeTab === 'system' ? ' active' : ''), click: function() { self.switchTab('system'); } }, [ '🧰 System & Diagnostics' ])
				]),
				E('div', { style: 'display:flex; flex-wrap:wrap; gap:6px; align-items:center;' }, [
					E('button', { type: 'button', class: 'jc-m3-btn', click: function() { JCX.toggleTheme(); } }, [ '◐ Theme' ]),
					E('button', { type: 'button', class: 'jc-m3-btn', click: function() { JCX.setAllCollapsed(self.activeTab, false); } }, [ '▾ Expand' ]),
					E('button', { type: 'button', class: 'jc-m3-btn', click: function() { JCX.setAllCollapsed(self.activeTab, true); } }, [ '▸ Compact' ]),
					E('span', { id: 'jc_nav_live_pill', class: 'jc-pill blue jc-mono' }, [ 'Live: Initializing...' ])
				])
			]),
			E('div', { id: 'jc_global_banners' }),
			E('div', { id: 'jc_router_switcher', style: 'display:none; margin-bottom:10px;' }),

			this.renderStatusBar(st),
			modesPane,
			this.renderUsageTabShell(),
			E('div', { id: 'jc_pane_wifi', style: this.activeTab === 'wifi' ? '' : 'display:none;' }, [
				E('div', { id: 'jc_wifi_body' }, [ E('div', { class: 'jc-card' }, [ 'Loading Wi-Fi & Signal...' ]) ])
			]),
			E('div', { id: 'jc_pane_security', style: this.activeTab === 'security' ? '' : 'display:none;' }, [
				E('div', { id: 'jc_security_body' }, [ E('div', { class: 'jc-card' }, [ 'Loading Security & Network...' ]) ])
			]),
			E('div', { id: 'jc_pane_system', style: this.activeTab === 'system' ? '' : 'display:none;' }, [
				E('div', { id: 'jc_system_body' }, [ E('div', { class: 'jc-card' }, [ 'Loading System & Diagnostics...' ]) ])
			]),
			E('div', {
				id: 'jc_ctrl_modal_bg',
				role: 'dialog',
				'aria-modal': 'true',
				click: function(ev) {
					if (ev.target === this) {
						self.expandedCtrlMac = '';
						this.classList.remove('open');
						this.innerHTML = '';
						document.body.classList.remove('jc-modal-open');
						self.renderUsageDashboard();
					}
				}
			})
		]);

		setTimeout(function() {
			JCX.init();
			self.updateVisibility();
			self.renderSavedUplinks();
			self.renderScanResults();
			self.updateApplyPreview();
			JCX.enhanceCards(self.activeTab);
			if (self.activeTab === 'usage') {
				self.renderUsageDashboard();
			} else {
				self.refreshUsageNow();
			}
		}, 0);

		var tick = 0;
		poll.add(function() {
			tick++;
			var jobs = [];
			if (tick % 5 === 0) {
				jobs.push(callStatus().then(function(fresh) {
					var oldBox = document.getElementById('jc_status_box');
					if (oldBox && fresh && fresh.mode) {
						swapPreserveScroll(oldBox, self.renderStatusBarInner(fresh));
					}
				}).catch(function() {}));
			}
			if (self.activeTab === 'usage' && self.usagePollSec > 0) {
				self.usagePollCounter++;
				if (self.usagePollCounter >= self.usagePollSec) {
					self.usagePollCounter = 0;
					jobs.push(self.refreshUsageNow());
				}
			}
			return Promise.all(jobs);
		}, 1);

		if (!document.getElementById('jc_scrolltop_btn')) {
			var stBtn = document.createElement('button');
			stBtn.id = 'jc_scrolltop_btn';
			stBtn.type = 'button';
			stBtn.className = 'jc-scrolltop-btn';
			stBtn.textContent = '↑ Top';
			stBtn.addEventListener('click', function() { window.scrollTo({ top: 0, behavior: 'smooth' }); });
			document.body.appendChild(stBtn);
			window.addEventListener('keydown', function(ev) {
				if (ev.key === 'Escape' && self.expandedCtrlMac) {
					self.expandedCtrlMac = '';
					var bg = document.getElementById('jc_ctrl_modal_bg');
					if (bg) { bg.classList.remove('open'); bg.innerHTML = ''; }
					document.body.classList.remove('jc-modal-open');
					self.renderUsageDashboard();
				}
			});
			window.addEventListener('scroll', function() {
				var y = window.pageYOffset || document.documentElement.scrollTop || 0;
				stBtn.classList.toggle('show', y > 380);
			}, { passive: true });
		}

		return viewNode;
	},

	handleSaveApply: null,
	handleSave: null,
	handleReset: null
});
