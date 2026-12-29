// Runs against a real local Supabase. These are the promises made to hotels, checked from the outside like an attacker would.
import { execFileSync } from 'node:child_process';
import { randomUUID } from 'node:crypto';
import { beforeAll, describe, expect, it } from 'vitest';
import { sampleContent } from '../../src/data/sample';

const URL_ = process.env.SERVER_URL || 'http://127.0.0.1:54321', KEY = process.env.SERVER_KEY!, DB = process.env.SERVER_DB || 'postgresql://postgres:postgres@127.0.0.1:54322/postgres';
export const sql = (q: string) => execFileSync('psql', [DB, '-qtAc', q]).toString().trim();
const { rooms: _, rev: __, ...design } = sampleContent();
const uid = () => randomUUID().slice(0, 8), secret = () => randomUUID() + randomUUID();

async function call(path: string, body: unknown, token?: string) {
  const r = await fetch(URL_ + path, { method: 'POST', headers: { 'content-type': 'application/json', apikey: KEY, ...(token ? { authorization: 'Bearer ' + token } : {}) }, body: JSON.stringify(body) });
  const t = await r.text(); let data: any = null; try { data = JSON.parse(t); } catch {} return { ok: r.ok, status: r.status, data };
}
type Who = { token?: string; email?: string };
const rpc = async (who: Who, fn: string, args: object = {}) => { const r = await call('/rest/v1/rpc/' + fn, args, who.token); if (!r.ok) throw new Error(r.data?.message || String(r.status)); return r.data; };
const person = async (name: string): Promise<Who> => { const email = `${name}-${uid()}@example.com`, r = await call('/auth/v1/signup', { email, password: 'correct horse 9', data: { name } }); expect(r.ok, JSON.stringify(r.data)).toBe(true); return { token: r.data.access_token, email }; };
const nobody: Who = {};
const no = (p: Promise<unknown>) => expect(p).rejects.toThrow(/not_allowed|permission denied/);

let owner: Who, headA: Who, managerA: Who, deskA: Who, headB: Who, stranger: Who, A: string, A2: string, B: string;
const tv = async (hotel: string, by: Who, n = 1) => { const s = secret(), h = await rpc(nobody, 'tv_hello', { p_secret: s }); expect(await rpc(by, 'pair_tv', { p_hotel: hotel, p_n: n, p_code: h.code.slice(0, 3) + ' ' + h.code.slice(3).toLowerCase() })).toBe(true); return s; };
const join = async (by: Who, hotel: string, role: string, name: string) => { const p = await person(name); await rpc(p, 'join_team', { p_code: await rpc(by, 'invite', { p_hotel: hotel, p_role: role, p_name: name }) }); return p; };
const guest = { guest: 'Test Guest', until: '2099-01-02', message: 'Hello', lang: 'pt', occasion: 'birthday', label: 'Room 1', scene: '' };

beforeAll(async () => {
  owner = await person('owner'); stranger = await person('stranger');
  await rpc(owner, 'join_team', { p_code: sql("select tvapp.first_link('')").split('join-')[1] });
  A = await rpc(owner, 'create_chain', { p_name: 'Chain A', p_hotel: 'Hotel A', p_design: design });
  headA = await join(owner, A, 'head', 'headA'); managerA = await join(headA, A, 'manager', 'managerA'); deskA = await join(managerA, A, 'desk', 'deskA');
  const chain = (await rpc(headA, 'me')).chains[0].id; A2 = await rpc(headA, 'add_hotel', { p_chain: chain, p_name: 'Hotel A2', p_design: design });
  const other = await person('otherOwner'); await rpc(other, 'join_team', { p_code: sql("select tvapp.first_link('')").split('join-')[1] });
  B = await rpc(other, 'create_chain', { p_name: 'Chain B', p_hotel: 'Hotel B', p_design: design }); headB = other;
});

