{
  const still = matchMedia('(prefers-reduced-motion: reduce)').matches;

  // ---------- Hero: a path search around the pixel letters ----------
  const canvas = document.querySelector('.grid');
  if (canvas) {
    const FONT = {
      A: '01110 10001 10001 11111 10001 10001 10001', D: '11110 10001 10001 10001 10001 10001 11110',
      F: '11111 10000 10000 11110 10000 10000 10000', I: '111 010 010 010 010 010 111',
      M: '10001 11011 10101 10101 10001 10001 10001', P: '11110 10001 10001 11110 10000 10000 10000',
      S: '01111 10000 10000 01110 00001 00001 11110', T: '11111 00100 00100 00100 00100 00100 00100',
      U: '10001 10001 10001 10001 10001 10001 01110', ' ': '00 00 00 00 00 00 00'
    };
    const ctx = canvas.getContext('2d'), out = document.querySelector('#stats');
    let cols, rows, size, wall, letter, start, goal, order, parent, path, shown, algo = 'astar', frame = 0, timer = 0, width = 0, visible = true;

    const lineWidth = t => [...t].reduce((n, c) => n + FONT[c].indexOf(' ') + 1, -1);
    const layout = () => {
      width = canvas.clientWidth;
      const small = width < 760 && innerHeight > innerWidth, lines = small ? ['FATIMA', 'SAD', 'SUDIPTA'] : ['FATIMA SAD', 'SUDIPTA'];
      cols = Math.max(...lines.map(lineWidth)) + (small ? 6 : 12);
      rows = lines.length * 9 + (small ? 6 : 7);
      size = width / cols;
      const dpr = Math.min(devicePixelRatio || 1, 2);
      canvas.style.height = size * rows + 'px';
      canvas.width = Math.round(width * dpr); canvas.height = Math.round(size * rows * dpr);
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      letter = new Uint8Array(cols * rows);
      lines.forEach((text, l) => {
        let x = small ? 3 : 6;
        for (const c of text) {
          const g = FONT[c].split(' ');
          g.forEach((r, y) => [...r].forEach((b, i) => { if (b === '1') letter[(l * 9 + (small ? 4 : 4) + y) * cols + x + i] = 1; }));
          x += g[0].length + 1;
        }
      });
      wall = letter.slice();
      // Block the easy ways round, so the path has to go between the letters
      const block = (from, step, want) => {
        const top = x => { let y = from; while (y >= 0 && y < rows && !letter[y * cols + x]) y += step; return y; };
        let x = Math.round(cols * want), y;
        while (x > 0 && Math.abs((y = top(x)) - from) > 6) x--;
        for (let r = from; r !== y; r += step) wall[r * cols + x] = 1;
      };
      block(0, 1, .74); block(rows - 1, -1, .42); block(0, 1, .3);
      for (let r = 0; r < rows - 4; r++) wall[r * cols + cols - (small ? 3 : 4)] = 1;
    };

    const near = i => {
      const x = i % cols, r = [];
      if (x < cols - 1) r.push(i + 1);
      if (i + cols < cols * rows) r.push(i + cols);
      if (x > 0) r.push(i - 1);
      if (i >= cols) r.push(i - cols);
      return r;
    };
    const dist = i => Math.abs(i % cols - goal % cols) + Math.abs((i / cols | 0) - (goal / cols | 0));

    // One loop, three algorithms: only the priority changes
    const search = () => {
      const cost = new Map([[start, 0]]), done = new Set(), open = [start];
      const rank = i => algo === 'greedy' ? dist(i) : algo === 'dijkstra' ? cost.get(i) : cost.get(i) + dist(i);
      parent = new Map(); order = []; path = [];
      while (open.length) {
        let b = 0;
        for (let k = 1; k < open.length; k++) {
          const d = rank(open[k]) - rank(open[b]);
          if (d < 0 || (d === 0 && algo !== 'dijkstra' && dist(open[k]) < dist(open[b]))) b = k;
        }
        const i = open.splice(b, 1)[0];
        done.add(i); order.push(i);
        if (i === goal) break;
        for (const n of near(i)) {
          if (wall[n] || done.has(n)) continue;
          const c = cost.get(i) + 1;
          if (!cost.has(n)) open.push(n); else if (cost.get(n) <= c) continue;
          cost.set(n, c); parent.set(n, i);
        }
      }
      if (done.has(goal)) for (let i = goal; i !== undefined; i = parent.get(i)) path.unshift(i);
    };

    const cell = (i, colour, pad = 0) => {
      const x = i % cols, y = i / cols | 0;
      ctx.fillStyle = colour;
      ctx.fillRect(x * size + pad, y * size + pad, size - pad * 2 + .4, size - pad * 2 + .4);
    };
    const paint = () => {
      ctx.fillStyle = '#fff'; ctx.fillRect(0, 0, width, size * rows);
      const n = Math.min(shown, order.length);
      for (let k = 0; k < n; k++) {
        const t = k / order.length;
        cell(order[k], n - k < 14 && n < order.length ? '#2340ff' : `rgb(${230 - 75 * t},${234 - 64 * t},255)`);
      }
      ctx.strokeStyle = 'rgba(20,22,31,.09)'; ctx.lineWidth = 1; ctx.beginPath();
      for (let x = 1; x < cols; x++) { ctx.moveTo(x * size, 0); ctx.lineTo(x * size, rows * size); }
      for (let y = 1; y < rows; y++) { ctx.moveTo(0, y * size); ctx.lineTo(width, y * size); }
      ctx.stroke();
      for (let i = 0; i < wall.length; i++) if (wall[i]) cell(i, letter[i] ? '#14161f' : '#767c93');
      const p = Math.max(0, Math.min(shown - order.length, path.length));
      for (let k = 0; k < p; k++) cell(path[k], '#ff5a1f');
      cell(start, '#2340ff', -size * .15); cell(goal, '#ff5a1f', -size * .15); cell(goal, '#fff', size * .28);
    };
    const report = () => {
      out.textContent = path.length
        ? `${order.length} cells visited, path of ${path.length - 1} steps`
        : `${order.length} cells visited, no way through`;
    };
    const tick = () => {
      shown += shown < order.length ? Math.max(3, order.length / 210) : 1.5;
      paint();
      if (shown < order.length + path.length) frame = requestAnimationFrame(tick);
      else { report(); timer = setTimeout(() => { place(); run(); }, 4200); }
    };
    const run = () => {
      cancelAnimationFrame(frame); clearTimeout(timer);
      search();
      if (still) { shown = Infinity; paint(); report(); return; }
      shown = 0; out.textContent = 'Searching…';
      if (visible) frame = requestAnimationFrame(tick); else paint();
    };
    // Start on the left edge, goal on the right, at new heights each round
    const place = first => {
      const pick = x => { let i; do i = (1 + Math.random() * (rows - 2) | 0) * cols + x; while (wall[i]); return i; };
      start = first ? (rows - 3) * cols + 1 : pick(1);
      goal = first ? 2 * cols + cols - 2 : pick(cols - 2);
      if (wall[start]) wall[start] = 0;
      if (wall[goal]) wall[goal] = 0;
    };

    // Draw or erase walls
    let pen = null, last = -1, before = null;
    const at = e => {
      const r = canvas.getBoundingClientRect();
      const x = Math.floor((e.clientX - r.left) / size), y = Math.floor((e.clientY - r.top) / size);
      return x < 0 || y < 0 || x >= cols || y >= rows ? -1 : y * cols + x;
    };
    const mark = i => {
      if (i < 0 || i === start || i === goal || letter[i] || i === last) return;
      last = i; wall[i] = pen;
      cancelAnimationFrame(frame); clearTimeout(timer);
      paint();
    };
    canvas.addEventListener('pointerdown', e => {
      const i = at(e);
      if (i < 0) return;
      pen = wall[i] ? 0 : 1; last = -1; before = wall.slice();
      canvas.setPointerCapture(e.pointerId);
      mark(i);
    });
    canvas.addEventListener('pointermove', e => { if (pen !== null) mark(at(e)); });
    const lift = () => { if (pen !== null) { pen = null; run(); } };
    canvas.addEventListener('pointerup', lift);
    // The finger was scrolling the page, not drawing: undo what it touched
    canvas.addEventListener('pointercancel', () => { if (pen !== null) { wall = before; lift(); } });

    document.querySelector('#algos').addEventListener('click', e => {
      const b = e.target.closest('button');
      if (!b) return;
      algo = b.dataset.algo;
      for (const x of b.parentElement.children) x.setAttribute('aria-pressed', x === b);
      run();
    });
    document.querySelector('#clear').addEventListener('click', () => { wall = letter.slice(); run(); });
    const resize = new ResizeObserver(() => {
      if (canvas.clientWidth !== width) { layout(); place(true); run(); }
    });
    resize.observe(canvas);
    const onscreen = new IntersectionObserver(([e]) => {
      const was = visible; visible = e.isIntersecting;
      if (still || was === visible || !order) return;
      if (visible) run(); else { cancelAnimationFrame(frame); clearTimeout(timer); }
    });
    onscreen.observe(canvas);
  }

  // ---------- Photo sharpens from big pixels, like an image loading ----------
  const photo = document.querySelector('.photo img');
  if (photo && !still) {
    const cover = document.createElement('canvas');
    const steps = [6, 10, 16, 28, 50, 90];
    const draw = n => {
      cover.width = cover.height = n;
      cover.getContext('2d').drawImage(photo, 0, 0, n, n);
    };
    const start = new IntersectionObserver(([e]) => {
      if (!e.isIntersecting) return;
      start.disconnect();
      steps.forEach((n, i) => setTimeout(() => draw(n), 350 + i * 170));
      setTimeout(() => cover.remove(), 350 + steps.length * 170);
    }, { threshold: .4 });
    photo.decode().then(() => { draw(steps[0]); photo.after(cover); start.observe(photo); }, () => {});
  }

  // ---------- Pixel icons on project cards (# blue, o orange) ----------
  const ICONS = {
    wave: '.......... ..##...... .#..#..... #....#...# ......#.#. .......#.. ..oo...... .o..o....o o....o..o. ......oo..',
    eye: '.......... ..######.. .#......#. #...oo...# #..oooo..# #..oooo..# #...oo...# .#......#. ..######.. ..........',
    code: '..##..##.. .#......#. .#......#. .#..oo..#. #...oo...# #...oo...# .#..oo..#. .#......#. .#......#. ..##..##..',
    chip: '..#.##.#.. .######### ##......## .#.oooo.#. ##.o..o.## ##.o..o.## .#.oooo.#. ##......## .########. ..#.##.#..',
    ticket: '.......... ########## #.....o..# #.###.o..# ......o... ......o... #.###.o..# #.....o..# ########## ..........',
    route: 'o...#..... o...#..... o.###..##. o.......#. oooo....#. ...o.####. .#.o...... .#.ooooooo .#####...o .........o',
    trophy: '.########. ##oooooo## #.oooooo.# ##oooooo## .#oooooo#. ..#oooo#.. ....##.... ....##.... ..######.. ..######..',
    book: '.......... ####..#### #...##...# #.o.##.o.# #...##...# #.o.##.o.# #...##...# ####..#### ....##.... ..........',
    gate: '.......... ..#####... oo#....#.. ..#.....#. ..#.....#o ..#.....#o ..#.....#. oo#....#.. ..#####... ..........',
    terminal: '.......... ########## #........# #.o......# #..o.....# #...o....# #..o.....# #.o..ooo.# ########## ..........',
    bolt: '.....ooo.. ....ooo... ...ooo.... ..ooo..... .ooooooo.. ....ooo... ...ooo.... ..ooo..... .oo....... .o........'
  };
  // Term numbers such as 3-1: two digits with a dash, underlined
  const DIGITS = {
    1: '.#. ##. .#. .#. ###', 2: '### ..# ### #.. ###', 3: '### ..# ### ..# ###', 4: '#.# #.# ### ..# ..#', 5: '### #.. ### ..# ###'
  };
  const term = name => {
    const [a, b] = name.split('-').map(d => (DIGITS[d] || DIGITS[1]).split(' '));
    return ['..........', ...a.map((r, y) => `${r}.${y === 2 ? 'oo' : '..'}.${b[y]}`), '..........', 'oooooooooo', '..........', '..........'].join(' ');
  };
  document.querySelectorAll('[data-icon]').forEach(card => {
    let cells = '', n = 0;
    const icon = card.dataset.icon;
    (/^\d-\d$/.test(icon) ? term(icon) : ICONS[icon] || ICONS.book).split(' ').forEach((row, y) => [...row].forEach((c, x) => {
      if (c !== '.') cells += `<rect${c === 'o' ? ' class="p"' : ''} style="--n:${n++}" x="${x}" y="${y}" width=".92" height=".92"/>`;
    }));
    card.insertAdjacentHTML('afterbegin', `<svg class="pix" viewBox="0 0 10 10" aria-hidden="true">${cells}</svg>`);
  });

  // ---------- Sections and rows ease in as they are reached ----------
  if (!still) {
    document.documentElement.classList.add('js');
    const seen = new IntersectionObserver(entries => {
      let n = 0;
      for (const e of entries) if (e.isIntersecting) {
        const el = e.target, wait = Math.min(n++, 8) * 60;
        seen.unobserve(el);
        setTimeout(() => el.classList.add('in'), wait);
        setTimeout(() => el.classList.remove('show', 'in'), wait + 600);
      }
    }, { rootMargin: '0px 0px -6% 0px' });
    document.querySelectorAll('section:not(.hero, .title) :is(h2, .list li, .articles li, .path li, .split > div > p, .skills > div, .work article, .feature > *), footer .wrap > *')
      .forEach(el => { if (!el.parentElement.closest('.show')) { el.classList.add('show'); seen.observe(el); } });
  }

  // ---------- Project filter: cards glide to their new places ----------
  const filters = document.querySelector('.filters');
  if (filters) {
    filters.hidden = false;
    const cards = [...document.querySelectorAll('.work article')];
    cards.forEach((c, i) => { c.style.viewTransitionName = 'card' + i; });
    const choose = (b, animate) => {
      const apply = () => {
        for (const x of filters.children) x.setAttribute('aria-pressed', x === b);
        for (const c of cards) {
          c.classList.remove('show', 'in');
          c.hidden = !!b.dataset.show && c.dataset.kind !== b.dataset.show;
        }
      };
      if (animate && document.startViewTransition && !still) document.startViewTransition(apply); else apply();
    };
    filters.addEventListener('click', e => { const b = e.target.closest('button'); if (b) choose(b, true); });
    // Links to projects.html#academic open with that filter on
    const wanted = location.hash.length > 1 && filters.querySelector(`[data-show="${CSS.escape(location.hash.slice(1))}"]`);
    if (wanted) { choose(wanted); filters.scrollIntoView(); }
  }

  // ---------- Keepr screenshots take turns ----------
  const shots = [...document.querySelectorAll('.shots img')];
  if (shots.length && !still) {
    let k = 0;
    setInterval(() => {
      if (document.hidden || shots[0].parentElement.matches(':hover')) return;
      k = (k + 1) % shots.length;
      shots.forEach((s, i) => { s.style.opacity = i === k ? 1 : 0; });
    }, 3500);
  }
}
