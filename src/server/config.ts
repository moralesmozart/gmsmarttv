// Where the server is. Both values are public by design: they only open the door that the server guards.
// Never put a "secret" or "service_role" key, or a password, in this project.
export const URL_: string = import.meta.env.VITE_SERVER_URL || 'https://acmcuunavukpzxkvznbv.supabase.co';
export const KEY: string = import.meta.env.VITE_SERVER_KEY || 'sb_publishable_oLYURKioCjJ2BQFG7B7ffA_OFekjYQo';
export const hasServer = !!(URL_ && KEY);
export const PRODUCT = 'GM smart hotel';
/** Where the site lives, ending in "/". Once this is set, the old address sends everybody here, and paired TVs stay paired. */
export const HOME: string = import.meta.env.VITE_HOME || '';
export const OLD_HOME: string = import.meta.env.VITE_OLD_HOME || 'https://moralesmozart.github.io';
