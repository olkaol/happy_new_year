function resonatorBoard(ui, quest) {
  const { layout, failures, controls } = quest.data.resonator;
  const state = quest.state;
  const panel = ui.open("Резонатор");
  const left = panel;
  const board = ui.art(
    left,
    "resonator/" + layout.texture,
    "Корпус Резонатора",
  );
  const svg = document.createElementNS("http://www.w3.org/2000/svg", "svg");
  svg.setAttribute("viewBox", `0 0 ${layout.width} ${layout.height}`);
  svg.classList.add("q-wires");
  board.append(svg);
  board.style.maxWidth = "720px";
  ui.text(left, controls);
  const feedback = ui.text(left, "", "q-feedback sf-wire-feedback");
  const buttons = ui.node("div", left, "", "q-actions");
  left.append(feedback);
  let selected = null,
    drag = null;
  function shape(tag, attrs, value) {
    const node = document.createElementNS(svg.namespaceURI, tag);
    for (const [key, val] of Object.entries(attrs)) node.setAttribute(key, val);
    if (value) node.textContent = value;
    svg.append(node);
    return node;
  }
  function hit(node, label, action) {
    if (state.repairedResonator) return;
    node.setAttribute("tabindex", 0);
    node.setAttribute("role", "button");
    node.setAttribute("aria-label", label);
    node.onkeydown = (event) => {
      if (event.key === "Enter" || event.key === " ") {
        event.preventDefault();
        action();
      }
    };
  }
  function assign(i, target) {
    if (target !== null) {
      const old = state.wires.indexOf(target);
      if (old !== -1) state.wires[old] = null;
    }
    state.wires[i] = target;
    selected = null;
    quest.commit();
    feedback.textContent = "";
    draw();
  }
  function draw() {
    svg.replaceChildren();
    board.classList.toggle("q-solved", !!state.repairedResonator);
    layout.starts.forEach((start, i) => {
      const end =
        drag?.i === i
          ? drag.point
          : (layout.targets[state.wires[i]] ?? {
              x: start.x + (i % 2 ? 34 : -34),
              y: start.y + 145 + (i % 3) * 16,
            });
      const d = `M${start.x} ${start.y} C${start.x - 45} ${start.y + 105},${end.x + 45} ${end.y - 85},${end.x} ${end.y}`;
      for (const [color, width] of [
        ["#151522", 19],
        [start.hex, 11],
      ])
        shape("path", {
          d,
          fill: "none",
          stroke: color,
          "stroke-width": width,
        });
      shape("circle", { cx: start.x, cy: start.y, r: 18, fill: start.hex });
      const handle = shape("circle", {
        cx: end.x,
        cy: end.y,
        r: 23,
        fill: start.hex,
        stroke: selected === i ? "#fff" : "#262531",
        "stroke-width": 5,
      });
      const select = () => {
        selected = i;
        draw();
        svg.querySelector("[data-socket]")?.focus();
      };
      hit(handle, "Провод " + (i + 1), select);
      handle.dataset.wire = i;
      handle.onpointerdown = (event) => {
        if (state.repairedResonator) return;
        event.preventDefault();
        selected = i;
        drag = { i, point: end, origin: point(event), moved: false };
        svg.setPointerCapture(event.pointerId);
        draw();
      };
    });
    layout.targets.forEach(({ x, y, id }, i) => {
      shape(
        "text",
        {
          x,
          y: layout.targetLabelY,
          fill: "#f2dec1",
          "text-anchor": "middle",
          "font-size": 28,
        },
        id,
      );
      const socket = shape("circle", {
        cx: x,
        cy: y,
        r: layout.snapRadius,
        fill: "transparent",
        stroke: selected === null ? "transparent" : "#a6bdc2",
        "stroke-width": 3,
      });
      socket.dataset.socket = i;
      const connect = () => {
        if (selected !== null) assign(selected, i);
      };
      hit(socket, "Разъем " + id, connect);
      socket.onclick = connect;
      if (state.wires.includes(i))
        socket.style.pointerEvents = selected === null ? "none" : "auto";
    });
  }
  function point(event) {
    return new DOMPoint(event.clientX, event.clientY).matrixTransform(
      svg.getScreenCTM().inverse(),
    );
  }
  svg.onpointermove = (event) => {
    if (!drag) return;
    drag.point = point(event);
    drag.moved ||=
      Math.hypot(drag.point.x - drag.origin.x, drag.point.y - drag.origin.y) >
      14;
    draw();
  };
  svg.onpointerup = (event) => {
    if (!drag) return;
    const { i, moved } = drag,
      p = point(event);
    drag = null;
    if (!moved) {
      draw();
      return;
    }
    const target = layout.targets.findIndex(
      ({ x, y }) => Math.hypot(x - p.x, y - p.y) <= layout.snapRadius,
    );
    assign(i, target === -1 ? null : target);
  };
  svg.onpointercancel = () => {
    drag = null;
    selected = null;
    draw();
  };
  function renderActions() {
    buttons.replaceChildren();
    if (state.repairedResonator) {
      feedback.classList.add("is-success");
      feedback.textContent =
        "Диагностика завершена. Все соединения восстановлены. Устройство готово к работе.";
      return;
    }
    ui.button(buttons, "Журнал испытаний", () =>
      experimentJournal(() => resonatorBoard(ui, quest)),
    ).classList.add("secondary");
    ui.button(buttons, "Сбросить", () => {
      state.wires.fill(null);
      selected = null;
      quest.commit();
      feedback.textContent = "";
      draw();
    }).classList.add("secondary");
    ui.button(buttons, "Проверить", () => {
      if (state.wires.includes(null)) {
        gameAudio.effect("error");
        feedback.textContent = "Не все соединения восстановлены.";
      } else if (
        layout.starts.every((wire, i) => wire.target - 1 === state.wires[i])
      ) {
        state.repairedResonator = true;
        state.wireKitCollected = false;
        quest.queue("repaired");
        quest.commit();
        gameAudio.effect("success");
        draw();
        renderActions();
        notify(questData.uiText.notifications.resonator, "item");
        ui.button(buttons, "Получен исправный Резонатор", ui.close);
      } else {
        gameAudio.effect("error");
        feedback.textContent =
          failures[Math.min(state.wireAttempts++, failures.length - 1)];
        quest.commit();
        renderActions();
      }
    });
    if (state.wireAttempts >= 3)
      ui.button(buttons, "Подсказка", () => ui.inlineHint(left, "wireHint"));
  }
  draw();
  renderActions();
}
