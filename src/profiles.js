import { localDay, weekCount, dailyFocus } from "./daily.js";
import { setupBackups } from "./backups.js";
import { $, icon } from "./ui.js";
import { journal, journalKey } from "./journal.js";
import { buildLesson } from "./lessons.js";
import { parseExercise } from "./notation.js";
import { contextFor } from "./tutor/context.js";
import { localAdvice } from "./tutor/local.js";

function element(tag, text, cls) {
  const el = document.createElement(tag);
  if (text) el.textContent = text;
  if (cls) el.className = cls;
  return el;
}
function button(text, action, cls) {
  const b = element("button", text, cls);
  b.onclick = action;
  return b;
}
const music = (item) =>
  item.book === -1 ? parseExercise(item.text) : buildLesson(item.book);
const ordered = (person) =>
  [...person.lessons].sort((a, b) => b.updated - a.updated);
const unavailable =
  "Couldn’t save in this browser. Check site storage or free up space. You can still play as a guest.";

export function setupProfiles({ snapshot, restore, reset, stop, run }) {
  const modal = $("account");
  let backups;
  let store,
    plans = false,
    home = true,
    currentId,
    lastProgress,
    playingPlan;
  try {
    store = journal(localStorage, () => backups?.changed());
  } catch {
    /* Guest playback stays available. */
  }
  const person = () => store?.active();
  const tutorName = () => store?.tutorName() || "Pebble";
  function showTutorName() {
    const name = tutorName();
    $("askLabel").textContent = $("tutorTitle").textContent = "Ask " + name;
    $("tutorHello").textContent = "Hi, I’m " + name + "!";
  }
  const current = () => store?.lesson(currentId);

  function failed() {
    if (modal.open) $("accountError").textContent = unavailable;
    else {
      $("storageAlert").hidden = false;
      $("storageAlert").textContent = unavailable;
      if ($("tutor").open)
        $("planLabel").textContent = "Couldn’t save. Check browser storage.";
    }
  }
  function attempt(action) {
    try {
      action();
      $("storageAlert").hidden = true;
    } catch {
      failed();
    }
  }
  function sync() {
    if (!person() || !current() || playingPlan) return;
    const progress = snapshot()?.progress;
    if (!progress || JSON.stringify(progress) === lastProgress) return;
    attempt(() => {
      store.progress(currentId, progress);
      lastProgress = JSON.stringify(progress);
    });
  }
  // Back/forward navigation can freeze the whole JS heap and later restore it.
  // Clear guest practice before that happens. A camera or tab switch only
  // changes visibility, so it must not interrupt the current lesson.
  window.addEventListener("pagehide", (event) => {
    if (person()) sync();
    else if (event.persisted) switchHome();
  });
  document.addEventListener("visibilitychange", () => {
    if (document.hidden) sync();
  });
  window.addEventListener("storage", (event) => {
    if (!store || (event.key !== journalKey && event.key !== null)) return;
    attempt(() => {
      const before = person();
      store.refresh();
      if (before && !person()) {
        modal.close();
        switchHome();
      } else if (home) render();
    });
  });
  function displaySaved() {
    const saved = current();
    $("keepLabel").textContent = saved ? "Saved" : "Save lesson";
    $("keep").firstElementChild.innerHTML = icon(saved ? "check" : "bookmark");
    if (saved) $("title").textContent = saved.title;
    $("keep").title = saved ? "Manage saved lesson" : "Save lesson";
  }
  function bind() {
    const data = snapshot();
    currentId = data && store?.find(data)?.id;
    lastProgress = JSON.stringify(data?.progress);
    displaySaved();
  }
  function switchHome() {
    backups?.disconnect();
    plans = false;
    currentId = playingPlan = lastProgress = null;
    $("accountInfo").textContent = $("accountError").textContent = "";
    $("tutorName").value = "";
    $("entry").value = "";
    $("accountForm").onsubmit = null;
    $("removeItem").onclick = null;
    $("newProfile").onclick = null;
    $("people").replaceChildren();
    reset();
  }
  function screen(isHome) {
    home = isHome;
    $("profiles").hidden = !home;
    $("keep").hidden = home;
    render();
  }
  function render() {
    const active = person();
    showTutorName();
    $("profileLabel").textContent = active?.name || "Profiles";
    const showDesk = home && !!active?.lessons.length;
    $("welcome").hidden = !home || showDesk;
    $("desk").hidden = !showDesk;
    $("firstHello").hidden = !active;
    $("guestInfo").hidden = !!active;
    $("endGuest").hidden = !!active || !snapshot();
    $("today").replaceChildren();
    $("today").hidden = !showDesk || plans;
    if (!showDesk) $("shelf").replaceChildren();
    if (!active) {
      $("hello").textContent = $("firstHello").textContent = "";
      return;
    }
    $("firstHello").textContent = "Hi, " + active.name + "!";
    if (!showDesk) return;
    $("hello").textContent = "Hi, " + active.name + "!";
    $("continueLesson").hidden = !snapshot() || !!current();
    $("lessonsTab").setAttribute("aria-pressed", !plans);
    $("plansTab").setAttribute("aria-pressed", plans);
    const list = $("shelf");
    list.replaceChildren();
    const lessons = ordered(active);
    if (!plans) {
      renderToday(lessons);
      for (const item of lessons) {
        const row = element("div", "", "practiceRow");
        const open = button("", () => openItem(item), "resumePiece");
        const info = element("div");
        const desc = item.ended
          ? "Finished · Play again"
          : "Measure " +
            item.bar +
            " · Step " +
            (item.pos + 1) +
            " of " +
            item.count;
        info.append(element("b", item.title), element("small", desc));
        const meter = element("progress");
        meter.max = item.count;
        meter.value = item.pos + 1;
        info.append(meter);
        const badge = element("span", "", "pieceBadge");
        badge.innerHTML = icon(item.ended ? "check" : "music");
        open.append(badge, info);
        const edit = button("•••", () => manage(item), "icon");
        edit.setAttribute("aria-label", "Manage " + item.title);
        row.append(open, edit);
        list.append(row);
      }
      return;
    }
    const tasks = lessons.flatMap((item) =>
      item.plans.map((plan) => ({ item, plan })),
    );
    const done = tasks.filter((t) => t.plan.done).length;
    if (tasks.length)
      list.append(
        element("b", done + " of " + tasks.length + " practiced", "planCount"),
      );
    if (done === tasks.length) {
      // Start with the last lesson, then find a measure not practiced yet.
      for (const item of lessons) {
        const song = music(item);
        const used = new Set(item.plans.map((p) => p.bar));
        let pos = item.ended ? 0 : item.pos;
        if (used.has(song[pos].bar) || !song[pos].keys.length) {
          pos = song.findIndex((e) => !used.has(e.bar) && e.keys.length);
        }
        if (pos < 0) continue;
        const plan = {
          pos,
          bar: song[pos].bar,
          advice: localAdvice(contextFor(song, pos)),
        };
        list.append(planCard(item, plan));
        break;
      }
    }
    for (const { item, plan } of tasks.sort(
      (a, b) => Number(a.plan.done) - Number(b.plan.done),
    ))
      list.append(planCard(item, plan));
    list.append(
      element(
        "small",
        "In any lesson, open Ask " + tutorName() + " to save another exercise.",
        "planHint",
      ),
    );
  }
  function renderToday(lessons) {
    const card = $("today");
    const days = store.practiceDays();
    const now = new Date();
    const count = weekCount(days, now);
    const head = element("div", "", "row");
    head.append(
      element("b", "Today’s practice", "eyebrow"),
      element("small", count + " of the last 7 days"),
    );
    card.append(head);
    if (days.includes(localDay(now))) {
      card.append(
        element("h2", "You practiced today!"),
        element("p", "Come back tomorrow for your next exercise."),
      );
      return;
    }
    try {
      const { item, plan } = dailyFocus(lessons, music, store.lastPractice());
      card.append(
        element("h2", item.title + " · Measure " + plan.bar),
        element("p", plan.advice.exercise),
        button(
          "Start today’s practice",
          () => openItem(item, plan, true),
          "primary",
        ),
      );
    } catch {
      // A damaged local lesson must not hide the rest of the library.
      card.hidden = true;
    }
  }
  function openItem(item, plan, daily = false) {
    try {
      restore(item, music(item));
      if (plan)
        run(plan.advice, plan.pos, plan.id, daily ? plan.bar : undefined);
    } catch {
      $("storageAlert").hidden = false;
      $("storageAlert").textContent =
        "This saved lesson couldn’t open. Try another lesson.";
    }
  }
  function planCard(item, plan) {
    const card = element(
      "section",
      "",
      "planCard" + (plan.id ? "" : " suggestion"),
    );
    const { advice } = plan;
    const head = element("div", "", "row");
    head.append(
      element(
        "span",
        !plan.id
          ? tutorName() + " suggests"
          : plan.done
            ? "✓ Practiced"
            : "Measure " + plan.bar,
        "eyebrow",
      ),
    );
    if (plan.id) {
      const remove = button(
        "✕",
        () =>
          confirmRemove(
            "Remove exercise?",
            "Your lesson will stay saved.",
            () => store.removePlan(item.id, plan.id),
          ),
        "icon",
      );
      remove.setAttribute("aria-label", "Remove exercise");
      head.append(remove);
    }
    const details = [
      plan.done || !plan.id ? "Measure " + plan.bar : "",
      advice.hand === "all" ? "" : advice.hand + " hand",
      advice.speed === 0.5 ? "Half speed" : "¾ speed",
      ["", "Once", "Twice", "3 times"][advice.repeats],
    ]
      .filter(Boolean)
      .join(" · ");
    card.append(
      head,
      element("h3", item.title),
      element("small", details),
      element("p", advice.exercise),
    );
    const tips = element("details");
    tips.append(
      element("summary", tutorName() + "’s tips"),
      element("p", advice.step),
      element("b", "Parent tip"),
      element("p", advice.parent),
    );
    card.append(tips);
    const actions = element("div", "", "row");
    if (!plan.id) {
      actions.append(
        button(
          "Add to plan",
          () =>
            attempt(() => {
              store.save(item, progressOf(item), plan);
              render();
            }),
          "primary",
        ),
      );
    } else {
      actions.append(
        button(
          plan.done ? "Play again" : "Practice",
          () => openItem(item, plan),
          "primary",
        ),
        button(
          plan.done ? "Undo" : "Mark practiced",
          () =>
            attempt(() => {
              store.complete(item.id, plan.id, !plan.done);
              render();
            }),
          "link",
        ),
      );
    }
    card.append(actions);
    return card;
  }
  function progressOf({ pos, bar, count, speed, ended }) {
    return { pos, bar, count, speed, ended };
  }
  $("lessonsTab").onclick = () => {
    plans = false;
    render();
  };
  $("plansTab").onclick = () => {
    plans = true;
    render();
  };
  $("another").onclick = () => $("add").click();
  $("example").onclick = () => $("demo").click();
  $("continueLesson").onclick = () => $("resume").click();

  function panel(title, info) {
    $("accountTitle").textContent = title;
    $("accountInfo").textContent = info;
    $("accountError").textContent = "";
    $("people").replaceChildren();
    for (const id of [
      "openBackup",
      "accountForm",
      "newProfile",
      "guest",
      "removeItem",
    ])
      $(id).hidden = true;
    if (!modal.open) modal.showModal();
    modal.scrollTop = 0;
  }
  function form(label, value, submit, save, max = 60) {
    $("tutorNameRow").hidden = label !== "Nickname";
    $("tutorName").value = "";
    $("accountForm").hidden = false;
    $("entryLabel").textContent = label;
    $("entry").placeholder = label === "Nickname" ? "Maya" : label;
    $("entry").value = value;
    $("entry").maxLength = max;
    $("entry").hidden = !label;
    $("entry").disabled = !label;
    $("confirmEntry").textContent = submit;
    $("accountForm").onsubmit = (e) => {
      e.preventDefault();
      attempt(() => save($("entry").value.trim()));
    };
    if (label) $("entry").focus();
    else modal.querySelector("[data-dismiss]").focus();
  }
  function confirmRemove(title, info, remove) {
    panel(title, info);
    form("", "", "Remove", () => {
      remove();
      modal.close();
      render();
    });
  }
  function profileForm(after, edit) {
    panel(
      edit ? "Edit profile" : "Create a profile",
      edit
        ? "Choose a nickname for this learner."
        : "A profile lets you save lessons and plans. You can also practice as a guest without saving.",
    );
    form(
      "Nickname",
      edit?.name || "",
      edit ? "Save changes" : "Create profile",
      (name) => {
        if (
          store
            .people()
            .some(
              (p) =>
                p.id !== edit?.id &&
                p.name.toLowerCase() === name.toLowerCase(),
            )
        ) {
          $("accountError").textContent =
            "That nickname is taken. Try a different one.";
          return;
        }
        store.nameProfile(name, edit?.id, $("tutorName").value);
        showTutorName();
        if (edit) {
          modal.close();
          render();
        } else after();
      },
      24,
    );
    if (edit) $("tutorName").value = store.tutorName(edit.id);
    if (!edit) $("guest").hidden = false;
    if (edit) {
      $("removeItem").hidden = false;
      $("removeItem").textContent = "Remove profile";
      $("removeItem").onclick = () =>
        confirmRemove(
          "Remove " + edit.name + "?",
          "This removes the learner’s lessons and plans from this device." +
            (edit.revision ? " Any cloud backup stays available." : ""),
          () => {
            const same = person()?.id === edit.id;
            store.removeProfile(edit.id);
            if (same) switchHome();
          },
        );
    }
  }
  function choose(after) {
    if (!store?.people().length) return profileForm(after);
    panel("Who’s practicing?", "Choose a learner or create a new profile.");
    for (const learner of store.people()) {
      const row = element("div", "", "row");
      const pick = button(
        learner.name,
        () =>
          attempt(() => {
            store.select(learner.id);
            after();
          }),
        "pickLearner",
      );
      pick.prepend(
        element("span", Array.from(learner.name)[0].toUpperCase(), "initial"),
      );
      if (learner.id === person()?.id) pick.append(element("small", "Active"));
      row.append(pick);
      if (home)
        row.append(button("Edit", () => profileForm(null, learner), "link"));
      $("people").append(row);
    }
    $("newProfile").hidden = false;
    $("newProfile").onclick = () => profileForm(after);
    $("guest").hidden = false;
  }
  $("guest").onclick = () => {
    // Declining profile creation never creates a guest record or writes to
    // storage. Only an existing learner needs to be signed out.
    modal.close();
    if (!person()) return;
    try {
      store.select(null);
    } catch {
      // Storage can become unavailable after opening a profile. Keep this
      // session separate even when the selection cannot be updated on disk.
      store = undefined;
      $("storageAlert").hidden = false;
      $("storageAlert").textContent =
        "Guest mode is on. Your profile may reopen next time because browser storage is unavailable.";
    }
    switchHome();
  };
  $("endGuest").onclick = () => {
    if (person()) return;
    panel(
      "End guest session?",
      "This clears your photo, lesson and practice progress. Saved profiles stay on this device.",
    );
    form("", "", "End session", () => {
      modal.close();
      switchHome();
    });
  };
  if (store) backups = setupBackups(store, switchHome);
  $("profiles").onclick = () => {
    const before = person()?.id;
    choose(() => {
      modal.close();
      if (before !== person()?.id) switchHome();
      else {
        bind();
        render();
      }
    });
    $("openBackup").hidden = !backups;
  };
  function manage(item) {
    panel("Edit lesson", "Saved for " + person().name + ".");
    form("Lesson name", item.title, "Save changes", (title) => {
      store.save({ ...item, title }, progressOf(item));
      modal.close();
      displaySaved();
      render();
    });
    $("removeItem").hidden = false;
    $("removeItem").textContent = "Remove lesson";
    $("removeItem").onclick = () =>
      confirmRemove(
        "Remove lesson?",
        "This removes “" +
          item.title +
          "” and its exercises from your practice plan.",
        () => {
          store.removeLesson(item.id);
          if (item.id === currentId) {
            currentId = null;
            if (home) reset();
            else displaySaved();
          }
        },
      );
  }
  function save(advice) {
    if (!person())
      return choose(() => {
        bind();
        save(advice);
      });
    const data = snapshot();
    const item = current();
    const plan = advice && {
      pos: data.progress.pos,
      bar: data.progress.bar,
      advice,
    };
    function commit(title) {
      currentId = store.save({ ...data, title }, data.progress, plan);
      lastProgress = JSON.stringify(data.progress);
      modal.close();
      displaySaved();
      if (plan) {
        plans = true;
        $("planLabel").textContent = "Added to practice plan ✓";
        $("savePlan").disabled = true;
      } else plans = false;
    }
    if (item && plan) return attempt(() => commit(item.title));
    if (item) {
      modal.close();
      return manage(item);
    }
    panel(
      advice ? "Save practice plan" : "Save lesson",
      "Save " +
        (advice ? "this exercise and lesson" : "the playable notes") +
        " for " +
        person().name +
        ". The original photo stays out of your library.",
    );
    form(
      "Lesson name",
      data.title,
      advice ? "Save lesson and plan" : "Save lesson",
      commit,
    );
    $("entry").select();
  }
  $("keep").onclick = () => {
    stop();
    save();
  };
  function drilling(id, dailyBar) {
    playingPlan = dailyBar || id;
    if (dailyBar) {
      $("keep").hidden = true;
      const complete = $("completePlan");
      complete.hidden = false;
      complete.disabled = false;
      complete.textContent = "Finish today’s practice";
      complete.onclick = () =>
        attempt(() => {
          store.finishDaily(currentId, id, localDay(), dailyBar);
          complete.disabled = true;
          complete.textContent = "Practiced today ✓";
        });
      return;
    }
    $("keep").hidden = home || id !== null;
    $("completePlan").hidden = !id;
    if (id) {
      const plan = current().plans.find((p) => p.id === id);
      $("completePlan").textContent = plan.done
        ? "Practiced ✓"
        : "Mark as practiced";
      $("completePlan").disabled = plan.done;
      $("completePlan").onclick = () =>
        attempt(() => {
          store.complete(currentId, id, true);
          drilling(id);
        });
    }
  }
  return { bind, screen, sync, save, drilling, tutorName };
}
