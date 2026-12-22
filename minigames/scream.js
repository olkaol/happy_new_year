function screamBooth() {
  const data = questData.uiText.scream;
  const { booth_reward: reward, booth_hits: limit } = CFG;
  const panel = ui.open("Комната крика", false, "sf-scream");
  panel.className = "sf-stack";
  const art = ui.node("div", panel, "", "sf-scream-art");
  const booth = WORLD.objects.find((o) => o.id === "booth_E_139");
  const cabin = ui.node("div", art, "", "sf-cabin");
  const picture = ui.node("img", cabin);
  picture.src = SOURCES[booth.path];
  picture.alt = "Кабинка крика";
  const interior = ui.node("div", cabin, "", "sf-cabin-interior");
  const hero = ui.node("canvas", interior, "", "sf-scream-avatar");
  hero.width = hero.height = 128;
  const ctx = hero.getContext("2d");
  ctx.imageSmoothingEnabled = false;
  avatar(ctx, { x: 64, y: 120, dir: "right", frame: 0 }, null, false, 0);
  const label = ui.node("div", art, data.labels[0], "sf-scream-label");
  const row = ui.node("div", panel, "", "sf-between");
  ui.node("small", row, "Сила крика");
  const value = ui.node("strong", row, "0%");
  const bar = meter(panel);
  const controls = ui.node("div", panel);
  const status = ui.node("small", panel, data.control);
  status.style.textAlign = "center";
  let hits = 0;
  let activeButton;
  function refresh() {
    const percent = Math.round((hits / limit) * 100);
    value.textContent = percent + "%";
    bar.style.width = percent + "%";
    label.textContent =
      data.labels[
        hits === limit
          ? 3
          : hits > (limit * 2) / 3
            ? 2
            : hits > limit / 4
              ? 1
              : 0
      ];
  }
  function start() {
    hits = 0;
    controls.replaceChildren();
    activeButton = ui.button(controls, data.action, push);
    appendIcon(activeButton, "megaphone");
    activeButton.focus();
    refresh();
  }
  function push() {
    if (hits >= limit) return;
    hits++;
    refresh();
    art.classList.remove("shake");
    void art.offsetWidth;
    art.classList.add("shake");
    const puff = ui.node("span", art, "", "sf-steam");
    puff.style.left = 43 + Math.random() * 14 + "%";
    puff.style.top = 22 + Math.random() * 18 + "%";
    setTimeout(() => puff.remove(), 1050);
    if (hits === limit) {
      changeEnergy(reward);
      controls.replaceChildren();
      const gain = ui.node("div", controls, "", "sf-unlock");
      appendIcon(gain, "zap");
      ui.node("span", gain, `+${reward} энергии за завершенную попытку`);
      ui.button(controls, data.again, start).classList.add("secondary");
      panel.tabIndex = -1;
      panel.focus();
    }
  }
  questDialog.addEventListener(
    "keydown",
    (event) => {
      if (!panel.isConnected || event.code !== "Space" || hits === limit)
        return;
      event.preventDefault();
      if (!event.repeat) push();
    },
    { signal: questViewSignal },
  );
  start();
}
