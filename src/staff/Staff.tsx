// The doors for a real hotel's team: sign in, accept an invitation, choose a hotel.
import type { ComponentChildren } from 'preact';
import { useEffect, useState } from 'preact/hooks';
import { Admin } from '../admin/Admin';
import { ticket } from '../arrive';
import { sceneAt } from '../data/scenes';
import { go, staff, store, useStore } from '../data/store';
import { minuteOf } from '../data/time';
import { type ApiError, ask, askOpenly, forgot, reset, session, signIn, signUp } from '../server/api';
import { hasServer, PRODUCT } from '../server/config';
import { starter, type StaffStore } from '../server/staff';
import { words } from '../server/words';
import { Dialogs } from '../ui/Dialogs';
import { Icon } from '../ui/Icon';

export const ROLE: Record<string, string> = { owner: 'the owner', head: 'Head office', manager: 'Hotel manager', desk: 'Front desk' };
const S = () => staff as StaffStore;

/** The bay at this hour, with a card on it. */
function Door({ children }: { children: ComponentChildren }) {
  return <main class="door" style={`background-image:url(./scenes/${sceneAt(minuteOf(new Date()))}.jpg)`}><div class="doorcard"><p class="product">{PRODUCT}</p>{children}</div></main>;
}
function Input({ id, label, ...p }: { id: string; label: string; type?: string; value: string; onInput: (v: string) => void; autocomplete?: string; minLength?: number; maxLength?: number; placeholder?: string; note?: string; autoFocus?: boolean }) {
  const { note, onInput, ...rest } = p;
  return <div class="field"><label for={id}>{label}</label><input id={id} name={id} required {...rest as any} onInput={(e: any) => onInput(e.currentTarget.value)} />{note ? <small>{note}</small> : null}</div>;
}
/** One form with one button, its error next to it, and no double sending. */
function Form({ go: act, yes, children }: { go: () => Promise<string | void>; yes: string; children: ComponentChildren }) {
  const [busy, setBusy] = useState(false), [err, setErr] = useState('');
  const submit = async (e: Event) => { e.preventDefault(); if (busy) return; setBusy(true); setErr(''); try { setErr(await act() || ''); } catch (x) { setErr(words(x)); } setBusy(false); };
  return <form onSubmit={submit}>{children}<p class="err" role="alert">{err}</p><button class="btn main wide" disabled={busy}>{busy ? 'One moment' : yes}</button></form>;
}
const Demo = () => <p class="alt">Only looking? <a href="#room-1">Try the demo hotel</a></p>;

let typed = ''; // the e-mail travels between signing in and asking for a link
function SignIn() {
  const [email, setEmail] = useState(typed), [pass, setPass] = useState('');
  return <Door><h1>Welcome back</h1><p class="lead">Sign in to look after your hotel’s TVs.</p>
    <Form yes="Sign in" go={async () => { await signIn(email, pass); await S().loadMe(); }}>
      <Input id="email" label="E-mail" type="email" value={email} onInput={setEmail} autocomplete="username" />
      <Input id="password" label="Password" type="password" value={pass} onInput={setPass} autocomplete="current-password" /></Form>
    <p class="alt"><a href="#forgot" onClick={() => { typed = email; }}>Forgot your password?</a></p>
    <p class="alt">New here? Your manager sends you an invitation link.</p><Demo /></Door>;
}

function Forgot() {
  const [email, setEmail] = useState(typed || session()?.email || ''), [sent, setSent] = useState(''), back = <p class="alt"><a href="#hotel">Back to sign in</a></p>;
  if (sent) return <Door key="sent"><h1>Check your e-mail</h1><p class="lead" role="status">If <b>{sent}</b> has an account, we sent it a link to choose a new password. It works once, for one hour.</p><p class="lead">Can’t find it? Look in spam.</p><button type="button" class="btn wide" onClick={() => setSent('')}>Send it again</button>{back}</Door>;
  return <Door key="ask"><h1>Forgot your password?</h1><p class="lead">We’ll e-mail you a link to choose a new one.</p>
    <Form yes="Send me the link" go={async () => { await forgot(email); typed = email.trim(); setSent(typed); }}><Input id="email" label="E-mail" type="email" value={email} onInput={setEmail} autocomplete="username" /></Form>{back}</Door>;
}

