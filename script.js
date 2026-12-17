"use strict";
const $ = (s, r = document) => r.querySelector(s);
const $$ = (s, r = document) => Array.from(r.querySelectorAll(s));
const MAX = 6, LIMIT = 99;
const COLORS = ['#E0B84F', '#8E9E4E', '#86C98B', '#F4F1E6', '#6FA58F', '#C77B3E'];
const REDUCED = !!(window.matchMedia && matchMedia('(prefers-reduced-motion: reduce)').matches);
const f2 = x => (Math.round(x * 100) / 100).toString().replace('.', ',');
const names = ids => ids.map(i => 'P' + (i + 1)).join(', ');
const go = sel => $(sel).scrollIntoView({ behavior: 'smooth' });

/* ---------- data algoritma ---------- */
const ALGOS = [
    {
        id: 'fcfs', mod: 'fcfs', n: 'FCFS', full: 'First Come First Served', pre: false, needs: null,
        d: 'Yang datang lebih dulu dilayani lebih dulu.',
        m: 'Antrean biasa: CPU melayani proses sesuai urutan kedatangan sampai selesai.',
        rule: 'AT terkecil dipilih lebih dulu.',
        good: 'Paling sederhana dan tidak ada proses yang terlewat.',
        bad: 'Proses pendek bisa menunggu lama di belakang proses panjang (convoy effect).',
        use: 'Memahami dasar penjadwalan dan beban kerja yang seragam.',
        ic: 'M4 7h16M4 12h12M4 17h8'
    },
    {
        id: 'sjf', mod: 'sjf', n: 'SJF', full: 'Shortest Job First', pre: false, needs: null,
        d: 'Burst terpendek dijalankan lebih dulu.',
        m: 'Saat CPU bebas, dipilih proses siap dengan BT terkecil. Proses yang berjalan tidak disela.',
        rule: 'Di antara proses yang sudah tiba, BT terkecil dipilih.',
        good: 'Rata-rata waktu tunggu biasanya sangat kecil.',
        bad: 'Proses panjang bisa tertunda terus (starvation) dan BT harus diketahui di awal.',
        use: 'Kumpulan proses dengan durasi yang beragam.',
        ic: 'M5 19v-4M10 19v-8M15 19V7M20 19V4'
    },
    {
        id: 'srtf', mod: 'sjf', n: 'SRTF', full: 'Shortest Remaining Time First', pre: true, needs: null,
        d: 'Sisa waktu terpendek boleh menyela proses berjalan.',
        m: 'Versi preemptive dari SJF. Setiap satuan waktu dicek ulang, proses dengan sisa BT terkecil yang berjalan.',
        rule: 'Setiap satuan waktu, proses dengan sisa BT terkecil yang berjalan.',
        good: 'Waktu tunggu rata-rata biasanya paling kecil.',
        bad: 'Banyak perpindahan proses dan proses panjang rawan starvation.',
        use: 'Mengejar waktu tunggu serendah mungkin.',
        ic: 'M12 4a8 8 0 1 0 0 16a8 8 0 0 0 0-16zM12 8v4l3 2'
    },
    {
        id: 'prn', mod: 'priority', n: 'Priority NP', full: 'Priority Non-Preemptive', pre: false, needs: 'priority',
        d: 'Prioritas tertinggi dipilih saat CPU bebas.',
        m: 'Angka prioritas lebih kecil berarti lebih penting. Proses yang sedang berjalan tidak diganggu.',
        rule: 'Angka priority terkecil (paling penting) dipilih saat CPU bebas.',
        good: 'Proses penting dilayani lebih dulu.',
        bad: 'Proses berprioritas rendah bisa menunggu sangat lama.',
        use: 'Ada proses yang jelas lebih penting, tetapi tidak boleh ada gangguan di tengah jalan.',
        ic: 'M6 21V4M6 4h11l-2 4l2 4H6'
    },
    {
        id: 'prp', mod: 'priority', n: 'Priority P', full: 'Priority Preemptive', pre: true, needs: 'priority',
        d: 'Prioritas lebih tinggi langsung menyela.',
        m: 'Setiap satuan waktu dicek ulang. Bila ada proses dengan prioritas lebih tinggi, CPU berpindah.',
        rule: 'Setiap satuan waktu, proses dengan angka priority terkecil yang berjalan.',
        good: 'Proses penting langsung mendapat CPU begitu tiba.',
        bad: 'Starvation lebih mungkin dan perpindahan proses lebih banyak.',
        use: 'Proses penting harus segera dilayani.',
        ic: 'M12 20V6M6 12l6-6l6 6'
    },
    {
        id: 'rr', mod: 'rr', n: 'Round Robin', full: 'Round Robin', pre: true, needs: 'quantum',
        d: 'Setiap proses mendapat jatah waktu bergiliran.',
        m: 'Preemptive berbasis quantum. Proses yang belum selesai kembali ke belakang antrean.',
        rule: 'Antrean FIFO, tiap giliran paling lama sebesar quantum.',
        good: 'Adil dan waktu respons baik untuk semua proses.',
        bad: 'Quantum terlalu kecil membuat banyak perpindahan, terlalu besar menjadi mirip FCFS.',
        use: 'Sistem interaktif yang butuh respons cepat untuk semua proses.',
        ic: 'M20 12a8 8 0 1 1-3-6.2M20 4v4h-4'
    }
];
const algo = id => ALGOS.find(a => a.id === id);
const PRESETS = {
    idle: { rows: [[0, 3, 2], [6, 4, 1], [7, 2, 3], [14, 3, 2]], note: 'Pada FCFS, CPU idle di t=3–6 dan t=12–14.' },
    six: { rows: [[0, 7, 3], [2, 4, 1], [4, 1, 4], [5, 4, 2], [20, 3, 1], [21, 2, 2]], note: 'Pada FCFS, CPU idle di t=16–20.' },
    plain: { rows: [[0, 5, 2], [1, 3, 1], [2, 8, 4], [3, 6, 3]], note: 'Semua proses datang berdekatan, tidak ada idle.' }
};
const toData = list => list.map(([at, bt, pr], i) => ({ id: i + 1, at, bt, pr: pr ?? 1 }));

let sel = 'fcfs', view = 'row', lastOut = null;
const rows = $('#rows');

/* ---------- animasi masuk (scroll reveal) dan angka ---------- */
const io = ('IntersectionObserver' in window) ? new IntersectionObserver(es => es.forEach(e => {
    if (e.isIntersecting) {
        e.target.classList.add('in');
        e.target.querySelectorAll('.cnt').forEach(countUp);
        io.unobserve(e.target);
    }
}), { threshold: .12 }) : null;
function revealCheck() {
    $$('.rv:not(.in)').forEach(el => { if (io) io.observe(el); else { el.classList.add('in'); el.querySelectorAll('.cnt').forEach(countUp) } });
}
function countUp(el) {
    const to = +el.dataset.to;
    if (REDUCED) { el.textContent = to; return }
    const t0 = performance.now();
    const f = now => { const p = Math.min(1, (now - t0) / 900); el.textContent = Math.round(to * (1 - Math.pow(1 - p, 3))); if (p < 1) requestAnimationFrame(f) };
    requestAnimationFrame(f);
}

/* ---------- kartu algoritma ---------- */
function buildCards() {
    $('#algoGrid').innerHTML = ALGOS.map((a, i) => `
  <article class="card rv" style="--d:${(i % 3) * .1}s" data-id="${a.id}" data-pre="${a.pre ? 'pre' : 'np'}">
   <button type="button" class="pick" aria-pressed="false">
    <svg class="ic" viewBox="0 0 24 24" aria-hidden="true"><path d="${a.ic}"/></svg>
    <span class="name">${a.n}</span>
    <span class="tag">${a.pre ? 'Preemptive' : 'Non-preemptive'}${a.needs === 'quantum' ? ' · pakai quantum' : ''}${a.needs === 'priority' ? ' · pakai priority' : ''}</span>
    <span class="desc">${a.d}</span>
   </button>
   <div class="more" hidden>
    <p>${a.m}</p>
    <p><b>Kelebihan:</b> ${a.good}</p>
    <p><b>Kekurangan:</b> ${a.bad}</p>
    <p><b>Cocok untuk:</b> ${a.use}</p>
    <div class="more-act"><a class="btn btn-gold btn-sm" href="#belajar/${a.mod}">Baca modul</a><button type="button" class="btn btn-out btn-sm" data-sim="${a.id}">Coba di simulator</button></div>
   </div>
   <button type="button" class="learn" aria-expanded="false">Detail
    <span class="circ"><svg viewBox="0 0 10 10" aria-hidden="true"><path d="M2 5h6M5.5 2.5L8 5L5.5 7.5"/></svg></span>
   </button>
  </article>`).join('');
    $('#algoSelect').innerHTML = ALGOS.map(a => `<option value="${a.id}">${a.full}</option>`).join('');
}
$('#algoGrid').addEventListener('click', e => {
    const card = e.target.closest('.card'); if (!card) return;
    const sb = e.target.closest('[data-sim]');
    if (sb) { choose(sb.dataset.sim); nav('simulasi'); return }
    if (e.target.closest('.learn')) {
        const m = $('.more', card), b = $('.learn', card);
        m.hidden = !m.hidden; b.setAttribute('aria-expanded', !m.hidden);
    } else if (e.target.closest('.pick')) { choose(card.dataset.id) }
});
$('#algoSelect').addEventListener('change', e => choose(e.target.value));
$('.filters').addEventListener('click', e => {
    const b = e.target.closest('.chip'); if (!b) return;
    $$('.filters .chip').forEach(x => x.setAttribute('aria-pressed', x === b));
    const f = b.dataset.f;
    $$('.card').forEach(c => c.hidden = !(f === 'all' || c.dataset.pre === f));
});
function choose(id) {
    sel = id;
    $$('.card').forEach(c => {
        const on = c.dataset.id === id;
        c.classList.toggle('on', on);
        $('.pick', c).setAttribute('aria-pressed', on);
    });
    $('#algoSelect').value = id;
    $('#qrow').hidden = algo(id).needs !== 'quantum';
    syncMode();
    if (!$('#hasil').hidden) run(false);
}
function syncMode() {
    const a = algo(sel);
    $('table.inp').classList.toggle('no-pr', a.needs !== 'priority');
    $('#prHint').hidden = a.needs !== 'priority';
    $('#algoInfo').textContent = `${a.full} · ${a.pre ? 'Preemptive' : 'Non-preemptive'}. ${a.d}`;
}

/* ---------- wizard ---------- */
const wz = { goal: null, cut: null, rec: null };
const REC = {
    order: { id: 'fcfs', why: 'Kamu mengutamakan urutan kedatangan, dan itu persis cara kerja FCFS.' },
    fair: { id: 'rr', why: 'CPU dibagi bergiliran lewat quantum, sehingga semua proses cepat mendapat giliran.' },
    'short-no': { id: 'sjf', why: 'Proses terpendek didahulukan tanpa menyela, jadi rata-rata waktu tunggu kecil dan alurnya mudah diikuti.' },
    'short-yes': { id: 'srtf', why: 'Proses dengan sisa waktu terpendek boleh menyela, sehingga waktu tunggu rata-rata biasanya paling kecil.' },
    'priority-no': { id: 'prn', why: 'Prioritas dipakai saat CPU bebas, tanpa menyela proses yang sedang berjalan.' },
    'priority-yes': { id: 'prp', why: 'Proses berprioritas lebih tinggi langsung mengambil CPU begitu tiba.' }
};
$('#wizard').addEventListener('click', e => {
    const b = e.target.closest('.chip[data-g]');
    if (b) {
        const g = b.dataset.g; wz[g] = b.dataset.v;
        $$(`.chip[data-g="${g}"]`).forEach(x => x.setAttribute('aria-pressed', x === b));
        if (g === 'goal' && (wz.goal === 'order' || wz.goal === 'fair')) {
            wz.cut = null; $$('.chip[data-g="cut"]').forEach(x => x.setAttribute('aria-pressed', 'false'));
        }
        updateWizard(); return;
    }
    if (e.target.closest('#wzUse')) { choose(wz.rec); nav('simulasi') }
});
function updateWizard() {
    const needCut = wz.goal === 'short' || wz.goal === 'priority';
    $('#q2wrap').hidden = !needCut;
    const key = !wz.goal ? null : needCut ? (wz.cut ? wz.goal + '-' + wz.cut : null) : wz.goal;
    $$('.card').forEach(c => c.classList.remove('rec'));
    const box = $('#wzResult');
    if (!key) { box.hidden = true; wz.rec = null; return }
    const r = REC[key]; wz.rec = r.id;
    box.hidden = false;
    box.innerHTML = `<div><span class="pill">Disarankan</span><p><b>${algo(r.id).full}.</b> ${r.why}</p></div><div class="wz-act"><a class="btn btn-gold" href="#belajar/${algo(r.id).mod}">Baca modul ${algo(r.id).n}</a><button type="button" class="btn btn-out" id="wzUse">Coba di simulator</button></div>`;
    $(`.card[data-id="${r.id}"]`).classList.add('rec');
}

/* ---------- tabel input ---------- */
function addRow(v = {}) {
    if (rows.children.length >= MAX) return null;
    const tr = document.createElement('tr');
    const cell = (c, val, x, label, ph) => `<td class="${x}" data-label="${label}"><input class="${c}" type="text" inputmode="numeric" autocomplete="off" placeholder="${ph}" value="${val ?? ''}"><small class="err"></small></td>`;
    tr.innerHTML = `<td class="pid"><i class="sw" aria-hidden="true"></i><span class="pn"></span></td>${cell('at', v.at, '', 'AT', '0')}${cell('bt', v.bt, '', 'BT', '1')}${cell('pr', v.pr ?? 1, 'pr-col', 'Priority', '1')}<td class="xc"><button type="button" class="x" aria-label="Hapus proses">×</button></td>`;
    $('.x', tr).addEventListener('click', () => {
        if (rows.children.length > 1) { tr.remove(); renumber(); markStale() }
    });
    rows.appendChild(tr); renumber();
    return tr;
}
function renumber() {
    [...rows.children].forEach((tr, i) => {
        $('.pn', tr).textContent = 'P' + (i + 1);
        $('.sw', tr).style.background = COLORS[i % 6];
        $('.at', tr).setAttribute('aria-label', 'AT P' + (i + 1));
        $('.bt', tr).setAttribute('aria-label', 'BT P' + (i + 1));
        $('.pr', tr).setAttribute('aria-label', 'Priority P' + (i + 1));
        $('.x', tr).setAttribute('aria-label', 'Hapus P' + (i + 1));
    });
    const n = rows.children.length;
    $('#cnt').textContent = n + ' dari ' + MAX + ' proses';
    $('#add').disabled = n >= MAX;
    $$('.x', rows).forEach(b => b.disabled = n <= 1);
    syncMode();
}
rows.addEventListener('input', e => {
    e.target.classList.remove('bad');
    const s = e.target.nextElementSibling; if (s) s.textContent = '';
    markStale();
});
rows.addEventListener('keydown', e => {
    if (e.key === 'Enter' && e.target.tagName === 'INPUT') { e.preventDefault(); run(true) }
});
$('#quantum').addEventListener('input', markStale);
$('#quantum').addEventListener('keydown', e => { if (e.key === 'Enter') { e.preventDefault(); run(true) } });
function markStale() { const s = $('#staleTag'); if (s && !$('#hasil').hidden) s.hidden = false }
function loadRows(list, q) {
    rows.innerHTML = '';
    list.forEach(([at, bt, pr]) => addRow({ at, bt, pr }));
    $('#quantum').value = q || 2;
    clearErr(); markStale();
}
function loadPreset(k) { loadRows(PRESETS[k].rows, 2); $('#presetNote').textContent = PRESETS[k].note }
$$('.presets .chip').forEach(b => b.addEventListener('click', () => loadPreset(b.dataset.preset)));
$('#add').addEventListener('click', () => { const tr = addRow({ pr: 1 }); if (tr) $('.at', tr).focus() });
$('#reset').addEventListener('click', () => {
    rows.innerHTML = ''; addRow({ pr: 1 }); addRow({ pr: 1 });
    $('#hasil').hidden = true; $('#presetNote').textContent = ''; clearErr();
});

/* menu mobile */
function closeMenu() { $('#menu').classList.remove('open'); $('#burger').setAttribute('aria-expanded', 'false') }
$('#burger').addEventListener('click', () => {
    const o = $('#menu').classList.toggle('open');
    $('#burger').setAttribute('aria-expanded', o);
});
document.addEventListener('click', e => { if (!e.target.closest('#menu') && !e.target.closest('#burger')) closeMenu() });
document.addEventListener('keydown', e => { if (e.key === 'Escape') closeMenu() });

/* ---------- validasi ---------- */
function clearErr() {
    $$('#simulasi .err').forEach(e => e.textContent = '');
    $$('#simulasi input.bad').forEach(i => i.classList.remove('bad'));
}
function bad(inp, msg) { inp.classList.add('bad'); inp.nextElementSibling.textContent = msg }
function readData() {
    clearErr();
    let ok = true; const data = [];
    const needPr = algo(sel).needs === 'priority';
    [...rows.children].forEach((tr, i) => {
        const num = (inp, min, label, strict) => {
            const v = inp.value.trim();
            if (!strict) { return /^\d+$/.test(v) && +v >= min && +v <= LIMIT ? +v : 1 }
            if (v === '') { bad(inp, label + ' wajib diisi'); ok = false; return 0 }
            if (!/^\d+$/.test(v)) { bad(inp, 'Harus bilangan bulat'); ok = false; return 0 }
            if (+v < min) { bad(inp, 'Minimal ' + min); ok = false; return 0 }
            if (+v > LIMIT) { bad(inp, 'Maksimal ' + LIMIT); ok = false; return 0 }
            return +v;
        };
        data.push({ id: i + 1, at: num($('.at', tr), 0, 'AT', true), bt: num($('.bt', tr), 1, 'BT', true), pr: num($('.pr', tr), 1, 'Priority', needPr) });
    });
    let q = 2;
    const qi = $('#quantum'); qi.classList.remove('bad'); $('#qerr').textContent = '';
    const v = qi.value.trim();
    if (algo(sel).needs === 'quantum') {
        if (!/^\d+$/.test(v) || +v < 1 || +v > LIMIT) { qi.classList.add('bad'); $('#qerr').textContent = 'Bilangan bulat 1–' + LIMIT; ok = false } else q = +v;
    } else if (/^\d+$/.test(v) && +v >= 1) q = +v;
    if (!ok) { const first = $('#simulasi input.bad'); if (first) first.scrollIntoView({ behavior: 'smooth', block: 'center' }) }
    return ok ? { data, q } : null;
}

/* ---------- simulasi ---------- */
function simulate(alg, P, q) {
    const n = P.length, rem = P.map(p => p.bt), start = Array(n).fill(null), ct = Array(n).fill(0);
    const tl = [], log = [];
    let t = 0, done = 0;
    const last = () => tl.length ? tl[tl.length - 1] : undefined;
    const idleStep = () => {
        if (last() !== null) {
            let m = Infinity;
            P.forEach((p, i) => { if (rem[i] > 0 && p.at > t) m = Math.min(m, p.at) });
            log.push({ t, type: 'idle', until: m, wait: P.map((p, i) => i).filter(i => rem[i] > 0 && P[i].at === m) });
        }
        tl.push(null); t++;
    };
    if (alg === 'rr') {
        const order = [...P.keys()].sort((a, b) => P[a].at - P[b].at || a - b);
        let qu = [], ptr = 0;
        const admit = () => { while (ptr < n && P[order[ptr]].at <= t) qu.push(order[ptr++]) };
        while (done < n) {
            admit();
            if (!qu.length) { idleStep(); continue }
            const snap = qu.slice(), i = qu.shift();
            if (start[i] === null) start[i] = t;
            const r = Math.min(q, rem[i]);
            log.push({ t, type: 'rr', p: i, queue: snap, slice: r, left: rem[i] - r });
            for (let k = 0; k < r; k++)tl.push(i);
            t += r; rem[i] -= r; admit();
            if (rem[i] > 0) qu.push(i); else { ct[i] = t; done++ }
        }
    } else {
        const val = i => alg === 'sjf' ? P[i].bt : alg === 'srtf' ? rem[i] : alg === 'fcfs' ? P[i].at : P[i].pr;
        const lab = { fcfs: 'AT', sjf: 'BT', srtf: 'sisa BT', prn: 'prioritas', prp: 'prioritas' }[alg];
        const cmp = (a, b) => val(a) - val(b) || P[a].at - P[b].at || a - b;
        const pre = alg === 'srtf' || alg === 'prp';
        let cur = -1;
        while (done < n) {
            const ready = [];
            P.forEach((p, i) => { if (p.at <= t && rem[i] > 0) ready.push(i) });
            let c = cur;
            if (c < 0 || pre) { c = -1; ready.forEach(i => { if (c < 0 || cmp(i, c) < 0) c = i }) }
            if (c < 0) { idleStep(); continue }
            if (last() !== c) {
                const prev = last();
                log.push({
                    t, type: 'run', p: c, lab,
                    cands: ready.map(i => ({ id: i, v: val(i) })),
                    ties: ready.filter(i => i !== c && val(i) === val(c)),
                    preempted: typeof prev === 'number' && rem[prev] > 0 ? { id: prev, left: rem[prev] } : null
                });
            }
            cur = c;
            if (start[c] === null) start[c] = t;
            tl.push(c); rem[c]--; t++;
            if (rem[c] === 0) { ct[c] = t; done++; cur = -1 }
        }
    }
    const segs = [];
    tl.forEach((v, i) => { const L = segs[segs.length - 1]; if (L && L.p === v) L.e = i + 1; else segs.push({ p: v, s: i, e: i + 1 }) });
    const res = P.map((p, i) => {
        const tat = ct[i] - p.at;
        return { ...p, start: start[i], ct: ct[i], tat, wt: tat - p.bt, rt: start[i] - p.at, slices: segs.filter(s => s.p === i) };
    });
    const total = tl.length, busy = tl.filter(v => v !== null).length;
    return { alg, res, segs, total, busy, idle: total - busy, log, q };
}
function avgOf(o) {
    const n = o.res.length, sum = k => o.res.reduce((a, r) => a + r[k], 0);
    return { n, sTat: sum('tat'), sWt: sum('wt'), sRt: sum('rt'), tat: sum('tat') / n, wt: sum('wt') / n, rt: sum('rt') / n, cpu: o.busy / o.total * 100, tp: n / o.total };
}

