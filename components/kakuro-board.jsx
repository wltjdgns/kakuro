const KB_digits = [1, 2, 3, 4, 5, 6, 7, 8, 9];
const KB_noSelect = { touchAction: 'manipulation', userSelect: 'none', WebkitUserSelect: 'none', WebkitTapHighlightColor: 'transparent' };
const KB_MIN_NOTE_CELL = 26;

// 검은 칸마다 { a: 가로 줄 번호, d: 세로 줄 번호 }
function KB_clueMap(P) {
  const map = {};
  P.runs.forEach((run, r) => { (map[run.head] = map[run.head] || {})[run.dir] = r; });
  return map;
}

// 규칙 표시: 줄마다 상태, 겹친 숫자가 있는 칸
function KB_feedback(state, on) {
  if (!on) return { status: null, dups: new Set() };
  return { status: Kakuro.runStatus(state.P, state.values), dups: Kakuro.duplicateCells(state.P, state.values) };
}

// 단서 칸: 대각선 위 오른쪽이 가로 합, 아래 왼쪽이 세로 합. bad/done은 규칙 표시가 켜졌을 때만.
function KB_ClueText({ sum, corner, cell, look }) {
  const color = look === 'bad' ? 'var(--clue-bad)' : 'var(--clue-ink)';
  return (
    <span data-sum={corner} data-look={look || undefined} style={{
      position: 'absolute', [corner === 'a' ? 'top' : 'bottom']: Math.max(1, Math.round(cell * 0.06)), [corner === 'a' ? 'right' : 'left']: Math.max(2, Math.round(cell * 0.08)),
      fontFamily: 'var(--font-num)', fontWeight: 700, fontSize: Math.max(10, Math.round(cell * 0.36)), lineHeight: 1,
      color, opacity: look === 'done' ? 0.45 : 1, fontVariantNumeric: 'tabular-nums', letterSpacing: '-0.02em',
      ...(look === 'bad' ? { textDecoration: 'underline', textDecorationThickness: 2 } : null),
    }}>{sum}</span>
  );
}

function KB_Clue({ clue, sums, status, cell }) {
  const look = r => (!status || r === undefined ? null : status[r].done ? 'done' : status[r].over || status[r].dup || status[r].wrongFull ? 'bad' : null);
  const has = clue && (clue.a !== undefined || clue.d !== undefined);
  return (
    <div data-clue style={{ position: 'relative', background: 'var(--clue-bg)', overflow: 'hidden' }}>
      {has && (
        <svg viewBox="0 0 10 10" preserveAspectRatio="none" style={{ position: 'absolute', inset: 0, width: '100%', height: '100%' }}>
          <line x1="0" y1="0" x2="10" y2="10" stroke="var(--clue-line)" strokeWidth="1.2" vectorEffect="non-scaling-stroke" />
        </svg>
      )}
      {clue && clue.a !== undefined && <KB_ClueText sum={sums[clue.a]} corner="a" cell={cell} look={look(clue.a)} />}
      {clue && clue.d !== undefined && <KB_ClueText sum={sums[clue.d]} corner="d" cell={cell} look={look(clue.d)} />}
    </div>
  );
}

function KB_Cell({ state, idx, highlight, dup, cell, onSelect }) {
  const value = state.values[idx], notes = state.notes[idx];
  const given = KakuroGame.isGiven(state, idx), wrong = state.wrong[idx];
  const color = wrong ? 'var(--paper)' : dup ? 'var(--danger)' : given ? 'var(--ink)' : 'var(--accent)';
  return (
    <div data-idx={idx} data-dup={dup || undefined} onClick={() => onSelect(idx)} style={{
      position: 'relative', background: wrong ? 'var(--danger)' : 'var(--cell)', color, cursor: 'pointer',
      display: 'flex', alignItems: 'center', justifyContent: 'center', overflow: 'hidden',
      fontFamily: 'var(--font-num)', fontWeight: given ? 800 : 600, fontSize: Math.floor(cell * 0.6), lineHeight: 1,
    }}>
      {highlight > 0 && <div data-hl={highlight} style={{ position: 'absolute', inset: 0, background: 'var(--mark)', opacity: highlight, pointerEvents: 'none' }} />}
      {value !== 0 ? <span style={{ position: 'relative', textDecoration: dup ? 'underline' : 'none' }}>{value}</span> : notes !== 0 && (cell < KB_MIN_NOTE_CELL ? (
        <span data-note-dot style={{ position: 'absolute', top: 3, right: 3, width: 5, height: 5, borderRadius: '50%', background: 'var(--ink-mute)' }} />
      ) : (
        <div style={{ position: 'relative', width: '100%', height: '100%', display: 'grid', gridTemplateColumns: 'repeat(3, 1fr)', gridTemplateRows: 'repeat(3, 1fr)' }}>
          {KB_digits.map(d => (
            <span key={d} style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: Math.max(8, Math.floor(cell * 0.27)), lineHeight: 1, fontWeight: 600, color: 'var(--ink-mute)' }}>
              {notes & Kakuro.bit(d) ? d : ''}
            </span>
          ))}
        </div>
      ))}
    </div>
  );
}