function Reset({ code }: { code?: string }) {
  const [pass, setPass] = useState(''), [ended, setEnded] = useState(!code && !ticket()), who = ticket()?.email;
  if (ended) return <Door><h1>This link has ended</h1><p class="lead">Each link works once, for one hour. Ask for a new one and open the latest e-mail.</p><a class="btn main wide" href="#forgot">Send a new link</a><p class="alt"><a href="#hotel">Back to sign in</a></p></Door>;
  return <Door><h1>Choose a new password</h1><p class="lead">{who ? <>For <b>{who}</b>. </> : null}Your other devices will be signed out.</p>
    <Form yes="Save and sign in" go={async () => {
      try { await reset(pass, code); } catch (e) { if ((e as ApiError).code === 'link_ended') { setEnded(true); return; } throw e; }
      typed = ''; await S().loadMe(); go('hotel'); }}>
      {who ? <input type="email" autocomplete="username" value={who} hidden readOnly /> : null}
      <Input id="password" label="New password" type="password" value={pass} onInput={setPass} autocomplete="new-password" minLength={10} note="At least 10 characters" /></Form></Door>;
}

function Join({ code }: { code: string }) {
  const s = useStore(), [info, setInfo] = useState<{ role: string; name: string; place: string } | null>(), [err, setErr] = useState(''), [tries, setTries] = useState(0);
  const [has, setHas] = useState(false), [name, setName] = useState(''), [email, setEmail] = useState(''), [pass, setPass] = useState('');
  useEffect(() => { setErr(''); askOpenly('invite_info', { p_code: code }).then(x => { setInfo(x); setName(n => n || x?.name || ''); }, e => setErr(words(e))); }, [code, tries]);
  const enter = async () => { await ask('join_team', { p_code: code }); await S().loadMe(); go('hotel'); };
  if (err) return <Door><h1>We couldn’t open your invitation</h1><p class="lead">{err}</p><button type="button" class="btn main wide" onClick={() => setTries(tries + 1)}>Try again</button></Door>;
  if (info === undefined) return <Door><p class="lead">Opening your invitation</p></Door>;
  if (!info) return <Door><h1>This invitation has ended</h1><p class="lead">Each link works once, for seven days. Ask the person who sent it for a new one.</p><a class="btn main wide" href="#hotel">Go to sign in</a><Demo /></Door>;
  const head = <><h1>{info.place ? `Join ${info.place}` : 'Set up your hotels'}</h1><p class="lead">You’re invited as {ROLE[info.role]}{info.role === 'owner' ? ' of this service' : ''}.</p></>;
  const me = session();
  if (me && staff?.signedIn) return <Door>{head}<Form yes="Accept the invitation" go={enter}><p class="lead">Signed in as <b>{me.email}</b></p></Form><p class="alt"><button type="button" class="link" onClick={() => void S().leave()}>Use another account</button></p></Door>;
  return <Door key={String(has) + s.connected}>{head}
    <Form yes={has ? 'Sign in and join' : 'Create my account'} go={async () => {
      if (has) await signIn(email, pass); else if (!await signUp(name, email, pass)) return 'Open the confirmation e-mail we sent you, then open this invitation again.';
      S().signedIn = true; await enter(); }}>
      {has ? null : <Input id="name" label="Your name" value={name} onInput={setName} autocomplete="name" maxLength={60} />}
      <Input id="email" label="E-mail" type="email" value={email} onInput={setEmail} autocomplete="username" />
      <Input id="password" label={has ? 'Password' : 'Choose a password'} type="password" value={pass} onInput={setPass} autocomplete={has ? 'current-password' : 'new-password'} minLength={has ? undefined : 10} note={has ? undefined : 'At least 10 characters'} /></Form>
    <p class="alt"><button type="button" class="link" onClick={() => setHas(!has)}>{has ? 'I’m new here' : 'I have an account'}</button></p></Door>;
}

function NewHotel({ chain, first }: { chain?: string; first?: boolean }) {
  const [group, setGroup] = useState(''), [name, setName] = useState('');
  return <Form yes={first ? 'Create it' : 'Add hotel'} go={async () => {
    const h = first ? await ask<string>('create_chain', { p_name: group, p_hotel: name, p_design: starter(name.trim()) }) : await ask<string>('add_hotel', { p_chain: chain, p_name: name, p_design: starter(name.trim()) });
    await S().loadMe(); go('hotel-' + h); }}>
    {first ? <Input id="group" label="Hotel group" value={group} onInput={setGroup} maxLength={60} placeholder="The company that owns the hotels" /> : null}
    <Input id="newhotel" label={first ? 'First hotel' : 'Hotel name'} value={name} onInput={setName} maxLength={32} note="You can change it later." /></Form>;
}