/* ---------- potongan tampilan yang dipakai ulang ---------- */
const td = (l, v) => `<td data-label="${l}">${v}</td>`;
function tableHTML(o) {
    const usePr = algo(o.alg).needs === 'priority', m = avgOf(o);
    let h = `<thead><tr><th>Proses</th><th>AT</th><th>BT</th>${usePr ? '<th>Priority</th>' : ''}<th>Mulai</th><th>CT</th><th>TAT<small>CT − AT</small></th><th>WT<small>TAT − BT</small></th><th>RT<small>Mulai − AT</small></th></tr></thead><tbody>`;
    o.res.forEach((r, i) => {
        h += `<tr><td><i class="sw" style="background:${COLORS[i % 6]};margin-right:8px"></i>P${r.id}</td>${td('AT', r.at)}${td('BT', r.bt)}${usePr ? td('Priority', r.pr) : ''}${td('Mulai', r.start)}${td('CT', r.ct)}${td('TAT', r.tat)}${td('WT', r.wt)}${td('RT', r.rt)}</tr>`;
    });
    h += `</tbody><tfoot><tr><td colspan="${usePr ? 6 : 5}">Rata-rata</td>${td('TAT', f2(m.tat))}${td('WT', f2(m.wt))}${td('RT', f2(m.rt))}</tr></tfoot>`;
    return h;
}
function formulaHTML(o) {
    const usePr = algo(o.alg).needs === 'priority';
    const frow = (k, full, sym, num, val) => `
  <div class="frow"><div class="fl2"><span class="fk">${k}<small>${full}</small></span><span class="fx">${sym}${num ? ` <em>= ${num}</em>` : ''}</span></div><b class="fv">${val}</b></div>`;
    return `<div class="pcards">${o.res.map((r, i) => `
  <article class="pc" style="--pc:${COLORS[i % 6]}">
   <header class="pc-h"><h4><i class="sw" style="background:${COLORS[i % 6]}"></i>P${r.id}</h4>
    <div class="mini"><span>AT <b>${r.at}</b></span><span>BT <b>${r.bt}</b></span>${usePr ? `<span>Prio <b>${r.pr}</b></span>` : ''}</div></header>
   <div class="runs"><span>Berjalan</span>${r.slices.map(s => `<span class="tchip">t=${s.s}–${s.e}</span>`).join('')}</div>
   ${frow('CT', 'Completion Time', 'Waktu selesai di Gantt Chart', '', r.ct)}
   ${frow('TAT', 'Turnaround Time', 'CT − AT', `${r.ct} − ${r.at}`, r.tat)}
   ${frow('WT', 'Waiting Time', 'TAT − BT', `${r.tat} − ${r.bt}`, r.wt)}
   ${frow('RT', 'Response Time', 'Mulai − AT', `${r.start} − ${r.at}`, r.rt)}
  </article>`).join('')}</div>`;
}
function decisionHTML(o) {
    const segEnd = t => { const s = o.segs.find(x => x.s <= t && t < x.e); return s ? s.e : t };
    const chip = (i, txt, win) => `<span class="cc${win ? ' win' : ''}">P${i + 1}${txt ? ' · ' + txt : ''}</span>`;
    const timeBox = (t, end, idle) => `<div class="tl-t${idle ? ' idle' : ''}"><b>t=${t}</b><small>→ ${end}</small></div>`;
    return `<ol class="tl">${o.log.map(e => {
        if (e.type === 'idle') {
            return `<li>${timeBox(e.t, segEnd(e.t), true)}<div class="tl-b"><div class="tl-h"><span class="tag-i">IDLE</span>CPU menganggur</div>
    <p class="tl-p">Tidak ada proses yang siap${e.until < Infinity ? `. CPU menunggu sampai t=${e.until}, saat ${names(e.wait)} tiba.` : '.'}</p></div></li>`;
        }
        if (e.type === 'rr') {
            return `<li>${timeBox(e.t, e.t + e.slice, false)}<div class="tl-b"><div class="tl-h"><i class="sw" style="background:${COLORS[e.p % 6]}"></i>${names([e.p])} dijalankan</div>
    <p class="tl-p">Diambil dari depan antrean, berjalan ${e.slice} satuan (quantum = ${o.q}). Sisa BT ${e.left}${e.left === 0 ? ', proses selesai.' : ', kembali ke belakang antrean.'}</p>
    <div class="cands"><span class="cl">Antrean</span>${e.queue.map((id, k) => chip(id, '', k === 0)).join('')}</div></div></li>`;
        }
        const multi = e.cands.length > 1;
        return `<li>${timeBox(e.t, segEnd(e.t), false)}<div class="tl-b"><div class="tl-h"><i class="sw" style="background:${COLORS[e.p % 6]}"></i>${names([e.p])} dijalankan</div>
   <p class="tl-p">${multi ? `Dipilih karena ${e.lab} terkecil di antara proses yang siap.` : `Hanya ${names([e.p])} yang siap.`}</p>
   ${multi ? `<div class="cands"><span class="cl">Kandidat</span>${e.cands.map(c => chip(c.id, `${e.lab} ${c.v}`, c.id === e.p)).join('')}</div>` : ''}
   ${e.ties.length ? `<p class="note-i">Seri dengan ${names(e.ties)}: dipilih yang AT-nya lebih kecil, lalu nomor lebih kecil.</p>` : ''}
   ${e.preempted ? `<p class="note-i">${names([e.preempted.id])} disela, sisa BT ${e.preempted.left}.</p>` : ''}</div></li>`;
    }).join('')}</ol>`;
}
function avgHTML(o) {
    const m = avgOf(o), n = m.n, col = k => o.res.map(r => r[k]).join(' + ');
    const mc = (title, val, formula, extra = '') => `<div class="mc"><span class="mt">${title}</span><b class="mv">${val}</b><span class="mf">${formula}</span>${extra}</div>`;
    return `<div class="mgrid">
  ${mc('Rata-rata TAT', f2(m.tat), `(${col('tat')}) ÷ ${n}<br><em>= ${m.sTat} ÷ ${n}</em>`)}
  ${mc('Rata-rata WT', f2(m.wt), `(${col('wt')}) ÷ ${n}<br><em>= ${m.sWt} ÷ ${n}</em>`)}
  ${mc('Rata-rata RT', f2(m.rt), `(${col('rt')}) ÷ ${n}<br><em>= ${m.sRt} ÷ ${n}</em>`)}
  ${mc('Waktu idle', o.idle, `Total ${o.total} − sibuk ${o.busy}<br><em>= ${o.idle} satuan waktu</em>`)}
  ${mc('CPU Utilization', f2(m.cpu) + '%', `${o.busy} ÷ ${o.total} × 100%`, `<div class="bar" aria-hidden="true"><i style="width:${m.cpu}%"></i></div>`)}
  ${mc('Throughput', f2(m.tp), `${n} proses ÷ ${o.total} satuan waktu`)}
 </div>`;
}
function miniGantt(o, u = 30) {
    const W = o.total * u;
    const marks = [...new Set([0, o.total, ...o.segs.flatMap(s => [s.s, s.e])])].sort((a, b) => a - b);
    const keep = []; let lastX = -99;
    marks.forEach(m => {
        const x = m * u;
        if (x - lastX >= 22 || m === o.total) {
            if (m === o.total && keep.length && x - lastX < 22) keep.pop();
            keep.push(m); lastX = x;
        }
    });
    return `<div class="mgs"><div class="mgi" style="width:${W}px">
  <div class="mg">${o.segs.map(s => {
        const w = (s.e - s.s) * u, lab = s.p === null ? 'IDLE' : 'P' + (s.p + 1);
        return `<div class="ms${s.p === null ? ' idle' : ''}" style="width:${w}px;${s.p === null ? '' : 'background:' + COLORS[s.p % 6]}" title="${lab}: t=${s.s}–${s.e}"><b>${lab}</b>${w >= 56 ? `<small>${s.s}–${s.e}</small>` : ''}</div>`;
    }).join('')}</div>
  <div class="mgx">${keep.map(m => `<span class="g-tick" style="left:${m * u}px">${m}</span>`).join('')}</div>
 </div></div>`;
}
const miniTable = o => `<div class="scroll"><table class="res">${tableHTML(o)}</table></div>`;

/* sel per satuan waktu (dipakai demo beranda dan simulator langkah) */
function unitsOf(o) { const u = Array(o.total).fill(null); o.segs.forEach(s => { for (let k = s.s; k < s.e; k++)u[k] = s.p }); return u }
function cellsHTML(o, upTo, head) {
    const n = o.total, u = unitsOf(o);
    const cells = u.map((p, k) => {
        const first = o.segs.some(s => s.s === k);
        const lab = first ? (p === null ? 'IDLE' : 'P' + (p + 1)) : '';
        return `<div class="dc${p === null ? ' idle' : ''}${k < upTo ? ' on' : ''}" data-k="${k}" style="--c:${p === null ? 'transparent' : COLORS[p % 6]}">${lab}</div>`;
    }).join('');
    const step = n > 20 ? 2 : 1; let ticks = '';
    for (let k = 0; k <= n; k += step)ticks += `<span style="left:${k / n * 100}%">${k}</span>`;
    return `<div class="dtw" style="--n:${n};--t:${head === null ? 0 : head}"><div class="dtrack">${cells}</div>${head !== null ? '<i class="dhead"></i>' : ''}</div><div class="dticks">${ticks}</div>`;
}

/* ---------- tampilan hasil ---------- */
function renderMeta(o) {
    const a = algo(o.alg);
    $('#meta').innerHTML =
        `<span class="pill">${a.full}</span>` +
        (a.needs === 'quantum' ? `<span class="pill">Quantum = ${o.q}</span>` : '') +
        `<span class="pill">Total waktu: ${o.total}</span><span class="pill">CPU idle: ${o.idle}</span>` +
        `<a class="pill pill-link" href="#belajar/${a.mod}">Baca materi ${a.n}</a>` +
        `<span class="pill stale" id="staleTag" hidden>Data berubah, klik Proses untuk memperbarui</span>`;
}
function renderGantt(o) {
    const total = o.total, small = window.innerWidth < 600, LAB = small ? 46 : 56;
    const avail = ($('#gscroll').clientWidth || 900) - LAB - 8;
    const u = Math.max(small ? 26 : 30, Math.min(64, Math.floor(avail / total)));
    const W = total * u;
    const marks = [...new Set([0, total, ...o.segs.flatMap(s => [s.s, s.e])])].sort((a, b) => a - b);
    const keep = []; let lastX = -99;
    marks.forEach(m => {
        const x = m * u;
        if (x - lastX >= 26 || m === total) {
            if (m === total && keep.length && x - lastX < 26) keep.pop();
            keep.push(m); lastX = x;
        }
    });
    const axis = `<div class="g-axis" style="width:${W}px">${keep.map(m => `<span class="g-tick" style="left:${m * u}px">${m}</span>`).join('')}</div>`;
    const block = (s, color, label) => {
        const w = (s.e - s.s) * u, d = s.e - s.s;
        return `<div class="g-seg${s.p === null ? ' idle' : ''}" tabindex="0" style="left:${s.s * u}px;width:${w}px;${s.p === null ? '' : 'background:' + color}" title="${label}: t=${s.s}–${s.e} (${d} satuan)"><span>${label}</span>${w >= 44 ? `<small>${d}</small>` : ''}</div>`;
    };
    let body;
    if (view === 'row') {
        const segs = o.segs.map(s => s.p === null ? block(s, '', 'IDLE') : block(s, COLORS[s.p % 6], 'P' + (s.p + 1))).join('');
        body = `<div class="g-row"><div class="g-lab">CPU</div><div class="g-track" style="width:${W}px;--u:${u}px">${segs}</div></div>`;
    } else {
        body = o.res.map((r, i) => {
            const runs = r.slices.map(s => block(s, COLORS[i % 6], 'P' + r.id)).join('');
            return `<div class="g-row lane"><div class="g-lab"><i class="sw" style="background:${COLORS[i % 6]}"></i>P${r.id}</div><div class="g-track" style="width:${W}px;--u:${u}px"><div class="g-wait" style="left:${r.at * u}px;width:${(r.ct - r.at) * u}px"></div>${runs}</div></div>`;
        }).join('');
    }
    $('#gantt').innerHTML = `<div class="g-inner" style="width:${LAB + W}px;--lab:${LAB}px">${body}${axis}</div>`;
    $('#legend').innerHTML =
        o.res.map((r, i) => `<span><i class="sw" style="background:${COLORS[i % 6]}"></i>P${r.id}</span>`).join('') +
        (view === 'row' ? `<span><i class="sw idle"></i>IDLE (CPU kosong)</span>` : `<span><i class="sw wait"></i>Menunggu (sudah tiba, belum berjalan)</span>`) +
        `<span>Angka kecil di blok = lama eksekusi</span>`;
    const gs = $('#gscroll');
    $('#gHint').hidden = !(gs.scrollWidth > gs.clientWidth + 2);
}
$$('.seg-toggle button').forEach(b => b.addEventListener('click', () => {
    view = b.dataset.view;
    $$('.seg-toggle button').forEach(x => x.setAttribute('aria-pressed', x === b));
    if (lastOut) renderGantt(lastOut);
}));
let rz; window.addEventListener('resize', () => {
    clearTimeout(rz);
    rz = setTimeout(() => { if (lastOut && !$('#hasil').hidden) renderGantt(lastOut) }, 150);
});
function renderTable(o) { $('#resTable').innerHTML = tableHTML(o) }
function renderSteps(o) {
    $('#p1').innerHTML = `<p class="pintro">CT dibaca dari Gantt Chart, lalu TAT, WT, dan RT dihitung dari rumusnya.</p>` + formulaHTML(o);
    $('#p2').innerHTML = `<p class="pintro">Urutan keputusan CPU mulai dari t = 0. Chip emas menandai proses yang dipilih.</p>` + decisionHTML(o);
    $('#p3').innerHTML = `<p class="pintro">Ringkasan seluruh proses. Total waktu dihitung dari t = 0 sampai proses terakhir selesai, jadi idle di awal ikut dihitung.</p>` + avgHTML(o);
}
$('.tabs').addEventListener('click', e => {
    const b = e.target.closest('.chip'); if (!b) return;
    $$('.tabs .chip').forEach(x => x.setAttribute('aria-pressed', x === b));
    ['p1', 'p2', 'p3'].forEach(id => $('#' + id).hidden = id !== b.dataset.tab);
});
function renderStats(o) {
    const m = avgOf(o), n = m.n;
    $('#sTat').textContent = f2(m.tat); $('#cTat').textContent = `${m.sTat} ÷ ${n}`;
    $('#sWt').textContent = f2(m.wt); $('#cWt').textContent = `${m.sWt} ÷ ${n}`;
    $('#sRt').textContent = f2(m.rt); $('#cRt').textContent = `${m.sRt} ÷ ${n}`;
    $('#sCpu').textContent = f2(m.cpu) + '%'; $('#cCpu').textContent = `${o.busy} ÷ ${o.total}`;
    $('#sTp').textContent = f2(m.tp); $('#cTp').textContent = `${n} ÷ ${o.total}`;
}
function renderCompare(inp) {
    const list = ALGOS.map(a => { const o = simulate(a.id, inp.data, inp.q); return { a, m: avgOf(o), runs: o.segs.filter(s => s.p !== null).length } });
    const mn = k => Math.min(...list.map(r => r.m[k]));
    const cls = (r, k) => Math.abs(r.m[k] - mn(k)) < 1e-9 ? ' class="best"' : '';
    const minRuns = Math.min(...list.map(r => r.runs));
    $('#cmpTable').innerHTML = `<thead><tr><th>Algoritma</th><th>Rata-rata TAT</th><th>Rata-rata WT</th><th>Rata-rata RT</th><th>Segmen eksekusi</th><th><span class="sr">Aksi</span></th></tr></thead><tbody>` +
        list.map(r => `<tr class="${r.a.id === sel ? 'cur' : ''}"><td>${r.a.full}${r.a.id === 'rr' ? ` (q = ${inp.q})` : ''}</td><td data-label="TAT"${cls(r, 'tat')}>${f2(r.m.tat)}</td><td data-label="WT"${cls(r, 'wt')}>${f2(r.m.wt)}</td><td data-label="RT"${cls(r, 'rt')}>${f2(r.m.rt)}</td><td data-label="Segmen"${r.runs === minRuns ? ' class="best"' : ''}>${r.runs}</td><td class="act">${r.a.id === sel ? '<span class="pill">Dipakai</span>' : `<button type="button" class="btn btn-out btn-sm" data-pick="${r.a.id}">Pakai</button>`}</td></tr>`).join('') + '</tbody>';
}
$('#cmpTable').addEventListener('click', e => {
    const b = e.target.closest('[data-pick]'); if (!b) return;
    choose(b.dataset.pick); go('#ganttBox');
});
function run(scroll = true) {
    const inp = readData(); if (!inp) return;
    const sec = $('#hasil');
    sec.hidden = false;
    const o = simulate(sel, inp.data, inp.q);
    lastOut = o;
    renderMeta(o); renderGantt(o); renderTable(o); renderSteps(o); renderStats(o); renderCompare(inp);
    anInit(o);
    sec.classList.remove('show'); void sec.offsetWidth; sec.classList.add('show');
    if (scroll) sec.scrollIntoView({ behavior: 'smooth' });
}
$('#run').addEventListener('click', () => run(true));

/* =====================================================
   DEMO HIDUP DI BERANDA
   ===================================================== */
const DEMO = [['fcfs', 2], ['sjf', 2], ['srtf', 2], ['rr', 2]];
const DROWS = [[0, 3, 2], [1, 4, 1], [2, 2, 3], [11, 3, 2]];
let dIdx = 0, dTimer = null, dVisible = true;
function demoStart() {
    const el = $('#demo'); if (!el) return;
    clearTimeout(dTimer);
    const [alg, q] = DEMO[dIdx % DEMO.length], data = toData(DROWS), o = simulate(alg, data, q), u = unitsOf(o), m = avgOf(o);
    $('#dAlgo').textContent = algo(alg).full + (alg === 'rr' ? ` · q = ${q}` : '');
    const metTxt = `Rata-rata WT <b>${f2(m.wt)}</b> · TAT <b>${f2(m.tat)}</b> · RT <b>${f2(m.rt)}</b> · CPU <b>${f2(m.cpu)}%</b>`;
    if (REDUCED) {
        $('#dTrackWrap').innerHTML = cellsHTML(o, o.total, null);
        $('#dState').textContent = 'Selesai'; $('#dQ').innerHTML = ''; $('#dMet').innerHTML = metTxt;
        return;
    }
    $('#dTrackWrap').innerHTML = cellsHTML(o, 0, 0);
    $('#dMet').innerHTML = 'Menghitung…'; $('#dQ').innerHTML = '';
    let t = 0;
    const tick = () => {
        if (document.hidden || !dVisible || $('#pg-home').hidden) { dTimer = setTimeout(tick, 600); return }
        if (t < o.total) {
            const cell = $(`.dc[data-k="${t}"]`, el);
            if (cell) cell.classList.add('on', 'fresh');
            const w = $('.dtw', el); if (w) w.style.setProperty('--t', t + 1);
            const p = u[t];
            $('#dState').textContent = `t = ${t + 1} · ${p === null ? 'CPU idle' : 'CPU menjalankan P' + (p + 1)}`;
            const waiting = data.filter(d => d.at <= t && o.res[d.id - 1].ct > t && d.id - 1 !== p);
            $('#dQ').innerHTML = waiting.length ? waiting.map(d => `<span class="qchip"><i style="background:${COLORS[(d.id - 1) % 6]}"></i>P${d.id}</span>`).join('') : '<span class="qchip">kosong</span>';
            t++;
            dTimer = setTimeout(tick, 540);
        } else {
            $('#dState').textContent = `Selesai pada t = ${o.total}`;
            $('#dQ').innerHTML = '<span class="qchip">kosong</span>';
            $('#dMet').innerHTML = metTxt;
            dTimer = setTimeout(() => { dIdx++; demoStart() }, 2800);
        }
    };
    tick();
}
if ('IntersectionObserver' in window) {
    new IntersectionObserver(es => { dVisible = es[0].isIntersecting }, { threshold: .05 }).observe($('#beranda'));
}

