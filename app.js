/* 6-max Limit Hold'em Preflop Trainer */
(() => {
  const RANKS = ['A','K','Q','J','T','9','8','7','6','5','4','3','2'];
  // Restrict the trainer to 6-max scenarios (drop HU and 3-handed sheets).
  const SCENARIOS = window.RANGES_DATA.scenarios.filter(
    s => !s.sheet.startsWith('3H') && s.sheet !== 'HU'
  );
  const SR_KEY = 'lhe_pf_trainer_v1';

  /* ---------- scenario semantics ----------
   *
   * Conventions:
   *   - Raises are written as 2!, 3!, 4! (open, 3-bet, 4-bet).
   *   - "You're [SEAT]. Action?" when hero is first to act (LJ in 6-max,
   *     BTN 3-handed, SB heads-up).
   *   - "Folds to you in [SEAT]. Action?" when it folds around to hero
   *     with no opening action.
   *   - Otherwise: "You're [SEAT]. [comma-separated action history]. Action?"
   *     — hero's own actions use "you" instead of the seat name.
   *   - Grouped folds: "LJ-HJ fold". Single fold: "LJ folds".
   *   - "Folds to X who 3!" when several positions fold before X acts.
   */
  const POS_ORDER_6 = ['LJ', 'HJ', 'CO', 'BU', 'SB', 'BB'];
  const SEAT = {
    LJ: 'LJ', HJ: 'HJ', CO: 'CO', BU: 'BTN', SB: 'SB', BB: 'BB',
  };
  const POS_HEADER = {
    LJ: 'LJ', HJ: 'HJ', CO: 'CO', BU: 'BTN', SB: 'SB', BB: 'BB',
    HU: 'Heads-Up', '3H BTN': 'BTN (3-handed)', '3H SB': 'SB (3-handed)', '3H BB': 'BB (3-handed)',
  };

  function foldGroup(seats) {
    if (!seats.length) return null;
    if (seats.length === 1) return `${SEAT[seats[0]]} folds`;
    return `${seats.map(s => SEAT[s]).join('-')} fold`;
  }
  function before(seat) { return POS_ORDER_6.slice(0, POS_ORDER_6.indexOf(seat)); }
  function between(a, b) { return POS_ORDER_6.slice(POS_ORDER_6.indexOf(a) + 1, POS_ORDER_6.indexOf(b)); }

  // Compose "You're SEAT. <parts joined by ', '>. Action?"
  // Capitalizes the first character of the first part (since it starts a new sentence).
  function compose(hero, parts, opts = {}) {
    const header = opts.prefix ? opts.prefix + ' ' : '';
    const clean = parts.filter(Boolean);
    if (clean.length === 0) return `${header}You're ${SEAT[hero] || hero}. Action?`;
    clean[0] = clean[0].charAt(0).toUpperCase() + clean[0].slice(1);
    return `${header}You're ${SEAT[hero] || hero}. ${clean.join(', ')}. Action?`;
  }

  // describe(scn) -> { prose, passiveAction, position }
  function describe(scn) {
    const sheet = scn.sheet, label = scn.label;
    const lab = label.toLowerCase().replace(/\s+/g, ' ').trim();
    let prose = '', passiveAction = 'fold', position = POS_HEADER[sheet] || sheet;

    /* Heads-up */
    if (sheet === 'HU') {
      position = 'Heads-Up';
      if (lab === 'sb open') return { prose: "Heads-up. You're SB. Action?", passiveAction, position };
      if (lab === 'sb facing 3!') return { prose: "Heads-up. You're SB. You 2!, BB 3!. Action?", passiveAction, position };
      if (lab === 'bb defend open') return { prose: "Heads-up. You're BB. SB 2!. Action?", passiveAction, position };
      if (lab === 'bb facing limp') return { prose: "Heads-up. You're BB. SB limps. Action?", passiveAction: 'check', position };
      return { prose: label, passiveAction, position };
    }

    /* 3-handed (BTN, SB, BB; BTN acts first preflop) */
    if (sheet.startsWith('3H')) {
      const seat = sheet === '3H BTN' ? 'BTN' : (sheet === '3H SB' ? 'SB' : 'BB');
      const PRE = '3-handed.';
      if (lab.startsWith('btn open')) return { prose: `${PRE} You're BTN. Action?`, passiveAction, position };
      if (lab.startsWith('sb open (3 handed)')) return { prose: `${PRE} You're SB. BTN folds. Action?`, passiveAction, position };
      if (lab.includes('sb facing btn open')) return { prose: `${PRE} You're SB. BTN 2!. Action?`, passiveAction, position };
      if (lab.includes('sb open facing bb 3! and btn 4!')) return { prose: `${PRE} You're SB. BTN folds, you 2!, BB 3!, BTN can't act (already folded). Action?`, passiveAction, position }; // weird label, but keep
      if (lab.includes('sb open facing bb 3!')) return { prose: `${PRE} You're SB. BTN folds, you 2!, BB 3!. Action?`, passiveAction, position };
      if (lab.includes('sb called btn open facing bb 3! and btn 4!')) return { prose: `${PRE} You're SB. BTN 2!, you call, BB 3!, BTN 4!. Action?`, passiveAction, position };
      if (lab.includes('sb called btn open facing bb 3! and btn call')) return { prose: `${PRE} You're SB. BTN 2!, you call, BB 3!, BTN calls. Action?`, passiveAction, position };
      if (lab.includes('btn facing sb 3! and bb call')) return { prose: `${PRE} You're BTN. You 2!, SB 3!, BB calls. Action?`, passiveAction, position };
      if (lab.includes('btn facing sb 3! and bb folded')) return { prose: `${PRE} You're BTN. You 2!, SB 3!, BB folds. Action?`, passiveAction, position };
      if (lab.includes('btn facing sb call and bb 3!')) return { prose: `${PRE} You're BTN. You 2!, SB calls, BB 3!. Action?`, passiveAction, position };
      if (lab.includes('btn facing sb 3! and bb 4!')) return { prose: `${PRE} You're BTN. You 2!, SB 3!, BB 4!. Action?`, passiveAction, position };
      if (lab.includes('bb facing btn open and sb fold')) return { prose: `${PRE} You're BB. BTN 2!, SB folds. Action?`, passiveAction, position };
      if (lab.includes('bb facing btn open and sb 3!')) return { prose: `${PRE} You're BB. BTN 2!, SB 3!. Action?`, passiveAction, position };
      if (lab.includes('bb facing btn open and sb call')) return { prose: `${PRE} You're BB. BTN 2!, SB calls. Action?`, passiveAction, position };
      if (lab.includes('bb facing sb open')) return { prose: `${PRE} You're BB. BTN folds, SB 2!. Action?`, passiveAction, position };
      if (lab.includes('bb facing sb limp')) return { prose: `${PRE} You're BB. BTN folds, SB limps. Action?`, passiveAction: 'check', position };
      return { prose: `${PRE} ${label}`, passiveAction, position };
    }

    /* 6-max */
    const hero = sheet; // LJ, HJ, CO, BU, SB, BB
    const heroSeat = SEAT[hero];

    // "Open X" — hero is first to act in this sheet's slot
    if (lab.startsWith('open ')) {
      if (hero === 'LJ') return { prose: `You're LJ. Action?`, passiveAction, position };
      return { prose: `Folds to you in ${heroSeat}. Action?`, passiveAction, position };
    }

    // "Vs. X open and Y call" (BB tabs) — opener 2!s, caller calls, then folds to hero
    let m = label.match(/^Vs\.?\s+(\w+)\s+open and (\w+)\s+call$/i);
    if (m) {
      const opener = m[1].toUpperCase(), caller = m[2].toUpperCase();
      const parts = [];
      const beforeOp = before(opener); if (beforeOp.length) parts.push(foldGroup(beforeOp));
      parts.push(`${SEAT[opener]} 2!`);
      const betweenOC = between(opener, caller); if (betweenOC.length) parts.push(foldGroup(betweenOC));
      parts.push(`${SEAT[caller]} calls`);
      const betweenCH = between(caller, hero); if (betweenCH.length) parts.push(foldGroup(betweenCH));
      return { prose: compose(hero, parts), passiveAction, position };
    }

    // "Vs. X open and Y 3!" (BB tabs)
    m = label.match(/^Vs\.?\s+(\w+)\s+open and (\w+)\s+3!$/i);
    if (m) {
      const opener = m[1].toUpperCase(), threeb = m[2].toUpperCase();
      const parts = [];
      const beforeOp = before(opener); if (beforeOp.length) parts.push(foldGroup(beforeOp));
      parts.push(`${SEAT[opener]} 2!`);
      const betweenOT = between(opener, threeb); if (betweenOT.length) parts.push(foldGroup(betweenOT));
      parts.push(`folds to ${SEAT[threeb]} who 3!`); // covers when betweenOT is non-empty too — extra explicitness is ok
      // actually if betweenOT is empty, prefer "X 3!" not "folds to X who 3!"
      // re-do cleanly:
      parts.length = 0;
      if (beforeOp.length) parts.push(foldGroup(beforeOp));
      parts.push(`${SEAT[opener]} 2!`);
      if (betweenOT.length) parts.push(`folds to ${SEAT[threeb]} who 3!`);
      else parts.push(`${SEAT[threeb]} 3!`);
      const betweenTH = between(threeb, hero); if (betweenTH.length) parts.push(foldGroup(betweenTH));
      return { prose: compose(hero, parts), passiveAction, position };
    }

    // "Vs. X open and in position 3!" — some unspecified IP player 3!s
    m = label.match(/^Vs\.?\s+(\w+)\s+open and in position 3!$/i);
    if (m) {
      const opener = m[1].toUpperCase();
      const parts = [];
      const beforeOp = before(opener); if (beforeOp.length) parts.push(foldGroup(beforeOp));
      parts.push(`${SEAT[opener]} 2!`);
      parts.push(`an in-position player 3!s`);
      return { prose: compose(hero, parts), passiveAction, position };
    }

    // "Vs. X open" (defending an open)
    m = label.match(/^Vs\.?\s+(\w+)\s+open$/i);
    if (m) {
      const opener = m[1].toUpperCase();
      const parts = [];
      const beforeOp = before(opener); if (beforeOp.length) parts.push(foldGroup(beforeOp));
      parts.push(`${SEAT[opener]} 2!`);
      const betweenOH = between(opener, hero);
      if (betweenOH.length) parts.push(foldGroup(betweenOH));
      return { prose: compose(hero, parts), passiveAction, position };
    }

    // "3! Vs X open" (hero is considering 3-betting)
    m = label.match(/^3!\s+Vs\.?\s+(\w+)\s+open$/i);
    if (m) {
      const opener = m[1].toUpperCase();
      const parts = [];
      const beforeOp = before(opener); if (beforeOp.length) parts.push(foldGroup(beforeOp));
      parts.push(`${SEAT[opener]} 2!`);
      const betweenOH = between(opener, hero); if (betweenOH.length) parts.push(foldGroup(betweenOH));
      return { prose: compose(hero, parts), passiveAction, position };
    }

    // "4! Vs X open and Y 3!" (hero is considering 4-betting)
    m = label.match(/^4!\s+Vs\.?\s+(\w+)\s+open and (\w+)\s+3!$/i);
    if (m) {
      const opener = m[1].toUpperCase(), threeb = m[2].toUpperCase();
      const parts = [];
      const beforeOp = before(opener); if (beforeOp.length) parts.push(foldGroup(beforeOp));
      parts.push(`${SEAT[opener]} 2!`);
      const betweenOT = between(opener, threeb);
      if (betweenOT.length) parts.push(`folds to ${SEAT[threeb]} who 3!`);
      else parts.push(`${SEAT[threeb]} 3!`);
      const betweenTH = between(threeb, hero); if (betweenTH.length) parts.push(foldGroup(betweenTH));
      return { prose: compose(hero, parts), passiveAction, position };
    }

    // "4! when facing a X open and a 3!" (no specific 3-bettor named — SB/BU charts)
    if (lab.startsWith('4! when facing')) {
      const op = lab.includes('lj open') ? 'LJ'
               : lab.includes('hj open') ? 'HJ'
               : lab.includes('co open') ? 'CO'
               : lab.includes('bu open') ? 'BU' : null;
      const parts = [];
      if (op) {
        const beforeOp = before(op); if (beforeOp.length) parts.push(foldGroup(beforeOp));
        parts.push(`${SEAT[op]} 2!`);
        parts.push(`someone 3!`);
      } else {
        parts.push(`someone 2!, someone 3!`);
      }
      return { prose: compose(hero, parts), passiveAction, position };
    }

    // "HU vs X 3!" — hero opened, then X 3!s. "HU" here means heads-up post-action.
    if (lab.startsWith('hu vs')) {
      m = label.match(/HU vs\.?\s*(.+?)\s*3!/i);
      const who = m ? m[1].trim().replace(/-/g, ' or ').replace(/BU/i, 'BTN') : 'an opponent';
      const parts = [];
      const beforeHero = before(hero); if (beforeHero.length) parts.push(foldGroup(beforeHero));
      parts.push(`you 2!`);
      parts.push(`folds to ${who} who 3!`);
      return { prose: compose(hero, parts), passiveAction, position };
    }

    // "Facing 3! and a 4!" — hero opened, someone 3!, someone 4!
    if (/^facing\s+3!\s+and\s+a\s+4!$/i.test(lab)) {
      const parts = [];
      const beforeHero = before(hero); if (beforeHero.length) parts.push(foldGroup(beforeHero));
      parts.push(`you 2!, someone 3!, another player 4!`);
      return { prose: compose(hero, parts), passiveAction, position };
    }

    // "Facing 3! and a BB call" — hero opened, someone 3!, BB called
    if (/^facing\s+3!\s+and\s+a\s+bb\s+call$/i.test(lab)) {
      const parts = [];
      const beforeHero = before(hero); if (beforeHero.length) parts.push(foldGroup(beforeHero));
      parts.push(`you 2!, someone 3!, BB calls`);
      return { prose: compose(hero, parts), passiveAction, position };
    }

    // "Facing 3! and a 4! From blinds (call 100%)" — BU specific
    if (lab.includes('from blinds')) {
      const parts = [];
      const beforeHero = before(hero); if (beforeHero.length) parts.push(foldGroup(beforeHero));
      parts.push(`you 2!, a blind 3!, the other blind 4!`);
      return { prose: compose(hero, parts) + ' (chart: call 100%)', passiveAction, position };
    }

    // "Facing 3! and 4! and ... call(s)" — heavy multiway cold-call spots
    if (lab.startsWith('facing 3! and 4!')) {
      let callDesc = null;
      if (lab.includes('bu and bb calls')) callDesc = 'BTN and BB call';
      else if (lab.includes('bu and sb calls')) callDesc = 'BTN and SB call';
      else if (lab.includes('both blinds call')) callDesc = 'both blinds call';
      else if (lab.includes('a bu call')) callDesc = 'BTN calls';
      else if (lab.includes('sb or bb call')) callDesc = 'SB or BB calls';
      const parts = [];
      const beforeHero = before(hero); if (beforeHero.length) parts.push(foldGroup(beforeHero));
      parts.push(`you 2!, someone 3!, someone 4!`);
      if (callDesc) parts.push(callDesc);
      return { prose: compose(hero, parts), passiveAction, position };
    }

    // SB "after we flat" — hero called opener, BB 3!, opener 4!
    m = label.match(/Vs\.\s*BB 3! and (\w+)\s+4! after we flat the (\w+)\s+2!/i);
    if (m) {
      const opener = m[1].toUpperCase();
      const parts = [];
      const beforeOp = before(opener); if (beforeOp.length) parts.push(foldGroup(beforeOp));
      parts.push(`${SEAT[opener]} 2!`);
      const betweenOH = between(opener, hero); if (betweenOH.length) parts.push(foldGroup(betweenOH));
      parts.push(`you call`, `BB 3!`, `${SEAT[opener]} 4!`);
      return { prose: compose(hero, parts), passiveAction, position };
    }

    // Fallback
    return { prose: `You're ${heroSeat}. ${label}. Action?`, passiveAction, position };
  }

  /* ---------- hand utilities ---------- */
  function handAt(i, j) {
    if (i === j) return RANKS[i] + RANKS[i];
    if (j > i) return RANKS[i] + RANKS[j] + 's';
    return RANKS[j] + RANKS[i] + 'o';
  }
  const ALL_HANDS = (() => {
    const out = [];
    for (let i = 0; i < 13; i++) for (let j = 0; j < 13; j++) out.push(handAt(i, j));
    return out;
  })();

  // Render a hand into two cards with randomized suits (so visuals don't always
  // show suited hands as double-spade etc.).
  const SUITS = ['♠', '♥', '♦', '♣']; // ♠ ♥ ♦ ♣
  function pickSuit() { return SUITS[Math.floor(Math.random() * 4)]; }
  function pickTwoDistinctSuits() {
    const s1 = pickSuit();
    let s2; do { s2 = pickSuit(); } while (s2 === s1);
    return [s1, s2];
  }
  function handToCards(hand) {
    const r1 = hand[0], r2 = hand[1];
    const suit = hand[2];
    if (!suit) {
      // Pair — two distinct random suits.
      const [s1, s2] = pickTwoDistinctSuits();
      return [{rank: r1, suit: s1}, {rank: r2, suit: s2}];
    }
    if (suit === 's') {
      // Suited — both cards share one random suit.
      const s = pickSuit();
      return [{rank: r1, suit: s}, {rank: r2, suit: s}];
    }
    // Offsuit — two distinct random suits.
    const [s1, s2] = pickTwoDistinctSuits();
    return [{rank: r1, suit: s1}, {rank: r2, suit: s2}];
  }

  // Determine which actions are "active" in a scenario (raise/call/passive non-zero somewhere)
  function actionsForScenario(scn) {
    const desc = describe(scn);
    return { raise: 'raise', call: 'call', passive: desc.passiveAction };
  }

  /* ---------- spaced repetition ---------- */
  function loadSR() {
    try { return JSON.parse(localStorage.getItem(SR_KEY)) || { cards: {} }; }
    catch { return { cards: {} }; }
  }
  function saveSR(state) { localStorage.setItem(SR_KEY, JSON.stringify(state)); }
  function cardKey(scnId, hand) { return scnId + '|' + hand; }

  function getCardState(scnId, hand) {
    const sr = loadSR();
    return sr.cards[cardKey(scnId, hand)] || { interval: 0, ease: 2.5, due: 0, reps: 0, lapses: 0, correct: 0 };
  }
  function updateCardState(scnId, hand, wasCorrect) {
    const sr = loadSR();
    const k = cardKey(scnId, hand);
    const c = sr.cards[k] || { interval: 0, ease: 2.5, due: 0, reps: 0, lapses: 0, correct: 0 };
    c.reps += 1;
    if (wasCorrect) {
      c.correct += 1;
      c.interval = c.interval === 0 ? 1 : Math.round(c.interval * c.ease);
      c.ease = Math.min(3.0, c.ease + 0.08);
    } else {
      c.lapses += 1;
      c.interval = 1;
      c.ease = Math.max(1.3, c.ease - 0.2);
    }
    c.due = Date.now() + c.interval * 86400 * 1000;
    sr.cards[k] = c;
    saveSR(sr);
  }

  /* ---------- correctness check ---------- */
  // A user's choice is correct if that action is one of the optimal actions (highest freq).
  // For mixed cells where two actions share the top, both are correct.
  // Also accept any action played at >= 40% as "acceptable".
  function gradeAnswer(scn, hand, userAction) {
    const r = scn.ranges[hand] || { raise: 0, call: 0, fold: 1 };
    const actions = actionsForScenario(scn);
    const freqs = {
      [actions.raise]: r.raise,
      [actions.call]: r.call,
      [actions.passive]: r.fold,
    };
    const max = Math.max(...Object.values(freqs));
    const correctSet = Object.entries(freqs).filter(([_, f]) => f >= max - 0.05 && f > 0.1).map(([a]) => a);
    const acceptable = Object.entries(freqs).filter(([_, f]) => f >= 0.40).map(([a]) => a);
    const accSet = new Set([...correctSet, ...acceptable]);
    return {
      correct: accSet.has(userAction),
      isPrimary: correctSet.includes(userAction),
      freqs,
      userFreq: freqs[userAction] || 0,
    };
  }

  /* ---------- scenario / card selection ---------- */
  // For scenarios that presuppose hero already acted (e.g. hero opened, now facing
  // a 3-bet), return the predecessor range hero must have been in. Hands outside
  // that range never reach the scenario and shouldn't appear in random drills.
  function getPredecessorRange(scn) {
    const sheet = scn.sheet;
    const lab = scn.label.toLowerCase().trim();
    // 6-max: hero opened → must be in sheet's Open range
    const heroOpened = (
      lab.startsWith('hu vs') ||
      lab.startsWith('facing ')
    );
    if (heroOpened && !sheet.startsWith('3H') && sheet !== 'HU') {
      const open = SCENARIOS.find(s => s.sheet === sheet && s.label.toLowerCase().startsWith('open '));
      return open ? open.ranges : null;
    }
    // HU SB facing 3! → must be in HU SB Open range
    if (sheet === 'HU' && lab === 'sb facing 3!') {
      const open = SCENARIOS.find(s => s.sheet === 'HU' && s.label.toLowerCase() === 'sb open');
      return open ? open.ranges : null;
    }
    // 3-handed BTN scenarios where BTN opened
    if (sheet === '3H BTN' && lab.startsWith('btn facing')) {
      const open = SCENARIOS.find(s => s.sheet === '3H BTN' && s.label.toLowerCase().startsWith('btn open'));
      return open ? open.ranges : null;
    }
    // 3-handed SB open facing BB 3! (and follow-ups)
    if (sheet === '3H SB' && lab.startsWith('sb open facing')) {
      const open = SCENARIOS.find(s => s.sheet === '3H SB' && s.label.toLowerCase().startsWith('sb open (3 handed)'));
      return open ? open.ranges : null;
    }
    return null;
  }

  function isShowable(scn, hand) {
    const r = scn.ranges[hand];
    if (!r) return false;
    const pred = getPredecessorRange(scn);
    if (pred) {
      const pr = pred[hand];
      if (!pr) return false;
      // Hand must have been in predecessor (open) range with non-trivial frequency.
      if (pr.raise + pr.call < 0.05) return false;
      return true;
    }
    // Defensive scenario with no predecessor: skip pure-fold hands so drills stay interesting.
    return r.raise + r.call > 0.05;
  }

  function pickRandomCard() {
    for (let tries = 0; tries < 100; tries++) {
      const scn = SCENARIOS[Math.floor(Math.random() * SCENARIOS.length)];
      const hand = ALL_HANDS[Math.floor(Math.random() * 169)];
      if (isShowable(scn, hand)) return { scn, hand };
    }
    // Fallback: any scenario, any hand
    const scn = SCENARIOS[Math.floor(Math.random() * SCENARIOS.length)];
    return { scn, hand: ALL_HANDS[Math.floor(Math.random() * 169)] };
  }
  function pickDueCard() {
    const sr = loadSR();
    const now = Date.now();
    const due = Object.entries(sr.cards).filter(([, c]) => c.due <= now);
    if (due.length === 0) return null;
    due.sort((a, b) => a[1].due - b[1].due);
    const [k] = due[0];
    const [scnId, hand] = k.split('|');
    const scn = SCENARIOS.find(s => s.id === scnId);
    return scn ? { scn, hand } : null;
  }

  /* ---------- session stats ---------- */
  const session = { seen: 0, correct: 0 };
  function updateSessionStats() {
    document.getElementById('session-stats').textContent =
      `Session: ${session.correct}/${session.seen} correct`;
  }

  /* ---------- views ---------- */
  let currentMode = 'random';
  let currentCard = null; // { scn, hand }

  function el(tag, props = {}, ...children) {
    const e = document.createElement(tag);
    for (const k in props) {
      if (k === 'class') e.className = props[k];
      else if (k === 'onclick') e.addEventListener('click', props[k]);
      else if (k === 'html') e.innerHTML = props[k];
      else e.setAttribute(k, props[k]);
    }
    for (const c of children) {
      if (c == null) continue;
      e.appendChild(typeof c === 'string' ? document.createTextNode(c) : c);
    }
    return e;
  }

  function renderCard(card) {
    const main = document.getElementById('main');
    main.innerHTML = '';
    if (!card) {
      main.appendChild(el('div', { class: 'card-panel' },
        el('div', { class: 'scenario-prose' }, 'No cards due! Switch to Random mode to build up your deck.')));
      return;
    }
    const { scn, hand } = card;
    const desc = describe(scn);
    const actions = actionsForScenario(scn);
    const cards = handToCards(hand);

    const panel = el('div', { class: 'card-panel' });
    panel.appendChild(el('div', { class: 'scenario-line' }, desc.position));
    panel.appendChild(el('div', { class: 'scenario-prose', html: desc.prose }));

    const handDisplay = el('div', { class: 'hand-display' });
    for (const c of cards) {
      const isRed = c.suit === '♥' || c.suit === '♦';
      handDisplay.appendChild(el('div', { class: 'playing-card' + (isRed ? ' red' : '') },
        el('div', { class: 'rank' }, c.rank),
        el('div', { class: 'suit' }, c.suit)
      ));
    }
    panel.appendChild(handDisplay);
    panel.appendChild(el('div', { class: 'hand-code' }, 'Hand: ' + hand));

    // Action buttons. In open scenarios (no prior raise) calling = limp.
    // In BB-facing-limp there's no "call" — only Check or Raise.
    const noPriorRaise = !desc.prose.includes('2!');
    const actLabels = {
      raise: 'Raise',
      call: 'Call' + (noPriorRaise ? ' (limp)' : ''),
      fold: 'Fold',
      check: 'Check',
    };
    const actSet = actions.passive === 'check'
      ? ['raise', 'check']
      : ['raise', 'call', actions.passive];
    // 4-bet cap: when the action sequence has reached 4! by someone else,
    // raising is no longer legal (Limit Hold'em caps at 4 bets per round).
    const capped = /\b4!/.test(desc.prose);
    const btnRow = el('div', { class: 'action-buttons' });
    for (const a of actSet) {
      const isCapped = (a === 'raise' && capped);
      const props = { class: 'act-btn' + (isCapped ? ' capped' : '') };
      if (!isCapped) props.onclick = () => handleAnswer(a);
      const btn = el('button', props, actLabels[a]);
      if (isCapped) {
        btn.disabled = true;
        btn.title = '4-bet cap reached — raise is not a legal action';
      }
      btnRow.appendChild(btn);
    }
    panel.appendChild(btnRow);

    main.appendChild(panel);
  }

  function handleAnswer(userAction) {
    const { scn, hand } = currentCard;
    const actions = actionsForScenario(scn);
    const grade = gradeAnswer(scn, hand, userAction);

    session.seen += 1;
    if (grade.correct) session.correct += 1;
    updateSessionStats();
    updateCardState(scn.id, hand, grade.correct);

    // Re-render with answer
    const panel = document.querySelector('.card-panel');
    const btns = panel.querySelectorAll('.act-btn');
    const passive = actions.passive;
    btns.forEach(btn => {
      btn.disabled = true;
      const txt = btn.textContent.toLowerCase();
      let a;
      if (txt.startsWith('raise')) a = 'raise';
      else if (txt.startsWith('call')) a = 'call';
      else if (txt.startsWith('fold')) a = 'fold';
      else if (txt.startsWith('check')) a = 'check';
      if (a === userAction) {
        btn.classList.add(grade.correct ? 'correct' : 'wrong');
      } else if (grade.freqs[a] > 0.4) {
        btn.classList.add('correct');
      }
    });

    // Answer panel
    const answer = el('div', { class: 'answer' });
    const head = el('div', { class: 'head ' + (grade.correct ? 'good' : 'bad') });
    if (grade.correct) {
      head.textContent = grade.isPrimary
        ? `Correct — that's the primary play (${Math.round(grade.userFreq * 100)}% of the time).`
        : `Acceptable mix — played ${Math.round(grade.userFreq * 100)}% of the time.`;
    } else {
      head.textContent = `Off chart — ${userAction} is only played ${Math.round(grade.userFreq * 100)}% here.`;
    }
    answer.appendChild(head);

    // Frequency bar
    answer.appendChild(el('div', { class: 'small muted' }, 'Chart frequencies:'));
    const bar = el('div', { class: 'freq-bar' });
    const bg = {
      raise: 'raise',
      call: 'call',
      [passive]: 'fold',
    };
    const order = ['raise', 'call', passive];
    for (const a of order) {
      const f = grade.freqs[a];
      if (f > 0.01) {
        const seg = el('div', { class: 'freq-seg ' + bg[a], style: `flex: ${f}` },
          `${Math.round(f * 100)}% ${a}`);
        bar.appendChild(seg);
      }
    }
    answer.appendChild(bar);

    answer.appendChild(el('div', { class: 'small muted' },
      `Chart: ${scn.sheet} — ${scn.label}`));

    const nextRow = el('div', { class: 'next-row' },
      el('button', { class: 'next-btn', onclick: nextCard }, 'Next →'));
    answer.appendChild(nextRow);
    panel.appendChild(answer);

    // Keyboard: any key advances
    const onKey = (ev) => {
      if (ev.key === 'Enter' || ev.key === ' ') {
        ev.preventDefault();
        document.removeEventListener('keydown', onKey);
        nextCard();
      }
    };
    document.addEventListener('keydown', onKey);
  }

  function nextCard() {
    if (currentMode === 'study') {
      currentCard = pickDueCard() || pickRandomCard();
    } else if (currentMode === 'random') {
      currentCard = pickRandomCard();
    } else if (currentMode === 'pick') {
      // stay in pick mode form; render is a no-op
      renderPickForm();
      return;
    }
    renderCard(currentCard);
  }

  /* ---------- pick scenario view ---------- */
  let pickedScn = SCENARIOS[0], pickedHand = 'AA';
  function renderPickForm() {
    const main = document.getElementById('main');
    main.innerHTML = '';
    const form = el('div', { class: 'pick-form' });

    form.appendChild(el('label', {}, 'Position / sheet'));
    const sheets = [...new Set(SCENARIOS.map(s => s.sheet))];
    const sheetSel = el('select');
    for (const sh of sheets) sheetSel.appendChild(el('option', { value: sh }, POS_HEADER[sh] || sh));
    sheetSel.value = pickedScn.sheet;
    form.appendChild(sheetSel);

    form.appendChild(el('label', {}, 'Scenario'));
    const scnSel = el('select');
    function fillScenarios() {
      scnSel.innerHTML = '';
      SCENARIOS.filter(s => s.sheet === sheetSel.value).forEach(s => {
        scnSel.appendChild(el('option', { value: s.id }, s.label));
      });
    }
    fillScenarios();
    scnSel.value = pickedScn.id;
    form.appendChild(scnSel);

    sheetSel.addEventListener('change', () => {
      fillScenarios();
      pickedScn = SCENARIOS.find(s => s.id === scnSel.value);
    });
    scnSel.addEventListener('change', () => {
      pickedScn = SCENARIOS.find(s => s.id === scnSel.value);
    });

    form.appendChild(el('label', {}, 'Hand'));
    const handCode = el('input', { type: 'text', value: pickedHand, placeholder: 'e.g. AKs, JJ, 72o' });
    handCode.addEventListener('change', () => {
      const v = handCode.value.trim().replace(/\s+/g, '');
      if (ALL_HANDS.includes(v)) {
        pickedHand = v;
        refreshGridSelection();
      }
    });
    form.appendChild(handCode);

    // 13x13 grid
    const grid = el('div', { class: 'hand-grid' });
    const cellEls = {};
    for (let i = 0; i < 13; i++) {
      for (let j = 0; j < 13; j++) {
        const h = handAt(i, j);
        const c = el('div', { class: 'hand-cell', onclick: () => {
          pickedHand = h;
          handCode.value = h;
          refreshGridSelection();
        } }, h);
        cellEls[h] = c;
        grid.appendChild(c);
      }
    }
    function refreshGridSelection() {
      for (const h in cellEls) cellEls[h].classList.toggle('selected', h === pickedHand);
    }
    refreshGridSelection();
    form.appendChild(grid);

    const goBtn = el('button', { class: 'next-btn', style: 'margin-top: 16px;', onclick: () => {
      pickedScn = SCENARIOS.find(s => s.id === scnSel.value);
      currentCard = { scn: pickedScn, hand: pickedHand };
      renderCard(currentCard);
    } }, 'Show card →');
    form.appendChild(goBtn);

    main.appendChild(form);
  }

  /* ---------- stats view ---------- */
  function renderStats() {
    const main = document.getElementById('main');
    const sr = loadSR();
    const cards = Object.values(sr.cards);
    const total = cards.length;
    const due = cards.filter(c => c.due <= Date.now()).length;
    const reps = cards.reduce((a, c) => a + c.reps, 0);
    const correct = cards.reduce((a, c) => a + c.correct, 0);
    const accuracy = reps ? Math.round(correct / reps * 100) : 0;
    const learned = cards.filter(c => c.reps > 0 && c.interval >= 7).length;

    main.innerHTML = '';
    const grid = el('div', { class: 'stats-grid' },
      el('div', { class: 'stat-card' }, el('div', { class: 'v' }, String(total)), el('div', { class: 'l' }, 'Cards seen')),
      el('div', { class: 'stat-card' }, el('div', { class: 'v' }, String(due)), el('div', { class: 'l' }, 'Due now')),
      el('div', { class: 'stat-card' }, el('div', { class: 'v' }, String(reps)), el('div', { class: 'l' }, 'Total reviews')),
      el('div', { class: 'stat-card' }, el('div', { class: 'v' }, accuracy + '%'), el('div', { class: 'l' }, 'Lifetime accuracy')),
      el('div', { class: 'stat-card' }, el('div', { class: 'v' }, String(learned)), el('div', { class: 'l' }, 'Cards "learned" (≥7d interval)')),
      el('div', { class: 'stat-card' }, el('div', { class: 'v' }, String(SCENARIOS.length)), el('div', { class: 'l' }, 'Scenarios in deck'))
    );
    main.appendChild(grid);

    const resetBtn = el('button', { class: 'reset-btn', onclick: () => {
      if (confirm('Erase all spaced-repetition progress?')) {
        localStorage.removeItem(SR_KEY);
        renderStats();
      }
    } }, 'Reset SR progress');
    main.appendChild(resetBtn);
  }

  /* ---------- mode switching ---------- */
  function setMode(mode) {
    currentMode = mode;
    document.querySelectorAll('.mode-btn').forEach(b => {
      b.classList.toggle('active', b.dataset.mode === mode);
    });
    if (mode === 'study') {
      currentCard = pickDueCard() || pickRandomCard();
      renderCard(currentCard);
    } else if (mode === 'random') {
      currentCard = pickRandomCard();
      renderCard(currentCard);
    } else if (mode === 'pick') {
      renderPickForm();
    } else if (mode === 'stats') {
      renderStats();
    }
  }

  /* ---------- init ---------- */
  document.querySelectorAll('.mode-btn').forEach(b => {
    b.addEventListener('click', () => setMode(b.dataset.mode));
  });
  updateSessionStats();
  setMode('random');
})();
