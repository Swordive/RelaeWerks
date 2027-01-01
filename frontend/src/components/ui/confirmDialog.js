// In-app replacement for window.confirm. Resolves true only on the confirm button.
export function confirmDialog(message) {
  const verb = /\b(delete|remove|discard|disconnect|revoke|disable|close)\b/i.exec(message)?.[1];
  const label = verb ? verb[0].toUpperCase() + verb.slice(1).toLowerCase() : "Continue";
  const box = document.createElement("dialog");
  box.className = "rw-confirm";
  box.setAttribute("aria-label", "Please confirm");
  box.innerHTML = `<form method="dialog"><h2>Are you sure?</h2><p></p><div><button value="no" autofocus>Cancel</button><button value="yes"></button></div></form>`;
  box.querySelector("p").textContent = message;
  const yes = box.querySelector('[value="yes"]');
  yes.textContent = label;
  if (verb) yes.className = "is-danger";
  (document.querySelector(".rx") || document.body).append(box);
  box.showModal();
  return new Promise((resolve) => box.addEventListener("close", () => { box.remove(); resolve(box.returnValue === "yes"); }, { once: true }));
}
