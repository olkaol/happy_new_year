const icons = {
  scroll:
    '<path d="M5 4h13v13H8a3 3 0 0 1-3-3V4Zm0 10h13l2 3v3H8a3 3 0 0 1-3-3m4-8h6m-6 4h6"/>',
  zap: '<path d="m13 2-9 12h7l-1 8 10-13h-7z"/>',
  down: '<path d="m6 9 6 6 6-6"/>',
  up: '<path d="m6 15 6-6 6 6"/>',
  check: '<circle cx="12" cy="12" r="9"/><path d="m8 12 3 3 5-6"/>',
  circle: '<circle cx="12" cy="12" r="8"/>',
  next: '<path d="m9 6 6 6-6 6"/>',
  cable:
    '<path d="M4 3v4m4-4v4M3 7h6v3a3 3 0 0 1-6 0zm3 6v3a4 4 0 0 0 8 0V8a3 3 0 0 1 6 0v3m-2 0h4v5h-4z"/>',
  alert: '<path d="M12 3 2 20h20Z M12 9v5m0 3h.01"/>',
  unlock:
    '<rect x="4" y="11" width="16" height="10" rx="2"/><path d="M8 11V7a4 4 0 0 1 8 0"/>',
  external: '<path d="M13 4h7v7m0-7-10 10m8-1v6H5V6h6"/>',
  megaphone: '<path d="M3 9h5l11-5v16L8 15H3Zm5 6 2 6"/>',
  close: '<path d="m6 6 12 12M18 6 6 18"/>',
};
const sfIcon = (n) =>
  '<svg class="sf-icon" viewBox="0 0 24 24" aria-hidden="true">' +
  icons[n] +
  "</svg>";

function appendIcon(parent, name) {
  parent.insertAdjacentHTML("beforeend", sfIcon(name));
}
function meter(parent) {
  const track = ui.node("div", parent, "", "sf-meter");
  return ui.node("i", track);
}
function uiClose(parent) {
  const close = ui.button(parent, "", ui.close);
  close.className = "sf-close";
  close.setAttribute("aria-label", "Закрыть");
  appendIcon(close, "close");
}
function splitPages(parent, journal = false) {
  const book = ui.node(
    "div",
    parent,
    "",
    journal ? "sf-book sf-journal" : "sf-book",
  );
  return ["left", "right"].map((side) => {
    const page = ui.node("section", book, "", "sf-page " + side);
    page.tabIndex = 0;
    return page;
  });
}
function showReward(reward, claim) {
  const panel = ui.open("", true, "sf-reward");
  ui.node("div", panel, reward.label, "sf-eyebrow");
  const art = ui.node("div", panel, "", "sf-reward-art");
  for (const [i, [x, y]] of [
    [12, 21],
    [84, 16],
    [9, 73],
    [88, 70],
    [25, 7],
    [72, 87],
  ].entries()) {
    const spark = ui.node("span", art, "✦", "sf-spark");
    spark.setAttribute("aria-hidden", "true");
    Object.assign(spark.style, {
      left: x + "%",
      top: y + "%",
      animationDelay: i * 0.19 + "s",
    });
  }
  ui.image(art, reward.art, reward.name);
  ui.node("h1", panel, reward.name);
  ui.text(panel, reward.description);
  ui.button(panel, reward.action, claim);
}

function showResult(summary, counts, finish) {
  const [title, atmosLabel, sourcesLabel, unlocked, detail] = summary;
  const panel = ui.open("", true, "sf-result");
  panel.className = "sf-stack";
  ui.node("h1", panel, title);
  const atmosphere = ui.node("section", panel, "", "sf-stat");
  ui.node("small", atmosphere, atmosLabel.replace(/\s+\+?\d+%$/, ""));
  const total = ui.node("strong", atmosphere, "0%");
  const bar = meter(atmosphere);
  const before = counts.before ?? 0;
  bar.style.width = before + "%";
  const sources = ui.node("section", panel, "", "sf-stat");
  ui.node("small", sources, sourcesLabel.replace(/\s+\d+\/\d+$/, ""));
  const row = ui.node("div", sources, "", "sf-between");
  ui.node("strong", row, `${counts.sources} / 3`);
  const marks = ui.node("span", row);
  for (let i = 0; i < 3; i++) {
    const mark = ui.node("span", marks);
    mark.style.color = i < counts.sources ? "var(--sf-gold)" : "#6e6079";
    appendIcon(mark, "zap");
  }
  if (unlocked) {
    const unlock = ui.node("div", panel, "", "sf-unlock");
    appendIcon(unlock, "unlock");
    ui.node("span", unlock, unlocked);
  }
  if (detail) ui.text(panel, detail);
  ui.button(panel, "Продолжить", finish);
  const reduced = matchMedia("(prefers-reduced-motion: reduce)").matches;
  const started = performance.now();
  function animate(now) {
    if (!panel.isConnected || !questDialog.open) return;
    const fraction = reduced ? 1 : Math.min(1, (now - started) / 900);
    const value = Math.round(before + (counts.atmosphere - before) * fraction);
    total.textContent = `${before}% → ${value}%`;
    bar.style.width = value + "%";
    if (fraction < 1) requestAnimationFrame(animate);
  }
  requestAnimationFrame(animate);
}
