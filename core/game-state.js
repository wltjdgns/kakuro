(function (root) {
  const Kakuro = typeof module !== 'undefined' && module.exports ? require('./kakuro.js') : root.Kakuro;
  const { bit } = Kakuro;

  // puzzle: { w, h, grid, sums }, solution: 답 문자열(혼자 할 때만, 힌트·확인에 쓴다) 또는 null
  function create(puzzle, startedAt, solution = null) {
    const P = Kakuro.parse(puzzle);
    if (!P) throw new Error('bad board');
    return {
      P, w: P.w, h: P.h, grid: puzzle.grid, solution,
      values: Array.from(P.given),
      notes: new Array(P.N).fill(0),
      wrong: new Array(P.N).fill(false),
      history: [], startedAt, finishedAt: null, helped: false,
    };
  }

  const isWhite = (s, i) => i >= 0 && i < s.P.N && !s.P.black[i];
  const isGiven = (s, i) => s.P.given[i] > 0;
  const isComplete = s => Kakuro.isSolved(s.P, s.values);
  const editable = (s, i) => s.finishedAt === null && isWhite(s, i) && !isGiven(s, i);

  // 채운 흰 칸 비율(처음부터 채워진 칸 제외). 맞았는지는 보지 않는다.
  function progress(s) {
    let total = 0, filled = 0;
    for (let i = 0; i < s.P.N; i++) {
      if (!isWhite(s, i) || isGiven(s, i)) continue;
      total++;
      if (s.values[i]) filled++;
    }
    return total === 0 ? 100 : Math.floor((100 * filled) / total);
  }

  const elapsedSeconds = (s, now) => Math.max(0, Math.floor(((s.finishedAt ?? now) - s.startedAt) / 1000));
  const snapshot = s => ({ values: s.values, notes: s.notes, wrong: s.wrong });
  const peers = (s, i) => [0, 1].flatMap(k => s.P.runs[s.P.cellRuns[2 * i + k]].cells).filter(j => j !== i);

  function withChange(s, values, notes, wrong, now) {
    const next = { ...s, values, notes, wrong, history: [...s.history, snapshot(s)] };
    return isComplete(next) ? { ...next, finishedAt: now } : next;
  }

  function place(s, idx, digit, now, extra) {
    const values = s.values.slice(), notes = s.notes.slice(), wrong = s.wrong.slice();
    values[idx] = digit; notes[idx] = 0; wrong[idx] = false;
    for (const j of peers(s, idx)) notes[j] &= ~bit(digit);
    return withChange({ ...s, ...extra }, values, notes, wrong, now);
  }

  function applyInput(s, idx, digit, { memo, now }) {
    if (!editable(s, idx) || digit < 1 || digit > 9) return s;
    if (memo) {
      const values = s.values.slice(), notes = s.notes.slice(), wrong = s.wrong.slice();
      values[idx] = 0; wrong[idx] = false; notes[idx] ^= bit(digit);
      return withChange(s, values, notes, wrong, now);
    }
    if (s.values[idx] === digit) return s;
    return place(s, idx, digit, now, {});
  }

  function erase(s, idx, now) {
    if (!editable(s, idx) || (s.values[idx] === 0 && s.notes[idx] === 0)) return s;
    const values = s.values.slice(), notes = s.notes.slice(), wrong = s.wrong.slice();
    values[idx] = 0; notes[idx] = 0; wrong[idx] = false;
    return withChange(s, values, notes, wrong, now);
  }

  function undo(s) {
    if (s.finishedAt !== null || s.history.length === 0) return s;
    const last = s.history[s.history.length - 1];
    return { ...s, ...last, history: s.history.slice(0, -1) };
  }

  const answerAt = (s, i) => (s.solution ? +s.solution[i] : 0);
  const hintable = (s, i) => editable(s, i) && answerAt(s, i) > 0 && s.values[i] !== answerAt(s, i);

  // 힌트: 고른 칸에 답을 넣는다. 되돌리기로 지워지지 않게 지난 기록에도 같은 숫자를 둔다.
  function revealCell(s, idx, now) {
    if (!hintable(s, idx)) return s;
    const next = place(s, idx, answerAt(s, idx), now, { helped: true });
    const keep = (arr, v) => { const a = arr.slice(); a[idx] = v; return a; };
    return { ...next, history: s.history.map(h => ({ values: keep(h.values, next.values[idx]), notes: keep(h.notes, 0), wrong: keep(h.wrong, false) })) };
  }

  // 확인: 넣은 숫자 중 답과 다른 칸을 표시한다. 틀린 칸이 없어도 새 상태를 돌려준다(코인은 언제나 쓴다).
  function checkEntries(s) {
    if (s.finishedAt !== null || !s.solution) return s;
    const wrong = s.values.map((v, i) => v > 0 && !isGiven(s, i) && v !== answerAt(s, i));
    return { ...s, wrong, helped: true };
  }

  const wrongCount = s => s.wrong.filter(Boolean).length;

  // 다 푼 판(답 숫자와 '#')
  const solvedGrid = s => s.values.map((v, i) => (s.P.black[i] ? '#' : String(v))).join('');

  const api = { create, isWhite, isGiven, isComplete, progress, elapsedSeconds, applyInput, erase, undo, hintable, revealCell, checkEntries, wrongCount, solvedGrid };
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  else root.KakuroGame = api;
})(typeof window !== 'undefined' ? window : globalThis);
