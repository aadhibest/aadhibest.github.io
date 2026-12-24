/* The town: map, light, people, animals, waves and the walking character. Data comes from template/world/town.json. */
// Camp fire embers and glow flicker. Self-contained; a pure function of time (seconds), nothing allocated per frame.
// x, y: the fire's anchor (fx, fy in game.js). scale: canvas units per sprite pixel (1 in the game).
const drawFireSparks = (() => {
  const N = 16, COL = ['#fff6c4', '#ffd836', '#ff9416', '#ee4a14', '#b4300f'];
  const hash = (i, k) => { let h = (Math.imul(i + 1, 374761393) + Math.imul(k | 0, 668265263)) | 0; h = Math.imul(h ^ (h >>> 13), 1274126177); return ((h ^ (h >>> 16)) >>> 0) / 4294967296; };
  return function drawFireSparks(ctx, x, y, t, scale) {
    const s = scale || 1, a0 = ctx.globalAlpha, f0 = ctx.fillStyle;
    for (let i = 0; i < N; i++) {
      const life = 1.1 + hash(i, -1) * 1.6, clock = t / life + hash(i, -2), k = Math.floor(clock), a = clock - k;
      if (hash(i, k * 5) < 0.18) continue;                       // now and then an ember sits a turn out
      const r1 = hash(i, k * 5 + 1), r2 = hash(i, k * 5 + 2), r3 = hash(i, k * 5 + 3), r4 = hash(i, k * 5 + 4);
      const side = i % 4 === 0;                                  // a quarter circle the flame's flanks, the rest lift off its top
      const x0 = side ? (r1 < 0.5 ? -1 : 1) * (10 + r2 * 5) : (r1 - 0.5) * 12;
      const y0 = side ? -8 - r3 * 10 : -20 - r3 * 16;
      const up = (side ? 16 : 22) + r4 * (side ? 14 : 24);
      const turn = a * (5 + r2 * 6) + r3 * 6.2832;
      const dx = x0 + Math.sin(turn) * (1.5 + 5.5 * a) + (r4 - 0.5) * 14 * a * a + 3 * a * a * Math.sin(t * 0.37);   // swirl, own drift, shared breeze
      const dy = y0 - up * a * (1.35 - 0.35 * a) + Math.cos(turn) * 1.6 * a;
      const fade = a < 0.08 ? a / 0.08 : a > 0.65 ? (1 - a) / 0.35 : 1;
      const wink = 0.85 + 0.15 * Math.sin(t * (17 + i) + i * 2.4);
      const size = (a < 0.6 && r2 > 0.25 ? 2 : 1) * s;
      ctx.globalAlpha = a0 * fade * wink;
      ctx.fillStyle = COL[Math.min(4, (a * 4 + r1 * 0.8) | 0)];
      ctx.fillRect(x + Math.round(dx) * s, y + Math.round(dy) * s, size, size);
    }
    ctx.globalAlpha = a0; ctx.fillStyle = f0;
  };
})();
// 0.62 .. 1.0, three unrelated wobbles so the light never visibly repeats. Use it for the glow's alpha.
function fireFlicker(t) {
  return 0.81 + 0.09 * Math.sin(t * 7.3) + 0.06 * Math.sin(t * 13.1 + 1.7) + 0.04 * Math.sin(t * 23.9 + 0.6);
}
// Animals answer when tapped, or with Enter / space. Self-contained: paste above `class Component` in game.js.
// Nothing runs per frame except hop() and mark() on the few animals that are drawn.
const TALK = (() => {
  // lines: `all` always rotates; a season (or night) entry is added to the rotation when it applies
  const LINES = {
    cat: { all: ['Meow!', 'Purrrr... right there.'], winter: ['Mrrp. Your feet look warm.'], summer: ['Mew. I found the best shady spot.'], night: ['Prrr. I am on night patrol.'] },
    black_cat: { all: ['Mrrow. I am lucky, ask anyone.', 'Purr... only the leaves and me tonight.'] },
    dog: { all: ['Woof woof!', 'Arf! You smell like a friend.'], winter: ['Woof! Snow on my nose!'], spring: ['Arf! So many new smells!'], summer: ['*pant pant* Swim later?'], autumn: ['Woof! I dug through every leaf pile.'] },
    duck: { all: ['Quack!', 'Quack quack. Got any crumbs? Oats are nice.'], spring: ['Quack. Mind the little ones.'], autumn: ['Quack. The water is getting chilly.'] },
    duckling: { all: ['Peep!', 'Peep peep! We follow Mum.'], spring: ['Peep! My first spring!'] },
    frog: { all: ['Ribbit!', 'Croak. Good spot, this one.'], summer: ['Ribbit. Too warm to hop far.'], autumn: ['Croak. Nearly nap time.'] },
    deer: { all: ['*soft snort*', 'Hello. Walk gently and I will stay.'], winter: ['*puff* Cold nose, warm heart.'], spring: ['The new grass is very good.'], autumn: ['Crunchy leaves. I hear you coming.'] },
    rabbit: { all: ['*nose twitch*', '*thump* Oh, it is only you.'], winter: ['My paws are chilly!'], spring: ['So many fresh clovers!'] },
    fox: { all: ['Yip!', 'Ring-ding! No, just yip.'], winter: ['Yip. Good thing I have this tail.'], autumn: ['Yip. I match the leaves.'] },
    owl: { all: ['Hoo hoo.', 'Hoo? I saw you walk by.'], winter: ['Hoo. Fluffed up against the cold.'], night: ['Hoo hoo. The night shift is quiet.'] },
    squirrel: { all: ['Chk chk!', 'Have you seen my acorn?'], spring: ['Chitter! Blossoms everywhere!'], autumn: ['Chk! Busy, busy. Winter is coming.'] },
    hedgehog: { all: ['*snuffle snuffle*', 'Sniff. Careful, I am prickly.'], summer: ['Snuffle. A saucer of water would be lovely.'], autumn: ['I am looking for a leaf bed.'] },
    turtle: { all: ['*blub*', 'No rush. No rush at all.'], summer: ['The water is lovely today.'] },
    dolphin: { all: ['Eee-eee! Click!', 'Watch this jump!'], summer: ['Click click! Race you!'] },
    crab: { all: ['*click click*', 'Sideways is the best way.'], summer: ['Warm sand, happy claws.'], autumn: ['Snip. The tide brought leaves.'] },
    seal: { all: ['Ork!', 'Ork ork! Nice to see you.'], winter: ['Ork! This ice is perfect.'] },
    gull: { all: ['Kee-ah!', 'Squawk! Any snacks?'], winter: ['Kee! Windy up here.'] },
    pigeon: { all: ['Coo coo.', 'Coo. I am just walking here.'] },
    sparrow: { all: ['Chirp!', 'Cheep cheep. Lovely day.'], spring: ['Chirp! Nest building today.'] },
    robin: { all: ['Tweet!', 'Cheerily! Hello there.'], winter: ['Tweet. My red vest keeps me warm.'] },
    swallow: { all: ['Twitter-twit!', 'Back for the warm weather!'] },
    crow: { all: ['Caw!', 'Caw. Shiny glasses. Very nice.'], winter: ['Caw. Cold wings today.'] },
    bat: { all: ['Squeak!', 'Eek! Just passing through.'] },
    butterfly: { all: ['*flutter flutter*', 'Hello, flower friend.'], summer: ['Sun on my wings!'] },
    firefly: { all: ['*blink blink*', 'A little light for you.'] },
    reindeer: { all: ['*jingle jingle* Snort!', 'Big night. Many chimneys.'] },
  };
  // hit box round the feet (game units): half width, height above, depth below; reach: how near for Enter / space
  const box = (hw, top, bot, reach) => ({ hw, top, bot, reach });
  const BOX = {
    cat: box(18, 26, 6, 44), black_cat: box(16, 30, 6, 55), dog: box(18, 26, 6, 44), duck: box(14, 22, 8, 80), duckling: box(14, 16, 8, 80),
    frog: box(12, 18, 6, 60), deer: box(22, 42, 6, 66), rabbit: box(14, 22, 6, 68), fox: box(20, 28, 6, 60), owl: box(16, 26, 8, 90),
    squirrel: box(14, 22, 6, 62), hedgehog: box(14, 18, 6, 55), turtle: box(24, 24, 8, 80), dolphin: box(24, 30, 10, 100), crab: box(14, 16, 8, 55),
    seal: box(27, 36, 4, 72), gull: box(20, 20, 14, 60), pigeon: box(16, 22, 6, 50), sparrow: box(12, 18, 6, 50), robin: box(12, 18, 6, 50),
    swallow: box(16, 16, 10, 60), crow: box(18, 18, 10, 60), bat: box(16, 14, 10, 60), butterfly: box(12, 18, 6, 40), firefly: box(10, 10, 10, 30),
  };
  const FLY = { gull: 1, swallow: 1, crow: 1, bat: 1, butterfly: 1, firefly: 1, dolphin: 1 };   // passing by: lose ties to everything else
  const PECK = { 0: 'gull', 1: 'sparrow', 5: 'pigeon' };
  const turn = {};

  function line(kind, season, night) {
    const q = LINES[kind]; if (!q) return '...';
    const L = q.all.concat(q[season] || [], night && q.night ? q.night : []);
    turn[kind] = turn[kind] === undefined ? 0 : (turn[kind] + 1) % L.length;
    return L[turn[kind] % L.length];
  }

  // for animals whose place is only known while drawing; returns a lasting object the bubble can follow
  function mark(game, kind, id, x, y) {
    const M = game.critters || (game.critters = {}), o = M[kind + id] || (M[kind + id] = { kind });
    o.x = x; o.y = y; o.seen = game.tt; o.scene = game.key();
    return o;
  }

  function list(game) {
    const s = game.state.season, night = game.state.theme === 'night', T = game.tt, out = [];
    const add = (kind, o, x, y) => out.push({ kind, o, x: x === undefined ? o.x : x, y: y === undefined ? o.y : y });
    (game.acts || []).forEach((o) => {
      if (!BOX[o.kind]) return;
      if (o.kind === 'duck' && o.row === 1) { const back = o.flip ? 1 : -1; add('duckling', o, o.x + back * 14, o.y); add('duck', o, o.x - back * 8, o.y); } else add(o.kind, o);
    });
    (game.pets || []).forEach((o) => add(o.dog ? 'dog' : 'cat', o));
    if (s === 'autumn') (game.wild || []).forEach((o) => add(o.r === 5 ? 'squirrel' : 'hedgehog', o));
    if (s === 'winter') (game.seals || []).forEach((o) => add('seal', o));
    if (s !== 'winter') (game.crab || []).forEach((o) => add('crab', o, o.x, o.y + 5));
    if (s === 'autumn' && night && game.spook && game.spook.cat) add('black_cat', game.spook.cat);
    if (!night) {
      (game.gulls || []).forEach((o, i) => { const y = o.y + Math.sin(o.p * 0.8) * 12; add('gull', mark(game, 'gull', i, o.x, y)); });
      (game.peck || []).forEach((o) => add(o.k === 1 && s === 'winter' ? 'robin' : PECK[o.k], o, o.x, o.st ? o.y - 8 : o.y));
    }
    if (night && (s === 'spring' || s === 'summer')) (game.flies || []).forEach((o) => { if (Math.sin(o.p * 1.7) > 0.2) add('firefly', o); });
    const key = game.key();
    Object.values(game.critters || {}).forEach((o) => { if (o.kind !== 'gull' && o.scene === key && T - o.seen < 0.2) add(o.kind, o); });
    return out;
  }

  // the animal under a tap, or null. People standing there win.
  function at(game, x, y) {
    if ((game.folk || []).some((o) => Math.abs(x - o.x) < 15 && y > o.y - 46 && y < o.y + 4)) return null;
    if ((game.talkers || []).some((o) => Math.abs(x - o.x) < 14 && y > o.y - 46 && y < o.y + 6)) return null;
    const onHouse = Object.values(game.W.buildings).some((b) => { const q = b.box; return x > q[0] && x < q[0] + q[2] && y > q[1] && y < q[1] + q[3]; });
    let best = null, bd = 1e9;
    list(game).forEach((a) => {
      const b = BOX[a.kind];
      if (a.kind === 'seal' && game.me.swim) return;          // the game's own swim-up-to-the-seal code does this
      if (FLY[a.kind] && onHouse) return;                     // a passing bird must not steal a tap on a door
      if (Math.abs(x - a.x) >= b.hw || y <= a.y - b.top || y >= a.y + b.bot) return;
      const d = Math.hypot(x - a.x, y - (a.y - (b.top - b.bot) / 2)) + (FLY[a.kind] ? 40 : 0);
      if (d < bd) { bd = d; best = a; }
    });
    return best;
  }

  // the animal Enter / space should talk to, or null if none is in reach or a person is nearer
  function near(game) {
    const m = game.me, D = (o) => Math.hypot(o.x - m.x, o.y - m.y);
    let best = null, bd = 1e9, rank = 1e9;
    list(game).forEach((a) => {
      const d = D(a); if (d >= BOX[a.kind].reach) return;
      const r = d + (FLY[a.kind] ? 40 : 0) + (game.who === a.o ? 40 : 0);
      if (r < rank) { rank = r; bd = d; best = a; }
    });
    if (!best) return null;
    const people = (game.folk || []).filter((o) => !!o.wetNow === !!m.swim).concat(game.talkers || [], m.swim ? (game.bathers || []).filter((o) => o.on) : []);
    return people.some((o) => D(o) < bd) ? null : best;
  }

  function talk(game, a) {
    if (game.asking) return;
    const o = a.o, m = game.me, T = game.tt, s = game.state.season, night = game.state.theme === 'night';
    o.hopAt = T; o.calm = T + 3; o.met = true;
    if (o.path && (a.kind === 'cat' || a.kind === 'dog' || o.spots || o.r === 5 || o.r === 6)) { o.path = []; o.t = 0; o.wait = 3.5; }
    face(o, a.kind, m);
    if (a.kind === 'cat' || a.kind === 'dog') { o.cool = 10; o.happy = T + 2.6; }
    if (a.kind === 'seal' && m.swim && !o.act && Math.hypot(o.x - m.x, o.y - m.y) < 76) { game.sealStart(o); return; }
    game.say(line(a.kind, s, night), o, 3000);
  }

  // head turn: the wild sprites face right unflipped, pets use d and flip
  function face(o, kind, m) {
    const left = m.x < o.x;
    if (kind === 'cat' || kind === 'dog') { o.d = left ? 'l' : 'r'; o.flip = left; }
    else if (o.spots || o.r === 5 || o.r === 6) o.flip = left;
    else if (kind === 'seal' && !o.act) o.flip = left;
    else if (o.st === 0) o.dir = left ? -1 : 1;
  }

  // two small hops, 0.7 s; subtract from the drawn y (never from the real position or the shadow)
  function hop(o, T) {
    const u = T - (o.hopAt === undefined ? -9 : o.hopAt);
    return u >= 0 && u < 0.7 ? Math.abs(Math.sin(u * Math.PI / 0.35)) * 4 * (1 - u / 0.7) : 0;
  }

  return { LINES, BOX, line, mark, list, at, near, talk, hop };
})();

