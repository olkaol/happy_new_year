function galleryBoard(ui, quest) {
  const { gallery } = quest.data;
  const { layout, exhibits } = gallery;
  const state = quest.state;
  let observed = 0,
    selected = null,
    dragged = null,
    feedback = "";
  const panel = ui.open("Галерея УКС");
  const tabs = ui.node("nav", panel, "", "sf-tabs");
  const grid = ui.node("div", panel, "", "sf-gallery-grid");
  const visual = ui.node("div", grid);
  const shelf = ui.art(
    visual,
    "gallery/" + layout.shelf.replace("assets/", ""),
    "Стеллаж",
  );
  const side = ui.node("div", grid);
  const footer = ui.node("div", panel, "", "sf-gallery-foot");
  const mode = () => state.galleryNoteRead && state.galleryMode === "puzzle";
  function switchMode(next) {
    state.galleryMode = next;
    selected = null;
    quest.commit();
    render();
  }
  function swap(from, to) {
    if (state.gallerySolved) return;
    [state.gallery[from], state.gallery[to]] = [
      state.gallery[to],
      state.gallery[from],
    ];
    selected = null;
    feedback = "";
    quest.commit();
    render();
  }
  function render() {
    const puzzle = mode();
    for (const node of [tabs, side, footer]) node.replaceChildren();
    shelf.querySelectorAll("button").forEach((button) => button.remove());
    ui.button(tabs, "Экспонаты", () => switchMode("inspect")).setAttribute(
      "aria-pressed",
      !puzzle,
    );
    if (state.galleryNoteRead)
      ui.button(tabs, "Восстановить экспозицию", () =>
        switchMode("puzzle"),
      ).setAttribute("aria-pressed", puzzle);

    state.gallery.forEach((id, i) => {
      const exhibit = exhibits.find((item) => item.id === id);
      const slot = layout.slots[i];
      const b = ui.button(shelf, "", () => {
        if (!puzzle) {
          observed = i;
          render();
        } else if (!state.gallerySolved) {
          if (selected === null) {
            selected = i;
            render();
          } else swap(selected, i);
        }
      });
      b.className = "q-slot";
      b.classList.toggle("selected", i === (puzzle ? selected : observed));
      b.setAttribute("aria-label", exhibit.name);
      b.dataset.slot = i;
      Object.assign(b.style, {
        left: (slot.x / layout.shelfSize.width) * 100 + "%",
        top: (slot.y / layout.shelfSize.height) * 100 + "%",
        width: (layout.spriteDisplaySize / layout.shelfSize.width) * 100 + "%",
      });
      ui.image(b, "gallery/exhibits/" + id + ".png", "");
      b.draggable = puzzle && !state.gallerySolved;
      b.ondragstart = (event) => {
        dragged = i;
        event.dataTransfer.setData("text/plain", String(i));
      };
      b.ondragend = () => {
        dragged = null;
      };
      b.ondragover = (event) => {
        if (dragged !== null) event.preventDefault();
      };
      b.ondrop = (event) => {
        event.preventDefault();
        if (dragged !== null) swap(dragged, i);
        dragged = null;
      };
    });
    if (!state.gallerySolved)
      ui.text(
        footer,
        puzzle ? gallery.controls.puzzle : gallery.controls.inspect,
      );
    if (puzzle) {
      side.className = "";
      ui.note(side, "Заметки хранителя", gallery.note, gallery.clues);
      ui.text(
        footer,
        state.gallerySolved ? "Экспозиция восстановлена" : feedback,
        "q-feedback",
      );
      if (state.gallerySolved) return;
      ui.button(footer, "Проверить", () => {
        if (state.gallery.every((item, i) => item === layout.solution[i])) {
          state.gallerySolved = true;
          quest.queue("discovery");
          quest.commit();
          gameAudio.effect("success");
          render();
          setTimeout(() => {
            if (panel.isConnected) ui.close();
          }, 950);
        } else {
          gameAudio.effect("error");
          feedback =
            gallery.failures[
              Math.min(state.galleryAttempts++, gallery.failures.length - 1)
            ];
          quest.commit();
          render();
        }
      });
      if (state.galleryAttempts >= 3)
        ui.button(footer, "Подсказка", () =>
          ui.inlineHint(footer, "galleryHint"),
        );
    } else {
      const exhibit = exhibits.find(
        (item) => item.id === state.gallery[observed],
      );
      side.className = "sf-detail";
      ui.image(
        side,
        "gallery/exhibits/" + exhibit.id + ".png",
        "",
        "sf-exhibit",
      );
      ui.heading(side, exhibit.name);
      ui.text(side, exhibit.description);
      if (exhibit.url && /^https?:\/\//i.test(exhibit.url)) {
        const link = ui.node(
          "a",
          side,
          "Изучить подробнее",
          "sf-btn secondary",
        );
        link.href = exhibit.url;
        link.target = "_blank";
        link.rel = "noopener noreferrer";
        appendIcon(link, "external");
      } else ui.button(side, "Изучить подробнее", () => {}).disabled = true;
      if (!state.galleryNoteRead && !state.galleryNoticed) {
        ui.text(footer, gallery.notice);
        state.galleryNoticed = true;
        quest.commit();
      }
    }
  }
  render();
}
