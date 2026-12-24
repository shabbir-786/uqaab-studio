/* Photorealistic Uqaab Eagle Choreography (assets/eagle-flying.webp & eagle-perched.webp)
   - Hero: VERY BIG (65-75% viewport width), lagged mouse-follow + banking + subtle wing-bob
   - Middle sections: Small (~24% viewport width), parked cleanly top-right so text stays readable
   - Final CTA: Big again (~45% viewport width), crossfades seamlessly to perched pose atop #finalCallBtn
   - Scrolling up reverses the perch cleanly; respects mobile & prefers-reduced-motion */
(function () {
  const el = document.getElementById("uq-eagle-sprite");
  const hero = document.getElementById("uq-hero");
  const btn = document.getElementById("finalCallBtn");
  if (!el) return;

  const inner = el.querySelector(".uq-eagle-inner");
  const flying = el.querySelector(".uq-eagle-flying");
  const perched = el.querySelector(".uq-eagle-perched");
  if (!inner || !flying || !perched) return;
  if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;

  let mouseX = window.innerWidth * 0.62;
  let mouseY = window.innerHeight * 0.44;
  let hasMouse = false;

  window.addEventListener("mousemove", (e) => {
    mouseX = e.clientX;
    mouseY = e.clientY;
    hasMouse = true;
  }, { passive: true });

  const onTouch = (e) => {
    if (e.touches && e.touches[0]) {
      mouseX = e.touches[0].clientX;
      mouseY = e.touches[0].clientY;
      hasMouse = true;
    }
  };
  window.addEventListener("touchstart", onTouch, { passive: true });
  window.addEventListener("touchmove", onTouch, { passive: true });

  let x = mouseX;
  let y = mouseY;
  let scale = 1;
  let bank = 0;
  let pitchTilt = 0;
  let perchMix = 0;

  const clamp = (v, a, b) => Math.min(b, Math.max(a, v));
  const lerp = (a, b, t) => a + (b - a) * t;

  function frame(t) {
    const vw = window.innerWidth;
    const vh = window.innerHeight;
    const isMobile = vw <= 760;
    const scrollY = window.scrollY || window.pageYOffset || 0;

    const heroH = hero ? hero.offsetHeight - vh : vh;
    const heroP = hero ? clamp(scrollY / Math.max(1, heroH), 0, 1) : 1;
    const inHero = hero ? heroP < 0.94 : false;

    // Detect #finalCallBtn entering bottom viewport for clean landing perch
    let perch = null;
    let wantPerch = 0;
    const perchScale = isMobile ? 0.64 : 0.54;
    if (btn) {
      const r = btn.getBoundingClientRect();
      if (r.top < vh * 0.92 && r.bottom > 110) {
        wantPerch = clamp((vh * 0.92 - r.top) / (vh * 0.22), 0, 1);
        const halfPerchedH = el.offsetWidth * 0.58 * (810 / 1100) * perchScale * 0.415;
        perch = { x: r.left + r.width * 0.5, y: r.top - halfPerchedH };
      }
    }
    perchMix = lerp(perchMix, wantPerch, 0.08);

    // Target position & scale by zone (Big Hero -> Small Parked -> Big Perched)
    let tx, ty, ts;
    if (inHero) {
      if (isMobile) {
        tx = hasMouse ? lerp(vw * 0.5, mouseX, 0.28) : vw * 0.5;
        ty = lerp(vh * 0.32, vh * 0.24, heroP);
        ts = lerp(0.92, 0.70, heroP);
      } else {
        const defaultHeroX = lerp(vw * 0.50, vw * 0.77, heroP);
        const defaultHeroY = lerp(vh * 0.30, vh * 0.50, heroP);
        tx = hasMouse ? lerp(defaultHeroX, mouseX, 0.42) : defaultHeroX;
        ty = hasMouse ? lerp(defaultHeroY, mouseY, 0.32) : defaultHeroY;
        ts = lerp(0.94, 0.66, heroP); // VERY BIG storm -> clean summit flank
      }
    } else {
      // Middle sections: small (~24% viewport width), parked top-right out of text's way
      const midX = isMobile ? vw * 0.80 : vw * 0.85;
      const midY = isMobile ? vh * 0.18 : vh * 0.22;
      const midScale = isMobile ? 0.32 : 0.34;

      if (perch && perchMix > 0.02) {
        tx = lerp(midX, perch.x, perchMix);
        ty = lerp(midY, perch.y, perchMix);
        ts = lerp(midScale, perchScale, perchMix);
      } else {
        tx = midX;
        ty = midY + Math.sin(t * 0.0018) * 6;
        ts = midScale;
      }
    }

    const px = x;
    const py = y;
    const followSpeed = inHero ? 0.045 : 0.07;
    x = lerp(x, tx, followSpeed);
    y = lerp(y, ty, followSpeed);
    scale = lerp(scale, ts, 0.06);

    const vx = x - px;
    const vy = y - py;
    bank = lerp(bank, clamp(vx * 0.55, -16, 16) * (1 - perchMix), 0.08);
    pitchTilt = lerp(pitchTilt, clamp(-vy * 0.45, -10, 10) * (1 - perchMix), 0.08);

    // Subtle wing-bob: calm glide, faster when moving; still when perched
    const speed = Math.min(1, Math.hypot(vx, vy) / 14);
    const bob = Math.sin(t * (0.0024 + speed * 0.006)) * (1 - perchMix);
    const flapY = 1 + bob * 0.036;
    const bobY = bob * 8 * scale;

    el.style.transform =
      `translate3d(${(x - el.offsetWidth * 0.5).toFixed(2)}px, ${(y - el.offsetHeight * 0.5 + bobY).toFixed(2)}px, 0) scale(${scale.toFixed(4)})`;
    inner.style.transform =
      `perspective(950px) rotateX(${pitchTilt.toFixed(2)}deg) rotate(${bank.toFixed(2)}deg) scaleY(${flapY.toFixed(4)})`;

    const fadeT = clamp((perchMix - 0.15) / 0.70, 0, 1);
    flying.style.opacity = String(1 - fadeT);
    perched.style.opacity = String(fadeT);

    requestAnimationFrame(frame);
  }

  requestAnimationFrame(frame);
})();
