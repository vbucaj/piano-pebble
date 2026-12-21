import { profilesUrl } from "#platform";
import { $ } from "./ui.js";

export function setupBackups(store, switchHome) {
  if (!profilesUrl) return;
  $("profilePrivacy").textContent =
    "Practice is saved on this device. Cloud backup is optional. Anyone using this device can switch local profiles.";
  const dialog = $("backup"),
    login = $("familyLogin"),
    input = $("backupCode"),
    actions = $("cloudActions"),
    status = $("backupStatus");
  let session, pending, timer;
  const element = (tag, label) => {
    const node = document.createElement(tag);
    node.textContent = label;
    return node;
  };
  function button(parent, label, run, style = "link") {
    const b = element("button", label);
    b.className = style;
    b.onclick = run;
    parent.append(b);
  }
  function disconnect() {
    clearTimeout(timer);
    session?.controller.abort();
    session = null;
    input.value = "";
    actions.replaceChildren();
    status.textContent = "";
  }
  dialog.onclose = () => {
    input.value = "";
    actions.replaceChildren();
    if (!session?.id) disconnect();
  };
  async function request(s, method, path = "", body, version) {
    const response = await fetch(profilesUrl + path, {
      method,
      credentials: "omit",
      redirect: "error",
      cache: "no-store",
      headers: {
        Authorization: "Bearer " + s.code,
        ...(body ? { "Content-Type": "application/json" } : {}),
        ...(version ? { "If-Match": '"' + version + '"' } : {}),
      },
      body: body ? JSON.stringify(body) : undefined,
      signal: AbortSignal.any([
        s.controller.signal,
        AbortSignal.timeout(30000),
      ]),
    });
    if (!response.ok) {
      const error = Error();
      error.status = response.status;
      throw error;
    }
    const value = await response.json();
    s.controller.signal.throwIfAborted();
    return value;
  }
  function report(s, error) {
    if (s !== session) return;
    const msg =
      {
        400: "Check your saved lesson and practice plan before trying again.",
        401: "Check your family code and try again.",
        404: "This backup isn’t available.",
        409: "The cloud copy changed or the family library is full. Reopen Cloud backup and check the saved copies.",
        413: "This learner’s library is too large to back up.",
      }[error.status] ||
      "Couldn’t finish the backup request. Your local practice is still here. Try again.";
    disconnect();
    status.textContent = msg;
    login.hidden = false;
    if (!dialog.open) {
      $("storageAlert").hidden = false;
      $("storageAlert").textContent = msg;
    }
  }
  function run(s, fn) {
    if (pending) return;
    actions.inert = login.inert = true;
    status.textContent = "Connecting…";
    pending = fn()
      .catch((err) => report(s, err))
      .finally(() => {
        pending = null;
        actions.inert = login.inert = false;
        if (session?.dirty) changed();
      });
  }
  function changed() {
    if (!session?.id) return;
    if (store.active()?.id !== session.id) return disconnect();
    if (session.snapshot === JSON.stringify(store.active())) return;
    session.dirty = true;
    clearTimeout(timer);
    const s = session;
    timer = setTimeout(() => {
      if (session === s && s.dirty) run(s, () => upload(s));
    }, 450);
  }
  async function upload(s) {
    const p = store.active();
    if (!p || p.id !== s.id) return disconnect();
    const sent = structuredClone(p);
    s.dirty = false;
    const result = await request(s, "PUT", "/" + p.id, sent);
    sent.revision = result.revision;
    s.snapshot = JSON.stringify(sent);
    store.rememberVersion(p.id, p.revision ?? null, result.revision);
    if (dialog.open)
      await show(s, "Backed up. Changes will save during this session.");
  }
  async function show(s, message = "") {
    const { profiles } = await request(s, "GET");
    const active = store.active();
    login.hidden = true;
    actions.replaceChildren();
    status.textContent = message;
    if (active && !s.id) {
      const card = element("section", "");
      card.append(
        element("b", active.name),
        element(
          "small",
          "Save this nickname, lessons, progress and plans for your family. Photos stay on this device. Changes back up until you switch learners, stop backup or close the app.",
        ),
      );
      button(
        card,
        "Start backup",
        () => {
          if (active.id !== store.active()?.id) return disconnect();
          s.id = active.id;
          run(s, () => upload(s));
        },
        "primary",
      );
      actions.append(card);
    }
    if (s.id)
      button(actions, "Stop automatic backup", () => {
        disconnect();
        login.hidden = false;
        status.textContent =
          "Backup stopped. Your saved copies are still in the cloud.";
      });
    actions.append(
      element("h3", profiles.length ? "Family backups" : "No backups yet"),
    );
    for (const item of profiles) {
      const card = element("section", "");
      card.append(
        element("b", item.name),
        element("small", new Date(item.saved).toLocaleString()),
      );
      button(card, "Restore", () => confirmAction(s, item, false));
      button(
        card,
        "Delete backup",
        () => confirmAction(s, item, true),
        "link danger",
      );
      actions.append(card);
    }
  }
  function confirmAction(s, item, remove) {
    const local = store.people().find((p) => p.id === item.id);
    const expected = JSON.stringify(local);
    actions.replaceChildren(
      element("b", item.name),
      element(
        "p",
        remove
          ? "Delete this cloud copy? Practice already saved on devices stays there."
          : (local ? "This replaces this learner’s local practice. " : "") +
              "This opens the backup and ends the current practice session.",
      ),
    );
    status.textContent = "";
    button(
      actions,
      remove ? "Delete cloud copy" : "Restore and open",
      () =>
        run(s, async () => {
          const path = "/" + item.id;
          if (remove) {
            await request(s, "DELETE", path, null, item.revision);
            if (s.id === item.id) s.id = null;
            if (local?.revision)
              store.rememberVersion(item.id, local.revision, null);
            return show(s, "Cloud copy deleted.");
          }
          const profile = await request(s, "GET", path);
          if (profile.revision !== item.revision)
            throw Object.assign(Error(), { status: 409 });
          if (
            store
              .people()
              .some(
                (p) =>
                  p.id !== profile.id &&
                  p.name.toLowerCase() === profile.name.toLowerCase(),
              )
          ) {
            return show(
              s,
              "Rename the other learner with that nickname first.",
            );
          }
          store.restoreProfile(profile, expected);
          dialog.close();
          switchHome();
        }),
      "primary",
    );
    button(actions, "Cancel", () => run(s, () => show(s)));
  }
  $("openBackup").onclick = () => {
    $("account").close();
    login.hidden = !!session;
    status.textContent = "";
    dialog.showModal();
    if (session) {
      const s = session;
      if (pending) status.textContent = "Saving…";
      else run(s, () => show(s, "Automatic backup is on for this session."));
    } else input.focus();
  };
  login.onsubmit = (e) => {
    e.preventDefault();
    const code = input.value.trim();
    input.value = "";
    if (!code || /^sk-/i.test(code)) {
      status.textContent = "Enter a family invitation code.";
      return;
    }
    const s = (session = { code, controller: new AbortController() });
    run(s, () => show(s));
  };
  return { changed, disconnect };
}
