function quest02Available(completedAt, delayMinutes, now) {
  return (
    Number.isFinite(completedAt) &&
    Number.isFinite(delayMinutes) &&
    delayMinutes >= 0 &&
    now >= completedAt + delayMinutes * 60_000
  );
}
function interviewFeedback(state) {
  const allFacts = ["scope", "change", "log"].every(
    (fact) => state.facts[fact],
  );
  return state.score >= 7 && allFacts ? 0 : state.score >= 4 ? 1 : 2;
}

function createQuest02(save, config, dialogue, hooks) {
  function state() {
    return save.quest02;
  }
  function update() {
    if (!hooks.firstComplete()) return false;
    if (state()) return true;
    const completedAt = hooks.firstCompletedAt();
    if (!quest02Available(completedAt, hooks.delayMinutes, Date.now()))
      return false;
    if (!state()) {
      save.quest02 = {
        introDone: false,
        round: 0,
        choices: [],
        score: 0,
        facts: { scope: false, change: false, log: false },
        documents: [],
        arrivalDone: false,
        robotInterviewDone: false,
      };
      addEvent("ded_moroz_visible");
      hooks.commit();
    }
    return true;
  }
  function addEvent(event) {
    if (!save.events.includes(event)) save.events.push(event);
  }
  function arrive() {
    state().arrivalDone = true;
    hooks.commit();
  }
  function introDone() {
    state().introDone = true;
    hooks.commit();
  }
  function choose(id) {
    const current = state();
    const choice = dialogue.rounds[current.round]?.find(
      (option) => option.id === id,
    );
    if (!choice || current.choices[current.round]) return;
    current.choices[current.round] = choice.id;
    current.score += choice.points;
    if (choice.fact) {
      current.facts[choice.fact] = true;
      current.documents.push(choice.fact);
    }
    hooks.commit();
    return choice;
  }
  function advance() {
    const current = state();
    if (
      current.round >= dialogue.rounds.length ||
      !current.choices[current.round]
    )
      return;
    current.round++;
    hooks.commit();
  }
  function openLibrary() {
    if (state().robotInterviewDone || state().round !== dialogue.rounds.length)
      return;
    state().robotInterviewDone = true;
    addEvent("server_unlocked");
    addEvent("ghost_visible");
    hooks.commit();
  }
  return { state, update, arrive, introDone, choose, advance, openLibrary };
}

function sameSelection(a, b) {
  return (
    a.length === b.length &&
    new Set(a).size === a.length &&
    a.every((value) => b.includes(value))
  );
}
function checkMail(form, solution) {
  if (
    form.cause === null ||
    form.action === null ||
    !form.routes.length ||
    !form.logs.length
  )
    return "incomplete";
  if (form.cause !== solution.cause) return "cause";
  if (form.routes.length < 2) return "routesFew";
  if (form.routes.length > 2) return "routesMany";
  if (!sameSelection(form.routes, solution.routes)) return "routesWrong";
  if (form.logs.length < 2) return "logsFew";
  if (form.logs.length > 2) return "logsMany";
  if (!sameSelection(form.logs, solution.logs)) return "logsWrong";
  if (form.action !== solution.action) return "action";
  return null;
}
function matchingSnowman(selection, recipes) {
  return recipes.find((recipe) => sameSelection(selection, recipe.ids));
}
function quest02Goal(state) {
  if (state.quest2Complete) return "complete";
  if (state.twoHelpersReady) return "delivery";
  if (state.serviceKitchenUnlocked) return "kitchen";
  if (state.mailPraiseDone) return "report";
  if (state.booTalked) return "computer";
  if (state.robotInterviewDone) return "library";
  return "guest";
}
