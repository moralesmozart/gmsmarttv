// A made-up hotel and made-up guests, so the project can be shown to anyone.
import { txt as t } from './i18n';
import { dayPlus } from './time';
import type { Content, Desk, Tv } from './types';

export const ROOMS = [1, 2, 3];
const room = { message: '', scene: '', lang: 'en', occasion: '' } as const;

export const sampleContent = (): Content => ({
  rev: 0,
  hotel: 'Hotel Marévola', logo: '', accent: '#fffaf4',
  autoGreeting: true,
  greeting: t('Welcome,', 'Te damos la bienvenida,', 'Boas-vindas,'),
  message: t('Your room is ready and the kitchen is open until 23:00. Call reception on 9 for anything at all.',
    'Tu habitación está lista y la cocina abre hasta las 23:00. Marca el 9 para lo que necesites.',
    'Seu quarto está pronto e a cozinha fica aberta até as 23h. Ligue 9 para o que precisar.'),
  notices: [
    { id: 'n1', text: t('Breakfast on the terrace until 10:30', 'Desayuno en la terraza hasta las 10:30', 'Café da manhã no terraço até as 10h30'), from: 360, to: 630 },
    { id: 'n2', text: t('The rooftop pool is open until 22:00', 'La piscina de la azotea abre hasta las 22:00', 'A piscina da cobertura fica aberta até as 22h'), from: 630, to: 1080 },
    { id: 'n3', text: t('Tonight: live music in the lobby bar at 21:00', 'Esta noche: música en vivo en el bar a las 21:00', 'Hoje: música ao vivo no bar às 21h'), from: 1080, to: 1380 },
  ],
  scene: 'auto',
  options: [
    { id: 'o1', icon: 'play', label: t('Watch', 'Ver', 'Assistir'), hint: t('Apps, live TV and casting', 'Apps, TV y tu móvil', 'Apps, TV e seu celular'), page: 'p1' },
    { id: 'o2', icon: 'dining', label: t('Food & drink', 'Comer y beber', 'Comida'), hint: t('Breakfast from 07:00', 'Desayuno desde las 07:00', 'Café a partir das 7h'), page: 'p2' },
    { id: 'o3', icon: 'bell', label: t('Ask for', 'Pedir', 'Pedir'), hint: t('Towels, cleaning, a taxi', 'Toallas, limpieza, taxi', 'Toalhas, limpeza, táxi'), page: 'p6' },
    { id: 'o4', icon: 'wifi', label: t('Wi-Fi'), hint: t('Join with your camera', 'Conéctate con la cámara', 'Conecte com a câmera'), page: 'p3' },
    { id: 'o5', icon: 'spa', label: t('Pool & spa', 'Piscina y spa', 'Piscina e spa'), hint: t('Open until 22:00', 'Hasta las 22:00', 'Aberta até as 22h'), page: 'p4' },
    { id: 'o6', icon: 'map', label: t('Around you', 'Alrededores', 'Passeios'), hint: t('Places our team loves', 'Lugares que nos gustan', 'Lugares que amamos'), page: 'p5' },
  ],
  pages: [
    { id: 'p1', kind: 'apps', title: t('Watch', 'Ver', 'Assistir'), intro: t('Your sign-ins are cleared at check-out.', 'Tus cuentas se borran a la salida.', 'Suas contas são apagadas no check-out.'), items: [
      { id: 'i1', title: t('Netflix'), value: t('Netflix'), text: t('Sign in with your own account.', 'Entra con tu propia cuenta.', 'Entre com a sua conta.') },
      { id: 'i2', title: t('YouTube'), value: t('YouTube'), text: t('Videos, music and live channels.', 'Vídeos, música y canales en vivo.', 'Vídeos, música e canais ao vivo.') },
      { id: 'i3', title: t('Live TV', 'TV en vivo', 'TV ao vivo'), value: t('84 channels', '84 canales', '84 canais'), text: t('News, sport and films from around the world.', 'Noticias, deporte y cine de todo el mundo.', 'Notícias, esportes e filmes do mundo todo.') },
      { id: 'i4', title: t('Cast from your phone', 'Enviar desde el móvil', 'Enviar do celular'), value: t('Cast', 'Enviar', 'Enviar'), text: t('Join the hotel Wi-Fi, then tap the cast icon in your app.', 'Conéctate al Wi-Fi y toca el icono de enviar en tu app.', 'Entre no Wi-Fi e toque no ícone de transmitir do app.') }] },
    { id: 'p2', kind: 'places', title: t('Food & drink', 'Comer y beber', 'Comida'), intro: t('Breakfast, dinner and a drink by the sea.', 'Desayuno, cena y una copa junto al mar.', 'Café, jantar e um drink à beira-mar.'), items: [
      { id: 'i1', title: t('Breakfast', 'Desayuno', 'Café da manhã'), value: t('07:00 to 10:30', '07:00 a 10:30', '7h às 10h30'), text: t('Terrace, ground floor. Included in your stay.', 'Terraza, planta baja. Incluido en tu estancia.', 'No terraço, no térreo. Já está incluído na sua estadia.'), pic: 'breakfast' },
      { id: 'i2', title: t('Restaurant Sal', 'Restaurante Sal', 'Restaurante Sal'), value: t('19:00 to 23:00', '19:00 a 23:00', '19h às 23h'), text: t('Fish from the morning market, cooked over charcoal.', 'Pescado del mercado, a la brasa.', 'Peixe do mercado da manhã, feito na brasa.'), pic: 'dinner', book: true },
      { id: 'i3', title: t('Lobby bar', 'Bar', 'Bar'), value: t('18:00 to 01:00', '18:00 a 01:00', '18h à 1h'), text: t('Cocktails, small plates and live music at the weekend.', 'Cócteles, tapas y música en vivo el fin de semana.', 'Drinks, petiscos e música ao vivo no fim de semana.'), pic: 'bar' },
      { id: 'i4', title: t('Room service', 'A la habitación', 'Pedir no quarto'), value: t('Dial 9', 'Marca el 9', 'Ligue 9'), text: t('Available day and night. Usually with you in 30 minutes.', 'Día y noche. Suele tardar unos 30 minutos.', 'Dia e noite. Costuma chegar em 30 minutos.'), pic: 'room-service' }] },
    { id: 'p6', kind: 'requests', title: t('Ask for', 'Pedir', 'Pedir'), intro: t('Press OK and reception gets it at once.', 'Pulsa OK y recepción lo recibe al momento.', 'Aperte OK e a recepção recebe na hora.'), items: [
      { id: 'i1', title: t('Fresh towels', 'Toallas limpias', 'Toalhas limpas'), value: t('10 minutes', '10 minutos', '10 minutos'), text: t('Two bath towels and two hand towels, brought to your door.', 'Dos de baño y dos de manos, en tu puerta.', 'Duas de banho e duas de rosto, na sua porta.') },
      { id: 'i2', title: t('Clean my room', 'Limpiar la habitación', 'Limpar o quarto'), value: t('Within the hour', 'En una hora', 'Em até uma hora'), text: t('Go out and enjoy the day. We will be done before you are back.', 'Sal a disfrutar. Terminamos antes de que vuelvas.', 'Aproveite o dia. Terminamos antes de você voltar.') },
      { id: 'i3', title: t('Extra pillows', 'Almohadas extra', 'Travesseiros extras'), value: t('10 minutes', '10 minutos', '10 minutos'), text: t('One soft and one firm, so you can choose.', 'Una blanda y una firme, para que elijas.', 'Um macio e um firme, para você escolher.') },
      { id: 'i4', title: t('A taxi', 'Un taxi', 'Um táxi'), value: t('15 minutes', '15 minutos', '15 minutos'), text: t('It will wait for you at the front door.', 'Te esperará en la entrada.', 'Ele espera por você na entrada.') },
      { id: 'i5', title: t('Late check-out', 'Salida tardía', 'Check-out mais tarde'), value: t('Until 14:00', 'Hasta las 14:00', 'Até as 14h'), text: t('We will check if your room is free and tell you here.', 'Miramos si está libre y te avisamos aquí.', 'Vemos se o quarto está livre e avisamos aqui.') }] },
    { id: 'p3', kind: 'info', title: t('Wi-Fi'), intro: t('Free in every room and by the pool.', 'Gratis en todo el hotel.', 'Grátis em todo o hotel.'), items: [
      { id: 'i1', title: t('Join the Wi-Fi', 'Conéctate', 'Conectar'), value: t('sal-e-mar'), text: t('Network: Marevola Guest', 'Red: Marevola Guest', 'Rede: Marevola Guest'), qr: { kind: 'wifi', ssid: 'Marevola Guest', pass: 'sal-e-mar' } },
      { id: 'i2', title: t('Need help?', '¿Necesitas ayuda?', 'Precisa de ajuda?'), value: t('Dial 9', 'Marca el 9', 'Ligue 9'), text: t('Reception can connect your devices for you.', 'Recepción puede conectar tus dispositivos.', 'A recepção conecta seus aparelhos para você.') }] },
    { id: 'p4', kind: 'places', title: t('Pool & spa', 'Piscina y spa', 'Piscina e spa'), intro: t('Towels are waiting for you by the pool.', 'Hay toallas junto a la piscina.', 'As toalhas estão na beira da piscina.'), items: [
      { id: 'i1', title: t('Rooftop pool', 'Piscina', 'Piscina'), value: t('08:00 to 22:00', '08:00 a 22:00', '8h às 22h'), text: t('Heated all year. Sixth floor.', 'Climatizada todo el año. Sexta planta.', 'Aquecida o ano todo. Sexto andar.'), pic: 'pool' },
      { id: 'i2', title: t('Spa'), value: t('10:00 to 20:00', '10:00 a 20:00', '10h às 20h'), text: t('Massages and sauna. Press OK and we will find you a time.', 'Masajes y sauna. Pulsa OK y te buscamos hora.', 'Massagens e sauna. Aperte OK e achamos um horário.'), pic: 'spa', book: true },
      { id: 'i3', title: t('Gym', 'Gimnasio', 'Academia'), value: t('Always open', 'Siempre abierto', 'Sempre aberta'), text: t('Use your room key to get in.', 'Entra con la llave de tu habitación.', 'Entre com a chave do quarto.') }] },
    { id: 'p5', kind: 'places', title: t('Around you', 'Alrededores', 'Passeios'), intro: t('Short walks from the front door.', 'Paseos cortos desde la puerta.', 'Passeios curtos a partir da porta.'), items: [
      { id: 'i1', title: t('Old harbour', 'Puerto viejo', 'Porto antigo'), value: t('8 min walk', '8 min a pie', '8 min a pé'), text: t('Best at sunset. Turn left as you leave the hotel.', 'Mejor al atardecer. A la izquierda al salir.', 'Melhor no pôr do sol. Vire à esquerda ao sair.'), pic: 'harbour' },
      { id: 'i2', title: t('Morning market', 'Mercado', 'Mercado'), value: t('12 min walk', '12 min a pie', '12 min a pé'), text: t('Fruit, bread and flowers until 14:00.', 'Fruta, pan y flores hasta las 14:00.', 'Frutas, pães e flores até as 14h.'), pic: 'market' },
      { id: 'i3', title: t('Lighthouse path', 'Camino del faro', 'Trilha do farol'), value: t('40 min walk', '40 min a pie', '40 min a pé'), text: t('An easy coastal walk with a café at the end.', 'Paseo fácil por la costa, con un café al final.', 'Caminhada fácil pela costa, com um café no fim.'), pic: 'lighthouse' }] },
  ],
  rooms: {
    1: { ...room, label: 'Room 1', guest: 'Sofia Almeida', until: dayPlus(3) },
    2: { ...room, label: 'Room 2', guest: 'Yui Tanaka', until: dayPlus(5), message: 'There is a small surprise waiting for you at the lobby bar. Come by any time tonight.', occasion: 'birthday', scene: 'moonlit-bay' },
    3: { ...room, label: 'Room 3', guest: 'Mateo García', until: dayPlus(1), lang: 'es', scene: 'high-valley' },
  },
  sound: { on: true, volume: 60, pack: 'glass', keys: true, tune: 'horizon', ambience: 'scene', ambienceVolume: 35 },
  motion: 'full', rest: 3,
  quiet: { on: true, from: 1380, to: 420 },
});

export const newTv = (code: string): Tv => ({ on: true, paired: false, fresh: false, step: 'start', code, prefs: {} });
export const sampleTvs = (): Record<number, Tv> => ({
  1: { ...newTv('M4RTQ7'), paired: true, on: false }, // off, so the first thing you do is turn it on
  2: { ...newTv('W9KPX3'), paired: true, on: false },
  3: newTv('H7K4QX'),
});
export const sampleDesk = (): Desk => ({ requests: [], notes: [] });
export const newCode = () => Array.from({ length: 6 }, () => 'ACEFHJKMNPQRTWXY34679'[Math.floor(Math.random() * 21)]).join('');
export const newId = (p: string) => p + Date.now().toString(36) + Math.floor(Math.random() * 1e4).toString(36);
