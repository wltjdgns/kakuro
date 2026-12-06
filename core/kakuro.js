(function (root) {
  // 판 크기는 단서 줄(맨 윗줄)과 단서 칸(맨 왼쪽 칸)을 넣은 [가로, 세로].
  const SIZES = [1, 2, 3, 4];
  const DIMS = { 1: [7, 7], 2: [8, 9], 3: [9, 11], 4: [10, 12] };
  const LEVELS = [1, 2, 3, 4, 5];
  const LEVEL_LABELS = { 1: '아주 쉬움', 2: '쉬움', 3: '보통', 4: '어려움', 5: '아주 어려움' };

  // 단계 정의
  // maxRun: 크기 단계별 가장 긴 줄, tier: 풀이에 쓰는 가장 어려운 기법(1 마지막 칸, 2 가로·세로 교차, 3 조합 걸러내기),
  // bias: 숫자를 양 끝(1·2·8·9)으로 몰아 조합이 하나뿐인 합을 늘리는 정도, climb: 논리로 풀리게 숫자를 고쳐 보는 횟수(흰 칸 수 배),
  // givens: 그래도 막힐 때 채워 줄 수 있는 숫자 비율 상한, extra: 처음부터 더 채워 두는 비율,
  // fit: 조합 걸러내기 횟수 / 흰 칸 수의 범위 [하한, 상한)
  const LEVEL_RULES = {
    1: { maxRun: [3, 4, 4, 4], tier: 2, bias: 1.2, climb: 4, givens: 0.3, extra: 0.12, fit: [0, 0.001] },
    2: { maxRun: [4, 4, 4, 4], tier: 2, bias: 0.6, climb: 10, givens: 0.15, extra: 0, fit: [0, 0.001] },
    3: { maxRun: [5, 5, 5, 5], tier: 3, bias: 0.2, climb: 15, givens: 0, extra: 0, fit: [0.001, 0.18] },
    4: { maxRun: [6, 6, 6, 6], tier: 3, bias: 0, climb: 15, givens: 0, extra: 0, fit: [0.18, 0.33] },
    5: { maxRun: [7, 7, 7, 7], tier: 3, bias: 0, climb: 15, givens: 0, extra: 0, fit: [0.33, Infinity] },
  };

  const bit = d => 1 << (d - 1);
  const POP = new Int8Array(512), MSUM = new Int8Array(512);
  for (let m = 1; m < 512; m++) { POP[m] = POP[m >> 1] + (m & 1); MSUM[m] = MSUM[m & (m - 1)] + 32 - Math.clz32(m & -m); }
  const single = m => m && !(m & (m - 1));
  const digitOf = m => 32 - Math.clz32(m);
  const digitsOf = m => { const out = []; for (let d = 1; d <= 9; d++) if (m & bit(d)) out.push(d); return out; };

  // COMBOS[길이][합] = 그 줄에 들어갈 수 있는 숫자 묶음(비트마스크) 목록
  const COMBOS = Array.from({ length: 10 }, () => Array.from({ length: 46 }, () => []));
  for (let m = 1; m < 512; m++) COMBOS[POP[m]][MSUM[m]].push(m);
  const combos = (len, sum) => (len >= 1 && len <= 9 && sum >= 0 && sum <= 45 ? COMBOS[len][sum] : []);

  function shuffle(a, rng) {
    for (let i = a.length - 1; i > 0; i--) {
      const j = Math.floor(rng() * (i + 1));
      [a[i], a[j]] = [a[j], a[i]];
    }
    return a;
  }

  // 검은 칸 배치에서 줄 목록을 만든다. 가로 줄(머리 칸 순서)을 먼저, 세로 줄을 뒤에 둔다.
  function structure(w, h, black) {
    const N = w * h, runs = [], cellRuns = new Int16Array(2 * N).fill(-1);
    for (const dir of ['a', 'd']) {
      const step = dir === 'a' ? 1 : w;
      for (let i = 0; i < N; i++) {
        if (!black[i]) continue;
        const cells = [];
        for (let j = i + step; (dir === 'a' ? j % w !== 0 : j < N) && !black[j]; j += step) cells.push(j);
        if (!cells.length) continue;
        for (const c of cells) cellRuns[2 * c + (dir === 'a' ? 0 : 1)] = runs.length;
        runs.push({ dir, head: i, cells });
      }
    }
    return { w, h, N, black, runs, cellRuns };
  }

  // 퍼즐: { w, h, grid, sums } — grid는 칸마다 한 글자('#' 검은 칸, '0' 빈칸, '1'~'9' 처음부터 채워진 숫자),
  // sums는 structure의 줄 순서대로 쉼표로 이은 합. 잘못된 판이면 null.
  function parse(p) {
    if (!p || !Number.isInteger(p.w) || !Number.isInteger(p.h) || p.w < 3 || p.h < 3 || p.w > 16 || p.h > 16) return null;
    if (typeof p.grid !== 'string' || p.grid.length !== p.w * p.h || !/^[#0-9]+$/.test(p.grid)) return null;
    if (typeof p.sums !== 'string' || !/^\d{1,2}(,\d{1,2})*$/.test(p.sums)) return null;
    const black = Uint8Array.from(p.grid, ch => (ch === '#' ? 1 : 0));
    for (let i = 0; i < p.w * p.h; i++) if ((i < p.w || i % p.w === 0) && !black[i]) return null;
    const S = structure(p.w, p.h, black);
    const sums = p.sums.split(',').map(Number);
    if (sums.length !== S.runs.length) return null;
    for (let r = 0; r < S.runs.length; r++) {
      const len = S.runs[r].cells.length;
      if (len < 2 || len > 9 || !combos(len, sums[r]).length) return null;
    }
    const given = Int8Array.from(p.grid, ch => (ch === '#' ? 0 : +ch));
    return { ...S, sums, given };
  }

  // 규칙 검사: 줄마다 { over, dup, wrongFull, done }. values는 칸마다 숫자(0은 빈칸).
  function runStatus(P, values) {
    return P.runs.map((run, r) => {
      let seen = 0, dup = false, total = 0, filled = 0;
      for (const c of run.cells) {
        const v = values[c];
        if (!v) continue;
        filled++; total += v;
        if (seen & bit(v)) dup = true;
        seen |= bit(v);
      }
      const full = filled === run.cells.length;
      return { over: total > P.sums[r] || (!full && total >= P.sums[r]), dup, wrongFull: full && total !== P.sums[r], done: full && !dup && total === P.sums[r] };
    });
  }

  // 겹친 숫자가 있는 칸(같은 줄에 같은 숫자가 둘 이상)
  function duplicateCells(P, values) {
    const out = new Set();
    for (const run of P.runs) {
      const at = {};
      for (const c of run.cells) if (values[c]) (at[values[c]] = at[values[c]] || []).push(c);
      for (const list of Object.values(at)) if (list.length > 1) list.forEach(c => out.add(c));
    }
    return out;
  }

  const isSolved = (P, values) => P.runs.every((run, r) => {
    let seen = 0, total = 0;
    for (const c of run.cells) {
      const v = values[c];
      if (!v || seen & bit(v)) return false;
      seen |= bit(v); total += v;
    }
    return total === P.sums[r];
  });

  // 고른 칸이 지나는 줄의 조합. 이미 넣은 (겹치지 않는) 숫자를 모두 담은 조합만 남긴다.
  function runCombos(P, r, values) {
    const run = P.runs[r];
    let placed = 0;
    for (const c of run.cells) if (values[c]) placed |= bit(values[c]);
    return combos(run.cells.length, P.sums[r]).filter(m => (m & placed) === placed);
  }

  // 줄 하나의 후보를 "실제로 채울 수 있는 배치"로 줄인다(FIT_IN → FIT_OUT). 칸 순서대로 쓴 숫자 집합을
  // 앞으로 훑어 닿는 집합을 모으고, 뒤에서 합이 맞는 집합만 거슬러 올라오며 쓰인 숫자를 남긴다. 못 채우면 false.
  const FIT_IN = new Int16Array(9), FIT_OUT = new Int16Array(9);
  const LAYER = Array.from({ length: 10 }, () => new Int16Array(512)), LAYER_N = new Int16Array(10);
  const MARK = new Int32Array(512);
  let stamp = 0;
  function fitCands(n, sum) {
    LAYER[0][0] = 0; LAYER_N[0] = 1;
    for (let k = 0; k < n; k++) {
      const s = ++stamp, from = LAYER[k], to = LAYER[k + 1];
      let t = 0;
      for (let q = 0; q < LAYER_N[k]; q++) {
        const m = from[q];
        for (let c = FIT_IN[k] & ~m; c; c &= c - 1) {
          const nm = m | (c & -c);
          if (MARK[nm] !== s) { MARK[nm] = s; to[t++] = nm; }
        }
      }
      LAYER_N[k + 1] = t;
    }
    let ok = ++stamp;
    for (let q = 0; q < LAYER_N[n]; q++) if (MSUM[LAYER[n][q]] === sum) MARK[LAYER[n][q]] = ok;
    for (let k = n - 1; k >= 0; k--) {
      const s = ++stamp, from = LAYER[k];
      let out = 0;
      for (let q = 0; q < LAYER_N[k]; q++) {
        const m = from[q];
        for (let c = FIT_IN[k] & ~m; c; c &= c - 1) {
          const b = c & -c;
          if (MARK[m | b] === ok) { out |= b; MARK[m] = s; }
        }
      }
      if (!out) return false;
      FIT_OUT[k] = out;
      ok = s;
    }
    return true;
  }

  // 사람이 쓰는 기법으로 풀기. 매번 가장 쉬운 기법을 한 번 쓴다.
  //  1 last  : 한 칸만 빈 줄은 합에서 나머지를 뺀다
  //  2 cross : 가로 줄과 세로 줄에 들어갈 수 있는 숫자(넣은 숫자를 담은 조합들의 합집합)를 겹쳐 한 숫자만 남은 칸
  //  3 fit   : 칸마다 남은 후보로 줄을 실제로 채울 수 있는 조합·배치만 남긴다(여러 줄을 오가며 후보를 줄여 감)
  // opts.tier: 쓸 수 있는 가장 어려운 기법, opts.solution + opts.maxGivens: 막히면 후보가 가장 많은 칸을 답으로 채운다.
  // opts.count: 매 단계 1·2 기법으로 바로 놓을 수 있는 칸 수를 센다(측정용).
  function solveLogic(P, opts = {}) {
    const { tier = 3, solution = null, maxGivens = 0, rng = Math.random, count = false } = opts;
    const { runs, cellRuns, sums, N } = P;
    const val = new Int8Array(N), cand = new Int16Array(N);
    const steps = { last: 0, cross: 0, fit: 0 };
    const added = [];
    let left = 0, broken = false, options = 0, looks = 0;
    for (let i = 0; i < N; i++) if (!P.black[i]) { cand[i] = 511; left++; }
    // 후보가 바뀐 칸의 줄만 조합 걸러내기를 다시 해 본다(바뀐 게 없는 줄은 다시 해도 그대로다).
    const dirty = new Uint8Array(runs.length).fill(1);
    const setCand = (i, m) => {
      if (cand[i] === m) return;
      cand[i] = m;
      dirty[cellRuns[2 * i]] = dirty[cellRuns[2 * i + 1]] = 1;
      if (!m) broken = true;
    };

    const place = (i, d) => {
      if (val[i] || !(cand[i] & bit(d))) { broken = true; return; }
      val[i] = d; setCand(i, bit(d)); left--;
      for (let k = 0; k < 2; k++) for (const j of runs[cellRuns[2 * i + k]].cells) if (j !== i && !val[j]) setCand(j, cand[j] & ~bit(d));
    };
    for (let i = 0; i < N; i++) if (P.given[i]) place(i, P.given[i]);

    const placedOf = r => { let m = 0, s = 0, e = 0, at = -1; for (const c of runs[r].cells) { if (val[c]) { m |= bit(val[c]); s += val[c]; } else { e++; at = c; } } return { m, s, e, at }; };

    const last = () => {
      for (let r = 0; r < runs.length; r++) {
        const { s, e, at } = placedOf(r);
        if (e !== 1) continue;
        const d = sums[r] - s;
        if (d < 1 || d > 9) { broken = true; return 0; }
        place(at, d);
        return 1;
      }
      return 0;
    };
    const unions = () => runs.map((run, r) => {
      const { m } = placedOf(r);
      let u = 0;
      for (const c of combos(run.cells.length, sums[r])) if ((c & m) === m) u |= c;
      if (!u) broken = true;
      return u & ~m;
    });
    const cross = () => {
      const U = unions();
      for (let i = 0; i < N; i++) {
        if (P.black[i] || val[i]) continue;
        const m = cand[i] & U[cellRuns[2 * i]] & U[cellRuns[2 * i + 1]];
        if (!m) { broken = true; return 0; }
        setCand(i, m);
        if (single(m)) { place(i, digitOf(m)); return 1; }
      }
      return 0;
    };
    const fitRun = r => {
      const cells = runs[r].cells, n = cells.length;
      dirty[r] = 0;
      for (let k = 0; k < n; k++) FIT_IN[k] = cand[cells[k]];
      if (!fitCands(n, sums[r])) { broken = true; return false; }
      let changed = false;
      for (let k = 0; k < n; k++) if (FIT_OUT[k] !== cand[cells[k]]) { setCand(cells[k], FIT_OUT[k]); changed = true; }
      if (changed) for (const i of cells) if (!val[i] && single(cand[i])) place(i, digitOf(cand[i]));
      return changed;
    };
    const fit = () => {
      for (let r = 0; r < runs.length; r++) if (dirty[r] && fitRun(r)) return 1;
      return 0;
    };
    const placeable = () => {
      const U = unions();
      let k = 0;
      for (let r = 0; r < runs.length; r++) if (placedOf(r).e === 1) k++;
      for (let i = 0; i < N; i++) if (!P.black[i] && !val[i] && single(cand[i] & U[cellRuns[2 * i]] & U[cellRuns[2 * i + 1]])) k++;
      return k;
    };
    const techniques = [['last', last, 1], ['cross', cross, 2], ['fit', fit, 3]].filter(t => t[2] <= tier);

    while (left > 0) {
      if (broken) return null;
      if (count) { options += placeable(); looks++; }
      const used = techniques.find(([, apply]) => apply() > 0);
      if (used) { steps[used[0]]++; continue; }
      if (broken) return null;
      if (!solution || added.length >= maxGivens) return { solved: false, values: val, cand, steps, added };
      // 막혔다: 후보가 가장 많은 빈칸 하나를 답으로 채운다.
      let best = [], most = 0;
      for (let i = 0; i < N; i++) {
        if (P.black[i] || val[i]) continue;
        const k = POP[cand[i]];
        if (k > most) { most = k; best = [i]; } else if (k === most) best.push(i);
      }
      const i = best[Math.floor(rng() * best.length)];
      added.push(i);
      place(i, solution[i]);
    }
    if (broken || !isSolved(P, val)) return null;
    return { solved: true, values: val, steps, added, options: looks ? options / looks : 0 };
  }

  // 답 개수 세기(논리 풀이와 따로): 줄마다 쓴 숫자와 합의 범위만 보며 되추적한다. limit에서 멈춘다.
  function countSolutions(p, limit = 2) {
    const P = p && p.runs ? p : parse(p);
    if (!P) return 0;
    const { runs, cellRuns, sums, N } = P;
    const val = new Int8Array(N), used = new Int16Array(runs.length), total = new Int8Array(runs.length), empty = new Int8Array(runs.length);
    const cells = [];
    for (let i = 0; i < N; i++) if (!P.black[i]) cells.push(i);
    for (const r of runs.keys()) empty[r] = runs[r].cells.length;
    const set = (i, d) => { val[i] = d; for (let k = 0; k < 2; k++) { const r = cellRuns[2 * i + k]; used[r] |= bit(d); total[r] += d; empty[r]--; } };
    const unset = i => { const d = val[i]; val[i] = 0; for (let k = 0; k < 2; k++) { const r = cellRuns[2 * i + k]; used[r] &= ~bit(d); total[r] -= d; empty[r]++; } };
    // 남은 빈칸 k개를 안 쓴 숫자로 채워 rest를 만들 수 있나
    const reachable = (r, rest, k) => {
      if (k === 0) return rest === 0;
      let lo = 0, hi = 0, a = 0, b = 0;
      for (let d = 1; d <= 9 && a < k; d++) if (!(used[r] & bit(d))) { lo += d; a++; }
      for (let d = 9; d >= 1 && b < k; d--) if (!(used[r] & bit(d))) { hi += d; b++; }
      return a === k && lo <= rest && rest <= hi;
    };
    for (let i = 0; i < N; i++) if (P.given[i]) {
      const a = cellRuns[2 * i], d = cellRuns[2 * i + 1];
      if ((used[a] | used[d]) & bit(P.given[i])) return 0;
      set(i, P.given[i]);
    }
    for (const r of runs.keys()) if (!reachable(r, sums[r] - total[r], empty[r])) return 0;
    let found = 0;
    const go = () => {
      let best = -1, bestMask = 0, bestN = 10;
      for (const i of cells) {
        if (val[i]) continue;
        let m = 511 & ~used[cellRuns[2 * i]] & ~used[cellRuns[2 * i + 1]], k = 0;
        for (let c = m; c; c &= c - 1) {
          const d = digitOf(c & -c);
          let ok = true;
          for (let q = 0; q < 2 && ok; q++) { const r = cellRuns[2 * i + q]; used[r] |= bit(d); ok = reachable(r, sums[r] - total[r] - d, empty[r] - 1); used[r] &= ~bit(d); }
          if (ok) k++; else m &= ~bit(d);
        }
        if (k < bestN) { best = i; bestMask = m; bestN = k; if (k <= 1) break; }
      }
      if (best < 0) { found++; return; }
      for (let c = bestMask; c && found < limit; c &= c - 1) {
        set(best, digitOf(c & -c));
        go();
        unset(best);
      }
    };
    go();
    return found;
  }

  // 검은 칸 배치: 맨 윗줄·맨 왼쪽 칸은 검고, 안쪽은 180도 돌려도 같은 모양.
  // 흰 칸은 가로·세로 모두 2칸 이상 maxRun 칸 이하의 줄에 들고, 흰 칸끼리 모두 이어진다.
  function makeLayout(w, h, maxRun, rng) {
    const N = w * h;
    const lines = [];
    for (let r = 1; r < h; r++) lines.push(Array.from({ length: w - 1 }, (_, k) => r * w + k + 1));
    for (let c = 1; c < w; c++) lines.push(Array.from({ length: h - 1 }, (_, k) => (k + 1) * w + c));
    const pair = i => (h - Math.floor(i / w)) * w + (w - (i % w));
    for (let tries = 1; ; tries++) {
      if (tries % 3000 === 0) maxRun++;   // 혹시 맞는 배치를 못 찾으면 줄 길이 제한을 늦춘다
      const black = new Uint8Array(N);
      for (let i = 0; i < N; i++) if (i < w || i % w === 0) black[i] = 1;
      const setBlack = i => { black[i] = 1; black[pair(i)] = 1; };
      const density = 0.06 + 0.1 * rng();
      for (let i = 0; i < N; i++) if (!black[i] && i <= pair(i) && rng() < density) setBlack(i);
      // 칸 i를 검게 하면 step 방향으로 생기는 양쪽 흰 줄 길이
      const sides = (i, step) => {
        let a = 0, b = 0;
        for (let j = i - step; !black[j]; j -= step) a++;
        for (let j = i + step; j < N && !black[j]; j += step) b++;
        return [a, b];
      };
      // 검게 할 칸의 나쁨: 한 칸짜리 줄이 생기면 크게, 아직 긴 줄이 남으면 조금
      const harm = i => {
        let cost = 0;
        for (const step of [1, w]) for (const k of sides(i, step)) cost += k === 1 ? 2 : k > maxRun ? 0.5 : 0;
        return cost;
      };
      let stable = false;
      for (let iter = 0; iter < 60 && !stable; iter++) {
        stable = true;
        for (const line of shuffle(lines.slice(), rng)) {
          let seg = [];
          for (const i of [...line, -1]) {
            if (i >= 0 && !black[i]) { seg.push(i); continue; }
            if (seg.length === 1) { setBlack(seg[0]); stable = false; }
            else if (seg.length > maxRun) {
              let best = [], least = Infinity;
              for (const j of seg) {
                const cost = harm(j) + harm(pair(j)) + rng() * 0.5;
                if (cost < least) { least = cost; best = j; }
              }
              setBlack(best); stable = false;
            }
            seg = [];
          }
        }
      }
      if (!stable) continue;
      const white = [];
      for (let i = 0; i < N; i++) if (!black[i]) white.push(i);
      const inner = (w - 1) * (h - 1);
      if (white.length < (maxRun <= 3 ? 0.42 : 0.5) * inner || white.length > 0.8 * inner) continue;
      const seen = new Uint8Array(N), stack = [white[0]];
      seen[white[0]] = 1;
      let reached = 1;
      while (stack.length) {
        const i = stack.pop();
        for (const j of [i - 1, i + 1, i - w, i + w]) if (j >= 0 && j < N && !black[j] && !seen[j]) { seen[j] = 1; reached++; stack.push(j); }
      }
      if (reached === white.length) return black;
    }
  }

  // 줄마다 겹치지 않게 숫자를 채운다. bias > 0 이면 줄마다 작은 쪽·큰 쪽을 정해 그쪽 숫자를 먼저 써 본다.
  function fillDigits(S, rng, bias) {
    const { runs, cellRuns, N } = S;
    const pol = runs.map(() => (rng() < 0.5 ? -1 : 1));
    const val = new Int8Array(N), used = new Int16Array(runs.length);
    const cells = [];
    for (let i = 0; i < N; i++) if (!S.black[i]) cells.push(i);
    const order = i => {
      const p = (pol[cellRuns[2 * i]] + pol[cellRuns[2 * i + 1]]) / 2;
      return [1, 2, 3, 4, 5, 6, 7, 8, 9].map(d => [d, rng() + bias * p * (d - 5) / 4]).sort((a, b) => b[1] - a[1]).map(x => x[0]);
    };
    let budget = 20000;
    const go = () => {
      if (--budget < 0) return false;
      let best = -1, bestMask = 0, bestN = 10;
      for (const i of cells) {
        if (val[i]) continue;
        const m = 511 & ~used[cellRuns[2 * i]] & ~used[cellRuns[2 * i + 1]];
        if (POP[m] < bestN) { best = i; bestMask = m; bestN = POP[m]; if (bestN <= 1) break; }
      }
      if (best < 0) return true;
      for (const d of order(best)) {
        if (!(bestMask & bit(d))) continue;
        val[best] = d;
        for (let k = 0; k < 2; k++) used[cellRuns[2 * best + k]] |= bit(d);
        if (go()) return true;
        val[best] = 0;
        for (let k = 0; k < 2; k++) used[cellRuns[2 * best + k]] &= ~bit(d);
      }
      return false;
    };
    return go() ? val : null;
  }

  function check(size, level) {
    if (!SIZES.includes(size) || !LEVELS.includes(level)) throw new Error('bad size/level: ' + size + '/' + level);
  }

  const sumsOf = (S, sol) => S.runs.map(run => run.cells.reduce((s, c) => s + sol[c], 0));

  // 무작위로 채운 답은 합만으로 답이 하나로 정해지지 않을 때가 많다. 칸 하나의 숫자를 그 칸 줄에 없는 다른 숫자로
  // 바꿔 보고, 논리로 풀리는 정도가 나빠지지 않으면(가끔은 나빠져도) 받아들인다. 다 풀리면 조합 걸러내기 횟수가
  // 단계 범위(band, 흰 칸 수 비율)에 들 때까지 같은 식으로 고친다. 결과는 { sol, r } 또는 null.
  const PATIENCE = 150;   // 이만큼 고쳐 봐도 나아지지 않으면 이 판은 버린다
  function* improve(S, sol, tier, band, rng, budget) {
    const { cellRuns, runs } = S;
    const white = [];
    for (let i = 0; i < S.N; i++) if (!S.black[i]) white.push(i);
    const given = new Int8Array(S.N);
    const evaluate = s => {
      const r = solveLogic({ ...S, sums: sumsOf(S, s), given }, { tier });
      if (!r) return { score: -1 };
      if (r.solved) {
        const f = r.steps.fit / white.length, miss = f < band[0] ? band[0] - f : f >= band[1] ? f - band[1] + 0.001 : 0;
        return { score: 1e6 - 1e4 * miss, done: miss === 0, open: white, r };
      }
      let score = 0;
      const open = [];
      for (const i of white) { score += 9 - POP[r.cand[i]]; if (!r.values[i]) open.push(i); }
      return { score, open, r };
    };
    let cur = evaluate(sol), best = cur.score, since = 0;
    for (let k = 0; k < budget && !cur.done; k++) {
      if (cur.score < 0 || ++since > PATIENCE) return null;
      const i = cur.open[Math.floor(rng() * cur.open.length)];
      let usedMask = 0;
      for (let q = 0; q < 2; q++) for (const j of runs[cellRuns[2 * i + q]].cells) if (j !== i) usedMask |= bit(sol[j]);
      const free = digitsOf(511 & ~usedMask & ~bit(sol[i]));
      if (!free.length) continue;
      const next = sol.slice();
      next[i] = free[Math.floor(rng() * free.length)];
      const e = evaluate(next);
      if (e.score >= cur.score || (e.score >= 0 && rng() < 0.08)) { sol = next; cur = e; }
      if (cur.score > best) { best = cur.score; since = 0; }
      if (k % 4 === 3) yield;
    }
    return { sol, r: cur.r, done: !!cur.done };
  }

  // 한 번 시도: 배치 → 숫자 채우기 → (논리로 풀리고 단계에 맞게) 숫자 고치기 → 1·2단계는 막히면 숫자를 채워 주며 풀기
  function* attempt(size, level, rng) {
    const [w, h] = DIMS[size];
    const L = LEVEL_RULES[level];
    const S = structure(w, h, makeLayout(w, h, L.maxRun[size - 1], rng));
    const white = S.N - S.black.reduce((a, b) => a + b, 0);
    const filled = fillDigits(S, rng, L.bias);
    if (!filled) return null;
    yield;
    const got = yield* improve(S, filled, L.tier, L.fit, rng, L.climb * white);
    if (!got) return null;
    const sol = got.sol, sums = sumsOf(S, sol), given = new Int8Array(S.N);
    if (!got.done && !L.givens) return null;
    const free = shuffle(Array.from({ length: S.N }, (_, i) => i).filter(i => !S.black[i]), rng);
    for (const i of free.slice(0, Math.round(L.extra * white))) given[i] = sol[i];
    if (!got.done) {
      const r = solveLogic({ ...S, sums, given }, { tier: L.tier, solution: sol, maxGivens: Math.floor(L.givens * white), rng });
      if (!r || !r.solved) return null;
      for (const i of r.added) given[i] = sol[i];
    }
    let grid = '', solution = '';
    for (let i = 0; i < S.N; i++) {
      grid += S.black[i] ? '#' : given[i] ? String(given[i]) : '0';
      solution += S.black[i] ? '#' : String(sol[i]);
    }
    return { size, level, w, h, grid, sums: sums.join(','), solution };
  }

  const finish = it => { for (;;) { const r = it.next(); if (r.done) return r.value; } };

  function generate(size, level, rng = Math.random) {
    check(size, level);
    for (;;) { const p = finish(attempt(size, level, rng)); if (p) return p; }
  }

  // 화면이 멈추지 않게 30 ms마다 쉬어 간다.
  function generateAsync(size, level, rng = Math.random) {
    check(size, level);
    return new Promise(resolve => {
      let it = attempt(size, level, rng);
      const step = () => {
        const until = Date.now() + 30;
        for (;;) {
          const r = it.next();
          if (r.done && r.value) return resolve(r.value);
          if (r.done) it = attempt(size, level, rng);
          if (Date.now() >= until) return setTimeout(step, 0);
        }
      };
      setTimeout(step, 0);
    });
  }

  // 풀이 등급 측정용: 퍼즐을 다시 풀어 기법 횟수와 지표를 낸다.
  function rate(p) {
    const P = parse(p);
    if (!P) return null;
    const r = solveLogic(P, { tier: 3, count: true });
    if (!r || !r.solved) return null;
    const white = P.N - P.black.reduce((a, b) => a + b, 0);
    const givens = P.given.filter(Boolean).length;
    const lens = P.runs.map(run => run.cells.length);
    return { steps: r.steps, options: r.options, white, givens, avgRun: lens.reduce((a, b) => a + b, 0) / lens.length, maxRun: Math.max(...lens) };
  }

  const api = {
    SIZES, DIMS, LEVELS, LEVEL_LABELS, LEVEL_RULES, combos, digitsOf, bit,
    parse, runStatus, duplicateCells, isSolved, runCombos, solveLogic, countSolutions,
    generate, generateAsync, rate,
  };
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  else root.Kakuro = api;
})(typeof window !== 'undefined' ? window : globalThis);
