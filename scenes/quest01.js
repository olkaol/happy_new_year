let questViewController;
let questViewSignal;
let questViewAssets;
const questDialog = document.createElement("dialog");
questDialog.className = "q-dialog";
questDialog.setAttribute("aria-label", "Следы поддержки");
document.body.append(questDialog);
const quest = createQuest01(questData, {
  save: gameState,
  energy: changeEnergy,
  notice: message,
  checkpoint,
  apply(events, completed) {
    refreshQuestAccess(events);
    const hadSource = stats.sources.has("quest_01");
    if (completed) stats.sources.add("quest_01");
    else stats.sources.delete("quest_01");
    if (hadSource !== completed) drawStats();
  },
});
function refreshQuestAccess(events) {
  applyQuestEvents(WORLD, events);
}
const ui = {
  node(tag, parent, text = "", cls = "") {
    const n = document.createElement(tag);
    n.className = cls;
    n.textContent = text;
    parent.append(n);
    return n;
  },
  text(parent, text, cls) {
    const n = this.node("p", parent, text, cls);
    if (cls === "q-feedback") n.setAttribute("role", "status");
    return n;
  },
  heading(parent, text, url) {
    const h = this.node("h2", parent);
    if (url?.startsWith("https://")) {
      const a = this.node("a", h, text);
      a.href = url;
      a.target = "_blank";
      a.rel = "noopener noreferrer";
    } else h.textContent = text;
    return h;
  },
  button(parent, label, action) {
    const b = this.node("button", parent, label);
    b.type = "button";
    b.className = "sf-btn";
    b.onclick = action;
    return b;
  },
  image(parent, path, alt, cls = "") {
    const img = this.node("img", parent, "", cls);
    img.src = questAsset(path);
    img.alt = alt;
    img.draggable = false;
    return img;
  },
  art(parent, path, alt) {
    const box = this.node("div", parent, "", "q-art");
    this.image(box, path, alt, "q-base");
    return box;
  },
  note(
    parent,
    title,
    paragraphs,
    clues = [],
    tail = "",
    orientation = "portrait",
  ) {
    const paper = this.node(
      "div",
      parent,
      "",
      "sf-paper sf-paper-" + orientation,
    );
    const body = this.node("div", paper, "", "sf-paper-content");
    body.tabIndex = 0;
    if (title) this.heading(body, title);
    for (const text of paragraphs.filter(Boolean)) this.text(body, text);
    if (clues.length) this.list(body, clues);
    if (tail) this.text(body, tail);
    return paper;
  },
  list(parent, entries, start = 1) {
    const list = this.node("ol", parent);
    list.start = start;
    for (const entry of entries) this.node("li", list, entry);
  },
  open(title, locked = false, variant = "") {
    keys.clear();
    questViewController?.abort();
    questViewController = new AbortController();
    questViewSignal = questViewController.signal;
    questDialog.className = "q-dialog sf-panel ornate " + variant;
    questDialog.replaceChildren();
    questDialog.dataset.locked = String(locked);
    if (title) {
      const bar = this.node("div", questDialog, "", "sf-modal-title");
      this.heading(bar, title);
      if (!locked) uiClose(bar);
    }
    const body = this.node("section", questDialog);
    if (dev && locked) {
      this.button(body, "К инструментам", () => {
        devStoryPaused = true;
        const resume = document.querySelector("#devStoryToggle");
        if (resume) resume.textContent = "Продолжить сюжет";
        ui.close();
      }).classList.add("ghost", "dev-exit");
    }
    questViewAssets = prepareWindowAssets(questDialog, questViewSignal);
    if (!questDialog.open) questDialog.showModal();
    positionNotifications(questDialog);
    questDialog.scrollTop = 0;
    return body;
  },
  close() {
    keys.clear();
    questViewController?.abort();
    positionNotifications();
    questDialog.close();
    c.focus();
  },
  inlineHint(parent, id) {
    if (parent.querySelector(".q-hint")) return;
    const hint = this.node("div", parent, "", "q-hint");
    portrait(hint, questData.dialogues[id]);
    this.text(hint, questData.dialogues[id].lines[0]);
  },
};
// Canvas input resumes after native modal focus leaves the dialog.
questDialog.addEventListener("cancel", (event) => {
  event.preventDefault();
  if (questDialog.dataset.locked !== "true") ui.close();
});
function portrait(parent, dialogue) {
  const img = ui.node("img", parent, "", "q-portrait");
  img.alt =
    dialogue.title ?? (dialogue.actor === "robot" ? "Робот" : "Сисадмин");
  img.src =
    SOURCES[`npc/${dialogue.actor}/portraits/${dialogue.emotion}.png`] ??
    SOURCES[`npc/${dialogue.actor}/portraits/neutral.png`];
  return img;
}
function questDialogue(id, preview = false, override = null) {
  const dialogue = override ?? questData.dialogues[id];
  showDialogue(
    { ...dialogue, title: dialogue.actor === "robot" ? "Робот" : "Сисадмин" },
    {
      preview,
      finish: () => {
        if (!preview && id !== "early") quest.finish(id);
      },
    },
  );
}
function officeDialogue(action) {
  const npc = dialogues[action];
  const object = WORLD.objects.find((o) => o.asset === action);
  const isExploring = action === "colleague" && !quest.state.galleryOpened;
  showDialogue(
    {
      actor: action,
      title: npc.title,
      emotion: "neutral",
      lines: [
        npc.text,
        isExploring ? questData.config.exploration.colleague.text : npc.reply,
      ],
    },
    {
      preview: true,
      finish() {
        npcReaction[action] = { pose: "happy", until: elapsed + 4 };
        if (action === "colleague" && !explorationAction(object.id, action))
          awardActivity(object.id, CFG.colleague_reward);
      },
    },
  );
  return true;
}
function keeperNote() {
  const state = quest.state;
  const panel = ui.open("Заметки хранителя");
  ui.note(
    panel,
    "",
    questData.gallery.note,
    questData.gallery.clues,
    "",
    "landscape",
  );
  ui.button(
    ui.node("footer", panel, "", "sf-note-actions"),
    "Прочитано",
    () => {
      if (!state.galleryNoteRead) state.galleryMode = "puzzle";
      state.galleryNoteRead = true;
      quest.commit();
      ui.close();
    },
  );
}
function book(page = 0) {
  const panel = ui.open("Книга благодарностей");
  const { book: [introduction, grantNote], gratitudes } = questData.config;
  const longText = gratitudes[8];
  const split = longText.lastIndexOf(" ", Math.floor(longText.length / 2));
  const spreads = [
    null, gratitudes.slice(0, 2), null,
    gratitudes.slice(2, 4), gratitudes.slice(4, 6), gratitudes.slice(6, 8),
    [longText.slice(0, split), longText.slice(split)],
    gratitudes.slice(9),
  ];
  const [left, right] = splitPages(panel);
  const nav = ui.node("div", panel, "", "sf-doc-footer");
  if (page === 0) {
    ui.heading(left, "Книга благодарностей");
    for (const text of introduction) ui.text(left, text);
  } else if (page === 2) {
    const slip = ui.button(right, grantNote[1], () => {
      const note = ui.open("", true, "sf-grant-note");
      ui.note(note, "", grantNote, [], "", "landscape");
      ui.button(
        ui.node("div", note, "", "sf-grant-actions"),
        "Прочитано",
        () => {
          const state = quest.state;
          if (!state.bookNoteRead) {
            state.bookNoteRead = true;
            state.wireKitCollected = true;
            quest.diagnose();
            notify(questData.uiText.notifications.wireKit, "item");
          }
          book(page);
        },
      );
    });
    slip.className = "sf-grant-slip";
  } else {
    spreads[page].forEach((text, index) =>
      ui.text(index === 0 ? left : right, text, "sf-gratitude-text"));
  }
  if (page > 0) ui.button(nav, "← Предыдущая", () => book(page - 1)).classList.add("secondary");
  if (page + 1 < spreads.length) ui.button(nav, "Следующая →", () => book(page + 1));
  ui.node("small", nav, `Разворот ${page + 1} / ${spreads.length}`);
  ui.button(nav, "К столу", table).classList.add("secondary");
}
function experimentJournal(continueTo) {
  const panel = ui.open("Журнал испытаний");
  const [left, right] = splitPages(panel, true);
  const { clues, instructions } = questData.resonator;
  ui.heading(left, "Результаты последнего успешного испытания");
  ui.list(left, clues.slice(0, 4));
  ui.list(right, clues.slice(4), 5);
  ui.text(right, instructions);
  ui.button(
    ui.node("footer", panel, "", "sf-doc-footer"),
    quest.state.journalRead ? "К подключению" : "Прочитано",
    continueTo,
  );
}
function table() {
  const state = quest.state;
  const panel = ui.open("Стол в тайной комнате");
  const layout = questData.resonator.layout.table;
  const art = ui.art(
    panel,
    "resonator/" + layout.texture,
    "Деревянный стол с Резонатором",
  );
  function place(n, rect) {
    Object.assign(n.style, {
      left: (rect.x / layout.width) * 100 + "%",
      top: (rect.y / layout.height) * 100 + "%",
      width: (rect.width / layout.width) * 100 + "%",
      height: (rect.height / layout.height) * 100 + "%",
    });
  }
  if (state.sourceRestored) art.classList.add("q-powered");
  const bookButton = ui.button(art, "", () => book());
  bookButton.className = "q-overlay q-book";
  bookButton.setAttribute("aria-label", "Открыть книгу благодарностей");
  ui.image(bookButton, "resonator/" + layout.bookOverlay.texture, "");
  place(bookButton, layout.bookOverlay);
  const display = ui.button(
    art,
    state.sourceRestored ? "Связь установлена" : "Ошибка подключения",
    () => {
      state.resonatorInspected = true;
      quest.diagnose();
      feedback.textContent = state.sourceRestored
        ? "Энергия успешно передана"
        : "Передача энергии невозможна";
    },
  );
  const feedback = ui.text(panel, "", "q-feedback");
  display.className = "q-overlay q-display";
  place(display, layout.screen);
  const lamp = ui.node("div", art, "", "q-overlay q-lamp");
  place(lamp, layout.statusLamp);
  if (state.sourceRestored) {
    ui.node("div", art, "", "q-energy-flow");
    ui.text(panel, "Энергия успешно передана", "q-feedback");
  }
  if (state.repairedResonator && !state.sourceRestored)
    ui.button(panel, "Заменить Резонатор", () => {
      state.sourceRestored = true;
      quest.queue("final");
      quest.commit();
      gameAudio.effect("success");
      table();
      if (!matchMedia("(prefers-reduced-motion: reduce)").matches) {
        const current = questDialog.querySelector(".q-powered");
        setTimeout(() => {
          if (current?.isConnected) ui.close();
        }, 1400);
      }
    });
}
function workshop() {
  const state = quest.state;
  const panel = ui.open("Резонатор");
  const { layout, clues, instructions } = questData.resonator;
  ui.image(
    panel,
    "resonator/" + layout.texture,
    "Разобранный Резонатор",
    "q-workshop",
  );
  const controls = ui.node("div", panel, "", "q-actions");
  ui.button(controls, "Изучить журнал испытаний", () => {
    experimentJournal(() => {
      state.journalRead = true;
      quest.commit();
      workshop();
    });
  });
  if (state.journalRead && (state.wireKitCollected || state.repairedResonator))
    ui.button(controls, "Восстановить соединения", () =>
      resonatorBoard(ui, quest),
    );
}
function questAction(action) {
  if (handleCharmix(action) || handleQuest03Action(action)) return true;
  if (action === "ded_moroz") {
    talkToVisitor();
    return true;
  }
  if (handleQuest02Action(action)) return true;
  if (action === "scream_booth") {
    screamBooth();
    return true;
  }
  const state = quest.state;
  if (action === "robot") {
    if (state.queue.length) {
      questTick();
      return true;
    }
    return officeDialogue(action);
  }
  if (action === "colleague" || action === "ghost")
    return officeDialogue(action);
  if (action === "sysadmin") {
    if (state.workshopAccessGranted) return officeDialogue(action);
    questDialogue(state.diagnosed ? "access" : "early");
    return true;
  }
  if (action === "museum_note" && state.galleryOpened) keeperNote();
  else if (action === "museum_exhibit" && state.galleryOpened)
    galleryBoard(ui, quest);
  else if (action === "gratitude_inspect" && state.gallerySolved) table();
  else if (action === "grant_puzzle" && state.workshopAccessGranted) workshop();
  else
    return (
      !dev &&
      [
        "museum_note",
        "museum_exhibit",
        "gratitude_inspect",
        "grant_puzzle",
      ].includes(action)
    );
  return true;
}
let devStoryPaused = dev;
function questTick() {
  const state = quest.state;
  updateTasks();
  if (devStoryPaused || (questDialog.open && !advancingDialogue) || activityType || statsOpen) return;
  if (
    activeRoom === "gratitude" &&
    !state.quest1Complete &&
    state.gallerySolved &&
    !state.secretEntered
  ) {
    state.secretEntered = true;
    quest.queue("secret");
    quest.commit();
  }
  if (
    activeRoom === "grant" &&
    !state.quest1Complete &&
    state.workshopAccessGranted &&
    !state.grantSeen
  ) {
    const grant = questData.config.grant;
    const panel = ui.open("Мастерская гранта", true);
    ui.heading(panel, grant.title, grant.url);
    ui.text(panel, grant.description);
    ui.button(panel, grant.dismissLabel, () => {
      state.grantSeen = true;
      quest.commit();
      ui.close();
    });
    return;
  }
  const pending = state.queue[0];
  if (pending === "reward") {
    const reward = questData.uiText.reward;
    rewardView(1, () => {
      gameState.ornaments ??= [];
      if (!gameState.ornaments.includes(reward.id))
        gameState.ornaments.push(reward.id);
      quest.finish("reward");
      notify(reward.name, "item");
      ui.close();
    });
  } else if (pending === "summary") {
    rewardSummary(1, () => {
      quest.finish("summary");
      ui.close();
    });
  } else if (pending) questDialogue(pending);
}
function openRunMenu() {
  const panel = ui.open("Меню");
  ui.text(
    panel,
    dev
      ? "Сбросится только тестовый сеанс. Обычное сохранение останется."
      : "Новая игра удалит сохраненного персонажа и прогресс обоих квестов на этом адресе.",
  );
  const actions = ui.node("div", panel, "", "q-actions");
  ui.button(actions, "Отмена", ui.close).classList.add("secondary");
  ui.button(
    actions,
    dev ? "Сбросить тестовый сеанс" : "Начать новую игру",
    () => {
      if (!restartRun())
        ui.text(panel, "Браузер не разрешил удалить сохранение.", "q-feedback");
    },
  );
}
installProgressHud();
$("runMenu").onclick = openRunMenu;
function explorationAction(id, action) {
  if (!quest.state.done.intro || quest.state.galleryOpened) return false;
  if ((refreshCooldown.get(id) ?? 0) > elapsed) {
    message("Немного позже");
    return true;
  }
  if (!quest.explore(id, action)) return false;
  refreshCooldown.set(
    id,
    elapsed + (action === "work" ? CFG.cooldown_seconds : CFG.refreshSeconds),
  );
  return true;
}
