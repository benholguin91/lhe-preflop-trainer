/* 6-max Limit Hold'em Preflop Trainer */
(() => {
  const RANKS = ['A','K','Q','J','T','9','8','7','6','5','4','3','2'];
  const SCENARIOS = window.RANGES_DATA.scenarios;
  const SR_KEY = 'lhe_pf_trainer_v1';

  /* ---------- scenario semantics ---------- */
  // Map sheet name to friendly position
  const POS = {
    'LJ':  'LJ (UTG, first to act)',
    'HJ':  'HJ (MP)',
    'CO':  'CO',
    'BU':  'BTN',
    'SB':  'SB',
    'BB':  'BB',
    'HU':  'Heads-Up',
    '3H BTN': 'BTN (3-handed)',
    '3H SB':  'SB (3-handed)',
    '3H BB':  'BB (3-handed)',
  };

  // Given (sheet, label), return prose description + action set
  // Action set determines whether the "passive" choice is fold or check.
  function describe(scn) {
    const sheet = scn.sheet, label = scn.label;
    const lab = label.toLowerCase();
    let prose = '';
    let passiveAction = 'fold'; // default — most preflop spots
    let position = POS[sheet] || sheet;

    if (sheet === 'HU') {
      if (lab.includes('sb open')) {
        position = 'SB (Heads-Up)';
        prose = 'Heads-up. You\'re in the SB. Action is on you.';
      } else if (lab.includes('sb facing 3')) {
        position = 'SB (Heads-Up)';
        prose = 'Heads-up. You opened from the SB. BB 3-bet you. Action?';
      } else if (lab.includes('bb defend')) {
        position = 'BB (Heads-Up)';
        prose = 'Heads-up. SB opened (raised). You\'re in the BB. Action?';
      } else if (lab.includes('bb facing limp')) {
        position = 'BB (Heads-Up)';
        prose = 'Heads-up. SB limped (completed). You\'re in the BB. Action?';
        passiveAction = 'check';
      }
    } else if (sheet.startsWith('3H')) {
      prose = label.replace(/\(3 handed\)/i, '').replace(/\s+/g, ' ').trim();
    } else if (lab.startsWith('open ')) {
      prose = `Folded to you in the ${sheet}. Action?`;
    } else if (lab.startsWith('vs.') || lab.startsWith('vs ')) {
      const m = label.match(/Vs\.?\s+(\w+)\s+(\w+)/i);
      if (m) prose = `${m[1]} ${m[2].toLowerCase()}ed. You're in the ${sheet}. Action?`;
      else prose = label;
    } else if (lab.startsWith('3!')) {
      const m = label.match(/3!\s+vs\.?\s+(\w+)\s+open/i);
      if (m) prose = `${m[1]} opened. You're in the ${sheet}. (3-bet study chart.) Action?`;
      else prose = label;
    } else if (lab.startsWith('4!')) {
      prose = `${label} — you're in the ${sheet}. Action?`;
    } else if (lab.startsWith('hu vs')) {
      const m = label.match(/HU vs\.\s*(.+?)\s*3!/i);
      const who = m ? m[1].trim() : 'opponent';
      prose = `You opened from ${sheet}. ${who} 3-bet you (everyone else folded). Action?`;
    } else if (lab.startsWith('facing')) {
      // Multi-way cold-call spots
      prose = `You opened from ${sheet}. ${label}. Action?`;
    } else {
      prose = label;
    }
    return { prose, passiveAction, position };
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

  // Render a hand into two suited cards
  function handToCards(hand) {
    const r1 = hand[0], r2 = hand[1];
    const suit = hand[2];
    if (!suit) return [{rank: r1, suit: '♠'}, {rank: r2, suit: '♥'}]; // pair
    if (suit === 's') return [{rank: r1, suit: '♠'}, {rank: r2, suit: '♠'}];
    return [{rank: r1, suit: '♠'}, {rank: r2, suit: '♥'}]; // offsuit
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
  function pickRandomCard(allowFoldCards = true) {
    // Bias to non-fold cards by sampling many candidates and preferring in-range hands.
    for (let tries = 0; tries < 30; tries++) {
      const scn = SCENARIOS[Math.floor(Math.random() * SCENARIOS.length)];
      const hand = ALL_HANDS[Math.floor(Math.random() * 169)];
      const r = scn.ranges[hand];
      if (!r) continue;
      const inRange = r.raise + r.call > 0.2;
      if (inRange || allowFoldCards) return { scn, hand };
    }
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

    // Action buttons — three options always
    const actLabels = {
      raise: 'Raise',
      call: 'Call' + (desc.prose.toLowerCase().includes('folded to you') ? ' (limp)' : ''),
      fold: 'Fold',
      check: 'Check',
    };
    const actSet = ['raise', 'call', actions.passive];
    const btnRow = el('div', { class: 'action-buttons' });
    for (const a of actSet) {
      btnRow.appendChild(el('button', {
        class: 'act-btn',
        onclick: () => handleAnswer(a),
      }, actLabels[a]));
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
    for (const sh of sheets) sheetSel.appendChild(el('option', { value: sh }, POS[sh] || sh));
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
