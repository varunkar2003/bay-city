// Player settings (sound, mouse, keys) and saved-game files. Everything the player can change here lives in the Settings part of the menu.
const $ = s => document.querySelector(s), KEY = 'oc_settings', clamp = (v, lo, hi, d) => Number.isFinite(v) ? Math.min(hi, Math.max(lo, v)) : d;
// the game always asks for the key on the left; the player decides which real key that is
export const ACTIONS = { KeyW: 'Forward', KeyS: 'Back, brake', KeyA: 'Left', KeyD: 'Right', ShiftLeft: 'Sprint', Space: 'Jump, handbrake', KeyF: 'Enter or leave a car', KeyE: 'Use', KeyG: 'Go inside', KeyC: 'Crouch', KeyR: 'Reload', KeyX: 'Quit mission', KeyM: 'Map', KeyV: 'Camera', KeyQ: 'Radio', KeyH: 'Horn', KeyT: 'Skip time', KeyB: 'Rain', KeyN: 'Mute', KeyP: 'Phone', KeyZ: 'Eat a snack', KeyU: 'Hold to free a stuck car' };
const FIXED = /^(Digit|Numpad\d|Arrow|F\d|Control|Alt|Meta|OS)|^(Escape|Enter|Tab|CapsLock|ContextMenu|)$/; // used by the game or the browser
export const label = c => c.replace(/^(Key|Digit)/, '').replace(/^(Shift|Bracket)(Left|Right)$/, (m, a, b) => a === 'Shift' ? (b === 'Left' ? 'Shift' : 'Right Shift') : b === 'Left' ? '[' : ']');

export class Settings {
  constructor() { let d = {}; try { d = JSON.parse(localStorage.getItem(KEY)) || {}; } catch { } this.vol = clamp(d.vol, 0, 1, .7); this.sens = clamp(d.sens, .2, 3, 1); this.invert = d.invert === true; this.keys = {}; for (const a in ACTIONS) this.keys[a] = a; const k = d.keys && typeof d.keys === 'object' ? d.keys : {}; for (const a in ACTIONS) if (typeof k[a] === 'string' && !FIXED.test(k[a])) this.keys[a] = k[a]; const own = new Set(Object.keys(k).filter(a => ACTIONS[a]).map(a => this.keys[a])); /* keys added in a later version step aside for the player's own */ for (const a in ACTIONS) if (!(a in k) && own.has(a)) { this.keys[a] = 'KeyJKLOYI'.slice(3).split('').map(c => 'Key' + c).find(c => !Object.values(this.keys).includes(c)) || a; } if (new Set(Object.values(this.keys)).size < Object.keys(ACTIONS).length) for (const a in ACTIONS) this.keys[a] = a; this.index(); }
  index() { this.real = new Map(Object.entries(this.keys).map(([a, c]) => [c, a])); }
  save() { localStorage.setItem(KEY, JSON.stringify({ vol: this.vol, sens: this.sens, invert: this.invert, keys: this.keys })); }
  // real key -> the key the game knows; a default key that was given away does nothing
  game(c) { return this.real.get(c) || (ACTIONS[c] ? '' : c); }
  // returns false for keys that cannot be used; a key that is already taken swaps places
  bind(a, c) { if (!ACTIONS[a] || FIXED.test(c)) return false; const b = this.real.get(c); if (b) this.keys[b] = this.keys[a]; this.keys[a] = c; this.index(); this.save(); return true; }
  name(a) { return label(this.keys[a] || a); }
  text(t) { return t ? t.replace(/<k>([A-Z])<\/k>/g, (m, k) => ACTIONS['Key' + k] ? `<k>${this.name('Key' + k)}</k>` : m) : t; }

