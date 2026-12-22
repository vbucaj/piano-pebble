// Keep the selected learner stable in this tab, even when another tab switches.
// Read the latest copy before every change and publish one complete snapshot.
export const journalKey = "pianopebble.practice.v1";
const uid = () =>
  Array.from(crypto.getRandomValues(new Uint32Array(4))).join("-");
export function journal(storage, onChange) {
  function read() {
    const raw = storage.getItem(journalKey);
    if (!raw) return { selected: null, profiles: [] };
    const state = JSON.parse(raw);
    if (!Array.isArray(state.profiles)) throw Error("Invalid practice data");
    return state;
  }
  let state = read(),
    selected = state.selected;
  const active = () => state.profiles.find((p) => p.id === selected);
  function change(edit) {
    const next = read();
    const person = next.profiles.find((p) => p.id === selected);
    const result = edit(next, person);
    storage.setItem(journalKey, JSON.stringify(next));
    state = next;
    onChange?.();
    return result;
  }
  function select(id) {
    change((next) => {
      if (id && !next.profiles.some((p) => p.id === id))
        throw Error("Missing profile");
      next.selected = id;
    });
    selected = id;
  }
  // Store tutor nicknames outside learner records so they never sync to backups.
  function tutorName(id = selected) {
    const value = state.tutorNames?.[id];
    return id && typeof value === "string" ? value : "";
  }
  function nameProfile(name, id, tutor) {
    const fresh = !id;
    id ??= uid();
    change((next) => {
      if (tutor !== undefined) {
        if (tutor.trim())
          (next.tutorNames ??= {})[id] = tutor.trim().slice(0, 18);
        else if (next.tutorNames) delete next.tutorNames[id];
      }
      if (fresh) {
        next.profiles.push({ id, name, lessons: [] });
        next.selected = id;
      } else next.profiles.find((p) => p.id === id).name = name;
    });
    if (fresh) selected = id;
  }
  function removeProfile(id) {
    change((next) => {
      if (next.tutorNames) delete next.tutorNames[id];
      next.profiles = next.profiles.filter((p) => p.id !== id);
      if (next.daily) delete next.daily[id];
      if (next.selected === id) next.selected = null;
    });
    if (selected === id) selected = null;
  }
  function find({ book, text }) {
    return active()?.lessons.find((l) => l.book === book && l.text === text);
  }
  function lesson(id) {
    return active()?.lessons.find((l) => l.id === id);
  }
  function editLesson(id, edit) {
    return change((_, person) => edit(person.lessons.find((l) => l.id === id)));
  }
  function save({ book, text, notice, title }, progress, plan) {
    return change((_, person) => {
      let item = person.lessons.find((l) => l.book === book && l.text === text);
      if (!item) {
        item = { id: uid(), book, text, notice, plans: [] };
        person.lessons.push(item);
      }
      Object.assign(item, progress, { title, updated: Date.now() });
      if (plan) {
        const existing = item.plans.find((p) => p.pos === plan.pos);
        if (existing) Object.assign(existing, plan, { done: false });
        else item.plans.push({ ...plan, id: uid(), done: false });
      }
      return item.id;
    });
  }
  return {
    active,
    select,
    nameProfile,
    tutorName,
    removeProfile,
    find,
    lesson,
    save,
    people: () => state.profiles,
    rememberVersion(id, expected, version) {
      change((next) => {
        const p = next.profiles.find((p) => p.id === id);
        if (!p || (p.revision ?? null) !== expected)
          throw Error("Local profile changed.");
        if (version) p.revision = version;
        else delete p.revision;
      });
    },
    restoreProfile(profile, expected) {
      change((next) => {
        const i = next.profiles.findIndex((p) => p.id === profile.id);
        if (JSON.stringify(next.profiles[i]) !== expected)
          throw Error("Local profile changed.");
        if (
          next.profiles.some(
            (p) =>
              p.id !== profile.id &&
              p.name.toLowerCase() === profile.name.toLowerCase(),
          )
        )
          throw Error("Rename the other learner with that nickname first.");
        if (i < 0) next.profiles.push(profile);
        else next.profiles[i] = profile;
        next.selected = profile.id;
      });
      selected = profile.id;
    },
    refresh() {
      state = read();
    },
    progress(id, progress) {
      editLesson(id, (l) =>
        Object.assign(l, progress, { updated: Date.now() }),
      );
    },
    removeLesson(id) {
      change((next, p) => {
        if (next.daily?.[selected]?.lessonId === id)
          next.daily[selected] = { days: next.daily[selected].days };
        p.lessons = p.lessons.filter((l) => l.id !== id);
      });
    },
    complete(id, planId, done) {
      editLesson(id, (l) => {
        l.plans.find((p) => p.id === planId).done = done;
      });
    },
    // Daily check-ins stay local and out of cloud profile snapshots.
    practiceDays() {
      return state.daily?.[selected]?.days ?? [];
    },
    lastPractice() {
      return state.daily?.[selected];
    },
    finishDaily(id, planId, day, bar) {
      change((next, person) => {
        const lesson = person.lessons.find((item) => item.id === id);
        if (!lesson) throw Error("Missing lesson");
        if (planId) lesson.plans.find((plan) => plan.id === planId).done = true;
        next.daily ??= {};
        const days = next.daily[selected]?.days ?? [];
        next.daily[selected] = {
          days: [...new Set([...days, day])].sort().slice(-7),
          lessonId: id,
          bookmark: lesson.pos,
          bar,
        };
      });
    },
    removePlan(id, planId) {
      editLesson(id, (l) => {
        l.plans = l.plans.filter((p) => p.id !== planId);
      });
    },
  };
}