/* =====================================================
   MEDIA BELAJAR
   ===================================================== */
const callout = (c, t, b) => `<div class="co ${c}"><b>${t}</b>${b}</div>`;
const TB = (h, r) => `<div class="scroll"><table class="inf"><thead><tr>${h.map(x => `<th>${x}</th>`).join('')}</tr></thead><tbody>${r.map(x => `<tr>${x.map(c => `<td>${c}</td>`).join('')}</tr>`).join('')}</tbody></table></div>`;
const dataLine = (a, data, q) => data.map(p => `P${p.id} (AT ${p.at}, BT ${p.bt}${a.needs === 'priority' ? `, Prio ${p.pr}` : ''})`).join('; ') + (a.needs === 'quantum' ? `; quantum ${q}` : '');
function ex(alg, rowsArr, q, title, withTable) {
    const a = algo(alg), data = toData(rowsArr), o = simulate(alg, data, q), m = avgOf(o);
    return `<div class="exb"><div class="exh"><span class="pill">${title || a.full}</span></div><p class="note">${dataLine(a, data, q)}</p>${miniGantt(o)}<div class="mets"><span>Rata-rata TAT <b>${f2(m.tat)}</b></span><span>WT <b>${f2(m.wt)}</b></span><span>RT <b>${f2(m.rt)}</b></span><span>CPU <b>${f2(m.cpu)}%</b></span></div>${withTable ? miniTable(o) : ''}</div>`;
}
const tryBtn = (alg, rowsArr, q) => `<button type="button" class="btn btn-gold" data-try="${alg}" data-rows="${JSON.stringify(rowsArr).replace(/"/g, '&quot;')}" data-q="${q}">Coba di simulator</button>`;
function compareHTML(rowsArr, q) {
    const data = toData(rowsArr);
    const list = ALGOS.map(a => { const o = simulate(a.id, data, q); return { a, o, m: avgOf(o) } });
    const mn = k => Math.min(...list.map(r => r.m[k]));
    return TB(['Algoritma', 'Rata-rata TAT', 'Rata-rata WT', 'Rata-rata RT', 'Blok eksekusi'],
        list.map(r => [r.a.full + (r.a.id === 'rr' ? ` (q = ${q})` : ''), ...['tat', 'wt', 'rt'].map(k => { const v = f2(r.m[k]); return Math.abs(r.m[k] - mn(k)) < 1e-9 ? `<b class="best">${v}</b>` : v }), r.o.segs.filter(s => s.p !== null).length]));
}
const SAMPLE = [[0, 7, 3], [2, 4, 1], [4, 1, 4], [5, 4, 2]];

/* ----- isi modul ----- */
function mDasar() {
    return `
<p>Pada komputer dengan satu inti CPU, hanya satu proses yang benar-benar berjalan pada satu saat. Sistem operasi tampak menjalankan banyak program sekaligus karena CPU berpindah dari proses ke proses dengan sangat cepat. Aturan yang menentukan proses mana yang mendapat CPU, kapan, dan berapa lama disebut <b>penjadwalan CPU</b>.</p>
<h4>Mengapa penjadwalan diperlukan</h4>
<p>Tanpa multiprogramming, CPU menganggur setiap kali program menunggu I/O, misalnya membaca disk atau menunggu ketikan pengguna. Dengan multiprogramming, saat satu proses menunggu, CPU diberikan kepada proses lain. Penjadwalan menentukan seberapa baik kesempatan itu dimanfaatkan, dan seberapa adil dan cepat tiap proses merasakannya.</p>
<h4>Siklus CPU burst dan I/O burst</h4>
<p>Eksekusi proses berupa pergantian dua fase: <b>CPU burst</b> (menghitung) dan <b>I/O burst</b> (menunggu perangkat). Proses berakhir dengan sebuah CPU burst. Pengamatan pada banyak program menunjukkan banyak CPU burst pendek dan sedikit yang panjang. Karena itu algoritma yang mengutamakan burst pendek, seperti SJF, atau yang membagi waktu dengan quantum yang pas, seperti Round Robin, bekerja baik pada beban kerja nyata.</p>
<ul>
<li><b>Proses I/O-bound</b>: CPU burst pendek dan sering. Cepat melepas CPU, tetapi sangat peka terhadap waktu respons.</li>
<li><b>Proses CPU-bound</b>: CPU burst panjang dan jarang menunggu I/O. Mudah memonopoli CPU bila penjadwalnya tidak berhati-hati.</li>
</ul>
<h4>Status proses dan perpindahannya</h4>
${stateDiagram()}
${TB(['Perpindahan', 'Pemicu', 'Keterangan'], [
        ['New → Ready', 'Admitted', 'Proses selesai dibuat dan masuk antrean siap.'],
        ['Ready → Running', 'Scheduler dispatch', 'Scheduler memilih proses, dispatcher memberinya CPU.'],
        ['Running → Ready', 'Interrupt', 'Quantum habis atau ada proses lebih penting. Hanya pada sistem preemptive.'],
        ['Running → Waiting', 'Menunggu I/O atau event', 'Proses melepas CPU dengan sukarela.'],
        ['Waiting → Ready', 'I/O selesai', 'Proses kembali bersaing mendapat CPU. Dapat memicu preemption.'],
        ['Running → Terminated', 'Exit', 'Proses selesai dan melepas CPU.']])}
<h4>Tiga tingkat scheduler</h4>
<ul>
<li><b>Long-term scheduler (job scheduler)</b>: memilih program mana yang dimasukkan ke memori untuk menjadi proses. Mengatur derajat multiprogramming dan campuran proses CPU-bound dan I/O-bound.</li>
<li><b>Medium-term scheduler</b>: memindahkan proses sementara ke disk (swapping) saat memori penuh, lalu mengembalikannya.</li>
<li><b>Short-term scheduler (CPU scheduler)</b>: memilih proses dari antrean siap untuk diberi CPU. Dipanggil sangat sering (setiap beberapa milidetik), sehingga harus cepat. Inilah yang disimulasikan aplikasi ini.</li>
</ul>
<h4>Scheduler dan dispatcher</h4>
<p>Scheduler <b>memutuskan</b> proses mana yang berjalan. <b>Dispatcher</b> <b>melaksanakan</b> keputusan itu: melakukan context switch (menyimpan state proses lama dan memuat state proses baru), beralih ke mode user, lalu melompat ke instruksi yang tepat. Waktu yang dipakai disebut <b>dispatch latency</b>, dan itu murni overhead karena tidak ada proses pengguna yang maju selama itu.</p>
<h4>Kapan keputusan penjadwalan terjadi</h4>
<ol>
<li>Proses berpindah dari running ke waiting (menunggu I/O).</li>
<li>Proses berpindah dari running ke ready (interrupt, misalnya quantum habis).</li>
<li>Proses berpindah dari waiting ke ready (I/O selesai).</li>
<li>Proses berakhir.</li>
</ol>
<p>Bila keputusan hanya diambil pada keadaan 1 dan 4, sistemnya <b>non-preemptive</b>: CPU dilepas sendiri oleh proses. Bila keadaan 2 dan 3 juga memicu keputusan, sistemnya <b>preemptive</b>: CPU dapat direbut dari proses yang sedang berjalan.</p>
${callout('warn', 'Harga dari preemption', '<p>Merebut CPU di tengah jalan dapat terjadi saat proses sedang mengubah data bersama di kernel. Tanpa sinkronisasi yang benar, itu memicu race condition. Penjadwalan preemptive lebih responsif, tetapi menuntut desain kernel yang lebih hati-hati.</p>')}
<h4>Kriteria menilai sebuah algoritma</h4>
${TB(['Kriteria', 'Arah yang diinginkan', 'Arti'], [
            ['CPU utilization', 'Sebesar mungkin', 'Persentase waktu CPU benar-benar sibuk.'],
            ['Throughput', 'Sebesar mungkin', 'Jumlah proses selesai per satuan waktu.'],
            ['Turnaround time', 'Sekecil mungkin', 'Dari proses tiba sampai selesai.'],
            ['Waiting time', 'Sekecil mungkin', 'Total waktu di antrean siap.'],
            ['Response time', 'Sekecil mungkin', 'Dari tiba sampai pertama mendapat CPU.']])}
<p>Kriteria ini sering bertentangan. Algoritma yang unggul pada waktu tunggu rata-rata belum tentu adil bagi proses panjang. Memilih algoritma berarti memilih kompromi.</p>
${callout('tip', 'Asumsi model di aplikasi ini', '<ul><li>Satu CPU, tiap proses satu CPU burst tanpa I/O.</li><li>Waktu berupa bilangan bulat, dihitung dari t = 0.</li><li>Biaya context switch dianggap nol.</li><li>Aturan seri: AT lebih kecil, lalu nomor proses lebih kecil.</li></ul>')}`
}

function mMetrik() {
    return `
<p>Semua soal penjadwalan berujung pada lima nilai yang bisa dibaca dari Gantt Chart. Memahami arti tiap nilai membuat rumusnya tidak perlu dihafal, karena rumus itu hanya potongan garis waktu.</p>
<h4>Definisi</h4>
<ul>
<li><b>AT (Arrival Time)</b>: kapan proses tiba di antrean siap.</li>
<li><b>BT (Burst Time)</b>: total waktu CPU yang dibutuhkan.</li>
<li><b>CT (Completion Time)</b>: kapan proses selesai. Waktu absolut di garis waktu, dibaca dari ujung kanan blok terakhir proses itu.</li>
<li><b>Start</b>: kapan proses pertama kali mendapat CPU.</li>
</ul>
<h4>Tiga rumus turunan</h4>
<div class="fxb">TAT = CT − AT<small>Turnaround Time: lama proses berada di sistem</small></div>
<div class="fxb">WT = TAT − BT<small>Waiting Time: lama menunggu = waktu di sistem dikurangi waktu berjalan</small></div>
<div class="fxb">RT = Start − AT<small>Response Time: jeda sampai pertama kali dilayani</small></div>
${timelineViz()}
<p>Garis waktu satu proses terbagi tiga: menunggu sebelum start, lalu berjalan, dan (pada preemptive) menunggu lagi setelah disela. WT mencakup <b>semua</b> bagian menunggu, sedangkan RT hanya bagian menunggu yang pertama. Dari situ mengalir dua sifat penting:</p>
<ul>
<li><b>RT ≤ WT</b> untuk setiap proses.</li>
<li>Pada algoritma <b>non-preemptive</b>, proses tidak pernah disela sehingga hanya ada satu fase menunggu, jadi <b>RT = WT</b>.</li>
</ul>
<h4>Contoh bernilai</h4>
<p><b>Non-preemptive.</b> AT = 2, BT = 4, start t = 5, CT = 9. Maka TAT = 9 − 2 = 7, WT = 7 − 4 = 3, RT = 5 − 2 = 3. Perhatikan WT = RT.</p>
<p><b>Preemptive.</b> AT = 3, BT = 4, start t = 5, disela, CT = 15. Maka TAT = 15 − 3 = 12, WT = 12 − 4 = 8, RT = 5 − 3 = 2. Perhatikan RT jauh lebih kecil dari WT karena sebagian besar waktu menunggu terjadi setelah proses sempat berjalan.</p>
<div class="kcalc">
 <h5>Kalkulator rumus</h5>
 <p class="note">Isi data satu proses, hasilnya muncul otomatis dan datanya diperiksa kewajarannya.</p>
 <div class="kgrid">
  <div class="field"><label for="kAT">AT</label><input id="kAT" type="text" inputmode="numeric" autocomplete="off" value="3"></div>
  <div class="field"><label for="kBT">BT</label><input id="kBT" type="text" inputmode="numeric" autocomplete="off" value="4"></div>
  <div class="field"><label for="kStart">Start</label><input id="kStart" type="text" inputmode="numeric" autocomplete="off" value="5"></div>
  <div class="field"><label for="kCT">CT</label><input id="kCT" type="text" inputmode="numeric" autocomplete="off" value="15"></div>
 </div>
 <div class="kres">
  <div class="kr"><span>TAT = CT − AT</span><b id="kTAT">–</b><em id="kTATf"></em></div>
  <div class="kr"><span>WT = TAT − BT</span><b id="kWT">–</b><em id="kWTf"></em></div>
  <div class="kr"><span>RT = Start − AT</span><b id="kRT">–</b><em id="kRTf"></em></div>
 </div>
 <p class="knote" id="kNote" aria-live="polite"></p>
</div>
<h4>Besaran untuk seluruh proses</h4>
<div class="fxb">Rata-rata X = (Σ X semua proses) ÷ n</div>
<div class="fxb">CPU Utilization = waktu sibuk ÷ total waktu × 100%<small>waktu sibuk = jumlah semua BT</small></div>
<div class="fxb">Throughput = n ÷ total waktu</div>
<p>Total waktu di sini dihitung dari <b>t = 0</b> sampai proses terakhir selesai, jadi idle di awal ikut dihitung. Sebagian buku menghitung dari kedatangan proses pertama, sehingga utilisasinya bisa lebih besar. Ikuti selalu aturan dari soal atau dosen.</p>
<h4>Identitas yang selalu benar</h4>
<ul>
<li><b>TAT = WT + BT</b> untuk tiap proses, sehingga <b>rata-rata TAT = rata-rata WT + rata-rata BT</b>. Jadi rata-rata TAT dan WT selalu bergerak bersama; algoritma yang memperkecil salah satunya memperkecil yang lain (BT tidak berubah).</li>
<li><b>CT ≥ AT + BT</b>. Proses tidak mungkin selesai lebih cepat dari ini, dan tepat sama bila langsung berjalan tanpa terputus.</li>
<li><b>TAT ≥ BT</b>, <b>WT ≥ 0</b>, <b>RT ≥ 0</b>.</li>
<li>Waktu sibuk = <b>Σ BT</b> dan tidak bergantung pada algoritma.</li>
</ul>
${callout('tip', 'Pemeriksaan cepat setelah menghitung', '<ol><li>Σ BT sama dengan jumlah panjang semua blok non-IDLE di Gantt Chart.</li><li>CT terbesar sama dengan total waktu.</li><li>Tidak ada WT atau RT negatif, dan RT ≤ WT.</li><li>Rata-rata TAT − rata-rata WT = rata-rata BT.</li></ol>')}`
}

function mGantt() {
    return `
<p>Gantt Chart adalah garis waktu yang menunjukkan siapa memakai CPU pada rentang waktu tertentu. Hampir semua soal penjadwalan selesai begitu Gantt Chart-nya benar, karena sisanya hanya membaca dan mengurangi.</p>
<h4>Cara membaca</h4>
<ul>
<li>Sumbu mendatar adalah waktu. Tiap blok berlabel proses menempati rentang <code>[mulai, selesai)</code>.</li>
<li>Blok <b>IDLE</b> berarti CPU kosong karena belum ada proses yang siap.</li>
<li><b>CT</b> sebuah proses adalah ujung kanan blok <b>terakhirnya</b>. Pada preemptive, proses bisa punya banyak blok.</li>
<li><b>Start</b> adalah ujung kiri blok <b>pertamanya</b>.</li>
</ul>
<h4>Prosedur membuat Gantt Chart</h4>
<ol>
<li><b>Tulis tabel data</b>: AT, BT, dan (bila perlu) Priority tiap proses. Siapkan kolom Sisa BT.</li>
<li><b>Tentukan aturan pilih</b> algoritmanya, dan apakah boleh menyela.</li>
<li><b>Mulai dari t = 0.</b> Kumpulkan proses yang sudah tiba dan belum selesai (himpunan siap).</li>
<li><b>Pilih satu</b> menurut aturan. Bila seri, pakai aturan seri. Bila himpunan siap kosong, CPU idle sampai kedatangan berikutnya.</li>
<li><b>Jalankan sampai ada kejadian</b>: non-preemptive sampai proses selesai; SRTF dan Priority preemptive sampai ada kedatangan baru atau proses selesai; Round Robin sampai quantum habis atau proses selesai.</li>
<li><b>Catat</b> start pertama dan CT bila selesai, kurangi sisa BT, lalu ulangi dari langkah 3.</li>
<li><b>Hitung</b> TAT, WT, RT, lalu lakukan pemeriksaan cepat.</li>
</ol>
<h4>Coba sendiri: simulator langkah demi langkah</h4>
<p>Pilih algoritma, lalu maju satu satuan waktu demi satu. Perhatikan kolom <b>Sisa BT</b> dan status tiap proses, serta alasan CPU memilih proses tertentu.</p>
<div class="stp" id="stp">
 <div class="stp-ctl">
  <select id="stAlgo" aria-label="Algoritma untuk simulator langkah">${ALGOS.map(a => `<option value="${a.id}">${a.full}</option>`).join('')}</select>
  <button type="button" class="chip" data-s="prev">‹ Mundur</button>
  <button type="button" class="chip" data-s="play" id="stPlay">Putar</button>
  <button type="button" class="chip" data-s="next">Maju ›</button>
  <button type="button" class="chip" data-s="reset">Ulang</button>
 </div>
 <div class="stp-info" id="stInfo"></div>
 <div id="stGantt"></div>
 <div class="scroll"><table class="inf stt" id="stTable"></table></div>
</div>
<h4>Contoh lengkap dengan keputusan CPU</h4>
<p>Berikut SRTF pada data yang sama. Tiap baris menjelaskan mengapa CPU memilih proses tertentu pada saat itu.</p>
${(() => { const o = simulate('srtf', toData([[0, 8, 1], [1, 4, 1], [2, 2, 1]]), 2); return `<div class="exb"><p class="note">P1 (AT 0, BT 8); P2 (AT 1, BT 4); P3 (AT 2, BT 2)</p>${miniGantt(o)}${decisionHTML(o)}</div>` })()}
${callout('warn', 'Kesalahan umum saat menggambar', '<ul><li>Lupa menggabungkan blok yang bersebelahan dengan proses sama (tidak salah, tetapi menyulitkan membaca).</li><li>Menghentikan proses SJF atau Priority non-preemptive di tengah jalan.</li><li>Tidak memperbarui sisa BT pada algoritma preemptive.</li><li>Lupa bahwa proses yang tiba tepat saat quantum habis masuk antrean lebih dulu.</li></ul>')}`
}

function mFcfs() {
    return `
<p><b>First Come First Served</b> adalah algoritma paling sederhana: proses dilayani sesuai urutan kedatangan, persis seperti antrean kasir. Ia <b>non-preemptive</b>, jadi proses yang sudah mulai berjalan sampai selesai.</p>
<h4>Aturan dan algoritma</h4>
<pre>urutkan proses menurut (AT, nomor proses)
t = 0
untuk setiap proses p dalam urutan itu:
    jika t &lt; p.AT:  t = p.AT      # CPU idle sampai p tiba
    p.start = t
    t = t + p.BT
    p.CT = t</pre>
<p>Cukup satu kali pengurutan lalu satu kali lewat, sehingga biayanya <code>O(n log n)</code>, dan hanya kasar pada tahap sorting. Itu sebabnya FCFS sangat murah diimplementasikan, cukup memakai antrean FIFO.</p>
<h4>Sifat-sifat</h4>
<ul>
<li><b>Tidak ada starvation.</b> Sebuah proses hanya didahului proses yang tiba lebih awal, jumlahnya terbatas.</li>
<li><b>WT = RT</b> untuk semua proses, karena non-preemptive.</li>
<li>Hasilnya <b>sangat bergantung pada urutan kedatangan</b>. Dengan proses yang sama, urutan tiba yang berbeda dapat mengubah rata-rata WT berkali lipat.</li>
<li>Tidak peduli panjang proses, sehingga tidak optimal untuk waktu tunggu rata-rata.</li>
</ul>
<h4>Convoy effect</h4>
<p>Bila satu proses CPU-bound panjang berada di depan banyak proses pendek, semuanya harus menunggu. Contoh tiga proses tiba bersamaan di t = 0 dengan BT 24, 3, dan 3:</p>
<div class="exgrid">
${ex('fcfs', [[0, 24], [0, 3], [0, 3]], 2, 'FCFS: P1 lebih dulu')}
${ex('sjf', [[0, 24], [0, 3], [0, 3]], 2, 'SJF: pendek lebih dulu')}
</div>
<p style="margin-top:18px">Pada FCFS, P1 menunggu 0, P2 menunggu 24, P3 menunggu 27, sehingga rata-rata WT = (0 + 24 + 27) ÷ 3 = 17. Bila yang pendek didahulukan (urutan P2, P3, P1), WT-nya 0, 3, 6 sehingga rata-ratanya hanya 3. Data dan CPU sama, perbedaannya hanya urutan.</p>
${callout('tip', 'Kapan FCFS cocok', '<p>Beban kerja yang panjang prosesnya seragam, sistem batch sederhana, atau sebagai pembanding dasar. Di sistem interaktif ia jarang dipakai sendirian.</p>')}
<p>${tryBtn('fcfs', [[0, 24, 1], [0, 3, 1], [0, 3, 1]], 2)}</p>`
}

