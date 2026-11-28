const ribbon = ["#e1063a", "#ffc83d", "#2f9bff", "#1fbf8f", "#ff4d8d", "#7a5cff", "#ff7a1a"];

export function ColorBar() {
  return (
    <div className="color-bar" aria-hidden="true">
      {ribbon.map((color) => (
        <span key={color} style={{ background: color }} />
      ))}
    </div>
  );
}

const lanternColors = ["#e1063a", "#ffc83d", "#2f9bff", "#1fbf8f", "#ff4d8d"];

export function LanternRow() {
  return (
    <div className="lantern-row" aria-hidden="true">
      {lanternColors.map((color, index) => (
        <div key={color} className="lantern" style={{ animationDelay: `${index * 0.25}s` }}>
          <span className="lantern-string" />
          <span className="lantern-body" style={{ background: color }}>
            <span />
            <span />
            <span />
          </span>
          <span className="lantern-tassel" style={{ background: color }} />
        </div>
      ))}
    </div>
  );
}

const marqueeWords = ["わいわい", "文化祭", "卒業生もどうぞ", "アプリを持ち寄る", "触って投票", "やりたいからやる", "ランテックサイ"];

export function FestMarquee() {
  const line = [...marqueeWords, ...marqueeWords];
  return (
    <div className="marquee" aria-hidden="true">
      <div className="marquee-track">
        {line.map((word, index) => (
          <span key={`${word}-${index}`}>{word}</span>
        ))}
      </div>
    </div>
  );
}
