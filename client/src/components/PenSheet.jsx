import letterImg from '../assets/pen/letter.webp';

const BRIEFS = Object.entries(import.meta.glob('../assets/pen/brief*.webp', { eager: true, import: 'default' })).sort(([a], [b]) => (a < b ? -1 : 1)).map(([, v]) => v);

/** The folded letter. The photo-real sheet is wider than its box because it carries its own shadow. */
export function LetterPaper() {
  return <img src={letterImg} alt="" className="pd-paper" draggable="false" fetchPriority="low" />;
}

/** The clean brief: six stages of the same sheet relaxing flat, with print on top. */
export function BriefPaper({ paper = true, innerRef, children }) {
  return (
    <div ref={innerRef} className="pd-brief" style={{ visibility: 'hidden' }}>
      {paper && BRIEFS.map((src) => <img key={src.slice(-40)} src={src} alt="" className="pd-brief-paper" draggable="false" fetchPriority="low" />)}
      <div className="pd-print">{children}</div>
    </div>
  );
}