function mSjf() {
    return `
<p>Gagasannya: mendahulukan pekerjaan terpendek membuat banyak proses selesai cepat, sehingga rata-rata waktu menunggu turun. Ada dua versi: <b>SJF</b> (non-preemptive) dan <b>SRTF</b> (preemptive).</p>
<h4>Aturan</h4>
${TB(['', 'SJF', 'SRTF'], [
        ['Dasar pilihan', 'BT awal terkecil', 'Sisa BT terkecil'],
        ['Kapan memilih', 'Saat CPU bebas', 'Setiap satuan waktu'],
        ['Menyela?', 'Tidak', 'Ya, bila ada yang sisa BT-nya lebih kecil'],
        ['Seri', 'AT lebih kecil, lalu nomor lebih kecil', 'Sama']])}
<h4>Contoh: SJF versus SRTF</h4>
<div class="exgrid">
${ex('sjf', [[0, 8, 1], [1, 4, 1], [2, 2, 1]], 2, 'SJF')}
${ex('srtf', [[0, 8, 1], [1, 4, 1], [2, 2, 1]], 2, 'SRTF')}
</div>
<p style="margin-top:18px">Pada SJF, P1 sudah berjalan di t = 0 dan tidak boleh disela walau P2 dan P3 jauh lebih pendek. Rata-rata WT-nya 5,00. Pada SRTF, P2 menyela di t = 1 (sisa BT 4 &lt; 7), lalu P3 menyela di t = 2 (sisa BT 2 &lt; 3). Rata-rata WT turun menjadi 2,67. Harganya: P1 menunggu paling lama dan diganggu dua kali.</p>
<h4>Mengapa SJF optimal (argumen pertukaran)</h4>
<p>Misalkan dua pekerjaan berurutan, A (BT = a) lalu B (BT = b), dengan a &gt; b, dimulai pada waktu s. Urutan A lalu B memberi WT A = s dan WT B = s + a, jumlahnya 2s + a. Bila ditukar menjadi B lalu A: WT B = s dan WT A = s + b, jumlahnya 2s + b, yang lebih kecil karena b &lt; a. Pekerjaan lain tidak terpengaruh, sebab keduanya tetap menghabiskan total waktu yang sama. Jadi setiap pasangan "panjang sebelum pendek" bisa diperbaiki, dan urutan terbaik adalah dari yang terpendek. Argumen ini berlaku bila <b>semua pekerjaan sudah tersedia bersamaan</b>. Pada AT yang berbeda, SJF belum tentu optimal, sedangkan SRTF tetap optimal untuk rata-rata WT (tanpa biaya perpindahan).</p>
<h4>Masalah praktis: panjang burst tidak diketahui</h4>
<p>Sistem operasi tidak tahu berapa lama CPU burst berikutnya, sehingga harus <b>memprediksinya</b> dari riwayat dengan rata-rata eksponensial:</p>
<div class="fxb">τ(n+1) = α · t(n) + (1 − α) · τ(n)<small>t(n) = burst aktual ke-n, τ(n) = prediksi ke-n, 0 ≤ α ≤ 1</small></div>
<p>Pada α = 0, riwayat terbaru diabaikan (prediksi tidak berubah). Pada α = 1, hanya burst terakhir yang dipakai. Nilai α = 0,5 memberi bobot sama antara masa lalu dan terkini. Contoh dengan τ(0) = 10:</p>
${TB(['n', 'Burst aktual t(n)', 'Prediksi τ(n)', 'Prediksi berikutnya τ(n+1)'], [[0, 6, 10, 8], [1, 4, 8, 6], [2, 6, 6, 6], [3, 4, 6, 5]])}
<h4>Kelemahan</h4>
<ul>
<li><b>Starvation</b>: proses panjang tertunda terus bila proses pendek berdatangan tanpa henti.</li>
<li>SRTF punya overhead perpindahan lebih besar, dan butuh prediksi burst yang akurat.</li>
<li>Rata-rata kecil tidak berarti adil bagi tiap proses.</li>
</ul>
<p>${tryBtn('srtf', [[0, 8, 1], [1, 4, 1], [2, 2, 1]], 2)}</p>`
}

function mPriority() {
    return `
<p>Pada penjadwalan prioritas, tiap proses diberi bilangan prioritas dan CPU diberikan kepada proses yang paling penting. SJF sebenarnya kasus khusus: prioritasnya ditentukan oleh panjang CPU burst yang diprediksi (lebih pendek = lebih penting).</p>
<h4>Konvensi angka</h4>
<p>Tidak ada kesepakatan universal. Di aplikasi ini, <b>angka lebih kecil berarti lebih penting</b>, sama seperti nilai <code>nice</code> di Unix (−20 paling diutamakan, 19 paling mengalah). Sebagian buku memakai arah sebaliknya, jadi selalu cek keterangan soal.</p>
<h4>Dua versi</h4>
<ul>
<li><b>Non-preemptive</b>: prioritas hanya diperiksa saat CPU bebas. Proses penting yang tiba di tengah jalan menunggu sampai proses berjalan selesai.</li>
<li><b>Preemptive</b>: setiap kedatangan diperiksa. Proses yang lebih penting langsung merebut CPU dan sisa BT proses lama disimpan.</li>
</ul>
<h4>Contoh</h4>
<div class="exgrid">
${ex('prn', [[0, 5, 3], [1, 3, 1], [2, 4, 2], [3, 2, 1]], 2, 'Priority non-preemptive')}
${ex('prp', [[0, 5, 3], [1, 3, 1], [2, 4, 2], [3, 2, 1]], 2, 'Priority preemptive')}
</div>
<p style="margin-top:18px">Pada versi non-preemptive, P1 yang berprioritas paling rendah tetap menuntaskan jatahnya karena sudah lebih dulu berjalan. Pada versi preemptive, P1 disela begitu P2 yang lebih penting tiba, sehingga waktu respons proses penting jadi lebih baik dan P1 menanggung penundaan.</p>
<h4>Prioritas statis dan dinamis</h4>
<ul>
<li><b>Statis</b>: ditetapkan sekali, misalnya berdasarkan jenis proses atau biaya. Sederhana tetapi kaku.</li>
<li><b>Dinamis</b>: berubah selama proses hidup, misalnya turun saat proses memakai banyak CPU atau naik saat lama menunggu.</li>
</ul>
<h4>Starvation dan aging</h4>
<p>Bila proses penting terus berdatangan, proses berprioritas rendah mungkin tidak pernah mendapat CPU. Solusinya <b>aging</b>: prioritas proses dinaikkan secara bertahap seiring lamanya menunggu, sehingga pada akhirnya ia pasti terpilih.</p>
<h4>Priority inversion</h4>
<p>Misalkan proses rendah (L) memegang sumber daya yang dibutuhkan proses tinggi (H). H harus menunggu L. Jika ada proses menengah (M) yang tidak butuh sumber daya itu, M dapat menyela L karena prioritasnya lebih tinggi dari L, sehingga L tidak sempat melepas sumber daya, dan H tertahan oleh M yang prioritasnya lebih rendah dari H. Urutan prioritas seakan terbalik. Solusi klasik adalah <b>priority inheritance</b>: selama L memegang sumber daya yang ditunggu H, L sementara mewarisi prioritas H. Masalah ini pernah terjadi pada misi Mars Pathfinder tahun 1997 dan diperbaiki dengan mengaktifkan priority inheritance dari jauh.</p>
<p>${tryBtn('prp', [[0, 5, 3], [1, 3, 1], [2, 4, 2], [3, 2, 1]], 2)}</p>`
}

function mRr() {
    return `
<p><b>Round Robin</b> dirancang untuk sistem time-sharing. Setiap proses mendapat jatah waktu tetap bernama <b>quantum</b>. Bila jatah habis dan proses belum selesai, ia disela dan dikirim ke belakang antrean. Tidak ada proses yang dibiarkan menunggu terlalu lama.</p>
<h4>Cara kerja</h4>
<ol>
<li>Proses yang tiba masuk ke antrean FIFO.</li>
<li>Ambil proses terdepan, jalankan paling lama sebesar quantum.</li>
<li>Bila selesai sebelum quantum habis, CPU langsung diberikan ke proses berikutnya.</li>
<li>Bila belum selesai, proses kembali ke belakang antrean.</li>
</ol>
${callout('warn', 'Aturan seri yang dipakai aplikasi', '<p>Proses yang tiba <b>selama</b> atau <b>tepat saat</b> jatah proses lain berakhir masuk antrean lebih dulu daripada proses yang baru dihentikan. Aturan ini tidak universal, sebagian buku menaruh proses yang disela lebih dulu, jadi cek aturan soal.</p>')}
<h4>Contoh: pengaruh quantum</h4>
<div class="exgrid">
${ex('rr', SAMPLE, 2, 'Round Robin, q = 2')}
${ex('rr', SAMPLE, 4, 'Round Robin, q = 4')}
</div>
<h4>Memilih quantum</h4>
<ul>
<li><b>Terlalu kecil</b>: banyak context switch. Dengan biaya perpindahan s dan quantum q, hanya sebagian waktu yang berguna.</li>
<li><b>Terlalu besar</b>: bila q lebih besar dari semua BT, tidak ada yang disela dan hasilnya sama dengan FCFS.</li>
<li><b>Aturan praktis</b>: sekitar 80% CPU burst sebaiknya lebih pendek dari quantum, supaya sebagian besar proses selesai dalam satu giliran.</li>
</ul>
<div class="fxb">Efisiensi ≈ q ÷ (q + s)<small>q = quantum, s = biaya context switch</small></div>
<p>Dengan q = 4 ms dan s = 1 ms, efisiensinya 4 ÷ 5 = 80%. Dengan q = 1 ms dan s = 1 ms, hanya 50%: separuh waktu terbuang untuk berpindah.</p>
<h4>Batas waktu respons</h4>
<p>Bila ada n proses di antrean dan tiap proses memakai penuh quantum, sebuah proses menunggu paling lama <b>(n − 1) × q</b> sebelum mendapat CPU lagi. Jadi n = 5 dan q = 4 ms memberi jeda terburuk 16 ms. Itulah jaminan keadilan Round Robin: tidak ada proses yang terlupakan.</p>
<h4>Kelebihan dan kekurangan</h4>
<ul>
<li>Waktu respons baik dan merata, tidak ada starvation.</li>
<li>Rata-rata TAT dan WT biasanya lebih besar dari SJF atau SRTF.</li>
<li>Kinerjanya sangat bergantung pada pemilihan quantum.</li>
</ul>
<p>${tryBtn('rr', SAMPLE, 2)}</p>`
}

function mIdle() {
    const data = toData(PRESETS.idle.rows), o = simulate('fcfs', data, 2), m = avgOf(o);
    return `
<p>CPU <b>idle</b> adalah keadaan ketika CPU tidak menjalankan proses apa pun karena belum ada proses di antrean siap, padahal masih ada proses yang akan tiba. Idle bukan kesalahan algoritma: tidak ada yang bisa dijalankan.</p>
<h4>Kapan idle terjadi</h4>
<ul>
<li><b>Di awal</b>: bila AT terkecil lebih dari 0, CPU idle dari t = 0 sampai proses pertama tiba.</li>
<li><b>Di tengah</b>: bila semua proses yang sudah tiba selesai sebelum proses berikutnya tiba.</li>
<li><b>Tidak pernah di akhir</b>: setelah proses terakhir selesai simulasi berhenti, sehingga tidak ada idle di akhir.</li>
</ul>
<h4>Contoh dengan dua jeda idle</h4>
<p class="note">${dataLine(algo('fcfs'), data, 2)}</p>
${miniGantt(o)}
${miniTable(o)}
<p>P1 selesai di t = 3 padahal P2 baru tiba di t = 6, jadi CPU idle di 3–6. P3 selesai di t = 12 dan P4 baru tiba di t = 14, jadi idle lagi di 12–14. Waktu sibuk sama dengan jumlah BT = ${o.busy}, total waktu = ${o.total}, sehingga waktu idle = ${o.idle}.</p>
<div class="fxb">CPU Utilization = ${o.busy} ÷ ${o.total} × 100% = ${f2(m.cpu)}%<small>tanpa idle, nilainya 100%</small></div>
<h4>Sifat penting: work-conserving</h4>
<p>FCFS, SJF, SRTF, Priority, dan Round Robin semuanya bersifat <b>work-conserving</b>: CPU hanya idle bila memang tidak ada proses siap. Konsekuensinya:</p>
<ul>
<li><b>Waktu selesai proses terakhir (total waktu) sama</b> untuk semua algoritma pada data yang sama.</li>
<li><b>CPU Utilization dan jumlah waktu idle juga sama</b>, tidak bisa diperbaiki dengan mengganti algoritma. Idle hanya bisa dikurangi bila prosesnya datang lebih rapat.</li>
<li><b>Idle tidak menambah WT proses mana pun</b>, sebab idle hanya terjadi saat tidak ada proses yang sedang menunggu.</li>
</ul>
${callout('tip', 'Dua konvensi menghitung', '<p>Aplikasi ini menghitung total waktu dari t = 0, sehingga idle di awal ikut dihitung. Sebagian buku menghitung dari kedatangan proses pertama. Pada kasus tanpa idle di awal keduanya sama, tetapi bila proses pertama tiba di t = 4, versi buku memberi utilisasi lebih besar.</p>')}
<p><button type="button" class="btn btn-gold" data-try="fcfs" data-rows="${JSON.stringify(PRESETS.idle.rows).replace(/"/g, '&quot;')}" data-q="2">Coba di simulator</button></p>`
}

function mBanding() {
    return `
<p>Tidak ada algoritma terbaik untuk semua keadaan. Tabel berikut adalah hasil nyata pada data contoh, dihitung langsung oleh simulator. Nilai terbaik tiap kolom berwarna emas.</p>
<p class="note">Data: ${dataLine(algo('rr'), toData(SAMPLE), 2)}.</p>
${compareHTML(SAMPLE, 2)}
<p>Perhatikan bahwa algoritma yang unggul di satu kolom jarang unggul di semua kolom. Biasanya SRTF terbaik untuk TAT dan WT, sedangkan Round Robin kuat pada RT.</p>
<h4>Matriks sifat</h4>
${TB(['Algoritma', 'Menyela', 'Perlu tahu BT', 'Risiko starvation', 'Kekuatan utama'], [
        ['FCFS', 'Tidak', 'Tidak', 'Tidak', 'Sederhana dan adil menurut kedatangan'],
        ['SJF', 'Tidak', 'Ya', 'Ya', 'WT rendah, optimal bila semua tersedia bersamaan'],
        ['SRTF', 'Ya', 'Ya', 'Ya', 'WT rata-rata terkecil'],
        ['Priority NP', 'Tidak', 'Tidak (butuh prioritas)', 'Ya', 'Mengutamakan proses penting'],
        ['Priority P', 'Ya', 'Tidak (butuh prioritas)', 'Ya', 'Proses penting langsung dilayani'],
        ['Round Robin', 'Ya (quantum)', 'Tidak', 'Tidak', 'Respons merata dan cepat']])}
<h4>Pohon keputusan</h4>
<ol>
<li>Apakah ada proses yang jelas lebih penting? Bila ya, <b>Priority</b>, dan tambahkan aging.</li>
<li>Apakah respons cepat dan merata yang utama (sistem interaktif)? <b>Round Robin</b> dengan quantum yang pas.</li>
<li>Apakah panjang proses diketahui atau dapat diprediksi dan yang dikejar rata-rata WT? <b>SJF</b> (tanpa menyela) atau <b>SRTF</b> (boleh menyela).</li>
<li>Selain itu, atau bila kesederhanaan lebih penting: <b>FCFS</b>.</li>
</ol>
${callout('tip', 'Peringatan', '<p>SRTF yang paling kecil rata-rata WT-nya bergantung pada asumsi tidak ada biaya context switch dan BT diketahui pasti. Di sistem nyata, kedua asumsi itu tidak terpenuhi, sehingga algoritma "paling optimal" belum tentu paling baik.</p>')}
<p>Aplikasi ini juga menyediakan tabel perbandingan otomatis di bawah hasil simulasi untuk data milikmu sendiri.</p>`}

function mLanjut() {
    return `
<p>Algoritma dasar jarang dipakai murni di sistem nyata. Berikut gagasan lanjutan yang sering dibahas pada mata kuliah sistem operasi.</p>
<h4>HRRN (Highest Response Ratio Next)</h4>
<p>Non-preemptive. Saat CPU bebas, dipilih proses dengan rasio terbesar:</p>
<div class="fxb">Rasio = (W + S) ÷ S<small>W = waktu menunggu sejauh ini, S = BT</small></div>
<p>Proses pendek punya S kecil sehingga rasionya besar, jadi tetap diuntungkan. Namun W terus bertambah, sehingga proses panjang akhirnya mendapat rasio tertinggi. Dengan begitu HRRN mencegah starvation tanpa perlu aging terpisah.</p>
<h4>Multilevel Queue</h4>
<p>Antrean siap dibagi menjadi beberapa antrean menurut jenis proses (misalnya sistem, interaktif, batch), masing-masing dengan algoritma sendiri. Antrean dijadwalkan dengan prioritas tetap atau pembagian waktu antar antrean. Kelemahannya: proses terkunci pada satu antrean.</p>
<h4>Multilevel Feedback Queue (MLFQ)</h4>
<p>Proses boleh berpindah antrean berdasarkan perilakunya, sehingga tidak perlu tahu BT di awal. Aturan khasnya:</p>
<ol>
<li>Proses di antrean berprioritas lebih tinggi dijalankan lebih dulu.</li>
<li>Proses di antrean yang sama dijadwalkan dengan Round Robin.</li>
<li>Proses baru masuk di antrean teratas.</li>
<li>Proses yang menghabiskan seluruh jatahnya turun satu tingkat. Proses yang melepas CPU sebelum jatah habis (khas proses interaktif) bertahan.</li>
<li>Secara berkala semua proses dinaikkan kembali ke atas (boost) agar tidak starvation dan agar proses yang berubah sifat dapat dinilai ulang.</li>
</ol>
<p>Efeknya, proses interaktif yang pendek tetap responsif, sedangkan proses CPU-bound turun ke antrean bawah dengan quantum lebih besar.</p>
<h4>Penjadwalan multiprosesor</h4>
<ul>
<li><b>Load balancing</b>: menjaga semua inti sama sibuknya, lewat <i>push migration</i> (inti sibuk mendorong tugas) atau <i>pull migration</i> (inti kosong menarik tugas).</li>
<li><b>Processor affinity</b>: lebih baik menjaga proses tetap di inti yang sama agar isi cache-nya masih berguna. Ini sering bertentangan dengan load balancing.</li>
</ul>
<h4>Real-time</h4>
<p>Pada sistem real-time, benar tidaknya hasil juga ditentukan oleh <b>tenggat (deadline)</b>.</p>
<ul>
<li><b>Rate Monotonic (RM)</b>: prioritas statis, periode lebih pendek berarti prioritas lebih tinggi.</li>
<li><b>Earliest Deadline First (EDF)</b>: prioritas dinamis, tugas dengan deadline terdekat dijalankan lebih dulu. Optimal di satu CPU: jika himpunan tugas bisa dijadwalkan oleh suatu algoritma, EDF juga bisa (utilisasi total ≤ 1 untuk tugas periodik dengan deadline sama dengan periode).</li>
</ul>
<div class="fxb">RM terjamin bila U ≤ n(2<sup>1/n</sup> − 1)<small>n = 2 → sekitar 0,828; n = 3 → sekitar 0,780; n besar → ln 2 ≈ 0,693</small></div>
<p>Ini batas yang cukup (bukan syarat perlu): himpunan tugas dengan utilisasi di atas batas masih mungkin bisa dijadwalkan, tetapi harus dibuktikan dengan analisis lain.</p>
<h4>Contoh di sistem nyata</h4>
<p>Linux memakai <b>Completely Fair Scheduler (CFS)</b> sejak versi 2.6.23, yang mencatat <i>virtual runtime</i> tiap proses dan selalu menjalankan proses dengan virtual runtime terkecil (disimpan di pohon red-black), dengan bobot dari nilai <code>nice</code>. Pada kernel yang lebih baru (6.6 ke atas) algoritmanya digantikan oleh <b>EEVDF</b>, yang masih berpegang pada gagasan pembagian CPU yang adil tetapi memperhatikan juga tenggat latensi. Windows memakai prioritas dinamis berlapis dengan quantum.</p>`}

