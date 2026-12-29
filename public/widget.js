// ODDMAN-WIDGET. The Oddman OS widgets, Siri answers and share sheet, for the free Scriptable app. The small loader script fetches this file by itself.
// The same code draws the previews inside the app, so what you see there is what lands on your Home Screen.
async function OddmanWidget(BASE, G) {
  const { ListWidget, Color, Font, LinearGradient, Point, Size, Request, FileManager, Script, Safari, Alert, Speech, Dictation, args, config } = G, HOME = BASE.replace(/\/w\/.*$/, '');
  const fm = FileManager.local(), at = (n) => fm.joinPath(fm.documentsDirectory(), 'oddman-' + n), keep = (n, v) => { try { fm.writeString(at(n), JSON.stringify(v)); } catch (e) { /* full */ } }, kept = (n) => { try { return JSON.parse(fm.readString(at(n))); } catch (e) { return null; } };
  const call = async (path, body, wait = 12) => { const r = new Request(BASE + path); r.timeoutInterval = wait; if (body) { r.method = 'POST'; r.headers = { 'Content-Type': 'application/json' }; r.body = JSON.stringify(body); } const j = await r.loadJSON(), s = r.response && r.response.statusCode; if (s && s >= 400) throw new Error((j && j.error) || (s === 404 ? 'This link was replaced. Copy the script again in Oddman OS.' : 'Oddman OS could not do that.')); return j; };

  /* ---------- a button on a widget was tapped ---------- */
  const act = args.widgetAction;
  if (act && act.id) {
    const [k, id, ask] = String(act.id).split('|');
    if (k === 'arm') keep('armed', { id, ask, until: Date.now() + 90e3 });
    if (k === 'no') keep('armed', null);
    if (k === 'yes') { keep('armed', null); let say; try { say = (await call('/yes', { id, ask })).say; } catch (e) { say = String(e.message || e); } keep('note', { say, until: Date.now() + 6 * 60e3 }); }
    return;
  }

  /* ---------- Siri, the Action button and the share sheet ---------- */
  const ex = args.shortcutParameter, shared = [...(args.plainTexts || []), ...(args.urls || [])], pics = args.images || [], files = args.fileURLs || [];
  const voice = async () => { const t = await Dictation.start(); if (!t) return ''; const r = await call('/ask', { text: t, wait: 60 }, 75); Speech.speak(r.say); return r.say; };
  if (ex != null && ex !== '') { const p = typeof ex === 'object' ? ex : { text: String(ex) }; let say; if (/^voice$/i.test(p.text || '')) say = await voice(); else { try { say = (await call('/ask', { text: p.text || p.question || '', to: p.to || '', wait: 24 }, 40)).say; } catch (e) { say = String(e.message || e); } } Script.setShortcutOutput(say); return say; }
  if (shared.length || pics.length || files.length) {
    const rooms = (await call('/rooms')).rooms, a = new Alert(); a.title = 'Send to Oddman'; a.message = 'Which room?'; a.addTextField('Add a note'); for (const r of [{ id: '', title: 'From your iPhone' }, ...rooms.filter((r) => r.title !== 'From your iPhone')].slice(0, 9)) a.addAction(r.title); a.addCancelAction('Cancel'); const i = await a.presentSheet(); if (i < 0) return;
    const list = [{ id: '' }, ...rooms.filter((r) => r.title !== 'From your iPhone')], q = new Request(BASE + '/share'); q.method = 'POST'; q.timeoutInterval = 90; const note = a.textFieldValue(0); q.addParameterToMultipart('text', [note, ...shared].filter(Boolean).join('\n') || ' '); if (list[i].id) q.addParameterToMultipart('room', list[i].id); pics.slice(0, 6).forEach((p, n) => q.addImageToMultipart(p, 'file', `photo-${n + 1}.png`)); files.slice(0, 6).forEach((f) => q.addFileToMultipart(f, 'file', fm.fileName(f, true)));
    let say; try { const r = await q.loadJSON(); say = r.say || r.error; } catch (e) { say = String(e.message || e); } const b = new Alert(); b.title = say; b.addAction('OK'); await b.present(); return say;
  }

  /* ---------- drawing ---------- */
  let d, old = false; try { d = await call('/now', null, 10); if (!d || !d.bots) throw new Error('empty'); keep('now', d); } catch (e) { d = kept('now'); old = true; if (!d) d = { bots: [], plans: [], posts: [], week: [], waits: 0, first: String(e.message || 'No signal'), none: true }; }
  const dy = (l, n, a = 1, b = a) => Color.dynamic(new Color(l, a), new Color(n, b)), INK = dy('1b1b1e', 'f4f4f8'), SUB = dy('66666e', 'a9abba'), CARD = dy('ffffff', 'ffffff', .62, .09), LINE = dy('ffffff', 'ffffff', .9, .13), OK = dy('2c9d68', '7fd8a6'), WARN = dy('e0503f', 'ff8a7d'), SOLID = dy('1b1b1e', 'f4f4f8'), INV = dy('ffffff', '15151b'), TRACK = dy('181820', 'ebebff', .1, .16);
  const HUE = { claude: dy('f58a3c', 'ffab6b'), chatgpt: dy('1fb5a2', '62e6d3'), grok: dy('e89a10', 'ffc857'), moon: dy('7a78f5', 'a3a8ff') }, TINT = { claude: ['f58a3c', 'ffab6b'], chatgpt: ['1fb5a2', '62e6d3'], grok: ['e89a10', 'ffc857'], moon: ['7a78f5', 'a3a8ff'] };
  const face = async (id, mood) => { const n = `face-${id}-${mood}.png`; try { if (fm.fileExists(at(n)) && Date.now() - fm.modificationDate(at(n)).getTime() < 14 * 864e5) return fm.readImage(at(n)); const r = new Request(`${HOME}/${n}`); r.timeoutInterval = 8; const m = await r.loadImage(); if (r.response && r.response.statusCode >= 400) throw new Error('no'); try { fm.writeImage(at(n), m); } catch (e) { /* full */ } return m; } catch (e) { return fm.fileExists(at(n)) ? fm.readImage(at(n)) : null; } };
  const day = (t) => { const a = new Date(t), b = new Date(), f = (x) => new Date(x.getFullYear(), x.getMonth(), x.getDate()).getTime(), n = Math.round((f(a) - f(b)) / 864e5), h = a.getHours(), m = a.getMinutes(), c = `${h % 12 || 12}${m ? ':' + String(m).padStart(2, '0') : ''} ${h < 12 ? 'AM' : 'PM'}`; return n === 0 ? `Today ${c}` : n === 1 ? `Tomorrow ${c}` : n === -1 ? `Yesterday ${c}` : `${['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'][a.getDay()]} ${c}`; };
  const W = new ListWidget(), fam = config.widgetFamily || G.family || 'medium', want = String(args.widgetParameter || '').trim().toLowerCase(), acc = /^accessory/.test(fam); W.url = HOME; W.refreshAfterDate = new Date(Date.now() + (d.bots.some((b) => b.mood === 'work') ? 6 : 15) * 60e3);
  const text = (s, t, size, color = INK, w = 'medium') => { const x = s.addText(String(t)); x.font = Font[`${w}SystemFont`](size); x.textColor = color; x.lineLimit = 1; x.minimumScaleFactor = .8; return x; };
  const row = (s, gap = 0, align = 'center') => { const r = s.addStack(); r.layoutHorizontally(); r[`${align}AlignContent`](); r.spacing = gap; return r; }, col = (s, gap = 0) => { const c = s.addStack(); c.layoutVertically(); c.spacing = gap; return c; };
  const pic = async (s, id, mood, size) => { const m = await face(id, mood); if (!m) { const x = s.addStack(); x.size = new Size(size, size); return x; } const i = s.addImage(m); i.imageSize = new Size(size, size); return i; };
  const busy = d.bots.filter((b) => b.mood === 'work'), post = d.posts[0], note = kept('note'), armed = kept('armed'), NAME = d.waits ? `${d.waits} ${d.waits === 1 ? 'needs' : 'need'} your yes` : busy.length ? `${busy[0].name}${busy.length > 1 ? ` and ${busy.length - 1} more` : ''} working` : d.none ? 'Not reachable' : 'All quiet';

  if (acc) {
    if (fam === 'accessoryInline') { text(W, d.waits ? `Oddman: ${d.waits} need${d.waits === 1 ? 's' : ''} you` : busy.length ? `${busy[0].name} is working` : post ? `${post.title}, ${post.at ? day(post.at) : 'no time'}` : 'Oddman: all quiet', 12, new Color('ffffff')); }
    else if (fam === 'accessoryCircular') {
      W.addAccessoryWidgetBackground = true; W.setPadding(0, 0, 0, 0); const p = d.plans.find((x) => x.id === want || x.name.toLowerCase() === want) || (want ? null : d.waits ? null : d.plans.filter((x) => x.left != null).sort((a, b) => a.left - b.left)[0]);
      const mid = (t, size, a, w) => { const n = row(W); n.addSpacer(); text(n, t, size, new Color('ffffff', a), w); n.addSpacer(); }; W.addSpacer(); mid(p ? p.left == null ? '–' : p.left : d.waits, p ? 20 : 24, 1, 'heavy'); mid(p ? p.name : d.waits === 1 ? 'yes' : 'to OK', 9, .8, 'semibold'); W.addSpacer();
    } else { W.setPadding(0, 2, 0, 2); const c = col(W, 2), w = new Color('ffffff'), s = new Color('ffffff', .75); text(c, NAME, 14, w, 'bold'); const b = busy[0]; text(c, d.waits && d.first ? d.first : b ? b.line : post ? post.title : 'Nothing is waiting', 12, s); text(c, post ? `${post.at ? day(post.at) : 'No time yet'}` : d.plans.filter((x) => x.left != null).map((x) => `${x.name} ${x.left}%`).slice(0, 2).join('  ') || 'Oddman OS', 12, s); }
    return show();
  }

  const g = new LinearGradient(), mood = busy[0] || {}; const t = TINT[mood.id] || ['8f8bff', '6f6bff']; g.colors = [Color.dynamic(new Color('fbfbfe'), new Color('0b0b13')), Color.dynamic(new Color('eef0fb'), new Color('121223')), Color.dynamic(new Color(t[0], .34), new Color(t[1], .30))]; g.locations = [0, .55, 1]; g.startPoint = new Point(0, 0); g.endPoint = new Point(1, 1); W.backgroundColor = dy('f4f5fc', '0b0b13'); W.backgroundGradient = g;
  const glass = (s, p = 10, r = 18) => { s.backgroundColor = CARD; s.borderColor = LINE; s.borderWidth = 1; s.cornerRadius = r; s.setPadding(p, p, p, p); return s; };
  const head = async (s, size = 24) => { const r = row(s, 6); await pic(r, 'o', d.waits ? 'wait' : busy.length ? 'work' : 'idle', size); text(r, NAME, size > 24 ? 16 : 13, INK, 'bold'); r.addSpacer(); if (old) text(r, 'Offline', 10, SUB); return r; };
  const crewRow = async (s, size, names, max) => { const r = row(s, 0); const L = d.bots.slice(0, max); for (let i = 0; i < L.length; i++) { const b = L[i], c = col(r, 2), p = row(c); if (names) p.addSpacer(); await pic(p, b.id, b.mood, size); if (names) p.addSpacer(); if (names) { const n = row(c, 3); n.addSpacer(); text(n, b.name, 10, b.mood === 'work' ? HUE[b.id] || OK : SUB, 'semibold'); n.addSpacer(); } if (!names && i < L.length - 1) r.addSpacer(); } return r; };
  const tap = (s, label, id, solid) => { const b = row(s); b.addSpacer(); text(b, label, 13, solid ? INV : INK, 'bold'); b.addSpacer(); b.setPadding(7, 10, 7, 10); b.cornerRadius = 14; b.backgroundColor = solid ? SOLID : TRACK; if (b.setAction) b.setAction(label, { id }); return b; };
  const card = (s, p, roomy) => { const c = glass(col(s, 5)); if (note && note.until > Date.now()) { const a = row(c); const n = text(a, note.say, 13, OK, 'bold'); n.lineLimit = 2; a.addSpacer(); c.addSpacer(2); text(c, p ? `Next: ${p.title}` : 'Nothing else planned', 11, SUB); return c; } const top = row(c, 6); text(top, p ? p.title : 'Nothing planned', 14, INK, 'bold'); top.addSpacer(); text(c, p ? [p.at ? day(p.at) : 'No time yet', roomy && p.place].filter(Boolean).join(', ') : 'Ask a bot to plan a post', 11, SUB);
    if (p && p.state === 'waiting' && p.ask) { c.addSpacer(2); const b = row(c, 6); if (armed && armed.id === p.id && armed.ask === p.ask && armed.until > Date.now()) { tap(b, 'Post it', `yes|${p.id}|${p.ask}`, true); tap(b, 'No', `no|${p.id}`); } else tap(b, 'Approve', `arm|${p.id}|${p.ask}`, true); } else if (p) { c.addSpacer(2); text(c, { waiting: 'Needs your yes', approved: 'Approved, not booked yet', booked: 'Booked' }[p.state] || '', 12, p.state === 'booked' ? OK : p.state === 'waiting' ? WARN : SUB, 'semibold'); } return c; };
  const ring = (s, p, size) => { const c = col(s, 4), a = row(c); a.addSpacer(); const k = a.addStack(); k.size = new Size(size, size); k.centerAlignContent(); const v = p.left == null ? 0 : p.left; const bar = k.addProgress(v, { style: 'circular', progressColor: HUE[p.id] || OK, trackColor: TRACK, thickness: 5 }); if (bar) bar.size = new Size(size, size); a.addSpacer(); const n = row(c); n.addSpacer(); text(n, p.left == null ? '–' : `${p.left}%`, 13, INK, 'bold'); n.addSpacer(); const m = row(c); m.addSpacer(); text(m, p.name, 10, SUB, 'semibold'); m.addSpacer(); };
  const rings = (s, size) => { const r = row(s); d.plans.forEach((p) => ring(r, p, size)); };
  const week = (s, h) => { const r = row(s, 0, 'bottom'); d.week.forEach((w) => { const c = col(r, 3); const a = row(c); a.addSpacer(); const b = a.addStack(); b.size = new Size(9, w.n ? Math.min(h, 12 + w.n * 9) : 7); b.cornerRadius = 4.5; b.backgroundColor = w.n ? dy('ff9a56', 'ffb06b') : TRACK; a.addSpacer(); const n = row(c); n.addSpacer(); text(n, w.day, 9, SUB, 'semibold'); n.addSpacer(); }); };

  if (fam === 'small') {
    W.setPadding(13, 13, 13, 13);
    if (want === 'plans') { text(W, "What's left", 13, INK, 'bold'); W.addSpacer(); for (const p of d.plans) { const r = row(W, 6); await pic(r, p.id, 'idle', 22); text(r, p.name, 12, INK, 'semibold'); r.addSpacer(); text(r, p.left == null ? '–' : `${p.left}%`, 14, HUE[p.id] || INK, 'bold'); if (p !== d.plans[d.plans.length - 1]) W.addSpacer(5); } W.addSpacer(); }
    else if (want === 'post' || want === 'posts') { await head(W, 22); W.addSpacer(); card(W, post); }
    else { const r = row(W); await pic(r, busy[0] ? busy[0].id : 'o', busy.length ? 'work' : d.waits ? 'wait' : 'idle', 62); r.addSpacer(); if (d.waits) { const n = row(r); n.backgroundColor = WARN; n.cornerRadius = 12; n.setPadding(3, 8, 3, 8); text(n, d.waits, 13, new Color('ffffff'), 'heavy'); } W.addSpacer(); const a = text(W, NAME, 15, INK, 'bold'); a.lineLimit = 2; const b = text(W, d.waits && d.first ? d.first : busy[0] ? busy[0].line : (post ? `${post.title}, ${post.at ? day(post.at) : 'no time yet'}` : 'Nothing is waiting'), 11, SUB); b.lineLimit = 2; }
  } else if (fam === 'medium') {
    W.setPadding(14, 15, 14, 15);
    if (want === 'plans') { await head(W); W.addSpacer(); rings(W, 52); W.addSpacer(); }
    else { const r = row(W, 13); const l = col(r, 0); l.size = new Size(146, 0); await head(l, 24); l.addSpacer(); await crewRow(l, 38, false, 3); l.addSpacer(); const b = text(l, busy[0] ? `${busy[0].name}: ${busy[0].line}` : d.first || d.plans.filter((x) => x.left != null).map((x) => `${x.name} ${x.left}%`).slice(0, 2).join('  ') || 'Nothing is waiting', 11, SUB); b.lineLimit = 2; const q = col(r); q.addSpacer(); card(q, post, true); q.addSpacer(); }
  } else {
    W.setPadding(16, 16, 15, 16); await head(W, 30); W.addSpacer(8); await crewRow(W, 46, true, fam === 'extraLarge' ? 8 : 5); W.addSpacer(8); if (busy[0]) { const b = row(W, 6); text(b, busy[0].name, 12, HUE[busy[0].id] || OK, 'bold'); text(b, busy[0].line, 12, SUB); W.addSpacer(8); } card(W, post, true); W.addSpacer(); const r = row(W, 10); const p = glass(col(r), 10); p.size = new Size(0, 90); rings(p, 34); const w = glass(col(r, 4), 10); w.size = new Size(0, 90); text(w, 'This week', 11, SUB, 'semibold'); w.addSpacer(); week(w, 34);
  }
  return show();

  async function show() {
    if (config.runsInWidget || G.draw) { Script.setWidget(W); Script.complete(); return W; }
    const a = new Alert(); a.title = 'Oddman OS'; a.message = d.none ? d.first : NAME; for (const x of ['Ask out loud', 'See the small widget', 'See the medium widget', 'See the large widget', 'Open Oddman OS']) a.addAction(x); a.addCancelAction('Done'); const i = await a.presentSheet(); if (i === 0) return voice(); if (i === 4) return Safari.open(HOME); if (i < 0) return; const f = ['', 'small', 'medium', 'large'][i]; const w = await OddmanWidget(BASE, { ...G, family: f, draw: true }); await w[`present${f[0].toUpperCase()}${f.slice(1)}`]();
  }
}
