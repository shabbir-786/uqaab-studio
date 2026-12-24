// Mobile nav toggle
const menuToggle = document.getElementById("menuToggle");
const navLinks = document.getElementById("navLinks");
if (menuToggle && navLinks) {
  menuToggle.addEventListener("click", () => navLinks.classList.toggle("open"));
}

// Multi-stage scroll choreography for Storm -> Breaking Through -> Uqaab Studio reveal
const hero = document.getElementById("uq-hero");
const capStorm = document.getElementById("capStorm");
const capBreak = document.getElementById("capBreak");
const scrollCue = document.getElementById("scrollCue");
const legibOverlay = document.getElementById("legibOverlay");
const fadeOverlay = document.getElementById("fadeOverlay");
const telemetryText = document.getElementById("telemetryText");

function updateHeroOnScroll() {
  if (!hero) return;
  const rect = hero.getBoundingClientRect();
  const scrollable = Math.max(1, hero.offsetHeight - window.innerHeight);
  const p = Math.min(1, Math.max(0, -rect.top / scrollable));

  // Stage 1: Storm quote fades out cleanly once user begins climbing
  if (capStorm) capStorm.classList.toggle("out", p > 0.16);
  if (scrollCue) scrollCue.style.opacity = p > 0.08 ? "0" : "";

  // Stage 2: Mid-cloud caption ("We lift them above it.")
  if (capBreak) capBreak.classList.toggle("in", p > 0.28 && p < 0.56);

  // Stage 3: Sunlit sky readability + staggered wordmark & copy reveal
  const isLit = p > 0.42;
  const isLogo = p > 0.65;
  const isCopy = p > 0.72;

  hero.classList.toggle("is-lit", isLit);
  hero.classList.toggle("is-logo", isLogo);
  hero.classList.toggle("is-copy", isCopy);

  if (legibOverlay) {
    legibOverlay.style.opacity = Math.min(1, Math.max(0, (p - 0.56) / 0.18)).toFixed(3);
  }
  if (fadeOverlay) {
    fadeOverlay.style.opacity = Math.min(1, Math.max(0, (p - 0.62) / 0.24)).toFixed(3);
  }

  if (telemetryText) {
    const alt = Math.round(p * 4193);
    if (p < 0.30) {
      telemetryText.textContent = `IN THE STORM · ALT ${alt.toLocaleString()} m`;
    } else if (p < 0.58) {
      telemetryText.textContent = `BREAKING THROUGH · ALT ${alt.toLocaleString()} m`;
    } else {
      telemetryText.textContent = `ABOVE THE NOISE · ALT ${alt.toLocaleString()} m`;
    }
  }
}

window.addEventListener("scroll", updateHeroOnScroll, { passive: true });
updateHeroOnScroll();

// Flip process cards to dark as they enter viewport
const processCards = document.querySelectorAll(".uq-process-card");
const observer = new IntersectionObserver(
  (entries) => {
    entries.forEach((entry, idx) => {
      if (entry.isIntersecting) {
        setTimeout(() => entry.target.classList.add("flipped"), idx * 90);
      }
    });
  },
  { threshold: 0.35 }
);
processCards.forEach((card) => observer.observe(card));