function mRangkum() {
    const G = GLOSS;
    return `
<h4>Cheat sheet algoritma</h4>
${TB(['Algoritma', 'Yang dipilih', 'Menyela', 'Seri'], [
        ['FCFS', 'AT terkecil', 'Tidak', 'Nomor proses lebih kecil'],
        ['SJF', 'BT terkecil dari yang siap', 'Tidak', 'AT lebih kecil, lalu nomor'],
        ['SRTF', 'Sisa BT terkecil, tiap satuan waktu', 'Ya', 'AT lebih kecil, lalu nomor'],
        ['Priority NP', 'Angka priority terkecil saat CPU bebas', 'Tidak', 'AT lebih kecil, lalu nomor'],
        ['Priority P', 'Angka priority terkecil, tiap satuan waktu', 'Ya', 'AT lebih kecil, lalu nomor'],
        ['Round Robin', 'Depan antrean, paling lama q', 'Ya (q habis)', 'Yang baru tiba masuk antrean dulu']])}
<h4>Rumus</h4>
<div class="fxb">TAT = CT − AT &nbsp;·&nbsp; WT = TAT − BT &nbsp;·&nbsp; RT = Start − AT</div>
<div class="fxb">Util = Σ BT ÷ total × 100% &nbsp;·&nbsp; Throughput = n ÷ total</div>
<h4>Jebakan yang paling sering terjadi</h4>
<ol>
<li><b>CT dianggap BT.</b> CT adalah waktu absolut. Proses dengan BT 3 yang mulai di t = 6 punya CT 9.</li>
<li><b>Lupa idle di awal.</b> Bila proses pertama baru tiba di t = 3, CPU idle di 0–3, dan itu ikut total waktu di aplikasi ini.</li>
<li><b>WT dan RT dianggap selalu sama.</b> Sama hanya pada non-preemptive.</li>
<li><b>Urutan antrean Round Robin salah</b> saat ada kedatangan tepat di akhir quantum.</li>
<li><b>SJF memakai sisa BT.</b> SJF memakai BT awal dan tidak menyela. Sisa BT milik SRTF.</li>
<li><b>Arah angka priority terbalik.</b> Ikuti aturan soal.</li>
<li><b>Mengabaikan aturan seri.</b> Hasil bisa berbeda bila seri dipilih sembarang.</li>
<li><b>Tidak memperbarui sisa BT</b> pada algoritma preemptive.</li>
</ol>
<h4>Daftar periksa sebelum menyerahkan jawaban</h4>
<ul>
<li>Σ BT sama dengan total panjang blok non-IDLE.</li>
<li>CT terbesar sama dengan total waktu.</li>
<li>Tidak ada WT atau RT negatif, dan RT ≤ WT.</li>
<li>Rata-rata TAT − rata-rata WT = rata-rata BT.</li>
<li>Pada non-preemptive, WT sama dengan RT.</li>
</ul>
<h4>Istilah</h4>
<div class="cards">${G.map(g => `<div class="tc"><span class="ab">${g[0]}</span><span class="nm">${g[1]}</span><p>${g[2]}</p></div>`).join('')}</div>
<p>Selesai membaca? Uji dirimu lewat latihan, lalu coba data milikmu sendiri di simulator untuk memastikan hitungan manual sama dengan hasil aplikasi.</p>
<p><a class="btn btn-gold" href="#latihan">Lanjut ke Latihan</a> <a class="btn btn-out" href="#simulasi">Coba Simulator</a></p>`}


/* ----- visual: diagram status proses dan garis waktu metrik ----- */
function stateDiagram() {
    const box = (x, y, w, t, cls = '') => `<g class="sd-b ${cls}"><rect x="${x}" y="${y}" width="${w}" height="44" rx="12"/><text x="${x + w / 2}" y="${y + 27}" text-anchor="middle">${t}</text></g>`;
    return `<figure class="viz"><svg class="sd" viewBox="0 0 740 290" role="img" aria-labelledby="sdT">
<title id="sdT">Diagram status proses: New ke Ready, Ready ke Running, Running ke Terminated, Running ke Ready karena interrupt, Running ke Waiting karena menunggu I/O, Waiting ke Ready saat I/O selesai.</title>
<defs><marker id="sdA" viewBox="0 0 10 10" refX="8" refY="5" markerWidth="7" markerHeight="7" orient="auto-start-reverse"><path d="M1 1L9 5L1 9z" class="sd-ah"/></marker></defs>
${box(10, 108, 110, 'New')}${box(190, 108, 110, 'Ready', 'q')}${box(400, 108, 110, 'Running', 'run')}${box(590, 108, 140, 'Terminated')}${box(295, 220, 110, 'Waiting')}
<g class="sd-l" marker-end="url(#sdA)"><path d="M120 130H188"/><path d="M300 130H398"/><path d="M510 130H588"/><path d="M440 108C440 36 270 36 270 106"/><path d="M475 152C475 200 440 236 407 242"/><path d="M295 242C245 242 245 200 245 154"/></g>
<g class="sd-t"><text x="154" y="120" text-anchor="middle">admitted</text><text x="349" y="120" text-anchor="middle">dispatch</text><text x="549" y="120" text-anchor="middle">exit</text><text x="355" y="46" text-anchor="middle">interrupt (quantum habis / ada yang lebih penting)</text><text x="488" y="214" text-anchor="start">menunggu I/O</text><text x="232" y="232" text-anchor="end">I/O selesai</text></g>
</svg><figcaption>Hanya <b>Ready → Running</b> yang dipilih scheduler. Panah <b>interrupt</b> hanya ada pada sistem preemptive.</figcaption></figure>`;
}
function timelineViz() {
    const AT = 3, segs = [['w', 2, 'menunggu'], ['r', 2, 'jalan'], ['w', 6, 'menunggu lagi'], ['r', 2, 'jalan']], T = 12;
    const pc = n => (n / T * 100) + '%';
    let at = 0; const ticks = [0, 2, 4, 10, 12].map(k => `<span style="left:${pc(k)}">${AT + k}</span>`).join('');
    const bar = segs.map(([c, n, l]) => `<span class="${c}" style="flex:${n}">${l}</span>`).join('');
    return `<figure class="viz"><div class="tlv" role="img" aria-label="Garis waktu satu proses: tiba di t=3, menunggu 2, berjalan 2, menunggu 6, berjalan 2, selesai di t=15. TAT 12, WT 8, RT 2.">
<div class="tlv-row"><span class="tlv-l">Proses</span><div class="tlv-bar">${bar}</div></div>
<div class="tlv-row"><span class="tlv-l"></span><div class="tlv-ticks">${ticks}</div></div>
<div class="tlv-row"><span class="tlv-l">TAT</span><div class="tlv-tr"><i class="tat" style="left:0;width:100%">CT − AT = 15 − 3 = 12</i></div></div>
<div class="tlv-row"><span class="tlv-l">WT</span><div class="tlv-tr"><i class="wt" style="left:0;width:${pc(2)}">2</i><i class="wt" style="left:${pc(4)};width:${pc(6)}">6</i></div></div>
<div class="tlv-row"><span class="tlv-l">RT</span><div class="tlv-tr"><i class="rt" style="left:0;width:${pc(2)}">2</i></div></div>
</div><figcaption>Contoh preemptive: AT = 3, BT = 4, CT = 15. WT = 2 + 6 = 8 (semua bagian menunggu). RT = 2 (hanya menunggu pertama).</figcaption></figure>`;
}

const GLOSS = [
    ['AT', 'Arrival Time', 'Waktu proses tiba di antrean siap.'], ['BT', 'Burst Time', 'Total waktu CPU yang dibutuhkan.'],
    ['CT', 'Completion Time', 'Waktu absolut proses selesai.'], ['TAT', 'Turnaround Time', 'CT − AT.'],
    ['WT', 'Waiting Time', 'TAT − BT.'], ['RT', 'Response Time', 'Start − AT.'],
    ['Quantum', 'Jatah giliran', 'Waktu maksimal sekali giliran pada Round Robin.'],
    ['Preemptive', 'Boleh menyela', 'CPU dapat direbut dari proses yang sedang berjalan.'],
    ['Non-preemptive', 'Tidak menyela', 'Proses yang berjalan dibiarkan sampai selesai atau melepas CPU sendiri.'],
    ['Idle', 'CPU menganggur', 'Tidak ada proses siap, proses berikutnya belum tiba.'],
    ['Starvation', 'Kelaparan', 'Proses tertunda terus karena selalu kalah.'],
    ['Aging', 'Penuaan', 'Menaikkan prioritas proses yang lama menunggu.'],
    ['Convoy effect', 'Efek iring-iringan', 'Proses pendek menunggu di belakang proses panjang.'],
    ['Scheduler', 'Penjadwal', 'Komponen yang memutuskan proses mana yang mendapat CPU.'],
    ['Dispatcher', 'Pelaksana', 'Komponen yang melakukan context switch dan menyerahkan CPU ke proses terpilih.'],
    ['Context switch', 'Pindah konteks', 'Menyimpan state proses lama dan memuat state proses baru. Murni overhead.'],
    ['CPU burst', 'Ledakan CPU', 'Fase proses saat ia memakai CPU, diselingi I/O burst.'],
    ['Throughput', 'Laju selesai', 'Jumlah proses selesai per satuan waktu.'],
    ['CPU Utilization', 'Utilisasi CPU', 'Waktu sibuk ÷ total waktu × 100%.'],
    ['Gantt Chart', 'Diagram garis waktu', 'Garis waktu yang menunjukkan proses mana memakai CPU pada rentang waktu tertentu.'],
    ['Work-conserving', 'Hemat kerja', 'CPU tidak pernah idle selama masih ada proses siap.'],
    ['Priority inversion', 'Prioritas terbalik', 'Proses penting tertahan oleh proses kurang penting yang memegang sumber daya.'],
    ['Time-sharing', 'Berbagi waktu', 'CPU dibagi bergiliran ke banyak proses sehingga tampak berjalan bersamaan.']
];

/* data tiap modul: kelompok, tingkat, tujuan, poin kunci, dan cek pemahaman [soal, benar, [salah], pembahasan] */
const MODS = [
    {
        id: 'dasar', t: 'Dasar Penjadwalan CPU', s: 'Proses, burst, status, scheduler, dispatcher, dan kriteria penilaian.', h: mDasar, g: 0, lv: 'Dasar',
        obj: ['Menjelaskan fungsi penjadwalan CPU dan alasan multiprogramming dibutuhkan', 'Membedakan scheduler dan dispatcher, serta preemptive dan non-preemptive', 'Menyebut lima kriteria untuk menilai algoritma penjadwalan'],
        key: ['Penjadwalan CPU menentukan proses mana yang mendapat CPU, kapan, dan berapa lama.', 'Scheduler memutuskan, dispatcher melaksanakan (context switch).', 'Non-preemptive: CPU dilepas sendiri oleh proses. Preemptive: CPU dapat direbut.', 'Kriteria penilaian saling bertentangan, jadi memilih algoritma berarti memilih kompromi.'],
        qz: [['Komponen mana yang melakukan context switch dan menyerahkan CPU ke proses terpilih?', 'Dispatcher', ['Long-term scheduler', 'Medium-term scheduler', 'Loader'], 'Scheduler hanya memilih. Dispatcher yang memberikan CPU, termasuk context switch.'],
        ['Perpindahan Running → Ready karena quantum habis hanya mungkin pada sistem…', 'Preemptive', ['Non-preemptive', 'Batch tanpa multiprogramming', 'Tanpa scheduler'], 'Pada non-preemptive CPU hanya dilepas oleh proses itu sendiri, bukan direbut.']]
    },
    {
        id: 'metrik', t: 'Metrik dan Rumus', s: 'Arti AT, BT, CT, TAT, WT, RT, serta identitas yang selalu berlaku.', h: mMetrik, after: () => calcUpdate(), g: 0, lv: 'Dasar',
        obj: ['Mendefinisikan AT, BT, CT, dan Start', 'Menghitung TAT, WT, dan RT dari data satu proses', 'Memakai identitas TAT = WT + BT untuk memeriksa jawaban'],
        key: ['TAT = CT − AT, WT = TAT − BT, RT = Start − AT.', 'CT adalah waktu absolut, bukan lama eksekusi.', 'RT ≤ WT. Pada non-preemptive RT = WT.', 'Utilisasi CPU = Σ BT ÷ total waktu × 100%.'],
        qz: [['Proses dengan AT = 4, BT = 3, Start = 6, CT = 9 (tidak pernah disela). Berapa WT-nya?', '2', ['5', '3', '6'], 'TAT = 9 − 4 = 5. WT = TAT − BT = 5 − 3 = 2.'],
        ['Pada algoritma non-preemptive, hubungan WT dan RT sebuah proses adalah…', 'WT = RT', ['WT selalu lebih besar dari RT', 'WT selalu lebih kecil dari RT', 'Tidak ada hubungan'], 'Tanpa penyelaan hanya ada satu fase menunggu, jadi seluruh WT sama dengan RT.']]
    },
    {
        id: 'gantt', t: 'Gantt Chart dan Prosedur', s: 'Cara membaca Gantt Chart dan langkah menyusunnya, dengan simulator langkah demi langkah.', h: mGantt, after: () => stInit(), g: 0, lv: 'Dasar',
        obj: ['Membaca Start dan CT dari Gantt Chart', 'Mengikuti prosedur menyusun Gantt Chart langkah demi langkah', 'Mengenali kesalahan umum saat menggambar Gantt Chart'],
        key: ['Start = ujung kiri blok pertama, CT = ujung kanan blok terakhir.', 'Himpunan siap = sudah tiba dan belum selesai. Kosong berarti IDLE.', 'Algoritma preemptive harus memperbarui sisa BT setiap satuan waktu.', 'Pemeriksaan akhir: Σ BT = total panjang blok non-IDLE.'],
        qz: [['Pada Gantt Chart, CT sebuah proses dibaca dari…', 'Ujung kanan blok terakhir proses itu', ['Ujung kiri blok pertama proses itu', 'Panjang blok terpanjang proses itu', 'Jumlah semua blok proses itu'], 'CT adalah waktu absolut proses selesai, yaitu akhir blok terakhirnya.'],
        ['Himpunan proses siap kosong, padahal masih ada proses yang akan tiba. CPU akan…', 'Idle sampai kedatangan berikutnya', ['Menjalankan proses dengan BT terbesar', 'Berhenti dan simulasi selesai', 'Mengulang proses terakhir'], 'Tidak ada yang bisa dijalankan, jadi CPU menganggur sampai proses berikutnya tiba.']]
    },
    {
        id: 'fcfs', t: 'FCFS', s: 'Antrean sederhana, sifat-sifatnya, dan convoy effect.', h: mFcfs, g: 1, lv: 'Dasar',
        obj: ['Menjalankan FCFS pada data proses', 'Menjelaskan convoy effect dan penyebabnya', 'Menyebut sifat FCFS: tanpa starvation dan WT = RT'],
        key: ['FCFS memilih AT terkecil dan tidak menyela.', 'Tidak ada starvation, tetapi rata-rata WT bisa besar.', 'Convoy effect: proses pendek menunggu di belakang proses panjang.', 'Hasil sangat bergantung pada urutan kedatangan.'],
        qz: [['Tiga proses tiba bersamaan di t = 0 dengan BT 24, 3, 3 (urutan P1, P2, P3). Rata-rata WT pada FCFS adalah…', '17', ['3', '9', '24'], 'WT = 0, 24, 27. Rata-rata = 51 ÷ 3 = 17.'],
        ['Mengapa FCFS tidak menyebabkan starvation?', 'Proses hanya didahului proses yang tiba lebih awal, jumlahnya terbatas', ['Karena ia menyela proses panjang', 'Karena memakai quantum', 'Karena prioritas naik seiring waktu'], 'Setiap proses pasti mendapat giliran setelah proses yang datang sebelumnya selesai.']]
    },
    {
        id: 'sjf', t: 'SJF dan SRTF', s: 'Pekerjaan terpendek lebih dulu, bukti optimalitas, dan prediksi burst.', h: mSjf, g: 1, lv: 'Menengah',
        obj: ['Membedakan SJF (non-preemptive) dan SRTF (preemptive)', 'Menjelaskan mengapa SJF optimal bila semua proses tersedia bersamaan', 'Memprediksi burst berikutnya dengan rata-rata eksponensial'],
        key: ['SJF memilih BT terkecil saat CPU bebas, SRTF memilih sisa BT terkecil tiap satuan waktu.', 'Rata-rata WT kecil, tetapi proses panjang bisa starvation.', 'Prediksi burst: τ(n+1) = α·t(n) + (1 − α)·τ(n).', 'SRTF punya lebih banyak perpindahan proses.'],
        qz: [['Dengan α = 0,5, prediksi τ(n) = 8 dan burst aktual t(n) = 4. Prediksi berikutnya adalah…', '6', ['4', '8', '12'], 'τ(n+1) = 0,5 × 4 + 0,5 × 8 = 6.'],
        ['Kelemahan utama SJF dan SRTF adalah…', 'Proses panjang berisiko starvation dan BT harus diketahui atau diprediksi', ['Tidak pernah memperhatikan panjang proses', 'Selalu membuat CPU idle', 'Hanya bisa dipakai untuk satu proses'], 'Proses pendek yang terus datang bisa menunda proses panjang tanpa batas.']]
    },
    {
        id: 'priority', t: 'Priority', s: 'Prioritas statis dan dinamis, starvation, aging, dan priority inversion.', h: mPriority, g: 1, lv: 'Menengah',
        obj: ['Menjalankan Priority non-preemptive dan preemptive', 'Menjelaskan starvation dan solusi aging', 'Menjelaskan priority inversion dan priority inheritance'],
        key: ['Di aplikasi ini angka priority lebih kecil berarti lebih penting.', 'Non-preemptive: prioritas dicek saat CPU bebas. Preemptive: dicek tiap kedatangan.', 'Aging menaikkan prioritas proses yang lama menunggu.', 'Priority inheritance mengatasi priority inversion.'],
        qz: [['Solusi agar proses berprioritas rendah tidak tertunda selamanya adalah…', 'Aging', ['Memperbesar quantum', 'Menambah jumlah context switch', 'Mengubah semua proses menjadi preemptive'], 'Aging menaikkan prioritas seiring lamanya menunggu sampai proses akhirnya terpilih.'],
        ['Proses L (rendah) memegang sumber daya yang dibutuhkan H (tinggi), sementara M (menengah) terus menyela L. Ini disebut…', 'Priority inversion', ['Convoy effect', 'Thrashing', 'Aging'], 'H tertahan oleh M yang prioritasnya lebih rendah. Solusinya priority inheritance.']]
    },
    {
        id: 'rr', t: 'Round Robin', s: 'Quantum, aturan seri, overhead, dan batas waktu respons.', h: mRr, g: 1, lv: 'Menengah',
        obj: ['Menjalankan Round Robin dengan quantum tertentu', 'Menjelaskan pengaruh ukuran quantum', 'Menghitung batas waktu respons terburuk (n − 1) × q'],
        key: ['Tiap proses mendapat giliran paling lama sebesar quantum, lalu kembali ke belakang antrean.', 'Quantum terlalu kecil membuat overhead besar, terlalu besar membuatnya mirip FCFS.', 'Jeda terburuk = (n − 1) × q.', 'Tidak ada starvation dan respons merata.'],
        qz: [['Ada 5 proses di antrean dan q = 4 ms. Jeda terburuk sebuah proses sebelum mendapat CPU lagi (semua memakai penuh quantum) adalah…', '16 ms', ['20 ms', '4 ms', '24 ms'], '(n − 1) × q = 4 × 4 = 16 ms.'],
        ['Dengan q = 1 ms dan biaya context switch s = 1 ms, efisiensi q ÷ (q + s) adalah…', '50%', ['100%', '25%', '80%'], '1 ÷ (1 + 1) = 50%. Separuh waktu terbuang untuk berpindah.']]
    },
    {
        id: 'idle', t: 'Idle dan Utilisasi', s: 'Kapan CPU idle, dampaknya, dan sifat work-conserving.', h: mIdle, g: 2, lv: 'Menengah',
        obj: ['Mengenali kapan CPU idle terjadi', 'Menghitung CPU utilization pada kasus dengan idle', 'Menjelaskan sifat work-conserving'],
        key: ['Idle: tidak ada proses siap, tetapi masih ada yang akan tiba.', 'Waktu sibuk = Σ BT dan tidak bergantung pada algoritma.', 'Algoritma work-conserving tidak mengubah total waktu dan utilisasi.', 'Idle tidak menambah WT proses mana pun.'],
        qz: [['Σ BT = 12 dan total waktu sampai proses terakhir selesai = 16. Utilisasi CPU adalah…', '75%', ['25%', '12%', '133%'], '12 ÷ 16 × 100% = 75%.'],
        ['SJF dan Round Robin dijalankan pada data yang sama. Nilai mana yang pasti sama?', 'Total waktu dan CPU utilization', ['Rata-rata WT', 'Rata-rata RT', 'Jumlah blok di Gantt Chart'], 'Keduanya work-conserving, jadi waktu sibuk, idle, dan total waktu sama.']]
    },
    {
        id: 'banding', t: 'Perbandingan Algoritma', s: 'Hasil nyata pada data yang sama, matriks sifat, dan cara memilih.', h: mBanding, g: 2, lv: 'Menengah',
        obj: ['Membandingkan algoritma pada data yang sama', 'Memilih algoritma sesuai kebutuhan sistem', 'Memahami bahwa tidak ada algoritma terbaik untuk semua keadaan'],
        key: ['SRTF biasanya terbaik untuk TAT dan WT, Round Robin kuat pada RT dan keadilan.', 'Proses penting → Priority dengan aging. Sistem interaktif → Round Robin.', 'Asumsi tanpa biaya context switch membuat SRTF tampak ideal.', 'Kriteria saling bertentangan, jadi pilihan adalah kompromi.'],
        qz: [['Sistem interaktif yang mengutamakan respons cepat dan merata paling cocok dengan…', 'Round Robin', ['FCFS', 'SJF', 'Priority non-preemptive'], 'Quantum membuat semua proses cepat mendapat giliran.'],
        ['Algoritma yang umumnya memberi rata-rata WT terkecil (burst diketahui, tanpa biaya context switch) adalah…', 'SRTF', ['FCFS', 'Round Robin', 'Priority non-preemptive'], 'SRTF selalu menjalankan proses dengan sisa burst terpendek.']]
    },
    {
        id: 'lanjut', t: 'Topik Lanjutan', s: 'HRRN, MLFQ, multiprosesor, real-time, dan penjadwal di sistem nyata.', h: mLanjut, g: 2, lv: 'Lanjutan',
        obj: ['Menjelaskan HRRN, Multilevel Queue, dan MLFQ', 'Membedakan Rate Monotonic dan EDF pada sistem real-time', 'Mengenali penjadwal pada sistem nyata seperti Linux'],
        key: ['HRRN memilih rasio (W + S) ÷ S terbesar sehingga mencegah starvation.', 'MLFQ memindahkan proses antar antrean menurut perilakunya.', 'Rate Monotonic berprioritas statis, EDF berprioritas dinamis.', 'Penjadwal nyata menggabungkan banyak gagasan dasar.'],
        qz: [['Pada HRRN, rasio respons dihitung dengan…', '(W + S) ÷ S', ['S ÷ (W + S)', 'W × S', 'W − S'], 'W = waktu menunggu, S = burst. Makin lama menunggu, rasio makin besar.'],
        ['Pada MLFQ, proses yang menghabiskan seluruh jatah quantum-nya akan…', 'Turun satu tingkat ke antrean berprioritas lebih rendah', ['Naik ke antrean teratas', 'Dihentikan', 'Dikeluarkan dari sistem'], 'Proses yang memakai CPU penuh dianggap CPU-bound sehingga diturunkan.']]
    },
    {
        id: 'rangkum', t: 'Rangkuman dan Jebakan', s: 'Cheat sheet, kesalahan umum, daftar periksa, dan istilah.', h: mRangkum, g: 3, lv: 'Dasar',
        obj: ['Mengulang inti seluruh materi lewat cheat sheet', 'Mengenali jebakan yang paling sering muncul', 'Siap menguji diri lewat latihan'],
        key: ['Gambar Gantt Chart dengan benar, sisanya tinggal membaca dan mengurangi.', 'CT adalah waktu absolut, WT dan RT hanya sama pada non-preemptive.', 'Selalu cek aturan seri dan arah angka priority dari soal.', 'Gunakan daftar periksa sebelum menyerahkan jawaban.'],
        qz: [['Proses BT = 3 mulai di t = 6 tanpa disela. Berapa CT-nya?', '9', ['3', '6', '18'], 'CT = 6 + 3 = 9, waktu absolut.'],
        ['Pernyataan yang benar tentang WT dan RT adalah…', 'Keduanya sama hanya pada non-preemptive', ['Keduanya selalu sama', 'RT selalu lebih besar dari WT', 'WT dan RT tidak pernah sama'], 'Pada preemptive WT mencakup semua bagian menunggu sedangkan RT hanya yang pertama.']]
    }
];
const GROUPS = [
    { t: 'Fondasi', d: 'Istilah, rumus, dan cara membaca Gantt Chart.' },
    { t: 'Algoritma', d: 'Empat keluarga algoritma dan cara kerjanya.' },
    { t: 'Analisis dan Lanjutan', d: 'Idle, perbandingan algoritma, dan topik lanjutan.' },
    { t: 'Rangkum dan Uji Diri', d: 'Cheat sheet, jebakan, lalu latihan soal.' }
];

