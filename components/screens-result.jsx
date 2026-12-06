const RS_CARD = { background: 'var(--paper-warm)', border: '1px solid var(--hairline)', borderRadius: 16 };
const RS_LINE = { fontSize: 15, color: 'var(--ink-soft)', fontVariantNumeric: 'tabular-nums', display: 'flex', justifyContent: 'space-between', gap: 12 };

function ResultScreen({ result, store, offline = false, onNext, onMain }) {
  const { report, earned } = result;
  const p = store.progress;
  return (
    <ScreenPage width={420}>
      <div data-result="outcome" style={{ ...RS_CARD, padding: '18px 20px', textAlign: 'center', display: 'flex', flexDirection: 'column', gap: 4 }}>
        <div style={{ fontSize: 15, color: 'var(--ink-soft)' }}>스테이지 {MS_num(report.level)}</div>
        <div style={{ fontFamily: 'var(--font-display)', fontSize: 'clamp(40px, 12vw, 56px)', fontWeight: 800, lineHeight: 1.1, color: report.won ? 'var(--good)' : 'var(--danger)' }}>
          {report.won ? '성공' : '실패'}
        </div>
        <div style={{ fontSize: 15, color: 'var(--ink-soft)', fontVariantNumeric: 'tabular-nums' }}>
          {report.won ? `학생 ${MS_num(report.people)}명을 모두 태웠습니다` : `대기 칸이 넘쳤습니다. 학생 ${MS_num(report.left)}명이 남았습니다.`}
        </div>
      </div>
      <div data-result="coins" style={{ ...RS_CARD, padding: '12px 16px', display: 'flex', flexDirection: 'column', gap: 8 }}>
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 12 }}>
          <span style={{ fontSize: 16, fontWeight: 700, color: 'var(--ink)' }}>코인</span>
          <CoinPill />
        </div>
        {report.won && !earned && <div style={RS_LINE}><span>코인 받는 중</span></div>}
        {earned && earned.lines.map(([label, n]) => <div key={label} data-earned style={RS_LINE}><span>{label}</span><span>+{n}</span></div>)}
        {earned && earned.error && <div style={{ ...RS_LINE, color: 'var(--danger)' }}>코인을 저장하지 못했습니다.</div>}
        {!report.won && <div style={RS_LINE}><span>성공하면 코인을 받습니다</span></div>}
      </div>
      <StoreNotes store={store} offline={offline} />
      <PrimaryButton onClick={onNext} disabled={store.loading}>{report.won ? `다음 스테이지 (${MS_num(p.level)})` : '한 판 더'}</PrimaryButton>
      <PrimaryButton variant="secondary" onClick={onMain}>처음으로</PrimaryButton>
      <AdSlot place="result" style={{ marginTop: 8 }} />
    </ScreenPage>
  );
}

Object.assign(window, { ResultScreen });
