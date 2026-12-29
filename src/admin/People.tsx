import { useEffect, useState } from 'preact/hooks';
import { staff, store } from '../data/store';
import { ask } from '../server/api';
import { words } from '../server/words';
import { ROLE } from '../staff/Staff';
import { Icon } from '../ui/Icon';
import { Choice, Field, IconBtn } from './ui';

interface Person { id: string; name: string; email: string; role: string; me: boolean; can: boolean }
type Role = 'desk' | 'manager' | 'head';
const CAN: Record<Role, string> = { desk: 'Sees guests and requests, sends messages and checks guests out. Can’t change the design.', manager: 'Changes everything in this hotel: design, rooms, TVs and people.', head: 'Manages every hotel of the group.' };

export function People() {
  const [list, setList] = useState<{ people: Person[]; invites: Person[] } | null>(null), [role, setRole] = useState<Role>('desk'), [name, setName] = useState(''), [link, setLink] = useState(''), [busy, setBusy] = useState(false), [err, setErr] = useState('');
  const hotel = staff!.hotel, load = () => ask('people', { p_hotel: hotel }).then(x => { setList(x); setErr(''); }, e => setErr(words(e)));
  useEffect(() => { void load(); }, []);
  const make = async (e: Event) => { e.preventDefault(); if (busy) return; setBusy(true); try { setLink(location.href.split('#')[0] + '#join-' + await ask('invite', { p_hotel: hotel, p_role: role, p_name: name })); await load(); } catch (x) { store.say(words(x)); } setBusy(false); };
  const remove = (p: Person, open: boolean) => store.open({ kind: 'confirm', title: open ? 'Cancel this invitation?' : `Remove ${p.name || p.email}?`, text: open ? 'The link stops working.' : 'They lose access at once, on every device.', yes: open ? 'Cancel invitation' : 'Remove', act: async () => { if (await staff!.run('remove_person', { p_id: p.id }, open ? 'Invitation cancelled' : 'Removed')) await load(); } });
  const copy = () => navigator.clipboard.writeText(link).then(() => store.say('Link copied'), () => (document.getElementById('invlink') as HTMLInputElement)?.select());
  return <><section><h2>Invite someone</h2>
    {link ? <><p class="hintp">Send this link to {name.trim() || 'them'}. It works once, for seven days, and you won’t see it again here.</p><input id="invlink" aria-label="Invitation link" readOnly value={link} onFocus={e => e.currentTarget.select()} />
      <div class="row2 after"><button type="button" class="btn main" onClick={copy}><Icon n="copy" w={1.8} />Copy link</button><button type="button" class="btn" onClick={() => { setLink(''); setName(''); }}>Invite someone else</button></div></>
      : <form onSubmit={make}><Field id="invname" label="Name" max={60} value={name} onInput={setName} />
        <Choice<Role> label="What they do" value={role} onPick={setRole} options={(['desk', 'manager', ...(store.level > 2 ? ['head'] : [])] as Role[]).map(r => [r, ROLE[r]])} /><p class="hintp">{CAN[role]}</p>
        <button class="btn main" disabled={busy}>Make the invitation link</button></form>}</section>
  <section><h2>People</h2>{err ? <p class="empty">{err}</p> : !list ? <p class="empty">Loading</p> : <ul class="opts reqs">{list.people.map(p => <li key={p.id}><div class="grow1"><b>{p.name || p.email}{p.me ? ' (you)' : ''}</b><span>{ROLE[p.role]}</span><small>{p.email}</small></div>{p.can ? <IconBtn n="trash" label={'Remove ' + (p.name || p.email)} onClick={() => remove(p, false)} /> : null}</li>)}
    {list.invites.map(p => <li key={p.id}><div class="grow1"><b>{p.name || 'Invitation'}</b><span>{ROLE[p.role]}</span><small>Hasn’t joined yet</small></div><IconBtn n="trash" label={'Cancel the invitation for ' + (p.name || 'this person')} onClick={() => remove(p, true)} /></li>)}</ul>}</section></>;
}
