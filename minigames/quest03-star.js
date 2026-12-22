async function openStarConstructor(state) {
  const locked = Boolean(state.starHung);
  const draft = locked ? state.star : (state.starDraft ??= { color: "teal", qualities: [] });
  const panel = ui.open("Создай свою новогоднюю звезду", false, "star-workshop");
  ui.text(panel, "На общей ёлке появится что-то именно от тебя.");
  const grid = ui.node("div", panel, "", "q3-star-layout");
  const frame = ui.node("section", grid, "", "q3-star-frame");
  const preview = ui.node("canvas", frame, "", "q3-star-preview");
  preview.width = preview.height = 320;
  preview.setAttribute("aria-label", "Предпросмотр звезды");
  ui.heading(frame, "Твоя особенная звезда");
  ui.text(frame, "Выбери качества, и звезда оживёт.");
  const controls = ui.node("section", grid, "", "q3-star-controls");
  const image = finalImage("star.png");
  const readyImage = image.decode();
  questViewAssets.wait(readyImage);
  try {
    await readyImage;
  } catch {
    if (panel.isConnected) ui.text(controls, "Не удалось загрузить звезду. Открой мастерскую снова.");
    return;
  }
  if (!panel.isConnected || !questDialog.open) return;
  const ctx = preview.getContext("2d");
  const ready = () => draft.qualities.length === 3;
  const download = ui.button(frame, "Скачать PNG", () => {
    preview.toBlob((blob) => {
      if (!blob) return;
      const url = URL.createObjectURL(blob);
      const link = document.createElement("a");
      link.href = url;
      link.download = "UKS_personal_star.png";
      link.click();
      setTimeout(() => URL.revokeObjectURL(url), 2000);
    });
  });

  function selectColor(color) {
    draft.color = color.id;
    update();
  }
  function selectQuality(quality) {
    draft.qualities = draft.qualities.includes(quality.id)
      ? draft.qualities.filter((id) => id !== quality.id)
      : [...draft.qualities, quality.id];
    update();
  }
  ui.heading(controls, "Цвет");
  const colors = ui.node("div", controls, "", "q3-swatches");
  const colorButtons = finalData.star.colors.map((color) => {
    const button = ui.button(colors, "", () => selectColor(color));
    button.className = "q3-swatch";
    button.style.setProperty("--star-color", color.hex);
    button.setAttribute("aria-label", color.name);
    button.title = color.name;
    button.disabled = locked;
    return [color, button];
  });
  const heading = ui.node("div", controls, "", "sf-between");
  ui.heading(heading, "Выбери 3 качества");
  const count = ui.node("strong", heading);
  ui.text(controls, "Что ты привносишь в жизнь нашей команды? Каждое качество добавит свою деталь к звезде.");
  const qualities = ui.node("div", controls, "", "q3-qualities");
  const qualityButtons = finalData.star.icons.map((quality) => {
    const button = ui.button(qualities, quality.label, () => selectQuality(quality));
    button.classList.add("q3-quality");
    const icon = ui.node("canvas", button);
    icon.width = icon.height = 24;
    icon.setAttribute("aria-hidden", "true");
    drawStarQuality(icon.getContext("2d"), quality, 12, 12, 2);
    button.prepend(icon);
    return [quality, button];
  });
  const footer = ui.node("div", controls, "", "q-actions");
  const save = ui.button(footer, "Забрать украшение", () => {
    if (locked || !ready()) return;
    state.star = {
      color: draft.color,
      qualities: [...draft.qualities],
      png: preview.toDataURL("image/png"),
    };
    applyFinalEvent("celebration_unlocked");
    positionPartyGuests();
    checkpoint();
    ui.close();
  });
  save.hidden = locked;
  const reset = ui.button(footer, "Сбросить", () => {
    draft.color = "teal";
    draft.qualities = [];
    update();
  });
  reset.classList.add("secondary");
  reset.hidden = locked;
  function refresh() {
    ctx.clearRect(0, 0, 320, 320);
    ctx.drawImage(paintPersonalStar(image, draft), 0, 0);
    for (const [color, button] of colorButtons) {
      button.setAttribute("aria-pressed", color.id === draft.color);
    }
    for (const [quality, button] of qualityButtons) {
      const selected = draft.qualities.includes(quality.id);
      button.setAttribute("aria-pressed", selected);
      button.disabled = locked || (!selected && ready());
    }
    count.textContent = draft.qualities.length + " из 3";
    save.disabled = download.disabled = !ready();
  }
  function update() {
    checkpoint();
    refresh();
  }
  refresh();
}
