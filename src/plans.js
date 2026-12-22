import { $ } from "./ui.js";

const freeLimit = 2;

// Describe allowances only. A shared device may have several learners, and
// the selected learner never identifies a billing account.
function setupHomePlans(browse, available) {
  const summaries = [".welcomeActions", "#deskActions"].map((selector) => {
    const summary = element("button", null, "planSummary");
    summary.type = "button";
    summary.setAttribute("aria-haspopup", "dialog");
    summary.onclick = browse;
    const lead = element("span", null, "summaryLead");
    lead.append(
      element("b", "Scan free on this device"),
      element("span", "Compare plans"),
    );
    const line = element("span", "", "summaryPrice");
    summary.append(lead, line);
    document.querySelector(selector).after(summary);
    return line;
  });
  function update(plus) {
    for (const line of summaries) {
      line.textContent = !available
        ? "Server scanning is currently unavailable."
        : plus
          ? `Free includes ${freeLimit} server scans a month. Plus includes ${plus.limit} for ${plus.cost}/month.`
          : `Free includes ${freeLimit} server scans a month.`;
    }
  }
  update();
  if (available)
    fetch("/api/v1/billing/plans", { redirect: "error" })
      .then((response) => (response.ok ? response.json() : null))
      .then((data) =>
        update(data?.plans.find((plan) => plan.mode === "subscription")),
      )
      .catch(() => update());
}

function element(tag, text, className) {
  const node = document.createElement(tag);
  if (text) node.textContent = text;
  if (className) node.className = className;
  return node;
}