/* ----- progres belajar (disimpan di peramban) ----- */
const PKEY = 'belajar-cpu-progres';
const loadProg = () => { try { const p = JSON.parse(localStorage.getItem(PKEY)); return { done: Array.isArray(p && p.done) ? p.done : [], last: (p && p.last) || null } } catch (e) { return { done: [], last: null } } };
const saveProg = p => { try { localStorage.setItem(PKEY, JSON.stringify(p)) } catch (e) { } };
let prog = loadProg();
const isDone = id => prog.done.includes(id);
const nDone = () => MODS.filter(m => isDone(m.id)).length;

/* ----- beranda: jalur belajar, fitur, progres ----- */
function renderHome() {
    const nd = nDone();
    $('#path').innerHTML = GROUPS.map((g, gi) => {
        const ms = MODS.map((m, i) => ({ m, i })).filter(x => x.m.g === gi), d = ms.filter(x => isDone(x.m.id)).length;
        return `<article class="step rv in"><div class="step-n">${gi + 1}</div><div class="step-b"><h3>${g.t}</h3><p>${g.d}</p>
      <ul class="step-m">${ms.map(x => `<li><a href="#belajar/${x.m.id}" class="${isDone(x.m.id) ? 'dn' : ''}"><i aria-hidden="true">${isDone(x.m.id) ? '✓' : x.i + 1}</i>${x.m.t}</a></li>`).join('')}${gi === 3 ? '<li><a href="#latihan" class="ex"><i aria-hidden="true">★</i>Latihan soal dan tantangan</a></li>' : ''}</ul>
      <span class="step-p">${d} dari ${ms.length} modul selesai</span></div></article>`;
    }).join('');
    const F = [
        ['Materi bertahap', `${MODS.length} modul dengan tujuan, diagram, contoh hitung, dan poin kunci.`, '#belajar/dasar', 'M5 4h11a3 3 0 0 1 3 3v13H8a3 3 0 0 1-3-3zM5 17a3 3 0 0 1 3-3h11', 'Inti'],
        ['Cek pemahaman', 'Dua pertanyaan di akhir tiap modul dengan pembahasan langsung.', '#belajar/metrik', 'M5 12l4 4L19 7', 'Di materi'],
        ['Animasi langkah demi langkah', 'Ikuti keputusan CPU per satuan waktu dan lihat alasannya.', '#belajar/gantt', 'M8 5v14l11-7z', 'Di materi'],
        ['Simulator proses', 'Masukkan data sendiri, lihat Gantt Chart, rumus, dan perbandingan semua algoritma.', '#simulasi', 'M4 19V9M10 19V5M16 19v-7M21 19H3', 'Fitur'],
        ['Kuis dan tantangan Gantt', 'Soal acak tiga tipe dan menyusun Gantt Chart yang diperiksa otomatis.', '#latihan', 'M12 3l2.6 5.6 6 .7-4.5 4.1 1.2 6L12 16.5 6.7 19.4l1.2-6L3.4 9.3l6-.7z', 'Latihan'],
        ['Kartu istilah', `${GLOSS.length} istilah dalam bentuk kartu balik untuk dihafal.`, '#latihan/kartu', 'M4 7h16v11H4zM8 7V4h8v3', 'Latihan']
    ];
    $('#feats').innerHTML = F.map((f, i) => `<a class="feat rv in${i === 0 ? ' main' : ''}" href="${f[2]}"><span class="feat-ic"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="${f[3]}"/></svg></span><span class="feat-tag">${f[4]}</span><h3>${f[0]}</h3><p>${f[1]}</p></a>`).join('');
    const r = $('#resume');
    if (nd > 0 || prog.last) {
        const nx = MODS.find(m => !isDone(m.id)), lastM = MODS.find(m => m.id === prog.last), go = (nx && lastM && !isDone(lastM.id)) ? lastM : nx;
        r.hidden = false;
        r.innerHTML = `<div class="rs-bar"><i style="width:${nd / MODS.length * 100}%"></i></div><p><b>${nd} dari ${MODS.length} modul selesai.</b> ${go ? `Lanjutkan ke <a href="#belajar/${go.id}">${go.t}</a>.` : 'Semua modul selesai. Uji dirimu di <a href="#latihan">Latihan</a>.'}</p>`;
        $('#heroStart').textContent = go ? 'Lanjutkan Belajar' : 'Baca Ulang Materi';
        $('#heroStart').href = '#belajar/' + (go ? go.id : 'dasar');
    } else { r.hidden = true; $('#heroStart').textContent = 'Mulai Belajar'; $('#heroStart').href = '#belajar/dasar' }
}

/* ----- halaman materi ----- */
let curMod = 0, navBuilt = false;
function buildLearnNav() {
    let h = '<div class="lprog"><div class="lp-t"><b id="lpN">0</b><span>dari ' + MODS.length + ' modul selesai</span></div><div class="bar" aria-hidden="true"><i id="lpB"></i></div></div>';
    GROUPS.forEach((g, gi) => {
        h += `<span class="lgrp">${g.t}</span>`;
        MODS.forEach((m, i) => { if (m.g === gi) h += `<button type="button" data-m="${m.id}"><span class="num">${i + 1}</span><span>${m.t}</span></button>` });
    });
    $('#lnav').innerHTML = h; navBuilt = true;
}
function syncNav() {
    $$('#lnav button').forEach(b => { const id = b.dataset.m, i = MODS.findIndex(m => m.id === id); b.setAttribute('aria-current', i === curMod); b.classList.toggle('dn', isDone(id)); $('.num', b).textContent = isDone(id) ? '✓' : i + 1 });
    const n = nDone(); $('#lpN').textContent = n; $('#lpB').style.width = (n / MODS.length * 100) + '%';
}
function cekHTML(m) {
    return `<section class="cek" aria-labelledby="cekT"><h4 id="cekT">Cek Pemahaman</h4><p class="note">Jawab dulu sebelum melanjutkan. Pembahasan muncul setelah kamu memilih.</p>
  ${m.qz.map((q, qi) => `<div class="cq" data-ok="${q[1].replace(/"/g, '&quot;')}"><p class="cq-q"><span>${qi + 1}</span>${q[0]}</p><div class="cq-o">${shuffle([q[1], ...q[2]]).map(o => `<button type="button" class="qz-opt" data-co="${o.replace(/"/g, '&quot;')}">${o}</button>`).join('')}</div><div class="cq-fb" aria-live="polite" hidden>${q[3]}</div></div>`).join('')}
  <p class="cek-res" id="cekRes" aria-live="polite"></p></section>`;
}
function openLearn(id) {
    if (!navBuilt) buildLearnNav();
    let i = MODS.findIndex(m => m.id === id); if (i < 0) i = (prog.last && MODS.findIndex(m => m.id === prog.last) >= 0) ? MODS.findIndex(m => m.id === prog.last) : 0;
    curMod = i;
    if (st.timer) { clearInterval(st.timer); st.timer = null }
    const m = MODS[i], prev = MODS[i - 1], next = MODS[i + 1];
    prog.last = m.id; saveProg(prog);
    const mod = $('#mod');
    mod.style.animation = 'none'; void mod.offsetWidth; mod.style.animation = '';
    mod.innerHTML = `<div class="rd">
  <div class="mprog"><span>Modul ${i + 1} dari ${MODS.length}</span><div class="bar"><i style="width:${(i + 1) / MODS.length * 100}%"></i></div></div>
  <div class="mmeta"><span class="mchip">${GROUPS[m.g].t}</span><span class="mchip">${m.lv}</span><span class="mchip" id="mRead"></span></div>
  <h3 class="mt1">${m.t}</h3>
  <p class="mlead">${m.s}</p>
  <aside class="obj"><h5>Tujuan pembelajaran</h5><p class="obj-s">Setelah modul ini, kamu bisa:</p><ul>${m.obj.map(o => `<li>${o}</li>`).join('')}</ul></aside>
  <nav class="toc" id="toc" aria-label="Isi modul"></nav>
  <div class="rbody" id="rbody">${m.h()}</div>
  <aside class="keyp"><h5>Poin kunci</h5><ul>${m.key.map(k => `<li>${k}</li>`).join('')}</ul></aside>
  ${cekHTML(m)}
  <div class="mdone"><button type="button" class="btn ${isDone(m.id) ? 'btn-out' : 'btn-gold'}" data-done="${m.id}" aria-pressed="${isDone(m.id)}">${isDone(m.id) ? '✓ Modul selesai (klik untuk batalkan)' : 'Tandai modul selesai'}</button></div>
  <div class="mnav">
   ${prev ? `<button type="button" class="btn btn-out" data-m="${prev.id}">‹ ${prev.t}</button>` : '<span></span>'}
   ${next ? `<button type="button" class="btn btn-gold" data-m="${next.id}">${next.t} ›</button>` : '<a class="btn btn-gold" href="#latihan">Lanjut ke Latihan</a>'}
  </div></div>`;
    const heads = $$('#rbody h4');
    heads.forEach((h, k) => h.id = 'sec-' + m.id + '-' + k);
    $('#toc').innerHTML = heads.length > 2 ? `<span>Di halaman ini</span>${heads.map(h => `<button type="button" data-toc="${h.id}">${h.textContent}</button>`).join('')}` : '';
    $('#toc').hidden = heads.length <= 2;
    const words = $('#rbody').textContent.split(/\s+/).length;
    $('#mRead').textContent = 'Baca ± ' + Math.max(2, Math.round(words / 170)) + ' menit';
    if (m.after) m.after();
    syncNav();
    const cur = $$('#lnav button')[i];
    if (cur && cur.scrollIntoView) cur.scrollIntoView({ block: 'nearest', inline: 'center' });
    history.replaceState(null, '', '#belajar/' + m.id);
}
$('#pg-belajar').addEventListener('click', e => {
    const mb = e.target.closest('[data-m]');
    if (mb) { openLearn(mb.dataset.m); $('#learnTop').scrollIntoView({ behavior: 'smooth' }); return }
    const tc = e.target.closest('[data-toc]');
    if (tc) { document.getElementById(tc.dataset.toc).scrollIntoView({ behavior: REDUCED ? 'auto' : 'smooth' }); return }
    const dn = e.target.closest('[data-done]');
    if (dn) {
        const id = dn.dataset.done, was = isDone(id);
        prog.done = was ? prog.done.filter(x => x !== id) : [...prog.done, id]; saveProg(prog);
        dn.className = 'btn ' + (was ? 'btn-gold' : 'btn-out'); dn.setAttribute('aria-pressed', !was);
        dn.textContent = was ? 'Tandai modul selesai' : '✓ Modul selesai (klik untuk batalkan)';
        syncNav(); return
    }
    const co = e.target.closest('.cq .qz-opt');
    if (co) {
        const q = co.closest('.cq'); if (q.dataset.locked) return;
        q.dataset.locked = '1';
        const ok = co.dataset.co === q.dataset.ok;
        $$('.qz-opt', q).forEach(b => { b.disabled = true; b.classList.toggle('ok', b.dataset.co === q.dataset.ok); if (b === co && !ok) b.classList.add('no') });
        q.dataset.res = ok ? '1' : '0';
        const fb = $('.cq-fb', q); fb.hidden = false; fb.className = 'cq-fb ' + (ok ? 'good' : 'bad'); fb.innerHTML = `<b>${ok ? 'Benar!' : 'Belum tepat.'}</b> ` + fb.innerHTML;
        const all = $$('.cq'); if (all.every(x => x.dataset.locked)) {
            const s = all.filter(x => x.dataset.res === '1').length;
            $('#cekRes').textContent = s === all.length ? 'Sempurna, kamu siap lanjut. Jangan lupa tandai modul selesai.' : `Skor ${s} dari ${all.length}. Baca ulang bagian terkait, lalu lanjut bila sudah jelas.`;
        }
        return
    }
    const t = e.target.closest('[data-try]');
    if (t) {
        const rowsArr = JSON.parse(t.dataset.rows);
        loadRows(rowsArr, +t.dataset.q || 2);
        $('#presetNote').textContent = 'Contoh dari materi.';
        choose(t.dataset.try); nav('simulasi');
    }
});
/* garis progres membaca */
function readProg() {
    const bar = $('#rprog i'), on = !$('#pg-belajar').hidden, host = $('#mod');
    $('#rprog').classList.toggle('on', on);
    if (!on) return;
    const r = host.getBoundingClientRect(), tot = r.height - innerHeight * .6;
    bar.style.width = Math.max(0, Math.min(1, -r.top / Math.max(1, tot))) * 100 + '%';
}
addEventListener('scroll', readProg, { passive: true });

/* kalkulator rumus */
function calcUpdate() {
    if (!$('#kAT')) return;
    const g = id => { const v = $(id).value.trim(); return /^\d+$/.test(v) ? +v : null };
    const at = g('#kAT'), bt = g('#kBT'), st0 = g('#kStart'), ct = g('#kCT');
    const msg = []; let tat = null, wt = null, rt = null;
    if (at !== null && ct !== null) { if (ct < at) msg.push('CT tidak boleh lebih kecil dari AT.'); else tat = ct - at }
    if (tat !== null && bt !== null) { if (tat < bt) msg.push('TAT lebih kecil dari BT, periksa lagi CT, AT, dan BT.'); else wt = tat - bt }
    if (st0 !== null && at !== null) { if (st0 < at) msg.push('Start tidak boleh sebelum AT.'); else rt = st0 - at }
    if (st0 !== null && bt !== null && ct !== null && ct < st0 + bt) msg.push('CT tidak mungkin lebih kecil dari Start + BT.');
    $('#kTAT').textContent = tat ?? '–'; $('#kTATf').textContent = tat !== null ? `${ct} − ${at}` : '';
    $('#kWT').textContent = wt ?? '–'; $('#kWTf').textContent = wt !== null ? `${tat} − ${bt}` : '';
    $('#kRT').textContent = rt ?? '–'; $('#kRTf').textContent = rt !== null ? `${st0} − ${at}` : '';
    $('#kNote').textContent = msg.join(' ');
}
$('#mod').addEventListener('input', e => { if (e.target.closest('.kgrid')) calcUpdate() });

/* simulator langkah demi langkah */
const st = { alg: 'srtf', t: 0, timer: null };
const STQ = 2;
function stInit() { st.t = 0; st.timer = null; $('#stAlgo').value = st.alg; stRender() }
function stRender() {
    const a = algo(st.alg), data = toData(SAMPLE), o = simulate(st.alg, data, STQ), u = unitsOf(o), t = Math.min(st.t, o.total);
    const done = pid => u.slice(0, t).filter(x => x === pid).length;
    const run = t < o.total ? u[t] : undefined;
    const arrived = data.filter(p => p.at === t).map(p => 'P' + p.id);
    let why = '';
    if (t >= o.total) why = `Semua proses selesai. Total waktu = ${o.total}.`;
    else if (run === null) why = 'CPU idle: belum ada proses yang siap.';
    else {
        const e = o.log.find(x => x.t === t && x.type !== 'idle');
        if (!e) why = `P${run + 1} melanjutkan proses yang sedang berjalan.`;
        else if (e.type === 'rr') why = `P${run + 1} diambil dari depan antrean dan berjalan ${e.slice} satuan (quantum ${STQ}).`;
        else why = `P${run + 1} dipilih: ${e.cands.length > 1 ? `${e.lab} terkecil dari proses yang siap (${e.cands.map(c => `P${c.id + 1} = ${c.v}`).join(', ')})` : 'satu-satunya proses yang siap'}.${e.preempted ? ` P${e.preempted.id + 1} disela.` : ''}`;
    }
    $('#stInfo').innerHTML = `<div class="stp-t"><span>Waktu</span><b>t = ${t}</b></div><div class="stp-d"><p><b>${t >= o.total ? 'Selesai' : run === null ? 'CPU idle' : 'CPU menjalankan P' + (run + 1)}</b></p><p class="note">${arrived.length ? `Tiba sekarang: ${arrived.join(', ')}. ` : ''}${why}</p></div>`;
    $('#stGantt').innerHTML = cellsHTML(o, t, t);
    $('#stTable').innerHTML = `<thead><tr><th>Proses</th><th>AT</th><th>BT</th>${a.needs === 'priority' ? '<th>Prio</th>' : ''}<th>Sisa BT</th><th>Status</th></tr></thead><tbody>${data.map((p, i) => {
        const d = done(i), rem = p.bt - d;
        let s;
        if (rem === 0) s = `Selesai (CT ${o.res[i].ct})`;
        else if (run === i) s = 'Berjalan';
        else if (p.at <= t) s = 'Menunggu';
        else s = 'Belum tiba';
        return `<tr class="${run === i ? 'st-run' : ''}"><td><i class="sw" style="background:${COLORS[i % 6]}"></i>P${p.id}</td><td>${p.at}</td><td>${p.bt}</td>${a.needs === 'priority' ? `<td>${p.pr}</td>` : ''}<td>${rem}</td><td>${s}</td></tr>`;
    }).join('')}</tbody>`;
    const pb = $('#stPlay'); if (pb) pb.textContent = st.timer ? 'Jeda' : 'Putar';
    return o.total;
}
function stStep(d) { const tot = stRender(); st.t = Math.max(0, Math.min(tot, st.t + d)); stRender() }
$('#mod').addEventListener('click', e => {
    const b = e.target.closest('[data-s]'); if (!b) return;
    const act = b.dataset.s;
    if (act === 'next') { stStep(1) }
    else if (act === 'prev') { stStep(-1) }
    else if (act === 'reset') { if (st.timer) { clearInterval(st.timer); st.timer = null } st.t = 0; stRender() }
    else if (act === 'play') {
        if (st.timer) { clearInterval(st.timer); st.timer = null; stRender(); return }
        const tot = stRender(); if (st.t >= tot) st.t = 0;
        st.timer = setInterval(() => {
            const total = stRender();
            if (st.t >= total) { clearInterval(st.timer); st.timer = null; stRender(); return }
            st.t++; stRender();
        }, 850);
        stRender();
    }
});
$('#mod').addEventListener('change', e => {
    if (e.target.id === 'stAlgo') { if (st.timer) { clearInterval(st.timer); st.timer = null } st.alg = e.target.value; st.t = 0; stRender() }
});

/* =====================================================
   ANIMASI GANTT LANGKAH DEMI LANGKAH (di Hasil Perhitungan)
   ===================================================== */
const an = { o: null, t: 0, timer: null };
function anStop() { if (an.timer) { clearInterval(an.timer); an.timer = null } }
function anInit(o) { anStop(); an.o = o; an.t = 0; anRender() }
function anWhy(o, t) {
    const run = unitsOf(o)[t];
    if (run === null) return 'CPU idle: belum ada proses yang siap dijalankan.';
    const e = o.log.find(x => x.t === t && x.type !== 'idle');
    if (!e) return `P${run + 1} melanjutkan proses yang sedang berjalan.`;
    if (e.type === 'rr') return `P${run + 1} diambil dari depan antrean (${e.queue.map(i => 'P' + (i + 1)).join(' → ')}) dan berjalan ${e.slice} satuan (quantum ${o.q}).`;
    const multi = e.cands.length > 1;
    return `P${run + 1} dipilih: ${multi ? `${e.lab} terkecil di antara proses yang siap (${e.cands.map(c => `P${c.id + 1} = ${c.v}`).join(', ')})` : 'satu-satunya proses yang siap'}.${e.preempted ? ` P${e.preempted.id + 1} disela (sisa ${e.preempted.left}).` : ''}`;
}
function anRender() {
    const o = an.o; if (!o) return;
    const pr = algo(o.alg).needs === 'priority', t = Math.min(an.t, o.total), u = unitsOf(o);
    const run = t < o.total ? u[t] : undefined;
    const arrived = o.res.filter(p => p.at === t).map(p => 'P' + p.id);
    const title = t >= o.total ? 'Selesai' : run === null ? 'CPU idle' : 'CPU menjalankan P' + (run + 1);
    const why = t >= o.total ? `Semua proses selesai. Total waktu = ${o.total}.` : anWhy(o, t);
    $('#anInfo').innerHTML = `<div class="stp-t"><span>Waktu</span><b>t = ${t}</b></div><div class="stp-d"><p><b>${title}</b></p><p class="note">${arrived.length ? `Tiba sekarang: ${arrived.join(', ')}. ` : ''}${why}</p></div>`;
    $('#anGantt').innerHTML = cellsHTML(o, t, t);
    if (t > 0) { const c = $(`#anGantt .dc[data-k="${t - 1}"]`); if (c) c.classList.add('fresh') }
    $('#anTable').innerHTML = `<thead><tr><th>Proses</th><th>AT</th><th>BT</th>${pr ? '<th>Prio</th>' : ''}<th>Sisa BT</th><th>Status</th></tr></thead><tbody>${o.res.map((p, i) => {
        const rem = p.bt - u.slice(0, t).filter(x => x === i).length;
        const s = rem === 0 ? `Selesai (CT ${p.ct})` : run === i ? 'Berjalan' : p.at <= t ? 'Menunggu' : 'Belum tiba';
        return `<tr class="${run === i ? 'st-run' : ''}"><td><i class="sw" style="background:${COLORS[i % 6]}"></i>P${p.id}</td><td>${p.at}</td><td>${p.bt}</td>${pr ? `<td>${p.pr}</td>` : ''}<td>${rem}</td><td>${s}</td></tr>`;
    }).join('')}</tbody>`;
    $('#anPlay').textContent = an.timer ? 'Jeda' : (t >= o.total ? 'Putar ulang' : 'Putar');
    $('[data-a="prev"]').disabled = t <= 0;
    $('[data-a="next"]').disabled = t >= o.total;
}
function anStep(d) {
    if (!an.o) return;
    an.t = Math.max(0, Math.min(an.o.total, an.t + d));
    if (an.t >= an.o.total) anStop();
    anRender();
}
function anPlay() {
    if (!an.o) return;
    if (an.timer) { anStop(); anRender(); return }
    if (an.t >= an.o.total) an.t = 0;
    an.timer = setInterval(() => {
        if ($('#hasil').hidden || $('#pg-sim').hidden) { anStop(); anRender(); return }
        anStep(1);
    }, +$('#anSpeed').value);
    anStep(1);
}
$('#anim').addEventListener('click', e => {
    const b = e.target.closest('[data-a]'); if (!b) return;
    const a = b.dataset.a;
    if (a === 'next') { anStop(); anStep(1) }
    else if (a === 'prev') { anStop(); anStep(-1) }
    else if (a === 'reset') { anStop(); an.t = 0; anRender() }
    else if (a === 'play') anPlay();
});
$('#anSpeed').addEventListener('change', () => { if (an.timer) { anStop(); anPlay() } });

