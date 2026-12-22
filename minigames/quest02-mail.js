function quest02Image(parent, path, alt, className = "") {
  const img = ui.node("img", parent, "", className);
  img.src = quest02Asset(path);
  img.alt = alt;
  img.draggable = false;
  return img;
}

function openMailInvestigation(state) {
  const mail = quest02Data.mail;
  if (state.mailSolved && !state.mailReplyRead) return openMailReply(state);
  const form = (state.mailForm ??= {
    cause: null,
    routes: [],
    logs: [],
    action: null,
  });
  const documents = [
    { id: "log", label: "Журнал отправлений", request: "Запросить журнал" },
    { id: "codes", label: "Справочник кодов" },
    { id: "change", label: "Отчёт об обновлении", request: "Получить отчёт" },
    {
      id: "scope",
      label: "Справочник внешних маршрутов",
      request: "Получить сводку",
    },
  ];
  const panel = ui.open("Изучи материалы и составь обращение в серверную", false, "mail-investigation");
  const grid = ui.node("div", panel, "", "q2-columns");
  const docs = ui.node("section", grid, "", "q2-card");
  const report = ui.node("section", grid, "", "q2-card");
  let feedback;
  function setField(key, value) {
    if (state.mailSolved) return;
    form[key] = value;
    checkpoint();
  }
  function changeCheck(key, id, checked) {
    const next = new Set(form[key]);
    if (checked) next.add(id);
    else next.delete(id);
    setField(key, [...next]);
    updateCounts();
  }
  function table(parent, headers, rows, selection) {
    const scroll = ui.node("div", parent, "", "q2-table-scroll");
    const table = ui.node("table", scroll, "", "q2-table");
    const header = ui.node("tr", ui.node("thead", table));
    if (selection) ui.node("th", header, "Выбор");
    for (const text of headers) ui.node("th", header, text).scope = "col";
    const body = ui.node("tbody", table);
    for (const row of rows) {
      const tr = ui.node("tr", body);
      if (selection) {
        const input = ui.node("input", ui.node("td", tr));
        input.type = "checkbox";
        input.setAttribute("aria-label", row.id);
        input.checked = form[selection].includes(row.id);
        input.disabled = Boolean(state.mailSolved);
        input.onchange = () => {
          changeCheck(selection, row.id, input.checked);
          tr.classList.toggle("selected", input.checked);
        };
        tr.classList.toggle("selected", input.checked);
        tr.onclick = (event) => {
          if (event.target !== input && !input.disabled) input.click();
        };
      }
      for (const field of row.fields) ui.node("td", tr, field);
    }
  }
  function showDocument(id) {
    state.mailTab = id;
    checkpoint();
    renderDocument();
  }
  function renderDocument() {
    docs.replaceChildren();
    const nav = ui.node("nav", docs, "", "sf-tabs q2-wrap");
    const current =
      documents.find((doc) => doc.id === state.mailTab) ?? documents[0];
    for (const doc of documents) {
      const b = ui.button(nav, doc.label, () => showDocument(doc.id));
      b.classList.add("secondary");
      b.setAttribute("aria-pressed", doc === current);
    }
    if (current.request && !state.documents.includes(current.id)) {
      ui.button(docs, current.request, () => {
        if (!state.documents.includes(current.id))
          state.documents.push(current.id);
        checkpoint();
        renderDocument();
      });
      return;
    }
    state.mailViewed ??= [];
    if (!state.mailViewed.includes(current.id)) {
      state.mailViewed.push(current.id);
      checkpoint();
    }
    const paper = ui.node("div", docs, "", "q2-document");
    ui.heading(paper, current.label);
    if (mail.documentNotes[current.id]) ui.text(paper, mail.documentNotes[current.id]);
    if (current.id === "log") {
      table(
        paper,
        ["№", "Участник", "Направление", "ID Деда Мороза в письме", "Статус"],
        mail.logs.map((row) => ({
          id: row.id,
          fields: [row.id, row.party, row.direction, row.mailId, row.status],
        })),
        "logs",
      );
    } else if (current.id === "scope") {
      table(
        paper,
        ["Участник", "ID в справочнике", "Состояние"],
        mail.routes.map((row) => ({
          id: row.id,
          fields: [row.party, row.code, row.state],
        })),
        "routes",
      );
    } else if (current.id === "codes") {
      const codes = ui.node("dl", paper, "", "q2-mail-codes");
      for (const [code, description] of mail.codes) {
        ui.node("dt", codes, code);
        ui.node("dd", codes, description);
      }
    } else ui.text(paper, mail.report);
  }
  function selectField(parent, label, key, values) {
    const field = ui.node("label", parent, label, "q2-field");
    const select = ui.node("select", field, "", "sf-input");
    ui.node("option", select, "Выберите вариант").value = "";
    for (const [index, text] of values.entries())
      ui.node("option", select, text).value = String(index);
    select.value = form[key] ?? "";
    select.disabled = Boolean(state.mailSolved);
    select.onchange = () =>
      setField(key, select.value === "" ? null : Number(select.value));
  }
  ui.heading(report, "Обращение в Северную почтовую службу");
  selectField(report, "1. Причина проблемы", "cause", mail.causes);
  const routeCount = ui.text(report, "");
  const selectedRoutes = ui.node("div", report, "", "q2-chips");
  ui.button(report, "Открыть справочник маршрутов ›", () => showDocument("scope")).classList.add("ghost");
  const logCount = ui.text(report, "");
  const selectedLogs = ui.node("div", report, "", "q2-chips");
  ui.button(report, "Открыть журнал отправлений ›", () => showDocument("log")).classList.add("ghost");
  function updateCounts() {
    routeCount.textContent =
      "2. Затронутые записи маршрутов · " + form.routes.length;
    logCount.textContent =
      "3. Примеры ошибочных отправлений · " + form.logs.length;
    for (const [key, root, rows] of [
      ["routes", selectedRoutes, mail.routes],
      ["logs", selectedLogs, mail.logs],
    ]) {
      root.replaceChildren();
      if (!form[key].length)
        ui.text(root, key === "routes" ? "Выбери строки в справочнике." : "Выбери строки в журнале.");
      for (const id of form[key]) {
        const row = rows.find((item) => item.id === id);
        const label =
          key === "routes"
            ? row.party + " · " + row.code + " · " + row.state
            : "№" + row.id + " · " + row.party;
        const chip = ui.button(
          root,
          label + (state.mailSolved ? "" : " ×"),
          () => {
            changeCheck(key, id, false);
            renderDocument();
          },
        );
        chip.classList.add("secondary");
        chip.disabled = Boolean(state.mailSolved);
      }
    }
  }
  updateCounts();
  selectField(report, "4. Необходимое действие", "action", mail.actions);
  const button = ui.button(
    report,
    "Передать в Северную почтовую службу",
    () => {
      if (state.mailSolved) return;
      const failure = checkMail(form, mail.solution);
      if (failure) {
        gameAudio.effect("error");
        const hint = mail.hints[failure];
        feedback.replaceChildren();
        portrait(feedback, {
          actor: "ghost",
          emotion: hint.emotion,
          title: "БУ",
        });
        ui.text(feedback, hint.text);
        feedback.hidden = false;
        return;
      }
      gameAudio.effect("success");
      advanceQuest02({ mailSolved: true });
      report.classList.add("q2-mail-solved");
      openMailReply(state);
    },
  );
  button.disabled = Boolean(state.mailSolved);
  feedback = ui.node("div", report, "", "q2-mail-hint");
  feedback.setAttribute("role", "status");
  feedback.hidden = true;
  if (state.mailSolved) ui.text(report, "Обращение обработано", "sf-unlock");
  renderDocument();
}
function openMailReply(state) {
  const panel = ui.open("Входящее письмо");
  const card = ui.node("article", panel, "", "q2-card q2-mail-solved");
  ui.heading(card, "Северная почтовая служба");
  ui.text(card, quest02Data.mail.success);
  ui.button(card, "Закрыть письмо", () => {
    if (state.mailSolved && !state.mailReplyRead)
      advanceQuest02({ mailReplyRead: true });
    ui.close();
  });
}
