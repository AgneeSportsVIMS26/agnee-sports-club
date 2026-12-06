const form = document.getElementById("registrationForm");
const message = document.getElementById("formMessage");
const button = document.getElementById("submitButton");
const flash = document.getElementById("flashMessage");

form.addEventListener("submit", async (event) => {
  event.preventDefault();
  if (!form.reportValidity()) return;

  const payload = Object.fromEntries(new FormData(form).entries());
  button.disabled = true;
  button.innerHTML = 'SUBMITTING DETAILS <span>…</span>';
  message.textContent = "Submitting your details securely…";
  message.classList.remove("error");

  try {
    // The API must be deployed with database and email credentials before registrations can be accepted.
    const response = await fetch("/api/register", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(payload)
    });
    const result = await response.json().catch(() => ({}));
    if (!response.ok || !result.success || !result.brNumber) {
      throw new Error(result.message || "The registration service is not connected yet. Your details have not been submitted.");
    }

    form.reset();
    message.textContent = `Your registration is confirmed. Your BR number is ${result.brNumber}.`;
    flash.classList.add("show");
    window.setTimeout(() => flash.classList.remove("show"), 6500);
  } catch (error) {
    message.textContent = error.message || "Unable to submit right now. Please try again later.";
    message.classList.add("error");
  } finally {
    button.disabled = false;
    button.innerHTML = '6. SUBMIT YOUR DETAILS <span>↗</span>';
  }
});