/* =====================================================
   LATIHAN: KUIS 3 TIPE + TANTANGAN SUSUN GANTT
   ===================================================== */
const rnd = (a, b) => a + Math.floor(Math.random() * (b - a + 1));
const pick = arr => arr[rnd(0, arr.length - 1)];
const shuffle = arr => { const a = arr.slice(); for (let i = a.length - 1; i > 0; i--) { const j = rnd(0, i);[a[i], a[j]] = [a[j], a[i]] } return a };
const lat = { built: false };

/* soal acak: proses dibuat acak, kunci jawaban dihitung oleh simulate() */
function genCase(alg, withIdle) {
    for (let k = 0; k < 300; k++) {
        const n = rnd(3, 5), rows = []; let at = rnd(0, 2);
        for (let i = 0; i < n; i++) {
            if (i) at += rnd(0, withIdle ? 7 : 3);
            rows.push([at, rnd(1, 5), rnd(1, 4)]);
        }
        const q = rnd(2, 3), o = simulate(alg, toData(rows), q);
        if (o.total <= 24 && (withIdle ? o.idle > 0 : o.idle === 0)) return { alg, q, o };
    }
    const o = simulate(alg, toData(PRESETS.plain.rows), 2);
    return { alg, q: 2, o };
}
const dataTable = o => {
    const pr = algo(o.alg).needs === 'priority';
    return TB(['Proses', 'AT', 'BT', ...(pr ? ['Prioritas'] : [])], o.res.map(r => ['P' + r.id, r.at, r.bt, ...(pr ? [r.pr] : [])]));
};
const caseNote = o => {
    const a = algo(o.alg);
    return `<p class="qz-meta"><b>${a.full}</b>${a.needs === 'quantum' ? ` · quantum = ${o.q}` : ''}${a.needs === 'priority' ? ' · angka prioritas lebih kecil = lebih penting' : ''}</p>`;
};
const RULES = 'Jika seri, pilih proses dengan AT lebih kecil, lalu nomor proses lebih kecil. Pada Round Robin, proses yang tiba tepat saat sebuah giliran berakhir masuk antrean lebih dulu daripada proses yang baru disela.';

/* --- tipe 1: pilihan ganda konsep [soal, benar, [salah x3], pembahasan, modul] --- */
const KONSEP = [
    ['Pada algoritma mana <i>convoy effect</i> paling sering terjadi?', 'FCFS', ['Round Robin', 'SRTF', 'Priority preemptive'], 'Pada FCFS satu proses panjang di depan membuat proses-proses pendek di belakangnya menunggu lama, seperti mobil kecil yang terjebak di belakang truk.', 'fcfs'],
    ['Algoritma mana yang secara teori memberi rata-rata waktu tunggu paling kecil?', 'SRTF (SJF preemptive)', ['FCFS', 'Round Robin', 'Priority non-preemptive'], 'SJF optimal di antara algoritma non-preemptive, dan SRTF optimal secara keseluruhan karena selalu memilih sisa burst terpendek (dengan syarat burst diketahui).', 'sjf'],
    ['Proses berprioritas rendah bisa terus tertunda karena proses berprioritas tinggi selalu datang. Masalah ini disebut…', 'Starvation', ['Deadlock', 'Thrashing', 'Race condition'], 'Starvation (indefinite blocking): proses siap berjalan tetapi tidak pernah mendapat CPU.', 'priority'],
    ['Teknik <i>aging</i> pada Priority scheduling dipakai untuk…', 'Menaikkan prioritas proses yang lama menunggu agar tidak starvation', ['Menurunkan prioritas proses yang terlalu lama berjalan', 'Mempercepat context switch', 'Menambah ukuran quantum otomatis'], 'Semakin lama proses menunggu, prioritasnya dinaikkan bertahap sampai akhirnya mendapat CPU.', 'priority'],
    ['Round Robin dengan quantum yang sangat besar (lebih besar dari semua burst) berperilaku seperti…', 'FCFS', ['SJF', 'SRTF', 'Priority'], 'Tidak ada proses yang sempat dipotong quantum, sehingga semua berjalan sampai selesai menurut urutan kedatangan.', 'rr'],
    ['Apa dampak quantum Round Robin yang terlalu kecil?', 'Overhead context switch menjadi besar', ['Proses pendek menunggu sangat lama', 'Terjadi starvation', 'CPU selalu idle'], 'Quantum kecil membuat CPU sering berpindah proses sehingga waktu terbuang untuk context switch.', 'rr'],
    ['Algoritma preemptive berarti…', 'CPU boleh diambil dari proses yang sedang berjalan sebelum selesai', ['Proses harus selesai sebelum proses lain berjalan', 'Proses tidak boleh punya prioritas', 'Burst time tidak boleh diketahui'], 'Pada preemptive, proses yang sedang berjalan dapat disela, misalnya karena proses baru lebih pendek atau lebih penting.', 'dasar'],
    ['Rumus waiting time (WT) yang benar adalah…', 'WT = TAT − BT', ['WT = CT − BT', 'WT = TAT + BT', 'WT = CT − AT + BT'], 'TAT = CT − AT adalah seluruh waktu di sistem. Dikurangi BT (waktu benar-benar dilayani), sisanya adalah waktu menunggu.', 'metrik'],
    ['Response time (RT) sebuah proses adalah…', 'Waktu pertama kali mendapat CPU dikurangi AT', ['Waktu selesai dikurangi AT', 'Waktu selesai dikurangi BT', 'Total waktu menunggu di antrean siap'], 'RT = start − AT, yaitu berapa lama proses menunggu sampai pertama kali berjalan.', 'metrik'],
    ['Sebuah proses punya AT = 2, BT = 4, dan CT = 11. Berapa TAT dan WT-nya?', 'TAT = 9, WT = 5', ['TAT = 11, WT = 7', 'TAT = 9, WT = 7', 'TAT = 7, WT = 3'], 'TAT = CT − AT = 11 − 2 = 9. WT = TAT − BT = 9 − 4 = 5.', 'metrik'],
    ['Dalam 20 satuan waktu, CPU idle selama 5 satuan. Berapa utilisasi CPU?', '75%', ['25%', '80%', '95%'], 'Utilisasi = waktu sibuk ÷ total = (20 − 5) ÷ 20 = 75%.', 'idle'],
    ['Kapan CPU idle terjadi?', 'Tidak ada proses siap, sementara proses lain belum tiba', ['Setiap kali terjadi context switch', 'Saat quantum Round Robin habis', 'Saat ada dua proses dengan prioritas sama'], 'Idle muncul ketika antrean siap kosong dan proses berikutnya baru datang di waktu yang lebih akhir.', 'idle'],
    ['Komponen yang menyerahkan kendali CPU kepada proses terpilih (termasuk context switch) disebut…', 'Dispatcher', ['Long-term scheduler', 'Loader', 'Interrupt handler'], 'Scheduler memilih proses, dispatcher yang memberikan CPU kepadanya.', 'dasar'],
    ['Pada HRRN, proses yang dipilih adalah yang memiliki response ratio…', 'Tertinggi, dengan rasio = (waktu tunggu + burst) ÷ burst', ['Terendah, dengan rasio = burst ÷ waktu tunggu', 'Tertinggi, dengan rasio = AT ÷ BT', 'Terendah, dengan rasio = (BT + AT) ÷ 2'], 'Semakin lama menunggu, rasio makin besar, sehingga proses panjang pun akhirnya terpilih (mengurangi starvation pada SJF).', 'lanjut'],
    ['Perbedaan utama SRTF dibanding SJF adalah…', 'SRTF dapat menyela proses berjalan saat proses baru memiliki sisa burst lebih kecil', ['SRTF tidak memakai burst time', 'SRTF memakai quantum tetap', 'SRTF selalu menghasilkan CPU idle'], 'SRTF adalah versi preemptive dari SJF: keputusan dievaluasi ulang setiap ada proses baru tiba.', 'sjf'],
    ['Pada Gantt Chart, blok IDLE menandakan…', 'CPU tidak menjalankan proses apa pun pada rentang itu', ['Proses sedang menunggu I/O', 'Proses disela oleh proses lain', 'Quantum belum habis'], 'Blok IDLE adalah celah waktu saat CPU kosong karena belum ada proses yang siap.', 'gantt']
];
const TYPES = { konsep: 'Pilihan ganda', hitung: 'Hitung angka', gantt: 'Baca Gantt Chart' };

/* --- tipe 2: hitung angka --- */
function qHitung() {
    const alg = pick(ALGOS).id, o = genCase(alg, Math.random() < .35).o;
    const r = pick(o.res), P = 'P' + r.id, n = o.res.length;
    const kind = pick(['ct', 'tat', 'wt', 'rt', 'avgwt', 'avgtat']);
    const avg = k => o.res.reduce((s, x) => s + x[k], 0) / n;
    let ask, ans, tol = 0, steps;
    if (kind === 'ct') { ask = `Berapa <b>Completion Time (CT)</b> ${P}?`; ans = r.ct; steps = `${P} terakhir berjalan sampai t = ${r.ct}, jadi CT = ${r.ct}.` }
    else if (kind === 'tat') { ask = `Berapa <b>Turnaround Time (TAT)</b> ${P}?`; ans = r.tat; steps = `TAT = CT − AT = ${r.ct} − ${r.at} = ${r.tat}.` }
    else if (kind === 'wt') { ask = `Berapa <b>Waiting Time (WT)</b> ${P}?`; ans = r.wt; steps = `TAT = ${r.ct} − ${r.at} = ${r.tat}, lalu WT = TAT − BT = ${r.tat} − ${r.bt} = ${r.wt}.` }
    else if (kind === 'rt') { ask = `Berapa <b>Response Time (RT)</b> ${P}?`; ans = r.rt; steps = `${P} pertama kali berjalan pada t = ${r.start}, jadi RT = ${r.start} − ${r.at} = ${r.rt}.` }
    else {
        const k = kind === 'avgwt' ? 'wt' : 'tat', L = k.toUpperCase();
        ask = `Berapa <b>rata-rata ${L}</b>? (boleh dibulatkan dua angka di belakang koma)`; ans = avg(k); tol = .01;
        steps = `${o.res.map(x => `${L} P${x.id} = ${x[k]}`).join(', ')}. Rata-rata = ${o.res.reduce((s, x) => s + x[k], 0)} ÷ ${n} = ${f2(ans)}.`;
    }
    return {
        type: 'hitung', kind: 'num', ans, tol, mod: 'metrik',
        html: `<p class="qz-q">Diketahui proses berikut. ${ask}</p>${caseNote(o)}${dataTable(o)}`,
        shown: f2(ans), exp: `<p>${steps}</p><p>Gantt Chart penyelesaiannya:</p>${miniGantt(o)}<p class="note">${RULES}</p>`
    };
}

/* --- tipe 3: baca Gantt Chart --- */
function qGantt() {
    const alg = pick(ALGOS).id, o = genCase(alg, Math.random() < .6).o, u = unitsOf(o);
    const kinds = ['who', 'ct', 'rt', 'slices']; if (o.idle > 0) kinds.push('idle', 'idle');
    const kind = pick(kinds), r = pick(o.res), P = 'P' + r.id;
    const base = { type: 'gantt', mod: 'gantt' };
    const head = `${caseNote(o)}<div class="qz-gantt">${miniGantt(o, 30)}</div>${dataTable(o)}`;
    if (kind === 'who') {
        const t = rnd(0, o.total - 1);
        const opts = [...o.res.map((x, i) => ({ t: 'P' + x.id, ok: u[t] === i })), { t: 'IDLE (CPU kosong)', ok: u[t] === null }];
        return { ...base, kind: 'opt', opts, html: `<p class="qz-q">Perhatikan Gantt Chart. Pada kotak waktu <b>t = ${t}</b> (antara t = ${t} dan t = ${t + 1}), apa yang dikerjakan CPU?</p>${head}`, exp: `<p>Pada rentang ${t}–${t + 1}, Gantt Chart menunjukkan <b>${u[t] === null ? 'IDLE' : 'P' + (u[t] + 1)}</b>.</p>` };
    }
    let ask, ans, exp;
    if (kind === 'ct') { ask = `Pada t berapa <b>${P}</b> selesai (CT)?`; ans = r.ct; exp = `Blok terakhir ${P} berakhir pada t = ${r.ct}.` }
    else if (kind === 'rt') { ask = `Berapa <b>Response Time</b> ${P}? (waktu pertama berjalan dikurangi AT)`; ans = r.rt; exp = `${P} pertama berjalan pada t = ${r.start}. RT = ${r.start} − ${r.at} = ${r.rt}.` }
    else if (kind === 'slices') { ask = `Berapa <b>blok</b> yang dimiliki ${P} pada Gantt Chart di atas?`; ans = r.slices.length; exp = `${P} muncul pada ${r.slices.map(s => `t = ${s.s}–${s.e}`).join('; ')}, jadi ada ${ans} blok.` }
    else { ask = 'Berapa <b>total satuan waktu CPU idle</b>?'; ans = o.idle; exp = `Blok IDLE: ${o.segs.filter(s => s.p === null).map(s => `t = ${s.s}–${s.e}`).join('; ')}. Totalnya ${ans} satuan.` }
    return { ...base, kind: 'num', ans, tol: 0, shown: String(ans), html: `<p class="qz-q">${ask}</p>${head}`, exp: `<p>${exp}</p>` };
}

