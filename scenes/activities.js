let activityViewController;
let activityType = null,
  filmIndex = 0,
  arcadeSeq = [],
  arcadeProgress = 0,
  arcadePhase = "idle",
  arcadeTimer = null;
const symbols = ["❄", "✦", "◆"];
const CFG = config,
  movies = CFG.movies;
let uploadedThumb = null,
  currentInspect = "",
  inspectIndex = 0,
  inspectObject = null,
  inspectedExhibits = new Set(),
  snowParts = new Set(),
  npcReaction = {},
  ornamentMade = false,
  treeDecorated = false;
try {
  const saved = localStorage.getItem("uks_movies_i5");
  if (dev && saved) {
    const a = JSON.parse(saved);
    if (
      Array.isArray(a) &&
      a.length &&
      a.every(
        (x) => typeof x.title === "string" && typeof x.review === "string",
      )
    )
      movies.splice(0, movies.length, ...a);
  }
} catch (e) {}
const actions = {
  museum_exhibit: {
    title: "Экспонаты УКС",
    heading: "Изучить экспонаты",
    art: "source_sheets/gallery_shelf.png",
    text: "Выбери один из девяти экспонатов. Названия и истории пока демонстрационные.",
  },
  museum_note: {
    title: "Записка в галерее",
    heading: "Записка на столе",
    text: CFG.museum_note,
  },
  gratitude_inspect: {
    title: "Стол благодарностей",
    heading: "Книга благодарностей",
    art: "assets/furniture/gratitude_book.png",
    text: CFG.gratitude_pages[0],
    button: "Осмотреть устройство",
  },
  grant_puzzle: {
    title: "Мастерская гранта",
    heading: "Рабочий стол",
    text: "На столе лежат схемы, инструменты и материалы. Здесь будет задание мастерской.",
    button: "Изучить чертёж",
  },
  mix_snowmen: {
    title: "Кухня снеговиков",
    heading: "Собрать снеговика",
    text: "Демонстрация сборки помощника. Добавь три компонента по очереди.",
    button: "Добавить компонент",
  },
  ...dialogues,
  elevator: {
    title: "Лифт",
    heading: "Этаж УКС",
    text: "Ты уже на секретном этаже.",
    button: "Закрыть",
  },
  decorate_tree: {
    title: "Ёлка",
    heading: "Новогоднее пространство",
    text: "Тестовое украшение. Сюжетный финал подключим отдельно.",
    button: "Повесить украшение",
  },
  make_ornament: {
    title: "Стол украшений",
    heading: "Создать украшение",
    text: "Здесь можно подготовить украшение для ёлки.",
    button: "Создать",
  },
};
function renderInspect() {
  const a = actions[currentInspect];
  let art = a.art || (a.portrait ? "npc/" + a.portrait : inspectObject?.path),
    heading = a.heading,
    txt = a.text;
  $("inspectArt").src = SOURCES[art] || "";
  $("inspectArt").style.display = art ? "block" : "none";
  $("inspectHeading").textContent = heading;
  $("inspectText").textContent = txt;
  $("exhibitChoices").style.display =
    currentInspect === "museum_exhibit" ? "grid" : "none";
  for (let i = 0; i < 9; i++)
    $("exhibit" + i).textContent =
      (inspectedExhibits.has(i) ? "✓ " : "") +
      (i + 1) +
      " · " +
      CFG.exhibits[i];
  const book = currentInspect === "gratitude_inspect";
  $("inspectPrev").style.display = book ? "block" : "none";
  $("inspectNext").style.display = book ? "block" : "none";
  if (book) {
    $("inspectHeading").textContent =
      "Книга · страница " +
      (inspectIndex + 1) +
      " / " +
      CFG.gratitude_pages.length;
    $("inspectText").textContent = CFG.gratitude_pages[inspectIndex];
  }
  $("inspectAction").style.display = a.button ? "block" : "none";
  $("inspectAction").textContent = a.button || "";
  $("inspectResult").textContent = "";
}
function selectExhibit(i) {
  inspectedExhibits.add(i);
  $("inspectArt").src = SOURCES["source_sheets/gallery_exhibit_" + i + ".png"];
  $("inspectHeading").textContent = CFG.exhibits[i];
  $("inspectText").textContent =
    "Экспонат " +
    (i + 1) +
    " · описание будет добавлено из утверждённых материалов.";
  for (let j = 0; j < 9; j++)
    $("exhibit" + j).textContent =
      (inspectedExhibits.has(j) ? "✓ " : "") +
      (j + 1) +
      " · " +
      CFG.exhibits[j];
}
for (let i = 0; i < 9; i++) $("exhibit" + i).onclick = () => selectExhibit(i);
$("inspectPrev").onclick = () => {
  inspectIndex =
    (inspectIndex + CFG.gratitude_pages.length - 1) %
    CFG.gratitude_pages.length;
  renderInspect();
};
$("inspectNext").onclick = () => {
  inspectIndex = (inspectIndex + 1) % CFG.gratitude_pages.length;
  renderInspect();
};
$("inspectAction").onclick = () => {
  const id = currentInspect,
    result = $("inspectResult");
  if (id === "gratitude_inspect") {
    $("inspectArt").src = SOURCES[inspectObject.path];
    $("inspectHeading").textContent = "Устройство на столе";
    result.textContent =
      "Место подключения подготовлено. Сюжетную связь с книгой добавим после утверждения.";
  } else if (id === "grant_puzzle")
    result.textContent = "Чертёж осмотрен. Условия задания будут в сценарии.";
  else if (id === "mix_snowmen") {
    const parts = ["Снег", "Морковь", "Шарф"];
    if (snowParts.size < 3) snowParts.add(parts[snowParts.size]);
    result.textContent =
      [...snowParts].join(" · ") +
      (snowParts.size === 3 ? " — помощник собран! (демо)" : "");
  } else if (["ghost", "sysadmin", "robot", "colleague"].includes(id)) {
    npcReaction[id] = { pose: "happy", until: elapsed + 4 };
    const portrait = "npc/" + id + "/portraits/happy.png";
    if (SOURCES[portrait]) $("inspectArt").src = SOURCES[portrait];
    result.textContent = dialogues[id].reply;
    if (id === "colleague") {
      if (explorationAction(inspectObject.id, "colleague")) {
        result.textContent = questData.config.exploration.colleague.text;
      } else if (awardActivity(inspectObject.id, CFG.colleague_reward))
        result.textContent += " +4 энергии";
    }
  } else if (id === "elevator") {
    closeActivity();
  } else if (id === "make_ornament") {
    ornamentMade = true;
    result.textContent = "Украшение готово!";
  } else if (id === "decorate_tree") {
    if (ornamentMade) {
      treeDecorated = true;
      result.textContent = "Украшение на ёлке!";
    } else result.textContent = "Сначала создай украшение на столе.";
  }
};
function renderFilm() {
  const f = movies[filmIndex];
  $("filmTitle").textContent = f.title + (f.year ? " (" + f.year + ")" : "");
  $("filmPosterPlaceholder").hidden = Boolean(f.image);
  $("filmLink").hidden = !f.url;
  $("filmLink").href = f.url ?? "";
  $("filmReview").textContent = f.review;
  $("filmNumber").textContent =
    "Фильм " + (filmIndex + 1) + " / " + movies.length;
  $("filmThumb").hidden = !f.image;
  $("filmThumb").src = f.image || "";
  if (dev) syncFilmEditor(f);
}
function switchFilm(delta) {
  filmIndex = (filmIndex + delta + movies.length) % movies.length;
  renderFilm();
}
function closeActivity() {
  activityViewController?.abort();
  activityType = null;
  clearTimeout(arcadeTimer);
  arcadePhase = "idle";
  $("activityOverlay").classList.remove("open");
  keys.clear();
  c.focus();
}
function openActivity(type, obj = null) {
  activityType = type;
  keys.clear();
  const overlay = $("activityOverlay");
  activityViewController?.abort();
  activityViewController = new AbortController();
  prepareWindowAssets(overlay.querySelector(".activity-panel"), activityViewController.signal);
  overlay.classList.add("open");
  const title =
    {
      movie_list: "Кинозал",
      scream_booth: "Комната крика",
      arcade: "Снежный код",
    }[type] || actions[type]?.title;
  $("activityTitle").textContent = title;
  for (const [id, t] of [
    ["cinemaContent", "movie_list"],
    ["boothContent", "scream_booth"],
    ["arcadeContent", "arcade"],
  ])
    $(id).classList.toggle("hidden", type !== t);
  $("inspectContent").classList.toggle("hidden", !actions[type]);
  if (actions[type]) {
    currentInspect = type;
    inspectObject = obj;
    inspectIndex = 0;
    if (type === "ghost")
      npcReaction.ghost = { pose: "boo", until: elapsed + 2 };
    renderInspect();
  }
  if (type === "movie_list") renderFilm();
  if (type === "scream_booth") {
    $("boothResult").textContent = "";
    $("boothAction").disabled = false;
  }
  if (type === "arcade") {
    $("arcadeInstructions").textContent =
      "Запомни " +
      CFG.arcade.length +
      " символов, затем повтори их в правильном порядке.";
    clearTimeout(arcadeTimer);
    arcadePhase = "idle";
    $("arcadePattern").textContent = "❄ ✦ ◆";
    $("arcadeResult").textContent = "";
    $("arcadeBegin").disabled = false;
    setArcadeKeys(false);
  }
  $("activityClose").focus();
}
function awardActivity(id, n) {
  if ((refreshCooldown.get(id) || 0) > elapsed) return false;
  refreshCooldown.set(id, elapsed + CFG.cooldown_seconds);
  changeEnergy(n);
  return true;
}
$("activityClose").onclick = closeActivity;
$("filmPrev").onclick = () => switchFilm(-1);
$("filmNext").onclick = () => switchFilm(1);
$("boothAction").onclick = () => {
  const ok = awardActivity("scream_booth", CFG.booth_reward);
  $("boothResult").textContent = ok
    ? "А-а-а! Стало легче. + " + CFG.booth_reward + " энергии."
    : "Ты уже сделал перерыв. Попробуй немного позже.";
  $("boothAction").disabled = true;
};
