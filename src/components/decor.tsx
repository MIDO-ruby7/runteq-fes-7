import Image from "next/image";

const ticker = ["第7回 RUNTEQ祭", "2027.1.9 SAT 15:00–16:00", "在校生も卒業生も", "アプリを出して、触って、投票する"];

export function FestMarquee() {
  const line = [...ticker, ...ticker];
  return (
    <div className="ticker" aria-hidden="true">
      <div className="ticker-track">
        {line.map((word, index) => (
          <span key={`${word}-${index}`}>{word}</span>
        ))}
      </div>
    </div>
  );
}

export function HeroLanterns() {
  return (
    <div className="hero-lanterns" aria-hidden="true">
      <Image
        src="/lanterns/lantern-red.png"
        alt=""
        width={640}
        height={853}
        priority
        className="hero-lantern"
      />
      <Image
        src="/lanterns/lantern-gold.png"
        alt=""
        width={640}
        height={853}
        priority
        className="hero-lantern"
      />
    </div>
  );
}