function Hotels() {
  const { me } = S(), [adding, setAdding] = useState('');
  if (!me) return null;
  const groups = [...new Map([...me.chains.map(c => [c.id, c.name] as const), ...me.hotels.map(h => [h.chain, h.chainName] as const)])];
  if (!groups.length && !me.owner) return <Door><h1>You’re signed in</h1><p class="lead">No hotel has added you yet. Open the invitation link your manager sent you.</p><button type="button" class="btn wide" onClick={() => void S().leave()}>Sign out</button></Door>;
  if (!groups.length) return <Door><h1>Name your first hotel</h1><p class="lead">It starts with a ready design. You change it in Admin.</p><NewHotel first /></Door>;
  return <main class="hotels"><h1>Your hotels</h1>
    {groups.map(([id, name]) => <section key={id}><div class="shead2"><h2>{name}</h2>{me.chains.some(c => c.id === id) && adding !== id ? <button type="button" class="btn" onClick={() => setAdding(id)}><Icon n="plus" w={2} />Add a hotel</button> : null}</div>
      {adding === id ? <div class="addbox"><NewHotel chain={id} /><button type="button" class="link" onClick={() => setAdding('')}>Cancel</button></div> : null}
      <ul class="hlist">{me.hotels.filter(h => h.chain === id).map(h => <li key={h.id}><a href={'#hotel-' + h.id}><b>{h.name}</b><span>{h.rooms} {h.rooms === 1 ? 'room' : 'rooms'}, {h.tvs} {h.tvs === 1 ? 'TV' : 'TVs'}</span>{h.waiting ? <em class="count" aria-label={`${h.waiting} waiting`}>{h.waiting}</em> : null}<Icon n="right" w={2} /></a></li>)}</ul></section>)}
    {me.owner ? <section><div class="shead2"><h2>Another hotel group</h2>{adding === 'new' ? null : <button type="button" class="btn" onClick={() => setAdding('new')}><Icon n="plus" w={2} />Add a group</button>}</div>{adding === 'new' ? <div class="addbox"><NewHotel first /><button type="button" class="link" onClick={() => setAdding('')}>Cancel</button></div> : <p class="hintp">Each group is separate. Its people never see another group’s hotels.</p>}</section> : null}
  </main>;
}

export function Staff() {
  const s = useStore(), me = S().me, [hash, setHash] = useState(location.hash);
  useEffect(() => { const f = () => { setHash(location.hash); scrollTo(0, 0); }; addEventListener('hashchange', f); void S().loadMe(); return () => removeEventListener('hashchange', f); }, []);
  const join = /^#join-([0-9a-f]+)/.exec(hash)?.[1], picked = /^#hotel-([0-9a-f-]{36})/.exec(hash)?.[1];
  const only = me && !me.owner && !me.chains.length && me.hotels.length === 1 ? me.hotels[0].id : '', id = join ? '' : picked || only;
  useEffect(() => { if (!me) return; if (id) S().openHotel(id); else if (S().hotel) { S().close(); void S().loadMe(); } }, [id, !!me]);
  const wrap = (x: ComponentChildren) => <>{x}<Dialogs /><div class={'toast' + (s.toast ? ' in' : '')} role="status">{s.toast?.text}</div></>;
  if (!hasServer) return wrap(<Door><h1>Almost there</h1><p class="lead">Sign-in for hotels isn’t open yet.</p><Demo /></Door>);
  if (join) return wrap(<Join code={join} />);
  if (/^#forgot\b/.test(hash)) return wrap(<Forgot />);
  if (/^#reset\b/.test(hash)) return wrap(<Reset code={/^#reset-([\w-]{10,})/.exec(hash)?.[1]} />);
  if (!S().signedIn) return wrap(<SignIn />);
  if (!me) return wrap(<Door>{S().problem ? <><h1>We can’t reach the server</h1><p class="lead">{S().problem}</p><button type="button" class="btn main wide" onClick={() => void S().loadMe()}>Try again</button></> : <p class="lead">Opening your hotels</p>}</Door>);
  const many = !only;
  return wrap(<>
    <header class="top"><nav aria-label="Hotel">{id && many ? <a href="#hotel" aria-label="All hotels" title="All hotels"><Icon n="left" w={2.2} /></a> : null}<strong>{id ? S().name : 'Hotels'}</strong></nav>
      <div class="right">{id ? <button type="button" class="ib" aria-label="How it works" title="How it works" onClick={() => store.open({ kind: 'help' })}><Icon n="info" w={1.8} /></button> : null}
        <button type="button" class="ib" aria-label="Your account" title="Your account" onClick={() => store.open({ kind: 'confirm', title: 'Your account', text: `You’re signed in as ${session()?.email}. Changes you haven’t published are lost when you sign out.`, yes: 'Sign out', act: () => { go('hotel'); void S().leave(); } })}><Icon n="people" w={1.8} /></button></div></header>
    {id && S().offline ? <p class="strip" role="status">No connection. You’re seeing the last known state.</p> : null}
    {!id ? <Hotels /> : S().ready ? <Admin key={id} /> : <main class="hotels"><p class="empty">{S().problem || 'Opening your hotel'}</p></main>}
  </>);
}
