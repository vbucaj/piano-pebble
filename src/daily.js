import { contextFor } from "./tutor/context.js";
import { localAdvice } from "./tutor/local.js";

// Use local calendar dates so a late practice and DST changes count correctly.
export function localDay(date = new Date()) {
  return [
    date.getFullYear(),
    String(date.getMonth() + 1).padStart(2, "0"),
    String(date.getDate()).padStart(2, "0"),
  ].join("-");
}
export function weekCount(days, now) {
  const start = new Date(now);
  start.setDate(start.getDate() - 6);
  return days.filter((day) => day >= localDay(start) && day <= localDay(now))
    .length;
}

export function dailyFocus(lessons, music, last) {
  for (const item of lessons) {
    const plan = item.plans.find((p) => !p.done);
    if (plan) return { item, plan };
  }
  const item = lessons[0];
  const song = music(item);
  let pos = item.ended ? 0 : item.pos;
  // Move forward when the family returns without moving the lesson bookmark.
  if (last && last.lessonId === item.id && last.bookmark === item.pos) {
    const next = song.findIndex(
      (step) => step.bar > last.bar && step.keys.length,
    );
    pos = next < 0 ? 0 : next;
  }
  return {
    item,
    plan: {
      pos,
      bar: song[pos].bar,
      advice: localAdvice(contextFor(song, pos)),
    },
  };
}
