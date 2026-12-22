const toastStack = document.createElement("div");
toastStack.className = "game-toasts sf-toast-area";
toastStack.setAttribute("role", "status");
document.body.append(toastStack);
const pendingNotices = [];
let displayedNotice;
let noticeTimer;
let noticesPaused = false;
function notify(text, category, image) {
  pendingNotices.push({ text, category, image });
  if (!toastStack.firstChild) displayNotice();
}
function displayNotice() {
  if (noticesPaused || displayedNotice) return;
  const notice = pendingNotices.shift();
  if (!notice) return;
  displayedNotice = notice;
  const labels = questData.uiText.notifications;
  const category = labels[notice.category] ?? notice.category;
  const [tone, icon] = {
    [labels.item]: ["success", "cable"],
    [labels.newTask]: ["success", "scroll"],
    [labels.completedTask]: ["success", "check"],
    [labels.energy]: ["success", "zap"],
    "Новый шармикс": ["success", "check"],
  }[category] ?? ["new", "scroll"];
  const toast = document.createElement("div");
  toast.className = "sf-toast appear " + tone;
  const symbol = document.createElement("span");
  symbol.className = "sf-toast-icon";
  if (notice.image) {
    toast.classList.add("sf-toast-with-image");
    const img = document.createElement("img");
    img.src = notice.image;
    img.alt = "";
    symbol.append(img);
  } else appendIcon(symbol, icon);
  const content = document.createElement("div");
  if (category) {
    const label = document.createElement("small");
    label.textContent = category;
    content.append(label);
  }
  const text = document.createElement("strong");
  text.textContent = notice.text;
  content.append(text);
  toast.append(symbol, content);
  toastStack.append(toast);
  noticeTimer = setTimeout(() => {
    displayedNotice = null;
    toast.remove();
    displayNotice();
  }, 2300);
}
function positionNotifications(dialog) {
  noticesPaused = Boolean(dialog);
  if (noticesPaused && displayedNotice) {
    clearTimeout(noticeTimer);
    pendingNotices.unshift(displayedNotice);
    displayedNotice = null;
    toastStack.replaceChildren();
  }
  if (!noticesPaused) displayNotice();
}

