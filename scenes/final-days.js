const finalImages = {};
function finalImage(path) {
  if (!finalImages[path]) {
    const image = new Image();
    image.src = finalAsset(path);
    finalImages[path] = image;
  }
  return finalImages[path];
}

function finalLink(parent, label, url) {
  const link = ui.node("a", parent, label, "sf-btn secondary");
  link.href = url;
  link.target = "_blank";
  link.rel = "noopener noreferrer";
  return link;
}
function applyFinalEvent(event) {
  if (!gameState.events.includes(event)) gameState.events.push(event);
  applyQuestEvents(WORLD, gameState.events);
  sync();
}
function rewardView(number, done) {
  const reward = finalData.rewards.find((item) => item.quest === number);
  gameState.playedRewardSounds ??= [];
  if (!gameState.playedRewardSounds.includes(number)) {
    gameState.playedRewardSounds.push(number);
    checkpoint();
    gameAudio.effect("final_magic");
  }
  showReward(
    {
      ...reward,
      label: "Новое украшение",
      art: "final/rewards/" + reward.asset,
      action: "Забрать",
    },
    done,
  );
}
function rewardSummary(number, done, detail = "") {
  const r = finalData.rewards.find((item) => item.quest === number);
  showResult(
    [
      r.resultTitle,
      "Атмосфера поддержки",
      "Источники энергии",
      r.unlock,
      detail,
    ],
    {
      ...statsValues(),
      before: r.before,
      atmosphere: r.after,
      sources: number,
    },
    done,
  );
}
function dayWaitText(completedAt) {
  const seconds = Math.ceil(
    (completedAt + finalData.days.delaySeconds * 1000 - Date.now()) / 1000,
  );
  if (!Number.isFinite(seconds) || seconds <= 0) return "";
  return (
    "До следующего дня: " +
    [Math.floor(seconds / 60), seconds % 60]
      .map((n) => String(n).padStart(2, "0"))
      .join(":")
  );
}
function quest03Stage() {
  const q = gameState.quest03;
  if (!q || !q.arrivalDone) return null;
  if (q.starHung) return "complete";
  if (q.star) return "tree";
  if (q.workshopMessage) return "star";
  if (q.planningUnlocked) return "plan";
  if (q.introDone) return "voices";
  return "robot";
}
function quest03Task() {
  const stage = quest03Stage();
  const labels = finalData.quest.goals;
  if (stage === "voices") {
    const talked = gameState.quest03.talked;
    const locations = {
      sysadmin: "Сисадмин — опенспейс 2",
      colleague: "Коллега — переговорная 1",
      ghost: "БУ — библиотека",
      ded_moroz: "Дед Мороз — лобби",
    };
    return (
      labels.voices +
      " · " +
      talked.length +
      "/4 · " +
      Object.keys(locations)
        .filter((id) => !talked.includes(id))
        .map((id) => locations[id])
        .join("; ")
    );
  }
  return labels[stage] ?? "Все источники энергии восстановлены";
}
function setQuest03(changes, goal) {
  Object.assign(gameState.quest03, changes);
  checkpoint();
  if (goal) notify(finalData.quest.goals[goal], "newTask");
}
const quest03Names = {
  robot: "Робот",
  ghost: "БУ",
  ded_moroz: "Дед Мороз",
  sysadmin: "Сисадмин",
  colleague: "Коллега",
};
function quest03Dialogue(data, finish, options = {}) {
  showDialogue(
    { ...data, title: quest03Names[data.actor] },
    { finish, ...options },
  );
}
function quest03Tick() {
  if (
    devStoryPaused ||
    finaleRunning ||
    !gameState.quest02?.quest2Complete ||
    !gameState.quest02.resultSeen ||
    (questDialog.open && !advancingDialogue) ||
    activityType ||
    statsOpen
  )
    return;
  const previous = gameState.quest02;
  if (!Number.isFinite(previous.completedAt)) {
    previous.completedAt = Date.now();
    checkpoint();
  }
  if (!gameState.quest03) {
    const skip = dev && new URLSearchParams(location.search).has("no-day-wait");
    if (
      !skip &&
      Date.now() < previous.completedAt + finalData.days.delaySeconds * 1000
    )
      return;
    gameState.quest03 = { talked: [] };
    gameAudio.day(3);
    checkpoint();
  }
  const q = gameState.quest03,
    d = finalData.dialogues;
  if (!q.arrivalDone)
    return quest03Dialogue(d.arrival, () =>
      setQuest03({ arrivalDone: true }, "robot"),
    );
  if (q.introDone && q.talked.length === 4 && !q.planningUnlocked)
    return quest03Dialogue(d.planning, () =>
      setQuest03({ planningUnlocked: true }, "plan"),
    );
  if (q.planSolved && !q.workshopMessage) {
    if (!q.planMessage)
      return quest03Dialogue(d.planDone, () =>
        setQuest03({ planMessage: true }),
      );
    return quest03Dialogue(d.planWorkshop, () =>
      setQuest03({ workshopMessage: true }, "star"),
    );
  }
  if (activeRoom === "grant" && q.workshopMessage && !q.grantSeen) {
    const panel = ui.open("Грант УКС");
    ui.text(panel, finalData.quest.grant);
    finalLink(panel, "Подробнее о Гранте УКС", questData.config.grant.url);
    setQuest03({ grantSeen: true });
    return;
  }
  if (q.star && !q.starMessage)
    return quest03Dialogue(d.starDone, () =>
      setQuest03({ starMessage: true }, "tree"),
    );
  if (q.starHung && !q.finalSceneComplete) finishTreeReveal();
  if (q.starHung && !q.finalDialogue)
    return quest03Dialogue(d.final, () => setQuest03({ finalDialogue: true }));
  if (q.finalDialogue && !q.rewardTaken) {
    return rewardView(3, () => {
      gameState.ornaments ??= [];
      if (!gameState.ornaments.includes("ideas_ornament"))
        gameState.ornaments.push("ideas_ornament");
      setQuest03({ rewardTaken: true, rewardGranted: true });
      ui.close();
    });
  }
  if (q.rewardTaken && !q.resultSeen)
    return rewardSummary(3, () => {
      setQuest03({ resultSeen: true });
      ui.close();
    });
  if (q.resultSeen && !q.finaleSeen) showTeamFinale();
}
function showTeamFinale() {
  const panel = ui.open("С наступающим Новым годом!", true);
  for (const line of finalData.dialogues.team.split("\n")) ui.text(panel, line);
  const close = () => {
    setQuest03({ finaleSeen: true });
    ui.close();
  };
  ui.button(panel, "Продолжить", close);
  ui.button(panel, "Хочу получить ачивку", () => {
    close();
    openAchievement();
  }).classList.add("ghost", "achievement-option");
}
function canClaimAchievement() {
  return gameState.quest03?.finaleSeen && statsValues().sources === 3 &&
    statsValues().atmosphere === 100;
}
function openAchievement() {
  if (!canClaimAchievement()) return;
  const state = gameState.quest03;
  if (!state.achievementCode) {
    const alphabet = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";
    const letters = Array.from(crypto.getRandomValues(new Uint8Array(8)),
      (value) => alphabet[value & 31]).join("");
    setQuest03({ achievementCode: `UKS-${letters.slice(0, 4)}-${letters.slice(4)}` });
  }
  const panel = ui.open("Твоя заслуженная ачивка", false, "achievement-panel");
  ui.text(panel, "Скопируй свой индивидуальный код и укажи его в форме на Стаффе, чтобы получить ачивку за прохождение игры");
  const code = ui.node("input", panel, "", "sf-input achievement-code");
  code.readOnly = true;
  code.value = state.achievementCode;
  code.setAttribute("aria-label", "Индивидуальный код");
  const actions = ui.node("div", panel, "", "q-actions");
  const status = ui.text(panel, "", "q-feedback");
  ui.button(actions, "Скопировать код", async () => {
    try {
      await navigator.clipboard.writeText(code.value);
      status.textContent = "Код скопирован";
    } catch {
      code.focus();
      code.select();
      let copied = false;
      try { copied = document.execCommand("copy"); } catch {}
      status.textContent = copied ? "Код скопирован" : "Код выделен. Нажми Ctrl+C или ⌘C.";
    }
  });
  finalLink(actions, "Перейти к форме", finalData.quest.awardForm);
  ui.button(actions, "Вернуться в офис", ui.close).classList.add("ghost");
}
function talkQuest03Robot(q) {
  const d = finalData.dialogues;
  if (!q.robotAnswerSeen)
    return quest03Dialogue(d.intro, () => {
      setQuest03({ robotAnswerSeen: true });
      talkQuest03Robot(q);
    });
  if (!q.surveySeen)
    return quest03Dialogue(
      d.survey,
      () => {
        setQuest03({ surveySeen: true });
        talkQuest03Robot(q);
      },
      {
        decorate(panel, text) {
          if (text.includes("Голос внутреннего клиента"))
            finalLink(panel, "Поделиться своим мнением", finalData.quest.survey);
        },
      },
    );
  quest03Dialogue(d.thoughts, () => setQuest03({ introDone: true }, "voices"));
}
function handleQuest03Action(action) {
  const q = gameState.quest03;
  if (!q?.arrivalDone) return false;
  const d = finalData.dialogues;
  if (q.quest3Complete && d.greetings[action]) {
    quest03Dialogue({ actor: action, emotion: ["robot", "ded_moroz"].includes(action) ? "happy" : "neutral",
      lines: [d.greetings[action]] }, () => {}, { preview: true });
    return true;
  }
  if (action === "robot" && !q.introDone) {
    talkQuest03Robot(q);
    return true;
  }
  if (q.introDone && d.contacts[action] && !q.starHung) {
    const [first, second] = d.contacts[action];
    quest03Dialogue(
      first,
      () =>
        quest03Dialogue(second, () => {
          if (!q.talked.includes(action))
            setQuest03({ talked: [...q.talked, action] });
        }),
      { preview: true },
    );
    return true;
  }
  if (action === "quest03_plan") {
    if (q.planningUnlocked) openOfficePlan(q);
    else message(finalData.quest.draft);
    return true;
  }
  if (action === "grant_puzzle" && q.workshopMessage) {
    openStarConstructor(q);
    return true;
  }
  if (action === "decorate_tree" && q.star) {
    if (q.starHung) {
      if (q.finaleSeen) showTeamFinale();
      return true;
    }
    finalImage("decorated_tree.png");
    const panel = ui.open("Ёлка");
    const picture = ui.node("img", panel, "", "q3-tree-preview");
    picture.src = q.star.png;
    picture.alt = "Твоя звезда";
    ui.button(panel, "Повесить звезду", () => {
      if (q.starHung) return;
      setQuest03({ starHung: true });
      ui.close();
      startTreeCelebration();
    });
    return true;
  }
  return false;
}