class Town extends Page {
  constructor(props) {
    super(props);
    const R = (k) => (el) => { this[k] = el; };
    this.stageRef = R('stage'); this.hoRef = R('ho'); this.cvRef = R('cv'); this.textRef = R('text'); this.bubRef = R('bub'); this.botRef = R('botBtn'); this.endRef = R('endEl'); this.askRef = R('ask'); this.padRef = R('pad'); this.farRef = R('farBtn');
    this.W = TOWN.world; this.G = TOWN.walk; this.A = TOWN.assets; this.unpack(); this.HR = TOWN.poses; this.tiny = TOWN.previews;
    const mon = new Date().getMonth(); this.xmas = mon === 11 && !!this.A.map.xmas_day;
    if (this.xmas) { [this.G.by, this.G.sea, this.W.cuts, this.W.glow, this.W.solid, this.A.cut, this.A.sea, this.A.am, this.A.noon].forEach((o) => { if (o && o.xmas) o.winter = o.xmas; else if (o === this.A.am || o === this.A.noon) delete o.winter; }); ['day', 'night'].forEach((t) => { this.A.map['winter_' + t] = this.A.map['xmas_' + t]; this.tiny['winter_' + t] = this.tiny['xmas_' + t] || this.tiny['winter_' + t]; }); this.plazaTree(); }
    this.lab = {}; this.tagRefs = {}; Object.keys(this.W.buildings).forEach((k) => { this.tagRefs[k] = (el) => { this.lab[k] = el; }; });
    this.img = {}; this.s = 1; this.cam = 0; this.tt = 0; this.extra = 0;
    const p = this.W.square;
    this.me = { x: p[0], y: p[1], d: 'd', mode: 'idle', t: 0, walk: 0, path: [], rest: 0 };
    this.bot = { x: p[0] + 42, y: p[1] + 2, d: 'd', mode: 'follow', t: 0 }; this.trail = [];
    this.seals = [{ x: 1010, y: 296 }, { x: 1165, y: 606, flip: true }, { x: 1570, y: 610 }, { x: 1868, y: 420, flip: true }].map((o, n) => Object.assign(o, { hx: o.x, hy: o.y, rx: 32, ry: 11, act: null, next: n, met: false }));
    this.spray = []; this.bathers = [{ lines: ['Come on in, the water is great!', 'Do your glasses float?'] }, { lines: ['Nice stroke! And with sunglasses on, respect.', 'This ring is the best thing I ever bought.'] }, { surf: 1, r: 40, lines: ['Did you see that wave?', 'You should try this. Your robot can hold the board!'] }, { surf: 1, r: 40, lines: ['Hey, cool swimmer! Race you to the pier?', 'The best waves come from the lighthouse.'] }, { surf: 1, r: 40, lines: ['Is your robot waterproof?', 'Paddling out is the hard part. Then you fly!'] }, { surf: 1, r: 40, lines: ['The waves out east are the biggest.', 'Have you been to the island yet?'] }]; this.bathers.forEach((o, n) => { o.rx = n < 2 ? 20 : 30; o.ry = n < 2 ? 8 : 10; o.rx *= 1.4; o.ry *= 1.4; }); this.parts = []; this.puffs = []; this.drops = []; const fly = (x, y, rx, ry) => { const n = Math.random() * 6.3, k = Math.sqrt(Math.random()); return { x: x + Math.cos(n) * k * rx, y: y + Math.sin(n) * k * ry, p: Math.random() * 6.3, q: 0.45 + Math.random() * 0.5 }; };
    this.flies = [...Array(70)].map(() => ({ x: -440 + Math.random() * 2320, y: 200 + Math.random() * 760, p: Math.random() * 6.3, q: 0.6 + Math.random() * 0.9 }))
      .concat([...Array(32)].map(() => fly(-286, 660, 180, 130)), [...Array(10)].map(() => fly(-292, 345, 140, 100)), [[-70, 470], [-110, 200], [-420, 420], [-112, 640], [-240, 885], [-60, 815]].flatMap((q) => [fly(q[0], q[1], 45, 35), fly(q[0], q[1], 45, 35)]));
    const spots = Object.values(this.W.buildings).map((b) => [b.door[0], b.door[1] + 16]).concat(this.W.spots || []); this.spots = spots;
    this.folk = [0, 1, 2, 3, 4, 5].map((i) => { const q = spots[(i * 3 + 1) % spots.length]; return { i, x: q[0], y: q[1], d: 'd', t: -i * 0.7, wait: 1 + i * 0.6, walk: 0, path: [], v: [44, 34, 48, 62, 66, 46, 50, 42, 58, 40][i], z: 1, trips: 1 + i % 3 }; });
    // what people do, by season: row on the activity sheet, who, where, how fast; go = on the move, sea = in the water
    this.ACTS = {
      spring: [{ r: 0, p: 0, x: 262, y: 490, ms: 300, say: 'The tulips are doing great this year. Want one for your robot?' }, { r: 1, p: 1, go: 98, ms: 130 }, { r: 2, p: 2, x: 1168, y: 708, ms: 260, kite: 1, say: 'Hold on tight! The wind is perfect today.' }, { r: 3, p: 3, x: 812, y: 700, ms: 420, say: "I'm painting the lighthouse. Your robot can be in it too!" }, { r: 4, p: 4, x: 306, y: 862, ms: 520, say: 'Want a sandwich? I made one for the robot too. It has bolts in it.' }, { r: 5, p: 5, x: 588, y: 492, ms: 460, say: 'Say cheese! Those glasses look great on camera.' }, { r: 6, p: 0, go: 92, ms: 110 }, { r: 7, p: 1, x: 1130, y: 712, ms: 900, say: "It's a book about robots. The hero looks a lot like you." }],
      summer: [{ r: 0, p: 0, sea: [768, 372, 22, 34], ms: 190, day: 1, say: "Come on in, it's lovely!" }, { r: 1, p: 1, sea: [985, 545, 44, 6], ms: 420, day: 1, say: 'Floating is a sport too, you know.' }, { r: 2, p: 2, surf: 1, sea: [0, 0, 0, 0], ms: 160, day: 1 }, { r: 3, p: 3, sea: [925, 566, 16, 6], ms: 480, day: 1, say: 'Nice glasses! Do they work under water?' }, { r: 4, p: 4, x: 1142, y: 706, ms: 480, day: 1, say: 'This is the robotics lab. You can be the king!' }, { r: 5, p: 5, x: 812, y: 700, ms: 300, day: 1, say: 'Catch! Oh, your robot is good at this.' }, { r: 6, p: 0, x: 604, y: 672, ms: 560, say: 'Best ice cream in town. Try the pistachio.' }, { r: 7, p: 1, x: 1312, y: 716, ms: 1500, two: 1, day: 1, say: 'Shades on, world off. You get it.' }],
      autumn: [{ r: 0, p: 0, x: 306, y: 860, ms: 260, say: 'I rake, the wind unrakes. We have an agreement.' }, { r: 1, p: 5, x: 604, y: 694, ms: 330, say: 'Woohoo! Autumn!' }, { r: 2, p: 4, go: 40, ms: 200 }, { r: 3, p: 0, x: 826, y: 560, ms: 700, line: 1, say: 'Shhh. The fish are thinking about it.' }, { r: 4, p: 1, x: 1130, y: 712, ms: 800, say: 'Hot tea, cold air. Life is good, young man.' }, { r: 5, p: 5, x: 590, y: 672, ms: 240, say: 'This one is called Cool Glasses in A minor.' }, { r: 6, p: 2, go: 38, ms: 180 }, { r: 7, p: 5, x: 594, y: 494, ms: 420, say: 'An apple a day keeps the bugs away. The software ones too.' }],
      winter: [{ r: 0, p: 0, x: 296, y: 858, ms: 420, hold: 1, say: "Don't worry, I aim for the snowman." }, { r: 1, p: 1, x: 612, y: 700, ms: 2300, stay: 1, say: 'He needs sunglasses like yours!' }, { r: 2, p: 2, go: 42, ms: 180 }, { r: 3, p: 3, x: 1302, y: 712, skate: 1, ms: 190, say: 'Look, no hands! Well, almost.' }, { r: 4, p: 4, x: 812, y: 700, ms: 420, fire: 1, night: 1, say: 'Come closer, it is so warm here!' }, { r: 5, p: 5, go: 44, ms: 170, xmas: 1 }, { r: 6, p: 0, x: 606, y: 676, ms: 900, say: 'Hot chocolate with extra cream. The only right answer.' }, { r: 7, p: 1, x: 566, y: 492, ms: 420, say: 'I shovel, it snows. We have been doing this for years.' }] };
this.pets = [0, 2, 3].map((i) => { const q = spots[(i * 2 + 1) % spots.length]; return { i, dog: i > 1, x: q[0] + 26, y: q[1] + 8, d: 'r', t: 0, wait: 1 + i, walk: 0, path: [], v: [46, 40, 96, 78, 110][i], z: [0.8, 0.78, 0.95, 0.9, 0.74][i] }; });
    this.flock = null; this.pod = null; this.nextPod = 4; this.santa = null; this.nextSanta = 5; this.gifts = []; this.crab = (this.W.crab || []).map((q, i) => ({ x: q[0], y: q[1], a: q[0], p: i * 2 }));
    this.wild = [[5, 640, 440], [6, 1120, 902]].map((q, i) => { const p = [q[1], q[2]]; return { r: q[0], dog: true, x: p[0], y: p[1], d: 'r', t: 0, wait: 1 + i * 2, walk: 0, path: [], v: q[0] === 5 ? 92 : 15, i }; });
    this.moths = [[262, 470], [560, 440], [610, 500], [160, 590], [1080, 830], [700, 880], [320, 300], [-200, 560], [-60, 330], [-320, 820]].map((q, i) => ({ x: q[0], y: q[1], p: i * 2.3 }));
    // birds on the ground: they peck around and fly off when somebody comes close
    this.peck = [[5, 566, 598], [5, 588, 566], [1, 330, 470], [1, 690, 700], [0, 846, 520], [0, 1010, 688]].map((q, i) => ({ k: q[0], hx: q[1], hy: q[2], x: q[1], y: q[2], st: 0, t: i, dir: i % 2 ? 1 : -1, hop: 0 }));
    this.gulls = [0, 1, 2, 3, 4, 5].map((i) => ({ x: 700 + i * 210, y: 120 + (i % 4) * 70, v: i % 2 ? -26 : 32, p: i * 1.7 }));
    this.shade = [[100, 200, 260], [760, 520, 330], [1300, 90, 220], [-300, 520, 300], [1780, 640, 260]].map((c) => ({ x: c[0], y: c[1], r: c[2] }));
    const now = this.pick();
    this.state = { gym: 0, flipped: false, season: now.season, theme: now.theme, game: now.game, room: '', stageH: '920px' };
  }
  // walk map rows are packed, six squares to a character
  unpack() { const A = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789-_', n = this.G.cols; ['by', 'sea'].forEach((k) => Object.keys(this.G[k]).forEach((s) => { this.G[k][s] = this.G[k][s].map((r) => r.length === n ? r : r.replace(/./g, (c) => A.indexOf(c).toString(2).padStart(6, '0')).slice(0, n).replace(/0/g, '#').replace(/1/g, '.')); })); }
  componentDidMount() {
    this.isTown = true; this.listen(); this.touch(); this.wire();
    this.mq = window.matchMedia('(prefers-reduced-motion: reduce)');
    this.fit = () => this.layout(); this.ro = new ResizeObserver(this.fit);
    if (this.stage) { this.ro.observe(this.stage); const nb = this.stage.closest('.site').querySelector('.nav'); if (nb) this.ro.observe(nb); }
    window.addEventListener('resize', this.fit);
    if (document.fonts && document.fonts.ready) document.fonts.ready.then(this.fit);
    this.mode(); this.turn();
    // project animations start after the first picture, so that they never hold it up
    const st = this.stage.closest('.site'), go = () => { st.setAttribute('data-go', '1'); window.removeEventListener('scroll', go); }; window.addEventListener('scroll', go, { passive: true }); this.lazy = setTimeout(go, 1500);
    // a link such as Main#projects lands on that section of the ordinary page
    const h = (window.location.hash || '').slice(1); if (h && !this.state.game) this.later = setTimeout(() => this.jump(h), 400);
    let last = 0, acc = 0;
    // no frames are asked for on the ordinary page or inside a room; componentDidUpdate wakes the loop again
    const loop = (t) => { if (!this.playing()) { this.raf = 0; last = 0; return; } this.raf = requestAnimationFrame(loop); const dt = last ? Math.min(0.08, (t - last) / 1000) : 0; last = t; acc += dt; if (acc < 0.03) return; const q = acc; acc = 0; if (!this.ready) return; this.turn(); if (this.veil) { this.held = null; this.keys = []; this.bot.t = 0; } else if (this.mq && this.mq.matches && !this.held && this.me.mode !== 'keys') return; this.step(q); if (this.live) { this.sky(q); this.light(); } this.frame(q); };
    this.wake = () => { if (!this.raf) this.raf = requestAnimationFrame(loop); };
    this.onMq = () => { cancelAnimationFrame(this.raf); if (this.mq.matches && this.ready) this.frame(0); this.raf = requestAnimationFrame(loop); };
    if (this.mq.addEventListener) this.mq.addEventListener('change', this.onMq);
    this.onMq();
  }
  componentDidUpdate() { this.mode(); this.layout(); this.turn(); if (this.wake) this.wake(); }
  // the town only runs while game mode is on and nobody is inside a building
  playing() { return !!this.state.game && !this.state.room; }
  // the picture of the town follows the season and time that are switched on, whoever switched them
  turn() {
    const n = this.key() + (this.state.game ? '+' : '-'); if (this.asked === n || !this.stage) return; this.asked = n;
    if (!this.state.game) { if (this.veil && this.veilIn) this.unveil(true); this.still(); return; }
    this.stage.style.backgroundImage = ''; this.seed();
    this.load().then(() => {
      if (!this.live || !this.state.game) return; if (this.cv) this.cv.style.backgroundImage = 'none';
      if (!this.ready) { this.ready = true; this.layout(); this.hello = setTimeout(() => { if (!this.playing()) return; this.emote('wave', 2.2); this.say('Hi! Walk into a door, or tap a sign, to look inside. The robot comes along.', this.me, 7000); }, this.veil ? 1900 : 700); }
      this.frame(0);
    });
  }
  // the ordinary page: the same town as a quiet picture, without anybody to steer
  still() {
    const k = this.key(), url = this.A.map[k], tiny = this.tiny[k], st = this.stage; this.hush(); this.quiet(); this.keys = []; this.held = null;
    if (tiny && !this.img['map_' + k]) st.style.backgroundImage = 'url(' + tiny + ')';
    this.pic(url, 'map_' + k).then(() => { const net = navigator.connection; if (!(net && (net.saveData || /2g/.test(net.effectiveType)))) { this.pic(this.A.hero[this.state.season], 'hero_' + this.state.season); this.pic(this.A.robot[this.state.season], 'robot_' + this.state.season); } if (this.key() !== k || this.state.game) return; st.style.backgroundImage = 'url("' + url + '")'; this.drawEnd(k); if (k === 'autumn_night') this.stillSpook(k, url); });
  }
  // the quiet picture gets the same pumpkins, skeletons, cat and ghost as the game, in the same spots
  stillSpook(k, url) {
    const show = () => { if (this.key() === k && !this.state.game && this.stillArt) this.stage.style.backgroundImage = 'url("' + this.stillArt + '")'; };
    if (this.stillArt) { show(); return; }
    this.pic(this.A.spooky, 'spooky').then(() => {
      const m = this.img['map_' + k]; if (this.stillArt) { show(); return; } if (this.stillBusy || !m || this.key() !== k || this.state.game) return;
      this.unhaunt(); this.spook = null; const q = this.haunt(), a = this.spookArt(); if (!a) return;
      const c = document.createElement('canvas'); c.width = m.width; c.height = m.height; const g = c.getContext('2d'); g.drawImage(m, 0, 0); g.scale(m.width / 2400, m.width / 2400); g.translate(480, 0); g.imageSmoothingEnabled = false;
      const put = (o, col, row, light) => { g.fillStyle = 'rgba(12,8,34,0.38)'; g.beginPath(); g.ellipse(o.x, o.y - 1, 13, 4, 0, 0, 6.3); g.fill(); this.spr(g, a, col, row, o.x, o.y, light); };
      q.lamps.forEach((o, i) => { put(o, i % 4, 0, 0.6); g.drawImage(a.face, (i % 4) * 112, 0, 112, 104, o.x - 28, o.y - 50, 56, 52); });
      q.bones.forEach((o, i) => put(o, i === 1 ? 3 : 1, i === 1 ? 3 : 2, 0.4)); if (q.cat) put(q.cat, 0, 5, 0.3); if (q.hand) put(q.hand, 2, 6, 0.35);
      g.globalAlpha = 0.72; this.spr(g, a, 0, 4, 250, 420, 0.25);
      // the working sheets and the big canvas are not needed once the picture is made
      this.spk = null; a.dim.width = a.face.width = 0; this.stillBusy = true;
      try { c.toBlob((b) => { this.stillBusy = false; c.width = c.height = 0; if (b) { this.stillArt = URL.createObjectURL(b); show(); } }, 'image/webp', 0.86); } catch (e) { this.stillBusy = false; }
    });
  }
  // switching between the game, a room and the ordinary page
  mode() {
    const g = !!this.state.game, room = g ? this.state.room : '', was = this.was; if (was && was.g === g && was.room === room) return; this.was = { g, room };
    const html = document.documentElement; html.style.overflow = g && !room ? 'hidden' : '';
    if (!was) { if (g) this.comeOut(); return; }
    if (was.g !== g) { this.asked = null; this.hush(); this.quiet(); window.scrollTo(0, 0); if (g && !this.ready) this.comeOut(); if (!g) this.release(); }
    if (g && room) window.scrollTo(0, 0);
    if (g && !room) { window.scrollTo(0, 0); this.layout(); if (this.ready) this.frame(0); this.focus(); }
  }
  focus() { if (this.cv && this.cv.focus) this.cv.focus({ preventScroll: true }); }
  // back on the ordinary page: give back the working canvases; light(), sp() and waves() rebuild them when the game returns
  release() {
    const free = (v) => [].concat(v).forEach((q) => { const c = q && (q.c || q); if (c && c.getContext) c.width = c.height = 0; });
    Object.keys(this.img).forEach((k) => { if (/[*+]$/.test(k) || /^props_/.test(k)) { free(this.img[k]); delete this.img[k]; } });
    free([this.base, this.wv, this.seaAll, this.bandImg, this.old]); this.base = this.wv = this.wvOk = this.seaAll = this.seaAllM = this.bandImg = this.bandOf = this.bandCuts = this.bandTrees = this.lit0 = this.iceK = this.old = null;
  }
  // coming back from a project page, he steps out of the door he went in by
  // game mode switched on here: he and the robot step off the About me card, turn into white shapes and shrink into their places in the town
  shrinkIn() {
    if (this.veil) return true;
    const root = this.stage && this.stage.closest('.site'), fig = root && root.querySelector('.face.front .me');
    if ((this.mq && this.mq.matches) || !fig) return false;
    const css = getComputedStyle(root), col = (k, d) => css.getPropertyValue(k).trim() || d, ink = col('--ink', '#23284a'), c1 = col('--tint', '#e6f7ee'), c2 = col('--card', '#ffffff');
    const v = this.veil = document.body.appendChild(document.createElement('div')); v.className = 'shrink'; v.setAttribute('aria-hidden', 'true'); v.style.cssText = 'position:fixed;left:0;top:0;right:0;bottom:0;z-index:1000;overflow:hidden';
    const still = (e) => e.preventDefault(); v.addEventListener('wheel', still, { passive: false }); v.addEventListener('touchmove', still, { passive: false });
    const timers = [], later = (ms, fn) => timers.push(setTimeout(() => { if (this.veil === v) fn(); }, ms)), enter = () => { if (!this.veilIn) { this.veilIn = true; this.choose({ game: true }); } };
    let w0 = 0, h0 = 0; const turned = () => { if (w0 && (window.innerWidth !== w0 || Math.abs(window.innerHeight - h0) > 120)) drop(); };
    // the game is switched on however this ends; quiet is for when somebody switched it off again
    const drop = (quiet) => { timers.forEach(clearTimeout); window.removeEventListener('resize', turned); fig.style.visibility = ''; v.remove(); if (this.veil === v) this.veil = null; if (quiet !== true) enter(); };
    this.veilIn = false; this.unveil = drop; window.addEventListener('resize', turned); later(12000, drop);
    const s = this.state.season, A = this.A, n = this.key(), got = Promise.all([this.pic(A.hero[s], 'hero_' + s), this.pic(A.robot[s], 'robot_' + s)]);
    this.pic(A.map[n], 'map_' + n); this.pic(A.cut[s], 'cut_' + s); this.pic(A.sea[s], 'sea_' + s);
    const flip = this.state.flipped; if (flip) this.setState({ flipped: false });
    const boxes = [...fig.querySelectorAll('.fr')], pics = boxes.map((b) => b.querySelector('img'));
    const make = (w, h) => Object.assign(document.createElement('canvas'), { width: w, height: h });
    const tone = (src, fill) => { const c = make(src.width, src.height), g = c.getContext('2d'); g.drawImage(src, 0, 0); g.globalCompositeOperation = 'source-in'; g.fillStyle = fill; g.fillRect(0, 0, c.width, c.height); return c; };
    // a white shape with a thin edge, so that it shows on light ground too
    const ghost = (src, o) => { const c = make(src.width, src.height), g = c.getContext('2d'), d = tone(src, ink); [[-o, 0], [o, 0], [0, -o], [0, o], [-o, -o], [o, -o], [-o, o], [o, o]].forEach((q) => g.drawImage(d, q[0], q[1])); g.drawImage(tone(src, '#eef3ff'), 0, 0); return c; };
    // one figure: its colours with the white shape on top, placed by its top left corner
    const actor = (src, w, h, x, y, white, smooth) => { const d = v.appendChild(document.createElement('div')); d.style.cssText = 'position:absolute;left:0;top:0;width:' + w + 'px;height:' + h + 'px;transform-origin:0 0;transform:translate(' + x + 'px,' + y + 'px)';
      const top = ghost(src, Math.max(1, Math.round(1.5 * src.width / w))); [src, top].forEach((c) => { c.style.cssText = 'position:absolute;left:0;top:0;width:100%;height:100%;image-rendering:' + (smooth ? 'auto' : 'pixelated'); d.appendChild(c); }); top.style.opacity = white; top.style.transition = 'opacity .25s'; return { d, top }; };
    const lift = () => {
      if (this.veil !== v) return; if (pics.length < 2 || pics.some((i) => !i || !i.naturalWidth)) { drop(); return; }
      w0 = window.innerWidth; h0 = window.innerHeight;
      const bg = v.appendChild(document.createElement('div')); bg.style.cssText = 'position:absolute;left:0;top:0;right:0;bottom:0;opacity:0;transition:opacity .45s;background:repeating-linear-gradient(0deg,' + c1 + ' 0 22px,' + c2 + ' 22px 44px)';
      const at0 = boxes.map((b) => b.getBoundingClientRect()), big = pics.map((i, k) => { const w = i.naturalWidth / 8, c = make(w, i.naturalHeight), r = at0[k]; c.getContext('2d').drawImage(i, 0, 0, w, i.naturalHeight, 0, 0, w, i.naturalHeight); return actor(c, r.width, r.height, r.left, r.top, 0, true); });
      fig.style.visibility = 'hidden'; requestAnimationFrame(() => requestAnimationFrame(() => { bg.style.opacity = 1; }));
      later(520, () => { big.forEach((a) => { a.top.style.opacity = 1; }); });
      later(880, () => got.then(() => {
        if (this.veil !== v) return; const R = this.W.hero.robot; if (!this.img['hero_' + s] || !this.img['robot_' + s]) { drop(); return; }
        // the walking sprites take over at the same height, standing on the same spot: [sheet, w, h, row, foot x, foot y, head y]
        const L = [['hero_' + s, 64, 70, this.HR.idle_down[0], 32, 66, { winter: 8, spring: 13, summer: 13, autumn: 11 }[s]], ['robot_' + s, R.w, R.h, R.d, R.w / 2, R.h - 2, s === 'winter' ? 5 : 9]];
        // where the feet, the head and the middle of the body are inside a waving frame
        const F = [[0.62, 0.995, 0.007], [0.571, 0.928, 0.009]];
        const small = L.map((q, k) => { const [name, w, h, row, fx, fy, hy] = q, r = at0[k], K = 0.66 * r.height * (F[k][1] - F[k][2]) / (fy - hy), ay = k ? (fy + hy) / 2 : fy, by = k ? (F[k][1] + F[k][2]) / 2 : F[k][1], c = make(w * 4, h * 4); c.getContext('2d').drawImage(this.sp(name), 0, row * h * 2, w * 2, h * 2, 0, 0, w * 4, h * 4);
          const a = actor(c, w * K, h * K, r.left + F[k][0] * r.width - fx * K, r.top + by * r.height - ay * K, 1, false); big[k].d.remove(); return { ...a, K, fx, fy }; });
        if (this.me && !this.me.swim) this.me.d = 'd'; if (this.bot) this.bot.d = 'd';
        enter(); const t0 = Date.now(), go = () => {
          if (this.veil !== v) return;
          if (!(this.ready && this.state.game && this.live === this.key() && this.cv && this.cv.width) || Date.now() - t0 < 260) { if (Date.now() - t0 < 6000) requestAnimationFrame(go); else drop(); return; }
          const r = this.cv.getBoundingClientRect(), z = this.s, m = this.me, b = this.bot, at = (wx, wy) => [r.left + (wx - this.cam) * z, r.top + (wy - (this.camY || 0)) * z];
          [[at(m.x, m.y), z], [at(b.x, b.y - 3), z * R.z]].forEach((t, k) => { const a = small[k], q = t[1] / a.K; a.d.style.transition = 'transform .85s steps(8, end)'; a.d.style.transform = 'translate(' + (t[0][0] - a.fx * a.K * q) + 'px,' + (t[0][1] - a.fy * a.K * q) + 'px) scale(' + q + ')'; });
          later(900, () => { small.forEach((a) => { a.top.style.opacity = 0; }); bg.style.opacity = 0; });
          later(1420, drop);
        };
        requestAnimationFrame(go);
      }));
    };
    // bring the card to the middle of the screen, then wait until the page is still
    later(flip ? 750 : 0, () => { fig.scrollIntoView({ behavior: 'smooth', block: 'center' }); const t0 = Date.now(); let last = null, same = 0; const wait = () => { if (this.veil !== v) return; const y = fig.getBoundingClientRect().top; same = last !== null && Math.abs(y - last) < 0.5 ? same + 1 : 0; last = y; if ((same >= 8 && Date.now() - t0 > 250) || Date.now() - t0 > 1600) Promise.all(pics.map((i) => i && i.decode ? i.decode().catch(() => {}) : 0)).then(lift); else requestAnimationFrame(wait); }; requestAnimationFrame(wait); });
    return true;
  }
  comeOut() {
    let k = null; try { k = sessionStorage.getItem('ak-door'); } catch (e) {} const b = k && this.W.buildings[k]; if (!b) return;
    const q = this.close('by', b.door[0], b.door[1]); const m = this.me; m.x = q[0]; m.y = q[1]; m.d = 'd'; m.path = []; m.mode = 'idle'; this.bot.x = m.x + 34; this.bot.y = m.y + 2; this.trail = []; this.camY = undefined; this.doorNo = k; this.entered = k;
  }
  // ---- doors: walking into one asks whether to go in
  door(k) { const b = this.W.buildings[k], s = this.state.season, c = this.doorAt || (this.doorAt = {}); if (!c[s + k]) { const wet = this.wet; this.wet = false; c[s + k] = this.close('by', b.door[0], b.door[1]); this.wet = wet; } return c[s + k]; }
  atDoor() { const m = this.me; return Object.keys(this.W.buildings).find((k) => { const q = this.door(k); return Math.abs(m.x - q[0]) < 20 && m.y - q[1] < 13 && q[1] - m.y < 9; }) || null; }
  place(k) { return { about: 'About me', projects: 'Projects', more: 'More builds', hackathons: 'Hackathons', research: 'Research', resume: 'Experience & Education', contact: 'Contact' }[k] || k; }
  askDoor(k) {
    const m = this.me; m.path = []; m.then = null; m.mode = 'idle'; m.t = 0; m.d = 'u'; this.doorNo = k; this.asking = 'door'; this.doorK = k; this.tapT = this.tt; this.say('', m, 1); this.talkT = 0;
    if (this.ask) { this.ask.style.visibility = 'visible'; this.ask.querySelector('p').textContent = 'Go to ' + this.place(k) + '?'; this.mark(0); } this.tags();
  }
  enter(k) {
    this.hush(); this.quiet(); this.keys = []; this.held = null; this.entered = k; try { sessionStorage.setItem('ak-door', k); } catch (e) {}
    try { window.history.pushState({ akRoom: k }, ''); this.pushed = true; } catch (e) { this.pushed = false; }
    this.setState({ room: k, flipped: false });
  }
  leaveRoom(fromHistory) { if (!this.state.room) return; if (!fromHistory && this.pushed) { this.pushed = false; try { window.history.back(); } catch (e) {} } this.pushed = false; this.doorNo = this.entered; this.me.d = 'd'; this.me.t = 0; this.setState({ room: '' }); }
  // ---- the ordinary page: section links and which one is being read
  jump(id) { this.picked = id === 'top' ? null : id; if (id === 'about' || id === 'skills') { this.turnCard(id === 'skills'); id = 'about'; } const root = this.stage && this.stage.closest('.site'); if (!root) return; const el = id === 'top' ? null : root.querySelector('#' + id); if (el) el.scrollIntoView({ behavior: this.mq && this.mq.matches ? 'auto' : 'smooth', block: 'start' }); else window.scrollTo({ top: 0, behavior: this.mq && this.mq.matches ? 'auto' : 'smooth' }); }
  // the About me card: its back holds the languages and skill badges
  turnCard(back) { this.setState({ flipped: back }); setTimeout(() => this.spy(), 60); }
  flipCard(e) { const t = e.target, b = t.closest('button, a'); if (b ? !b.classList.contains('flipbtn') : t.closest('.case, .open') || String(window.getSelection && window.getSelection()).length) return; this.turnCard(!this.state.flipped); }
  spy() {
    if (this.state.game) return; const root = this.stage.closest('.site'), side = root.querySelector('.side'); if (!side) return; let now = 'top';
    const line = (window.innerHeight || 900) * 0.4; [...root.querySelectorAll('main > section[id]')].forEach((e) => { if (e.getBoundingClientRect().top < line) now = e.id; });
    if (window.innerHeight + window.scrollY > document.documentElement.scrollHeight - 4) { const e = this.picked && root.querySelector('#' + this.picked); now = e && e.getBoundingClientRect().top >= 0 ? this.picked : 'contact'; }
    if (now === 'about' && this.state.flipped) now = 'skills'; if (side.dataset.at === now) return; side.dataset.at = now;
    side.querySelectorAll('a').forEach((a) => { const on = a.dataset.to === now; if (on) { a.setAttribute('aria-current', 'true'); if (side.scrollWidth > side.clientWidth) side.scrollTo({ left: a.offsetLeft - side.clientWidth / 2 + a.offsetWidth / 2, behavior: 'smooth' }); } else a.removeAttribute('aria-current'); });
  }
  wire() {
    this.onScroll = () => this.spy(); window.addEventListener('scroll', this.onScroll, { passive: true });
    // project pictures are fetched only when their card is about to scroll into view
    { const L = document.querySelectorAll('.dio'), show = (e) => e.setAttribute('data-seen', ''); if (window.IntersectionObserver) { this.eye = new IntersectionObserver((q) => q.forEach((o) => { if (o.isIntersecting) { show(o.target); this.eye.unobserve(o.target); } }), { rootMargin: '300px' }); L.forEach((e) => this.eye.observe(e)); } else L.forEach(show); }
    this.onPop = () => { if (this.state.room) this.leaveRoom(true); }; window.addEventListener('popstate', this.onPop);
    this.onShow = (e) => { if (e.persisted && this.state.room) this.leaveRoom(); }; window.addEventListener('pageshow', this.onShow);
    // the arrow keys work straight away, without clicking on the town first
    const outside = (e) => this.stage && !this.stage.contains(e.target) && (e.target === document.body || e.target === document.documentElement);
    this.onKey = (e) => {
      if (this.state.game && this.state.room && e.key === 'Escape') { this.leaveRoom(); return; }
      if (!this.playing() || !outside(e)) return; const h = this.vals || this.renderVals(); h.keyDown({ key: e.key, repeat: e.repeat, target: this.cv, preventDefault: () => e.preventDefault() });
    };
    this.onKeyUp = (e) => { if (this.playing()) { const h = this.vals || this.renderVals(); h.keyUp({ key: e.key }); } };
    window.addEventListener('keydown', this.onKey); window.addEventListener('keyup', this.onKeyUp);
    this.onPress = (e) => { const b = e.detail && e.target.closest && e.target.closest('.sw-row button'); if (b) b.blur(); }; document.addEventListener('click', this.onPress);
    this.drop = () => { this.keys = []; this.held = null; }; window.addEventListener('blur', this.drop);
  }
  unwire() { if (this.veil) { this.veil.remove(); this.veil = null; } window.removeEventListener('scroll', this.onScroll); window.removeEventListener('popstate', this.onPop); window.removeEventListener('pageshow', this.onShow); window.removeEventListener('keydown', this.onKey); window.removeEventListener('keyup', this.onKeyUp); document.removeEventListener('click', this.onPress); window.removeEventListener('blur', this.drop); window.removeEventListener('resize', this.fit); document.documentElement.style.overflow = ''; }
  // everybody else joins as soon as their pictures are there
  rest(s) { const A = this.A, L = [[A.npc[s], 'npc_' + s], [A.act[s], 'act_' + s], [A.pets, 'pets'], [A.birds, 'birds'], [A.wild, 'wild'], [A.swim[s], 'swim_' + s]]; if (s === 'summer') L.push([A.beach, 'beach']); if (s === 'winter') L.push([A.seals, 'seals']); this.wildSheets(s).forEach((n) => A.wx && A.wx[n] && L.push([A.wx[n], 'wx_' + n])); if (this.xmas && s === 'winter') L.push([A.santa_fly, 'santa_fly'], [A.santa_vert, 'santa_vert'], [A.gifts, 'gifts']); return Promise.all(L.map((q) => this.pic(q[0], q[1]))); }
  // fetch the other pictures quietly, so that a switch is instant
  ahead() { return Promise.resolve(); }
  componentWillUnmount() { this.unlisten(); this.unwire(); cancelAnimationFrame(this.raf); clearTimeout(this.later); clearTimeout(this.lazy); clearTimeout(this.bt); clearTimeout(this.hello); clearTimeout(this.pre); clearInterval(this.ty); if (this.ro) this.ro.disconnect(); if (this.mq && this.mq.removeEventListener) this.mq.removeEventListener('change', this.onMq); }
  key() { return this.state.season + '_' + this.state.theme; }
  pic(url, name) { return this.img['#' + name] || (this.img['#' + name] = new Promise((ok) => { const i = new Image(); i.onload = () => { this.img[name] = i; ok(); }; i.onerror = ok; i.src = url; })); }
  load() {
    const n = this.key(), s = this.state.season, A = this.A;
return Promise.all([this.pic(A.map[n], 'map_' + n), this.pic(A.cut[s], 'cut_' + s), this.pic(A.hero[s], 'hero_' + s), this.pic(A.robot[s], 'robot_' + s), this.pic(A.sea[s], 'sea_' + s)]).then(() => {
      if (n !== this.key() || !this.state.game) return;
      if (this.live && this.live !== n && !(this.mq && this.mq.matches)) { const o = document.createElement('canvas'); o.width = this.cv.width; o.height = this.cv.height; o.getContext('2d').drawImage(this.cv, 0, 0); this.old = o; this.fx = 0; }
      this.live = n; this.forget(n); this.settle(); this.sw = 0; this.lit0 = null; this.sky(0); this.light(); this.drawEnd(n); this.rest(s); clearTimeout(this.pre); this.pre = setTimeout(() => this.ahead(), 2600);
    });
  }
  // another season, other ground: if he is now inside something, or in the ice, he steps to the nearest open spot
  settle() { const m = this.me; if (!m) return; const C = this.G.cell, kind = m.swim ? 'sea' : 'by', row = this.G[kind][this.state.season][Math.floor(m.y / C)];
    if (this.asking === 'swim' && this.ask) this.ask.querySelector('p').textContent = this.swimText();
    if (row && row[Math.floor((m.x + 480) / C)] === '.') { this.unstick(); return; } const q = this.close(kind, m.x, m.y); if (!q) return; if (this.asking) this.hush(); m.x = q[0]; m.y = q[1]; m.path = []; m.then = null; m.mode = 'idle'; this.bot.x = m.x + 34; this.bot.y = m.y + 2; this.trail = []; }
  // everything he can walk behind: the same pixels as the map, cut out with a mask
  cuts(n, s) { const own = this.live === n && this.base, m = own ? this.base : this.img['map_' + n], a = this.img['cut_' + s], o = this.img['props_' + n]; if (!m || !a || (o && !own)) return; const L = this.W.cuts ? this.W.cuts[s] || this.W.props : this.W.props, B = own ? this.bs() : 1, Z = this.bs(); this.img['props_' + n] = L.map((p, i) => { const old = o && o[i] && o[i].c, c = old || document.createElement('canvas'); if (!old) { c.width = p.w * Z; c.height = p.h * Z; } const g = c.getContext('2d'); g.imageSmoothingEnabled = false; g.globalCompositeOperation = 'source-over'; g.clearRect(0, 0, c.width, c.height); g.drawImage(a, p.ax, p.ay, p.w, p.h, 0, 0, c.width, c.height); g.globalCompositeOperation = 'source-in'; g.drawImage(m, (p.x + 480) * B, p.y * B, p.w * B, p.h * B, 0, 0, c.width, c.height); return { p, c }; }); }
  band(m, k) {
    const L = this.img['props_' + k]; if (!L) return null; if (this.bandOf === m && this.bandCuts === L && (this.bandV === this.baseV || this.tt - this.bandT < 0.4)) return this.bandImg; /* the light repaints the picture in place */
    // only whole trees: the ones standing in front of the others, which look the same from left and right
    const whole = o => { const w = o.c.width, h = o.c.height, d = o.c.getContext('2d').getImageData(0, 0, w, h).data; let both = 0, any = 0; for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) { const a = d[(y * w + x) * 4 + 3] > 128, r = d[(y * w + w - 1 - x) * 4 + 3] > 128; if (a || r) any++; if (a && r) both++; } return any ? both / any : 0; };
    const t = this.bandTrees && this.bandTreesOf === L ? this.bandTrees : L.filter(o => /^tree_\d+$/.test(o.p.name) && o.p.h >= 92 && o.p.w >= 70 && o.p.w <= 100).map(o => [whole(o), o]).sort((a, r) => r[0] - a[0]).slice(0, 6).map(a => a[1]); if (!t.length) return null; this.bandTrees = t; this.bandTreesOf = L;
    const q = m.width / 2400, z = 0.75, b = this.bandImg || document.createElement('canvas'); b.width = 2400 * z; b.height = 440 * z;
    const g = b.getContext('2d'); g.setTransform(z, 0, 0, z, 480 * z, 340 * z);
    const can = (w, h) => { const c = document.createElement('canvas'); c.width = w; c.height = h; return c; };
    let seed = 7; const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
    // small copy of the map's top rows (1 px = 4 world px) to read colours from
    const lw = 600, lh = 60, low = can(lw, lh), lg = low.getContext('2d', { willReadFrequently: true }); lg.drawImage(m, 0, 0, 2400 * q, 240 * q, 0, 0, lw, lh);
    const px = lg.getImageData(0, 0, lw, lh).data, at = (x, y) => { const i = (y * lw + x) * 4; return [px[i], px[i + 1], px[i + 2]]; };
    const med = (x0, x1, y0, y1) => { const v = [[], [], []]; for (let y = y0; y < y1; y++) for (let x = x0; x < x1; x++) at(x, y).forEach((c, j) => v[j].push(c)); return v.map(a => a.sort((p, r) => p - r)[a.length >> 1]); };
    const X = x => Math.round((x + 480) / 4);
    // ---- open sea: flat colour that follows the map, then soft patches of clear water or ice from all over it
    const tile = (x, w) => { for (let i = 0, y = -4; y > -384; i++, y -= 44) { g.save(); if (i % 2) { g.translate(0, y); g.drawImage(m, (x + 480) * q, 40 * q, w * q, 44 * q, x, 0, w, 44.5); } else { g.translate(0, y + 44); g.scale(1, -1); g.drawImage(m, (x + 480) * q, 40 * q, w * q, 44 * q, x, 0, w, 44.5); } g.restore(); } };
    tile(650, 165);
    const bins = 16, sx0 = 740, sw = 1180, cols = can(bins, 1), cg = cols.getContext('2d');
    for (let i = 0; i < bins; i++) { cg.fillStyle = 'rgb(' + med(X(sx0 + i * sw / bins), X(sx0 + (i + 1) * sw / bins), 1, 14).join(',') + ')'; cg.fillRect(i, 0, 1, 1); }
    const sea = can(sw * z, 380 * z), sg = sea.getContext('2d'); sg.imageSmoothingEnabled = true; sg.drawImage(cols, 0, 0, bins, 1, 0, 0, sea.width, sea.height);
    const PW = 96, PH = 56, ok = [];
    for (let y = 2; y < lh - PH / 4; y += 5) for (let x = X(770); x < X(1900) - PW / 4; x += 7) { const mid = med(x, x + PW / 4, y, y + PH / 4); let worst = 0; for (let v = y; v < y + PH / 4; v++) for (let u = x; u < x + PW / 4; u++) { const c = at(u, v); worst = Math.max(worst, Math.abs(c[0] - mid[0]) + Math.abs(c[1] - mid[1]) + Math.abs(c[2] - mid[2])); } if (worst < 90) ok.push([x * 4 - 480, y * 4]); }
    if (ok.length) {
      const one = can(PW * z, PH * z), og = one.getContext('2d');
      sg.globalAlpha = .65;
      for (let dy = -28; dy < 380; dy += 26) for (let dx = -40; dx < sw; dx += 44) {
        const ax = sx0 + dx + (rnd() - .5) * 30; let near = ok.filter(p => Math.abs(p[0] - ax) < 220); if (!near.length) near = ok; const p = near[rnd() * near.length | 0];
        og.globalCompositeOperation = 'source-over'; og.clearRect(0, 0, one.width, one.height); og.save(); if (rnd() < .5) { og.translate(one.width, 0); og.scale(-1, 1); } og.drawImage(m, (p[0] + 480) * q, p[1] * q, PW * q, PH * q, 0, 0, one.width, one.height); og.restore();
        og.globalCompositeOperation = 'destination-in'; og.save(); og.translate(one.width / 2, one.height / 2); og.scale(one.width / 2, one.height / 2); const f = og.createRadialGradient(0, 0, .25, 0, 0, 1); f.addColorStop(0, '#000'); f.addColorStop(1, 'rgba(0,0,0,0)'); og.fillStyle = f; og.fillRect(-1, -1, 2, 2); og.restore();
        sg.drawImage(one, (dx + (ax - sx0 - dx)) * z, (dy + (rnd() - .5) * 16) * z);
      }
    }
    sg.globalAlpha = 1;
    // it fades into the real picture at the top of the map, and in from the shore on the left
    sg.globalCompositeOperation = 'destination-out'; let f = sg.createLinearGradient(0, 342 * z, 0, 380 * z); f.addColorStop(0, 'rgba(0,0,0,0)'); f.addColorStop(1, '#000'); sg.fillStyle = f; sg.fillRect(0, 342 * z, sea.width, 38 * z);
    f = sg.createLinearGradient(0, 0, 50 * z, 0); f.addColorStop(0, '#000'); f.addColorStop(1, 'rgba(0,0,0,0)'); sg.fillStyle = f; sg.fillRect(0, 0, 50 * z, sea.height);
    g.drawImage(sea, sx0, -340, sw, 380);
    // ---- the forest: dark ground that fades out over the map's first rows, the road, then staggered trees
    const dark = med(X(-440), X(-60), 1, 14).map(c => Math.round(c * .72)).join(',');
    [[-480, 793], [387, 263]].forEach(([x, w]) => { g.fillStyle = 'rgb(' + dark + ')'; g.fillRect(x, -340, w, 336); const f = g.createLinearGradient(0, -4, 0, 24); f.addColorStop(0, 'rgba(' + dark + ',1)'); f.addColorStop(1, 'rgba(' + dark + ',0)'); g.fillStyle = f; g.fillRect(x, -4, w, 28); });
    tile(313, 74);
    let n = 0; const stand = (x, fy) => { const o = t[(n += 5) % t.length], p = o.p, cx = x + (n * 37) % 19 - 9; if (cx + p.w / 2 > 330 && cx - p.w / 2 < 370) return; if (cx > 662 - (n % 2) * 34) return; g.drawImage(o.c, cx - p.w / 2, fy + (n * 23) % 13 - 6 - p.h, p.w, p.h); };
    for (let row = 0, fy = -262; fy <= 28; fy += 34, row++) for (let x = -500 + (row % 3) * 20; x < 700; x += 56) stand(x, fy);
    for (let x = -492; x < 700; x += 44) stand(x, 52 + Math.round(rnd() * 24));
    // and along both sides of the road and the shore, so the ground never ends in a straight line
    for (let fy = -250; fy <= 40; fy += 46) [[330, -1], [370, 1], [668, -1]].forEach(([x, side]) => { const o = t[(n += 5) % t.length], p = o.p; g.drawImage(o.c, x + side * p.w / 2 - (p.w / 2) + side * ((n * 13) % 7), fy + (n * 23) % 13 - 6 - p.h, p.w, p.h); });
    g.setTransform(z, 0, 0, z, 480 * z, 340 * z); const sky = g.createLinearGradient(0, -340, 0, -270); sky.addColorStop(0, this.W.skyTop[k]); sky.addColorStop(1, this.W.skyTop[k] + '00'); g.fillStyle = sky; g.fillRect(-480, -340, 2400, 70);
    this.bandOf = m; this.bandCuts = L; this.bandV = this.baseV; this.bandT = this.tt; return this.bandImg = b;
  }
  drawEnd(k) { k = k || this.live; const e = this.endEl, m = this.img['map_' + k]; if (!e || !m) return; const c = e.getContext('2d'); c.fillStyle = this.W.skyTop[k]; c.fillRect(0, 0, 1440, 420); const z = m.width / 2400; c.drawImage(m, 480 * z, 0, 1440 * z, 190 * z, 0, 230, 1440, 190); const f = c.createLinearGradient(0, 230, 0, 292); f.addColorStop(0, this.W.skyTop[k]); f.addColorStop(1, this.W.skyTop[k] + '00'); c.fillStyle = f; c.fillRect(0, 230, 1440, 62); }
  // sun and moon rise on the right and set on the left, by the visitor's clock; p goes from 0 to 1
  clockP() {
    let h = new Date().getHours() + new Date().getMinutes() / 60;
    const [a, b] = { winter: [8, 17], spring: [6, 20], summer: [5, 22], autumn: [7, 18] }[this.state.season], day = h >= a && h < b, want = this.state.theme === 'day'; if (day !== want) h = (h + 12) % 24;
    const p = want ? (h - a) / (b - a) : ((h - b + 24) % 24) / (24 - b + a); return Math.max(0.05, Math.min(0.95, p));
  }
  sky(dt) { this.sw = Math.min(1, (this.sw || 0) + dt / 7); const e = this.sw < 1 && !(this.mq && this.mq.matches) ? 1 - Math.pow(1 - this.sw, 2.2) : 1; if (e === 1 && this.tt - (this.cpT || -99) > 20) { this.cpT = this.tt; this.cp = this.clockP(); } if (e < 1 || this.cp === undefined) { if (this.cpK !== this.live) { this.cpK = this.live; this.cp = this.clockP(); } } this.sp0 = 0.03 + ((this.cp || 0.5) - 0.03) * e; }
  light() {
    const K = this.live, m = this.img['map_' + K]; if (!m) return; const s = K.split('_')[0], night = K.endsWith('night'), key = K + (night ? '' : (this.img['am_' + s] ? 1 : 0) + (this.img['noon_' + s] ? 2 : 0)), p = this.cp === undefined ? 0.5 : this.cp; if (!night) [['am', p < 0.42], ['noon', p > 0.26 && p < 0.74]].forEach((q) => q[1] && this.A[q[0]][s] && this.pic(this.A[q[0]][s], q[0] + '_' + s));
    if (this.lit0 && this.lit0[0] === key && Math.abs(this.lit0[1] - p) < 0.006) return; this.lit0 = [key, p];
    const c = (this.base = this.base || Object.assign(document.createElement('canvas'), { width: 2400 * this.bs(), height: this.W.size[1] * this.bs() })), g = c.getContext('2d'), H = this.W.size[1]; g.setTransform(this.bs(), 0, 0, this.bs(), 0, 0); g.imageSmoothingEnabled = false; g.globalAlpha = 1; g.globalCompositeOperation = 'source-over';
    if (night) g.drawImage(m, 0, 0, 2400, H); else { const A = this.img['am_' + s] || m, N = this.img['noon_' + s] || m, st = (a, b) => { const t = Math.max(0, Math.min(1, (p - a) / (b - a))); return t * t * (3 - 2 * t); }, q = p < 0.5 ? [A, N, st(0.26, 0.42)] : [N, m, st(0.58, 0.74)]; g.drawImage(q[0], 0, 0, 2400, H); if (q[2] > 0) { g.globalAlpha = q[2]; g.drawImage(q[1], 0, 0, 2400, H); g.globalAlpha = 1; } }
    // light comes from the side where the sun or the moon stands
    const x = 2400 * (1 - p), low = Math.max(0, 1 - Math.min(p, 1 - p) / 0.3), G = (r, a, b) => { const q = g.createRadialGradient(x, 120, 0, x, 120, r); q.addColorStop(0, a); q.addColorStop(1, b); g.fillStyle = q; g.fillRect(0, 0, 2400, H); };
    if (night) { g.globalCompositeOperation = 'screen'; G(1200, 'rgba(96,118,210,0.13)', 'rgba(40,50,120,0)'); }
    else { if (low > 0) { g.globalCompositeOperation = 'multiply'; g.globalAlpha = 0.55 * low; g.fillStyle = p < 0.5 ? '#ffdcae' : '#ffc08a'; g.fillRect(0, 0, 2400, H); g.globalAlpha = 1; } g.globalCompositeOperation = 'soft-light'; G(1600, low > 0.2 ? 'rgba(255,214,130,' + (0.35 + low * 0.35) + ')' : 'rgba(255,246,214,0.42)', 'rgba(255,240,200,0)'); }
    g.globalCompositeOperation = 'source-over'; this.baseV = (this.baseV || 0) + 1; this.cuts(K, s);
  }
  // sprites: enlarged without blur, then tinted for the night
  bs() { return this.BS || (this.BS = Math.min(window.innerWidth, window.innerHeight) < 760 || (navigator.deviceMemory || 8) <= 4 ? 1 : 2); }
  forget(n) { this.hulls = null; const [s, t] = n.split('_'), day = t !== 'night', own = { map: n, props: n, am: day && s, noon: day && s, cut: s, sea: s, hero: s, robot: s, swim: s, npc: s, act: s }, drop = (v) => [].concat(v).forEach((q) => { const c = q && (q.c || q); if (c && c.getContext) c.width = c.height = 0; });
    Object.keys(this.img).forEach((k) => { const q = /^#?(map|props|am|noon|cut|sea|hero|robot|swim|npc|act|wild|pets|birds|santa_fly|santa_vert|gifts|beach|wx)(?:_([a-z_]+))?([*+])?$/.exec(k); if (!q) return; const stale = q[1] in own && q[2] !== own[q[1]], other = q[3] && q[3] !== (day ? '+' : '*'); if (stale || other) { drop(this.img[k]); delete this.img[k]; } }); }
  sp(n, warm) {
    const i = this.img[n]; if (!i) return null; if (n === 'beach') { i.k = 0.25; return i; } const dk = (this.live || this.key()).endsWith('night'); if (warm && dk) { i.k = /^(npc|act)_/.test(n) ? 0.5 : 0.25; i.raw = true; return i; } const night = dk && !warm, k = n + (night ? '*' : '+'); if (this.img[k]) return this.img[k];
    const SC = 2, c = document.createElement('canvas'); c.width = i.width * SC; c.height = i.height * SC; const g = c.getContext('2d'); g.imageSmoothingEnabled = false; g.drawImage(i, 0, 0, c.width, c.height);
    if (night) { g.globalCompositeOperation = 'multiply'; g.fillStyle = '#7678bc'; g.fillRect(0, 0, c.width, c.height); g.globalCompositeOperation = 'destination-in'; g.drawImage(i, 0, 0, c.width, c.height); }
    if (!/^(npc|act)_/.test(n)) c.k = 0.5;     // the drawing code counts in quarters-size pixels
    return (this.img[k] = c);
  }
  layout() {
    if (!this.stage || !this.cv) return;
    const root = this.stage.closest('.site'), nv = root.querySelector('.nav'), game = !!this.state.game;
    if (!game) {
      // the picture reaches up behind the header (and behind the section bar on narrow screens)
      this.stage.style.marginTop = '0px'; const off = Math.max(0, this.stage.getBoundingClientRect().top - root.getBoundingClientRect().top);
      this.stage.style.marginTop = -off + 'px'; if (this.text) this.text.style.paddingTop = off + 24 + 'px'; this.spy(); return;
    }
    if (this.state.room || !this.stage.offsetWidth) return;
    this.stage.style.marginTop = '0px';
    const nh = nv ? nv.offsetTop + nv.offsetHeight + 8 : 92, W = this.stage.clientWidth || 1440, H = this.stage.clientHeight || window.innerHeight || 900;
    const ih = window.innerHeight || 900, far = this.state.far, phone = W < 760, low = ih < 520 && W > ih;   // low: a phone held sideways
    this.stage.toggleAttribute('data-far', !!far); this.stage.toggleAttribute('data-walk', !!this.walked && !far && !!this.state.game);
    if (this.text) this.text.style.paddingTop = nh + (low ? 0 : phone ? 10 : 4) + 'px';
    const room = this.W.titleRoom || 130, mapH = this.W.size[1];
    let tb = (this.text && this.text.offsetHeight) || nh, s;
    if (far) {
      // the whole town, as large as it fits into what is left of the window
      tb = nh; const free = H - nh - (W / H > 1.75 || W < 760 ? 14 : 64); this.extra = 0; if (W < 760 && H > W) { s = Math.min(W / 1440, free / mapH); this.farY = -(nh + Math.max(0, free - mapH * s) / 2) / s; } else { s = Math.max(W / 2400, H / 1300, Math.min((H - nh) / mapH, W / 2240)); this.farY = mapH - H / s; } this.farX = (1440 - W / s) / 2;
    } else {
      s = Math.max(W / 1440, 0.9) * (low ? 1.12 : phone ? 1.3 : 1.5); this.extra = Math.max(0, Math.ceil(tb / s - room)); s = Math.max(s, H / (mapH + this.extra), W / 1440);
    }
    // signs stay out of the header and off the greeting itself, but may sit beside it
    this.nh = nh; const at0 = this.stage.getBoundingClientRect(); this.ib = far || !this.text ? [] : [...this.text.children].map((c) => c.getBoundingClientRect()).filter((r) => r.height).map((r) => ({ l: r.left - at0.left, r: r.right - at0.left, t: r.top - at0.top, b: r.bottom - at0.top }));
    this.s = s; this.mini = !!far && s < 0.75; this.tb = tb; this.vw = W / s; this.vh = H / s;
    if (this.farBtn) { const q = this.farBtn.style; q.top = ''; q.bottom = ''; }
    const k = Math.min(s * Math.min(2, window.devicePixelRatio || 1), Math.sqrt(2.5e6 / (this.vw * this.vh))); this.k = k;
    const cw = Math.round(this.vw * k), ch = Math.round(this.vh * k); if (this.cv.width !== cw || this.cv.height !== ch) { this.cv.width = cw; this.cv.height = ch; }
    this.camTo(true); if (this.ready) this.frame(0); else { const t = this.tiny[this.key()], c = this.cv.style; if (t) { c.backgroundImage = 'url(' + t + ')'; c.backgroundRepeat = 'no-repeat'; c.backgroundSize = 2400 * s + 'px ' + mapH * s + 'px'; c.backgroundPosition = (-480 - this.cam) * s + 'px ' + -this.camY * s + 'px'; } }
  }
  // the touch pad: every direction under the thumb, also diagonally, without lifting it
  touch() {
    const p = this.pad; if (!p) return; let id = null;
    const tk = p.parentNode && p.parentNode.querySelector('.talk'); if (tk) tk.addEventListener('pointerup', (e) => { if (e.pointerType === 'touch' && !e.isPrimary) (this.vals || this.renderVals()).talk(e); }); const set = (e) => { const r = p.getBoundingClientRect(), x = (e.clientX - r.left) / r.width * 2 - 1, y = (e.clientY - r.top) / r.height * 2 - 1, a = Math.abs(x), b = Math.abs(y), L = []; if (Math.hypot(x, y) > 0.16) { const h = x > 0 ? 'ArrowRight' : 'ArrowLeft', v = y > 0 ? 'ArrowDown' : 'ArrowUp'; if (a > b) { if (b > a * 0.45) L.push(v); L.push(h); } else { if (a > b * 0.45) L.push(h); L.push(v); } } this.keys = L; this.aim(); p.setAttribute('data-dir', L.join(' ')); };
    const end = (e) => { if (e.pointerId !== id) return; id = null; this.keys = []; this.held = null; p.setAttribute('data-dir', ''); };
    p.addEventListener('touchstart', (e) => e.preventDefault(), { passive: false });   // no text selection, no scrolling under the thumb
    p.addEventListener('pointerdown', (e) => { e.preventDefault(); id = e.pointerId; try { p.setPointerCapture(id); } catch (q) {} clearTimeout(this.hello); this.trip = (this.trip || 0) + 1; this.me.run = false; if (this.asking) this.tapT = this.tt; else this.nag = true; set(e); });
    p.addEventListener('pointermove', (e) => { if (e.pointerId === id) set(e); }); ['pointerup', 'pointercancel', 'lostpointercapture'].forEach((n) => p.addEventListener(n, end)); ['click', 'contextmenu'].forEach((n) => p.addEventListener(n, (e) => { e.preventDefault(); e.stopPropagation(); }));
  }
  // the camera stays close and follows him in both directions
  camTo(snap) {
    if (this.state.far) { this.cam = this.farX || 0; this.camY = this.farY || 0; return; }
    const top = -this.extra, c = this.vw >= 2400 ? 720 - this.vw / 2 : Math.max(-480, Math.min(1920 - this.vw, this.me.x - this.vw / 2)), head = (this.tb || 0) / this.s, y = Math.max(top, Math.min(this.W.size[1] - this.vh, this.me.y - 26 - (head + this.vh) / 2)), e = snap || this.camY === undefined;
    this.cam = e ? c : this.cam + (c - this.cam) * 0.075; this.camY = e ? y : this.camY + (y - this.camY) * 0.075;
  }
  // walking: breadth-first search on an 16 px grid, then straight lines where possible
  // things that stand in the water or on the ice: each is solid exactly where it meets the surface
  hard(x, y) {
    const L = (this.W.solid || {})[this.state.season] || [];
    for (const p of L) { if (!p.box) { const X = p.map((q) => q[0]), Y = p.map((q) => q[1]); p.box = [Math.min(...X), Math.min(...Y), Math.max(...X), Math.max(...Y)]; } const b = p.box; if (x < b[0] || x > b[2] || y < b[1] || y > b[3]) continue;
      let sign = 0, i = 0; for (; i < p.length; i++) { const a = p[i], z = p[(i + 1) % p.length], v = (z[0] - a[0]) * (y - a[1]) - (z[1] - a[1]) * (x - a[0]); if (v) { if (sign && v > 0 !== sign > 0) break; sign = v; } } if (i === p.length) return true; }
    // a seal lying still is as solid as a rock
    return this.state.season === 'winter' && (this.seals || []).some((o) => o.act !== 'slide' && Math.hypot((x - o.x) / o.rx, (y - o.y + 4) / o.ry) < 1);
  }
  raw(kind, x, y) { const r = this.G[kind][this.state.season][Math.floor(y / this.G.cell)]; return !!r && r[Math.floor((x + 480) / this.G.cell)] === '.'; }
  // if something solid is where he is (a jump in, a change of season), he moves just clear of it
  unstick() { const m = this.me; if (!m.swim || !this.hard(m.x, m.y)) return; for (let r = 2; r <= 60; r += 2) for (let n = 0; n < 24; n++) { const a = n * Math.PI / 12, x = m.x + Math.cos(a) * r, y = m.y + Math.sin(a) * r; if (this.raw('sea', x, y) && !this.hard(x, y)) { m.x = x; m.y = y; return; } } }
  free(x, y) { if (this.wet && this.hard(x, y)) return false; this.G.grid = this.over || (this.wet ? this.G.sea : this.G.by)[this.state.season]; const r = Math.floor(y / this.G.cell), c = Math.floor((x + 480) / this.G.cell), g = this.G.grid[r]; return !!g && g[c] === '.'; }
  // a new way to the same place with the people and animals in it marked as walls
  around() {
    const m = this.me, end = m.path[m.path.length - 1], S = this.hit || [], C = this.G.cell; this.stall = null; if (!end) return;
    this.over = this.G.by[this.state.season].map((row, r) => { const y = r * C + C / 2; let out = ''; for (let c = 0; c < row.length; c++) { const x = c * C + C / 2 - 480; out += row[c] === '.' && S.some((q) => Math.hypot((x - q[0]) / (q[2] + 3), (y - q[1]) / (q[3] + 2.2)) < 1) && Math.hypot(x - m.x, y - m.y) > 9 ? '#' : row[c]; } return out; });
    const p = this.route(m, end[0], end[1]), got = p.length && Math.hypot(p[p.length - 1][0] - end[0], p[p.length - 1][1] - end[1]) < 24; this.over = null; this.tries = this.trip === this.tryTrip ? (this.tries || 0) + 1 : 1; this.tryTrip = this.trip;
    if (got && this.tries < 5) { m.path = p; return; }
    m.path = []; m.mode = 'idle'; m.t = 0; const f = m.then; m.then = null; if (f) f();
  }
  clear(a, b) { const d = Math.hypot(b[0] - a[0], b[1] - a[1]), n = Math.ceil(d / 6); for (let i = 0; i <= n; i++) { const x = a[0] + (b[0] - a[0]) * i / n, y = a[1] + (b[1] - a[1]) * i / n; if (!this.free(x - 2, y) || !this.free(x + 2, y)) return false; } return true; }
  route(o, x, y) { this.free(0, 0);
    const C = this.G.cell, cols = this.G.cols, rows = this.G.rows, id = (c, r) => r * cols + c, near = (px, py) => { let best = null, bd = 1e9; for (let r = 0; r < rows; r++) for (let c = 0; c < cols; c++) if (this.G.grid[r][c] === '.') { const d = Math.hypot(c * C + C / 2 - 480 - px, (r * C + C / 2 - py) * 1.3); if (d < bd) { bd = d; best = [c, r]; } } return best; };
    const a = near(o.x, o.y), b = near(x, y); if (!a || !b) return []; const prev = new Int32Array(cols * rows).fill(-1), q = [a]; prev[id(a[0], a[1])] = id(a[0], a[1]);
    for (let h = 0; h < q.length; h++) { const c = q[h][0], r = q[h][1]; if (c === b[0] && r === b[1]) break; [[1, 0], [-1, 0], [0, 1], [0, -1], [1, 1], [1, -1], [-1, 1], [-1, -1]].forEach((v) => { const e = c + v[0], f = r + v[1]; if (e < 0 || f < 0 || e >= cols || f >= rows || prev[id(e, f)] >= 0 || this.G.grid[f][e] !== '.') return; if (v[0] && v[1] && (this.G.grid[r][e] !== '.' || this.G.grid[f][c] !== '.')) return; prev[id(e, f)] = id(c, r); q.push([e, f]); }); }
    let cut = false; if (prev[id(b[0], b[1])] < 0) { if (!this.wet) return [];
      // no way right up to it (a nook behind a hull): go as near as the open water allows
      let bd = 1e9; for (const v of q) { const d = Math.hypot(v[0] * C + C / 2 - 480 - x, v[1] * C + C / 2 - y); if (d < bd) { bd = d; b[0] = v[0]; b[1] = v[1]; } } cut = true; } const p = []; let n = id(b[0], b[1]); while (prev[n] !== n) { p.unshift([(n % cols) * C + C / 2 - 480, Math.floor(n / cols) * C + C / 2]); n = prev[n]; }
    if (!cut && this.free(x, y) && p.length) p[p.length - 1] = [x, y]; else if (!cut && this.free(x, y)) p.push([x, y]);
    const out = []; let at = [o.x, o.y], i = 0; while (i < p.length) { let j = i; for (let m = p.length - 1; m > i; m--) if (this.clear(at, p[m])) { j = m; break; } out.push(p[j]); at = p[j]; i = j + 1; } return out;
  }
  go(x, y, then) { const m = this.me; this.wet = !!m.swim; if (m.swim) this.over = this.round(m); m.path = this.route(m, x, y); this.over = null; this.wet = false; if (m.swim) m.face = x < m.x ? -1 : 1; m.then = then || null; m.mode = 'walk'; m.t = 0; if (this.mq && this.mq.matches) { const e = m.path[m.path.length - 1]; if (e) { m.x = e[0]; m.y = e[1]; } m.path = []; m.mode = 'idle'; m.then = null; this.camTo(true); if (then) then(); this.frame(0); } }
  // the water map with everything in it marked as closed, so a way leads round
  round(m) {
    const C = this.G.cell, S = (this.afloat || []).concat(this.bathers.filter((o) => o.on).map((o) => [o.x, o.y, o.rx, o.ry])).filter((q) => Math.hypot((m.x - q[0]) / q[2], (m.y - q[1]) / q[3]) > 1.1);
    return this.G.sea[this.state.season].map((row, r) => { const y = r * C + C / 2; let out = ''; for (let c = 0; c < row.length; c++) { const x = c * C + C / 2 - 480; out += row[c] === '.' && (this.hard(x, y) || this.hard(x - 3, y) || this.hard(x + 3, y) || S.some((q) => Math.hypot((x - q[0]) / (q[2] + 4), (y - q[1]) / (q[3] + 3)) < 1)) ? '#' : row[c]; } return out; });
  }
  along(o, v, dt) { const e = o.path[0]; if (!e) return true; const dx = e[0] - o.x, dy = e[1] - o.y, d = Math.hypot(dx, dy), k = v * dt; if (d > 0.5) o.d = Math.abs(dx) > Math.abs(dy) * 0.9 ? (dx > 0 ? 'r' : 'l') : (dy > 0 ? 'd' : 'u'); if (d <= k) { o.x = e[0]; o.y = e[1]; o.path.shift(); return !o.path.length; } o.x += dx / d * k; o.y += dy / d * k; o.walk += k; return false; }
  say(t, who, ms) {
    clearTimeout(this.bt); clearTimeout(this.bf); clearInterval(this.ty); if (!this.bub) return; this.who = who; this.fade = false;
    // long enough to read: about two seconds, then a little for every letter
    const life = t ? Math.max(4200, Math.min(ms || 0, 9000), Math.min(8500, 2400 + t.length * 65)) : 1;
    if (t) { this.talkT = life / 1000; this.saidAt = [this.me.x, this.me.y]; if (who && who !== this.me) who.talk = Math.max(who.talk || 0, life / 1000); } const b = this.bub; b.style.transition = 'none'; b.style.opacity = '1'; b.style.visibility = 'visible'; let n = this.mq && this.mq.matches ? t.length : 0; const put = () => { b.firstChild.textContent = t.slice(0, n); b.lastChild.textContent = t.slice(n); }; put(); this.ty = setInterval(() => { n = Math.min(t.length, n + 1); put(); if (n >= t.length) clearInterval(this.ty); }, 20);
    this.bt = setTimeout(() => this.quiet(), life); this.tags();
  }
  quiet() { const b = this.bub; clearTimeout(this.bt); clearTimeout(this.bf); if (!b) return; b.style.transition = 'opacity .35s'; b.style.opacity = '0'; this.bf = setTimeout(() => { b.style.visibility = 'hidden'; this.who = null; }, 360);
  }
  // the sea: he asks first, then swims wherever the water is open
  isSea(x, y) { return this.raw('sea', x, y) && !this.hard(x, y); }
  close(kind, x, y) { const L = this.G[kind][this.state.season], C = this.G.cell; let b = null, bd = 1e9; L.forEach((row, r) => { for (let c = 0; c < row.length; c++) if (row[c] === '.') { const d = Math.hypot(c * C + C / 2 - 480 - x, r * C + C / 2 - y); if (d < bd && !(kind === 'sea' && this.hard(c * C + C / 2 - 480, r * C + C / 2))) { bd = d; b = [c * C + C / 2 - 480, r * C + C / 2]; } } }); return b; }
  askSwim(x, y) { const m = this.me; if (this.ask) this.ask.querySelector('p').textContent = ''; m.path = []; m.mode = 'idle'; m.t = 0; m.d = Math.abs(x - m.x) > Math.abs(y - m.y) ? (x > m.x ? 'r' : 'l') : y > m.y ? 'd' : 'u'; this.want = [x, y]; this.asking = 'swim'; this.tapT = this.tt; this.say('', m, 1); if (this.ask) { this.ask.style.visibility = 'visible'; this.ask.querySelector('p').textContent = this.swimText(); this.mark(0); } this.tags(); }
  swimText() { return this.state.season === 'winter' ? "The sea's frozen over. Wanna skate?" : 'Wanna swim?'; }
  // which answer is marked: 0 is yes, 1 is no
  mark(i) { this.pickN = i; if (this.ask) this.ask.querySelectorAll('button').forEach((b, n) => { const on = n === i; b.style.outline = on ? '4px solid #ff5a4e' : 'none'; b.style.outlineOffset = '2px'; b.classList.toggle('gold', on); b.setAttribute('aria-pressed', on ? 'true' : 'false'); }); }
  // closing the question means no; it comes back only after a new key press towards the water
  hush() { if (this.asking) { if (this.asking !== 'door') this.nag = false; const a = document.activeElement; if (a && this.ask && this.ask.contains(a) && this.cv.focus) this.cv.focus({ preventScroll: true }); } this.asking = false; this.after = null; if (this.ask) this.ask.style.visibility = 'hidden'; }
  answer(yes) { if (!this.asking) return; if (this.asking === 'door') { const k = this.doorK; this.hush(); if (yes) this.enter(k); return; } if (yes) this.dive(); else { this.hush(); this.say('Maybe later.', this.me, 1800); } }
  frozen(X, Y, T, night) {
    const c = this.cv.getContext('2d'), ice = night ? '#93a8d8' : '#dff3fb', deep = night ? '#6f86bc' : '#a9d6ea', edge = night ? '#4a5f95' : '#6ba6c6', white = night ? '#d5e2ff' : '#ffffff';
    const oval = (x, y, rx, ry, fill) => { c.beginPath(); c.ellipse(x, y, rx, ry, 0, 0, 6.3); c.fillStyle = fill; c.fill(); };
    const line = (pts, col, w) => { c.strokeStyle = col; c.lineWidth = w; c.beginPath(); pts.forEach((p, i) => c[i ? 'lineTo' : 'moveTo'](X + p[0], Y + p[1])); c.stroke(); };
    const spike = (x, y, w, h) => { c.beginPath(); c.moveTo(x - w, y); c.lineTo(x + w, y); c.lineTo(x, y + h); c.closePath(); c.fillStyle = ice; c.fill(); c.strokeStyle = edge; c.lineWidth = 0.7; c.stroke(); };
    c.save(); c.lineJoin = 'round';
    // the big basin, leaving the column and the top bowl uncovered
    c.save(); c.beginPath(); c.ellipse(X, Y - 11.5, 35, 20.5, 0, 0, 6.3); c.ellipse(X, Y - 35.5, 20.5, 15, 0, 0, 6.3); c.rect(X - 5.5, Y - 24, 11, 14); c.clip('evenodd');
    oval(X, Y - 11.5, 35, 20.5, ice); oval(X + 4, Y - 9, 27, 13, deep); oval(X - 2, Y - 10, 24, 11, ice);
    line([[-33, -12], [-24, -8], [-18, -10], [-12, -2], [-2, 2], [3, 7]], white, 0.9); line([[-18, -10], [-20, -1], [-27, 3]], white, 0.7); line([[30, -16], [22, -7], [24, -1], [14, 6]], white, 0.8); line([[22, -7], [10, -8], [7, -3]], white, 0.6);
    c.restore();
    // frozen streams from the top bowl down to the ice
    [[-18, -30, -26, -8], [18, -30, 27, -9], [-9, -23, -13, 2], [10, -23, 14, 3]].forEach((f) => { c.lineCap = 'round'; const curve = (col, w, dx) => { c.strokeStyle = col; c.lineWidth = w; c.beginPath(); c.moveTo(X + f[0] + dx, Y + f[1]); c.quadraticCurveTo(X + f[2] + dx, Y + f[1] + 1, X + f[2] + dx, Y + f[3]); c.stroke(); }; curve(edge, 3.6, 0); curve(ice, 2.4, 0); curve(white, 0.8, -0.5); oval(X + f[2], Y + f[3] + 0.5, 4, 2.2, ice); });
    // top bowl: ice, and a fringe of icicles
    oval(X, Y - 36, 16.5, 11.5, ice); oval(X + 3, Y - 35, 10, 6.5, deep); line([[-12, -38], [-5, -34], [-3, -28]], white, 0.8); line([[13, -40], [6, -37], [8, -31]], white, 0.7);
    [7, 11, 6, 9, 13, 8, 10, 6, 12, 7].forEach((h, i) => { const a = Math.PI * (0.08 + i * 0.093); spike(X + Math.cos(a) * 20, Y - 36 + Math.sin(a) * 14, 1.9, h); });
    // the jet, stopped in mid air
    [[0, -64, 2.6], [-6, -59, 1.8], [6, -58, 1.8]].forEach((j) => { c.beginPath(); c.moveTo(X - j[2], Y - 49); c.lineTo(X + j[0], Y + j[1]); c.lineTo(X + j[2], Y - 49); c.closePath(); c.fillStyle = ice; c.fill(); c.strokeStyle = edge; c.lineWidth = 0.7; c.stroke(); });
    oval(X, Y - 49.5, 4.6, 2.6, white);
    // glints that come and go
    [[-22, -6], [19, -2], [-4, 5], [0, -62], [15, -31]].forEach((g, i) => { const k = Math.sin(T * 2.1 + i * 2.3); if (k < 0.55) return; const r = (k - 0.55) * 7; line([[g[0] - r, g[1]], [g[0] + r, g[1]]], white, 0.8); line([[g[0], g[1] - r], [g[0], g[1] + r]], white, 0.8); });
    c.restore();
  }
  splash(x, y) { if (this.state.season === 'winter') return; for (let i = 0; i < 16; i++) this.spray.push({ x, y, u: (Math.random() - 0.5) * 90, v: -50 - Math.random() * 80, t: 0 }); }
  // he jumps the way he was heading, out into open water and never back towards the shore
  landing(x, y, wx, wy) {
    const a0 = Math.atan2(wy - y, wx - x);
    for (const turn of [0, 0.25, -0.25, 0.5, -0.5, 0.75, -0.75]) for (const r of [60, 68, 52, 76, 44, 86, 36, 96, 108]) { const q = [x + Math.cos(a0 + turn) * r, y + Math.sin(a0 + turn) * r]; if (this.isSea(q[0], q[1]) && ![...Array(Math.floor(r / 4))].some((_, i) => { const px = x + (q[0] - x) * (i + 1) * 4 / r, py = y + (q[1] - y) * (i + 1) * 4 / r; return this.hard(px, py) && !this.deck(px, py); })) return q; }
    return this.close('sea', wx, wy);
  }
  dive() {
    const after = this.after; this.hush(); const m = this.me, want = this.want, q = this.landing(m.x, m.y, want[0], want[1]); if (!q) return;
    const jx = q[0] - m.x, jy = q[1] - m.y; m.dv = this.tt; m.d0 = [m.x, m.y]; m.da = Math.atan2(jy, jx); m.swim = true; m.x = q[0]; m.y = q[1]; if (Math.abs(jx) > 8) m.face = jx < 0 ? -1 : 1; m.sd = Math.abs(jx) * 1.15 >= Math.abs(jy) ? 'r' : jy > 0 ? 'd' : 'u'; m.path = []; m.then = null; m.mode = 'idle'; m.t = 0;
    this.trail = [[this.bot.x, this.bot.y], [m.x, m.y]]; clearTimeout(this.sp1); this.sp1 = setTimeout(() => this.splash(q[0], q[1]), 820);
    // further out than he landed: swim on to it once he is in
    clearTimeout(this.sp2); if ((want[0] - q[0]) * jx + (want[1] - q[1]) * jy > 0 && Math.hypot(want[0] - q[0], want[1] - q[1]) > 24) this.sp2 = setTimeout(() => { if (m.swim && m.mode === 'idle' && !this.held) this.go(want[0], want[1]); }, 960);
    if (after) { clearTimeout(this.sp2); this.sp2 = setTimeout(() => { if (m.swim && !this.held && m.mode !== 'walk') this.ashore(after[0][0], after[0][1], after[1]); }, 980); }
    this.say({ winter: 'Whoa, slippery!', spring: 'Fresh, but good!', summer: 'The water is perfect!', autumn: 'These waves are great!' }[this.state.season], m, 2800);
  }
  leave(then, to) { const m = this.me, q = to ? this.close('by', to[0], to[1]) : this.close('by', m.x, m.y); this.splash(m.x, m.y); m.swim = false; if (q) { m.x = q[0]; m.y = q[1]; } m.path = []; m.mode = 'idle'; m.t = 0; m.d = 'd'; this.trail = [[this.bot.x, this.bot.y], [m.x, m.y]]; if (then) then(); }
  // the pier and the little jetty, rails and posts included: the one solid thing he may climb onto from the water
  deck(x, y) { return (x > 796 && x < 900 && y > 470 && y < 700) || (x > 1196 && x < 1266 && y > 556 && y < 680); }
  // the dry spot he is pushing towards, once the water ends that way (also for one half of a diagonal)
  landAhead(h, stuck) {
    const m = this.me;
    for (const d of h[0] && h[1] ? [[h[0], h[1]], [Math.sign(h[0]), 0], [0, Math.sign(h[1])]] : [[h[0], h[1]]]) {
      if (!stuck && this.isSea(m.x + d[0] * 10, m.y + d[1] * 10)) continue;
      // something solid on the way is never jumped over, and land is only land if it is really near
      for (let q = 4; q <= 44; q += 4) { const x = m.x + d[0] * q, y = m.y + d[1] * q; if (this.raw('by', x, y)) return [x, y]; if (this.hard(x, y) && !this.deck(x, y)) break; }
    }
    return null;
  }
  ashore(x, y, then) { const l = this.close('by', x, y), q = this.close('sea', l[0], l[1]); let best = q; const m = this.me, c = this.close('by', m.x, m.y); if (Math.hypot(c[0] - x, c[1] - y) < Math.hypot(l[0] - m.x, l[1] - m.y)) best = this.close('sea', c[0], c[1]);
    // not a nook he cannot get into: if neither spot can be swum to (behind a moored boat), the reachable water with dry land beside it that is closest
    { const grid = this.round(m), near = (t) => { this.wet = true; this.over = grid; const p = this.route(m, t[0], t[1]); this.over = null; this.wet = false; const e = p[p.length - 1] || [m.x, m.y]; return Math.hypot(e[0] - t[0], e[1] - t[1]) < 16; };
      if (!near(best)) best = near(q) ? q : this.beside(grid, l) || q; }
    this.go(best[0], best[1], () => { if (Math.hypot(m.x - best[0], m.y - best[1]) < 20) this.leave(then); }); }
  // of all the water he can swim to from here, the spot with land right next to it that is nearest to l
  beside(grid, l) {
    const C = this.G.cell, m = this.me, q = [[Math.floor((m.x + 480) / C), Math.floor(m.y / C)]], seen = new Set([q[0].join()]); let best = null, bd = 1e9;
    for (let h = 0; h < q.length; h++) { const [c, r] = q[h], x = c * C + C / 2 - 480, y = r * C + C / 2, d = Math.hypot(x - l[0], y - l[1]);
      if (d < bd && [[1, 0], [-1, 0], [0, 1], [0, -1]].some((v) => [8, 16, 24, 32, 40].some((k) => this.raw('by', x + v[0] * k, y + v[1] * k)))) { bd = d; best = [x, y]; }
      for (const [u, v] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) { const e = c + u, f = r + v; if (grid[f] && grid[f][e] === '.' && !seen.has(e + ',' + f)) { seen.add(e + ',' + f); q.push([e, f]); } } }
    return best;
  }
  // the sleigh crosses the town in one straight line, another one each time
  santaY() { return this.santa ? this.santa.y : 0; }
  // townspeople notice him, turn round and say something
  chat(o) {
    const m = this.me, s = this.state.season, night = this.state.theme === 'night', dx = m.x - o.x, dy = m.y - o.y, end = m.path[m.path.length - 1], past = m.mode === 'walk' && !!end && Math.hypot(end[0] - o.x, end[1] - o.y) > 60; clearTimeout(this.hello);
    // on his way to somewhere else he answers in passing and walks on
    o.met = true; if (o.act && o.act.go) { o.act = null; o.busy = 0; o.wait = 6; } if (o.act && o.told !== o.act && o.act.say) { o.told = o.act; o.talk = 4; o.busy = Math.max(o.busy, 5); o.bang = this.tt + 0.75; this.talkT = 3.4; if (!m.swim && !past && !m.then) { m.path = []; m.mode = 'idle'; m.t = 0; m.d = Math.abs(dx) > Math.abs(dy) ? (dx > 0 ? 'l' : 'r') : dy > 0 ? 'u' : 'd'; } this.say(o.act.say || 'Hey there!', o, 4200); return; }
    if (o.act) o.busy = Math.max(o.busy, 6); else { o.path = []; o.next = null; } o.d = Math.abs(dx) > Math.abs(dy) * 1.1 ? (dx > 0 ? 'r' : 'l') : dy > 0 ? 'd' : 'u'; o.talk = 4; o.bang = this.tt + 0.75; this.talkT = 3.4;
    const L = [
      ['Whoa, cool glasses! Do they come with laser vision?', 'Hey! Is that robot yours? Can it make coffee?', "How's it going, " + TOWN.name + "?", 'I tried to pet your robot. It said beep. I think we are friends now.', 'You walk like someone with a plan. I like it.'],
      ['Back in my day, robots were cardboard boxes. Yours actually flies!', 'Nice beard, young man. Takes one to know one.', 'Ho there! Always on the move, aren\'t you?', 'You and that robot... best duo in town.', 'Sunglasses again? A legend never takes them off.'],
      ['Cool outfit! Where did you get it?', 'Hey hey! Looking sharp today.', 'I bet your robot knows all my secrets.', 'You look like the main character.', 'Psst. The view from the pier is great. Try jumping in!'],
      ['Our eyes met! That means... I have to say hi!', 'I collect caps. You collect robots. Respect.', 'Race you to the lighthouse! Oh wait. Water.', "How's it going? Did you teach that robot to dance yet?", 'I like shorts. They are comfy. But your style is cooler.'],
      ['Wow! A real robot! Can I have one too? Please?', 'Mister, are you famous?', 'Your glasses are so shiny I can see myself!', 'Tag! You are it!', 'My dog likes you. My dog likes everybody. But you more!'],
      ['Hey, how is it going? Good to see you.', 'That is one stylish pair of glasses.', 'Heard you make machines see things. Can they see me waving?', 'If you hear beeping at night, it is probably your robot.', 'Keep it up, champ. The whole town is cheering.']][o.i % 6].slice();
    const T = { winter: ['Love the beanie! Very cosy.', 'Your robot has a scarf too? That is adorable!'], spring: ['The blossoms match your red shirt!'], summer: ['Perfect day for a swim, right?', 'Red shirt, blue sea. Great combo!'], autumn: ['That coat and scarf? Ten out of ten.'] }[s]; L.push(...T); if (s === 'winter') L.forEach((t, i) => { if (/jumping in/.test(t)) L[i] = 'Psst. The sea froze over. Go for a skate!'; }); if (night) L.push('Sunglasses at night? Now that is confidence.'); if (this.xmas && s === 'winter') L.push('Merry Christmas! Did you see the big tree?', night ? 'Look up! I swear I just saw a sleigh!' : 'If you come back at night, watch the sky...');
    let n = Math.floor(Math.random() * L.length); if (L[n] === o.last) n = (n + 1) % L.length; o.last = L[n]; if (!m.swim && m.mode === 'walk' && !m.then && !past) { m.path = []; m.mode = 'idle'; m.t = 0; } if (m.mode === 'idle') m.d = o.d === 'r' ? 'l' : o.d === 'l' ? 'r' : o.d === 'd' ? 'u' : 'd'; this.say(L[n], o, 4200);
  }
  // seals on the ice: they take turns at three tricks
  sealStart(o) {
    if (o.act) return; const m = this.me, k = o.next % 3; o.next++; o.met = true; o.t0 = this.tt; o.flip = m.x < o.x; this.talkT = 3.4;
    if (k === 1 && this.sealPath(o)) { o.act = 'slide'; this.say('Wheee!', o, 3000); return; }
    o.act = k === 2 ? 'ball' : 'clap'; this.say(o.act === 'ball' ? 'Ork! Watch my nose!' : '*clap clap* Ork! Ork!', o, 3600);
  }
  // a belly slide once round him and back: only if nothing solid is on the way
  sealPath(o) {
    const m = this.me, cx = m.x, cy = m.y, ok = (x, y) => [[0, 0], [-24, 0], [24, 0], [0, -9], [0, 9]].every((d) => this.raw('sea', x + d[0], y - 4 + d[1]) && !this.hardBut(x + d[0], y - 4 + d[1], o));
    for (const R of [[56, 30], [50, 26], [68, 36]]) for (const dir of [1, -1]) {
      const a0 = Math.atan2((o.y - cy) / R[1], (o.x - cx) / R[0]), P = [[o.x, o.y]]; for (let i = 0; i <= 24; i++) { const a = a0 + dir * i / 24 * Math.PI * 2; P.push([cx + Math.cos(a) * R[0], cy + Math.sin(a) * R[1]]); } P.push([o.x, o.y]);
      const Q = []; for (let i = 1; i < P.length; i++) { const n = Math.ceil(Math.hypot(P[i][0] - P[i - 1][0], P[i][1] - P[i - 1][1]) / 4) || 1; for (let j = 1; j <= n; j++) Q.push([P[i - 1][0] + (P[i][0] - P[i - 1][0]) * j / n, P[i - 1][1] + (P[i][1] - P[i - 1][1]) * j / n]); }
      if (Q.every((q) => ok(q[0], q[1]))) { o.path = Q; o.d = 0; return true; }
    }
    return false;
  }
  hardBut(x, y, seal) { const a = seal.act; seal.act = 'slide'; const v = this.hard(x, y); seal.act = a; return v; }
  sealStep(dt) {
    if (this.state.season !== 'winter') { this.seals.forEach((o) => { o.act = null; o.x = o.hx; o.y = o.hy; }); return; }
    const m = this.me, b = this.bot, came = !!this.held || this.tt - (m.last || -9) < 0.5;
    this.seals.forEach((o, n) => {
      const pose = this.sealPose(o, n)[0]; o.rx = pose.rx; o.ry = pose.ry;
      const d = Math.hypot(m.x - o.x, (m.y - o.y + 4) * 1.6); if (d > 96) o.met = false;
      // one bark as he first comes by; the tricks are for when he asks
      if (!o.act && came && m.swim && !o.met && d < 56 && !(this.talkT > 0) && !this.asking) { o.met = true; this.talkT = 2.6; this.say('Ork!', o, 2000); o.hail = this.tt; }
      if (o.act === 'slide') {
        const left = o.path.length - 1 - Math.floor(o.d / 4), home = Math.hypot((m.x - o.hx) / o.rx, (m.y - o.hy + 4) / o.ry) < 1.15;
        // he waits a moment if somebody stands where he wants to lie down
        if (!(home && left < 14)) o.d += 105 * dt;
        const q = o.path[Math.min(o.path.length - 1, Math.floor(o.d / 4))]; if (Math.abs(q[0] - o.x) > 0.5) o.flip = q[0] < o.x; o.x = q[0]; o.y = q[1];
        if (o.d / 4 >= o.path.length - 1) { o.act = null; o.x = o.hx; o.y = o.hy; this.say('Ork!', o, 1600); }
      } else if (o.act && this.tt - o.t0 > (o.act === 'ball' ? 4.4 : 3.4)) o.act = null;
      // the robot flies beside him, never in front of his face
      if (m.swim && Math.abs(b.x - o.x) < 42 && b.y > o.y - 12 && b.y < o.y + 36) { const to = o.x + (b.x < o.x ? -42 : 42); b.x += Math.sign(to - b.x) * Math.min(Math.abs(to - b.x), 260 * dt); }
    });
  }
  sealArt() {
    // the frame table of blob/seals.png (seal_cut.py): swap rows here if the sheet changes
    return { cw: 192, ch: 168, mid: 96, base: 160, z: 0.33,
      idle: { row: 0, seq: [0, 0, 0, 1, 2, 3, 4, 4, 0, 5], ms: 460, rx: 32, ry: 11 }, clap: { row: 1, seq: [0, 1, 2, 3, 4, 5], ms: 150, rx: 32, ry: 11 }, bark: { row: 2, seq: [0, 1, 2, 3, 2, 3, 4, 5], ms: 170, rx: 32, ry: 11 },
      side: { row: 3, seq: [1, 2, 3, 4], ms: 130, rx: 35, ry: 10 }, ball: { row: 4, seq: [0, 1, 2, 3, 4, 3, 4, 3, 4, 3, 5, 5], ms: 360, rx: 32, ry: 11 }, toward: { row: 5, seq: [0, 1, 2, 1], ms: 140, rx: 31, ry: 11 }, away: { row: 5, seq: [3, 4, 5, 4], ms: 140, rx: 31, ry: 11 } };
  }
  // which pose and which picture of it
  sealPose(o, n) {
    const S = this.sealArt(), t = this.tt - (o.t0 || 0), at = (p, q) => p.seq[Math.floor(q * 1000 / p.ms) % p.seq.length];
    if (o.act === 'clap') return t < 2 ? [S.clap, at(S.clap, t), o.flip] : [S.bark, S.bark.seq[Math.min(S.bark.seq.length - 1, Math.floor((t - 2) * 1000 / S.bark.ms))], o.flip];
    if (o.act === 'ball') return [S.ball, S.ball.seq[Math.min(S.ball.seq.length - 1, Math.floor(t * 1000 / S.ball.ms))], o.flip];
    if (o.act === 'slide') { const i = Math.floor(o.d / 4), N = o.path.length - 1, p = o.path[Math.max(0, i - 3)], q = o.path[Math.min(N, i + 4)], dx = q[0] - p[0], dy = q[1] - p[1];
      // down on his belly and up again at the ends
      if (i < 5) return [S.side, 0, dx < 0]; if (i > N - 5) return [S.side, 5, dx < 0];
      const v = Math.abs(dx) >= Math.abs(dy) * 1.1 ? S.side : dy > 0 ? S.toward : S.away; return [v, at(v, t), v === S.side && dx < 0]; }
    const hail = this.tt - (o.hail || -9);
    if (hail < 1.36) return [S.bark, at(S.bark, hail), o.flip];
    return [S.idle, at(S.idle, this.tt + n * 3.4), o.flip];
  }
  // the little floe he lies on, in square pixels like the ones painted on the ice
  sealFloe(c, o) {
    const x = o.hx, y = o.hy - 3, night = this.state.theme === 'night', S = 2;
    [[night ? '#4d5aa6' : '#6fa9d6', 2], [night ? '#7f8ad0' : '#cfe9f8', 0], [night ? '#9aa4e0' : '#f6fbff', -2]].forEach((q, k) => { c.fillStyle = q[0]; for (let r = -8; r <= 8; r += S) { const u = 1 - (r / 9) * (r / 9), w = Math.round(31 * Math.sqrt(u) / S) * S + ((r * 7 + o.hx) % 3) * S - (k === 2 ? 4 : 0); if (k === 2 && Math.abs(r) > 6) continue; c.fillRect(x - w, y + r + q[1], w * 2, S); } });
  }
  sealDraw(c, o, n, oval) {
    const i = this.sp('seals'); if (!i) return; const S = this.sealArt(), [p, f, flip] = this.sealPose(o, n);
    c.globalAlpha = 0.3; oval('#06163f', o.x, o.y - 2, p.rx - 8, 4.5); c.globalAlpha = 1;
    if (o.act === 'slide') { c.fillStyle = '#ffffff'; for (let k = 1; k < 7; k++) { const q = o.path[Math.max(0, Math.floor(o.d / 4) - k * 4)]; c.globalAlpha = 0.8 - k * 0.11; c.fillRect(q[0] - 3, q[1] - 6 + (k % 2) * 4, 5, 2); } c.globalAlpha = 1; }
    c.save(); c.translate(o.x, o.y - 1 - (o.act ? 0 : TALK.hop(o, this.tt))); if (flip) c.scale(-1, 1); c.drawImage(i, f * S.cw * 4, p.row * S.ch * 4, S.cw * 4, S.ch * 4, -S.mid * S.z, -S.base * S.z, S.cw * S.z, S.ch * S.z); c.restore();
  }
  // what the robot has to say depends on where they are, the season and the hour
  botLine() {
    const m = this.me, s = this.state.season, night = this.state.theme === 'night', near = m.swim ? false : [[60, 0], [-60, 0], [0, 60], [0, -60]].some((d) => this.raw('sea', m.x + d[0], m.y + d[1]));
    const pier = !m.swim && ((m.x > 810 && m.x < 884 && m.y > 488 && m.y < 700) || (m.x > 1214 && m.x < 1252 && m.y > 570 && m.y < 680));
    let here;
    if (m.swim && s === 'winter') here = [['Hovering is cheating. I am still proud of you.', 'heart'], ['Your figure eights look like infinities. I like that.', 'spark'], ['The ice says hello. Softly. Creak.', 'note'], ['No skates needed when you can float.', 'note']];
    else if (m.swim) here = [['I stay right above the splash zone.', 'spark'], ['You paddle, I count. So far: lots.', 'note'], ['If you see a turtle, tell it I say hi.', 'heart'], ['Waterproofing: untested. Staying up here.', 'spark']];
    else if (pier) here = [['The boards creak a little. Friendly creaks.', 'note'], ['Good spot for watching the water with you.', 'heart'], [s === 'winter' ? 'All that ice. Shall we skate?' : 'The water looks tempting. You first.', 'spark']];
    else if (near) here = [['I can hear the sea from here. Hear it?', 'note'], [s === 'winter' ? 'The bay is one big mirror today.' : 'Sand in your shoes, none in my gears.', 'spark'], ['Walking the shore with you is my favourite route.', 'heart']];
    else here = [['I mapped every path. Yours is the best one.', 'spark'], ['Where to next? I am right behind you.', 'heart'], ['Somebody is baking nearby. My sensors are sure.', 'note']];
    const season = { winter: [['My antenna has a snowflake on it. Do not move.', 'spark'], ['Cold day. Stay close, my battery runs warm.', 'heart']], spring: [['A petal landed on me. I am keeping it.', 'heart'], ['Everything is blooming. Even my mood.', 'note']], summer: [['Sunny! Charging while we stroll.', 'spark'], ['It is warm. Drink some water, please.', 'heart']], autumn: [['That leaf pile is calling your name.', 'note'], ['Crunchy leaves. Ten crunches so far.', 'spark']] }[s];
    const hour = night ? [['I will light the way. A little.', 'spark'], ['Stars are out. I counted three, then lost count.', 'note'], ['Late one, huh? I am not sleepy at all.', 'heart']] : [['Bright day, good company.', 'heart'], ['Beep. Translation: I am happy.', 'note']];
    if (this.xmas && s === 'winter') season.push(['Jingle jingle. That was me.', 'note'], ['I wished for more walks with you.', 'heart']);
    const L = here.concat(here, season, hour); let n = Math.floor(Math.random() * L.length); if (L[n][0] === this.botSaid) n = (n + 1) % L.length; this.botSaid = L[n][0]; return L[n];
  }
  botTalk() {
    const m = this.me, b = this.bot; clearTimeout(this.hello); this.trip = (this.trip || 0) + 1; this.hush();
    if (m.mode === 'keys') return; m.path = []; m.then = null; m.mode = 'idle'; m.t = 0; this.botN = (this.botN || 0) + 1;
    const ok = (x, y) => (m.swim ? this.isSea(x, y) : ((r) => !!r && r[Math.floor((x + 480) / this.G.cell)] === '.')(this.G.by[this.state.season][Math.floor(y / this.G.cell)]));
    let side = b.x < m.x ? -1 : 1; if (!ok(m.x + side * 34, m.y + 2) && ok(m.x - side * 34, m.y + 2)) side = -side;
    const onSeal = (s) => this.state.season === 'winter' && this.seals.some((o) => Math.abs(m.x + s * 34 - o.x) < 42 && m.y + 2 > o.y - 12 && m.y + 2 < o.y + 36); if (onSeal(side) && !onSeal(-side) && ok(m.x - side * 34, m.y + 2)) side = -side;
    const at = ok(m.x + side * 34, m.y + 2) ? [m.x + side * 34, m.y + 2] : [b.x, b.y];
    // face each other
    m.d = side < 0 ? 'l' : 'r'; m.sd = 'r'; m.face = side; b.d = side < 0 ? 'r' : 'l';
    if (!m.swim && this.botN % 4 === 0) { this.emote('five', 2.4); m.d = 'd'; b.x = m.x + 34; b.y = m.y; this.trail = []; this.say('High five! Beep boop!', b, 2600); this.chatting = null; return; }
    const q = this.botLine(); this.say(q[0], b, 3200); this.chatting = { at, side, mark: q[1], t0: this.tt, till: this.tt + this.talkT, x: m.x, y: m.y };
  }
  botStep(dt) {
    const q = this.chatting, m = this.me, b = this.bot; if (!q) return;
    if (this.tt > q.till || Math.hypot(m.x - q.x, m.y - q.y) > 2 || m.mode !== 'idle' || (this.who && this.who !== b)) { this.chatting = null; if (this.who === b && Math.hypot(m.x - q.x, m.y - q.y) > 40) this.quiet(); return; }
    const dx = q.at[0] - b.x, dy = q.at[1] - b.y, d = Math.hypot(dx, dy), k = Math.min(d, 170 * dt); if (d > 0.5) { b.x += dx / d * k; b.y += dy / d * k; }
    b.d = b.x < m.x ? 'r' : 'l'; b.t = 0; m.d = b.x < m.x ? 'l' : 'r'; m.sd = 'r'; m.face = b.x < m.x ? -1 : 1; m.t = 0; this.trail = [[b.x, b.y], [m.x, m.y]];
  }
  // a small heart, note or sparkle over the robot, in square pixels
  botMark(c) {
    const q = this.chatting; if (!q || this.tt - q.t0 > 2.6) return; const b = this.bot, t = this.tt - q.t0, S = 2.2;
    const art = { heart: [['.##.##.', '#######', '#######', '.#####.', '..###..', '...#...'], '#ff5a78'], note: [['...##..', '...#.#.', '...#..#', '...#...', '.###...', '####...', '.##....'], '#ffd23a'], spark: [['...#...', '...#...', '..###..', '#######', '..###..', '...#...', '...#...'], '#9fe8ff'] }[q.mark];
    const x = b.x - 3.5 * S, y = b.y - 62 - Math.min(1, t * 5) * 6 + Math.sin(t * 6) * 1.5; c.globalAlpha = Math.min(1, (2.6 - t) * 3);
    [[1, '#1c2348'], [0, art[1]]].forEach((v) => { c.fillStyle = v[1]; art[0].forEach((row, r) => { for (let i = 0; i < row.length; i++) if (row[i] === '#') { if (v[0]) c.fillRect(x + i * S - 1.4, y + r * S - 1.4, S + 2.8, S + 2.8); else c.fillRect(x + i * S, y + r * S, S + 0.2, S + 0.2); } }); }); c.globalAlpha = 1;
  }
  // ---- which piece of land a spot belongs to: the island is one of its own
  island(x, y) { return ((x - 1626) / 204) ** 2 + ((y - 190) / 132) ** 2 < 1 ? 1 : 0; }
  // the other shore is wanted: to the nearest water's edge first, then the usual question, a swim, and out again
  cross(t, then) {
    const m = this.me, C = this.G.cell, mine = this.island(m.x, m.y); let best = null, bd = 1e9, sea = null;
    this.G.by[this.state.season].forEach((row, r) => { for (let c = 0; c < row.length; c++) { if (row[c] !== '.') continue; const x = c * C + C / 2 - 480, y = r * C + C / 2; if (this.island(x, y) !== mine) continue; const d = Math.hypot(x - t[0], y - t[1]) + Math.hypot(x - m.x, y - m.y) * 0.35; if (d >= bd) continue;
      const a = Math.atan2(t[1] - y, t[0] - x); for (const u of [0, 0.7, -0.7, 1.4, -1.4]) { const q = [16, 24, 32, 44].map((k) => [x + Math.cos(a + u) * k, y + Math.sin(a + u) * k]).find((p) => this.isSea(p[0], p[1])); if (q) { bd = d; best = [x, y]; sea = q; break; } } } });
    if (!best) return; this.go(best[0], best[1], () => { if (Math.hypot(m.x - best[0], m.y - best[1]) > 30) return; this.askSwim(sea[0], sea[1]); this.after = [t, then]; });
  }
  // ---- the forest, the camp, the open sea and the island
  // the decorated tree beside the plaza, only at Christmas: no way leads through its foot
  plazaTree() {
    const C = this.G.cell; this.G.by.winter = this.G.by.winter.map((row, r) => { const y = r * C + C / 2; let out = ''; for (let c = 0; c < row.length; c++) { const x = c * C + C / 2 - 480; out += row[c] === '.' && Math.hypot((x - 605) / 37, (y - 610) / 24) < 1 ? '#' : row[c]; } return out; });
  }
  wildSheets(s) {
    const L = ['deer', 'rabbit', 'fox', 'owl_frog', s === 'spring' || s === 'summer' ? 'campers_summer' : 'campers_winter', 'island_trail_people', 'fire_night', 'fire_glow', 'fire_out', 'fire_smoke'];
    if (s !== 'winter') L.push('wild_small');
    if (this.W.atlas[(s === 'spring' || s === 'summer' ? 'campers_summer' : 'campers_winter') + '_day']) L.push((s === 'spring' || s === 'summer' ? 'campers_summer' : 'campers_winter') + '_day', s === 'spring' || s === 'summer' ? 'walk_summer' : 'walk_winter');
    if (s === 'spring' || s === 'summer') L.push('sea_people'); if (s === 'winter') L.push('winter_ice'); if (s === 'winter' && this.xmas) L.push('xmas_tree'); if (s !== 'winter') L.push('lilypad'); return L;
  }
  wildInit() {
    const s = this.state.season, night = this.state.theme === 'night', warm = s === 'spring' || s === 'summer', camp = warm ? 'campers_summer' : 'campers_winter', L = this.acts = [];
    const add = (o) => { o.t = Math.random() * 4; o.wait = 1 + Math.random() * 5; o.path = []; o.walk = 0; o.hx = o.x; o.hy = o.y; L.push(o); return o; };
    const at = (x, y) => this.close('by', x, y) || [x, y];
    // by night the campers sit on their logs round the fire. By day the fire is out: with a morning sheet
    // (camp + '_day' in the sprite manifest) they all have something else to do, without one the two poses
    // that need flames (marshmallow, guitar) are left out
    const morning = !night && this.W.atlas[camp + '_day'] ? camp + '_day' : null, sit = morning || camp, stroll = warm ? 'walk_summer' : 'walk_winter';
    // a girl does her morning thing at her spot, now and then walks a trail and comes back the same way
    const girl = (sheet, actRow, base, x, y, face, path, say) => add({ kind: 'girl', sheet, actRow, base, stroll, x, y, face, P: [[x, y]].concat(path), mode: 'act', k: 0, dir: 1, rest: 8 + Math.random() * 25, pause: 0, r: [11, 7], say });
    if (s === 'winter' && this.xmas) add({ kind: 'xtree', sheet: 'xmas_tree', x: 605, y: 608, r: [33, 21] });
    if (night) {
      add({ kind: 'camper', sheet: camp, row: 0, x: -336, y: 668, r: [22, 10], say: ['Marshmallow? It is only a little burnt.', 'The fire is the best part of the day.'] });
      add({ kind: 'camper', sheet: camp, row: 1, x: -232, y: 668, flip: true, r: [22, 10], say: ['Any requests? I know three chords.', 'This one is about a robot and a lighthouse.'] });
    } else if (morning) {
      girl(morning, 0, 0, -336, 668, false, [[-322, 712], [-300, 752], [-380, 775], [-420, 825], [-385, 872], [-290, 886], [-180, 880], [-100, 848]], ['Morning stretches. Join me?', 'I slept like a log.']);
      add({ kind: 'camper', sheet: morning, row: 1, x: -232, y: 668, flip: true, r: [11, 7], say: ['One second, still brushing.', 'Fresh air, fresh start.'] });
    }
    add({ kind: 'camper', sheet: sit, row: 2, x: -288, y: 620, r: [22, 10], say: [morning ? 'The map says the pond is that way.' : 'I have camped here longer than the trees.', 'Sit a while. The town can wait.'] });
    if (!night) { // the red-haired girl; autumn keeps the warm coat but has no snow to build with, so she just stands
      const line = s === 'autumn' || !morning ? 'Did you see the deer by the pond?' : s === 'winter' ? 'My snowman needs a friend.' : 'The butterflies are too quick for me!';
      if (morning) girl(s === 'autumn' ? stroll : morning, 3, 3, -176, 652, true, [[-130, 660], [-112, 640], [-100, 550], [-70, 480], [-64, 390], [-58, 348], [-80, 280], [-110, 200], [-140, 174], [-178, 173]], [line, 'Your robot is so shiny!']);
      else add({ kind: 'camper', sheet: sit, row: 3, x: -176, y: 652, flip: true, r: [14, 8], say: [line, 'Your robot is so shiny!'] }); }
    if (morning) add({ kind: 'camper', sheet: morning, row: 4, x: -372, y: 712, r: [20, 8], say: ['Rolling this up is the hard part.', 'Did you camp out here too?'] });
    else add({ kind: 'carry', sheet: camp, row: 4, x: -390, y: 712, to: [-312, 708], r: [12, 8], say: night ? ['More wood for the fire!', 'Careful, splinters.'] : ['Stacking wood for tonight.', 'Careful, splinters.'] });
    if (s !== 'winter') add({ kind: 'fisher', sheet: 'island_trail_people', row: 0, x: 864, y: 530, r: [6, 5], say: ['Shh. The big one is close.', 'Best spot on the pier, this.'] });
    if (!night) { const P = [[-70, 480], [-64, 390], [-58, 348], [-80, 280], [-110, 200], [-140, 174], [-178, 173], [-258, 173], [-296, 174], [-350, 190], [-405, 235], [-435, 320], [-438, 390], [-420, 445], [-350, 462], [-260, 458], [-170, 462]]; add({ kind: 'hiker', sheet: 'island_trail_people', row: 1, x: P[0][0], y: P[0][1], P, k: 1, r: [11, 8], say: ['Lovely trails out here.', 'The bridge is my favourite spot.'] }); }
    const roam = (kind, sheet, x, y, spots, v, r) => { const p = at(x, y); add({ kind, sheet, x: p[0], y: p[1], spots, v, r }); };
    roam('deer', 'deer', -180, 820, [[-180, 820], [-216, 813], [-332, 828], [-74, 650], [-52, 778]], 34, [17, 8]);
    roam('deer', 'deer', -140, 300, [[-140, 300], [-162, 230], [-137, 392], [-302, 112], [-382, 118]], 30, [17, 8]);
    roam('rabbit', 'rabbit', -58, 534, [[-58, 534], [-58, 606], [-52, 698], [-8, 558]], 70, [9, 6]);
    roam('rabbit', 'rabbit', -340, 520, [[-342, 518], [-382, 538], [-332, 498], [-389, 507]], 70, [9, 6]);
    roam('rabbit', 'rabbit', 1712, 855, [[1712, 855], [1600, 860], [1820, 850], [1800, 868]], 70, [9, 6]);
    roam('fox', 'fox', -438, 622, [[-438, 622], [-430, 758], [-342, 829], [-252, 833], [-442, 872]], 52, [15, 8]);
    if (s !== 'winter') { // small neighbours: ducks on the pond, a squirrel, a hedgehog
      roam('squirrel', 'wild_small', -30, 398, [[-30, 398], [-36, 324], [-50, 518], [4, 466]], 80, [8, 5]);
      roam('hedgehog', 'wild_small', -252, 838, [[-252, 838], [-312, 848], [-202, 838], [-282, 820]], 13, [9, 5]);
      [[0, -332, 322, 16, 4, 0.14], [1, -282, 358, 30, 5, 0.1], [0, -246, 318, 14, 6, 0.12]].forEach((d) => add({ kind: 'duck', sheet: 'wild_small', row: d[0], x: d[1], y: d[2], ax: d[3], ay: d[4], w: night ? 0 : d[5] }));
    }
    if (s !== 'winter') [[-214, 352], [-398, 340], [-300, 416]].forEach((q, i) => add({ kind: 'frog', sheet: 'owl_frog', x: q[0], y: q[1], i, r: [8, 5] }));
    // the owl sits in one of the tall trees at the edge of the camp
    const trees = (this.W.cuts ? this.W.cuts[s] || [] : []).filter((p) => /^tree/.test(p.name) && p.x > -460 && p.x + p.w < -90 && p.y > 120 && p.h > 60).sort((a, b) => Math.hypot(a.x + 280, a.y - 500) - Math.hypot(b.x + 280, b.y - 500));
    if (trees[0]) add({ kind: 'owl', sheet: 'owl_frog', x: trees[0].x + trees[0].w / 2 + 6, y: trees[0].y + trees[0].h * 0.52, z: trees[0].foot + 1 });
    if (warm && !night) { add({ kind: 'sea', sheet: 'sea_people', row: 0, x: 1540, y: 440, ax: 90, ay: 8, w: 0.22, r: [24, 9], say: ['I saw a fish as big as your robot!'] }); add({ kind: 'sea', sheet: 'sea_people', row: 1, x: 1715, y: 556, ax: 60, ay: 14, w: 0.2, r: [30, 10], say: ['Lovely day for a paddle.'] }); add({ kind: 'sea', sheet: 'sea_people', row: 2, x: 1420, y: 330, ax: 55, ay: 12, w: 0.16, r: [28, 10], say: ['Balance is everything. Also luck.'] }); add({ kind: 'sea', sheet: 'sea_people', row: 3, x: 1800, y: 655, ax: 22, ay: 6, w: 0.3, r: [16, 9], say: ['Quack! My ring says quack.'] }); }
    if (s === 'winter') { add({ kind: 'ice', sheet: 'winter_ice', row: 0, x: 1540, y: 430, ax: 90, ay: 44, w: 0.5, r: [16, 9], say: ['Watch my spiral!'] }); add({ kind: 'ice', sheet: 'winter_ice', row: 1, x: 1765, y: 440, ax: 60, ay: 26, w: 0.6, r: [18, 9], say: ['He shoots... he scores!'] }); add({ kind: 'icefish', sheet: 'winter_ice', row: 2, x: 1420, y: 330, r: [28, 11, 7], say: ['The fish are slow today. So am I.'] }); }
  }
  wildStep(dt) {
    const key = this.key(); if (this.wildKey !== key || !this.acts) { this.wildKey = key; this.wildInit(); }
    const m = this.me, T = this.tt, came = !!this.held || T - (m.last || -9) < 0.5; this.talkers = this.acts.filter((o) => o.say);
    this.acts.forEach((o) => {
      o.t += dt; const d = Math.hypot(m.x - o.x, m.y - o.y), px = o.x;
      if (o.calm > T) { /* listening */ } else if (o.spots) {
        // animals wander between their own places; a rabbit or a frog hurries off when he comes close
        const shy = !m.swim && d < (o.kind === 'rabbit' ? 62 : o.kind === 'fox' ? 44 : o.kind === 'squirrel' ? 52 : 0);
        if (shy && !o.path.length && T - (o.fled || -9) > 3) { o.fled = T; const far = o.spots.slice().sort((a, b) => Math.hypot(b[0] - m.x, b[1] - m.y) - Math.hypot(a[0] - m.x, a[1] - m.y))[0]; o.path = this.route(o, far[0], far[1]); o.t = 0; }
        if (o.path.length) { if (!m.swim && d < 30 && o.kind === 'deer') return; if (o.kind === 'hedgehog' && !m.swim && d < 34) return; if (this.along(o, T - (o.fled || -9) < 2 ? o.v * 2 : o.v, dt)) { o.t = 0; o.wait = 8 + Math.random() * 12; o.rest = Math.random() < (this.state.theme === 'night' ? 0.6 : 0.25); } }
        else if (o.t > o.wait) { const q = o.spots[Math.floor(Math.random() * o.spots.length)]; o.path = this.route(o, q[0], q[1]); o.t = 0; o.wait = 6; }
      } else if (o.kind === 'girl') {
        o.still = true;
        if (o.mode === 'act') { if (o.t > o.rest && d > 70) { o.mode = 'walk'; o.k = 1; o.dir = 1; o.pause = 0; } }
        else if (o.pause > 0) o.pause -= dt;
        else if (d > 34) {
          const q = o.P[o.k], dx = q[0] - o.x, dy = q[1] - o.y, l = Math.hypot(dx, dy), v = 26 * dt; o.still = false; o.vx = dx; o.vy = dy;
          if (l > v) { o.x += dx / l * v; o.y += dy / l * v; o.walk += v; }
          else { o.x = q[0]; o.y = q[1]; if (o.dir > 0 && o.k === o.P.length - 1) { o.dir = -1; o.pause = 4; o.k--; } else if (o.dir < 0 && o.k === 0) { o.mode = 'act'; o.t = 0; o.rest = 25 + Math.random() * 35; } else o.k += o.dir; }
        }
      } else if (o.kind === 'hiker') { if (d > 34) { const q = o.P[o.k], dx = q[0] - o.x, dy = q[1] - o.y, l = Math.hypot(dx, dy), v = 34 * dt; if (l <= v) { o.k = (o.k + 1) % o.P.length; } else { o.x += dx / l * v; o.y += dy / l * v; o.walk += v; } o.row = Math.abs(dx) > Math.abs(dy) * 0.9 ? 1 : dy > 0 ? 2 : 3; o.flip = dx < 0; o.still = false; } else o.still = true; }
      else if (o.kind === 'carry') { const u = (T % 18), A = [o.hx, o.hy], B = o.to, k = u < 6 ? u / 6 : u < 11 ? 1 : u < 17 ? 1 - (u - 11) / 6 : 0; if (d > 30) { o.x = A[0] + (B[0] - A[0]) * k; o.y = A[1] + (B[1] - A[1]) * k; } o.f = u < 6 ? 0 : u < 8 ? 1 : u < 9.5 ? 2 : u < 11 ? 3 : 0; o.flip = u >= 11 && u < 17; }
      else if (o.ax !== undefined) { if (d > 40) o.ph = (o.ph === undefined ? o.hx * 0.01 : o.ph) + dt * o.w; const p = o.ph || 0; o.x = o.hx + Math.sin(p) * o.ax; o.y = o.hy + Math.sin(p * 2) * o.ay; o.flip = Math.cos(p) < 0; }
      if (o.say) { if (d > 90) o.met = false; if (came && !o.met && d < 46 && !(this.talkT > 0) && !this.asking && !m.run && (o.kind === 'sea' || o.kind === 'ice' || o.kind === 'icefish') === !!m.swim) this.wildTalk(o); }
      if (o.spots && Math.abs(o.x - px) > 0.15) o.flip = o.x < px;
    });
  }
  wildTalk(o) { o.met = true; this.talkT = 3.4; o.said = ((o.said === undefined ? -1 : o.said) + 1) % o.say.length; const t = this.xmas && this.state.season === 'winter' && o.said === 0 && o.kind === 'camper' ? (this.state.theme === 'night' ? 'Merry Christmas! Stay and get warm.' : 'Merry Christmas! Good morning.') : o.say[o.said]; this.say(t, o, 3600); }
  wildSolid(water) { return (this.acts || []).filter((o) => o.r && (o.kind === 'sea' || o.kind === 'ice' || o.kind === 'icefish') === water).map((o) => { const K = ({ sea: 1.4, ice: 1.25, icefish: 1.25, camper: 1.08, girl: 1.08, carry: 1.08, fisher: 1.15 }[o.kind] || 1); return [o.x + (o.r[2] || 0) * K, o.y, o.r[0] * K, o.r[1] * K]; }); }
  wildCell(c, sheet, row, col, x, y, flip, z, raw) {
    const i = this.sp('wx_' + sheet, raw), M = this.W.atlas[sheet]; if (!i || !M) return; const [w, h, ax, ay] = M;
    const q = 4; /* the canvas itself scales by i.k */ c.save(); c.translate(x, y); if (flip) c.scale(-1, 1); c.drawImage(i, col * w * q, row * h * q, w * q, h * q, -ax * z, -ay * z, w * z, h * z); c.restore();
  }
  wildDraw(c, L, see, lit, sh) {
    const T = this.tt, s = this.state.season, night = this.state.theme === 'night';
    // the frog out on the water sits on a lily pad, drawn under the pond's ducks and frogs
    const pad = this.img.wx_lilypad; if (pad && s !== 'winter' && see(-234, 342, 40, 24)) L.push([300, () => c.drawImage(pad, 0, night ? 24 : 0, 40, 24, -234, 342, 40, 24)]);
    const fx = -286, fy = 652;
    // the camp fire, live: lit at night, by day only the burnt wood with a thin dark smoke
    const smoke = (x, y, p) => { const i = this.img.wx_fire_smoke; if (i) c.drawImage(i, (Math.floor(T / 0.2 + p) % 12) * 32, 0, 32, 64, x - 16, y - 66, 32, 64); };
    if (!night && see(fx - 100, fy - 110, 200, 160)) L.push([fy + 9, () => { const i = this.img.wx_fire_out; if (i) c.drawImage(i, { spring: 0, summer: 1, autumn: 2, winter: 3 }[s] * 58, 0, 58, 40, fx - 28, fy - 21, 58, 40); smoke(fx, fy, 0); }]);
    const town = s === 'summer' ? [1082, 700] : s === 'winter' ? [1078, 712] : null;
    if (!night && town && see(town[0] - 40, town[1] - 80, 80, 90)) L.push([town[1] + 12, () => smoke(town[0], town[1], 5)]);
    if (night && see(fx - 100, fy - 90, 200, 140)) L.push([fy + 9, () => { const i = this.img.wx_fire_night, g = this.img.wx_fire_glow, f = Math.floor(T / 0.075) % 16, fl = fireFlicker(T); if (g) { c.globalCompositeOperation = 'lighter'; c.globalAlpha = 0.93 * fl; c.drawImage(g, fx - 95, fy - 68); c.globalAlpha = 1; c.globalCompositeOperation = 'source-over'; } if (i) c.drawImage(i, f * 66, (s === 'winter' ? 1 : 0) * 75, 66, 75, fx - 34, fy - 56, 66, 75); drawFireSparks(c, fx, fy, T, 1); }]);
    (this.acts || []).forEach((o) => {
      // the snowman stays where she built it while she is out walking
      if (o.kind === 'girl' && o.mode === 'walk' && o.sheet === 'campers_winter_day' && o.actRow === 3) { const [hx, hy] = o.P[0]; L.push([hy, () => { const i = this.sp('wx_campers_winter_day'); if (!i) return; c.save(); c.translate(hx, hy); c.scale(-1.08, 1.08); c.drawImage(i, (3 * 56 + 35) * 4, (3 * 52 + 31) * 4, 72, 84, 7, -20, 18, 21); c.restore(); }]); }
      if (o.kind === 'xtree') { if (see(o.x - 60, o.y - 130, 170, 180)) L.push([o.y + 4, () => this.treeDraw(c, o.x, o.y - 2, T, night)]); return; }
      if (!see(o.x - 50, o.y - 70, 100, 90)) return;
      L.push([o.z || o.y, () => {
        const K = ({ sea: 1.4, ice: 1.25, icefish: 1.25, camper: 1.08, girl: 1.08, carry: 1.08, fisher: 1.15 }[o.kind] || 1); c.save(); c.translate(o.x, o.y); c.scale(K, K); c.translate(-(o.x), -(o.y));
        const mv = o.path.length, k = o.kind; let row = o.row || 0, col = 0, z = 1, flip = !!o.flip, y = o.y - TALK.hop(o, T);
        if (k === 'camper') { col = o.sheet.endsWith('_day') ? Math.floor(T * [1.2, 3, 0.7, 2, 1.4][row] + row) % 4 : row === 3 ? [0, 0, 0, 2, 0, 3, 0, 1][Math.floor(T * 0.7) % 8] : Math.floor(T * (row === 1 ? 4 : 1.6) + row) % 4; z = 1.08; }
        else if (k === 'girl') {
          z = 1.08; const act = o.mode === 'act', idle = o.sheet.startsWith('walk_');
          if (act) { row = o.actRow; flip = !idle && o.face; col = idle ? 3 : Math.floor(T * [1.2, 3, 0.7, 2][row] + row) % 4; }
          else { const v = Math.abs(o.vy) > Math.abs(o.vx); row = o.base + (v ? (o.vy > 0 ? 0 : 1) : 2); flip = !v && o.vx < 0; col = o.still ? 3 : Math.floor(o.walk / 8) % 4; }
          if (!act || idle) sh(o.x, o.y, 11);
        }
        else if (k === 'carry') { col = o.f || 0; if (col === 0 && (T % 18) >= 17) col = 3; z = 1.08; sh(o.x, o.y, 11); }
        else if (k === 'fisher') { col = [0, 0, 0, 1, 0, 0, 2, 3][Math.floor(T * 0.9) % 8]; z = 1.08; sh(o.x, o.y, 13); }
        else if (k === 'hiker') { col = o.still ? 0 : Math.floor(o.walk / 10) % 4; flip = row === 1 && flip; z = 1.1; sh(o.x, o.y, 11); }
        else if (k === 'deer') { sh(o.x, o.y, 13); if (mv) { const v = o.d === 'u' || o.d === 'd'; row = v ? 1 : 0; col = v ? (o.d === 'u' ? 2 : 0) + Math.floor(o.walk / 12) % 2 : Math.floor(o.walk / 10) % 4; if (v) flip = false; } else if (o.rest) { row = 3; col = Math.min(3, Math.floor(o.t / 1.2)); } else { row = 2; col = [0, 1, 0, 2, 3, 3][Math.floor(T * 0.8 + o.hx) % 6 & 7] || 0; } }
        else if (k === 'rabbit') { sh(o.x, o.y, 7); if (mv) { col = Math.floor(o.walk / 9) % 4; y -= Math.abs(Math.sin(o.walk / 11)) * 4; } else if (o.rest) { row = 3; col = o.t > 4 ? 1 : 0; } else { row = 1; col = Math.floor(T * 1.1 + o.hx) % 4; } }
        else if (k === 'fox') { sh(o.x, o.y, 11); if (mv) { const v = o.d === 'u' || o.d === 'd'; row = v ? 1 : 0; col = v ? (o.d === 'u' ? 2 : 0) + Math.floor(o.walk / 11) % 2 : Math.floor(o.walk / 9) % 4; if (v) flip = false; } else if (o.rest) { row = 3; col = o.t < 2 ? 0 : o.t < 4 ? 1 : 2 + Math.floor(T * 0.5) % 2; } else { row = 2; col = o.t < 5 ? 0 : Math.floor(T * 0.7) % 4; } }
        else if (k === 'duck') { col = night ? 0 : [0, 1, 0, 1, 0, 0, 2, 0, 1, 3][Math.floor(Math.abs(T * 0.9 + o.hx)) % 10]; if (row === 1 && col > 1) col = 1; y += Math.sin(T * 1.7 + o.hx) * 0.6; c.globalAlpha = 0.35; c.strokeStyle = night ? '#9fb4ff' : '#ffffff'; c.lineWidth = 1; c.beginPath(); c.ellipse(o.x, y, (row === 1 ? 22 : 11) + Math.sin(T * 1.5 + o.hx) * 2, 3, 0, 0, 3.14); c.stroke(); c.globalAlpha = 1; }
        else if (k === 'squirrel') { row = 2; sh(o.x, o.y, 6); col = mv ? 2 + Math.floor(o.walk / 10) % 2 : Math.floor(T * 2.2) % 7 < 4 ? Math.floor(T * 3) % 2 : 0; }
        else if (k === 'hedgehog') { row = 3; sh(o.x, o.y, 8); const curl = !this.me.swim && Math.hypot(this.me.x - o.x, this.me.y - o.y) < 34; col = curl ? 3 : mv ? Math.floor(o.walk / 4) % 2 : o.t < 3 ? 2 : o.rest ? 3 : 0; }
        else if (k === 'frog') { const u = (T + o.i * 2.1) % 7; row = u > 6 ? 3 : 2; col = u > 6 ? Math.floor((u - 6) * 4) : [0, 0, 1, 2, 0, 3, 0][Math.floor(u)]; flip = o.i === 0; if (u > 6) y -= Math.sin((u - 6) * Math.PI) * 9; }
        else if (k === 'owl') { row = 0; col = night ? [0, 0, 1, 0, 2, 0, 3][Math.floor(T * 0.8) % 7] : 1; }
        else if (k === 'sea') { y += Math.sin(T * 2 + o.hx) * 1.3; col = Math.floor(T * (row === 0 ? 5 : 2.6)) % 4; if (row === 3) flip = false; c.globalAlpha = 0.42; c.fillStyle = '#ffffff'; c.beginPath(); c.ellipse(o.x, y - 3, o.r[0] + 3 + Math.sin(T * 3) * 1.5, 5, 0, 0, 6.3); c.fill(); c.globalAlpha = 1; }
        else if (k === 'ice') { col = row === 0 ? Math.floor(T * 1.3) % 4 : [0, 0, 1, 2, 0, 0, 3, 3][Math.floor(T * 1.6) % 8]; sh(o.x, o.y, 11); }
        else if (k === 'icefish') { col = [0, 0, 1, 1, 0, 0, 0, 3][Math.floor(T * 0.8) % 8]; sh(o.x, o.y, 14); this.iceHole(c, o.x + 24, o.y + 5, T, night); }
        const sheet = k === 'girl' && o.mode === 'walk' ? o.stroll : o.sheet; this.wildCell(c, sheet, row, col, o.x, y, flip, z);
        if (k === 'icefish') this.iceTackle(c, o.x, o.y, T, night, col);
        // the fire and the lamps warm whoever is near them at night
        if (night) { const v = Math.max(0, 1 - Math.hypot(o.x - fx, (o.y - fy) * 1.4) / 120) * 0.8 * fireFlicker(T) + lit(o.x, o.y) * 0.8; if (v > 0.05) { c.globalAlpha = Math.min(0.8, v); this.wildCell(c, sheet, row, col, o.x, y, flip, z, true); c.globalAlpha = 1; } }
        c.restore();
      }]);
      if (o.kind === 'sea') this.afloat.push([o.x, o.y - 4, (o.r[0] + 3) * 1.4, (o.r[1] + 1) * 1.4]);
    });
  }
  // one sheet: the shadow and the tree by day, four twinkling night pictures, and the glow of the lamps to add on top
  treeDraw(c, x, y, T, night) {
    const i = this.img.wx_xmas_tree; if (!i) return; const f = night ? Math.floor(T / 0.38) % 4 : 0, cell = (col, row) => c.drawImage(i, col * 143, row * 154, 143, 154, x - 45, y - 126, 143, 154);
    if (!night) { cell(0, 0); return; }
    cell(f, 1); c.globalCompositeOperation = 'lighter'; c.globalAlpha = 0.7; cell(f, 2); c.globalAlpha = 1; c.globalCompositeOperation = 'source-over';
  }
  // a round hole sawn in the ice by his stool: broken white rim, dark water, shavings heaped beside it
  iceHole(c, x, y, T, night) {
    const oval = (X, Y, rx, ry, f) => { c.fillStyle = f; c.beginPath(); c.ellipse(X, Y, rx, ry, 0, 0, 6.3); c.fill(); };
    oval(x, y + 0.5, 11, 6.2, night ? '#5a70b0' : '#7fb2cc'); oval(x, y, 9.6, 5.3, night ? '#c3d0f5' : '#ffffff'); oval(x, y + 0.6, 7.4, 3.9, night ? '#2a3a78' : '#3f86b0'); oval(x, y + 1.1, 6.4, 3.1, night ? '#070d2c' : '#0d2f55');
    c.fillStyle = night ? '#c3d0f5' : '#ffffff'; [[-10, -2], [-7, 4], [6, -5], [9, 3], [1, 6], [-2, -6]].forEach((p) => c.fillRect(x + p[0], y + p[1], 2.2, 1.8));
    [[13, 3, 4.2], [17, 4.5, 2.8], [12, 6, 2.6]].forEach((p) => { oval(x + p[0], y + p[1] + 0.8, p[2], p[2] * 0.55, night ? '#5a70b0' : '#8dbbd2'); oval(x + p[0], y + p[1], p[2], p[2] * 0.55, night ? '#ced9fa' : '#ffffff'); });
    c.strokeStyle = night ? 'rgba(150,170,235,0.7)' : 'rgba(190,230,255,0.85)'; c.lineWidth = 0.8; const r = (T * 0.7) % 1; c.globalAlpha = 1 - r; c.beginPath(); c.ellipse(x - 1.5, y + 1, 1.5 + r * 4, 0.8 + r * 2, 0, 0, 6.3); c.stroke(); c.globalAlpha = 1;
  }
  // the line carried on down into the hole, its float bobbing, and the bucket beside the stool
  iceTackle(c, x, y, T, night, col) {
    const bob = Math.sin(T * 2.6) * 0.9, bx = x - 27;
    if (col !== 3) { c.strokeStyle = night ? '#dbe4ff' : '#ffffff'; c.lineWidth = 0.9; c.beginPath(); c.moveTo(x + 23, y - 2); c.lineTo(x + 23.5, y + 5 + bob); c.stroke(); c.fillStyle = '#e0453a'; c.fillRect(x + 22, y + 4 + bob, 3, 2.4); c.fillStyle = '#ffffff'; c.fillRect(x + 22, y + 3 + bob, 3, 1.2); }
    c.fillStyle = night ? '#6a5482' : '#9a6a40'; c.beginPath(); c.moveTo(bx, y - 7); c.lineTo(bx + 10, y - 7); c.lineTo(bx + 8.5, y + 1); c.lineTo(bx + 1.5, y + 1); c.closePath(); c.fill(); c.fillStyle = night ? '#a58cc0' : '#c9955f'; c.beginPath(); c.ellipse(bx + 5, y - 7, 5, 2.1, 0, 0, 6.3); c.fill(); c.fillStyle = night ? '#3a2e54' : '#5a3d28'; c.beginPath(); c.ellipse(bx + 5, y - 6.7, 3.6, 1.3, 0, 0, 6.3); c.fill();
  }
  // Enter or space: talk to whoever stands closest
  greet() {
    const a = TALK.near(this); if (a) { TALK.talk(this, a); return 1; }
    { const m = this.me, D = (o) => Math.hypot(o.x - m.x, o.y - m.y), t = (this.talkers || []).filter((o) => D(o) < 60).sort((a, b) => D(a) - D(b))[0]; if (t && !this.folk.some((o) => D(o) < D(t))) { this.wildTalk(t); return true; } }
    const m = this.me, w = !!m.swim, D = (o) => Math.hypot(o.x - m.x, o.y - m.y), L = this.folk.filter((o) => !!o.wetNow === w && D(o) < (w ? 70 : 58)).map((o) => [D(o) + (o.met ? 40 : 0) + (this.who === o ? 40 : 0), () => this.chat(o)]).concat(w ? this.bathers.filter((o) => o.on && D(o) < 74).map((o) => [D(o), () => { o.met = true; this.talkT = 3.4; o.said = ((o.said === undefined ? -1 : o.said) + 1) % o.lines.length; this.say(o.lines[o.said], o, 4000); }]) : this.pets.filter((o) => D(o) < 44).map((o) => [D(o), () => { o.met = true; o.path = []; o.t = 0; o.wait = 3.5; o.happy = this.tt + 3; this.talkT = 2.4; this.say(o.dog ? 'Woof woof!' : 'Purrrr...', o, 2000); }])).concat(w && this.state.season === 'winter' ? this.seals.filter((o) => !o.act && Math.hypot(o.x - m.x, o.y - m.y) < 72).map((o) => [Math.hypot(o.x - m.x, o.y - m.y), () => this.sealStart(o)]) : []).sort((a, b) => a[0] - b[0]); if (L.length) { L[0][1](); return L.length; } if (Math.hypot(this.bot.x - m.x, this.bot.y - m.y) < 90) { this.botTalk(); return 1; } return 0;
  }
  emote(n, sec) { const m = this.me; m.mode = 'emote'; m.em = n; m.t = 0; m.len = sec; m.d = 'd'; m.path = []; m.then = null; }
  visit(k, e) {
    e.preventDefault(); e.stopPropagation(); clearTimeout(this.hello); const b = this.W.buildings[k]; if (!b || !this.playing()) return;
    if (this.state.far) this.setState({ far: false });
    this.trip = (this.trip || 0) + 1; const id = this.trip; this.hush(); this.quiet(); this.focus(); this.doorNo = k;
    const q = this.door(k), there = () => { if (id !== this.trip) return; this.me.run = false; if (Math.hypot(this.me.x - q[0], this.me.y - q[1]) < 80) this.askDoor(k); else this.doorNo = null; };
    const walk = () => { this.me.run = true; if (!this.me.swim && this.island(q[0], q[1]) !== this.island(this.me.x, this.me.y)) this.cross(q, walk); else this.go(q[0], q[1], there); };
    if (this.me.swim) this.ashore(q[0], q[1], walk); else walk();
  }
  side(e, id) { e.preventDefault(); this.jump(id); }
  seed() {
    const s = this.state.season, t = this.state.theme, n = { winter: 180, spring: 56, summer: 0, autumn: 50 }[s]; this.parts = [];
    for (let i = 0; i < n; i++) this.parts.push({ x: Math.random() * 2440 - 500, y: Math.random() * 1100 - 200, z: Math.random(), p: Math.random() * 6.28, c: Math.floor(Math.random() * 4) });
  }
  // autumn nights are spooky: lanterns by the doors, skeletons, a shy ghost, bats, a black cat and eyes in the trees
  // the Halloween sheet, fetched only on an autumn night: a dimmed copy for the dark, and the lit pumpkin faces
  spookArt() {
    const i = this.img.spooky; if (!i) { this.pic(this.A.spooky, 'spooky'); return null; }
    let a = this.spk; if (a && a.src === i) return a;
    const make = () => { const c = document.createElement('canvas'); c.width = i.width; c.height = i.height; return c; }, dim = make(), g = dim.getContext('2d');
    g.drawImage(i, 0, 0); g.globalCompositeOperation = 'multiply'; g.fillStyle = '#8f8cc8'; g.fillRect(0, 0, i.width, i.height); g.globalCompositeOperation = 'destination-in'; g.drawImage(i, 0, 0);
    const face = document.createElement('canvas'); face.width = i.width; face.height = 104; const f = face.getContext('2d'); f.drawImage(i, 0, 0);
    try { const d = f.getImageData(0, 0, face.width, face.height), p = d.data; for (let n = 0; n < p.length; n += 4) if (!(p[n] > 225 && p[n + 1] > 165 && p[n + 2] < 170)) p[n + 3] = 0; f.putImageData(d, 0, 0); } catch (e) { f.clearRect(0, 0, face.width, face.height); }
    return (a = this.spk = { src: i, dim, face });
  }
  haunt() {
    this.wet = false; this.over = null; const taken = [];
    // only where there is room all round, so nothing here ever closes a way through
    const fits = (x, y) => this.free(x, y) && [0, 1, 2, 3, 4, 5, 6, 7].every((a) => this.free(x + Math.cos(a * 0.785) * 30, y + Math.sin(a * 0.785) * 24)) && !taken.some((o) => Math.hypot(o[0] - x, o[1] - y) < 56);
    const spot = (x0, y0) => { for (let r = 0; r <= 120; r += 8) for (let a = 0; a < 8; a++) { const x = Math.round(x0 + Math.cos(a * 0.785) * r), y = Math.round(y0 + Math.sin(a * 0.785) * r); if (fits(x, y)) { taken.push([x, y]); return { x, y }; } } return null; };
    const lamps = []; Object.values(this.W.buildings).forEach((b, i) => { const q = spot(b.door[0] + (i % 2 ? 40 : -40), b.door[1] + 6); if (q) lamps.push(q); });
    [[372, 690], [648, 560], [940, 940], [240, 480], [1240, 640], [-150, 430], [-240, 700], [1560, 770]].forEach((q) => { const o = spot(q[0], q[1]); if (o) lamps.push(o); });
    const bones = [[560, 420, 'I trained all night too. Look how that went.'], [150, 720, 'Boo! Sorry. Nobody ever visits this corner.'], [1150, 930, 'Still waiting for my loss to converge.'], [-118, 408, 'I came for the campsite. I stayed forever.']].map((q) => { const o = spot(q[0], q[1]); return o && Object.assign(o, { line: q[2], said: false }); }).filter(Boolean);
    const hand = spot(330, 320), cat = spot(610, 700);
    return { lamps, bones, hand, cat, up: 0 };
  }
  // they are solid: their little footprints are taken off the walk map for the night, so routes go round them
  wall(q) {
    const s = this.state.season, C = this.G.cell; this.open = [s, this.G.by[s]];
    const rows = this.G.by[s].map((row) => [...row]); q.lamps.concat(q.bones, q.cat ? [q.cat] : []).forEach((o) => { for (let y = o.y - 6; y <= o.y + 2; y += 4) for (let x = o.x - 10; x <= o.x + 10; x += 4) { const r = rows[Math.floor(y / C)]; const k = Math.floor((x + 480) / C); if (r && r[k] === '.') r[k] = '#'; } });
    this.G.by[s] = rows.map((row) => row.join('')); this.settle();
  }
  unhaunt() { if (this.open) { this.G.by[this.open[0]] = this.open[1]; this.open = null; } }
  hauntStep(dt) {
    const key = this.key(); if (this.spookKey !== key || !this.spook) { this.unhaunt(); this.spookKey = key; this.spook = this.haunt(); this.wall(this.spook); }
    const q = this.spook, m = this.me, near = (o, r) => Math.hypot(m.x - o.x, (m.y - o.y) * 1.3) < r;
    q.bones.forEach((o) => { if (near(o, 62)) { if (!o.said && this.playing() && !this.asking) { o.said = true; this.say(o.line); } } else if (!near(o, 130)) o.said = false; });
    if (q.hand) q.up = Math.max(0, Math.min(1, q.up + (near(q.hand, 90) ? dt * 1.8 : -dt)));
  }
  spr(c, a, col, row, x, y, light) {
    const put = (im) => c.drawImage(im, col * 112, row * 104, 112, 104, x - 28, y - 50, 56, 52);
    put(a.dim); if (light > 0.03) { const was = c.globalAlpha; c.globalAlpha = was * Math.min(0.85, light); put(a.src); c.globalAlpha = was; }
  }
  hauntDraw(c, L, see, lit) {
    const q = this.spook, T = this.tt, a = this.spookArt(); if (!a) return;
    const shade = (x, y, w) => { c.fillStyle = 'rgba(12,8,34,0.38)'; c.beginPath(); c.ellipse(x, y - 1, w, w * 0.3, 0, 0, 6.3); c.fill(); };
    const add = (o, fn) => { if (see(o.x - 30, o.y - 54, 60, 60)) L.push([o.y, fn]); };
    q.lamps.forEach((o, i) => add(o, () => { const n = i % 4; shade(o.x, o.y, 14); this.spr(c, a, n, 0, o.x, o.y, 0.3 + lit(o.x, o.y)); c.globalAlpha = 0.85 + 0.15 * Math.sin(T * 9 + i * 2.3); c.drawImage(a.face, n * 112, 0, 112, 104, o.x - 28, o.y - 50, 56, 52); c.globalAlpha = 1; }));
    q.bones.forEach((o, i) => add(o, () => {
      const t = Math.floor(T * 3.2), sits = i === 1, row = sits ? 3 : o.said ? 2 : 1, col = sits ? (o.said ? t % 3 : 3) : o.said ? [0, 1, 2, 1][t % 4] : [0, 1, 2, 1][Math.floor(T * 1.1 + i) % 4];
      shade(o.x, o.y, sits ? 17 : 12); this.spr(c, a, col, row, o.x, o.y, lit(o.x, o.y));
    }));
    if (q.cat) add(q.cat, () => { const o = q.cat, t = T % 9; shade(o.x, o.y, 11); this.spr(c, a, t < 0.25 ? 1 : t > 6 ? 2 + Math.floor(T * 2) % 2 : 0, 5, o.x, o.y, lit(o.x, o.y) + 0.12); });
    if (q.hand && q.up > 0) add(q.hand, () => { const u = q.up; q.held = u >= 1 ? (q.held || T) : 0; this.spr(c, a, u < 0.4 ? 0 : u < 0.8 ? 1 : q.held && T - q.held > 1.2 ? 3 : 2, 6, q.hand.x, q.hand.y, lit(q.hand.x, q.hand.y) + 0.15); });
  }
  hauntGlow(c) {
    const q = this.spook, T = this.tt, m = this.me; let o = this.pkGlow; if (!o) { o = this.pkGlow = document.createElement('canvas'); o.width = o.height = 64; const x = o.getContext('2d'), h = x.createRadialGradient(32, 32, 0, 32, 32, 32); h.addColorStop(0, '#ff9a2a'); h.addColorStop(1, 'rgba(0,0,0,0)'); x.fillStyle = h; x.fillRect(0, 0, 64, 64); }
    c.globalCompositeOperation = 'lighter'; q.lamps.forEach((p, i) => { c.globalAlpha = 0.3 + 0.08 * Math.sin(T * 7 + i * 2) + 0.05 * Math.sin(T * 13 + i); c.drawImage(o, p.x - 30, p.y - 38, 60, 52); }); c.globalCompositeOperation = 'source-over';
    // eyes in the trees, blinking
    c.fillStyle = '#ffd23a'; [[46, 300], [40, 815], [1396, 862], [408, 70], [1290, 940], [-8, 550], [-455, 262], [-465, 770], [-120, 930], [1820, 900]].forEach((p, i) => { c.globalAlpha = (T * 0.6 + i * 1.7) % 5 < 0.25 || (T * 0.23 + i * 0.41) % 3 < 1 ? 0 : 0.95; c.fillRect(p[0] - 6, p[1], 4, 3); c.fillRect(p[0] + 3, p[1], 4, 3); });
    // a shy ghost: it hides its eyes, peeks, and fades away when he comes close
    const gx = 250 + Math.sin(T * 0.17) * 150, gy = 420 + Math.sin(T * 0.31) * 90 + Math.sin(T * 2) * 4, d = Math.hypot(m.x - gx, m.y - gy), far = Math.max(0, Math.min(1, (d - 60) / 90)), art = this.spookArt();
    if (art && far > 0.02) { c.globalAlpha = 0.72 * far; this.spr(c, art, d < 130 ? 2 : d < 190 ? 3 : Math.floor(T * 1.4) % 2, 4, gx, gy, 0.25); c.globalAlpha = 1; }
    // bats
    c.fillStyle = '#0d0820'; c.globalAlpha = 0.95; for (let i = 0; i < 6; i++) { const x = 1960 - ((T * (46 + i * 5) + i * 263) % 2500), y = 130 + i * 118 % 560 + Math.sin(T * 2.3 + i) * 16, up = Math.floor(T * 9 + i) % 2 ? -4 : 2; TALK.mark(this, 'bat', i, x, y); c.fillRect(x - 2, y - 1, 5, 4); c.fillRect(x - 8, y + up, 6, 2); c.fillRect(x + 3, y + up, 6, 2); c.fillRect(x - 12, y + up + 2, 4, 2); c.fillRect(x + 9, y + up + 2, 4, 2); }
    c.globalAlpha = 1;
  }
  // autumn: raked heaps of dry leaves. Run through one and it scatters; it is whole again when the light or season changes
  raked() {
    const out = [], fits = (x, y) => this.free(x, y) && this.free(x - 22, y) && this.free(x + 22, y) && this.free(x, y - 10) && this.free(x, y + 6);
    this.wet = false; this.over = null;
    [[468, 688], [102, 262], [582, 178], [126, 610], [774, 688], [294, 832], [600, 508], [402, 262], [84, 436], [252, 220], [642, 640], [180, 802], [510, 262], [192, 298], [-110, 560], [-330, 870], [-420, 270], [1600, 830]].forEach((q, n) => {
      for (let r = 0; r <= 72; r += 8) for (let a = 0; a < 8; a++) { const x = q[0] + Math.round(Math.cos(a * 0.785) * r), y = q[1] + Math.round(Math.sin(a * 0.785) * r); if (fits(x, y) && !out.some((o) => Math.hypot(o.x - x, o.y - y) < 60)) { out.push({ x, y, v: n % 3, gone: false, floor: null }); return; } }
    });
    return out;
  }
  leafCols() { const day = ['#d88a10', '#d4683a', '#a85a30', '#e6ac3c', '#b84434', '#8c4a2c']; if (this.state.theme !== 'night') return day; return day.map((h) => '#' + [1, 3, 5].map((i, k) => Math.round(parseInt(h.slice(i, i + 2), 16) * [0.46, 0.44, 0.66][k]).toString(16).padStart(2, '0')).join('')); }
  leaf(g, x, y, col, turn) { g.fillStyle = col; const X = Math.round(x / 2) * 2, Y = Math.round(y / 2) * 2, d = turn ? 2 : -2; g.fillRect(X - d - 2, Y - 2, 4, 2); g.fillRect(X - 2, Y, 4, 2); if (turn) g.fillRect(X, Y + 2, 4, 2); else g.fillRect(X - 4, Y + 2, 4, 2); }
  heapArt(v) {
    const key = this.key() + v, C = this.heaps || (this.heaps = {}); if (C[key]) return C[key];
    const c = C[key] = document.createElement('canvas'); c.width = 60; c.height = 36; const g = c.getContext('2d'), col = this.leafCols(); let n = 11 + v * 97; const rnd = () => (n = (n * 16807) % 2147483647) / 2147483647, L = [];
    g.fillStyle = 'rgba(30,14,20,0.32)'; g.beginPath(); g.ellipse(30, 28, 28, 7, 0, 0, 6.3); g.fill();
    for (let i = 0; i < 110; i++) { const u = rnd() * 2 - 1, top = (1 - u * u) * (17 + v * 2); L.push([30 + u * 25, 29 - rnd() * top + rnd() * 3, col[Math.floor(rnd() * col.length)], rnd() < 0.5]); }
    L.sort((a, q) => a[1] - q[1]).forEach((l) => { this.leaf(g, l[0] + 1, l[1] + 1, 'rgba(40,16,10,0.5)', l[3]); this.leaf(g, l[0], l[1], l[2], l[3]); });
    return c;
  }
  heapStep(dt) {
    const key = this.key();
    if (this.heapKey !== key || !this.mounds) { this.heapKey = key; this.heaps = {}; this.mounds = this.raked(); this.flying = []; this.heapWas = null; }
    const who = [this.me, this.bot], was = this.heapWas || who.map((o) => [o.x, o.y]);
    who.forEach((o, i) => { const dx = o.x - was[i][0], dy = o.y - was[i][1], step = Math.hypot(dx, dy); if (step < 0.15 || step > 40 || o.swim) return;
      this.mounds.forEach((q) => { if (q.gone || Math.abs(o.x - q.x) > 27 || Math.abs(o.y - q.y) > 13) return; q.gone = true; const f = q.floor = document.createElement('canvas'); f.width = 220; f.height = 150; const col = this.leafCols(), ux = dx / step, uy = dy / step;
        for (let k = 0; k < 70; k++) { const a = Math.random() * 6.28, sp = 20 + Math.random() * 90; this.flying.push({ q, x: q.x + (Math.random() - 0.5) * 36, y: q.y + (Math.random() - 0.5) * 8, z: 3 + Math.random() * 12, u: Math.cos(a) * sp + ux * 70, v: Math.sin(a) * sp * 0.55 + uy * 45, w: 45 + Math.random() * 110, p: Math.random() * 6.28, c: col[Math.floor(Math.random() * col.length)] }); }
      });
    });
    this.heapWas = who.map((o) => [o.x, o.y]);
    // each leaf flutters down and then stays where it fell, painted once onto a small patch under its heap
    this.flying = this.flying.filter((l) => { l.x += l.u * dt; l.y += l.v * dt; l.z += l.w * dt; l.w -= 260 * dt; if (l.w < -35) l.w = -35; l.u *= 1 - 1.9 * dt; l.v *= 1 - 1.9 * dt; l.p += dt * 9; if (l.z > 0) return true; const q = l.q; this.leaf(q.floor.getContext('2d'), l.x - q.x + 110, l.y - q.y + 75, l.c, Math.sin(l.p) > 0); return false; });
  }
  inWater(x, y) { const P = this.W.water || []; let q = false; for (let i = 0, j = P.length - 1; i < P.length; j = i++) if ((P[i][1] > y) !== (P[j][1] > y) && x < (P[j][0] - P[i][0]) * (y - P[i][1]) / (P[j][1] - P[i][1]) + P[i][0]) q = !q; return q && ((x - 1690) / 185) ** 2 + ((y - 190) / 116) ** 2 > 1; }
  step(dt) {
    this.tt += dt; this.talkT = Math.max(0, (this.talkT || 0) - dt); this.fx = (this.fx || 0) + dt; const m = this.me, b = this.bot, s = this.state.season, ox = m.x, oy = m.y; m.t += dt;
    if (m.mode === 'walk') { if (this.along(m, m.swim ? (s === 'winter' ? 135 : 74) : m.run ? 250 : 105, dt)) { m.mode = 'idle'; m.t = 0; m.arrived = true; const f = m.then; m.then = null; if (f) f(); } }
    else if (m.mode === 'emote' && m.t > m.len) { m.mode = 'idle'; m.t = 0; }
    // while the question is open, a step away from the water answers it with no
    if (this.held && this.asking) { const h = this.held, q = 6; if ((h[2][1] || this.tt - this.tapT > 0.24) && this.free(m.x + h[0] * q, m.y + h[1] * q)) this.hush(); }
    if (this.held && !this.asking && !(m.mode === 'emote' && m.em === 'five')) {
      const v = (m.swim ? (s === 'winter' ? 135 : 74) : 105) * dt, h = this.held, nx = m.x + h[0] * v, ny = m.y + h[1] * v; m.mode = 'keys'; m.path = []; m.then = null; m.d = h[2][0] ? (h[2][0] > 0 ? 'r' : 'l') : h[2][1] > 0 ? 'd' : 'u'; if (m.swim && h[0]) m.face = h[0] < 0 ? -1 : 1; const x0 = m.x, y0 = m.y;
      if (m.swim) this.unstick();
      // swimming or skating: an arrow that runs into the shore takes him out of the water
      if (m.swim) { const out = this.landAhead(h); if (out) { this.leave(null, out); return; } }
      this.wet = !!m.swim; for (let i = 0, n = Math.max(1, Math.ceil(v / 2)); i < n; i++) { if (this.free(m.x + h[0] * v / n, m.y)) m.x += h[0] * v / n; if (this.free(m.x, m.y + h[1] * v / n)) m.y += h[1] * v / n; } let stuck = m.x === x0 && m.y === y0; this.wet = false; m.walk += v;
      // walking into a door
      if (!m.swim && h[1] < -0.5 && (stuck || m.y === y0)) { const d = this.atDoor(); if (d && d !== this.doorNo) { this.askDoor(d); return; } }
      // lined up a little to one side of a gap: slide over to it
      if (stuck && (!h[0] || !h[1])) { this.wet = !!m.swim; const ax = h[1] ? 1 : 0; for (let o = 3; o <= 15 && stuck; o += 3) for (const g of [1, -1]) { const sx = ax ? g : 0, sy = ax ? 0 : g; if ([2, 4, 6, 9].every((k) => this.free(m.x + sx * o + h[0] * k, m.y + sy * o + h[1] * k)) && this.free(m.x + sx * Math.min(v, o), m.y + sy * Math.min(v, o))) { m.x += sx * Math.min(v, o); m.y += sy * Math.min(v, o); stuck = false; break; } } this.wet = false; }
      // the walkable shore and the water where he can swim do not quite meet, so both ways he reaches across the gap
      if (stuck) { const far = (test) => [8, 14, 20, 26, 32, 38, 44, 50, 56, 62, 68, 74, 80, 86, 92, 98].find((q) => test(m.x + h[0] * q, m.y + h[1] * q));
        // water hard against the pier and the rocks counts too, as long as there is swimming room close by
        const water = (x, y) => this.isSea(x, y) || (this.inWater(x, y) && ((q) => !!q && Math.hypot(q[0] - x, q[1] - y) < 70)(this.close('sea', x, y)));
        if (!m.swim) { const wet = this.nag !== false && far(water), over = () => { for (let q = 4; q < wet; q += 4) { const x = m.x + h[0] * q, y = m.y + h[1] * q; if (this.hard(x, y) && !this.deck(x, y)) return true; } return false; }; if (wet && !over()) this.askSwim(m.x + h[0] * (wet + 10), m.y + h[1] * (wet + 10)); }
        else { const out = this.landAhead(h, true); if (out) this.leave(null, out); } }
    } else if (m.mode === 'keys') { m.mode = 'idle'; m.t = 0; }
    if (m.mode === 'idle' && !m.swim && !this.asking && m.d === 'd' && m.t > 7) { const E = ['thumbs_up', 'look_at_watch', 'cheer'], n = E[this.en = ((this.en === undefined ? -1 : this.en) + 1) % E.length]; this.emote(n, n === 'cheer' ? 1.9 : 2.6); }
    if (m.mode === 'idle' && !this.asking && m.d !== 'd' && m.t > 3) { m.d = 'd'; m.t = 0; }
    const at = !m.swim && this.atDoor(); if (!at) this.doorNo = null;
    if (at && at !== this.doorNo && !this.asking && m.arrived && m.mode === 'idle') this.askDoor(at);
    m.arrived = false;
    if (!this.walked && (this.held || m.mode === 'walk')) { this.walked = true; this.layout(); }
    // the robot flies along his exact path, a few steps behind
    if (m.x !== ox || m.y !== oy) { this.trail.push([m.x, m.y]); m.last = this.tt; if (m.swim && Math.hypot(m.x - ox, m.y - oy) > 0.05) m.sd = Math.abs(m.x - ox) * 1.15 >= Math.abs(m.y - oy) ? 'r' : m.y > oy ? 'd' : 'u'; }
    let left = 0; for (let i = this.trail.length - 1; i > 0; i--) left += Math.hypot(this.trail[i][0] - this.trail[i - 1][0], this.trail[i][1] - this.trail[i - 1][1]);
    let mv = left - 38; const sx = b.x, sy = b.y; while (mv > 0 && this.trail.length > 1) { const q = this.trail[0], d = Math.hypot(q[0] - b.x, q[1] - b.y), v = Math.min(mv, (m.run ? 320 : 150) * dt - Math.hypot(b.x - sx, b.y - sy)); if (v <= 0.01) break; if (d <= v) { b.x = q[0]; b.y = q[1]; this.trail.shift(); mv -= d; if (d === 0) continue; } else { b.x += (q[0] - b.x) / d * v; b.y += (q[1] - b.y) / d * v; break; } }
    const dx = b.x - sx, dy = b.y - sy; if (Math.hypot(dx, dy) > 0.3) { b.d = Math.abs(dx) > Math.abs(dy) * 0.9 ? (dx > 0 ? 'r' : 'l') : dy > 0 ? 'd' : 'u'; b.t = 0; } else { b.t += dt; if (b.t > 0.5) b.d = Math.abs(m.y - b.y) > 30 || m.mode === 'emote' ? 'd' : m.x > b.x ? 'r' : 'l'; if (b.t > 2.5) b.d = 'd'; }
    this.botStep(dt); this.sealStep(dt); this.wildStep(dt);
    // people, animals and swimmers are solid: he slides past them instead of walking through
    if (!(m.dv && this.tt - m.dv < 1)) { const S = m.swim ? this.folk.filter((o) => o.wetNow && !(o.act && o.act.surf)).map((o) => o.act && o.act.skate ? [o.x, o.y - 2, 21, 11] : [o.x, o.y - 2, 34, 14]).concat(this.bathers.filter((o) => o.on).map((o) => [o.x, o.y, o.rx, o.ry]), this.afloat || [], this.wildSolid(true)) : this.folk.filter((o) => !o.wetNow && !(o.x > 820 && o.x < 872 && o.y > 500 && o.y < 692)).map((o) => [o.x, o.y, 21, 15.6]).concat(this.pets.map((o) => [o.x, o.y, 15, 11.1]), s === 'autumn' ? this.wild.map((o) => [o.x, o.y, 13, 9.6]) : [], this.wildSolid(false));
      // they never move him: he only stops, or walks around them when he is on his way to somewhere
      const moved = m.x !== ox || m.y !== oy; this.wet = !!m.swim; if (moved && !(m.swim && m.mode === 'walk')) S.forEach((q) => { const D = (x, y) => Math.hypot((x - q[0]) / q[2], (y - q[1]) / q[3]), d = D(m.x, m.y); if (d >= 1 || d >= D(ox, oy)) return;
        const e = m.path[m.path.length - 1]; if (!m.swim && m.mode === 'walk' && e && D(e[0], e[1]) < 1 + 12 / q[2]) { m.x = ox; m.y = oy; m.path = []; m.mode = 'idle'; m.t = 0; const f = m.then; m.then = null; if (f) f(); return; }
        const a = Math.atan2((m.y - q[1]) / q[3], (m.x - q[0]) / q[2]), st = Math.hypot(m.x - ox, m.y - oy) / q[2], tr = (w) => { const x = q[0] + Math.cos(a + w) * q[2] * 1.01, y = q[1] + Math.sin(a + w) * q[3] * 1.01; return this.free(x, y) && Math.hypot(x - ox, y - oy) < 9 ? [x, y] : null; };
        if (m.mode === 'walk') this.hit = S;
        const z = m.mode === 'walk' ? tr(st * (m.side || 1)) || ((m.side = -(m.side || 1)), tr(st * m.side)) : Math.abs(Math.sin(Math.atan2((m.y - oy) / q[3], (m.x - ox) / q[2]) - a)) > 0.45 ? tr(st * (Math.sin(Math.atan2((m.y - oy) / q[3], (m.x - ox) / q[2]) - a) > 0 ? 1 : -1)) : null; if (z) { m.x = z[0]; m.y = z[1]; } else { m.x = ox; m.y = oy; } }); this.wet = false; }
    if (m.mode === 'walk' && m.swim && m.path.length) { const d = Math.hypot(m.path[0][0] - m.x, m.path[0][1] - m.y), n = m.path.length, a = this.sail; if (!a || a.path !== m.path || n < a.n) this.sail = { path: m.path, n, t: this.tt, d }; else if (d < a.d - 6) { a.d = d; a.t = this.tt; } else if (this.tt - a.t > 0.8) { m.path = []; m.mode = 'idle'; m.t = 0; const f = m.then; m.then = null; this.sail = null; if (f) f(); } }
    // somebody stands in a narrow place on the way: find another way round, or stop beside them
    if (m.mode === 'walk' && !m.swim) { const a = this.stall; if (!a || a.path !== m.path) this.stall = { path: m.path, t: this.tt, x: m.x, y: m.y };
      else if (this.tt - a.t > 0.7) { if (Math.hypot(m.x - a.x, m.y - a.y) < 26) this.around(); else this.stall = { path: m.path, t: this.tt, x: m.x, y: m.y }; } } else this.stall = null;
    // townspeople and the cat: walk somewhere, look around, walk on
    const near = (o, r) => !m.swim && Math.hypot(o.x - m.x, o.y - m.y) < r, came = !!this.held || this.tt - (m.last || -9) < 0.5, clear = (list) => { const L = list.filter((q) => Math.hypot(q[0] - m.x, q[1] - m.y) > 150); return L.length ? L : list; }, walkers = () => this.folk.filter((o) => o.path.length).length;
    // nobody walks into him: whoever comes too close stops, waits and picks another way
    const stop = (o) => { if (!o.path.length || !near(o, 60)) return false; const q = o.path[0], to = Array.isArray(q) ? q : [q.x, q.y]; if ((to[0] - o.x) * (m.x - o.x) + (to[1] - o.y) * (m.y - o.y) <= 0) return false; o.path = []; o.t = 0; o.wait = 6 + Math.random() * 8; o.next = null; return true; };
    const stroll = (o, list) => { o.t += dt; if (o.talk > 0) { o.talk -= dt; return; } if (stop(o)) return; if (o.path.length) { if (this.along(o, o.v, dt)) { o.t = 0; o.wait = o.dog === undefined ? 8 + Math.random() * 10 : 9 + Math.random() * 14; if (o.dog === undefined) o.d = 'd'; } } else if (o.t > o.wait) { const L = clear(list), q = L[Math.floor(Math.random() * L.length)]; o.path = this.route(o, q[0] + (Math.random() - 0.5) * 34, q[1] + (Math.random() - 0.5) * 14); o.t = 0; o.wait = 9; } };
    const dark = this.state.theme === 'night', mine = (o) => this.ACTS[s].filter((q) => q.p === o.i && !(q.day && dark) && !(q.night && !dark) && !(q.xmas && !this.xmas)), done = (o) => { if (o.act && (o.act.sea || o.act.skate)) { const q = o.home || [690, 580]; if (o.wetNow) this.splash(o.x, o.y); o.x = q[0]; o.y = q[1]; } o.act = null; o.busy = 0; o.wetNow = false; o.trips = 1 + Math.floor(Math.random() * 3); o.t = 0; o.wait = 0.6 + Math.random() * 2; o.path = []; o.d = 'd'; }, begin = (o, q) => { o.act = q; o.busy = q.go ? 99 : q.sea ? 45 + Math.random() * 40 : 80 + Math.random() * 80; o.at = this.tt; if (q.skate) { o.wetNow = true; o.ph = 0; } else if (q.sea) { o.wetNow = true; o.ph = Math.random() * 6; } else if (!q.go) { o.x = q.x; o.y = q.y; } };
    if (this.scene !== s + dark) { this.scene = s + dark; const Q = [[128, 600], [180, 905], [1010, 752], [760, 905], [1360, 720], [660, 470], [390, 905], [1150, 905]]; this.folk.forEach((o) => { if (o.act) done(o); o.path = []; o.next = null; const L = o.i < 6 ? mine(o).filter((q) => !q.go) : []; if (L.length) { const q = L[Math.floor(Math.random() * L.length)]; o.home = q.sea ? [700, 596] : null; begin(o, q); } else { const used = this.ACTS[s].filter((a) => a.x && (o.i !== a.p)).map((a) => [a.x, a.y]).concat(this.folk.filter((u) => u.i < o.i && !u.act).map((u) => [u.x, u.y])), spot = Q.slice(o.i).concat(Q).find((c) => used.every((u) => Math.hypot(u[0] - c[0], u[1] - c[1]) > 90)) || Q[o.i], q = this.close('by', ...spot); o.x = q[0]; o.y = q[1]; o.d = 'd'; o.t = 0; o.wait = 40 + Math.random() * 60; } }); }
    // everybody has a place of their own and stays there for a while; one or two at most are on their way
    this.folk.forEach((o) => {
      o.cool = Math.max(0, (o.cool || 0) - dt); const q = o.act;
      if (q && o.busy > 0 && !q.go) { o.busy -= dt; if (o.talk > 0) o.talk -= dt; if (q.skate) { o.ph += dt * 0.55; o.x = 896 + Math.sin(o.ph) * 130; o.y = 150 + Math.sin(o.ph * 2) * 40; o.flip = Math.cos(o.ph) < 0; o.wetNow = true; } else if (q.sea && !q.surf) { o.ph += dt * 0.42; o.flip = Math.cos(o.ph) < 0; o.x = q.sea[0] + Math.sin(o.ph) * q.sea[2]; o.y = q.sea[1] + Math.sin(o.ph * 0.7) * q.sea[3]; }
        if (o.busy <= 0) { const L = mine(o).filter((n) => n !== q); if (!L.length || walkers() > 0 || near(o, 120) || (q.sea && o.x > this.cam - 40 && o.x < this.cam + this.vw + 40 && o.y > (this.camY || 0) - 40 && o.y < (this.camY || 0) + this.vh + 40)) o.busy = 25 + Math.random() * 30; else { done(o); const n = L[Math.floor(Math.random() * L.length)]; if (n.go) { const F = clear(this.spots).slice().sort((u, v) => Math.hypot(v[0] - o.x, v[1] - o.y) - Math.hypot(u[0] - o.x, u[1] - o.y))[Math.floor(Math.random() * 3)]; o.path = this.route(o, F[0], F[1]); if (o.path.length) begin(o, n); } else { const h = n.sea ? this.close('by', 700, 600) : this.close('by', n.x, n.y); o.home = h; o.path = this.route(o, h[0], h[1]); o.next = n; if (!o.path.length) begin(o, n); } o.wait = 4; } } }
      else if (q && q.go) { if (!o.path.length || stop(o)) { o.act = null; o.path = []; o.t = 0; o.wait = 6; o.d = 'd'; } else { const px = o.x; this.along(o, q.go, dt); if (Math.abs(o.x - px) > 0.15) o.flip = o.x < px; } }
      else { const was = o.path.length; if (o.path.length || o.talk > 0) stroll(o, this.spots); else { o.t += dt; if (o.t > o.wait && walkers() === 0) { const L = o.i < 6 ? mine(o).filter((n) => !n.go) : []; if (L.length) { const n = L[Math.floor(Math.random() * L.length)], h = n.sea ? this.close('by', 700, 600) : this.close('by', n.x, n.y); o.home = h; o.next = n; o.path = this.route(o, h[0], h[1]); if (!o.path.length) begin(o, n); } else { o.t = 99; stroll(o, this.spots); } } }
        if (was && !o.path.length && !(o.talk > 0)) { if (o.next && Math.hypot(o.x - o.home[0], o.y - o.home[1]) < 14) { const n = o.next; o.next = null; begin(o, n); if (n.sea) this.splash(o.x, o.y); } else if (o.i > 5) o.wait = 45 + Math.random() * 70; } }
      const far = Math.hypot(o.x - m.x, o.y - m.y); if (far > 74) o.met = false;
      if ((came || this.tt - (m.last || -9) < 7) && !o.met && !this.asking && !(this.talkT > 0) && !m.run && m.mode !== 'emote' && !!m.swim === !!o.wetNow && far < (o.wetNow ? 54 : 44)) this.chat(o);
    });
    this.pets.forEach((o) => { const was = o.path.length; stroll(o, this.spots); if (was && !o.path.length) { o.nap = Math.random() < (this.state.theme === 'night' ? 0.6 : 0.3); o.wait = o.nap ? 24 + Math.random() * 20 : 9 + Math.random() * 14; } if (o.dog && !o.nap && !o.path.length && Math.random() < dt * 0.012) { const c = this.pets[0]; o.path = this.route(o, c.x, c.y); if (!c.path.length) { c.t = 99; } } const pf = Math.hypot(o.x - m.x, o.y - m.y); if (pf > 60) o.met = false; if (came && !m.swim && !o.met && !(this.talkT > 0) && !this.asking && pf < 30) { o.met = true; o.path = []; o.t = 0; o.wait = 3.5; o.happy = this.tt + 3; this.talkT = 3; this.say(TALK.line(o.dog ? 'dog' : 'cat', s, this.state.theme === 'night'), o, 2000); } });
    // a pod of dolphins crosses the bay, jumping
    if (s === 'winter') this.pod = null; else this.nextPod -= dt; if (!this.pod && this.nextPod <= 0) { const v = Math.random() < 0.5 ? 1 : -1, low = Math.random() < 0.7; const lane = [[1005, 1140, 516], [1065, 1330, 200], [1500, 1800, 452], [1520, 1760, 590]][Math.floor(Math.random() * 4)]; this.pod = { x: lane[v > 0 ? 0 : 1], end: lane[v > 0 ? 1 : 0], y: lane[2], v: v * 62, t: 0, n: 2 + Math.floor(Math.random() * 2), was: [] }; }
    if (this.pod) { const f = this.pod; f.t += dt; f.x += f.v * dt; if ((f.v > 0 && f.x > f.end) || (f.v < 0 && f.x < f.end)) { this.pod = null; this.nextPod = (s === 'winter' ? 26 : 9) + Math.random() * 12; } else if (m.swim && !(this.talkT > 0) && Math.hypot(f.x - m.x, f.y - m.y) < 110) { this.talkT = 6; this.say('Whoa, dolphins!', m, 2600); } }
    // birds: gulls all day, and now and then a whole flock
    if (!this.flock && Math.random() < dt * 0.09) { const v = Math.random() < 0.5 ? 1 : -1; this.flock = { x: v > 0 ? -640 : 2080, y: 120 + Math.random() * 620, v: v * (70 + Math.random() * 30), k: s === 'autumn' || s === 'winter' ? 3 : 2, n: s === 'autumn' ? 9 : 7, up: (Math.random() - 0.5) * 16 }; } if (this.flock) { const f = this.flock; f.x += f.v * dt; f.y += f.up * dt; if (f.x > 2130 || f.x < -690) this.flock = null; }
    if (this.xmas && s === 'winter' && this.state.theme === 'night') {
      this.nextSanta -= dt; if (!this.santa && this.nextSanta <= 0) { const R = [[-580, 420, 2020, 806], [-580, 500, 2020, 770], [-580, 742, 2020, 742], [-580, 836, 2020, 700], [2020, 806, -580, 420], [2020, 742, -580, 742], [2020, 690, -580, 850], [250, -90, 250, 1090], [1700, 1090, 1700, -90], [-300, -90, -300, 1090]]; let k = Math.floor(Math.random() * R.length); if (k === this.lastRoute) k = (k + 3) % R.length; this.lastRoute = k; const r = R[k], len = Math.hypot(r[2] - r[0], r[3] - r[1]); this.santa = { r, len, d: 0, x: r[0], y: r[1], ux: (r[2] - r[0]) / len, uy: (r[3] - r[1]) / len, v: r[2] < r[0] ? -1 : 1, up: Math.abs(r[2] - r[0]) < 5, t: 0, pose: 0, drop: [0.24, 0.46, 0.7].map((q) => q * len) }; }
      if (this.santa) { const f = this.santa; f.t += dt; f.d += 112 * dt; f.x = f.r[0] + f.ux * f.d; f.y = f.r[1] + f.uy * f.d; if (Math.random() < dt * 24) { const b = 46 + Math.random() * 34; this.gifts.push({ x: f.x - f.ux * b + (f.up ? (Math.random() - 0.5) * 24 : 0), y: f.y - f.uy * b + 4 + Math.random() * 12, t: 0, s: 1 }); }
        const n = f.drop[0], left = n === undefined ? 999 : n - f.d; f.pose = left < 62 && left > 22 ? 1 : left <= 22 && left > 0 ? 2 : f.hold > 0 ? 3 : 0; f.hold = Math.max(0, (f.hold || 0) - dt); if (left <= 0) { f.drop.shift(); f.hold = 0.5; const q = this.close('by', f.x + f.ux * 40, Math.min(930, f.y + (f.up ? 90 : 190))); this.gifts.push({ x: f.x + f.ux * 22, y: f.y + 16, tx: q[0], g: Math.max(q[1], f.y + 40), t: 0, k: Math.floor(Math.random() * 8) }); }
        if (f.d > f.len) { this.santa = null; this.nextSanta = 18 + Math.random() * 14; } }
    } else this.santa = null;
    // flying past, Santa calls out now and then
    this.hoT = Math.max(0, (this.hoT || 0) - dt); const f = this.santa;
    if (!f) this.nextHo = 1.5 + Math.random() * 2; else { this.nextHo = (this.nextHo === undefined ? 2 : this.nextHo) - dt; if (this.nextHo <= 0) { const y = this.santaY(), seen = f.x > this.cam + 30 && f.x < this.cam + this.vw - 30 && y > (this.camY || 0) + 90 && y < (this.camY || 0) + this.vh; if (seen) { this.hoT = 2.2; this.nextHo = 5 + Math.random() * 4; } else this.nextHo = 0.3; } }
    if (!(this.xmas && s === 'winter' && this.state.theme === 'night') && this.gifts.length) this.gifts = [];
    // presents on the ground can be picked up
    this.gifts.forEach((p) => { if (!p.s && !p.got && p.y >= p.g - 1 && !m.swim && Math.hypot(p.x - m.x, p.y - m.y) < 20) { p.got = this.tt; p.t = 10.4; this.found = (this.found || 0) + 1; const W = ['new stickers for the robot!', 'a warm pair of socks!', 'a tiny screwdriver!', 'a bag of cookies!', 'a spare battery!', 'glitter. So much glitter.']; if (!(this.talkT > 0)) { this.talkT = 3; this.say('A present! ' + (this.found > 1 ? 'Number ' + this.found + '. ' : '') + "It's " + W[Math.floor(Math.random() * W.length)], m, 3200); } } });
    this.gifts = this.gifts.filter((p) => { p.t += dt; if (p.s) p.y += 16 * dt; else if (p.t > 0 && p.y < p.g) { p.w = (p.w || 0) + 260 * dt; p.y = Math.min(p.g, p.y + Math.min(190, p.w) * dt); p.x += (p.tx - p.x) * Math.min(1, dt * 2.4); } return p.t < (p.s ? 1.6 : 11); });
    if (s === 'autumn') this.wild.forEach((o) => { const px = o.x; stroll(o, this.spots); if (Math.abs(o.x - px) > 0.1) o.flip = o.x < px; if (o.r === 5 && o.path.length && Math.hypot(o.x - m.x, o.y - m.y) < 30) o.t = 0; });
    this.moths.forEach((o) => { o.p += dt; });
    const scare = [m].concat(this.pets.filter((o) => o.dog && o.path.length)); this.peck.forEach((o) => { o.t += dt; if (o.calm > this.tt) return;
      if (o.st === 0) { if (o.hop > 0) { o.hop -= dt; o.x += o.dir * 16 * dt; } else if (Math.random() < dt * 0.5) { o.hop = 0.5; o.dir = o.x > o.hx + 14 ? -1 : o.x < o.hx - 14 ? 1 : Math.random() < 0.5 ? 1 : -1; } if (!m.swim && scare.some((q) => Math.hypot(q.x - o.x, (q.y - o.y) * 1.3) < 36)) { o.st = 1; o.t = 0; o.dir = m.x > o.x ? -1 : 1; o.vy = -46 - Math.random() * 30; } }
      else if (o.st === 1) { o.x += o.dir * 120 * dt; o.y += o.vy * dt; if (o.t > 7) { o.st = 2; o.t = 0; o.dir = Math.random() < 0.5 ? 1 : -1; o.x = o.hx - o.dir * 420; o.y = o.hy - 300; } }
      else { const k = Math.min(1, o.t / 3.6), e = 1 - (1 - k) * (1 - k); o.x = o.hx - o.dir * 420 * (1 - k); o.y = o.hy - 300 * (1 - e); if (k >= 1) { if (scare.some((q) => Math.hypot(q.x - o.hx, q.y - o.hy) < 50)) { o.st = 1; o.t = 0; o.vy = -50; } else { o.st = 0; o.x = o.hx; o.y = o.hy; } } } });
    if (this.who && this.who !== m && !this.fade && this.saidAt && Math.hypot(this.who.x - m.x, this.who.y - m.y) > 96 && Math.hypot(m.x - this.saidAt[0], m.y - this.saidAt[1]) > 74) { this.fade = true; this.quiet(); this.talkT = 0; this.folk.forEach((o) => { o.talk = 0; }); } if (!this.who) this.fade = false;
    // swimmers and surfers answer too when he swims up to them
    this.bathers.forEach((o) => { o.on = s === 'summer' && this.state.theme === 'day'; if (Math.hypot(o.x - m.x, o.y - m.y) > 84) o.met = false; if (o.on && came && m.swim && !o.met && !(this.talkT > 0) && !this.asking && Math.hypot(o.x - m.x, o.y - m.y) < 58) { o.met = true; this.talkT = 3.4; o.said = ((o.said === undefined ? -1 : o.said) + 1) % o.lines.length; this.say(o.lines[o.said], o, 4000); } });
    this.crab.forEach((c) => { c.p += dt; c.x = c.a + Math.sin(c.p * 0.7) * 16; });
    this.gulls.forEach((o) => { o.x += o.v * dt; o.p += dt; if (o.x > 1980) o.x = -520; if (o.x < -540) o.x = 1960; });
    this.flies.forEach((f) => { f.p += dt * f.q; f.x += Math.cos(f.p * 0.9 + f.q * 9) * 16 * dt; f.y += Math.sin(f.p * 1.3 + f.q * 5) * 13 * dt; });
    if (s === 'winter' && m.swim && Math.hypot(m.x - ox, m.y - oy) > 0.3) (this.glide || (this.glide = [])).push({ a: [ox, oy], b: [m.x, m.y], t: this.tt }); if (this.glide) this.glide = this.glide.filter((q) => this.tt - q.t < 3 && s === 'winter');
    this.spray = this.spray.filter((p) => { p.t += dt; p.x += p.u * dt; p.y += p.v * dt; p.v += 190 * dt; return p.t < 0.85; }); if (m.swim && m.mode !== 'idle' && Math.random() < dt * 5) this.spray.push({ x: m.x - (m.face || 1) * 14, y: m.y - (s === 'winter' ? 0 : 4), u: -(m.face || 1) * 20 + (Math.random() - 0.5) * 20, v: -36 - Math.random() * 20, t: 0.3 });
    this.surf = (this.surf || 0) + dt * ({ winter: 0.022, spring: 0.034, summer: 0.046, autumn: 0.062 }[s]);
    this.shade.forEach((c) => { c.x += 9 * dt; if (c.x - c.r > 1940) c.x = -500 - c.r; });
    if (this.W.chimneys && this.W.chimneys.length && Math.random() < dt * (s === 'winter' ? 8 : 3.4) && (s !== 'summer' || Math.random() < 0.2)) { const CH = s === 'winter' ? this.W.chimneys.concat(this.W.chimneys, this.W.steam || []) : this.W.chimneys, c = CH[Math.floor(Math.random() * CH.length)]; this.puffs.push({ x: c[0], y: c[1], t: 0, w: Math.random() }); } this.puffs = this.puffs.filter((p) => (p.t += dt) < 3.6);
    if (s !== 'winter' && Math.random() < dt * 6) { const x = Math.random() * 2400 - 480, y = Math.random() * this.W.size[1]; if (this.inWater(x, y)) this.drops.push({ x, y, t: 0 }); } this.drops = this.drops.filter((p) => (p.t += dt) < 1.2);
    // petals, leaves and snow ride the same wind: mostly sideways, slowly sinking, with gusts
    const wd = { winter: 46, spring: 62, summer: 4, autumn: 84 }[s], sink = { winter: 24, spring: 13, autumn: 15 }[s], gust = 1 + 0.45 * Math.sin(this.tt * 0.5) * Math.sin(this.tt * 0.23 + 1); this.parts.forEach((p) => { p.p += dt * (1 + p.z); if (s === 'summer') { p.x += Math.cos(p.p * 0.7 + p.c) * 22 * dt; p.y += Math.sin(p.p) * 18 * dt; if (p.y < 200) p.y += 20 * dt; } else { p.x -= wd * (0.7 + p.z * 0.7) * gust * dt; p.y += (sink * (0.6 + p.z * 0.8) + Math.sin(p.p * 1.6) * (s === 'winter' ? 7 : 20)) * dt; } if (p.x < -504) { p.x = 1930 + Math.random() * 40; p.y = -this.extra + Math.random() * (this.W.size[1] + this.extra); } if (p.y > this.W.size[1] + 10) { p.y = -this.extra - 10; p.x = Math.random() * 2500 - 480; } });
    if (s === 'autumn') this.heapStep(dt); else if (this.mounds) { this.mounds = this.heaps = null; this.flying = []; } if (s === 'autumn' && this.state.theme === 'night') this.hauntStep(dt); else if (this.spook) { this.unhaunt(); this.spook = this.spk = null; delete this.img.spooky; delete this.img['#spooky']; }
    this.camTo(false);
  }
  // rolling waves: drawn on their own sheet, then cut to the open water
  // crests stand upright and roll with the wind, from the open sea on the right to the beach on the left
  wx(k, y) { const u = (this.surf * 0.66 + k / 12) % 1; return 1990 - u * 1340 + (y - 350) * 0.16 + Math.sin(y * 0.012 + k * 2) * 13 + Math.sin(y * 0.031 + this.tt * 0.5 + k) * 4 + Math.sin(y * 0.0085 + k * 3.7) * 26; }
  waves(s, night) {
    const N = 12, P = { winter: 0.34, spring: 0.62, summer: 0.95, autumn: 1.15 }[s], w = this.wv || (this.wv = Object.assign(document.createElement('canvas'), { width: 1248, height: 968 })), c = w.getContext('2d'), m = this.img['sea_' + s]; if (!m) return null;
    if (s === 'winter') { if (this.iceK !== 'none') { this.iceK = 'none'; this.wv.getContext('2d').clearRect(0, 0, this.wv.width, this.wv.height); } return; }
    this.iceK = null; c.globalCompositeOperation = 'source-over'; c.setTransform(1, 0, 0, 1, 0, 0); c.clearRect(0, 0, 1248, 968); c.setTransform(1, 0, 0, 1, 0, 200); c.lineCap = 'round'; c.lineJoin = 'round'; const white = night ? '#b9c8ff' : '#ffffff', lift = night ? '#4a62c8' : '#6fb6ee', deep = night ? '#0a1240' : '#0a3a86';
    for (let k = 0; k < N; k++) {
      const u = (this.surf * 0.66 + k / N) % 1, g = Math.min(1, u * 9) * (0.54 + u * 0.56) * P, line = (dx) => { c.beginPath(); let on = false; for (let y = -208; y <= 768; y += 16) { /* each swell is a few separate lengths, not one stripe from top to bottom */ if (Math.sin(y * 0.019 + k * 5 + this.tt * 0.22) + 0.6 * Math.sin(y * 0.043 - k * 3) < 0.05) { on = false; continue; } const x = this.wx(k, y) + dx; if (on) c.lineTo(x, y); else c.moveTo(x, y); on = true; } };
      c.globalAlpha = Math.min(0.36, 0.26 * g); c.strokeStyle = lift; c.lineWidth = 13 + 9 * g; line(9 + 3 * g); c.stroke(); c.globalAlpha = Math.min(0.42, 0.30 * g); c.strokeStyle = deep; c.lineWidth = 5; line(-4); c.stroke();
      // the crest breaks in patches that travel along the wave
      c.strokeStyle = white; for (let y = -204; y < 768; y += 12) { const b = Math.sin(y * 0.019 + k * 5 + this.tt * 0.22) + 0.6 * Math.sin(y * 0.043 - k * 3) + g * 1.0 - 0.42; if (b < 0) continue; const q = Math.min(1, b), x = this.wx(k, y); c.globalAlpha = Math.min(0.68, (0.22 + q * 0.5) * Math.min(1, g * 1.4)); c.lineWidth = 1.6 + q * 3.6 * g; c.beginPath(); c.moveTo(x, y); c.lineTo(this.wx(k, y + 12), y + 12); c.stroke(); if (q > 0.45) { c.globalAlpha *= 0.4; c.lineWidth = 1.4; c.beginPath(); c.moveTo(x + 9 + 5 * q, y + 2); c.lineTo(this.wx(k, y + 8) + 10 + 6 * q, y + 9); c.stroke(); } }
    }
    // water running up the beach and back
    const W = this.W.water; for (let q = 0; q < 2; q++) { const a = Math.sin(this.tt * (0.8 + P * 0.25) + q * 2.6), d = (a * 7 + 3) * (0.5 + P * 0.5); c.globalAlpha = (0.55 - 0.25 * a) * Math.min(1, P + 0.2); c.strokeStyle = white; c.lineWidth = 3 - q; c.beginPath(); W.forEach((p, i) => { const n = W[Math.min(i + 1, W.length - 1)], o = W[Math.max(i - 1, 0)], tx = n[0] - o[0], ty = n[1] - o[1], l = Math.hypot(tx, ty) || 1, x = p[0] + ty / l * (d + 6) - 672, y = p[1] - tx / l * (d + 6); if (i && p[1] > -190 && p[0] < 1990) c.lineTo(x, y); else c.moveTo(x, y); }); c.stroke(); const Is = this.W.isle; if (Is) { const g = 1.06 + 0.012 * d; c.beginPath(); Is.forEach((p, i) => c[i ? 'lineTo' : 'moveTo'](1626 + (p[0] - 1626) * g - 672, 190 + (p[1] - 190) * g)); c.closePath(); c.stroke(); } }
    // the path of light under the sun or the moon, broken up by the waves
    const p = this.sp0 === undefined ? 0.5 : this.sp0, low = Math.max(0, 1 - Math.min(p, 1 - p) / 0.3), L0 = Math.max(724, (this.cam || 0) + 40), R0 = Math.max(L0 + 60, Math.min(1888, (this.cam || 0) + this.vw - 60)), X = R0 - p * (R0 - L0) - 672, hd = (this.tb || 0) / this.s, YC = Math.max(200, Math.min(430, (this.camY || 0) + hd + (this.vh - hd) * 0.27)), T = this.tt, col = night ? ['#e6edff', '#b9caff'] : low > 0.15 ? ['#ffe3ad', '#ffb765'] : ['#fffbe6', '#ffeebb'], pow = night ? 1 : 0.62 + low * 0.38;
    c.globalCompositeOperation = 'lighter'; { const h = c.createRadialGradient(X, YC, 0, X, YC, 210); h.addColorStop(0, night ? 'rgba(120,145,235,0.34)' : low > 0.15 ? 'rgba(255,176,90,0.42)' : 'rgba(255,240,190,0.26)'); h.addColorStop(1, 'rgba(0,0,0,0)'); c.fillStyle = h; c.fillRect(X - 210, YC - 210, 420, 420); }
    c.globalCompositeOperation = 'source-over'; for (let k = 0; k < 230; k++) { const r1 = (k * 0.618034) % 1, r2 = (k * 0.754878) % 1, y = YC - 190 + r1 * 500, ww = 22 + r1 * 62, u = (r2 - 0.5) * 2, x = X + u * Math.abs(u) * ww * 2.1 + Math.sin(T * 0.9 + y * 0.05) * 5, tw = Math.sin(T * (1.6 + r2 * 2.4) + k * 1.7), v = (tw * 0.5 + 0.5) * Math.exp(-Math.pow((y - YC - 14) / 200, 2)) * (1 - 0.6 * Math.abs(u)); if (v < 0.12) continue; const l = (6 + r2 * 20) * (0.5 + v * 0.6); c.globalAlpha = Math.min(0.95, v * 1.15 * pow); c.fillStyle = col[k % 3 ? 0 : 1]; c.fillRect(x - l / 2, y, l, 2 + (k % 2)); }
    // the disc itself, mirrored in the water
    for (let q = -17; q <= 17; q += 3) { const l = Math.sqrt(Math.max(0, 19 * 19 - q * q)), o = Math.sin(T * 2.1 + q * 0.5) * (1.5 + (q + 17) * 0.14); c.globalAlpha = (0.92 - (q + 17) * 0.012) * pow; c.fillStyle = col[0]; c.fillRect(X - l + o, YC + q, l * 2, 2.6); }
    c.globalAlpha = 1; c.globalCompositeOperation = 'destination-in'; c.drawImage(this.wholeSea(s, m), 0, -200); return w;
  }
  // the sea mask with the strip above the map added: there the water runs on from the coast to the right edge
  wholeSea(s, m) {
    if (this.seaAll && this.seaAllM === m) return this.seaAll; const k = this.seaAll || (this.seaAll = Object.assign(document.createElement('canvas'), { width: 1248, height: 968 })), g = k.getContext('2d'); g.clearRect(0, 0, 1248, 968); g.drawImage(m, 0, 200);
    const top = g.getImageData(0, 202, 1248, 1).data, col = document.createElement('canvas'); col.width = 1248; col.height = 1; const h = col.getContext('2d'), d = h.createImageData(1248, 1); let x0 = 0; while (x0 < 1247 && top[x0 * 4 + 3] < 128) x0++; for (let x = x0; x < 1248; x++) d.data[x * 4 + 3] = 255; h.putImageData(d, 0, 0); g.drawImage(col, 0, 0, 1248, 1, 0, 0, 1248, 202); this.seaAllM = m; return k;
  }
  // winter: the bay is frozen over. Painted once, then cut to the water like the waves
  // in the water (or on the winter ice): sheets are 80x72 cells
  wetDraw(c, s, sh) {
    const me = this.me, winter = s === 'winter', mv = me.mode !== 'idle', t = this.tt, i = this.sp('swim_' + s), jump = (t - (me.dv || -9)) / 0.95, F = me.face || 1, side = !me.sd || me.sd === 'r';
    const cell = (r, f, x, y, flip, ax, ay, turn) => { if (!i) return; c.save(); c.translate(x, y); if (turn) c.rotate(turn); if (flip) c.scale(-1, 1); c.drawImage(i, f * 320, r * 288, 320, 288, -(ax || 40), -(ay || 44), 80, 72); c.restore(); };
    if (jump < 1) {
      const q = jump * jump * (3 - 2 * jump), x = me.d0[0] + (me.x - me.d0[0]) * q, gy = me.d0[1] + (me.y - me.d0[1]) * q, up = Math.sin(Math.min(1, jump * 1.1) * Math.PI) * (winter ? 16 : 24);
      sh(x, gy, 12);
      if (winter) { if (side) cell(0, jump < 0.5 ? 1 : 0, x, gy - up, F < 0, 40, 66); else cell(me.sd === 'd' ? 1 : 2, 0, x, gy - up, false, 40, 66); return; }
      // side, front and back views of the dive, whichever way he is heading
      const flat = Math.abs(Math.cos(me.da)) > 0.55, row = flat ? 4 : Math.sin(me.da) > 0 ? 5 : 6, f = jump < 0.18 ? 0 : jump < 0.36 ? 1 : jump < 0.78 ? 2 : 3, flip = flat && F < 0;
      let tilt = 0; if (flat && f === 2) { tilt = F < 0 ? me.da - Math.PI : me.da; tilt = Math.max(-0.7, Math.min(0.7, Math.atan2(Math.sin(tilt), Math.cos(tilt)))); }
      if (f < 2) cell(row, f, x, gy - up, flip, 40, 66); else cell(row, f, x, gy - up - (f === 2 ? 24 : 12), flip, 40, 36, tilt);
      return;
    }
    if (winter) {
      const sp = me.sd === 'd' ? 1 : me.sd === 'u' ? 2 : 0, fresh = t - (me.dv || -9) < 1.9;
      let r = 3, f = 0, flip = false;
      if (mv) { r = sp; f = Math.floor(t * 6) % 4; flip = side && F < 0; }
      else if (this.talkT > 0 && !fresh) { f = 1; flip = F < 0; }
      else if (fresh) f = 3;
      else if (me.t > 6 && me.t % 9 > 6) { f = 2; flip = Math.floor(t * 7) % 2 === 1; }
      else if (me.sd === 'u') { r = 2; f = 1; } else if (side) { f = 1; flip = F < 0; }
      sh(me.x, me.y, 13);
      // his reflection in the ice
      if (i) { c.save(); c.globalAlpha = 0.2; c.translate(me.x, me.y + 2); c.scale(flip ? -1 : 1, -0.7); c.drawImage(i, f * 320, r * 288, 320, 288, -40, -66, 80, 72); c.restore(); }
      cell(r, f, me.x, me.y, flip, 40, 66); return;
    }
    const y = me.y + Math.sin(t * 2.2) * 1.6;
    c.globalAlpha = 0.34; for (let q = 0; q < (mv ? 3 : 1); q++) { c.strokeStyle = '#ffffff'; c.lineWidth = 1.3; c.beginPath(); c.ellipse(me.x - (mv && side ? F * q * 13 : 0), y + 1 + (mv && !side ? (me.sd === 'd' ? -1 : 1) * q * 9 : 0), 24 + ((t * 14 + q * 8) % 16), 6 + ((t * 4 + q * 2) % 4), 0, 0, 6.3); c.stroke(); } c.globalAlpha = 1;
    if (!mv) cell(3, this.talkT > 0 || t % 9 > 7.2 ? 2 + Math.floor(t * 4) % 2 : Math.floor(t * 1.8) % 2, me.x, y, false);
    else if (side) cell(0, Math.floor(t * 9) % 8, me.x, y, F < 0);
    else cell(me.sd === 'd' ? 1 : 2, Math.floor(t * 6) % 4, me.x, y, false);
  }
  // two beams sweep round the lantern, seen a little from above; they flare as they face us
  beam(c) {
    const X = 1270, Y = 258, a = this.tt * 0.8, flare = Math.pow(Math.max(0, Math.sin(a), Math.sin(a + Math.PI)), 24);
    c.save(); c.globalCompositeOperation = 'lighter';
    [a, a + Math.PI].forEach((t) => {
      const near = 0.6 + 0.4 * Math.sin(t), len = 520, tip = (d) => [X + Math.cos(t + d) * len, Y + Math.sin(t + d) * len * 0.55];
      [[0.17, 0.16], [0.09, 0.22], [0.035, 0.3]].forEach((w) => { const e = tip(0), g = c.createLinearGradient(X, Y, e[0], e[1]), p = tip(-w[0]), q = tip(w[0]); g.addColorStop(0, 'rgba(255,240,190,' + (w[1] * (0.6 + near)) + ')'); g.addColorStop(1, 'rgba(255,240,190,0)'); c.fillStyle = g; c.beginPath(); c.moveTo(X, Y); c.lineTo(p[0], p[1]); c.lineTo(q[0], q[1]); c.closePath(); c.fill(); });
    });
    const r = 26 + flare * 70, g = c.createRadialGradient(X, Y, 0, X, Y, r); g.addColorStop(0, 'rgba(255,246,210,0.95)'); g.addColorStop(0.3, 'rgba(255,222,140,' + (0.35 + flare * 0.3) + ')'); g.addColorStop(1, 'rgba(255,210,120,0)'); c.fillStyle = g; c.fillRect(X - r, Y - r, r * 2, r * 2); c.restore();
  }
  frame() {
    if (!this.cv || !this.ready || !this.live) return; const c = this.cv.getContext('2d'), k = this.k, I = this.img, W = this.W, K = this.live, s = K.split('_')[0], night = K.endsWith('night'), oy = -Math.round((this.camY || 0) * k) / k, vw = this.vw, ox = -Math.round(this.cam * k) / k;
    if (!c.halved) { c.halved = 1; const D = c.drawImage.bind(c); c.drawImage = (i, ...a) => { if (!i.k || a.length !== 8) return D(i, ...a); const sm = c.imageSmoothingEnabled; if (i.raw) c.imageSmoothingEnabled = false; D(i, a[0] * i.k, a[1] * i.k, a[2] * i.k, a[3] * i.k, a[4], a[5], a[6], a[7]); c.imageSmoothingEnabled = sm; }; }
    c.setTransform(k, 0, 0, k, 0, 0); c.globalAlpha = 1; c.imageSmoothingEnabled = true; c.imageSmoothingQuality = 'low'; c.fillStyle = W.skyTop[K]; c.fillRect(0, 0, vw + 1, this.vh + 1);
    if (night && oy > 8) for (let i = 0; i < 40; i++) { const x = (i * 377.5) % Math.max(1430, vw), y = (i * 61.8) % Math.max(20, oy - 6), r = 1.2 + (i % 3) * 0.7; c.globalAlpha = 0.45 + 0.5 * Math.abs(Math.sin(this.tt * 1.2 + i)); c.fillStyle = '#fff'; c.fillRect(x + ox, y, r * 1.6, r * 1.6); } c.globalAlpha = 1;
    const m = this.base || I['map_' + K]; c.translate(ox, oy); const VX = this.cam || 0, VY = this.camY || 0, see = (x, y, w, h) => x < VX + vw && x + w > VX && y < VY + this.vh && y + h > VY; if (m) { const q = m.width / 2400, x = Math.max(-480, VX - 1), y = Math.max(0, VY - 1), w = Math.min(1920 - x, vw + 2), h = Math.min(W.size[1] - y, this.vh + 2); c.drawImage(m, (x + 480) * q, y * q, w * q, h * q, x, y, w, h); } if (m && VY < 0) { const b = this.band(m, K); if (b) c.drawImage(b, -480, -340, 2400, 440); } c.imageSmoothingQuality = 'medium';
    const dot = (col, x, y, r) => { c.fillStyle = col; c.beginPath(); c.arc(x, y, r, 0, 6.3); c.fill(); }, oval = (col, x, y, a, b, q) => { c.fillStyle = col; c.beginPath(); c.ellipse(x, y, a, b, q || 0, 0, 6.3); c.fill(); };
    if (s !== 'winter') this.drops.forEach((p) => { c.globalAlpha = 0.75 * Math.sin(p.t / 1.2 * Math.PI); oval('#ffffff', p.x, p.y, 7, 1.6); }); c.globalAlpha = 1;
    const GL = night && W.glow ? W.glow[s] || [] : [], lit = (x, y) => { let v = 0; GL.forEach((q) => { const d = Math.hypot(x - q[0], (y - q[1]) * 1.2) / (q[2] * 1.5 + 40); if (d < 1) v = Math.max(v, 1 - d); }); return Math.min(1, v * 1.5); };
    if (see(672, -200, 1248, 968)) { this.wn = (this.wn || 0) + 1; const wv = this.wn % 2 || !this.wvOk ? (this.wvOk = this.waves(s, night)) : this.wvOk; if (wv) c.drawImage(wv, 672, -200); }
    if (s === 'winter' && this.glide) { c.lineCap = 'round'; this.glide.forEach((q) => { c.globalAlpha = Math.max(0, 1 - (this.tt - q.t) / 3) * 0.8; c.strokeStyle = night ? '#d5e0ff' : '#ffffff'; c.lineWidth = 1.1; [-4, 4].forEach((d) => { c.beginPath(); c.moveTo(q.a[0] + d, q.a[1]); c.lineTo(q.b[0] + d, q.b[1]); c.stroke(); }); }); c.globalAlpha = 1; }
    if (s === 'autumn' && this.mounds) this.mounds.forEach((q) => { if (q.floor && see(q.x - 110, q.y - 75, 220, 150)) c.drawImage(q.floor, q.x - 110, q.y - 75); });
    const Z = 1, row = this.HR, fr = (sheet, r, f, w, h, x, y, cx, base, z) => { const q = z || Z, S4 = /^npc_/.test(sheet) ? 2 : 4, put = (i) => { if (i) c.drawImage(i, f * w * S4, r * h * S4, w * S4, h * S4, x - cx * q, y - base * q, w * q, h * q); }; put(this.sp(sheet)); if (night) { const v = lit(x, y); if (v > 0.03) { c.globalAlpha = v * 0.85; put(this.sp(sheet, true)); c.globalAlpha = 1; } } };
    const sun = ((this.cp === undefined ? 0.5 : this.cp) - 0.5) * 2, sh = (x, y, w) => { c.globalAlpha = night ? 0.2 : 0.27; oval('#141432', x + w * 0.75 * sun, y - 1 - Math.abs(sun) * w * 0.10, w * (0.92 + 0.42 * Math.abs(sun)), w * 0.34, -0.22 * sun); c.globalAlpha = 1; };
    const me = this.me, b = this.bot, five = me.mode === 'emote' && me.em === 'five', D = { d: 'down', u: 'up', r: 'right', l: 'left' }[me.d], L = [];
    (I['props_' + K] || []).forEach((q) => { const p = q.p; if (VY < 0 && p.y <= 1 && /^tree_/.test(p.name)) return; /* cut flat by the top of the picture: it stays under the trees that carry on above */ if (!see(p.x, p.y, p.w, p.h)) return; if (p.name.indexOf('umb_')) { L.push([p.foot, () => c.drawImage(q.c, p.x, p.y, p.w, p.h)]); return; }
      // an umbrella is two pieces: the top covers whoever stands under it, the pole and towel stay on the ground
      const top = Math.max(0, Math.min(p.h, p.foot - 12 - p.y)), Z = q.c.height / p.h; L.push([p.foot + 26, () => c.drawImage(q.c, 0, 0, q.c.width, top * Z, p.x, p.y, p.w, top)]); L.push([p.foot, () => c.drawImage(q.c, 0, top * Z, q.c.width, q.c.height - top * Z, p.x, p.y + top, p.w, p.h - top)]); });
    if (W.fountain && see(W.fountain[0] - 50, W.fountain[1] - 70, 100, 110)) L.push([W.fountain[1] + 18.5, () => {
      const X = W.fountain[0], Y = W.fountain[1], T = this.tt, a0 = night ? '#cfe0ff' : '#ffffff', b0 = night ? '#8fb4ff' : '#c9f1ff', slow = 1; c.lineCap = 'round';
      // in winter it is frozen solid: ice on both basins, the falling water caught as icicles
      if (s === 'winter') { this.frozen(X, Y, T, night); return; }
      for (let q = 0; q < 7; q++) { const a = q * 0.898 + T * 0.35, r = 25 + (q % 3) * 4; c.globalAlpha = 0.5; c.strokeStyle = a0; c.lineWidth = 1.1; c.beginPath(); c.ellipse(X, Y - 14, r, r * 0.72, 0, a, a + 0.32); c.stroke(); }
      for (let q = 0; q < 9; q++) { const a = q * 0.698 + 0.2, co = Math.cos(a), si = Math.sin(a), at = (u) => { const r = 19 + 12.5 * u; return [X + co * r, Y + si * r * 0.73 - (36 + 8 * u - 29.5 * u * u)]; }, u0 = si < -0.2 ? 0.62 : 0.02; c.globalAlpha = 0.5; c.strokeStyle = b0; c.lineWidth = 1.9; c.beginPath(); for (let u = u0; u <= 1.001; u += 0.098) { const p = at(u); if (u === u0) c.moveTo(p[0], p[1]); else c.lineTo(p[0], p[1]); } c.stroke();
        for (let n = 0; n < 4; n++) { const u = (T * 1.25 * slow + n / 4 + q * 0.37) % 1; if (u < u0) continue; const p = at(u); c.globalAlpha = 0.95; dot(a0, p[0], p[1], 1.15 + u * 0.5); }
        const e = at(1), k = (T * 1.6 * slow + q * 0.31) % 1; c.globalAlpha = (1 - k) * 0.8; c.strokeStyle = a0; c.lineWidth = 0.9; c.beginPath(); c.ellipse(e[0], e[1], 1.5 + k * 5, (1.5 + k * 5) * 0.6, 0, 0, 6.3); c.stroke(); }
      for (let q = 0; q < 8; q++) { const u = (T * 1.5 * slow + q * 0.125) % 1, d = Math.sin(q * 2.4) * 7; c.globalAlpha = 0.95 - u * 0.3; dot(a0, X + d * u, Y - 50 - 34 * u * (1 - u) * 1.3 + 13 * u * u, 1.7 - u * 0.5); } c.globalAlpha = 1; }]);
    L.push([me.y, () => {
      if (me.swim) { this.wetDraw(c, s, sh); return; }
      sh(me.x, me.y, 15);
      let n = 'idle_' + D, f = 0; if (me.mode === 'walk' || me.mode === 'keys') { n = (me.run && (me.d === 'l' || me.d === 'r') ? 'run_' : 'walk_') + D; f = Math.floor(me.walk / (me.run ? 21 : 14)); } else if (me.mode === 'emote') { n = me.em; f = Math.floor(me.t * 1000 / row[n][2]); } else f = Math.floor(this.tt / 0.65);
      const r = row[n], hop = n === 'cheer' ? Math.abs(Math.sin(me.t * 7)) * 5 : 0; fr('hero_' + s, r[0], (r[3] || 0) + f % r[1], 64, 70, me.x, me.y - hop, 32, 66); if (five && me.t > 0.35) { const k = (me.t * 2.2) % 1; c.strokeStyle = '#fff3a8'; c.lineWidth = 2; for (let q = 0; q < 6; q++) { const a = q * 1.05, r0 = 5 + k * 6; c.globalAlpha = 1 - k; c.beginPath(); c.moveTo(me.x + 17 + Math.cos(a) * r0, me.y - 33 + Math.sin(a) * r0); c.lineTo(me.x + 17 + Math.cos(a) * (r0 + 5), me.y - 33 + Math.sin(a) * (r0 + 5)); c.stroke(); } c.globalAlpha = 1; }
    }]);
    const act = (o) => { const q = o.act, i = this.sp('act_' + s), hot = night ? this.sp('act_' + s, true) : null; if (!i) return; let x = o.x, y = o.y, f = Math.floor((this.tt - o.at) * 1000 / q.ms), flip = o.flip;
      if (q.stay) f = Math.min(3, f); else if (q.two) f = (f % 2) * 2; else if (q.hold) { const k = f % 7; f = k < 2 ? 0 : k < 3 ? 1 : k < 4 ? 2 : 3; if (k > 4) f = 0; } else f = f % 4;
      if (q.skate) flip = o.flip; if (q.sea) { y += Math.sin(this.tt * 2 + o.i) * 1.4; c.globalAlpha = 0.45; oval('#ffffff', x, y - 2, 26, 6); c.globalAlpha = 1; } else sh(x, y, q.r === 1 && s === 'spring' ? 22 : 15);
      const K = q.sea ? 1.4 : q.skate ? 1.25 : 1.15; c.translate(x, y); c.scale(K, K); c.translate(-(x), -(y));
      const put = (im) => { if (!im) return; c.save(); c.translate(x, y); if (flip && (q.go || q.skate || q.sea)) c.scale(-1, 1); c.drawImage(im, f * 160, q.r * 144, 160, 144, -40 * Z, -66 * Z, 80 * Z, 72 * Z); c.restore(); }; put(i); if (hot) { const v = q.fire ? 0.8 : lit(x, y); if (v > 0.03) { c.globalAlpha = v * 0.85; put(hot); c.globalAlpha = 1; } }
      if (q.kite) { const b = Math.sin(this.tt * 1.7) * 3; c.strokeStyle = night ? '#c9d0ff' : '#fffdf4'; c.lineWidth = 0.9; c.beginPath(); c.moveTo(x + 6, y - 33); c.quadraticCurveTo(x + 12, y - 40, x + 13, y - 50); c.stroke(); } if (q.line) { c.strokeStyle = '#f4f1e6'; c.lineWidth = 0.8; c.beginPath(); c.moveTo(x - 14, y - 34); c.lineTo(x - 25, y - 6 + Math.sin(this.tt * 2) * 1.5); c.stroke(); dot('#e0553d', x - 25, y - 5 + Math.sin(this.tt * 2) * 1.5, 1.6); } };
    this.folk.forEach((o) => { if (o.act && o.act.surf) return; L.push([o.act && o.act.sea ? o.y : o.y, () => { if (o.act) { c.save(); act(o); c.restore(); return; } const q = Z * o.z * 1.15, mv = o.path.length && !(o.talk > 0); sh(o.x, o.y, 13 * o.z); fr('npc_' + s, { d: 0, u: 1, r: 2, l: 3 }[o.d], o.i * 4 + (mv ? Math.floor(o.walk / 11) % 4 : 0), 64, 64, o.x, o.y, 32, 60, q); }]); });
    const an = (r, f, X, Y, flip, z) => { const i = this.sp('wild'); if (!i) return; c.save(); c.translate(X, Y); if (flip) c.scale(-1, 1); c.drawImage(i, f * 248, r * 248, 248, 248, -31 * z, -59 * z, 62 * z, 62 * z); c.restore(); };
    const beast = (o) => { const i = this.sp('pets'); if (!i) return; const mv = o.path.length, joy = o.happy > this.tt, z = Z * [0.9, 0.86, 1.04, 0.98, 0.9][o.i], f = mv ? Math.floor(o.walk / (o.dog ? 9 : 6)) % 4 : joy ? (Math.floor(this.tt * 6) % 2 ? 6 : 5) : o.nap && o.t > 2.4 ? 7 : o.t > 1.2 ? (o.dog && Math.sin(this.tt * 0.8 + o.i) > 0.3 ? 6 : 5) : 4, hop = mv && o.dog ? Math.abs(Math.sin(o.walk / 9)) * 2.4 : joy ? Math.abs(Math.sin(this.tt * 9)) * 3 : 0; sh(o.x, o.y, 11 * z); c.save(); c.translate(o.x, o.y - hop - TALK.hop(o, this.tt)); if (o.d === 'l' || (o.flip && o.d !== 'r')) c.scale(-1, 1); o.flip = o.d === 'l' || (o.d !== 'r' && o.flip); c.drawImage(i, f * 208, o.i * 144, 208, 144, -26 * z, -35 * z, 52 * z, 36 * z); c.restore(); if (f === 7 && !five) { const q = (this.tt * 0.5 + o.i * 0.3) % 1; c.globalAlpha = Math.sin(q * Math.PI) * 0.9; c.fillStyle = night ? '#dfe6ff' : '#ffffff'; c.strokeStyle = '#1c2348'; c.lineWidth = 2.4; c.font = '700 ' + (8 + q * 4) + 'px Figtree, sans-serif'; c.strokeText('z', o.x + 12 + q * 6, o.y - 16 - q * 14); c.fillText('z', o.x + 12 + q * 6, o.y - 16 - q * 14); c.globalAlpha = 1; } };
    this.pets.forEach((o) => L.push([o.y, () => beast(o)]));
    this.folk.forEach((o) => { if (o.bang > this.tt) L.push([2000, () => { const e = 1 - (o.bang - this.tt) / 0.75, y = o.y - 50 - Math.min(1, e * 5) * 9; c.fillStyle = '#1c2348'; c.fillRect(o.x - 8, y - 12, 16, 20); c.fillStyle = '#ffffff'; c.fillRect(o.x - 6, y - 10, 12, 16); c.fillStyle = '#d8382e'; c.fillRect(o.x - 1.5, y - 8, 3, 7.5); c.fillRect(o.x - 1.5, y + 1, 3, 3); }]); });
    if (s !== 'winter') this.crab.forEach((q) => L.push([q.y, () => { sh(q.x, q.y + 5, 9); an(2, [0, 1, 2, 3, 4, 5, 4, 3, 2, 1][Math.floor(this.tt * 6 + q.a) % 10], q.x, q.y + 6, false, 0.8); }]));
    if (s === 'autumn') this.wild.forEach((o) => L.push([o.y, () => { const mv = o.path.length, f = o.r === 6 ? (mv ? Math.floor(o.walk / 4) % 6 : 0) : mv ? Math.floor(o.walk / 11) % 3 : o.t < 0.7 ? 3 : 4 + Math.floor(this.tt * 5) % 2; sh(o.x, o.y, 9); an(o.r, f, o.x, o.y - TALK.hop(o, this.tt) - (mv && o.r === 5 ? Math.abs(Math.sin(o.walk / 10.5)) * 5 : 0), o.flip, 0.85); }]));
    const bird = (k, f, x, y, dir, z, low) => { const i = this.sp('birds'); if (!i) return; if (!low) { c.globalAlpha = 0.13; oval('#0c1a50', x + 26 * z, y + 74 * z, 12 * z, 3.4 * z); c.globalAlpha = 1; } c.save(); c.translate(x, y); if (dir < 0) c.scale(-1, 1); c.drawImage(i, f * 184, k * 172, 184, 172, -23 * z, (low ? -39 : -22) * z, 46 * z, 43 * z); c.restore(); }, FL = [0, 1, 2, 1];
    const kind = (k) => (k === 1 && s === 'winter' ? 4 : k), size = { 0: 0.72, 1: 0.42, 4: 0.46, 5: 0.56 };
    if (!night) this.peck.forEach((o) => { if (o.st !== 0) return; L.push([o.y, () => { const z = size[kind(o.k)]; sh(o.x, o.y, 13 * z); bird(kind(o.k), 3, o.x, o.y - (o.hop > 0 ? Math.abs(Math.sin(o.hop * 12.6)) * 4 : 0), o.dir, z, true); }]); });
    this.afloat = [];
    // out in the bay: turtles in spring and summer, ducks until the cold comes, seals on their ice in winter
    const swimmer = (r, x, y, f, flip, z, wide) => { c.globalAlpha = 0.32; oval('#06163f', x, y + 2, wide, 5); c.globalAlpha = 1; an(r, f, x, y + 3, flip, z); };
    if (s === 'spring' || s === 'summer') (s === 'summer' ? [[1085, 470, 60, 0.13, 0], [1340, 150, 55, 0.1, 1]] : [[1010, 268, 84, 0.11, 0], [1085, 470, 60, 0.13, 2], [1340, 150, 55, 0.1, 1], [1780, 560, 50, 0.12, 4]]).forEach((q, i) => { const p = this.tt * q[3] + q[4], x = q[0] + Math.sin(p) * q[2], y = q[1] + Math.sin(p * 1.7) * 9, up = TALK.hop(TALK.mark(this, 'turtle', i, x, y), this.tt); L.push([y - 4, () => { c.globalAlpha = 0.35; oval('#e6f6ff', x - Math.sign(Math.cos(p)) * 20, y + 1, 13, 2.2); swimmer(1, x, y - up, Math.floor(this.tt * 4) % 6, Math.cos(p) < 0, 0.95, 20); }]); this.afloat.push([x, y - 4, 27, 10]); });
    if (s === 'spring' || s === 'autumn') { const p = this.tt * 0.13, x = 985 + Math.sin(p) * 74, y = 622 + Math.sin(p * 2.1) * 6, up = TALK.hop(TALK.mark(this, 'duck', 'bay', x, y), this.tt); L.push([y - 5, () => an(4, Math.floor(this.tt * 4) % 6, x, y - up + Math.sin(this.tt * 2) * 1.1, Math.cos(p) < 0, 0.92)]); this.afloat.push([x, y - 5, 26, 10]); }
    if (s === 'winter') this.seals.forEach((o, n) => { this.sealFloe(c, o); L.push([o.y - 4, () => this.sealDraw(c, o, n, oval)]); if (o.act === 'slide') this.afloat.push([o.x, o.y - 4, o.rx, o.ry]); });
    L.push([b.y - 0.2, () => { sh(b.x, b.y, 9); const R = this.W.hero.robot, wave = me.mode === 'emote' && (me.em === 'wave' || five), n = wave ? R.wave : R[b.d], f = Math.floor(this.tt / 0.13) % 4; fr('robot_' + s, n, five ? 2 : wave ? [0, 1, 0, 3][f] : f, R.w, R.h, b.x, b.y - 3, R.w / 2, R.h - 2, R.z); }]);
    if (s === 'autumn' && this.mounds) this.mounds.forEach((q) => { if (!q.gone && see(q.x - 30, q.y - 26, 60, 36)) L.push([q.y + 3, () => c.drawImage(this.heapArt(q.v), q.x - 30, q.y - 27)]); });
    if (this.spook) this.hauntDraw(c, L, see, lit);
    if (this.spook) this.hauntGlow(c);
    this.botMark(c);
    if (s === 'autumn' && this.flying) this.flying.forEach((l) => { c.fillStyle = l.c; const f = Math.abs(Math.sin(l.p)); c.fillRect(l.x - 3, l.y - l.z - 1, 6, 1 + f * 3); });
    if (night) this.beam(c);
    if (GL.length) { c.globalCompositeOperation = 'lighter'; GL.forEach((q, i) => { const v = 0.1 + 0.07 * Math.sin(this.tt * (1.7 + (i % 5) * 0.4) + i * 2.1), r = q[2] * 1.2, gr = this.gl || (this.gl = {}); let o = gr[q[3]]; if (!o) { o = gr[q[3]] = document.createElement('canvas'); o.width = o.height = 64; const x = o.getContext('2d'), h = x.createRadialGradient(32, 32, 0, 32, 32, 32); h.addColorStop(0, q[3]); h.addColorStop(1, 'rgba(0,0,0,0)'); x.fillStyle = h; x.fillRect(0, 0, 64, 64); } c.globalAlpha = v; c.drawImage(o, q[0] - r, q[1] - r, r * 2, r * 2); }); c.globalCompositeOperation = 'source-over'; c.globalAlpha = 1; }
    if (this.pod) { const f = this.pod, dir = Math.sign(f.v); for (let n = 0; n < f.n; n++) { const q = ((f.t * 0.5 + n * 0.3) % 1), x = f.x - dir * n * 46, y0 = f.y + (n % 2) * 13, edge = Math.max(0, Math.min(1, Math.abs(f.x - f.end) / 60, f.t * 1.4)); if (x < 724) continue; L.push([y0, () => {
      if (q < 0.66) { const u = q / 0.66, h = Math.sin(Math.max(0, Math.min(1, (u - 0.08) / 0.62)) * Math.PI) * 24; c.globalAlpha = 0.22 * edge; oval('#06163f', x, y0 + 3, 17, 4); c.globalAlpha = 0.5 * edge; oval('#ffffff', x, y0 + 1, 12, 2.2); c.globalAlpha = edge * Math.min(1, (1 - u) * 6, u * 14); TALK.mark(this, 'dolphin', n, x, y0 - h); an(0, Math.min(5, Math.floor(u * 6)), x, y0 - h + 3, dir < 0, 0.96); }
      else { c.globalAlpha = 0.24 * edge; oval('#06163f', x, y0 + 5, 17, 5); } c.globalAlpha = 1; }]); } }
    if (s === 'summer' && !night && I.beach) {
      const n0 = L.length, bs = this.sp('beach'), cell = (row, f, X, Y, flip, tilt, water) => { if (!bs) return; c.save(); c.translate(X, Y); if (flip) c.scale(-1, 1); if (tilt) c.rotate(tilt); if (water !== undefined) { c.beginPath(); c.rect(-34, -66, 68, 66 + water); c.clip(); } c.drawImage(bs, f * 512, row * 512, 512, 512, -32, -54, 64, 64); c.restore(); };
      // the swimmer in the cap and the man in his ring: side view while they are on their way, facing you when they turn
      [[752, 235, 26], [775, 455, 18]].forEach((q, n) => L.push([q[1] + 8, () => { const t = this.tt * 0.35 + n * 2, B = this.bathers[n], x = q[0] + Math.sin(t) * q[2], y = q[1] + Math.cos(t * 0.8) * 7 + Math.sin(this.tt * 2 + n) * 1.5, go = Math.cos(t), sd = (B.x = x, B.y = y, Math.abs(go) > 0.35), a = Math.sin(this.tt * 5 + n); c.translate(x, y); c.scale(1.4, 1.4); c.translate(-(x), -(y)); c.globalAlpha = 0.5; oval('#ffffff', x, y + 3, 17 + a * 1.5, 5); c.globalAlpha = 0.9; oval('#2f78c8', x, y + 2.5, 14, 3.6); c.globalAlpha = 1;
        const row = 12 + n * 2 + (sd ? 0 : 1), f = sd ? Math.floor(this.tt * (n ? 3 : 4.5)) % 4 : Math.floor(this.tt * 1.6) % 4, down = sd ? 5 : n ? 11 : 17; cell(row, f, x, y + down, sd && go < 0, 0, 4 - down);
        c.globalAlpha = 0.6; oval('#5aa2e2', x, y + 5, 13, 2.2); c.globalAlpha = 0.9; if (sd && a > 0.2) [-1, 1].forEach((d) => dot('#ffffff', x + d * (16 + a * 3), y + 1 - a * 4, 1.5)); c.globalAlpha = 1; }]));
      // surfers stay on the face of one wave until it breaks at the beach
      [[1, 3, 320, 830, 1040, 0, '#f0b43c'], [4, 1, 408, 880, 1030, 9, '#e8604a'], [1, 2, 130, 830, 1040, 17, '#4fb8a8'], [1, 3, 416, 1500, 1750, 5, '#7a6ad8']].forEach((q, n) => L.push([q[2] + 8, () => { const T = this.tt, B = this.bathers[2 + n], [, , sy, x0, x1] = q, S = B.run || (B.run = { m: 'paddle', p: q[5] / 20, t: T }), dt = Math.max(0, Math.min(0.25, T - S.t)); S.t = T;
        // they paddle out, wait in the line-up and take the next crest that comes through, then ride it as far as their beach end
        if (S.m === 'paddle') { S.p += dt * 30 / (x1 - x0); if (S.p >= 1) { S.p = 1; S.m = 'wait'; } }
        else if (S.m === 'wait') { for (let k = 0; k < 12; k++) { const a = this.wx(k, sy); if (a <= x1 && a > x1 - 14) { S.m = 'ride'; S.k = k; break; } } }
        let cx = S.m === 'ride' ? this.wx(S.k, sy) : 0; if (S.m === 'ride' && (cx <= x0 || cx > x1 + 30)) { S.m = 'paddle'; S.p = 0; }
        const ride = S.m === 'ride', w = ride ? Math.max(0, Math.min(1, (x1 - cx) / (x1 - x0))) : S.p, x = ride ? Math.max(x0, Math.min(x1, cx)) : x0 + (x1 - x0) * S.p, y = sy + Math.sin(T * 1.3 + n) * 2 + (ride ? 0 : Math.sin(w * Math.PI) * 9), e = ride ? Math.max(0, Math.min(1, w / 0.14, (1 - w) / 0.16)) : 0, l = ride; if (B) { B.x = x; B.y = y; } c.translate(x, y); c.scale(1.4, 1.4); c.translate(-(x), -(y));
        const who = [1, 0, 2, 1][n] * 4, she = n === 0 && this.folk.find((o) => o.act && o.act.surf && o.busy > 0);
        const paddler = () => { const by = y - 2 + Math.sin(T * 2.2 + n) * 1.2, st = Math.sin(T * 5 + n), wait = !ride && (S.m === 'wait' || w < 0.08), hi = (she && she.talk > 0) || (this.who === B && this.talkT > 0), sit = hi || wait; if (she) { she.x = x; she.y = by; } c.globalAlpha = 0.45; oval('#ffffff', x - 24, by + 5, 20, 3); c.globalAlpha = 1; oval('#0f2a60', x + 2, by + 6, 27, 4.2);
          cell(who + (sit ? 1 : 0), hi ? 2 + Math.floor(T * 3) % 2 : wait ? Math.floor(T * 0.8 + n) % 2 : Math.floor(T * 4 + n) % 4, x, by + 4, false, 0, 3); c.globalAlpha = 0.9; [-1, 1].forEach((d) => { if (!sit && st * d > 0) { dot('#ffffff', x + 15, by + 5 + d * 3, 2.2); dot('#ffffff', x + 11 - st * 3, by + 4 + d * 5, 1.4); } }); c.globalAlpha = 1; };
        if (!ride) { paddler(); return; } if (e < 0.12) { paddler(); return; }
        c.save(); c.translate(x, y); c.scale((l ? -1 : 1) * 0.92, 0.92 * (0.35 + 0.65 * e)); c.globalAlpha = 1;
        // the wave: a wall of water with a curling lip, white water behind
        const rise = 1 + Math.sin(T * 1.6 + n) * 0.06, gr = c.createLinearGradient(0, -38, 0, 8); gr.addColorStop(0, '#c9f1f8'); gr.addColorStop(0.35, '#58b7e6'); gr.addColorStop(1, '#1b5cb2'); c.scale(1, rise);
        c.fillStyle = gr; c.beginPath(); c.moveTo(74, 7); c.quadraticCurveTo(44, 4, 24, -14); c.quadraticCurveTo(10, -33, -12, -36); c.quadraticCurveTo(-58, -34, -112, 7); c.closePath(); c.fill();
        c.strokeStyle = 'rgba(255,255,255,0.45)'; c.lineWidth = 1.3; for (let k = 0; k < 6; k++) { const q = ((T * 0.9 + k / 6) % 1); c.beginPath(); c.moveTo(58 - q * 60, 6 - q * 3); c.quadraticCurveTo(34 - q * 44, -8 - q * 12, 12 - q * 26, -26 - q * 6); c.stroke(); }
        c.fillStyle = '#ffffff'; c.beginPath(); c.moveTo(-26, -35); c.quadraticCurveTo(4, -45, 24, -27); c.quadraticCurveTo(31, -19, 27, -10); c.quadraticCurveTo(18, -24, 2, -27); c.quadraticCurveTo(-14, -29, -26, -29); c.closePath(); c.fill();
        for (let k = 0; k < 7; k++) { const q = (T * 1.7 + k * 0.143) % 1; c.beginPath(); c.arc(24 + q * 10 + Math.sin(k * 5) * 5, -22 + q * 26, 2.6 - q * 1.4, 0, 6.3); c.fill(); }
        for (let k = 0; k < 17; k++) { const q = k / 16, bx = -16 - q * 100, top = -32 + q * 34, w1 = Math.sin(T * 7 + k * 1.9) * 2.4; c.fillStyle = k % 3 ? '#ffffff' : '#d3ecfa'; c.beginPath(); c.arc(bx + w1, top + 4 + w1 * 0.6, 8.5 - q * 4.5, 0, 6.3); c.fill(); c.beginPath(); c.arc(bx + 6 - w1, top * 0.35 + 6, 6.5 - q * 3, 0, 6.3); c.fill(); }
        c.fillStyle = 'rgba(255,255,255,0.8)'; for (let k = 0; k < 11; k++) { c.beginPath(); c.ellipse(-100 + k * 16 + Math.sin(T * 4 + k) * 3, 7, 11, 2.4, 0, 0, 6.3); c.fill(); }
        // board and rider lean into the face of the wave
        c.restore(); c.globalAlpha = 1; const cu = Math.sin(T * 1.9 + n * 2), bx = x + (l ? -1 : 1) * (22 + cu * 7), by = y - 7 - cu * 4 * e; if (she) { she.x = x; she.y = y; }
        const up = w < 0.16 ? Math.min(3, Math.floor(w / 0.04)) : w > 0.92 ? 1 : -1; cell(who + (up < 0 ? 3 : 2), up < 0 ? Math.floor(T * 1.4 + n) % 4 : up, bx, by + 6, l, up < 0 ? 0.08 - cu * 0.1 : 0);
        c.globalAlpha = e * 0.9; for (let k = 1; k < 7; k++) dot('#ffffff', bx - (l ? -1 : 1) * (14 + k * 5), by + 1 + Math.sin(T * 11 + k) * 1.5, 2.6 - k * 0.25); c.globalAlpha = 1; }]));
      for (let i = n0; i < L.length; i++) { const f = L[i][1]; L[i][1] = () => { c.save(); f(); c.restore(); }; }
    }
    this.spray.forEach((p) => L.push([p.y + 8, () => { c.globalAlpha = Math.max(0, 1 - p.t * 1.1); dot(night ? '#c9d6ff' : '#ffffff', p.x, p.y, 2.2 - p.t); c.globalAlpha = 1; }]));
    this.wildDraw(c, L, see, lit, sh);
    L.sort((a, q) => a[0] - q[0]).forEach((e) => e[1]());
    if (!night) { this.gulls.forEach((o, n) => { const glide = Math.sin(o.p * 0.7 + n) > 0; bird(0, glide ? 4 : FL[Math.floor(o.p * 6) % 4], o.x, o.y + Math.sin(o.p * 0.8) * 12, o.v, 0.74 + n * 0.07); });
      this.peck.forEach((o) => { if (o.st) bird(kind(o.k), o.st === 2 && o.t > 1.5 && o.t < 3 ? 4 : FL[Math.floor(o.t * 11) % 4], o.x, o.y - 8, o.dir, size[kind(o.k)], false); });
      if (this.flock) { const f = this.flock; for (let n = 0; n < f.n; n++) { const r = Math.ceil(n / 2), sd = n % 2 ? 1 : -1; TALK.mark(this, f.k === 2 ? 'swallow' : 'crow', n, f.x - Math.sign(f.v) * r * 26, f.y + sd * r * 17); bird(f.k, FL[Math.floor(this.tt * 9 + n * 1.3) % 4], f.x - Math.sign(f.v) * r * 26, f.y + sd * r * 17 + Math.sin(this.tt * 2 + n) * 3, f.v, f.k === 2 ? 0.46 : 0.56); } }
      if (s === 'spring' || s === 'summer') this.moths.forEach((o, n) => { const p = o.p, x = o.x + Math.sin(p * 0.5) * 34 + Math.sin(p * 1.9) * 9, y = o.y - 14 + Math.cos(p * 0.7) * 15 + Math.sin(p * 4.2) * 4; TALK.mark(this, 'butterfly', n, x, y); an(7, [0, 1, 2, 3, 4, 3][Math.floor(p * 9) % 6], x, y, Math.cos(p * 0.5) < 0, 0.95); }); }
    this.gifts.forEach((p) => { if (p.s) { c.globalAlpha = Math.max(0, 1 - p.t / 1.6); const r = 1.2 + Math.abs(Math.sin(p.t * 9 + p.x)) * 2.4; c.fillStyle = p.x % 2 > 1 ? '#fff2b0' : '#ffffff'; c.fillRect(p.x - r, p.y - 0.7, r * 2, 1.4); c.fillRect(p.x - 0.7, p.y - r, 1.4, r * 2); c.globalAlpha = 1; } else if (p.t > 0) { const i = this.sp('gifts'), air = p.y < p.g - 1, lift = p.got ? (this.tt - p.got) * 40 : 0; if (i) { c.globalAlpha = p.got ? Math.max(0, 1 - (this.tt - p.got) * 1.6) : Math.min(1, 11 - p.t); if (!p.got) { const hs = air ? Math.max(4, 11 - (p.g - p.y) * 0.03) : 10; c.save(); c.globalAlpha *= 0.3; oval('#141432', p.x + 3, p.g - 1, hs, hs * 0.36); c.restore(); } c.save(); c.translate(p.x, p.y - lift - (air || p.got ? 0 : Math.abs(Math.sin(Math.min(3.14, (p.land = (p.land || this.tt)) && (this.tt - p.land) * 7)) * 7))); if (air) c.rotate(p.t * 3.2); c.drawImage(i, p.k * 96, 0, 96, 96, -11, air ? -12 : -20, 22, 22); c.restore(); if (!air && !p.got && Math.sin(this.tt * 3 + p.x) > 0.6) { c.fillStyle = '#ffffff'; const q = p.x + 7, z = p.y - 16; c.fillRect(q - 3, z - 0.6, 6, 1.2); c.fillRect(q - 0.6, z - 3, 1.2, 6); } c.globalAlpha = 1; } } });
    if (this.santa && I.santa_fly) { const f = this.santa, i = this.sp('santa_fly'), y = this.santaY(f.x), sl = f.up ? 0 : f.uy / Math.abs(f.ux); c.globalAlpha = 0.24; oval('#0a1030', f.x + 14, y + 128, 44, 9); c.globalAlpha = 1; const halo = (hx, hy, r, k) => { const h = c.createRadialGradient(hx, hy, 0, hx, hy, r); h.addColorStop(0, 'rgba(255,196,112,' + k + ')'); h.addColorStop(1, 'rgba(255,170,80,0)'); c.fillStyle = h; c.fillRect(hx - r, hy - r, r * 2, r * 2); }; c.globalCompositeOperation = 'lighter'; halo(f.x, y + 4, 78, 0.16); halo(f.x + 10, y + 126, 60, 0.10); c.globalCompositeOperation = 'source-over'; if (f.up) { const w = this.sp('santa_vert'), h = this.sp('santa_vert', true), fr2 = Math.floor(this.tt * 6) % 2, ro = f.uy > 0 ? 0 : 1, by = Math.sin(this.tt * 9) * 1.3; if (w) { c.drawImage(w, fr2 * 304, ro * 496, 304, 496, f.x - 38 * 0.92, y - 62 * 0.92 + by, 76 * 0.92, 124 * 0.92); c.globalAlpha = 0.30 + 0.45 * lit(f.x, y + 40); c.drawImage(h, fr2 * 304, ro * 496, 304, 496, f.x - 38 * 0.92, y - 62 * 0.92 + by, 76 * 0.92, 124 * 0.92); c.globalAlpha = 1; } } else { const up = sl, r = up > 0.17 ? 1 : up < -0.17 ? 2 : 0, bob = Math.sin(this.tt * 9) * 1.3, p = f.pose === 3 ? 3 : f.pose === 0 ? (r ? 0 : Math.floor(this.tt * 4) % 2 * 3) : f.pose; c.save(); c.translate(f.x, y); c.scale(f.v, 1); c.rotate(Math.max(-0.35, Math.min(0.35, Math.atan(up) * 0.35))); c.drawImage(i, p * 480, r * 304, 480, 304, -60 * 1.08, -40 * 1.08 + bob, 120 * 1.08, 76 * 1.08); { const w = this.sp('santa_fly', true); c.globalAlpha = 0.30 + 0.45 * lit(f.x, y + 40); c.drawImage(w, p * 480, r * 304, 480, 304, -60 * 1.08, -40 * 1.08 + bob, 120 * 1.08, 76 * 1.08); c.globalAlpha = 1; } c.restore(); c.globalCompositeOperation = 'lighter'; halo(f.x + f.v * 14, y + 6, 20, 0.5); c.globalCompositeOperation = 'source-over'; dot('#fff3cf', f.x + f.v * 14, y + 6, 1.8); } }
    this.puffs.forEach((p) => { c.globalAlpha = Math.max(0, 0.55 - p.t * 0.155); const r = 5 + p.t * 5; dot(night ? '#9a9ccf' : '#ffffff', p.x - p.t * p.t * 5 - p.t * 9 + Math.sin(p.t * 2 + p.w * 6) * 3, p.y - p.t * 21, r); }); c.globalAlpha = 1;
    if (!night) { c.globalAlpha = 0.045; c.fillStyle = '#1c2a66'; this.shade.forEach((q) => [1, 0.86].forEach((w) => { c.beginPath(); [[0, 0, 1], [0.7, 0.12, 0.7], [-0.7, 0.08, 0.6]].forEach((v) => { const a = q.r * 0.6 * v[2] * w, x = q.x + v[0] * q.r * 0.8, y = q.y + v[1] * q.r; c.moveTo(x + a, y); c.ellipse(x, y, a, a / 2, 0, 0, 6.2832); }); c.fill(); })); c.globalAlpha = 1; }
    if (night && (s === 'summer' || s === 'spring')) { let d = this.flyDot; if (!d) { d = this.flyDot = Object.assign(document.createElement('canvas'), { width: 88, height: 88 }); const g = d.getContext('2d'), h = g.createRadialGradient(44, 44, 0, 44, 44, 44); h.addColorStop(0, 'rgba(240,255,150,0.6)'); h.addColorStop(0.35, 'rgba(232,255,122,0.18)'); h.addColorStop(1, 'rgba(232,255,122,0)'); g.fillStyle = h; g.fillRect(0, 0, 88, 88); g.fillStyle = '#fdffd8'; g.beginPath(); g.arc(44, 44, 8, 0, 6.2832); g.fill(); }
      this.flies.forEach((f) => { const v = Math.max(0, Math.sin(f.p * 1.7)); if (v < 0.05 || !see(f.x - 9, f.y - 9, 18, 18)) return; c.globalAlpha = v * 0.9; c.drawImage(d, f.x - 9, f.y - 9, 18, 18); }); c.globalAlpha = 1; }
    this.parts.forEach((p) => { const x = p.x, y = p.y;
      if (s === 'winter') { c.globalAlpha = 0.6 + p.z * 0.4; dot(night ? '#dfe5ff' : '#ffffff', x, y, 1.6 + p.z * 2.4); }
      else if (s === 'autumn') oval(['#e8622a', '#f6a92e', '#c23b22', '#d98a34'][p.c], x, y, 5 + p.z * 2, 1.4 + Math.abs(Math.sin(p.p * 2)) * 2.4, p.p);
      else if (s === 'spring') oval(p.c % 2 ? '#ffd3e4' : '#ffb3cf', x, y, 4 + p.z * 2, 1.4 + Math.abs(Math.sin(p.p * 2)) * 2, p.p);
      else if (Math.sin(p.p * 2.4) > -0.3) { c.globalAlpha = 0.25; dot('#fff27a', x, y, 8); c.globalAlpha = 1; dot('#fffbd0', x, y, 2.6); }
    }); c.globalAlpha = 1;
    if (this.old) { const q = Math.min(1, this.fx / 0.8), o = this.old, r = q * q * Math.hypot(vw, this.vh); c.save(); c.setTransform(k, 0, 0, k, 0, 0); c.beginPath(); c.rect(0, 0, vw + 2, this.vh + 2); c.arc(me.x + ox, me.y + oy - 40, r, 0, 6.2832, true); c.clip('evenodd'); c.setTransform(1, 0, 0, 1, 0, 0); c.drawImage(o, 0, 0); c.restore(); if (q >= 1) this.old = null; }
    this.tags();
  }
  tags() {
    const s = this.s, W = this.stage.clientWidth, at = (el, x, y, ax, ay) => { if (!el) return; const w = el.offsetWidth, h = el.offsetHeight; let l = (x - this.cam) * s - w * ax; let t = (y - (this.camY || 0)) * s - h * ay; const float = el === this.bub || el === this.ask || el === this.ho; let off = l < -w || l > W || t < (this.nh || 0) - 4; if (!float) { const t0 = t; (this.ib || []).forEach((r) => { if (!off && l < r.r && l + w > r.l && t < r.b && t + h > r.t) { if (r.b + 6 - t0 < 170) t = r.b + 6; else off = true; } }); } if (float) { l = Math.max(12, Math.min(W - w - 14, l)); t = Math.max((this.tb || 0) + 6, t);
      // words and questions never cover him: with no room above, they go below his feet
      const m = this.me, mx = (m.x - this.cam) * s, my = (m.y - (this.camY || 0)) * s, hit = l < mx + 20 * s && l + w > mx - 20 * s && t < my && t + h > my - 60 * s; if (hit) { const under = my + 12; if (under + h < this.stage.clientHeight - 8) t = under; } } el.style.transform = 'translate(' + Math.round(l) + 'px,' + Math.round(t) + 'px)'; if (!float) el.style.visibility = off ? 'hidden' : 'visible'; };
    if (this.mini) { const L = Object.keys(this.lab).filter((k) => this.lab[k]).map((k) => { const q = this.W.buildings[k].tag, e = this.lab[k], w = e.offsetWidth, h = e.offsetHeight; return { e, w, h, x: Math.max(6, Math.min(W - w - 6, (q[0] - this.cam) * s - w / 2)), y: (q[1] - this.camY) * s - h + 6 }; }).sort((a, b) => a.y - b.y || a.x - b.x), P = [];
      L.forEach((o) => { for (let n = 0; n < 6; n++) { const c = P.find((q) => o.x < q.x + q.w + 7 && q.x < o.x + o.w + 7 && o.y < q.y + q.h + 7 && q.y < o.y + o.h + 7); if (!c) break; o.y = c.y + c.h + 8; } P.push(o); o.e.style.transform = 'translate(' + Math.round(o.x) + 'px,' + Math.round(o.y) + 'px)'; o.e.style.visibility = 'visible'; }); }
    else Object.keys(this.lab).forEach((k) => { const q = this.W.buildings[k].tag; at(this.lab[k], q[0], q[1], 0.5, 1); });
    if (this.botBtn) { this.botBtn.style.width = Math.max(this.mini ? 24 : 44, 40 * s) + 'px'; this.botBtn.style.height = Math.max(this.mini ? 24 : 48, 50 * s) + 'px'; at(this.botBtn, this.bot.x, this.bot.y + 2, 0.5, 1); }
    if (this.asking) at(this.ask, this.me.x, this.me.y - 60, 0.5, 1);
    if (this.who) at(this.bub, this.who.x, this.who.y - 60, 0.5, 1);
    if (this.ho) { const f = this.santa, on = this.hoT > 0 && !!f; if (on) at(this.ho, f.x, this.santaY() - 30, 0.5, 1); this.ho.style.visibility = on ? 'visible' : 'hidden'; }
  }
  renderVals() {
    const k = { ArrowUp: [0, -1], ArrowDown: [0, 1], ArrowLeft: [-1, 0], ArrowRight: [1, 0], w: [0, -1], s: [0, 1], a: [-1, 0], d: [1, 0] }, GY = TOWN.badges, q = this.state.gym;
    // every key that is down counts: the newest one gives the direction he looks, two together walk diagonally
    const aim = this.aim = () => { const L = this.keys || [], v = L.map((q) => k[q]), z = v[v.length - 1]; if (!z) { this.held = null; return; } const o = v.slice().reverse().find((q) => (q[0] === 0) !== (z[0] === 0)), r = o ? 0.7071 : 1; this.held = [(z[0] + (o ? o[0] : 0)) * r, (z[1] + (o ? o[1] : 0)) * r, z]; };
    return this.vals2 = { ...this.themeVals(), ...Object.fromEntries(GY.flatMap((x, i) => [['gb' + i, () => this.setState({ gym: i })], ['gc' + i, i === q ? 'on' : 'off'], ['gp' + i, i === q ? 'true' : 'false']])), flipClass: this.state.flipped ? 'flipped' : '', flipHint: this.state.flipped ? 'Flip back to read about me' : 'Flip the card to see my skills', flipCard: (e) => this.flipCard(e), gName: GY[q][0], gText: GY[q][1], gList: GY[q][2], stageRef: this.stageRef, cvRef: this.cvRef, textRef: this.textRef, bubRef: this.bubRef, botRef: this.botRef, endRef: this.endRef, stageH: this.state.stageH, farLabel: this.state.far ? 'Come closer' : 'Whole town', farTap: (e) => { e.stopPropagation(); this.quiet(); this.setState({ far: !this.state.far }); },
      ...Object.fromEntries(Object.keys(this.tagRefs).flatMap((n) => [['tag_' + n, this.tagRefs[n]], ['go_' + n, (e) => this.visit(n, e)]])),
      swimYes: (e) => { e.stopPropagation(); this.answer(true); }, swimNo: (e) => { e.stopPropagation(); this.answer(false); }, hoRef: this.hoRef, back: () => this.leaveRoom(), play: (e) => { e.stopPropagation(); if (!this.state.game) this.toggleGame(); }, goTop: (e) => this.side(e, 'top'), goAbout: (e) => this.side(e, 'about'), goSkills: (e) => this.side(e, 'skills'), goResume: (e) => this.side(e, 'resume'), goProjects: (e) => this.side(e, 'projects'), goMore: (e) => this.side(e, 'more'), goHackathons: (e) => this.side(e, 'hackathons'), goResearch: (e) => this.side(e, 'research'), goContact: (e) => this.side(e, 'contact'), askRef: this.askRef,
      padRef: this.padRef, farRef: this.farRef, talk: (e) => { e.stopPropagation(); clearTimeout(this.hello); this.hush(); if (!this.greet()) this.say('Nobody close enough to talk to.', this.me, 1800); },
      robot: (e) => { e.stopPropagation(); if (!this.playing() || !this.ready) return;
        if (e.detail) { const r = this.stage.getBoundingClientRect(), z = r.width / (this.stage.clientWidth || r.width), x = (e.clientX - r.left) / z / this.s + this.cam, y = (e.clientY - r.top) / z / this.s + (this.camY || 0), m = this.me;
          const other = this.folk.some((o) => Math.abs(x - o.x) < 15 && y > o.y - 46 && y < o.y + 4) || this.pets.some((o) => Math.abs(x - o.x) < 18 && y > o.y - 26 && y < o.y + 6) || !!TALK.at(this, x, y) || Object.keys(this.W.buildings).some((n) => { const q = this.door(n); return Math.abs(x - q[0]) < 22 && y > q[1] - 46 && y < q[1] + 6; }) || (this.state.season === 'winter' && this.seals.some((o) => Math.abs(x - o.x) < 27 && y > o.y - 36 && y < o.y + 4));
          if (other) { this.vals2.onStage(e); return; } }
        if (this.cv.focus) this.cv.focus({ preventScroll: true }); this.botTalk(); },
      keyDown: (e) => {
        if (!this.playing()) return;
        const K = e.key.length === 1 ? e.key.toLowerCase() : e.key, btn = e.target && e.target.tagName === 'BUTTON', ent = K === 'Enter' || K === ' ';
        if (this.asking && (e.target === this.cv || (this.ask && this.ask.contains(e.target)))) {
          if (ent && btn) return; if (ent) { e.preventDefault(); if (!e.repeat) this.answer(this.pickN === 0); return; } if (K === 'Escape' || K === 'n') { e.preventDefault(); this.answer(false); return; } if (K === 'y') { e.preventDefault(); this.answer(true); return; }
          if (k[K] && k[K][0] && !e.repeat) { this.mark(k[K][0] < 0 ? 0 : 1); this.tapT = this.tt; } if (btn && this.cv.focus) this.cv.focus({ preventScroll: true });
        } else if (ent && e.target === this.cv) { e.preventDefault(); if (!e.repeat) this.greet(); return; } else if (e.target !== this.cv) return;
        if (!e.repeat && !this.asking) this.nag = true;
        if ( !k[e.key.length === 1 ? e.key.toLowerCase() : e.key]) return; e.preventDefault(); clearTimeout(this.hello); this.trip = (this.trip || 0) + 1; this.me.run = false; const n = e.key.length === 1 ? e.key.toLowerCase() : e.key; this.keys = (this.keys || []).filter((q) => q !== n).concat(n); aim(); },
      keyUp: (e) => { const n = e.key.length === 1 ? e.key.toLowerCase() : e.key; if (k[n]) { this.keys = (this.keys || []).filter((q) => q !== n); aim(); } }, blur: () => { this.keys = []; this.held = null; },
      onStage: (e) => {
        if (!this.playing() || !this.ready) return;
        const r = this.stage.getBoundingClientRect(), z = r.width / (this.stage.clientWidth || r.width), x = (e.clientX - r.left) / z / this.s + this.cam, y = (e.clientY - r.top) / z / this.s + (this.camY || 0), m = this.me; clearTimeout(this.hello); this.trip = (this.trip || 0) + 1;
        if (this.cv.focus) this.cv.focus({ preventScroll: true }); this.hush(); this.nag = true;
        if (!m.swim && Math.abs(x - m.x) < 18 && y > m.y - 50 && y < m.y + 4 && !TALK.at(this, x, y)) { this.emote('thumbs_up', 2.6); this.say({ winter: 'Snow, warm lights and hot chocolate. My favourite evening.', spring: 'Everything is in bloom.', summer: 'Perfect weather today.', autumn: 'I like the sound of these leaves.' }[this.state.season], m, 3400); return; }
        if (this.santa && Math.abs(x - this.santa.x) < 76 && Math.abs(y - this.santaY(this.santa.x)) < 46) { const f = this.santa; for (let k = 0; k < 3; k++) { const q = this.close('by', f.x + (k - 1) * 44, Math.min(930, this.santaY(f.x) + 220 + k * 24)); this.gifts.push({ x: f.x + (k - 1) * 12, y: this.santaY(f.x) + 14, tx: q[0], g: q[1], t: -k * 0.18, k: (k * 3 + 1) % 8 }); } f.hold = 0.8; this.say((this.hoN = !this.hoN) ? 'Ho ho ho! Merry Christmas!' : TALK.line('reindeer'), { x: Math.max(150, Math.min(1290, f.x)), y: this.santaY(f.x) + 30 }, 3200); return; }
        const an = TALK.at(this, x, y); if (an) { if (this.who === m) this.quiet(); TALK.talk(this, an); return; }
        const pet = this.pets.find((o) => Math.abs(x - o.x) < 18 && y > o.y - 26 && y < o.y + 6); if (pet) { pet.path = []; pet.t = 0; pet.wait = 3; pet.cool = 10; pet.happy = this.tt + 2.6; this.talkT = 3; this.say(pet.dog ? 'Woof woof!' : 'Purrrr...', pet, 2200); return; }
        const who = this.folk.find((o) => Math.abs(x - o.x) < 15 && y > o.y - 46 && y < o.y + 4); if (who) { if (m.swim) return; this.go(who.x + (m.x < who.x ? -24 : 24), who.y + 3, () => this.chat(who)); who.path = []; who.t = 0; who.wait = 6; return; }
        if (m.swim && this.state.season === 'winter') { const o = this.seals.find((q) => Math.abs(x - q.x) < 27 && y > q.y - 36 && y < q.y + 4); if (o) { if (this.who === m) this.quiet(); if (Math.hypot(m.x - o.x, m.y - o.y) < 60) this.sealStart(o); else { const side = m.x < o.x ? -1 : 1; this.go(o.x + side * 40, o.y - 2, () => { if (Math.hypot(m.x - o.x, m.y - o.y) < 76) { m.face = o.x < m.x ? -1 : 1; this.sealStart(o); } }); } return; } }
        const hit = Object.keys(this.W.buildings).find((n) => { const q = this.W.buildings[n].box; return x > q[0] && x < q[0] + q[2] && y > q[1] && y < q[1] + q[3]; }); if (hit) { this.visit(hit, e); return; }
        this.hush(); const planks = (x > 816 && x < 880 && y > 488 && y < 700) || (x > 1214 && x < 1250 && y > 570 && y < 680), sea = !planks && !this.free(x, y) && (this.isSea(x, y) || (x > 672 && this.inWater(x, y)));
        if (m.swim) { if (this.who === m) this.quiet(); const w = this.close('sea', x, y), l = this.close('by', x, y); if (sea || Math.hypot(w[0] - x, w[1] - y) < Math.hypot(l[0] - x, l[1] - y)) this.go(w[0], w[1]); else this.ashore(x, y, () => { m.run = false; this.go(x, y); }); return; }
        if (sea) { const q = this.close('sea', x, y); m.run = false; if (this.who === m) this.quiet(); this.go(x, y, () => this.askSwim(q[0], q[1])); return; }
        if (y > 60) { if (this.who === m) this.quiet(); m.run = false; const tk = (this.talkers || []).find((o) => Math.abs(x - o.x) < 18 && y > o.y - 46 && y < o.y + 6); if (tk && Math.hypot(m.x - tk.x, m.y - tk.y) < 70) { this.wildTalk(tk); return; } const t = this.close('by', x, y); if (this.island(t[0], t[1]) !== this.island(m.x, m.y)) this.cross(t, () => this.go(x, y)); else this.go(x, y); }
      } };
  }
}

const town = new Town({}); town.mount();
