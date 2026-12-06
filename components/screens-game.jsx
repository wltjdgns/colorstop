const GS_END_MIN_MS = 700;
const GS_END_MAX_MS = 6000;
const GS_HINT_MS = 1400;
const GS_NOTE_MS = 3500;
const GS_PRICES = { slot: CoinRules.price('colorstop', 'slot'), undo: CoinRules.price('colorstop', 'undo'), shuffle: CoinRules.price('colorstop', 'shuffle'), peek: CoinRules.price('colorstop', 'peek') };

const GS_button = {
  minHeight: 44, minWidth: 44, padding: '0 14px', borderRadius: 12, border: '1px solid var(--hairline)', background: 'var(--paper-warm)',
  color: 'var(--ink)', fontFamily: 'var(--font-body)', fontWeight: 700, fontSize: 15, cursor: 'pointer',
  touchAction: 'manipulation', userSelect: 'none', boxSizing: 'border-box', whiteSpace: 'nowrap',
};
const GS_toast = { margin: 0, padding: '8px 14px', borderRadius: 12, background: 'var(--label-bg)', color: 'var(--label-ink)', fontSize: 15, fontWeight: 600 };

function GS_Help({ item, label, disabled, onClick, pressed }) {
  return (
    <button data-help={item} disabled={disabled} onClick={onClick} aria-pressed={pressed} style={{
      ...GS_button, minWidth: 0, minHeight: 52, padding: '4px 2px', display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', gap: 2,
      color: disabled ? 'var(--ink-mute)' : pressed ? 'var(--label-ink)' : 'var(--ink)', background: pressed ? 'var(--label-bg)' : GS_button.background,
      borderColor: disabled ? 'var(--hairline)' : 'var(--coin)', cursor: disabled ? 'not-allowed' : 'pointer',
    }}>
      <span style={{ fontSize: 14 }}>{label}</span>
      <span style={{ display: 'inline-flex', alignItems: 'center', gap: 4, fontSize: 13, fontVariantNumeric: 'tabular-nums' }}>
        <span style={{ width: 11, height: 11, borderRadius: '50%', background: disabled ? 'var(--hairline)' : 'var(--coin)' }} />{GS_PRICES[item]}
      </span>
    </button>
  );
}

