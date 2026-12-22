import test from "node:test";
import assert from "node:assert/strict";
import { localDay, weekCount, dailyFocus } from "../src/daily.js";
import { journal, journalKey } from "../src/journal.js";
import { buildLesson } from "../src/lessons.js";

test("today prioritizes unfinished practice then uses the current lesson position", () => {
  const item = { plans: [], pos: 5 };
  const plan = { pos: 1, done: false };
  const other = { plans: [plan] };
  const pick = () => dailyFocus([item, other], () => buildLesson(5));
  assert.equal(pick().plan, plan);
  plan.done = true;
  assert.equal(pick().plan.bar, 2);
  item.id = "sample";
  assert.equal(
    dailyFocus([item], () => buildLesson(5), {
      lessonId: item.id,
      bookmark: 5,
      bar: 2,
    }).plan.bar,
    3,
  );
  assert.equal(
    dailyFocus([item], () => buildLesson(5), {
      lessonId: item.id,
      bookmark: 5,
      bar: 4,
    }).plan.bar,
    1,
  );
  item.ended = true;
  assert.equal(pick().plan.pos, 0);
});
test("daily completion counts once per local day, stays separate and follows deletion", () => {
  let raw;
  const storage = {
    getItem: () => raw,
    setItem: (k, v) => {
      assert.equal(k, journalKey);
      raw = v;
    },
  };
  const j = journal(storage);
  j.nameProfile("A");
  const id = j.active().id;
  const lesson = j.save({ book: 5, title: "Music" }, { pos: 0 }, { pos: 0 });
  const plan = j.lesson(lesson).plans[0].id;
  const today = new Date(2027, 0, 3, 23, 15);
  for (const day of [
    "2026-12-27",
    "2026-12-28",
    localDay(today),
    localDay(today),
  ])
    j.finishDaily(lesson, plan, day);
  assert.equal(j.lesson(lesson).plans[0].done, true);
  assert.equal(weekCount(journal(storage).practiceDays(), today), 2);
  j.nameProfile("B");
  assert.deepEqual(j.practiceDays(), []);
  j.removeProfile(id);
  assert.ok(!raw.includes("2027-01-03"));
});
