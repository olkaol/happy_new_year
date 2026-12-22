const quest02Delay = finalData.days.delaySeconds / 60;
function quest02WaitingText() {
  const end = quest.state.completedAt + quest02Delay * 60_000;
  if (!Number.isFinite(end) || gameState.quest02) return "";
  const remaining = Math.ceil((end - Date.now()) / 1000);
  if (remaining <= 0) return "";
  const time = [Math.floor(remaining / 60), remaining % 60]
    .map((n) => String(n).padStart(2, "0"))
    .join(":");
  return quest02Data.config.introTimer + ": " + time;
}
const secondQuest = createQuest02(
  gameState,
  quest02Data.config,
  quest02Data.dialogues,
  {
    firstComplete: () => quest.state.quest1Complete,
    delayMinutes: quest02Delay,
    firstCompletedAt() {
      if (!Number.isFinite(quest.state.completedAt) && !dev) {
        quest.state.completedAt = Date.now();
        checkpoint();
      }
      return quest.state.completedAt;
    },
    commit() {
      applyQuestEvents(WORLD, gameState.events);
      sync();
      checkpoint();
    },
  },
);
const quest02Names = { robot: "Робот", ded_moroz: "Дед Мороз", ghost: "БУ" };

function showQuest02Dialogue(data, options) {
  showDialogue({ ...data, title: quest02Names[data.actor] }, options);
}
function tickQuest02() {
  if (devStoryPaused) return;
  if (
    !secondQuest.update() ||
    quest.state.queue.length ||
    (questDialog.open && !advancingDialogue) ||
    activityType ||
    statsOpen
  )
    return;
  const data = quest02Data.dialogues;
  const state = secondQuest.state();
  if (!gameState.quest03) gameAudio.day(2);
  if (!state.arrivalDone) {
    if (!state.arrivalSoundPlayed) {
      advanceQuest02({ arrivalSoundPlayed: true });
      gameAudio.effect("santa_arrival");
    }
    showQuest02Dialogue(data.arrival, {
      finish() {
        secondQuest.arrive();
        notify(quest02Data.config.goals.guest, "newTask");
      },
    });
  } else if (state.round === data.rounds.length && !state.robotInterviewDone) {
    showQuest02Dialogue(data.feedback[interviewFeedback(state)], {
      finish() {
        secondQuest.openLibrary();
        notify(quest02Data.config.goals.library, "newTask");
      },
    });
  } else if (state.mailReplyRead && !state.mailPraiseDone) {
    showQuest02Dialogue(data.mailPraise, {
      finish() {
        advanceQuest02({ mailPraiseDone: true }, "report");
      },
    });
  } else if (state.snowLabBriefing && !state.serviceKitchenUnlocked) {
    showQuest02Dialogue(data.snowLab, {
      finish() {
        quest02Event("service_unlocked");
        advanceQuest02({ serviceKitchenUnlocked: true, recipeBookReceived: true }, "kitchen");
        notify("Книга рецептов", "item");
      },
    });
  } else if (state.deliveryThanked && !state.quest2Complete) {
    showQuest02Dialogue(data.robotFinal, { finish: completeQuest02 });
  } else if (state.quest2Complete && !state.resultSeen) {
    if (!state.rewardSeen)
      return rewardView(2, () => {
        advanceQuest02({ rewardSeen: true });
        ui.close();
      });
    rewardSummary(2, () => {
      advanceQuest02({ resultSeen: true });
      ui.close();
    });
  }
}
function talkToVisitor() {
  const state = secondQuest.state();
  const data = quest02Data.dialogues;
  if (!state?.arrivalDone) return;
  if (state.helpersDelivered && !state.deliveryThanked)
    return showHelpersThanks();
  if (state.twoHelpersReady && !state.helpersDelivered) return offerHelpers();
  if (state.mailPraiseDone && !state.serviceKitchenUnlocked)
    return santaFollowUp();
  if (state.robotInterviewDone) {
    showQuest02Dialogue(data.waiting, { preview: true });
    return;
  }
  const options = {
    preview: true,
    progress: { value: state.round, max: data.rounds.length },
  };
  if (!state.introDone) {
    showQuest02Dialogue(data.intro, {
      ...options,
      finish() {
        secondQuest.introDone();
        talkToVisitor();
      },
    });
    return;
  }
  const choices = data.rounds[state.round];
  if (!choices) return;
  const existing = choices.find(
    (entry) => entry.id === state.choices[state.round],
  );
  function next() {
    secondQuest.advance();
    talkToVisitor();
  }
  if (existing) {
    showQuest02Dialogue(
      {
        actor: "ded_moroz",
        emotion: "neutral",
        lines: [existing.answer],
        continueLabel: "Продолжить",
      },
      { ...options, finish: next },
    );
    return;
  }
  showQuest02Dialogue(
    {
      actor: "ded_moroz",
      emotion: "neutral",
      prompt:
        state.round === 0
          ? data.intro.lines.at(-1)
          : data.rounds[state.round - 1].find(
              (option) => option.id === state.choices[state.round - 1],
            ).answer,
      choices: Object.fromEntries(
        choices.map((choice) => [choice.question, choice.answer]),
      ),
      continueLabel: "Продолжить",
    },
    {
      ...options,
      onChoice(question) {
        const selected = choices.find((choice) => choice.question === question);
        const recorded = secondQuest.choose(selected.id);
        if (recorded?.fact === "log")
          notify(quest02Data.config.logItem, "item");
      },
      finish: next,
    },
  );
}

