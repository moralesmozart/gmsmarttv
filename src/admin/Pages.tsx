import { tr } from '../data/i18n';
import { factsOf, withPictures } from '../data/places';
import { newId } from '../data/sample';
import { store } from '../data/store';
import { minuteOf } from '../data/time';
import { say } from '../data/i18n';
import type { Content, Item, PageKind, Qr } from '../data/types';
import { shotOf, statusOf } from '../tv/Place';
import { Icon } from '../ui/Icon';
import { QrCode } from '../ui/Qr';
import { couldHavePictures } from './Ready';
import { Field, focusOn, Fold, IconBtn, inLang, LangBar, More, move, PicPick, setText, Switch } from './ui';
import type { TabProps } from './Welcome';

const KINDS: [PageKind, string][] = [['places', 'Shows places, with pictures'], ['info', 'Gives information'], ['requests', 'Lets guests ask reception'], ['apps', 'Opens apps']];
/** Reads the hours back to the person, exactly as the TV will say them. */
const heard = (t: Item) => { const f = factsOf(t), s = statusOf(f, minuteOf(new Date()), (k, x) => say('en', k, x), ''); return s.text ? `The TV now says “${s.text}”.` : 'Write hours, such as 07:00 to 10:30, or a distance, such as 8 min walk. The TV then says if it is open, or how far it is.'; };

