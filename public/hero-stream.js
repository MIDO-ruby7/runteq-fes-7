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
  let asOf = Date.now();
  let preview = "";
  const loadedAt = Date.now();
  try {
    const payload = JSON.parse(dataNode.textContent || "{}");
    pool = payload.bubbles || [];
    if (typeof payload.asOf === "number") asOf = payload.asOf;
    if (typeof payload.preview === "string") preview = payload.preview;
  } catch {
    pool = [];
  }
  if (!Array.isArray(pool) || pool.length === 0) return;
  const clock = (at) => asOf + (at - loadedAt);

  let items = [];
  const phone = () => window.matchMedia("(max-width: 799px)").matches;
  const showing = () => new Set(items.map((item) => item.id));

  function relative(createdAt, now) {
    const minutes = Math.floor(Math.max(0, now - createdAt) / 60000);
    if (minutes < 1) return "たった今";
    if (minutes < 60) return `${minutes}分前`;
    const hours = Math.floor(minutes / 60);
    if (hours < 24) return `${hours}時間前`;
    return `${Math.floor(hours / 24)}日前`;
  }

  function waiting() {
    const visible = showing();
    return pool.filter((source) => source && source.id && !visible.has(source.id));
  }

  function spawn(at) {
    const choices = waiting();
    if (choices.length === 0) return;
    const source = choices[Math.floor(Math.random() * choices.length)];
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
    time.textContent = relative(source.createdAt, clock(at));
    bubble.append(line, time);
    const liveRoot = document.getElementById("hero-bubbles") || root;
    liveRoot.append(bubble);
    items.push({ id: source.id, bubble, born: at, life });
  }

  function tick() {
    const live = document.getElementById("hero-bubbles");
    if (!live) return;
    const at = Date.now();
    items = items.filter((item) => {
      if (!item.bubble.isConnected) return false;
      if (at - item.born < item.life) return true;
      item.bubble.remove();
      return false;
    });
    const narrow = phone();
    const max = narrow ? 4 : 8;
    const first = items.length === 0;
    const burst = first ? Math.min(waiting().length, narrow ? 2 : 4) : 1;
    for (let i = 0; i < burst && items.length < max && waiting().length > 0; i += 1) spawn(at);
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
    const query = preview ? `?preview=${encodeURIComponent(preview)}` : "";
    fetch(`/api/hero-bubbles${query}`)
      .then((response) => response.json())
      .then((data) => {
        if (!Array.isArray(data.bubbles)) return;
        pool = data.bubbles;
        if (pool.length === 0) {
          for (const item of items) item.bubble.remove();
          items = [];
        }
      })
      .catch(() => undefined);
  }, 12000);
}

startHeroStream();