function advanceQuest02(changes = {}, goal) {
  Object.assign(secondQuest.state(), changes);
  checkpoint();
  if (goal) notify(quest02Data.config.goals[goal], "newTask");
}
function quest02Event(event) {
  if (!gameState.events.includes(event)) gameState.events.push(event);
  applyQuestEvents(WORLD, gameState.events);
  sync();
}
function talkToBoo() {
  const state = secondQuest.state();
  const data = quest02Data.dialogues;
  if (state.booTalked)
    return showQuest02Dialogue(data.booAbout, { preview: true });
  if (state.booIntroSeen) return booOptions();
  showQuest02Dialogue(data.booIntro, {
    preview: true,
    finish() {
      advanceQuest02({ booIntroSeen: true });
      booOptions();
    },
  });
}
function booOptions() {
  const data = quest02Data.dialogues;
  const prompt = data.booIntro.lines.at(-1);
  showQuest02Dialogue(
    {
      actor: "ghost",
      emotion: "neutral",
      prompt,
      choices: { [data.booProblemButton]: "", [data.booAboutButton]: "" },
    },
    {
      preview: true,
      onChoice(label) {
        if (label === data.booAboutButton) {
          showQuest02Dialogue(data.booAbout, {
            preview: true,
            finish: booOptions,
          });
        } else {
          showQuest02Dialogue(
            {
              actor: "ghost",
              emotion: "neutral",
              prompt,
              continueLabel: data.booProblemReply,
            },
            {
              preview: true,
              finish() {
                showQuest02Dialogue(data.booProblem, {
                  preview: true,
                  finish() {
                    advanceQuest02({ booTalked: true }, "computer");
                  },
                });
              },
            },
          );
        }
        return false;
      },
    },
  );
}
function santaFollowUp() {
  const state = secondQuest.state();
  const dialogue = quest02Data.dialogues.santaReport;
  const index = state.santaReportStep ?? 0;
  showQuest02Dialogue(dialogue[index], {
    preview: true,
    finish() {
      if (index + 1 < dialogue.length) {
        advanceQuest02({ santaReportStep: index + 1 });
        santaFollowUp();
      } else {
        advanceQuest02({ snowLabBriefing: true });
      }
    },
  });
}
function offerHelpers() {
  const state = secondQuest.state();
  if (!state.mailReplyRead || !validHelpers(state)) return;
  showQuest02Dialogue(
    {
      actor: "ded_moroz",
      emotion: "neutral",
      prompt: quest02Data.dialogues.waiting.lines[0],
      continueLabel: "Передать помощников",
    },
    {
      preview: true,
      decorate: (panel) => renderHelperPair(panel, state.helpers),
      finish() {
        advanceQuest02({ helpersDelivered: true });
        showHelpersThanks();
      },
    },
  );
}
function showHelpersThanks() {
  showQuest02Dialogue(quest02Data.dialogues.santaThanks, {
    preview: true,
    decorate: (panel) => renderHelperPair(panel, secondQuest.state().helpers),
    finish() {
      advanceQuest02({ deliveryThanked: true });
    },
  });
}
function completeQuest02() {
  const state = secondQuest.state();
  if (
    state.quest2Complete ||
    !state.mailReplyRead ||
    !state.helpersDelivered ||
    !validHelpers(state)
  )
    return;
  gameState.ornaments ??= [];
  const id = quest02Data.config.rewardId;
  if (!gameState.ornaments.includes(id)) gameState.ornaments.push(id);
  recordSource("quest_02");
  quest02Event("cinema_unlocked");
  advanceQuest02({
    quest2Complete: true,
    rewardGranted: true,
    completedAt: Date.now(),
  });
  notify(quest02Data.config.sourceTitle, "item");
}
function validHelpers(state) {
  return (
    state.helpers?.length === 2 &&
    state.helpers.every((id) =>
      quest02Data.snowmen.recipes.some((recipe) => recipe.id === id),
    )
  );
}
function handleQuest02Action(action) {
  const state = secondQuest.state();
  if (action === "quest02_computer") {
    if (state?.booTalked) openMailInvestigation(state);
    else if (state?.robotInterviewDone)
      notify(quest02Data.config.goals.library);
    return true;
  }
  if (action === "ghost" && state?.robotInterviewDone) {
    talkToBoo();
    return true;
  }
  if (action === "mix_snowmen" && state?.serviceKitchenUnlocked) {
    openSnowWorkshop(state);
    return true;
  }
  return false;
}
