function openOfficePlan(state) {
  const { people, jobs, times, notes, messages, intro, hint } = finalData.plan;
  const plan = (state.schedule ??= {
    people: Array(5).fill(null),
    jobs: Array(5).fill(null),
    attempts: 0,
  });
  const cards = { people, jobs };
  const panel = ui.open("План подготовки к празднику", false, "holiday-plan");
  let selected,
    feedback = "";
  const entry = (kind, id) => cards[kind].find((card) => card.id === id);
  function transfer(kind, id, index) {
    if (state.planSolved || !entry(kind, id)) return;
    const source = plan[kind].indexOf(id);
    const old = plan[kind][index];
    if (source === index) {
      selected = null;
      return render();
    }
    if (source >= 0) plan[kind][source] = index < 0 ? null : old;
    if (index >= 0) plan[kind][index] = id;
    selected = null;
    feedback = "";
    checkpoint();
    render();
  }
  function card(parent, kind, id) {
    const data = entry(kind, id);
    const name = id === "P" ? gameState.profile.name : data.name;
    const b = ui.button(parent, name, () => {
      selected = selected?.id === id ? null : { kind, id };
      render();
    });
    b.classList.add("secondary", "q3-plan-card");
    b.dataset.card = id;
    b.setAttribute("aria-pressed", selected?.id === id);
    b.disabled = Boolean(state.planSolved);
    b.draggable = !state.planSolved;
    b.ondragstart = (e) => {
      selected = { kind, id };
      e.dataTransfer.setData("text/plain", id);
    };
    b.ondragend = () => {
      selected = null;
    };
    if (kind === "jobs") ui.node("small", b, "до " + data.deadline);
    else if (id === "P") {
      const canvas = ui.node("canvas", b);
      canvas.width = canvas.height = 128;
      avatar(
        canvas.getContext("2d"),
        { x: 64, y: 120, dir: "front", frame: 0 },
        false,
        false,
        0,
      );
      b.prepend(canvas);
    } else {
      const img = ui.node("img", b);
      img.src = SOURCES[`npc/${data.portrait}/portraits/neutral.png`];
      img.alt = "";
      b.prepend(img);
    }
    return b;
  }
  function dropZone(node, kind, index) {
    node.ondragover = (e) => {
      if (selected?.kind === kind) e.preventDefault();
    };
    node.ondrop = (e) => {
      if (selected?.kind === kind) {
        e.preventDefault();
        transfer(kind, selected.id, index);
      }
    };
  }
  function render() {
    panel.replaceChildren();
    ui.text(panel, intro);
    const row = ui.node("div", panel, "", "q3-plan");
    const schedule = ui.node("section", row, "", "q3-plan-paper");
    const filled = [...plan.people, ...plan.jobs].filter(Boolean).length;
    ui.heading(schedule, "Расписание · " + filled + "/10");
    const table = ui.node(
      "div",
      schedule,
      "",
      state.planSolved ? "q3-schedule sf-unlock" : "q3-schedule",
    );
    for (const title of ["Время", "Участник", "Задача"]) ui.node("small", table, title);
    for (const [index, time] of times.entries()) {
      ui.node("strong", table, time);
      for (const kind of ["people", "jobs"]) {
        const cell = ui.node("div", table, "", "q3-slot");
        cell.dataset.kind = kind;
        cell.dataset.slot = index;
        const id = plan[kind][index];
        if (id) {
          const b = card(cell, kind, id);
          const click = b.onclick;
          b.onclick = () =>
            selected?.kind === kind && selected.id !== id
              ? transfer(kind, selected.id, index)
              : click();
        } else {
          ui.button(cell, kind === "people" ? "Участник" : "Задача", () => {
            if (selected?.kind === kind) transfer(kind, selected.id, index);
          }).classList.add("ghost");
        }
        dropZone(cell, kind, index);
      }
    }
    const aside = ui.node("aside", row, "", "q3-notes q3-plan-paper");
    ui.heading(aside, "Заметки после разговоров");
    for (const [actor, name, text] of notes) {
      const note = ui.node("div", aside, "", "q3-note");
      portrait(note, { actor, emotion: "neutral", title: name });
      ui.node("strong", note, name);
      ui.text(note, text);
    }
    ui.text(aside, finalData.plan.noteFooter, "q3-note-footer");
    if (state.planSolved) {
      ui.text(schedule, "План согласован", "sf-unlock");
      ui.button(schedule, "Готово", ui.close);
      return;
    }
    for (const kind of ["people", "jobs"]) {
      ui.heading(schedule, kind === "people" ? "Участники" : "Задачи");
      const pool = ui.node("div", schedule, "", "q3-plan-pool");
      for (const data of cards[kind].filter(
        (data) => !plan[kind].includes(data.id),
      ))
        card(pool, kind, data.id);
      ui.button(
        pool,
        kind === "people" ? "Вернуть участника" : "Вернуть задачу",
        () => {
          if (selected?.kind === kind) transfer(kind, selected.id, -1);
        },
      ).classList.add("ghost");
      dropZone(pool, kind, -1);
    }
    ui.text(schedule, "Перетащи карточку в ячейку или выбери её кликом, затем нажми нужное место. Карточку можно снять или переставить.");
    ui.text(schedule, feedback, "q-feedback").setAttribute("role", "status");
    const actions = ui.node("div", schedule, "", "q-actions");
    ui.button(actions, "Проверить", () => {
      const outcome = validateOfficePlan(plan.people, plan.jobs, jobs);
      gameAudio.effect(outcome === "ok" ? "success" : "error");
      if (outcome === "ok") state.planSolved = true;
      else {
        plan.attempts++;
        feedback = messages[outcome];
      }
      checkpoint();
      render();
    });
    ui.button(actions, "Сбросить", () => {
      plan.people.fill(null);
      plan.jobs.fill(null);
      selected = null;
      feedback = "";
      checkpoint();
      render();
    }).classList.add("secondary");
    if (plan.attempts >= 3)
      ui.button(actions, "Подсказка", () => {
        schedule.querySelector(".q-feedback").textContent = hint;
      }).classList.add("secondary");
  }
  render();
}