function positionPartyGuests() {
  if (!gameState.quest03?.star) return;
  for (const [id, [x, y]] of Object.entries(finalData.quest.guestPositions)) {
    const actor = objectsById.get(id);
    const feet = actorFeet(actor);
    const dx = x - feet.x,
      dy = y - feet.y;
    actor.draw[0] += dx;
    actor.draw[1] += dy;
    actor.x += dx;
    actor.y += dy;
    actor.depth += dy;
    actor.room = "celebration";
    const marker = WORLD.markers.find((m) => m.id === id);
    marker.x += dx;
    marker.y += dy;
    marker.room = actor.room;
  }
}
let treeStarted = -Infinity;
let finaleRunning = false;
function finishTreeReveal() {
  recordSource("quest_03");
  setQuest03({ finalSceneComplete: true, quest3Complete: true });
}
async function startTreeCelebration() {
  finaleRunning = true;
  document.body.classList.add("finale-playing");
  keys.clear();
  const overlay = ui.node("dialog", document.body, "", "tree-finale");
  const announcement = ui.node("div", overlay, "", "tree-announcement");
  announcement.setAttribute("aria-live", "polite");
  overlay.addEventListener("cancel", (event) => event.preventDefault());
  overlay.showModal();
  const wait = (ms) => new Promise((resolve) => setTimeout(resolve, ms));
  const reduced = matchMedia("(prefers-reduced-motion: reduce)").matches;
  for (const text of ["1…", "2…", "3…", "Ёлочка, гори!"]) {
    announcement.textContent = text;
    await wait(790);
  }
  announcement.textContent = "";
  overlay.classList.add("blackout");
  gameAudio.effect("final_blackout");
  await wait(900);
  treeStarted = performance.now();
  finishTreeReveal();
  gameAudio.glow();
  overlay.classList.remove("blackout");
  await wait(reduced ? 300 : 800);
  overlay.classList.add("revealed");
  const heading = ui.node("h1", announcement);
  const [discovered, source] = finalData.dialogues.system.split(". ");
  ui.node("span", heading, discovered + ".");
  ui.node("span", heading, source);
  await wait(2500);
  ui.button(announcement, "Далее", () => {
    overlay.close();
    overlay.remove();
    document.body.classList.remove("finale-playing");
    finaleRunning = false;
  }).focus();
}
let renderedStar;
function renderFinalTree(ctx, object, rect) {
  const q = gameState.quest03;
  if (!q?.star) return false;
  const [x, y, w, h] = rect;
  if (q.finalSceneComplete) {
    const light = ctx.createRadialGradient(x + w / 2, y + h * 0.48, 0,
      x + w / 2, y + h * 0.48, w * 0.85);
    light.addColorStop(0, "#ffe09d7a");
    light.addColorStop(1, "#ffe09d00");
    ctx.fillStyle = light;
    ctx.fillRect(x - w / 2, y - h / 5, w * 2, h * 1.4);
    const decorated = finalImage("decorated_tree.png");
    if (decorated.naturalWidth) {
      const height = w * decorated.naturalHeight / decorated.naturalWidth;
      ctx.drawImage(decorated, x, y + h - height, w, height);
    } else drawAsset(object.path, ...rect);
    if (!matchMedia("(prefers-reduced-motion: reduce)").matches) {
      const dt = (performance.now() - treeStarted) / 1000;
      if (dt < 3.8) {
        const colors = ["#9ae6dd", "#ffd58a", "#e2a8cf"];
        for (let i = 0; i < 36; i++) {
          ctx.fillStyle = colors[i % 3];
          ctx.fillRect(
            x + ((i * 37) % 175) + Math.sin(dt * 5 + i) * 20,
            y - 80 + dt * 76 + ((i * 19) % 115), 4, 5);
        }
      }
    }
  } else drawAsset(object.path, ...rect);
  if (q.starHung) {
    if (renderedStar?.src !== q.star.png) {
      renderedStar = new Image();
      renderedStar.src = q.star.png;
    }
    if (renderedStar.naturalWidth)
      ctx.drawImage(renderedStar, x + w / 2 - 26, y - 27, 52, 52);
  }
  for (const [i, id] of ["support_ornament", "together_ornament"].entries()) {
    if (!gameState.ornaments?.includes(id)) continue;
    const picture = finalImage("rewards/" + finalData.rewards[i].asset);
    if (!picture.naturalWidth) continue;
    ctx.drawImage(
      picture,
      x + w * (i === 0 ? 0.34 : 0.58),
      y + h * (i === 0 ? 0.55 : 0.66),
      19,
      19,
    );
  }
  return true;
}