describe('nothing is open', () => {
  it('keeps every table out of reach', async () => {
    for (const t of ['hotels', 'rooms', 'members', 'tvs', 'invites']) for (const schema of ['public', 'tvapp']) for (const token of [undefined, headA.token]) {
      const r = await fetch(`${URL_}/rest/v1/${t}?select=*`, { headers: { apikey: KEY, 'accept-profile': schema, ...(token ? { authorization: 'Bearer ' + token } : {}) } }); expect(r.ok, schema + '.' + t).toBe(false);
    }
    expect(sql("select count(*) from pg_tables where schemaname='tvapp' and not rowsecurity")).toBe('0');
  });
  it('lets a visitor call only the TV and invitation functions', () => {
    const open = (role: string) => sql(`select string_agg(proname, ',' order by proname) from pg_proc where pronamespace='public'::regnamespace and prosecdef and has_function_privilege('${role}', oid, 'execute')`);
    expect(open('anon')).toBe('invite_info,tv_do,tv_hello,tv_photo,tv_sync');
    expect(sql("select count(*) from pg_proc p where pronamespace='tvapp'::regnamespace and (has_function_privilege('anon', oid, 'execute') or has_function_privilege('authenticated', oid, 'execute'))")).toBe('0');
  });
  it('gives a person without an invitation nothing', async () => {
    expect(await rpc(stranger, 'me')).toEqual({ owner: false, chains: [], hotels: [] });
    await no(rpc(stranger, 'hotel_load', { p_hotel: A })); await no(rpc(stranger, 'create_chain', { p_name: 'x', p_hotel: 'x', p_design: design })); await no(rpc(nobody, 'hotel_load', { p_hotel: A }));
  });
});

describe('hotels are separate', () => {
  it('refuses every staff function on another hotel', async () => {
    const calls = (h: string): [string, object][] => [['hotel_load', { p_hotel: h }], ['publish_design', { p_hotel: h, p_base: 1, p_design: design }], ['save_room', { p_hotel: h, p_n: 1, p_stay: 1, p_room: guest }], ['add_rooms', { p_hotel: h, p_labels: ['x'] }],
      ['remove_room', { p_hotel: h, p_n: 1 }], ['checkout', { p_hotel: h, p_n: 1 }], ['set_request', { p_hotel: h, p_id: randomUUID(), p_state: 'done' }], ['send_note', { p_hotel: h, p_rooms: [1], p_text: 'x' }], ['pair_tv', { p_hotel: h, p_n: 1, p_code: 'AAAAAA' }],
      ['unpair_tv', { p_hotel: h, p_n: 1 }], ['put_photo', { p_hotel: h, p_id: 'abcd', p_data: 'data:image/png;base64,AA==' }], ['get_photo', { p_hotel: h, p_id: 'abcd' }], ['people', { p_hotel: h }], ['invite', { p_hotel: h, p_role: 'desk', p_name: '' }], ['remove_person', { p_hotel: h, p_id: randomUUID() }]];
    for (const [who, h] of [[headA, B], [managerA, B], [deskA, B], [headB, A], [managerA, A2], [deskA, A2]] as [Who, string][]) for (const [fn, args] of calls(h)) await no(rpc(who, fn, args));
  });
  it('can’t touch another hotel’s request or person through its own hotel', async () => {
    const s = await tv(B, headB), id = randomUUID(), stay = (await rpc(nobody, 'tv_sync', { p_secret: s })).room.stay;
    await rpc(nobody, 'tv_do', { p_secret: s, p_what: 'request', p_data: { id, item: 'p/i', title: 'Towels' }, p_stay: stay });
    await expect(rpc(headA, 'set_request', { p_hotel: A, p_id: id, p_state: 'done' })).rejects.toThrow('gone');
    const b = (await rpc(headB, 'people', { p_hotel: B })).people[0].id; await rpc(headA, 'remove_person', { p_hotel: A, p_id: b }); expect((await rpc(headB, 'people', { p_hotel: B })).people).toHaveLength(1);
    expect((await rpc(headB, 'hotel_load', { p_hotel: B })).requests).toHaveLength(1);
  });
  it('shows each person only their own hotels', async () => {
    expect((await rpc(headA, 'me')).hotels.map((h: any) => h.name)).toEqual(['Hotel A', 'Hotel A2']);
    for (const p of [managerA, deskA]) expect((await rpc(p, 'me')).hotels.map((h: any) => h.id)).toEqual([A]);
  });
});

