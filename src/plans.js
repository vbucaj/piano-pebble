import { $ } from "./ui.js";

// Only the web scanner advertises billing. Never store the parent's code.
export function setupPlans(allow, available) {
  const panel = $("familyPlans"),
    code = $("parentCode"),
    status = $("planStatus"),
    actions = $("planActions");
  let current;
  function clear() {
    current?.abort();
    current = null;
    allow("");
    actions.replaceChildren();
    code.value = status.textContent = "";
    code.disabled = $("checkPlan").disabled = false;
    panel.open = false;
  }
  $("source").addEventListener("close", clear);
  window.addEventListener("pagehide", clear);
  panel.hidden = false;
  if (location.hash === "#family-plans") {
    if (!$("source").open) $("source").showModal();
    panel.open = true;
    status.textContent = "Enter your parent code to check your plan.";
    history.replaceState(null, "", location.pathname + location.search);
  }
  function action(label, path) {
    const button = document.createElement("button");
    button.type = "button";
    if (typeof label === "string") button.textContent = label;
    else {
      const plan = document.createElement("span");
      const price = document.createElement("strong");
      plan.textContent = label.name + " · " + label.limit + " scans";
      price.textContent = label.cost + "/month";
      button.replaceChildren(plan, price);
    }
    button.onclick = () => request(path);
    actions.append(button);
  }
  async function request(path) {
    if (current) return;
    const controller = (current = new AbortController());
    const token = code.value.trim();
    actions.replaceChildren();
    allow("");
    code.disabled = $("checkPlan").disabled = true;
    status.textContent = "Checking your family plan…";
    try {
      const response = await fetch("/api/v1/billing/" + path, {
        method: "POST",
        headers: { Authorization: "Bearer " + token },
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
      if (path !== "status") {
        if (
          ![
            "https://checkout.stripe.com",
            "https://billing.stripe.com",
          ].includes(new URL(data.url).origin)
        )
          throw Error();
        location.assign(data.url);
        return;
      }
      if (data.name) {
        const date = new Date(data.end * 1000).toLocaleDateString();
        status.textContent =
          data.name +
          " · " +
          data.remaining +
          " of " +
          data.limit +
          " scans left. " +
          (data.ending ? "Ends " : "Renews ") +
          date +
          ".";
        if (data.remaining && available) allow(token);
      } else if (data.blocked)
        status.textContent =
          "Server scans are paused. Review your subscription in Stripe.";
      else {
        status.textContent = "Free · Scan on this device as often as you like.";
        if (available)
          for (const plan of data.plans) action(plan, "checkout/" + plan.name);
      }
      if (!available) status.textContent += " Server scanning is unavailable.";
      if (data.manage) action("Manage billing in Stripe", "portal");
      panel.scrollIntoView({ block: "nearest" });
    } catch {
      if (!controller.signal.aborted)
        status.textContent =
          "Couldn’t check billing. You can still scan on this device.";
    } finally {
      if (controller === current) {
        current = null;
        code.disabled = $("checkPlan").disabled = false;
      }
    }
  }
  $("planForm").onsubmit = (event) => {
    event.preventDefault();
    request("status");
  };
  code.oninput = () => {
    allow("");
    actions.replaceChildren();
    status.textContent = "";
  };
}
