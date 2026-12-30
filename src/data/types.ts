export type Lang = 'en' | 'es' | 'pt';
/** Text the hotel writes. English is the base; the other languages fall back to it. */
export type Text = { en: string } & Partial<Record<Lang, string>>;

export type SceneValue = string; // a scene id, 'auto' (follows the time of day) or 'photo:<id>'
/** `places` shows each item with its own full picture. A TV that still runs an older version shows it like `info`. */
export type PageKind = 'info' | 'places' | 'apps' | 'requests';
export type Qr = { kind: 'wifi'; ssid: string; pass: string } | { kind: 'link'; url: string };

export interface Item {
  id: string; title: Text; value: Text; text: Text; qr?: Qr;
  /** On a page with pictures: a drawn picture's id, or 'photo:<id>'. */
  pic?: string;
  /** On a page with pictures: guests can ask reception to book it. */
  book?: boolean;
}
export interface Page { id: string; kind: PageKind; title: Text; intro: Text; items: Item[] }
export interface Option { id: string; icon: string; label: Text; hint: Text; page: string; hidden?: boolean }
/** Minutes are counted from midnight. A notice with from === to shows all day. */
export interface Notice { id: string; text: Text; from: number; to: number }
export type Occasion = '' | 'birthday' | 'celebration';
export interface Room { label: string; guest: string; until: string; message: string; scene: SceneValue; lang: Lang; occasion: Occasion; /** Goes up at each check-out. Only with a server. */ stay?: number }

export type SoundPack = 'glass' | 'wood' | 'breath';
export type Tune = 'none' | 'horizon' | 'bells' | 'lullaby';
export type Ambience = 'none' | 'scene' | 'waves' | 'night' | 'wind';
export interface Sound {
  on: boolean; volume: number; pack: SoundPack; keys: boolean; tune: Tune;
  ambience: Ambience; ambienceVolume: number;
}
export type Motion = 'full' | 'calm' | 'still';

export interface Content {
  rev: number;
  hotel: string;
  logo: string; // '' or 'photo:<id>'
  accent: string;
  autoGreeting: boolean;
  greeting: Text;
  message: Text;
  notices: Notice[];
  scene: SceneValue;
  options: Option[];
  pages: Page[];
  rooms: Record<number, Room>;
  sound: Sound;
  motion: Motion;
  /** Minutes without a key press before the TV rests on the view. 0 = never. */
  rest: number;
  /** Quiet hours: every sound stops and the screen gets warmer and darker. */
  quiet: { on: boolean; from: number; to: number };
  /** A new hotel, until somebody finishes the guided setup. */
  fresh?: boolean;
}

/** What the guest chose on the TV. Cleared at check-out. */
export interface Prefs { sound?: boolean; lang?: Lang; night?: 'on' | 'off'; motion?: boolean }
export interface Tv {
  on: boolean; paired: boolean; fresh: boolean; step: 'start' | 'net' | 'code'; code: string; prefs: Prefs;
  /** A real TV that hasn't called the server lately: switched off, or without a connection. */
  away?: boolean;
}

export type RequestState = 'sent' | 'accepted' | 'done';
export interface GuestRequest { id: string; room: number; item: string; title: string; state: RequestState; at: number }
export interface Note { id: string; room: number; text: string; at: number; read?: number }
export interface Desk { requests: GuestRequest[]; notes: Note[] }