describe('roles', () => {
  it('keeps the front desk to guests and requests', async () => {
    for (const [fn, a] of [['publish_design', { p_base: 1, p_design: design }], ['add_rooms', { p_labels: ['x'] }], ['remove_room', { p_n: 1 }], ['pair_tv', { p_n: 1, p_code: 'AAAAAA' }], ['unpair_tv', { p_n: 1 }], ['people', {}], ['invite', { p_role: 'desk', p_name: '' }], ['put_photo', { p_id: 'abcd', p_data: 'x' }]] as [string, object][]) await no(rpc(deskA, fn, { p_hotel: A, ...a }));
    expect(await rpc(deskA, 'save_room', { p_hotel: A, p_n: 1, p_stay: 1, p_room: { ...guest, label: 'Hacked', scene: 'warm-dunes' } })).toBe(true);
    const r = (await rpc(deskA, 'hotel_load', { p_hotel: A })).rooms[0]; expect([r.guest, r.label, r.scene]).toEqual(['Test Guest', 'Room 1', '']);
  });
  it('stops a manager from creating or removing head office, and from adding hotels', async () => {
    await no(rpc(managerA, 'invite', { p_hotel: A, p_role: 'head', p_name: '' })); const { chains } = await rpc(headA, 'me'); await no(rpc(managerA, 'add_hotel', { p_chain: chains[0].id, p_name: 'x', p_design: design })); await no(rpc(headB, 'add_hotel', { p_chain: chains[0].id, p_name: 'x', p_design: design }));
    const h = (await rpc(managerA, 'people', { p_hotel: A })).people.find((p: any) => p.role === 'head'); await no(rpc(managerA, 'remove_person', { p_hotel: A, p_id: h.id }));
    await expect(rpc(managerA, 'invite', { p_hotel: A, p_role: 'owner', p_name: '' })).rejects.toThrow('bad_role');
  });
  it('uses an invitation once, and a removed person loses access at once', async () => {
    const code = await rpc(managerA, 'invite', { p_hotel: A, p_role: 'desk', p_name: 'Temp' }); expect(await rpc(nobody, 'invite_info', { p_code: code })).toEqual({ role: 'desk', name: 'Temp', place: 'Hotel A' });
    const t = await person('temp'), u = await person('late'); await rpc(t, 'join_team', { p_code: code }); await expect(rpc(u, 'join_team', { p_code: code })).rejects.toThrow('bad_invite'); await rpc(t, 'hotel_load', { p_hotel: A });
    const m = (await rpc(managerA, 'people', { p_hotel: A })).people.find((p: any) => p.email === t.email); await rpc(managerA, 'remove_person', { p_hotel: A, p_id: m.id }); await no(rpc(t, 'hotel_load', { p_hotel: A }));
  });
  it('doesn’t let an old version overwrite a newer one', async () => {
    const v = await rpc(managerA, 'publish_design', { p_hotel: A, p_base: 1, p_design: { ...design, rooms: { 1: { guest: 'Leak' } } } }); expect(v).toBe(2); expect(await rpc(managerA, 'publish_design', { p_hotel: A, p_base: 1, p_design: design })).toBeNull();
    expect(JSON.stringify((await rpc(managerA, 'hotel_load', { p_hotel: A })).design)).not.toContain('Leak');
  });
});

