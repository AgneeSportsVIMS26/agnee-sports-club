const form = document.getElementById("registrationForm");
const message = document.getElementById("formMessage");
const button = document.getElementById("submitButton");
form.addEventListener("submit", (event) => {
  event.preventDefault();
  if (!form.reportValidity()) return;
  message.textContent = "The secure registration service is being activated. Your details have NOT been submitted. Please return when the official portal link is live.";
  message.classList.add("error");
  button.disabled = true;
  button.textContent = "REGISTRATION PORTAL NOT YET ACTIVE";
});
