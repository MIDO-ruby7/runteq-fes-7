const chainColors = ["#e23b2f", "#f0b429", "#2f8ec4", "#2f8f55", "#e15b8a", "#f08a3c", "#2f4f93"];

export function PaperChain() {
  return (
    <div className="paper-chain" aria-hidden="true">
      {Array.from({ length: 28 }, (_, index) => (
        <span
          key={index}
          style={{
            background: chainColors[index % chainColors.length],
            transform: `rotate(${index % 2 === 0 ? -8 : 7}deg)`,
          }}
        />
      ))}
    </div>
  );
}

export function Pennants() {
  return (
    <div className="pennants" aria-hidden="true">
      {Array.from({ length: 18 }, (_, index) => (
        <i key={index} style={{ background: chainColors[index % chainColors.length] }} />
      ))}
    </div>
  );
}