// 판에 맞는 칸 크기(선 1px 포함)
const KB_cellSize = (w, h, width, height) => Math.max(0, Math.floor(Math.min((width - 1) / w, (height - 1) / h)));

function KakuroBoard({ state, selected, onSelect, cell, rules }) {
  const { P, w, h } = state;
  const clues = React.useMemo(() => KB_clueMap(P), [P]);
  const { status, dups } = KB_feedback(state, rules);
  const selRuns = selected != null && KakuroGame.isWhite(state, selected) ? [P.cellRuns[2 * selected], P.cellRuns[2 * selected + 1]] : [];
  const inner = cell - 1;
  return (
    <div data-board={w + 'x' + h} style={{
      ...KB_noSelect, width: w * cell + 1, height: h * cell + 1, boxSizing: 'border-box', padding: 1, gap: 1,
      background: 'var(--grid)', display: 'grid', gridTemplateColumns: `repeat(${w}, ${inner}px)`, gridTemplateRows: `repeat(${h}, ${inner}px)`,
    }}>
      {Array.from({ length: P.N }, (_, i) => {
        if (P.black[i]) return <KB_Clue key={i} clue={clues[i]} sums={P.sums} status={status} cell={inner} />;
        const hl = i === selected ? 0.3 : selRuns.includes(P.cellRuns[2 * i]) || selRuns.includes(P.cellRuns[2 * i + 1]) ? 0.1 : 0;
        return <KB_Cell key={i} state={state} idx={i} highlight={hl} dup={dups.has(i)} cell={inner} onSelect={onSelect} />;
      })}
    </div>
  );
}

// 고른 칸의 가로·세로 줄 조합: 합/칸 수와, 넣은 숫자를 모두 담은 조합들
function ComboStrip({ state, selected }) {
  const line = (dir, label) => {
    if (selected == null || !KakuroGame.isWhite(state, selected)) return <div style={{ height: 20 }} />;
    const r = state.P.cellRuns[2 * selected + (dir === 'a' ? 0 : 1)];
    const len = state.P.runs[r].cells.length, sum = state.P.sums[r];
    const list = Kakuro.runCombos(state.P, r, state.values);
    return (
      <div data-combo={dir} style={{ display: 'flex', alignItems: 'baseline', gap: 8, height: 20, lineHeight: '20px', whiteSpace: 'nowrap', overflow: 'hidden', minWidth: 0 }}>
        <span style={{ flexShrink: 0, width: 66, fontFamily: 'var(--font-body)', fontSize: 13, color: 'var(--ink-mute)' }}>{label} <b style={{ color: 'var(--ink)', fontFamily: 'var(--font-num)' }}>{sum}</b>/{len}칸</span>
        <span style={{ flex: 1, minWidth: 0, overflow: 'hidden', textOverflow: 'ellipsis', fontFamily: 'var(--font-num)', fontWeight: 700, fontSize: 14, letterSpacing: '0.04em', color: list.length ? 'var(--ink-soft)' : 'var(--danger)' }}>
          {list.length ? list.map(m => Kakuro.digitsOf(m).join('')).join('  ') : '맞는 조합이 없어요'}
        </span>
      </div>
    );
  };
  return (
    <div data-pad="combos" style={{ display: 'flex', flexDirection: 'column', minHeight: 40, flexShrink: 0 }}>
      {selected == null || !KakuroGame.isWhite(state, selected)
        ? <div style={{ height: 40, lineHeight: '40px', fontSize: 13, color: 'var(--ink-mute)', textAlign: 'center' }}>칸을 고르면 넣을 수 있는 조합이 보여요</div>
        : <>{line('a', '가로')}{line('d', '세로')}</>}
    </div>
  );
}

