import { OPTION_ICONS } from '../data/icons';
import { tr } from '../data/i18n';
import { newId } from '../data/sample';
import { store } from '../data/store';
import { fromHM, toHM } from '../data/time';
import type { Content, Lang } from '../data/types';
import type { Show } from '../tv/TV';
import { Icon } from '../ui/Icon';
import { Field, focusOn, Fold, IconBtn, inLang, LangBar, move, setText, Switch } from './ui';

export interface TabProps { c: Content; lang: Lang; setLang: (l: Lang) => void; setShow: (s: Show) => void; open: string; setOpen: (id: string) => void; /** Opens the list of ready pages. */ addPage: () => void; toPage: (id: string) => void }
export function Welcome({ c, lang, setLang, setShow, open, setOpen, addPage, toPage }: TabProps) {
  const e = (tag: string, f: (d: Content) => void) => store.edit(tag, f);
  const visible = c.options.filter(o => !o.hidden && c.pages.some(p => p.id === o.page));
  const addNotice = () => { const id = newId('n'); e('addn', d => { d.notices.push({ id, text: { en: '' }, from: 0, to: 0 }); }); setLang('en'); focusOn('nt-' + id); };
  return <>
    <section><LangBar lang={lang} setLang={setLang} /><h2>Welcome text</h2>
      <Switch id="autog" label="Greet by the time of day" note="Good morning, Good afternoon, Good evening" on={c.autoGreeting} onChange={v => e('ag', d => { d.autoGreeting = v; })} />
      {c.autoGreeting ? null : <Field id="greeting" label="Greeting" max={36} {...inLang(c.greeting, lang)} onInput={v => e('greeting' + lang, d => setText(d.greeting, lang, v))} note="The guest’s name goes under this." />}
      <Field id="message" label="Message" area max={160} {...inLang(c.message, lang)} onInput={v => e('message' + lang, d => setText(d.message, lang, v))} /></section>
    <section><div class="shead2"><h2>Today at the hotel</h2><button type="button" class="btn" disabled={c.notices.length >= 8} onClick={addNotice}><Icon n="plus" w={2} />Add</button></div>
      <p class="hintp">Each line shows only during its hours. The same time twice means all day.</p>
      {c.notices.length ? null : <p class="empty">Nothing planned. Add breakfast, live music or happy hour.</p>}
      <ul class="opts">{c.notices.map((t, x) => <li key={t.id} class="notice"><div class="grow one">
        <input id={'nt-' + t.id} aria-label="Notice" maxLength={56} {...inLang(t.text, lang, 'Tonight: live music at 21:00')} onInput={ev => { const v = ev.currentTarget.value; e('nt' + t.id + lang, d => setText(d.notices[x].text, lang, v)); }} />
        <div class="span"><input type="time" aria-label="From" value={toHM(t.from)} onChange={ev => { const v = fromHM(ev.currentTarget.value); e('nf' + t.id, d => { d.notices[x].from = v; }); }} /><span>to</span><input type="time" aria-label="Until" value={toHM(t.to)} onChange={ev => { const v = fromHM(ev.currentTarget.value); e('nu' + t.id, d => { d.notices[x].to = v; }); }} /></div></div>
        <IconBtn n="trash" label="Remove notice" onClick={() => { e('rn', d => { d.notices.splice(x, 1); }); store.say('Notice removed. Undo brings it back.'); }} /></li>)}</ul></section>
    <section><div class="shead2"><h2>Buttons</h2><button type="button" class="btn" disabled={c.options.length >= 8} onClick={addPage}><Icon n="plus" w={2} />Add button</button></div>
      <p class="hintp">Guests see them in this order. Press one to change it.</p>
      {c.options.length ? null : <p class="empty">No buttons yet. Guests will only see the welcome text.</p>}
      <ul class="folds">{c.options.map((o, x) => { const name = tr(o.label, lang), id = 'opt-' + o.id, page = c.pages.find(p => p.id === o.page); return <Fold key={o.id} id={id} cls={o.hidden ? 'hid' : ''} lead={<Icon n={o.icon} />} title={name || 'No name'} sub={o.hidden ? 'Hidden from guests' : page ? tr(o.hint, lang) : 'Hidden until you choose a page'} open={open === id} onOpen={v => { setOpen(v ? id : ''); if (v) setShow({ i: Math.max(0, visible.indexOf(o)) }); }}>
        <div class="two"><Field id={id} label="Name" max={16} {...inLang(o.label, lang)} onInput={v => e('l' + o.id + lang, d => setText(d.options[x].label, lang, v))} />
          <Field id={'hint-' + o.id} label="Small text" max={40} {...inLang(o.hint, lang)} onInput={v => e('h' + o.id + lang, d => setText(d.options[x].hint, lang, v))} /></div>
        <div class="field"><span class="lab">Icon</span><div class="icons" role="group" aria-label="Icon">{OPTION_ICONS.map(([k, t]) => <button type="button" key={k} class={k === o.icon ? 'on' : ''} aria-pressed={k === o.icon} aria-label={t} title={t} onClick={() => e('ic', d => { d.options[x].icon = k; })}><Icon n={k} /></button>)}</div></div>
        <div class="field"><label for={'pg-' + o.id}>Opens the page</label><select id={'pg-' + o.id} value={o.page} onChange={ev => { const v = ev.currentTarget.value; e('p', d => { d.options[x].page = v; }); }}>
          {page ? null : <option value={o.page}>Choose a page</option>}{c.pages.map(p => <option key={p.id} value={p.id}>{p.title.en}</option>)}</select></div>
        <div class="acts2">{page ? <button type="button" class="btn" onClick={() => toPage(page.id)}>Edit what it opens</button> : null}<i />
          <IconBtn n="up" label={`Move ${name} earlier`} disabled={!x} onClick={() => e('mv', d => move(d.options, x, -1))} />
          <IconBtn n="down" label={`Move ${name} later`} disabled={x === c.options.length - 1} onClick={() => e('mv', d => move(d.options, x, 1))} />
          <IconBtn n={o.hidden ? 'eyeoff' : 'eye'} label={(o.hidden ? 'Show ' : 'Hide ') + name} onClick={() => e('hd', d => { d.options[x].hidden = !o.hidden; })} />
          <IconBtn n="trash" label={'Remove ' + name} onClick={() => { e('rm', d => { d.options.splice(x, 1); }); store.say('Button removed. Undo brings it back.'); }} /></div></Fold>; })}</ul></section>
  </>;
}