// Only the web pilot enables plans. The comparison is public, but balances
// and checkout eligibility must come from a verified parent session.
export function setupPlans(allow, available) {
  const panel = $("familyPlans"),
    dialog = $("source"),
    title = $("sourceTitle"),
    scanTitle = title.textContent,
    code = $("parentCode"),
    status = $("planStatus"),
    actions = $("planActions"),
    form = $("planForm");
  let current,
    choice,
    verified = false;
  function clear() {
    current?.abort();
    current = choice = null;
    verified = actions.inert = false;
    allow("");
    actions.replaceChildren();
    code.value = status.textContent = "";
    code.disabled = $("checkPlan").disabled = false;
    panel.open = false;
    dialog.classList.remove("plansOnly");
    title.textContent = scanTitle;
  }
  function browse() {
    dialog.classList.add("plansOnly");
    title.textContent = "Family plans";
    panel.open = true;
    dialog.showModal();
    dialog.scrollTop = 0;
  }
  dialog.addEventListener("close", clear);
  window.addEventListener("pagehide", clear);
  panel.hidden = $("browsePlans").hidden = false;
  $("browsePlans").onclick = browse;
  setupHomePlans(browse, available);
  panel.ontoggle = () => {
    if (panel.open && !actions.childElementCount && !current) request("plans");
  };
  if (location.hash === "#family-plans") {
    browse();
    history.replaceState(null, "", location.pathname + location.search);
  }

  function button(label, click) {
    const b = element("button", label);
    b.type = "button";
    b.onclick = click;
    return b;
  }
  function render(data) {
    actions.replaceChildren();
    const checked = !!data.name;
    verified = checked;
    if (checked) actions.before(status);
    else actions.after(status);
    const plus = data.plans.find((p) => p.mode === "subscription");
    const packs = data.plans.filter((p) => p.mode === "payment");
    function select(offer) {
      if (checked) return request("checkout/" + offer.name);
      choice = offer.name;
      status.textContent =
        "Enter your parent code to confirm eligibility and price for " +
        (offer.mode === "payment" ? offer.limit + " extra scans" : "Plus") +
        ".";
      code.focus();
    }
    function tier(name, price, description) {
      const card = element("section", null, "tier");
      const head = element("div", null, "row");
      head.append(element("h3", name), element("strong", price));
      card.append(head, element("p", description));
      if (data.name === name)
        card.append(element("b", "Current plan", "currentPlan"));
      actions.append(card);
      return card;
    }
    const free = tier(
      "Free",
      "No charge",
      freeLimit + " server scans per calendar month. No card required.",
    );
    if (data.name !== "Plus" && !data.blocked)
      free.append(
        button(checked ? "Continue with Free" : "Use Free", () => {
          if (dialog.classList.contains("plansOnly")) dialog.close();
          else {
            panel.open = false;
            dialog.scrollTop = 0;
          }
        }),
      );
    if (plus || data.name === "Plus") {
      const card = tier(
        "Plus",
        plus ? plus.cost + "/month" : "Monthly",
        (plus?.limit ?? data.limit) +
          " server scans each billing month. Cancel anytime.",
      );
      if (plus && available)
        card.append(button("Choose Plus", () => select(plus)));
    }
    if (packs.length) {
      const section = element("section", null, "packs");
      section.append(
        element("h3", "Extra scans"),
        element(
          "p",
          "One-time packs work with either plan. Included scans are used first. Extras never expire or refill automatically.",
        ),
      );
      for (const pack of packs) {
        const row = button(pack.limit + " extra scans", () => select(pack));
        row.append(element("strong", pack.cost + " once"));
        row.disabled = !available;
        section.append(row);
      }
      actions.append(section);
    }
    if (data.manage)
      actions.append(
        button("Manage billing in Stripe", () => request("portal")),
      );
    if (checked) {
      const date = new Date(data.end * 1000).toLocaleDateString(
        undefined,
        data.name === "Free" ? { timeZone: "UTC" } : {},
      );
      const event =
        data.name === "Free" ? "Resets" : data.ending ? "Ends" : "Renews";
      status.textContent =
        data.name +
        " · " +
        data.remaining +
        " of " +
        data.limit +
        " included scans left. " +
        event +
        " " +
        date +
        ". " +
        data.credits +
        " extra scans available.";
      if (data.blocked)
        status.textContent += " Check your subscription in Stripe.";
      if (available && (data.remaining || data.credits))
        allow(code.value.trim());
      else if (available)
        status.textContent +=
          " Scan on this device for free or add extra scans.";
      if (choice)
        status.textContent += data.plans.some((p) => p.name === choice)
          ? " Review the price and select again to continue."
          : " That offer is unavailable for your account.";
      choice = null;
    } else
      status.textContent =
        "Free is the default. Enter your parent code to check your balance or change plans.";
    if (data.unavailable) status.textContent += " Some prices are unavailable.";
    if (!available) status.textContent += " Server scanning is unavailable.";
    if (checked) {
      if (dialog.classList.contains("plansOnly")) dialog.scrollTop = 0;
      else status.scrollIntoView({ block: "nearest" });
    }
  }
  async function request(path) {
    const publicList = path === "plans";
    if (current) return;
    const controller = (current = new AbortController());
    if (!publicList) allow("");
    code.disabled = $("checkPlan").disabled = true;
    actions.inert = true;
    if (!publicList) status.scrollIntoView({ block: "nearest" });
    status.textContent = publicList
      ? "Loading plans…"
      : "Checking your family plan…";
    try {
      const response = await fetch("/api/v1/billing/" + path, {
        ...(publicList
          ? {}
          : {
              method: "POST",
              headers: { Authorization: "Bearer " + code.value.trim() },
            }),
        redirect: "error",
        signal: controller.signal,
      });
      if (controller.signal.aborted) return;
      if (response.status === 401)
        return (status.textContent = "Check your parent code and try again.");
      if (response.status === 409)
        return (status.textContent =
          "Check your current plan or finish the checkout you already started.");
      if (!response.ok) throw Error();
      const data = await response.json();
      if (controller.signal.aborted) return;
      if (publicList || path === "status") return render(data);
      if (
        !["https://checkout.stripe.com", "https://billing.stripe.com"].includes(
          new URL(data.url).origin,
        )
      )
        throw Error();
      location.assign(data.url);
    } catch {
      if (!controller.signal.aborted)
        status.textContent =
          "Couldn’t check billing. You can still scan on this device.";
    } finally {
      if (controller === current) {
        current = null;
        actions.inert = false;
        code.disabled = $("checkPlan").disabled = false;
      }
    }
  }
  form.onsubmit = (event) => {
    event.preventDefault();
    request("status");
  };
  code.oninput = () => {
    allow("");
    if (verified) {
      actions.replaceChildren();
      choice = null;
    }
    verified = false;
    status.textContent = "";
  };
}
