import { tr } from '../data/i18n';
import { newId } from '../data/sample';
import { store } from '../data/store';
import type { Content, PageKind, Qr } from '../data/types';
import { Icon } from '../ui/Icon';
import { QrCode } from '../ui/Qr';
import { Field, focusOn, IconBtn, inLang, LangBar, move, setText } from './ui';
import type { TabProps } from './Welcome';

export function Pages({ c, lang, setLang, setShow, pid, setPid }: TabProps & { pid: string; setPid: (id: string) => void }) {
  const e = (tag: string, f: (d: Content) => void) => store.edit(tag, f);
  const x = Math.max(0, c.pages.findIndex(p => p.id === pid)), p = c.pages[x];
  const add = () => { const id = newId('p'); e('addp', d => { d.pages.push({ id, kind: 'info', title: { en: 'New page' }, intro: { en: '' }, items: [{ id: newId('i'), title: { en: 'First item' }, value: { en: '' }, text: { en: '' } }] }); }); setLang('en'); setPid(id); setShow({ page: id, k: 0 }); focusOn('ptitle'); };
  const del = () => {
    const used = c.options.filter(o => o.page === p.id);
    store.open({ kind: 'confirm', title: `Delete “${p.title.en}”?`, yes: 'Delete page',
      text: used.length ? `The button “${used.map(o => o.label.en).join('”, “')}” opens this page. It will stay hidden on the TVs until you choose another page for it.` : 'No button opens this page, so nothing changes on the welcome screen.',
      act: () => { e('delp', d => { d.pages.splice(x, 1); }); const nx = store.content.pages[0]?.id; setPid(nx || ''); setShow(nx ? { page: nx, k: 0 } : { i: 0 }); } });
  };
  const chips = <div class="chips" role="group" aria-label="Pages">{c.pages.map(q => <button type="button" key={q.id} class={q.id === p?.id ? 'on' : ''} aria-pressed={q.id === p?.id} onClick={() => { setPid(q.id); setShow({ page: q.id, k: 0 }); }}>{tr(q.title, lang) || 'Untitled'}</button>)}<button type="button" class="add" onClick={add}><Icon n="plus" w={2} />Add page</button></div>;
  if (!p) return <section>{chips}<p class="empty">There are no pages. Add one so your buttons have somewhere to go.</p></section>;
  const addItem = () => { const id = newId('i'); e('addi', d => { d.pages[x].items.push({ id, title: { en: 'New item' }, value: { en: '' }, text: { en: '' } }); }); setLang('en'); setShow({ page: p.id, k: p.items.length }); focusOn('item-' + id); };
  const setQr = (k: number, tag: string, q?: Qr) => e('qr' + tag + p.items[k].id, d => { if (q) d.pages[x].items[k].qr = q; else delete d.pages[x].items[k].qr; });
  const asks = p.kind === 'requests';
  return <><section>{chips}<LangBar lang={lang} setLang={setLang} />
    <div class="two"><Field key={p.id + 't'} id="ptitle" label="Page title" max={24} {...inLang(p.title, lang)} onInput={v => e('pt' + p.id + lang, d => setText(d.pages[x].title, lang, v))} />
      <div class="field"><label for="pkind">What it does</label><select id="pkind" value={p.kind} onChange={ev => { const v = ev.currentTarget.value as PageKind; e('pk', d => { d.pages[x].kind = v; }); }}><option value="info">Gives information</option><option value="requests">Lets guests ask reception</option><option value="apps">Opens apps</option></select></div></div>
    <Field key={p.id + 'i'} id="pintro" label="Short intro" max={70} {...inLang(p.intro, lang)} onInput={v => e('pi' + p.id + lang, d => setText(d.pages[x].intro, lang, v))} /></section>
  <section><div class="shead2"><h2>{asks ? 'What guests can ask for' : 'Items'}</h2><button type="button" class="btn" disabled={p.items.length >= 12} onClick={addItem}><Icon n="plus" w={2} />Add item</button></div>
    {p.items.length ? null : <p class="empty">This page is empty. Add an item such as opening hours or a password.</p>}
    <ul class="opts">{p.items.map((t, k) => { const name = tr(t.title, lang), q = t.qr; return <li key={t.id} onFocusCapture={() => setShow({ page: p.id, k })}><div class="grow">
      <input id={'item-' + t.id} aria-label="Item name" maxLength={28} {...inLang(t.title, lang)} onInput={ev => { const v = ev.currentTarget.value; e('it' + t.id + lang, d => setText(d.pages[x].items[k].title, lang, v)); }} />
      <input id={'val-' + t.id} aria-label="Large text" maxLength={28} {...inLang(t.value, lang, asks ? 'Large text, such as 10 minutes' : 'Large text, such as 07:00 to 10:30')} onInput={ev => { const v = ev.currentTarget.value; e('iv' + t.id + lang, d => setText(d.pages[x].items[k].value, lang, v)); }} />
      <textarea id={'txt-' + t.id} aria-label="Details" rows={2} maxLength={150} {...inLang(t.text, lang, 'Details')} onInput={ev => { const v = ev.currentTarget.value; e('ix' + t.id + lang, d => setText(d.pages[x].items[k].text, lang, v)); }} />
      {p.kind === 'info' ? <div class="qrow"><label class="opens">QR code <select value={q?.kind || ''} onChange={ev => { const v = ev.currentTarget.value; setQr(k, 'k', v === 'wifi' ? { kind: 'wifi', ssid: '', pass: '' } : v === 'link' ? { kind: 'link', url: 'https://' } : undefined); }}><option value="">None</option><option value="wifi">Joins the Wi-Fi</option><option value="link">Opens a link</option></select></label>
        {q ? <div class="qrset"><QrCode qr={q} />{q.kind === 'wifi' ? <div><input aria-label="Network name" placeholder="Network name" maxLength={32} value={q.ssid} onInput={ev => setQr(k, 's', { ...q, ssid: ev.currentTarget.value })} /><input aria-label="Wi-Fi password" placeholder="Password, or empty if open" maxLength={63} value={q.pass} onInput={ev => setQr(k, 'p', { ...q, pass: ev.currentTarget.value })} /></div>
          : <div><input aria-label="Link" type="url" placeholder="https://" maxLength={300} value={q.url} onInput={ev => setQr(k, 'u', { kind: 'link', url: ev.currentTarget.value })} /></div>}</div> : null}</div> : null}</div>
      <div class="tools"><IconBtn n="up" label={`Move ${name} up`} disabled={!k} onClick={() => { e('mi', d => move(d.pages[x].items, k, -1)); setShow({ page: p.id, k: k - 1 }); }} />
        <IconBtn n="down" label={`Move ${name} down`} disabled={k === p.items.length - 1} onClick={() => { e('mi', d => move(d.pages[x].items, k, 1)); setShow({ page: p.id, k: k + 1 }); }} />
        <IconBtn n="trash" label={'Remove ' + name} onClick={() => { e('ri', d => { d.pages[x].items.splice(k, 1); }); store.say('Item removed. Undo brings it back.'); }} /></div></li>; })}</ul>
    <button type="button" class="link danger" onClick={del}>Delete this page</button></section></>;
}