/* --- alur kuis --- */
const qz = { cfg: { n: 10, type: 'mix' }, list: [], i: 0, score: 0, sel: null, done: false, by: {}, wrong: new Set(), pool: [] };
const HKEY = 'latihan-cpu-riwayat';
const loadHist = () => { try { return JSON.parse(localStorage.getItem(HKEY)) || [] } catch (e) { return [] } };
const saveHist = h => { try { localStorage.setItem(HKEY, JSON.stringify(h.slice(-5))) } catch (e) { } };
const modTitle = id => (MODS.find(m => m.id === id) || {}).t || id;

function makeQ(type) {
    if (type === 'konsep') {
        if (!qz.pool.length) qz.pool = shuffle(KONSEP);
        const k = qz.pool.pop();
        return { type, kind: 'opt', mod: k[4], html: `<p class="qz-q">${k[0]}</p>`, exp: `<p>${k[3]}</p>`, opts: shuffle([{ t: k[1], ok: true }, ...k[2].map(t => ({ t, ok: false }))]) };
    }
    return type === 'hitung' ? qHitung() : qGantt();
}
function qzSetup() {
    const h = loadHist(), best = h.length ? Math.max(...h.map(x => Math.round(x.s / x.n * 100))) : null;
    const chip = (a, v, cur, l) => `<button type="button" class="chip" data-${a}="${v}" aria-pressed="${cur == v}">${l}</button>`;
    $('#qz').innerHTML = `
  <h3>Kuis Latihan</h3>
  <p class="note">Tiga tipe soal: pilihan ganda konsep, hitung angka dari data proses acak, dan membaca Gantt Chart. Soal hitung dan Gantt dibuat acak, kuncinya dihitung oleh simulator.</p>
  <p class="qz-lab">Jumlah soal</p>
  <div class="chips">${[5, 10, 15].map(n => chip('qn', n, qz.cfg.n, n + ' soal')).join('')}</div>
  <p class="qz-lab">Tipe soal</p>
  <div class="chips">${chip('qt', 'mix', qz.cfg.type, 'Campuran')}${Object.entries(TYPES).map(([k, l]) => chip('qt', k, qz.cfg.type, l)).join('')}</div>
  <div class="actions"><button type="button" class="btn btn-gold" data-q="start">Mulai Kuis</button></div>
  ${h.length ? `<p class="note">Riwayat terakhir: ${h.slice(-3).reverse().map(x => `${x.s}/${x.n}`).join(' · ')}${best !== null ? ` · terbaik ${best}%` : ''}</p>` : ''}`;
}
function qzStart() {
    const { n, type } = qz.cfg, order = type === 'mix' ? Object.keys(TYPES) : [type];
    qz.pool = []; qz.list = shuffle(Array.from({ length: n }, (_, i) => order[i % order.length])).map(makeQ);
    qz.i = 0; qz.score = 0; qz.by = {}; qz.wrong = new Set();
    qzShow();
}
function qzShow() {
    const q = qz.list[qz.i]; qz.sel = null; qz.done = false;
    const input = q.kind === 'opt'
        ? `<div class="qz-opts" role="group" aria-label="Pilihan jawaban">${q.opts.map((o, i) => `<button type="button" class="qz-opt" data-o="${i}" aria-pressed="false">${o.t}</button>`).join('')}</div>`
        : `<div class="qz-num"><label for="qzNum">Jawabanmu</label><input id="qzNum" type="text" inputmode="decimal" autocomplete="off" placeholder="angka"></div>`;
    $('#qz').innerHTML = `
  <div class="qz-top"><span class="pill">Soal ${qz.i + 1} dari ${qz.list.length}</span><span class="qz-type">${TYPES[q.type]}</span></div>
  <div class="qz-bar"><i style="width:${qz.i / qz.list.length * 100}%"></i></div>
  <div class="qz-body">${q.html}</div>${input}
  <p class="err qz-msg" id="qzMsg" aria-live="polite"></p>
  <div id="qzFb" aria-live="polite"></div>
  <div class="actions"><button type="button" class="btn btn-gold" data-q="check" id="qzGo">Periksa</button></div>`;
    const f = $('#qzNum'); if (f) f.focus();
}
function qzCheck() {
    if (qz.done) return;
    const q = qz.list[qz.i], msg = $('#qzMsg'); let ok;
    if (q.kind === 'opt') {
        if (qz.sel === null) { msg.textContent = 'Pilih satu jawaban dulu.'; return }
        ok = q.opts[qz.sel].ok;
    } else {
        const raw = $('#qzNum').value.trim().replace(',', '.');
        if (!/^-?\d+(\.\d+)?$/.test(raw)) { msg.textContent = 'Isi dengan angka, misalnya 7 atau 3,25.'; return }
        ok = Math.abs(+raw - q.ans) <= q.tol + 1e-9;
    }
    msg.textContent = ''; qz.done = true;
    const b = qz.by[q.type] || (qz.by[q.type] = [0, 0]); b[1]++;
    if (ok) { qz.score++; b[0]++ } else qz.wrong.add(q.mod);
    if (q.kind === 'opt') $$('.qz-opt').forEach((el, i) => { el.disabled = true; el.classList.toggle('ok', q.opts[i].ok); el.classList.toggle('no', i === qz.sel && !ok) });
    else $('#qzNum').disabled = true;
    const last = qz.i === qz.list.length - 1;
    $('#qzFb').innerHTML = `<div class="qz-fb ${ok ? 'good' : 'bad'}"><b>${ok ? 'Benar!' : 'Belum tepat.'}${!ok && q.kind === 'num' ? ` Jawaban yang benar: ${q.shown}.` : ''}</b>${q.exp}<a href="#belajar/${q.mod}">Baca modul: ${modTitle(q.mod)}</a></div>`;
    const go = $('#qzGo'); go.textContent = last ? 'Lihat Hasil' : 'Soal Berikutnya'; go.dataset.q = 'next';
    go.focus();
}
function qzNext() { if (qz.i >= qz.list.length - 1) qzResult(); else { qz.i++; qzShow(); $('#lat-kuis').scrollIntoView({ block: 'start' }) } }
function qzResult() {
    const n = qz.list.length, pct = Math.round(qz.score / n * 100);
    const h = loadHist(); h.push({ t: Date.now(), s: qz.score, n }); saveHist(h);
    const tag = pct >= 80 ? 'Sangat baik, pemahamanmu sudah kuat.' : pct >= 60 ? 'Cukup baik, beberapa bagian masih perlu diperkuat.' : 'Masih perlu diulang. Mulai dari modul di bawah ini.';
    const rows = Object.entries(qz.by).map(([k, [a, b]]) => `<div class="qz-row"><span>${TYPES[k]}</span><div class="qz-bar"><i style="width:${a / b * 100}%"></i></div><b>${a}/${b}</b></div>`).join('');
    const rev = [...qz.wrong].map(id => `<a class="chip" href="#belajar/${id}">${modTitle(id)}</a>`).join('');
    $('#qz').innerHTML = `
  <div class="qz-score"><b>${pct}%</b><span>${qz.score} dari ${n} soal benar</span></div>
  <p class="qz-tag">${tag}</p>${rows}
  ${rev ? `<p class="qz-lab">Modul yang disarankan untuk diulang</p><div class="chips">${rev}</div>` : ''}
  <div class="actions"><button type="button" class="btn btn-gold" data-q="start">Ulangi Kuis</button><button type="button" class="btn btn-out" data-q="setup">Ubah Pengaturan</button><a class="btn btn-out" href="#latihan/gantt">Coba Tantangan Gantt</a></div>`;
}
$('#qz').addEventListener('click', e => {
    const c = e.target.closest('[data-qn],[data-qt],[data-q],[data-o]'); if (!c) return;
    if (c.dataset.qn) { qz.cfg.n = +c.dataset.qn; qzSetup() }
    else if (c.dataset.qt) { qz.cfg.type = c.dataset.qt; qzSetup() }
    else if (c.dataset.o !== undefined) { if (qz.done) return; qz.sel = +c.dataset.o; $$('.qz-opt').forEach(el => el.setAttribute('aria-pressed', el === c)); $('#qzMsg').textContent = '' }
    else if (c.dataset.q === 'start') qzStart();
    else if (c.dataset.q === 'setup') qzSetup();
    else if (c.dataset.q === 'check') qzCheck();
    else if (c.dataset.q === 'next') qzNext();
});
$('#qz').addEventListener('keydown', e => { if (e.key === 'Enter' && e.target.id === 'qzNum') { e.preventDefault(); qzCheck() } });

/* --- tantangan: susun Gantt sendiri, dicek otomatis --- */
const tg = { c: null, ans: [], tool: 0, down: false, tries: 0, hints: 0, algo: 'acak' };
function tgNew() {
    const id = tg.algo === 'acak' ? pick(ALGOS).id : tg.algo;
    tg.c = genCase(id, Math.random() < .5);
    tg.ans = Array(tg.c.o.total).fill(undefined); tg.tool = 0; tg.tries = 0; tg.hints = 0;
    tgRender();
}
function tgRender() {
    const o = tg.c.o, n = o.total;
    $('#tg').innerHTML = `
  <div class="tg-top">
    <div class="field"><label for="tgAlgo">Algoritma</label><select id="tgAlgo"><option value="acak">Acak</option>${ALGOS.map(a => `<option value="${a.id}">${a.full}</option>`).join('')}</select></div>
    <button type="button" class="btn btn-out btn-sm" data-t="new">Soal baru</button>
  </div>
  ${caseNote(o)}${dataTable(o)}
  <p class="note">Susun Gantt Chart dengan memilih proses di bawah, lalu klik kotak waktu (di desktop boleh menggeser mouse untuk mengecat beberapa kotak). Angka kecil di kotak adalah awal waktunya: kotak 0 = t 0–1. Gantt ini punya <b>${n}</b> kotak. ${RULES}</p>
  <div class="tg-pal" role="group" aria-label="Pilih isi kotak">${o.res.map((r, i) => `<button type="button" class="chip tg-tool" data-tool="${i}" aria-pressed="false"><i class="sw" style="background:${COLORS[i % 6]}"></i>P${r.id}</button>`).join('')}
    <button type="button" class="chip tg-tool" data-tool="i" aria-pressed="false">IDLE</button>
    <button type="button" class="chip tg-tool" data-tool="x" aria-pressed="false">Hapus</button></div>
  <div class="tg-scroll"><div class="tg-grid" style="--n:${n}">${Array.from({ length: n }, (_, k) => `<button type="button" class="tg-c" data-k="${k}" aria-label="Kotak t ${k} sampai ${k + 1}"><b></b><small>${k}</small></button>`).join('')}</div></div>
  <div class="actions"><button type="button" class="btn btn-gold" data-t="check">Periksa</button><button type="button" class="btn btn-out" data-t="hint">Petunjuk</button><button type="button" class="btn btn-out" data-t="clear">Kosongkan</button><button type="button" class="btn btn-out" data-t="show">Lihat jawaban</button></div>
  <div id="tgFb" aria-live="polite"></div>`;
    $('#tgAlgo').value = tg.algo; tgTool(tg.tool);
}
function tgTool(t) { tg.tool = t; $$('.tg-tool').forEach(b => b.setAttribute('aria-pressed', b.dataset.tool == t)) }
function tgCell(k, mark) {
    const el = $(`.tg-c[data-k="${k}"]`), v = tg.ans[k];
    el.className = 'tg-c' + (v === undefined ? '' : v === null ? ' idle' : ' on') + (mark ? ' ' + mark : '');
    el.style.setProperty('--c', typeof v === 'number' ? COLORS[v % 6] : 'transparent');
    el.firstElementChild.textContent = v === undefined ? '' : v === null ? 'IDLE' : 'P' + (v + 1);
}
function tgPaint(k) {
    tg.ans[k] = tg.tool === 'x' ? undefined : tg.tool === 'i' ? null : tg.tool;
    tgCell(k);
}
function tgDone(o, lead) {
    const av = key => f2(o.res.reduce((s, x) => s + x[key], 0) / o.res.length);
    return `<div class="qz-fb good"><b>${lead}</b><p>Rata-rata WT = ${av('wt')} · rata-rata TAT = ${av('tat')} · CPU idle = ${o.idle}.</p>${miniTable(o)}</div>`;
}
function tgAct(a) {
    const o = tg.c.o, u = unitsOf(o), fb = $('#tgFb');
    if (a === 'new') tgNew();
    else if (a === 'clear') { tg.ans.fill(undefined); u.forEach((_, k) => tgCell(k)); fb.innerHTML = '' }
    else if (a === 'check') {
        tg.tries++; let ok = 0, empty = 0;
        u.forEach((v, k) => { const g = tg.ans[k]; if (g === undefined) { empty++; tgCell(k, 'miss') } else if (g === v) { ok++; tgCell(k, 'ok') } else tgCell(k, 'no') });
        const n = u.length;
        if (ok === n) fb.innerHTML = tgDone(o, `Sempurna! Semua ${n} kotak benar${tg.hints ? ` (memakai ${tg.hints} petunjuk)` : ''} pada percobaan ke-${tg.tries}.`);
        else {
            const first = u.findIndex((v, k) => tg.ans[k] !== v);
            fb.innerHTML = `<div class="qz-fb bad"><b>${ok} dari ${n} kotak benar.</b><p>${empty ? `${empty} kotak masih kosong. ` : ''}Kotak merah salah, kotak putus-putus belum diisi. Mulai periksa dari t = ${first}. Pakai Petunjuk jika buntu.</p></div>`;
        }
    } else if (a === 'hint') {
        const k = u.findIndex((v, i) => tg.ans[i] !== v);
        if (k < 0) { fb.innerHTML = '<div class="qz-fb good"><b>Semua kotak sudah benar.</b><p>Klik Periksa untuk melihat hasilnya.</p></div>'; return }
        tg.hints++; tg.ans[k] = u[k]; tgCell(k, 'hint');
        fb.innerHTML = `<div class="qz-fb bad"><b>Petunjuk untuk t = ${k}</b><p>${anWhy(o, k)} Kotak ini sudah diisi untukmu.</p></div>`;
    } else if (a === 'show') {
        u.forEach((v, k) => { tg.ans[k] = v; tgCell(k, 'ok') });
        fb.innerHTML = tgDone(o, 'Jawaban ditampilkan. Bandingkan dengan susunanmu tadi.');
    }
}
$('#tg').addEventListener('click', e => {
    const t = e.target.closest('[data-t]'); if (t) { tgAct(t.dataset.t); return }
    const tl = e.target.closest('[data-tool]'); if (tl) { tgTool(isNaN(+tl.dataset.tool) ? tl.dataset.tool : +tl.dataset.tool); return }
    const c = e.target.closest('.tg-c'); if (c && e.pointerType !== 'mouse') tgPaint(+c.dataset.k);
});
$('#tg').addEventListener('pointerdown', e => { const c = e.target.closest('.tg-c'); if (c && e.pointerType === 'mouse' && e.button === 0) { tg.down = true; tgPaint(+c.dataset.k) } });
$('#tg').addEventListener('pointerover', e => { const c = e.target.closest('.tg-c'); if (c && tg.down && e.pointerType === 'mouse') tgPaint(+c.dataset.k) });
document.addEventListener('pointerup', () => { tg.down = false });
$('#tg').addEventListener('change', e => { if (e.target.id === 'tgAlgo') { tg.algo = e.target.value; tgNew() } });

/* --- kartu istilah (flashcard) --- */
const fcs = { deck: [], known: 0, flip: false, total: 0 };
function fcReset() { fcs.deck = shuffle(GLOSS.map((_, i) => i)); fcs.known = 0; fcs.flip = false; fcs.total = GLOSS.length; fcRender() }
function fcRender() {
    const box = $('#fc');
    if (!fcs.deck.length) {
        box.innerHTML = `<div class="qz-score"><b>${fcs.total}/${fcs.total}</b><span>istilah sudah kamu kuasai</span></div><p class="qz-tag">Bagus. Ulangi sesekali, atau uji lewat kuis.</p><div class="actions"><button type="button" class="btn btn-gold" data-f="reset">Ulangi Semua</button><a class="btn btn-out" href="#latihan/kuis">Ke Kuis</a></div>`; return
    }
    const g = GLOSS[fcs.deck[0]];
    box.innerHTML = `<div class="fc-top"><span class="pill">Sisa ${fcs.deck.length} dari ${fcs.total}</span><span class="fc-k">Dikuasai: <b>${fcs.known}</b></span></div>
  <div class="qz-bar"><i style="width:${fcs.known / fcs.total * 100}%"></i></div>
  <button type="button" class="fcard${fcs.flip ? ' flip' : ''}" data-f="flip" aria-label="Balik kartu. ${fcs.flip ? 'Menampilkan arti' : 'Menampilkan istilah'}">
    <span class="fc-face front"><small>Istilah</small><b>${g[0]}</b><em>${g[1]}</em><i>Klik untuk melihat arti</i></span>
    <span class="fc-face back"><small>${g[0]}</small><p>${g[2]}</p></span>
  </button>
  <div class="actions fc-act"><button type="button" class="btn btn-out" data-f="again">Ulangi nanti</button><button type="button" class="btn btn-gold" data-f="known">Sudah paham</button></div>
  <p class="note">Tips: coba ingat artinya dulu sebelum membalik kartu.</p>`;
}
$('#fc').addEventListener('click', e => {
    const b = e.target.closest('[data-f]'); if (!b) return;
    const a = b.dataset.f;
    if (a === 'flip') fcs.flip = !fcs.flip;
    else if (a === 'known') { fcs.deck.shift(); fcs.known++; fcs.flip = false }
    else if (a === 'again') { fcs.deck.push(fcs.deck.shift()); fcs.flip = false }
    else if (a === 'reset') { fcReset(); return }
    fcRender();
    const nb = $('.fcard'); if (nb && a === 'flip') nb.focus();
});

/* --- tab halaman latihan --- */
function latTab(name) {
    $$('#latTabs button').forEach(b => b.setAttribute('aria-pressed', b.dataset.lt === name));
    $('#lat-kuis').hidden = name !== 'kuis'; $('#lat-gantt').hidden = name !== 'gantt'; $('#lat-kartu').hidden = name !== 'kartu';
}
$('#latTabs').addEventListener('click', e => { const b = e.target.closest('[data-lt]'); if (b) { latTab(b.dataset.lt); history.replaceState(null, '', '#latihan/' + b.dataset.lt) } });
function latEnter(sub) {
    if (!lat.built) { qzSetup(); tgNew(); fcReset(); lat.built = true }
    latTab(sub === 'gantt' ? 'gantt' : sub === 'kartu' ? 'kartu' : 'kuis');
}

/* =====================================================
   NAVIGASI HALAMAN
   ===================================================== */
function nav(name) {
    if (location.hash === '#' + name) route(false); else location.hash = name;
}
function route(first) {
    const raw = location.hash.replace('#', '') || 'beranda';
    const parts = raw.split('/'), name = parts[0], sub = parts[1];
    const page = ['belajar', 'latihan'].includes(name) ? name : (name === 'simulasi' || name === 'hasil') ? 'sim' : 'home';
    $('#pg-home').hidden = page !== 'home';
    $('#pg-sim').hidden = page !== 'sim';
    $('#pg-belajar').hidden = page !== 'belajar';
    $('#pg-latihan').hidden = page !== 'latihan';
    const cur = page === 'sim' ? 'simulasi' : page !== 'home' ? page : (name === 'algoritma' ? 'algoritma' : 'beranda');
    $$('#menu a[data-r]').forEach(a => a.setAttribute('aria-current', a.dataset.r === cur ? 'page' : 'false'));
    if (page === 'belajar') openLearn(sub);
    if (page === 'latihan') latEnter(sub);
    if (page === 'home') renderHome();
    if (page === 'sim' && lastOut && !$('#hasil').hidden) requestAnimationFrame(() => renderGantt(lastOut));
    closeMenu();
    revealCheck();
    readProg();
    const el = page === 'home' && /^[a-z-]+$/.test(name) ? document.getElementById(name) : null;
    if (el && !el.hidden) { requestAnimationFrame(() => el.scrollIntoView({ behavior: first ? 'auto' : 'smooth' })) }
    else window.scrollTo({ top: 0, behavior: 'instant' });
}
window.addEventListener('hashchange', () => route(false));

/* penanda menu saat menggulir di halaman utama */
if ('IntersectionObserver' in window) {
    const spy = new IntersectionObserver(es => {
        es.forEach(e => {
            if (e.isIntersecting && !$('#pg-home').hidden) {
                $$('#menu a[data-r]').forEach(a => a.setAttribute('aria-current', a.dataset.r === e.target.id ? 'page' : 'false'));
            }
        });
    }, { rootMargin: '-40% 0px -55% 0px' });
    ['beranda', 'algoritma'].forEach(id => spy.observe(document.getElementById(id)));
}

/* ---------- awal ---------- */
buildCards();
loadPreset('idle');
choose('fcfs');
route(true);
demoStart();