describe('TVs', () => {
  it('sees nothing until it is paired, then only its own room', async () => {
    const s = secret(); expect(await rpc(nobody, 'tv_sync', { p_secret: s })).toEqual({ state: 'gone' }); await rpc(nobody, 'tv_hello', { p_secret: s }); expect(await rpc(nobody, 'tv_sync', { p_secret: s })).toEqual({ state: 'gone' });
    await rpc(headA, 'add_rooms', { p_hotel: A2, p_labels: ['101', '102'] }); await rpc(headA, 'save_room', { p_hotel: A2, p_n: 3, p_stay: 1, p_room: { ...guest, guest: 'Neighbour' } });
    const t = await tv(A2, headA, 2), x = await rpc(nobody, 'tv_sync', { p_secret: t }); expect(x.room.label).toBe('101'); expect(JSON.stringify(x)).not.toContain('Neighbour');
    expect((await rpc(nobody, 'tv_sync', { p_secret: t, p_rev: x.rev })).design).toBeNull();
    await rpc(headA, 'unpair_tv', { p_hotel: A2, p_n: 2 }); expect(await rpc(nobody, 'tv_sync', { p_secret: t })).toEqual({ state: 'gone' }); expect(await rpc(nobody, 'tv_do', { p_secret: t, p_what: 'power', p_data: { on: true } })).toBe(false);
  });
  it('stores only a fingerprint of the TV’s secret', async () => { const s = secret(); await rpc(nobody, 'tv_hello', { p_secret: s }); expect(sql(`select count(*) from tvapp.tvs t where t::text like '%${s}%'`)).toBe('0'); });
  it('slows down somebody guessing codes', async () => { for (let i = 0; i < 10; i++) expect(await rpc(headB, 'pair_tv', { p_hotel: await b2(), p_n: 1, p_code: 'ZZZZZ' + i })).toBe(false); await expect(rpc(headB, 'pair_tv', { p_hotel: await b2(), p_n: 1, p_code: 'ZZZZZZ' })).rejects.toThrow('slow_down'); });
  let extra = ''; const b2 = async () => extra ||= await rpc(headB, 'add_hotel', { p_chain: (await rpc(headB, 'me')).chains[0].id, p_name: 'Hotel B2', p_design: design });
  it('keeps photos inside the hotel', async () => {
    const data = 'data:image/png;base64,iVBORw0KGgo='; await rpc(managerA, 'put_photo', { p_hotel: A, p_id: 'photo-a1', p_data: data });
    await expect(rpc(managerA, 'put_photo', { p_hotel: A, p_id: 'photo-a2', p_data: 'data:text/html;base64,AA==' })).rejects.toThrow('bad_photo');
    const a = await tv(A, managerA), other = await tv(A2, headA, 3); expect(await rpc(nobody, 'tv_photo', { p_secret: a, p_id: 'photo-a1' })).toBe(data); expect(await rpc(nobody, 'tv_photo', { p_secret: other, p_id: 'photo-a1' })).toBeNull();
    await rpc(managerA, 'unpair_tv', { p_hotel: A, p_n: 1 });
  });
});

describe('guests', () => {
  it('erases everything at check-out, and an old screen can’t bring it back', async () => {
    const s = await tv(A, managerA), one = await rpc(nobody, 'tv_sync', { p_secret: s }), stay = one.room.stay; expect(one.room.guest).toBe('Test Guest');
    await rpc(nobody, 'tv_do', { p_secret: s, p_what: 'request', p_data: { id: randomUUID(), item: 'p/i', title: 'Towels' }, p_stay: stay }); await rpc(nobody, 'tv_do', { p_secret: s, p_what: 'prefs', p_data: { lang: 'es' }, p_stay: stay }); await rpc(deskA, 'send_note', { p_hotel: A, p_rooms: [1], p_text: 'Taxi for Test Guest' });
    expect((await rpc(nobody, 'tv_sync', { p_secret: s })).notes).toHaveLength(1);
    await rpc(deskA, 'checkout', { p_hotel: A, p_n: 1 }); const two = await rpc(nobody, 'tv_sync', { p_secret: s });
    expect([two.room.guest, two.room.message, two.room.until, two.room.occasion, two.prefs, two.requests, two.notes]).toEqual(['', '', '', '', {}, [], []]);
    expect(await rpc(managerA, 'save_room', { p_hotel: A, p_n: 1, p_stay: stay, p_room: guest })).toBe(false);
    expect(await rpc(nobody, 'tv_do', { p_secret: s, p_what: 'request', p_data: { id: randomUUID(), item: 'p/i', title: 'Towels' }, p_stay: stay })).toBe(false);
    for (const t of ['rooms', 'notes', 'requests']) expect(sql(`select count(*) from tvapp.${t} x ${t === 'rooms' ? '' : 'join tvapp.rooms r on r.id = x.room_id'} where ${t === 'rooms' ? 'x' : 'r'}.hotel_id = '${A}' and x::text like '%Test Guest%'`)).toBe('0');
  });
  it('erases a forgotten guest by itself', async () => {
    const stay = (await rpc(deskA, 'hotel_load', { p_hotel: A })).rooms[0].stay; await rpc(deskA, 'save_room', { p_hotel: A, p_n: 1, p_stay: stay, p_room: { ...guest, until: '2020-01-01' } });
    expect((await rpc(deskA, 'hotel_load', { p_hotel: A })).rooms[0].guest).toBe('');
  });
});
