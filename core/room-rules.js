(function (root) {
  const DONE = { finished: true, gaveup: true };
  const real = players => Object.entries(players || {}).filter(([, p]) => p && p.displayName);

  function shouldFinishRoom(players, deadlineAt, serverNow) {
    const list = real(players).map(([, p]) => p);
    if (list.length > 0 && list.every(p => DONE[p.status])) return true;
    return deadlineAt != null && serverNow >= deadlineAt;
  }

  function remainingSeconds(deadlineAt, offset, localNow) {
    if (deadlineAt == null) return null;
    return Math.max(0, Math.ceil((deadlineAt - (localNow + offset)) / 1000));
  }

  // 다 푼 사람은 빨리 푼 순, 나머지는 채운 칸 비율 순
  function rankPlayers(players) {
    const list = real(players).map(([uid, p]) => ({
      uid, displayName: p.displayName, status: p.status, finishTime: p.finishTime ?? null, progress: p.progress || 0,
    }));
    const done = p => p.status === 'finished';
    list.sort((a, b) => {
      if (done(a) !== done(b)) return done(a) ? -1 : 1;
      if (done(a)) return a.finishTime - b.finishTime;
      return b.progress - a.progress;
    });
    return list.map((p, i) => ({ ...p, rank: i + 1 }));
  }

  const Kakuro = typeof module !== 'undefined' && module.exports ? require('./kakuro.js') : root.Kakuro;

  function roomConfig(config) {
    const c = config || {};
    if (Kakuro.SIZES.includes(c.size) && Kakuro.LEVELS.includes(c.difficulty)) return { size: c.size, difficulty: c.difficulty };
    return { size: 2, difficulty: 2 };
  }

  // 방에 올린 판: { size, w, h, grid, sums } — 크기 단계와 가로·세로가 맞고 규칙에 맞는 판인지
  function boardOk(b) {
    if (!b || !Kakuro.SIZES.includes(b.size)) return false;
    const [w, h] = Kakuro.DIMS[b.size];
    return b.w === w && b.h === h && !!Kakuro.parse(b);
  }

  const api = { shouldFinishRoom, remainingSeconds, rankPlayers, roomConfig, boardOk };
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  else root.RoomRules = api;
})(typeof window !== 'undefined' ? window : globalThis);
