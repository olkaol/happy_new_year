function dialoguePages(lines) {
  return lines.flatMap((line) =>
    line.length <= 175 ? [line] : line.split(/(?<=[.!?]) (?=[А-ЯЁA-Z])/u),
  );
}
let dialogueView;
let advancingDialogue = false;

function getDialogueView(preview, dialogue) {
  if (!questDialog.open || !dialogueView?.panel.isConnected) {
    const panel = ui.open("", !preview, "dialogue-window");
    const progress = ui.node("div", panel);
    const scene = ui.node("div", panel, "", "sf-dialog-top");
    const image = portrait(scene, dialogue);
    image.classList.add("sf-portrait");
    const content = ui.node("div", scene);
    const speaker = ui.node("div", content, "", "sf-speaker");
    const text = ui.node("div", content, "", "sf-dialog-text");
    const line = ui.text(text, "", "sf-replica");
    const lineMeasure = ui.text(text, "", "sf-replica-measure");
    lineMeasure.setAttribute("aria-hidden", "true");
    const attachment = ui.node("div", content, "", "sf-dialog-attachment");
    const foot = ui.node("div", content, "", "sf-dialog-foot");
    const answers = ui.node("div", panel, "", "sf-answers");
    dialogueView = { panel, progress, image, speaker, line, lineMeasure, attachment, foot, answers };
  }
  questDialog.dataset.locked = String(!preview);
  return dialogueView;
}
function showDialogue(
  dialogue,
  {
    preview = false,
    finish = () => {},
    progress,
    onChoice = () => {},
    decorate,
  } = {},
) {
  const view = getDialogueView(preview, dialogue);
  const { progress: progressArea, image, speaker, line, lineMeasure, attachment, foot, answers } = view;
  const tokenForView = (view.token = Symbol());
  progressArea.replaceChildren();
  if (progress) {
    const track = meter(progressArea);
    track.style.width = (progress.value / progress.max) * 100 + "%";
    track.parentElement.setAttribute("role", "progressbar");
    track.parentElement.setAttribute("aria-label", "Ход интервью");
    track.parentElement.setAttribute("aria-valuemax", progress.max);
    track.parentElement.setAttribute("aria-valuenow", progress.value);
  }
  const portraitPath = `npc/${dialogue.actor}/portraits/${dialogue.emotion}.png`;
  const nextPortrait = officeImage(SOURCES[portraitPath] ? portraitPath :
    `npc/${dialogue.actor}/portraits/neutral.png`);
  if (nextPortrait && image.getAttribute("src") !== nextPortrait.src) {
    const portraitReady = nextPortrait.decode().then(() => {
      if (view.token === tokenForView && image.isConnected) image.src = nextPortrait.src;
    });
    questViewAssets.wait(portraitReady);
  }
  image.alt = dialogue.title;
  speaker.textContent = dialogue.title;
  attachment.replaceChildren();
  foot.replaceChildren();
  answers.replaceChildren();
  answers.hidden = true;
  questDialog.scrollTop = 0;

  let generation = 0;
  let reveal;

  function complete() {
    finish();
    if (view.token !== tokenForView || !questDialog.open || !view.panel.isConnected) return;
    advancingDialogue = true;
    try {
      for (const tick of [questTick, tickQuest02, quest03Tick]) {
        tick();
        if (view.token !== tokenForView || !view.panel.isConnected) return;
      }
    } finally {
      advancingDialogue = false;
    }
    ui.close();
  }

  function play(lines, done, next = null) {
    if (!lines.length) return done();
    const [text, ...remaining] = lines;
    foot.replaceChildren();
    answers.hidden = true;
    questDialog.scrollTop = 0;

    attachment.replaceChildren();
    if (decorate) decorate(attachment, text);
    const last = remaining.length === 0;
    const label = last && next ? next : "Далее";
    const button = ui.button(foot, label, () => {
      if (reveal) reveal();
      else play(remaining, done, next);
    });
    button.classList.add(last && next ? "secondary" : "ghost");
    appendIcon(button, "next");
    button.focus();
    const token = ++generation;
    const value = text.replace("[имя]", () => gameState.profile.name);
    lineMeasure.textContent = value;
    line.setAttribute("aria-label", value);
    reveal = () => {
      generation++;
      line.textContent = value;
      reveal = null;
      if (last && done === choose) choose();
    };
    if (matchMedia("(prefers-reduced-motion: reduce)").matches) return reveal();
    let index = 1;
    function write() {
      if (generation !== token || view.token !== tokenForView || !line.isConnected || !questDialog.open)
        return;
      line.textContent = value.slice(0, index++);
      if (index <= value.length) setTimeout(write, 14);
      else reveal();
    }
    write();
  }
  line.onclick = () => reveal?.();

  function afterAnswer(response) {
    const lines = dialoguePages([response, ...(dialogue.after ?? [])]);
    const followUp = Object.entries(dialogue.followUp ?? {});
    function follow(index) {
      const [question, reply] = followUp[index];
      play(
        dialoguePages([reply]),
        index + 1 < followUp.length ? () => follow(index + 1) : complete,
        followUp[index + 1]?.[0],
      );
    }
    if (followUp.length) play(lines, () => follow(0), followUp[0][0]);
    else play(lines, complete, dialogue.continueLabel);
  }
  function choose() {
    foot.replaceChildren();

    answers.replaceChildren();
    answers.hidden = false;
    answers.style.marginLeft = dialogue.freeText ? "0" : "";
    if (dialogue.freeText) {
      const form = ui.node("form", answers, "", "sf-answers sf-free-answer");
      const input = ui.node("textarea", form, "", "sf-input");
      input.setAttribute("aria-label", "Ответ сисадмину");
      input.placeholder = "Свой ответ";
      input.required = true;
      ui.button(form, "Ответить", () => {}).type = "submit";
      form.onsubmit = (event) => {
        event.preventDefault();
        if (input.value.trim()) afterAnswer(dialogue.response);
        else input.focus();
      };
      input.focus();
    } else {
      let selection;
      const options = ui.node("div", answers, "", "dialogue-options");
      const submitRow = ui.node("div", answers, "", "sf-dialog-foot");
      const submit = ui.button(submitRow, "Ответить", () => {
        if (!selection) return;
        const { label, response } = selection;
        if (onChoice(label) !== false) afterAnswer(response);
      });
      submit.disabled = true;
      for (const [label, response] of Object.entries(dialogue.choices)) {
        const option = ui.button(options, label, () => {
          answers
            .querySelector('[aria-pressed="true"]')
            ?.setAttribute("aria-pressed", "false");
          option.setAttribute("aria-pressed", "true");
          selection = { label, response };
          submit.disabled = false;
        });
        option.classList.add("secondary", "sf-answer");
        option.setAttribute("aria-pressed", "false");
      }
    }
  }
  if (dialogue.prompt) {
    const text = dialoguePages([dialogue.prompt]).at(-1);
    lineMeasure.textContent = line.textContent = text;
    line.setAttribute("aria-label", text);
    if (dialogue.choices) choose();
    else {
      const next = ui.button(foot, dialogue.continueLabel ?? "Далее", complete);
      appendIcon(next, "next");
    }
    return;
  }
  play(
    decorate ? dialogue.lines : dialoguePages(dialogue.lines),
    dialogue.freeText || dialogue.choices ? choose : complete,
    dialogue.continueLabel,
  );
}
