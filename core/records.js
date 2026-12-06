(function (root) {
  function merge(prev, time, helped = false) {
    const num = v => (Number.isFinite(v) ? v : 0);
    const p = prev || {};
    const best = Number.isFinite(p.bestTime) ? p.bestTime : null;
    return {
      playCount: num(p.playCount) + 1,
      bestTime: helped ? best : best === null ? time : Math.min(best, time),
      totalTime: num(p.totalTime) + time,
    };
  }

  // "<크기 단계>-<난이도>", 예: "2-3"
  const key = (size, level) => size + '-' + level;

  const HISTORY_CAP = 50;
  // 깬 판 하나: 다시 그리는 데 필요한 것만(다 푼 판과 합). 최신이 앞, 사용자 문서가 커지지 않게 50판까지.
  const historyEntry = ({ size, level, w, h, grid, sums, time, helped, at }) => ({ at, size, level, time, helped: !!helped, w, h, grid, sums });
  const addHistory = (list, entry) => [entry, ...(Array.isArray(list) ? list : [])].slice(0, HISTORY_CAP);

  const api = { merge, key, historyEntry, addHistory, HISTORY_CAP };
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  else root.KakuroRecords = api;
})(typeof window !== 'undefined' ? window : globalThis);
