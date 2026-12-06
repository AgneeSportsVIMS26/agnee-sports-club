/*
  AGNEE WEBSITE SETTINGS
  1. Replace the email below with the official club email.
  2. Save and upload this file to GitHub to publish the change.
*/
const AGNEE_CONTACT_EMAIL = "REPLACE-WITH-OFFICIAL-EMAIL@example.com";

const menuToggle = document.getElementById("menuToggle");
const mainNav = document.getElementById("mainNav");

menuToggle?.addEventListener("click", () => {
  const isOpen = mainNav.classList.toggle("open");
  menuToggle.setAttribute("aria-expanded", String(isOpen));
  menuToggle.setAttribute("aria-label", isOpen ? "Close navigation" : "Open navigation");
});

mainNav?.querySelectorAll("a").forEach(link => {
  link.addEventListener("click", () => {
    mainNav.classList.remove("open");
    menuToggle?.setAttribute("aria-expanded", "false");
  });
});

const filterButtons = document.querySelectorAll(".filter-button");
const sportCards = [...document.querySelectorAll(".sport-card")];
const sportSearch = document.getElementById("sportSearch");
const sportsEmpty = document.getElementById("sportsEmpty");
let activeFilter = "all";

function updateSports() {
  const term = (sportSearch?.value || "").trim().toLowerCase();
  let visible = 0;
  sportCards.forEach(card => {
    const matchesType = activeFilter === "all" || card.dataset.type === activeFilter;
    const matchesSearch = card.dataset.name.includes(term);
    const show = matchesType && matchesSearch;
    card.hidden = !show;
    if (show) visible++;
  });
  if (sportsEmpty) sportsEmpty.hidden = visible !== 0;
}

filterButtons.forEach(button => {
  button.addEventListener("click", () => {
    filterButtons.forEach(item => item.classList.remove("active"));
    button.classList.add("active");
    activeFilter = button.dataset.filter;
    updateSports();
  });
});
sportSearch?.addEventListener("input", updateSports);

document.getElementById("year").textContent = new Date().getFullYear();

const joinForm = document.getElementById("joinForm");
joinForm?.addEventListener("submit", event => {
  event.preventDefault();
  const formData = new FormData(joinForm);
  const name = String(formData.get("name") || "").trim();
  const id = String(formData.get("id") || "").trim();
  const email = String(formData.get("email") || "").trim();
  const sport = String(formData.get("sport") || "").trim();
  const message = String(formData.get("message") || "").trim();

  if (!name || !email || !sport) {
    document.getElementById("formHelp").textContent = "Please complete your name, email and sport of interest.";
    return;
  }
  if (AGNEE_CONTACT_EMAIL.startsWith("REPLACE-")) {
    document.getElementById("formHelp").textContent = "The club's official email has not been configured yet. Please contact the AGNEE team directly for now.";
    return;
  }

  const subject = encodeURIComponent("AGNEE Registration Interest - " + name);
  const body = encodeURIComponent(
    "Hello AGNEE Team,\n\nI would like to get involved with the club.\n\n" +
    "Name: " + name + "\nStudent / Staff ID: " + (id || "Not provided") +
    "\nEmail: " + email + "\nSport of interest: " + sport +
    "\nMessage: " + (message || "Not provided") + "\n\nThank you."
  );
  window.location.href = `mailto:${AGNEE_CONTACT_EMAIL}?subject=${subject}&body=${body}`;
  document.getElementById("formHelp").textContent = "Your email app should open with a prepared message. Review it and press Send.";
});
