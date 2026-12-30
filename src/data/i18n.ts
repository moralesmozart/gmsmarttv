import type { Lang, Text } from './types';

export const LANGS: [Lang, string][] = [['en', 'English'], ['es', 'Español'], ['pt', 'Português']];
export const tr = (t: Text | undefined, l: Lang) => (t && (t[l]?.trim() ? t[l]! : t.en)) || '';
export const txt = (en: string, es?: string, pt?: string): Text => ({ en, ...(es ? { es } : {}), ...(pt ? { pt } : {}) });

const en = {
  morning: 'Good morning,', afternoon: 'Good afternoon,', evening: 'Good evening,',
  until: 'Staying until {d}', today: 'Checking out today', comfortHint: 'Sound, language and light',
  comfort: 'Make yourself comfortable', comfortSub: 'These choices are only for your room.',
  sound: 'Sound', language: 'Language', night: 'Night light', motion: 'Moving view',
  on: 'On', off: 'Off', auto: 'Automatic', nightHint: 'Warmer and darker', soundHint: 'Keys, music and sea',
  quietHint: 'Quiet hours now', hotelOff: 'Turned off by the hotel', langHint: 'For everything on this TV', motionHint: 'The picture breathes',
  open: 'to open', ask: 'to ask for this', cancel: 'to cancel', again: 'to ask again', ok: 'OK', read: 'to close',
  sent: 'Sent to reception', accepted: 'On its way', done: 'Done', empty: 'Nothing here yet.',
  from: 'Message from reception', locked: 'This TV stays with {h}', lockedSub: 'Inputs and settings are locked for guests.',
  app1: 'On a real TV, {a} opens here.', app2: 'Home on the remote always comes back to {h}.', noApp: '{a} isn’t on this TV', noAppSub: 'Reception can help you with it.',
  scanWifi: 'Point your phone’s camera here to join', scanLink: 'Point your phone’s camera here to open it',
  birthday: 'Happy birthday,', celebration: 'Congratulations,', wake: 'Press any key', muted: 'Sound off', unmuted: 'Sound on',
  back: 'Back', hotel: 'Hotel', openNow: 'Open now, until {t}', opens: 'Opens at {t}', opensTomorrow: 'Opens tomorrow at {t}', always: 'Open day and night', walk: '{m} min on foot',
  book: 'to book', booked: 'Reception has your booking request', bookedSub: 'They will call your room to agree the time.', bSent: 'Request sent', bAccepted: 'Confirmed', bDone: 'Confirmed', bookNo: 'to cancel it',
  noLine: 'We couldn’t reach reception', noLineSub: 'Please call, or try again in a minute.',
};
export type Key = keyof typeof en;
const es: typeof en = {
  morning: 'Buenos días,', afternoon: 'Buenas tardes,', evening: 'Buenas noches,',
  until: 'Hasta el {d}', today: 'Hoy es tu salida', comfortHint: 'Sonido, idioma y luz',
  comfort: 'Ponte cómodo', comfortSub: 'Estos ajustes son solo para tu habitación.',
  sound: 'Sonido', language: 'Idioma', night: 'Luz de noche', motion: 'Vista viva',
  on: 'Sí', off: 'No', auto: 'Automática', nightHint: 'Más cálida y tenue', soundHint: 'Teclas, música y mar',
  quietHint: 'Horas de silencio', hotelOff: 'Desactivado por el hotel', langHint: 'Para todo en esta TV', motionHint: 'La imagen respira',
  open: 'para abrir', ask: 'para pedirlo', cancel: 'para cancelar', again: 'para pedirlo otra vez', ok: 'OK', read: 'para cerrar',
  sent: 'Enviado a recepción', accepted: 'En camino', done: 'Hecho', empty: 'Aún no hay nada aquí.',
  from: 'Mensaje de recepción', locked: 'Esta TV se queda con {h}', lockedSub: 'Las entradas y los ajustes están bloqueados.',
  app1: 'En una TV real, {a} se abre aquí.', app2: 'El botón Inicio siempre vuelve a {h}.', noApp: '{a} no está en esta TV', noAppSub: 'Recepción puede ayudarte.',
  scanWifi: 'Apunta con la cámara del móvil para conectarte', scanLink: 'Apunta con la cámara del móvil para abrirlo',
  birthday: 'Feliz cumpleaños,', celebration: 'Enhorabuena,', wake: 'Pulsa cualquier tecla', muted: 'Sin sonido', unmuted: 'Con sonido',
  back: 'Volver', hotel: 'Hotel', openNow: 'Abierto hasta las {t}', opens: 'Abre a las {t}', opensTomorrow: 'Abre mañana a las {t}', always: 'Abierto día y noche', walk: '{m} min a pie',
  book: 'para reservar', booked: 'Recepción tiene tu petición', bookedSub: 'Te llamarán a la habitación para acordar la hora.', bSent: 'Petición enviada', bAccepted: 'Confirmado', bDone: 'Confirmado', bookNo: 'para cancelarla',
  noLine: 'No pudimos avisar a recepción', noLineSub: 'Llama o inténtalo en un minuto.',
};
const pt: typeof en = {
  morning: 'Bom dia,', afternoon: 'Boa tarde,', evening: 'Boa noite,',
  until: 'Fica até {d}', today: 'Seu check-out é hoje', comfortHint: 'Som, idioma e luz',
  comfort: 'Fique à vontade', comfortSub: 'Estas escolhas valem só para o seu quarto.',
  sound: 'Som', language: 'Idioma', night: 'Luz noturna', motion: 'Vista viva',
  on: 'Ligado', off: 'Desligado', auto: 'Automática', nightHint: 'Mais quente e suave', soundHint: 'Teclas, música e mar',
  quietHint: 'Horário de silêncio', hotelOff: 'Desligado pelo hotel', langHint: 'Para tudo nesta TV', motionHint: 'A imagem respira',
  open: 'para abrir', ask: 'para pedir', cancel: 'para cancelar', again: 'para pedir de novo', ok: 'OK', read: 'para fechar',
  sent: 'Enviado à recepção', accepted: 'A caminho', done: 'Pronto', empty: 'Ainda não há nada aqui.',
  from: 'Mensagem da recepção', locked: 'Esta TV fica com {h}', lockedSub: 'Entradas e ajustes ficam bloqueados.',
  app1: 'Em uma TV real, {a} abre aqui.', app2: 'O botão Início sempre volta para {h}.', noApp: '{a} não está nesta TV', noAppSub: 'A recepção pode ajudar.',
  scanWifi: 'Aponte a câmera do celular para conectar', scanLink: 'Aponte a câmera do celular para abrir',
  birthday: 'Feliz aniversário,', celebration: 'Parabéns,', wake: 'Aperte qualquer tecla', muted: 'Som desligado', unmuted: 'Som ligado',
  back: 'Voltar', hotel: 'Hotel', openNow: 'Aberto até {t}', opens: 'Abre às {t}', opensTomorrow: 'Abre amanhã às {t}', always: 'Aberto dia e noite', walk: '{m} min a pé',
  book: 'para reservar', booked: 'A recepção recebeu seu pedido', bookedSub: 'Vão ligar para o quarto e combinar a hora.', bSent: 'Pedido enviado', bAccepted: 'Confirmado', bDone: 'Confirmado', bookNo: 'para cancelar',
  noLine: 'Não conseguimos avisar a recepção', noLineSub: 'Ligue ou tente de novo em um minuto.',
};
const DICT = { en, es, pt };
export const say = (l: Lang, k: Key, v: Record<string, string> = {}) => DICT[l][k].replace(/\{(\w)\}/g, (_, x) => v[x] ?? '');
export const greetingKey = (minute: number): Key => { const h = minute / 60; return h >= 5 && h < 12 ? 'morning' : h >= 12 && h < 19 ? 'afternoon' : 'evening'; };
