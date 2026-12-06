const menuToggle = document.getElementById("menuToggle");
const nav = document.getElementById("mainNav");
menuToggle.addEventListener("click", () => {
  const isOpen = nav.classList.toggle("open");
  menuToggle.setAttribute("aria-expanded", String(isOpen));
  menuToggle.textContent = isOpen ? "✕" : "☰";
});
nav.querySelectorAll("a").forEach(link => link.addEventListener("click", () => {
  nav.classList.remove("open");
  menuToggle.setAttribute("aria-expanded", "false");
  menuToggle.textContent = "☰";
}));
document.getElementById("year").textContent = new Date().getFullYear();

document.getElementById("joinForm").addEventListener("submit", event => {
  event.preventDefault();
  const data = new FormData(event.currentTarget);
  const subject = encodeURIComponent("AGNEE Sports Club — Student Interest");
  const body = encodeURIComponent(
    `Name: ${data.get("name")}\nCourse / Year: ${data.get("course") || "Not provided"}\nSport: ${data.get("sport")}\nMessage: ${data.get("message") || "—"}`
  );
  // Replace this address with the club's official email before publishing.
  window.location.href = `mailto:agnee.sports@your-college.edu?subject=${subject}&body=${body}`;
});