export function Pages({ c, lang, setLang, setShow, pid, setPid, open, setOpen, addPage }: TabProps & { pid: string; setPid: (id: string) => void }) {
  const e = (tag: string, f: (d: Content) => void) => store.edit(tag, f);
  const x = Math.max(0, c.pages.findIndex(p => p.id === pid)), p = c.pages[x];
  const del = () => {
    const used = c.options.filter(o => o.page === p.id);
    store.open({ kind: 'confirm', title: `Delete “${p.title.en}”?`, yes: 'Delete page',
      text: used.length ? `The button “${used.map(o => o.label.en).join('”, “')}” goes away with it. Undo brings both back until you publish.` : 'No button opens this page, so nothing changes on the welcome screen.',
      act: () => { e('delp', d => { d.pages.splice(x, 1); d.options = d.options.filter(o => o.page !== p.id); }); const nx = store.content.pages[0]?.id; setPid(nx || ''); setShow(nx ? { page: nx, k: 0 } : { i: 0 }); } });
  };
  const chips = <div class="chips" role="group" aria-label="Pages">{c.pages.map(q => <button type="button" key={q.id} class={q.id === p?.id ? 'on' : ''} aria-pressed={q.id === p?.id} onClick={() => { setPid(q.id); setShow({ page: q.id, k: 0 }); setOpen(''); }}>{tr(q.title, lang) || 'Untitled'}</button>)}<button type="button" class="add" onClick={addPage}><Icon n="plus" w={2} />Add page</button></div>;
  if (!p) return <section>{chips}<p class="empty">There are no pages. Add one so your buttons have somewhere to go.</p></section>;
  const asks = p.kind === 'requests', places = p.kind === 'places', noButton = !c.options.some(o => o.page === p.id);
  const show = (id: string, k: number) => { setOpen(id); setShow({ page: p.id, k }); };
  const addItem = () => { const id = newId('i'); e('addi', d => { d.pages[x].items.push({ id, title: { en: places ? 'New place' : 'New item' }, value: { en: '' }, text: { en: '' } }); }); setLang('en'); show('item-' + id, p.items.length); focusOn('item-' + id); };
  const setQr = (k: number, tag: string, q?: Qr) => e('qr' + tag + p.items[k].id, d => { if (q) d.pages[x].items[k].qr = q; else delete d.pages[x].items[k].qr; });
  const pictures = () => { e('pk', d => withPictures(d.pages[x])); setShow({ page: p.id, k: 0 }); };
  return <><section>{chips}
    {couldHavePictures(p) ? <div class="offer"><p><b>This page can have pictures.</b> Each place fills the screen, and the TV says if it is open. Your words stay the same.</p><button type="button" class="btn main" onClick={pictures}><Icon n="photo" w={1.8} />Show it with pictures</button></div> : null}
    {noButton ? <div class="offer"><p><b>Guests can’t open this page yet.</b> It needs a button on the welcome screen.</p><button type="button" class="btn" disabled={c.options.length >= 8} onClick={() => { e('addb', d => { d.options.push({ id: newId('o'), icon: 'sun', label: { ...p.title, en: p.title.en.slice(0, 16) }, hint: { en: '' }, page: p.id }); }); store.say('Added to the end of the welcome screen'); }}><Icon n="plus" w={2} />Add a button</button></div> : null}
    <LangBar lang={lang} setLang={setLang} />
    <div class="two"><Field key={p.id + 't'} id="ptitle" label="Page title" max={24} {...inLang(p.title, lang)} onInput={v => e('pt' + p.id + lang, d => setText(d.pages[x].title, lang, v))} />
      <Field key={p.id + 'i'} id="pintro" label="Short intro" max={70} {...inLang(p.intro, lang)} onInput={v => e('pi' + p.id + lang, d => setText(d.pages[x].intro, lang, v))} /></div></section>
  <section><div class="shead2"><h2>{asks ? 'What guests can ask for' : places ? 'Places' : 'Items'}</h2><button type="button" class="btn" disabled={p.items.length >= 12} onClick={addItem}><Icon n="plus" w={2} />{places ? 'Add place' : 'Add item'}</button></div>
    {p.items.length ? null : <p class="empty">This page is empty. {places ? 'Add the restaurant, the pool or a place nearby.' : 'Add an item such as opening hours or a password.'}</p>}
    <ul class="folds">{p.items.map((t, k) => { const name = tr(t.title, lang), q = t.qr, id = 'item-' + t.id, pic = places ? shotOf(t) : ''; return <Fold key={t.id} id={id} lead={places ? pic ? <img src={pic} alt="" loading="lazy" /> : <Icon n="photo" /> : undefined} title={name || 'No name'} sub={tr(t.value, lang)} open={open === id} onOpen={v => v ? show(id, k) : setOpen('')}>
      {places ? <PicPick id={'pic-' + t.id} value={t.pic || ''} onPick={v => e('pic' + t.id, d => { const i = d.pages[x].items[k]; if (v) i.pic = v; else delete i.pic; })} /> : null}
      <Field id={id} label="Name" max={28} {...inLang(t.title, lang)} onInput={v => e('it' + t.id + lang, d => setText(d.pages[x].items[k].title, lang, v))} />
      <Field id={'val-' + t.id} label={places ? 'Opening hours or distance' : asks ? 'How long it takes' : 'Large text'} max={28} {...inLang(t.value, lang, asks ? '10 minutes' : '07:00 to 10:30')} note={places ? heard(t) : undefined} onInput={v => e('iv' + t.id + lang, d => setText(d.pages[x].items[k].value, lang, v))} />
      <Field id={'txt-' + t.id} label="Details" area max={150} {...inLang(t.text, lang, places ? 'Where it is, and what makes it special' : 'Details')} onInput={v => e('ix' + t.id + lang, d => setText(d.pages[x].items[k].text, lang, v))} />
      {places ? <Switch id={'book-' + t.id} label="Guests can ask to book it" note="They press OK. It appears at the front desk, and you call the room to agree the time." on={!!t.book} onChange={v => e('bk' + t.id, d => { const i = d.pages[x].items[k]; if (v) i.book = true; else delete i.book; })} /> : null}
      {p.kind === 'info' || places ? <div class="qrow"><label class="opens">QR code <select value={q?.kind || ''} onChange={ev => { const v = ev.currentTarget.value; setQr(k, 'k', v === 'wifi' ? { kind: 'wifi', ssid: '', pass: '' } : v === 'link' ? { kind: 'link', url: 'https://' } : undefined); }}><option value="">None</option><option value="wifi">Joins the Wi-Fi</option><option value="link">Opens a link, such as a menu or a map</option></select></label>
        {q ? <div class="qrset"><QrCode qr={q} />{q.kind === 'wifi' ? <div><input aria-label="Network name" placeholder="Network name" maxLength={32} value={q.ssid} onInput={ev => setQr(k, 's', { ...q, ssid: ev.currentTarget.value })} /><input aria-label="Wi-Fi password" placeholder="Password, or empty if open" maxLength={63} value={q.pass} onInput={ev => setQr(k, 'p', { ...q, pass: ev.currentTarget.value })} /></div>
          : <div><input aria-label="Link" type="url" placeholder="https://" maxLength={300} value={q.url} onInput={ev => setQr(k, 'u', { kind: 'link', url: ev.currentTarget.value })} /></div>}</div> : null}</div> : null}
      <div class="acts2"><i /><IconBtn n="up" label={`Move ${name} up`} disabled={!k} onClick={() => { e('mi', d => move(d.pages[x].items, k, -1)); setShow({ page: p.id, k: k - 1 }); }} />
        <IconBtn n="down" label={`Move ${name} down`} disabled={k === p.items.length - 1} onClick={() => { e('mi', d => move(d.pages[x].items, k, 1)); setShow({ page: p.id, k: k + 1 }); }} />
        <IconBtn n="trash" label={'Remove ' + name} onClick={() => { e('ri', d => { d.pages[x].items.splice(k, 1); }); store.say('Removed. Undo brings it back.'); }} /></div></Fold>; })}</ul>
    <More label="More about this page"><div class="field"><label for="pkind">What it does</label><select id="pkind" value={p.kind} onChange={ev => { const v = ev.currentTarget.value as PageKind; if (v === 'places') pictures(); else e('pk', d => { d.pages[x].kind = v; }); }}>{KINDS.map(([k, t]) => <option key={k} value={k}>{t}</option>)}</select></div>
      <button type="button" class="link danger" onClick={del}>Delete this page</button></More></section></>;
}
