function startHeroStream() {
  const root = document.getElementById("hero-bubbles");
  const dataNode = document.getElementById("hero-bubble-data");
  if (!root || !dataNode) {
    window.setTimeout(startHeroStream, 50);
    return;
  }
  if (root.dataset.ready === "yes") return;
  root.dataset.ready = "yes";
  if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;

  let pool = [];
  try {
    pool = JSON.parse(dataNode.textContent || "{}").bubbles || [];
  } catch {
    pool = [];
  }
  if (!Array.isArray(pool) || pool.length === 0) return;

  let cursor = 0;
  let items = [];
  const phone = () => window.matchMedia("(max-width: 799px)").matches;

  function relative(createdAt, now) {
    const minutes = Math.floor(Math.max(0, now - createdAt) / 60000);
    if (minutes < 1) return "たった今";
    if (minutes < 60) return `${minutes}分前`;
    const hours = Math.floor(minutes / 60);
    if (hours < 24) return `${hours}時間前`;
    return `${Math.floor(hours / 24)}日前`;
  }

  function spawn(at) {
    const source = pool[cursor % pool.length];
    cursor += 1;
    if (!source) return;
    const narrow = phone();
    const life = 3200 + Math.random() * 3400;
    const bubble = document.createElement("p");
    bubble.className = "hero-bubble";
    bubble.style.left = `${4 + Math.random() * (narrow ? 38 : 64)}%`;
    bubble.style.top = `${8 + Math.random() * (narrow ? 58 : 64)}%`;
    bubble.style.animationDuration = `${life}ms`;
    const line = document.createElement("span");
    line.textContent = source.text;
    const time = document.createElement("time");
    time.dateTime = new Date(source.createdAt).toISOString();
    time.textContent = relative(source.createdAt, at);
    bubble.append(line, time);
    root.append(bubble);
    items.push({ bubble, born: at, life });
  }

  function tick() {
    const at = Date.now();
    items = items.filter((item) => {
      if (at - item.born < item.life) return true;
      item.bubble.remove();
      return false;
    });
    const narrow = phone();
    const min = narrow ? 2 : 4;
    const max = narrow ? 4 : 8;
    if (items.length < min) {
      while (items.length < min) spawn(at);
    } else if (items.length < max) {
      spawn(at);
    }
  }

  function queue() {
    const wait = phone() ? 800 + Math.random() * 900 : 420 + Math.random() * 700;
    window.setTimeout(() => {
      tick();
      queue();
    }, wait);
  }

  tick();
  queue();
  window.setInterval(() => {
    fetch("/api/hero-bubbles")
      .then((response) => response.json())
      .then((data) => {
        if (Array.isArray(data.bubbles) && data.bubbles.length > 0) pool = data.bubbles;
      })
      .catch(() => undefined);
  }, 12000);
}

startHeroStream();
