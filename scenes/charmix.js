function collectedCharms() {
  return finalData.charmix.items.filter((item) =>
    gameState.charmix?.includes(item.id),
  );
}
function charmixGraphic(parent, item) {
  const img = ui.node("img", parent);
  img.src = finalAsset("charmix/" + item.asset.split("/").at(-1));
  img.alt = "";
  return img;
}
function updateCharmixHud() {
  const button = $("hudCharms");
  const items = collectedCharms();
  button.hidden = !items.length;
  button.replaceChildren();
  if (items.length) {
    charmixGraphic(button, items.at(-1));
    ui.node("span", button, `Шармиксы · ${items.length}/10`);
  }
}
function handleCharmix(action) {
  if (!action?.startsWith("charmix:")) return false;
  const item = finalData.charmix.items.find(
    (item) => action === "charmix:" + item.id,
  );
  if (!item || gameState.charmix?.includes(item.id)) return true;
  gameState.charmix ??= [];
  gameState.charmix.push(item.id);
  checkpoint();
  updateCharmixHud();
  notify(
    item.name,
    "Новый шармикс",
    finalAsset("charmix/" + item.asset.split("/").at(-1)),
  );
  return true;
}
function renderCharmixes(ctx, t) {
  for (const item of finalData.charmix.items) {
    if (isBlockedRoom(item.room) || gameState.charmix?.includes(item.id))
      continue;
    const image = finalImage("charmix/" + item.asset.split("/").at(-1));
    if (!image.naturalWidth) continue;
    const [x, y] = item.position;
    ctx.save();
    ctx.globalAlpha = 0.83 + 0.17 * Math.sin(t * 2 + x);
    ctx.shadowColor = "#d1fee7";
    ctx.shadowBlur = 3 + 2 * Math.cos(t * 2 + x);
    ctx.drawImage(image, x - 14, y - 14, 28, 28);
    ctx.restore();
  }
}
function openCharmixCollection() {
  const found = collectedCharms();
  const panel = ui.open("Коллекция шармиксов");
  ui.text(panel, found.length + " / 10");
  meter(panel).style.width = found.length * 10 + "%";
  const grid = ui.node("div", panel, "", "charmix-grid");
  for (const item of finalData.charmix.items) {
    const cell = ui.node("div", grid, "", "q2-card");
    const image = charmixGraphic(cell, item);
    if (found.includes(item)) ui.text(cell, item.name);
    else {
      image.className = "charmix-unknown";
      ui.text(cell, "?");
    }
  }
  if (found.length === 10)
    ui.button(panel, "Коллекция собрана!", openCharmixFinal);
}
function openCharmixFinal() {
  gameState.charmixFinalSeen = true;
  checkpoint();
  const data = finalData.charmix.completion;
  const panel = ui.open(data.title, false, "charmix-final");
  ui.text(panel, data.intro);
  const row = ui.node("div", panel, "", "q2-columns");
  for (const nom of data.nominations) {
    const card = ui.node("div", row, "", "q2-card");
    charmixGraphic(
      card,
      finalData.charmix.items.find((i) => i.name === nom.name),
    );
    ui.heading(card, nom.name);
    ui.text(card, nom.description);
  }
  ui.text(panel, data.outro);
  const footer = ui.node("div", panel, "", "charmix-final-action");
  finalLink(footer, data.button, data.url).classList.remove("secondary");
}
function tickCharmix() {
  if (
    !finaleRunning &&
    !questDialog.open &&
    !statsOpen &&
    !activityType &&
    !gameState.charmixFinalSeen &&
    collectedCharms().length === 10
  )
    openCharmixFinal();
}