const KB_buttonBase = {
  ...KB_noSelect, minHeight: 44, borderRadius: 12, border: '1px solid var(--hairline)', background: 'var(--paper-warm)',
  color: 'var(--ink)', fontFamily: 'var(--font-body)', fontWeight: 700, cursor: 'pointer', padding: 0,
};

function NumberPad({ tools, onDigit, layout = 'row', disabled = false }) {
  const grid = layout === 'grid';
  const off = d => (d ? { opacity: 0.35, cursor: 'default' } : null);
  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 8, width: '100%' }}>
      <div data-pad="digits" style={{ display: 'grid', gridTemplateColumns: `repeat(${grid ? 3 : 9}, minmax(0, 1fr))`, gap: grid ? 8 : 4 }}>
        {KB_digits.map(d => (
          <button key={d} data-digit={d} disabled={disabled} onClick={() => onDigit(d)} style={{
            ...KB_buttonBase, ...off(disabled), minWidth: 0, height: grid ? 'clamp(48px, 7vh, 60px)' : 48,
            fontFamily: 'var(--font-num)', fontSize: grid ? 'clamp(22px, 3.4vh, 28px)' : 22, color: 'var(--accent)',
          }}>{d}</button>
        ))}
      </div>
      <div data-pad="tools" style={{ display: 'grid', gridTemplateColumns: `repeat(${tools.length}, minmax(0, 1fr))`, gap: 6 }}>
        {tools.map(t => (
          <button key={t.label} data-tool={t.label} disabled={disabled || t.disabled} onClick={t.onClick} style={{
            ...KB_buttonBase, ...off(disabled || t.disabled), minWidth: 0, fontSize: 14, padding: '0 2px', whiteSpace: 'nowrap', overflow: 'hidden',
            ...(t.active ? { background: 'var(--mark)', color: 'var(--on-mark)', borderColor: 'var(--mark)' } : null),
          }}>{t.label}</button>
        ))}
      </div>
    </div>
  );
}

// 기록 모음에 쓰는 다 푼 판(SVG). entry: { w, h, grid, sums }
function SolvedBoard({ entry }) {
  const P = Kakuro.parse({ w: entry.w, h: entry.h, grid: entry.grid, sums: entry.sums });
  if (!P) return null;
  const clues = KB_clueMap(P);
  return (
    <svg data-solved viewBox={`-0.05 -0.05 ${entry.w + 0.1} ${entry.h + 0.1}`} style={{ display: 'block', width: '100%', height: 'auto', maxHeight: '70vh', background: 'var(--grid)', borderRadius: 6 }}>
      {Array.from({ length: P.N }, (_, i) => {
        const x = i % entry.w, y = Math.floor(i / entry.w), c = clues[i];
        if (!P.black[i]) return (
          <g key={i}>
            <rect x={x + 0.03} y={y + 0.03} width={0.94} height={0.94} fill="var(--cell)" />
            <text x={x + 0.5} y={y + 0.5} dy="0.36em" textAnchor="middle" fontSize={0.6} fontWeight={700} fontFamily="var(--font-num)" fill="var(--ink)">{entry.grid[i]}</text>
          </g>
        );
        return (
          <g key={i}>
            <rect x={x + 0.03} y={y + 0.03} width={0.94} height={0.94} fill="var(--clue-bg)" />
            {c && <line x1={x + 0.03} y1={y + 0.03} x2={x + 0.97} y2={y + 0.97} stroke="var(--clue-line)" strokeWidth={0.04} />}
            {c && c.a !== undefined && <text x={x + 0.9} y={y + 0.4} textAnchor="end" fontSize={0.34} fontWeight={700} fontFamily="var(--font-num)" fill="var(--clue-ink)">{P.sums[c.a]}</text>}
            {c && c.d !== undefined && <text x={x + 0.1} y={y + 0.9} fontSize={0.34} fontWeight={700} fontFamily="var(--font-num)" fill="var(--clue-ink)">{P.sums[c.d]}</text>}
          </g>
        );
      })}
    </svg>
  );
}

Object.assign(window, { KakuroBoard, ComboStrip, NumberPad, SolvedBoard, boardCellSize: KB_cellSize });
