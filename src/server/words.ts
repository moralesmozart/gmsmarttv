import type { ApiError } from './api';
const WORDS: Record<string, string> = {
  offline: 'No connection. Nothing was changed. Try again in a moment.', slow_down: 'Too many tries. Wait ten minutes, then try again.', signed_out: 'Please sign in again.',
  not_allowed: 'You don’t have access to do that.', too_many: 'That is more than this hotel can have.', last_room: 'A hotel needs at least one room.', has_tv: 'This room already has a TV. Unpair it first.',
  invalid_credentials: 'That e-mail and password don’t match.', user_already_exists: 'This e-mail already has an account. Choose “I have an account”.', email_exists: 'This e-mail already has an account. Choose “I have an account”.',
  weak_password: 'Choose a longer password, with at least 10 characters.', validation_failed: 'Check the e-mail address.', email_address_invalid: 'Check the e-mail address.', email_not_confirmed: 'Open the confirmation e-mail first, then sign in.',
  bad_invite: 'This invitation was already used or has expired. Ask for a new one.', bad_photo: 'That picture is too large. Try a smaller one.', gone: 'The guest cancelled that request.', no_name: 'Write a name first.', no_room: 'That room was removed.',
};
export const words = (e: unknown) => WORDS[(e as ApiError)?.code] || 'Something went wrong. Try again.';
