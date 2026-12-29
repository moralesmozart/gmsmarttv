import { OPTION_ICONS } from '../data/icons';
import { tr } from '../data/i18n';
import { photoUrl } from '../data/media';
import { newId } from '../data/sample';
import { store } from '../data/store';
import { fromHM, toHM } from '../data/time';
import type { Content, Lang } from '../data/types';
import type { Show } from '../tv/TV';
import { Icon } from '../ui/Icon';
import { Field, focusOn, IconBtn, inLang, LangBar, move, ScenePick, setText, Switch, useUpload } from './ui';

export interface TabProps { c: Content; lang: Lang; setLang: (l: Lang) => void; setShow: (s: Show) => void }
export function Welcome({ c, lang, setLang, setShow }: TabProps) {
  const e = (tag: string, f: (d: Content) => void) => store.edit(tag, f);
  const visible = c.options.filter(o => !o.hidden && c.pages.some(p => p.id === o.page));
  const add = () => { const id = newId('o'); e('add', d => { d.options.push({ id, icon: 'bell', label: { en: 'New button' }, hint: { en: 'Short description' }, page: d.pages[0]?.id || '' }); }); setLang('en'); setShow({ i: 99 }); focusOn('opt-' + id); };
  const addNotice = () => { const id = newId('n'); e('addn', d => { d.notices.push({ id, text: { en: '' }, from: 0, to: 0 }); }); setLang('en'); focusOn('nt-' + id); };
  const logo = useUpload('logo', v => e('logo', d => { d.logo = v; })), logoSrc = c.logo && photoUrl(c.logo);
  return <>
    <section><h2>Background</h2><ScenePick id="up-hotel" value={c.scene} onPick={v => e('scene', d => { d.scene = v; })} /></section>
    <section><h2>Hotel</h2><div class="two">
      <Field id="hotel" label="Hotel name" max={32} value={c.hotel} onInput={v => e('hotel', d => { d.hotel = v; })} />
      <div class="field"><span class="lab">Logo</span><div class="logo">{logoSrc ? <img src={logoSrc} alt="Your logo" /> : null}<button type="button" class="btn" disabled={logo.busy} onClick={logo.open}>{c.logo ? 'Change' : 'Add a logo'}</button>{c.logo ? <IconBtn n="trash" label="Remove logo" onClick={() => e('logo', d => { d.logo = ''; })} /> : null}{logo.field('up-logo')}</div><small>Shown instead of the name. A light logo works best.</small></div></div></section>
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
    <section><div class="shead2"><h2>Buttons</h2><button type="button" class="btn" disabled={c.options.length >= 8} onClick={add}><Icon n="plus" w={2} />Add button</button></div>
      {c.options.length ? null : <p class="empty">No buttons yet. Guests will only see the welcome text.</p>}
      <ul class="opts">{c.options.map((o, x) => { const name = tr(o.label, lang); return <li key={o.id} class={o.hidden ? 'hid' : ''} onFocusCapture={() => setShow({ i: Math.max(0, visible.indexOf(o)) })}>
        <div class="icpick"><Icon n={o.icon} /><select aria-label={'Icon for ' + name} value={o.icon} onChange={ev => { const v = ev.currentTarget.value; e('ic', d => { d.options[x].icon = v; }); }}>{OPTION_ICONS.map(([k, t]) => <option key={k} value={k}>{t}</option>)}</select></div>
        <div class="grow">
          <input id={'opt-' + o.id} aria-label="Button name" maxLength={16} {...inLang(o.label, lang)} onInput={ev => { const v = ev.currentTarget.value; e('l' + o.id + lang, d => setText(d.options[x].label, lang, v)); }} />
          <input id={'hint-' + o.id} aria-label="Button description" maxLength={40} {...inLang(o.hint, lang)} onInput={ev => { const v = ev.currentTarget.value; e('h' + o.id + lang, d => setText(d.options[x].hint, lang, v)); }} />
          <label class="opens">Opens <select value={o.page} onChange={ev => { const v = ev.currentTarget.value; e('p', d => { d.options[x].page = v; }); }}>
            {c.pages.some(p => p.id === o.page) ? null : <option value={o.page}>Choose a page</option>}{c.pages.map(p => <option key={p.id} value={p.id}>{p.title.en}</option>)}</select></label></div>
        <div class="tools"><IconBtn n="up" label={`Move ${name} earlier`} disabled={!x} onClick={() => e('mv', d => move(d.options, x, -1))} />
          <IconBtn n="down" label={`Move ${name} later`} disabled={x === c.options.length - 1} onClick={() => e('mv', d => move(d.options, x, 1))} />
          <IconBtn n={o.hidden ? 'eyeoff' : 'eye'} label={(o.hidden ? 'Show ' : 'Hide ') + name} onClick={() => e('hd', d => { d.options[x].hidden = !o.hidden; })} />
          <IconBtn n="trash" label={'Remove ' + name} onClick={() => { e('rm', d => { d.options.splice(x, 1); }); store.say('Button removed. Undo brings it back.'); }} /></div></li>; })}</ul></section>
  </>;
}
