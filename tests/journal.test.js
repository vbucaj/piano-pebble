import test from "node:test";
import assert from "node:assert/strict";
import { journal, journalKey } from "../src/journal.js";

function memory() {
  const data = new Map();
  return {
    getItem: (key) => data.get(key),
    setItem: (key, value) => data.set(key, value),
  };
}
const lesson = {
  book: -1,
  title: "A song",
  text: "LC3+C4 G4",
  notice: "",
  photo: "data:image/jpeg,not-saved",
};
const progress = { pos: 0, bar: 1, speed: ".75", count: 2, ended: false };
const plan = {
  pos: 0,
  bar: 1,
  advice: { hand: "left", speed: 0.5, repeats: 2, exercise: "Count along." },
};

test("a learner keeps a playable score and practice without the original image", () => {
  const storage = memory();
  const first = journal(storage);
  first.nameProfile("Maya");
  const id = first.save(lesson, progress, plan);
  first.progress(id, { ...progress, pos: 1 });
  const second = journal(storage);
  assert.equal(second.active().name, "Maya");
  const saved = second.find(lesson);
  assert.equal(saved.pos, 1);
  assert.equal(saved.speed, ".75");
  assert.equal(saved.plans[0].pos, 0);
  assert.deepEqual(saved.plans[0].advice, plan.advice);
  assert.ok(!storage.getItem(journalKey).includes("data:image"));
  second.save(lesson, progress, plan);
  assert.equal(second.lesson(id).plans.length, 1);
  second.complete(id, saved.plans[0].id, true);
  assert.ok(journal(storage).lesson(id).plans[0].done);
  second.removePlan(id, saved.plans[0].id);
  assert.deepEqual(second.lesson(id).plans, []);
  second.removeLesson(id);
  assert.equal(second.find(lesson), undefined);
});

test("different learners can keep separate progress on the same song, including in two tabs", () => {
  const storage = memory();
  const one = journal(storage);
  one.nameProfile("Maya");
  const first = one.active().id;
  const id = one.save(lesson, progress);
  const two = journal(storage);
  two.nameProfile("Jonah");
  assert.equal(two.find(lesson), undefined);
  two.save(lesson, progress, plan);
  one.progress(id, { ...progress, pos: 1 });
  two.refresh();
  assert.equal(two.find(lesson).pos, 0);
  assert.equal(two.find(lesson).plans.length, 1);
  assert.equal(journal(storage).active().name, "Jonah");
  two.select(first);
  assert.equal(two.find(lesson).pos, 1);
  assert.equal(two.find(lesson).plans.length, 0);
  two.removeProfile(first);
  assert.equal(two.active(), undefined);
  assert.equal(journal(storage).people().length, 1);
  assert.throws(() => one.progress(id, progress));
  assert.equal(journal(storage).people()[0].name, "Jonah");
});

test("failed storage writes leave the last successful version intact", () => {
  const storage = memory();
  const data = journal(storage);
  data.nameProfile("Maya");
  const id = data.save(lesson, progress);
  storage.setItem = () => {
    throw Error("quota");
  };
  assert.throws(() => data.progress(id, { ...progress, pos: 1 }), /quota/);
  assert.equal(data.lesson(id).pos, 0);
  assert.equal(journal(storage).lesson(id).pos, 0);
});

test("backup restore checks the latest local copy and retains unrelated profiles", () => {
  const storage = memory();
  const first = journal(storage);
  first.nameProfile("A");
  const original = first.active();
  const changed = { ...original, name: "Cloud", revision: "v1" };
  const other = journal(storage);
  other.nameProfile("B");
  other.nameProfile("Updated", original.id);
  assert.throws(() => first.restoreProfile(changed, JSON.stringify(original)));
  first.refresh();
  assert.equal(first.active().name, "Updated");
  first.restoreProfile(changed, JSON.stringify(first.active()));
  assert.equal(first.active().name, "Cloud");
  assert.equal(first.people().length, 2);
  assert.throws(() => first.rememberVersion(original.id, null, "v2"));
});

test("tutor names follow the learner locally, outside the backup record", () => {
  const disk = memory();
  const library = journal(disk);
  library.nameProfile("A", undefined, " Pip ");
  const a = library.active().id;
  assert.equal(journal(disk).tutorName(), "Pip");
  assert.ok(!JSON.stringify(library.active()).includes("Pip"));
  library.nameProfile("B");
  assert.equal(library.tutorName(), "");
  library.select(a);
  assert.equal(library.tutorName(), "Pip");
  library.nameProfile("A", a, "");
  assert.equal(library.tutorName(), "");
  library.nameProfile("A", a, "Dot");
  library.select(null);
  assert.equal(library.tutorName(), "");
  library.removeProfile(a);
  assert.equal(journal(disk).tutorName(a), "");
});