function GameScreen({ level = 1, onFinish, onQuit }) {
  const [initial] = React.useState(() => StopRules.create(StopLevel.makeLevel(level)));
  const simRef = React.useRef(initial);
  const modelRef = React.useRef(null);
  if (!modelRef.current) modelRef.current = SC_model(initial);
  const apiRef = React.useRef(null);
  const [state, setState] = React.useState(initial);
  const [spending, setSpending] = React.useState(false);
  const [choosing, setChoosing] = React.useState(false);
  const [hint, setHint] = React.useState(null);
  const [note, setNote] = React.useState(null);
  const [size, setSize] = React.useState({ w: 0, h: 0 });
  const [wide, setWide] = React.useState(false);
  const spendingRef = React.useRef(false);
  const helpedRef = React.useRef(false);
  const mountedRef = React.useRef(true);
  const endRef = React.useRef(null);
  const finishRef = React.useRef(onFinish);
  finishRef.current = onFinish;
  const rootRef = React.useRef(null);
  const areaRef = React.useRef(null);
  const coins = useCoins();

  const timers = React.useRef({}).current;
  const flash = (setter, text, ms) => { clearTimeout(timers[ms]); setter(text); timers[ms] = setTimeout(() => mountedRef.current && setter(null), ms); };

  const apply = next => { simRef.current = next; setState(next); };

  // The result appears once the picture has caught up with the finished state (or after a cap).
  const scheduleEnd = () => {
    if (endRef.current) return;
    const t0 = Date.now();
    endRef.current = setInterval(() => {
      const waited = Date.now() - t0;
      if (!(waited >= GS_END_MAX_MS || (waited >= GS_END_MIN_MS && SC_idle(modelRef.current)))) return;
      clearInterval(endRef.current);
      const s = simRef.current;
      finishRef.current && finishRef.current({ level, won: s.status === 'won', left: s.left, people: initial.left, helped: helpedRef.current });
    }, 100);
  };

  const tapCell = idx => {
    const s = simRef.current;
    if (s.status !== 'playing' || spendingRef.current || idx < 0) return false;
    const next = StopRules.tap(s, idx);
    if (next === s) {
      if (StopRules.isPassenger(s.cells[idx])) { SC_shakeAt(modelRef.current, idx); flash(setHint, '길이 막혀 있어요', GS_HINT_MS); }
      return false;
    }
    SC_tap(modelRef.current, s, next);
    apply(next);
    if (next.status !== 'playing') scheduleEnd();
    return true;
  };

  // While choosing a gate to peek at, a tap on a gate cell (its chips included) buys the peek; anywhere else cancels.
  const onAreaClick = e => {
    const api = apiRef.current;
    if (!api) return;
    const idx = api.pick(e.clientX, e.clientY);
    if (!choosingNow) { tapCell(idx); return; }
    setChoosing(false);
    if (StopRules.peekable(simRef.current).includes(idx)) buyHelp('peek', idx);
  };

  React.useEffect(() => {
    mountedRef.current = true;
    if (window.__stopHarness) {
      window.__state = () => simRef.current;
      window.__tap = tapCell;
      window.__model = () => modelRef.current;
      window.__view = () => apiRef.current;
    }
    return () => { mountedRef.current = false; clearInterval(endRef.current); Object.values(timers).forEach(clearTimeout); };
  }, []);

  React.useEffect(() => {
    const root = rootRef.current, area = areaRef.current;
    const update = () => {
      setWide(root.clientWidth >= root.clientHeight * 1.2);
      setSize({ w: Math.floor(area.clientWidth), h: Math.floor(area.clientHeight) });
    };
    update();
    const ro = new ResizeObserver(update);
    ro.observe(root);
    ro.observe(area);
    return () => ro.disconnect();
  }, []);

  const playing = state.status === 'playing';
  const blocked = !playing || spending;
  const peekGates = StopRules.peekable(state);
  const choosingNow = choosing && !blocked && peekGates.length > 1 && coins >= GS_PRICES.peek;

  React.useEffect(() => { modelRef.current.choose = choosingNow ? peekGates : null; });

  // Spend first, then apply; if the help no longer applies (or the screen is gone), the coins go back.
  const buyHelp = async (item, gate) => {
    if (blocked || spendingRef.current) return;
    spendingRef.current = true;
    setSpending(true);
    const price = GS_PRICES[item];
    try {
      const { value: paid, ok } = await coinStatus(Coins.spend(price, 'colorstop-' + item));
      if (!paid) {
        if (!ok) flash(setNote, '코인을 쓰지 못했습니다. 잠시 후 다시 시도해 주세요.', GS_NOTE_MS);
        return;
      }
      const cur = simRef.current;
      let next = cur;
      if (mountedRef.current) {
        if (item === 'slot') next = StopRules.withExtraSlot(cur);
        else if (item === 'undo') next = StopRules.undo(cur);
        else if (item === 'peek') next = StopRules.peekGate(cur, gate);
        else {
          const order = StopLevel.shuffleSolvable(cur, Math.random);
          if (order) next = StopRules.reshuffleQueue(cur, order);
        }
      }
      if (next === cur) {
        Coins.earn(price, 'colorstop-refund');
        if (item === 'shuffle' && mountedRef.current) flash(setHint, '지금은 바꿀 수 있는 마차 순서가 없어요', GS_HINT_MS);
        return;
      }
      helpedRef.current = true;
      if (item === 'peek') modelRef.current.state = next;
      else SC_reset(modelRef.current, next);
      apply(next);
    } finally {
      spendingRef.current = false;
      if (mountedRef.current) setSpending(false);
    }
  };

  const peekHelp = () => {
    if (choosingNow) setChoosing(false);
    else if (peekGates.length === 1) buyHelp('peek', peekGates[0]);
    else setChoosing(true);
  };
  const otherHelp = item => { setChoosing(false); buyHelp(item); };

  const quit = () => {
    if (window.confirm('그만하고 나갈까요? 이번 판은 판수에 남지 않습니다.')) onQuit && onQuit();
  };

  const bus = state.bus;
  const intro = StopLevel.intro(level);
  const controls = (
    <div data-controls style={{ display: 'grid', gridTemplateColumns: wide ? 'repeat(2, minmax(0, 1fr))' : 'repeat(4, minmax(0, 1fr))', gap: 8, width: '100%' }}>
      <GS_Help item="slot" label="대기 칸 +1" disabled={blocked || state.extraSlot || coins < GS_PRICES.slot} onClick={() => otherHelp('slot')} />
      <GS_Help item="undo" label="되돌리기" disabled={blocked || !state.prev || coins < GS_PRICES.undo} onClick={() => otherHelp('undo')} />
      <GS_Help item="shuffle" label="마차 섞기" disabled={blocked || state.shuffled || new Set(state.queue.map(b => b.color + ':' + b.cap)).size < 2 || coins < GS_PRICES.shuffle} onClick={() => otherHelp('shuffle')} />
      <GS_Help item="peek" label="문 엿보기" pressed={choosingNow} disabled={blocked || !peekGates.length || coins < GS_PRICES.peek} onClick={peekHelp} />
    </div>
  );

  const header = (
    <>
      <span data-hud="stage" style={{ fontFamily: 'var(--font-display)', fontWeight: 700, fontSize: 17, color: 'var(--ink)', whiteSpace: 'nowrap' }}>스테이지 {level}</span>
      <CoinPill />
      <span style={{ flex: 1 }} />
      <button style={{ ...GS_button, padding: '0 12px' }} onClick={quit}>나가기</button>
    </>
  );
  const status = (
    <div style={{ flexShrink: 0, display: 'flex', flexDirection: 'column', gap: 4, padding: wide ? 0 : '0 10px 4px' }}>
      <div data-hud="status" aria-live="polite" style={{ textAlign: 'center', fontSize: 13, color: 'var(--ink-soft)', fontVariantNumeric: 'tabular-nums' }}>
        마차 {bus ? bus.seated : 0}/{bus ? bus.cap : 3} · 대기 칸 {state.waiting.length}/{state.slots} · 남은 학생 {state.left}
      </div>
      {intro && <div data-hud="intro" style={{ alignSelf: 'center', maxWidth: 520, padding: '4px 10px', borderRadius: 10, background: 'var(--paper-warm)', border: '1px solid var(--coin)', textAlign: 'center', fontSize: 13, lineHeight: 1.4, color: 'var(--ink)' }}>{intro}</div>}
    </div>
  );
  const area = (
    <div ref={areaRef} data-game-area onClick={onAreaClick} style={{ position: 'relative', flex: 1, minHeight: 0, minWidth: 0, overflow: 'hidden' }}>
      {size.w > 0 && size.h > 0 && <StopPixel modelRef={modelRef} apiRef={apiRef} width={size.w} height={size.h} side={wide} />}
      {(hint || note || choosingNow) && (
        <div data-hint style={{ position: 'absolute', left: 0, right: 0, bottom: 8, display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 6, padding: '0 12px', pointerEvents: 'none' }}>
          {choosingNow && <p data-note="choose-gate" style={GS_toast}>엿볼 문을 누르세요</p>}
          {hint && <p style={GS_toast}>{hint}</p>}
          {note && <p data-note="coin-failed" style={{ ...GS_toast, background: 'var(--danger)' }}>{note}</p>}
        </div>
      )}
    </div>
  );

  // Wide screens: the courtyard takes the full height and the header, status and helps share one side column.
  // The area keeps its place in the tree in both layouts so the canvas is never remounted.
  return (
    <div ref={rootRef} style={{ height: '100%', display: 'flex', flexDirection: 'column', background: 'var(--paper)', fontFamily: 'var(--font-body)', overflow: 'hidden' }}>
      {!wide && (
        <div style={{ flexShrink: 0, width: '100%', maxWidth: 560, margin: '0 auto', boxSizing: 'border-box', padding: '8px 10px 4px', display: 'flex', alignItems: 'center', gap: 6 }}>
          {header}
        </div>
      )}
      {!wide && status}
      <div style={{ flex: 1, minHeight: 0, display: 'flex', flexDirection: wide ? 'row' : 'column', gap: wide ? 16 : 8, padding: wide ? '5px 16px' : '0 12px 12px', width: '100%', maxWidth: wide ? 'none' : 560, margin: '0 auto', boxSizing: 'border-box' }}>
        {area}
        <div style={{ flexShrink: 0, width: wide ? 'min(220px, 32%)' : '100%', display: 'flex', flexDirection: 'column', justifyContent: 'center', gap: 8, minHeight: 0 }}>
          {wide && <div style={{ display: 'flex', alignItems: 'center', gap: 6, flexWrap: 'wrap' }}>{header}</div>}
          {wide && status}
          {controls}
        </div>
      </div>
    </div>
  );
}

Object.assign(window, { GameScreen });