  // ----- menu -----
  menu(G) {
    this.G = G; const vol = $('#vol'), sens = $('#sens'), inv = $('#inv'), box = $('#keys'), note = $('#setnote'), show = () => { vol.value = this.vol * 100; sens.value = this.sens * 100; inv.checked = this.invert; $('#volv').textContent = Math.round(this.vol * 100) + '%'; $('#sensv').textContent = Math.round(this.sens * 100) + '%'; document.querySelectorAll('[data-keys]').forEach(e => { e.textContent = e.dataset.keys.replace(/\{(\w+)\}/g, (m, a) => this.name(a)); }); for (const b of box.querySelectorAll('button')) b.textContent = this.name(b.dataset.a); const A = G.audio; A.vol = this.vol; if (A.on && !A.muted) A.m.gain.value = A.vol; };
    const say = (t, bad) => { note.textContent = t; note.classList.toggle('bad', !!bad); }; vol.oninput = () => { this.vol = vol.value / 100; this.save(); show(); }; sens.oninput = () => { this.sens = sens.value / 100; this.save(); show(); }; inv.onchange = () => { this.invert = inv.checked; this.save(); };
    for (const a in ACTIONS) { const l = document.createElement('span'), b = document.createElement('button'); l.textContent = ACTIONS[a]; b.dataset.a = a; b.setAttribute('aria-label', 'Change key: ' + ACTIONS[a]); b.onclick = () => { stop(); wait = b; b.textContent = 'Press a key'; b.classList.add('sel'); say('Press the new key, or Escape to cancel.'); }; box.append(l, b); }
    let wait = null; const stop = () => { if (wait) wait.classList.remove('sel'); wait = null; show(); };
    addEventListener('keydown', e => { if (!wait) return; e.preventDefault(); e.stopImmediatePropagation(); const a = wait.dataset.a, old = this.real.get(e.code); if (e.code === 'Escape') say(''); else if (!this.bind(a, e.code)) return say('That key is used by the game or the browser. Try another one.', true); else say(old && old !== a ? `Swapped with "${ACTIONS[old]}".` : 'Saved.'); stop(); }, true);
    addEventListener('mousedown', e => { if (wait && e.target !== wait) { say(''); stop(); } }, true);
    $('#keyreset').onclick = () => { for (const a in ACTIONS) this.keys[a] = a; this.index(); this.save(); stop(); say('Keys are back to normal.'); };
    $('#saveout').onclick = () => { const a = document.createElement('a'), u = URL.createObjectURL(new Blob([this.exportSave()], { type: 'application/json' })); a.href = u; a.download = 'bay-city-save.json'; a.click(); setTimeout(() => URL.revokeObjectURL(u), 10000); say('Saved game downloaded.'); };
    $('#savein').onclick = () => $('#savefile').click(); $('#savefile').onchange = async e => { const f = e.target.files[0]; e.target.value = ''; if (!f) return; try { if (f.size > 1e5) throw 0; const d = this.readSave(await f.text()); if (!confirm(`Replace your current game with this one? It has $${d.money.toLocaleString('en-US')} and ${d.save.story} finished story chapters. Your current progress will be lost.`)) return say('Nothing was changed.'); this.writeSave(d); location.reload(); } catch { say('That file is not a Bay City saved game. Nothing was changed.', true); } };
    show();
  }

  // ----- saved games as files -----
  exportSave() { const G = this.G; return JSON.stringify({ game: 'bay-city', version: 1, money: Math.round(G.money), save: G.shop.d, done: G.missions.done }, null, 1); }
  // checks everything before anything is stored; throws when the file is not a saved game
  readSave(t) { const d = JSON.parse(t), obj = v => v && typeof v === 'object' && !Array.isArray(v); if (!obj(d) || d.game !== 'bay-city' || d.version !== 1 || !obj(d.save) || typeof d.money !== 'number') throw new Error('not a saved game'); const done = {}; for (const s of this.G.missions.starts) if (obj(d.done) && d.done[s.id]) done[s.id] = Math.round(clamp(+d.done[s.id], 0, 1e6, 0)); return { money: Math.round(clamp(d.money, 0, 1e9, 0)), save: this.G.shop.clean(d.save), done }; }
  writeSave(d) { localStorage.setItem('oc_save', JSON.stringify(d.save)); localStorage.setItem('oc_skin', d.save.skin); localStorage.setItem('oc_money', d.money); localStorage.setItem('oc_done', JSON.stringify(d.done)); }
}