let taskTimer;
let tasksOpenedByPlayer = false;
function expandTasks(open) {
  $("taskToggle").setAttribute("aria-expanded", open);
  $("taskChevron").innerHTML = sfIcon(open ? "up" : "down");
  $("taskList").hidden = !open;
  $("currentTask").hidden = open;
}
function installProgressHud() {
  const hud = document.createElement("section");
  hud.className = "sf-hud";
  hud.innerHTML = `<section class="sf-panel sf-quest"><button id="taskToggle" class="sf-quest-toggle" aria-expanded="false">${sfIcon("scroll")}<span class="sf-quest-title"><span id="hudQuestName"></span><small id="taskCount"></small></span><span id="taskChevron"></span></button><div class="sf-meter"><i id="hudQuestMeter"></i></div><div class="sf-current" id="currentTask"></div><ol class="sf-tasklist" id="taskList" hidden></ol><div class="sf-current" id="hudNextDay" hidden></div></section><div class="sf-energy-side"><div class="sf-panel sf-energy">${sfIcon("zap")}<div><strong id="hudEnergy"></strong><small>Энергия</small></div></div><button class="sf-panel sf-energy" id="hudCharms" hidden aria-label="Коллекция шармиксов"></button></div>`;
  $("view").append(hud);
  $("hudCharms").onclick = openCharmixCollection;
  $("hudQuestName").textContent = questData.config.title;
  $("taskToggle").onclick = () => {
    tasksOpenedByPlayer =
      $("taskToggle").getAttribute("aria-expanded") === "false";
    clearTimeout(taskTimer);
    expandTasks(tasksOpenedByPlayer);
  };
  expandTasks(false);
  drawStats();
}
function formatGoal(config, key) {
  const name = config.goals[key];
  const place = config.locations?.[key];
  return place ? name + " · " + place : name;
}
function currentStoryTarget() {
  const stage = quest03Stage();
  if (stage)
    return {
      robot: "robot",
      plan: "quest03_plan",
      star: "grant_puzzle",
      tree: "decorate_tree",
    }[stage];
  if (gameState.quest02?.arrivalDone)
    return quest02Data.config.targets[quest02Goal(gameState.quest02)];
  return questData.config.targets[quest.goal()];
}
function updateTasks() {
  const order = Object.keys(questData.config.goals).filter(
    (key) => key !== "complete",
  );
  const timer = $("hudNextDay");
  const waiting =
    gameState.quest02?.quest2Complete && !gameState.quest03
      ? dayWaitText(gameState.quest02.completedAt)
      : quest.state.quest1Complete
        ? quest02WaitingText()
        : "";
  if (timer.textContent !== waiting) {
    timer.textContent = waiting;
    timer.hidden = !waiting;
  }
  const third = quest03Stage();
  if (third) {
    const steps = Object.keys(finalData.quest.goals);
    const index = third === "complete" ? steps.length : steps.indexOf(third);
    $("hudQuestName").textContent = finalData.quest.title;
    $("currentTask").textContent = quest03Task();
    const available = Math.min(index + 1, steps.length);
    $("taskCount").textContent = `Задания · ${index}/${available}`;
    $("hudQuestMeter").style.width = (index / available) * 100 + "%";
    const list = $("taskList");
    const revision = third + ":" + gameState.quest03.talked.length;
    if (list.dataset.step !== revision) {
      list.replaceChildren();
      list.dataset.step = revision;
      for (const [i, step] of steps.slice(0, available).entries()) {
        const li = document.createElement("li");
        li.className = i < index ? "done" : "active";
        appendIcon(li, i < index ? "check" : "circle");
        const label = document.createElement(i < index ? "s" : "span");
        label.textContent =
          i === index ? quest03Task() : finalData.quest.goals[step];
        li.append(label);
        list.append(li);
      }
    }
    return;
  }
  if (gameState.quest02?.arrivalDone) {
    const current = quest02Goal(gameState.quest02);
    const goals = quest02Data.config.goals;
    const keys = Object.keys(goals);
    const completed =
      current === "complete" ? keys.length : keys.indexOf(current);
    const available = Math.min(completed + 1, keys.length);
    $("hudQuestName").textContent = quest02Data.config.title;
    $("currentTask").textContent =
      formatGoal(quest02Data.config, current) ?? quest02Data.config.sourceTitle;
    if ($("taskList").dataset.step !== current) {
      $("taskList").dataset.step = current;
      $("taskCount").textContent = `Задания · ${completed}/${available}`;
      $("hudQuestMeter").style.width = (completed / available) * 100 + "%";
      $("taskList").replaceChildren();
      for (const [index, key] of keys.slice(0, available).entries()) {
        const done = index < completed;
        const row = document.createElement("li");
        row.className = done ? "done" : "active";
        appendIcon(row, done ? "check" : "circle");
        const label = document.createElement(done ? "s" : "span");
        label.textContent = formatGoal(quest02Data.config, key);
        row.append(label);
        $("taskList").append(row);
      }
    }
    return;
  }
  const step = quest.goal();
  const index = step === "complete" ? order.length : order.indexOf(step);
  const available = quest.state.done.intro
    ? Math.min(index + 1, order.length)
    : 0;
  const done = available ? index : 0;
  const tasks = $("taskList");
  const previous = tasks.dataset.step;
  const revision = available ? step : "";
  $("currentTask").textContent = available
    ? formatGoal(questData.config, step) +
      (step === "exploration"
        ? ` · ${quest.state.explored.length}/2 — ${questData.config.explorationHint}`
        : step === "secret"
          ? " · " + questData.config.secretHint
          : "")
    : "";
  if (previous === revision) return;
  tasks.closest(".sf-quest").hidden = !available;
  if (previous !== undefined && !dev) {
    const earlier = order.indexOf(previous);
    if (earlier >= 0 && done > earlier)
      notify(questData.config.goals[previous], "completedTask");
    if (available && index < order.length) {
      notify(questData.config.goals[step], "newTask");
      if (!tasksOpenedByPlayer) {
        clearTimeout(taskTimer);
        expandTasks(true);
        taskTimer = setTimeout(() => {
          if (!tasksOpenedByPlayer) expandTasks(false);
        }, 2600);
      }
    }
  }
  tasks.dataset.step = revision;
  $("taskCount").textContent = `Задания · ${done}/${available}`;
  $("hudQuestMeter").style.width =
    (available ? (done / available) * 100 : 0) + "%";
  tasks.replaceChildren();
  for (const [i, key] of order.slice(0, available).entries()) {
    const entry = document.createElement("li");
    entry.className = i < done ? "done" : "active";
    appendIcon(entry, i < done ? "check" : "circle");
    const text = document.createElement(i < done ? "s" : "span");
    text.textContent =
      formatGoal(questData.config, key) +
      (key === "secret" && i === done
        ? " · " + questData.config.secretHint
        : "");
    entry.append(text);
    tasks.append(entry);
  }
}
