import { apiUrl, nativeIOS, pickPhoto } from "#platform";
import { $ } from "./ui.js";
import { photoCanvas, png } from "./photo.js";
import { cropPhoto, resetCrop } from "./crop.js";
import { scan } from "./scanner.js";
import { cancelScan, recognize } from "./recognizer.js";
import { setupPlans } from "./plans.js";
import { serverScan } from "./server-scan.js";

const fullReader = nativeIOS || ["http:", "https:"].includes(location.protocol);
const endpoint = apiUrl("/api/scan");
// iPadOS can identify as desktop Safari. Do not start the memory-intensive
// reader while the system camera is still returning a full-resolution photo.
const appleMobile =
  nativeIOS ||
  (fullReader &&
    (/iPhone|iPad|iPod/.test(navigator.userAgent) ||
      (navigator.platform === "MacIntel" && navigator.maxTouchPoints > 1)));
const serverNotice =
  "Sends this page to the PianoPebble server for this scan only. No photo is saved or sent to the tutor.";

export function setupPhotos({ busy, openEdit, setPhoto, openScan }) {
  let current,
    canvas,
    parentCode = "",
    scanCode = "",
    usingServer = false,
    serverAvailable = false;
  const modal = $("modal");
  const toggle = $("serverMode");
  function describe() {
    $("downloadInfo").textContent = !fullReader
      ? "Offline quick scan reads one treble row from middle C to G. Open the web app for full-page recognition."
      : nativeIOS && !serverAvailable
        ? "Take a photo, then rotate or crop it before scanning on this iPhone."
        : appleMobile
          ? "After you take a photo, you can rotate it and choose how to scan it."
          : toggle.checked
            ? serverNotice
            : "Your photo stays on this device. The first scan downloads about 185 MB.";
  }
  toggle.onchange = describe;
  describe();
  if (endpoint)
    fetch(endpoint)
      .then((r) => (r.ok ? r.json() : null))
      .then((status) => {
        if (status?.billing) {
          if (!nativeIOS)
            setupPlans((code) => {
              parentCode = code;
              serverAvailable = !!code;
              $("serverChoice").hidden = appleMobile || !serverAvailable;
              if (!code) toggle.checked = false;
              describe();
            }, status.available);
          return;
        }
        serverAvailable = status?.available === true;
        describe();
        $("serverChoice").hidden = appleMobile || !serverAvailable;
        if (!$("scanOptions").hidden) updateOptions();
        else if (canvas && modal.open && (current || !$("retry").hidden))
          alternative();
      })
      .catch(() => {});

  $("source").onclose = () => {
    toggle.checked = false;
    describe();
  };
  if (nativeIOS) {
    // Keep the web file controls out of the native picker's tap path.
    let selecting = false;
    for (const id of ["camera", "file", "replacement"]) {
      const input = $(id);
      const label = input.parentElement;
      const button = document.createElement("button");
      button.id = label.id;
      button.className = label.className;
      input.hidden = true;
      button.append(...label.childNodes);
      label.replaceWith(button);
      button.onclick = async () => {
        if (selecting || input.disabled) return;
        selecting = true;
        const dialog = button.closest("dialog");
        const error = dialog === modal ? $("error") : $("pickerError");
        error.textContent = "";
        try {
          const file = await pickPhoto(id === "camera");
          if (file && dialog.open) await load(file);
        } catch (e) {
          error.textContent = e.message;
        } finally {
          selecting = false;
        }
      };
    }
    $("source").addEventListener("close", () => {
      $("pickerError").textContent = "";
    });
  }
  // A real tap lands on the native input inside the active dialog. Keep the
  // camera file selected until decoding has finished, including on WebKit.
  for (const input of [$("file"), $("camera"), $("replacement")]) {
    input.onchange = async () => {
      const file = input.files[0];
      if (!file) return;
      try {
        await load(file, $("source").open && toggle.checked);
      } finally {
        if (input.files[0] === file) input.value = "";
      }
    };
  }
  function updateOptions() {
    $("fastOption").hidden = !(serverAvailable || scanCode);
    $("phoneScan").classList.toggle("primary", !(serverAvailable || scanCode));
  }
  function scanPreview(server, source = canvas) {
    try {
      // Keep the full upright photo for review. Only scan the selection.
      canvas = cropPhoto(source);
      load(null, server);
    } catch {
      $("error").textContent = "Couldn’t crop the page. Try a larger section.";
    }
  }
  $("fastScan").onclick = () => scanPreview(true);
  $("phoneScan").onclick = () => scanPreview(false);
  $("rotatePage").onclick = () => {
    const rotated = document.createElement("canvas");
    rotated.width = canvas.height;
    rotated.height = canvas.width;
    const g = rotated.getContext("2d");
    g.translate(rotated.width, 0);
    g.rotate(Math.PI / 2);
    g.drawImage(canvas, 0, 0);
    canvas.width = canvas.height = 1;
    canvas = rotated;
    resetCrop(true);
    setPhoto(rotated.toDataURL("image/jpeg", 0.94));
  };
  function stop() {
    current?.abort();
    current = null;
    cancelScan();
  }
  function clearPhoto() {
    stop();
    if (canvas) canvas.width = canvas.height = 1;
    canvas = null;
    scanCode = "";
    usingServer = false;
    busy(false);
  }
  window.addEventListener("pagehide", () => {
    scanCode = "";
  });
  modal.onclose = () => {
    if (!modal.open) clearPhoto();
  };
  function progress(message, fraction) {
    $("statusText").textContent = message;
    if (fraction == null) $("meter").removeAttribute("value");
    else $("meter").value = fraction;
  }
  function alternative() {
    $("alternative").hidden = !(serverAvailable || scanCode) || !canvas;
    $("switchScan").textContent = usingServer
      ? "Scan on this device instead"
      : "Scan on server instead";
    $("scanNotice").textContent = usingServer
      ? nativeIOS
        ? "Your photo stays on this iPhone."
        : "The first scan on this device downloads about 185 MB."
      : serverNotice;
  }
  async function load(file, onServer = false) {
    stop();
    if (file && $("source").open) scanCode = parentCode;
    $("source").close();
    $("explain").close();
    toggle.checked = false;
    describe();
    if (!modal.open) openEdit(true);
    current = new AbortController();
    const { signal } = current;
    usingServer = onServer;
    if (file) {
      canvas = null;
      setPhoto("");
    }
    $("error").textContent = "";
    $("notes").value = "";
    busy(true);
    modal.scrollTop = 0;
    progress("Opening the photo…", 0.01);
    try {
      if (file) {
        const next = await photoCanvas(file, appleMobile ? 2048 : 2400);
        if (signal.aborted) return;
        const preview = next.toDataURL("image/jpeg", 0.94);
        if (preview === "data:,")
          throw Error("Try a smaller picture of one exercise.");
        canvas = next;
        setPhoto(preview);
        if (appleMobile && !onServer) {
          $("meter").hidden = true;
          $("modalTitle").textContent = "Check your photo";
          $("statusText").textContent =
            "Make sure the notes are upright and the whole exercise is visible.";
          resetCrop(true);
          $("scanOptions").hidden = false;
          updateOptions();
          return;
        }
      }
      if (
        canvas.width < 140 ||
        canvas.height < 48 ||
        canvas.height > 2.5 * canvas.width
      )
        throw Error("Use a wider photo that shows the entire line of music.");
      alternative();
      let result;
      if (usingServer) {
        progress("Preparing a grayscale copy…");
        result = await serverScan(canvas, signal, progress, scanCode);
      } else if (fullReader) {
        progress("Preparing the music reader…", 0.02);
        const blob = await png(canvas);
        if (signal.aborted) return;
        result = await recognize(blob, progress);
      } else {
        const text = scan(canvas).replace(
          /([C-G])(2?)/g,
          (_, k, b) => k + "4" + (b ? ":2" : ""),
        );
        result = { text };
      }
      if (signal.aborted) return;
      const { text } = result;
      if (!text)
        throw Error(
          "No clear notes found. Include the clefs at the start of the music.",
        );
      busy(false);
      $("notes").value = text;
      progress("Check the notes before playing.", 1);
      if (fullReader) openScan(result);
    } catch (error) {
      if (signal.aborted) return;
      busy(false);
      $("error").textContent = error.message || "Please try another photo.";
      $("editor").hidden = true;
      $("save").hidden = true;
      $("modalTitle").textContent = canvas
        ? "Let’s try that page again"
        : "Couldn’t open the photo";
      $("statusText").textContent = canvas
        ? "Your photo is ready. Try again or crop it to just the music."
        : "Choose a photo from your library or try taking a new one.";
      $("retry").hidden = !canvas;
      $("retry").textContent = usingServer ? "Retry server scan" : "Retry scan";
      $("replace").classList.toggle("primary", !canvas);
      alternative();
    } finally {
      if (!signal.aborted) current = null;
    }
  }
  $("retry").onclick = () => load(null, usingServer);
  $("switchScan").onclick = () => load(null, !usingServer);
  $("rescan").onclick = () => {
    if (modal.open && !current) scanPreview(usingServer, $("preview"));
  };
  return { importPhoto: (file) => load(file), clearPhoto };
}
