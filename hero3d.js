/* Three.js Storm-Sky Backdrop + Multi-Layer 3D AR Cloud Fly-Through & Wind Streaks */
(function () {
  const hero = document.getElementById("uq-hero");
  const bgCanvas = document.getElementById("uq-hero-canvas");
  const fgCanvas = document.getElementById("uq-fg-canvas");
  if (!hero || !bgCanvas || typeof THREE === "undefined") return;

  // ------------------------------------------------------------------
  // 1. Background Renderer: Storm-Sky Photo + Volumetric Mid-Clouds
  // ------------------------------------------------------------------
  const bgRenderer = new THREE.WebGLRenderer({
    canvas: bgCanvas,
    antialias: true,
    alpha: false,
    powerPreference: "high-performance"
  });
  bgRenderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
  bgRenderer.setSize(window.innerWidth, window.innerHeight);

  const bgScene = new THREE.Scene();
  const bgCam = new THREE.PerspectiveCamera(54, window.innerWidth / window.innerHeight, 0.1, 220);
  bgCam.position.set(0, 0, 14);

  // Load storm-sky.jpg texture for realistic mountains + storm clouds + golden dawn rays
  const texLoader = new THREE.TextureLoader();
  const stormTex = texLoader.load("assets/storm-sky.jpg");

  const skyUniforms = {
    uTex: { value: stormTex },
    uTime: { value: 0 },
    uProgress: { value: 0 },
    uMix: { value: 0 },
    uResolution: { value: new THREE.Vector2(window.innerWidth, window.innerHeight) },
    uMouse: { value: new THREE.Vector2(0, 0) }
  };

  const skyMat = new THREE.ShaderMaterial({
    uniforms: skyUniforms,
    depthWrite: false,
    vertexShader: `
      varying vec2 vUv;
      void main() {
        vUv = uv;
        gl_Position = vec4(position.xy, 0.999, 1.0);
      }
    `,
    fragmentShader: `
      precision highp float;
      varying vec2 vUv;
      uniform sampler2D uTex;
      uniform float uTime;
      uniform float uProgress;
      uniform float uMix;
      uniform vec2 uResolution;
      uniform vec2 uMouse;

      float hash(vec2 p) {
        p = fract(p * vec2(123.34, 456.21));
        p += dot(p, p + 45.32);
        return fract(p.x * p.y);
      }
      float noise(vec2 p) {
        vec2 i = floor(p), f = fract(p);
        vec2 u = f * f * (3.0 - 2.0 * f);
        return mix(mix(hash(i), hash(i + vec2(1.0, 0.0)), u.x),
                   mix(hash(i + vec2(0.0, 1.0)), hash(i + vec2(1.0, 1.0)), u.x), u.y);
      }
      float fbm(vec2 p) {
        float v = 0.0, a = 0.5;
        for (int i = 0; i < 4; i++) {
          v += a * noise(p);
          p *= 2.02; a *= 0.5;
        }
        return v;
      }

      void main() {
        // Cover-fit 1920x913 storm-sky.jpg with smooth zoom + parallax on scroll
        float viewAspect = uResolution.x / max(1.0, uResolution.y);
        float texAspect = 1920.0 / 913.0;
        vec2 uv = vUv - 0.5;
        if (viewAspect > texAspect) {
          uv.y *= texAspect / viewAspect;
        } else {
          uv.x *= viewAspect / texAspect;
        }
        float zoom = mix(1.0, 0.72, uProgress);
        vec2 photoUv = uv * zoom + 0.5 + vec2(-uMouse.x * 0.025, uMouse.y * 0.018 - uProgress * 0.08);
        vec3 stormPhoto = texture2D(uTex, clamp(photoUv, 0.002, 0.998)).rgb;

        // Subtle animated storm mist & golden light pulse over storm-sky.jpg
        float mist = fbm(vUv * 3.5 + vec2(uTime * 0.025, -uProgress * 1.4));
        stormPhoto = mix(stormPhoto, stormPhoto * 1.18 + vec3(0.18, 0.12, 0.04), mist * 0.22);

        // Summit palette above the storm clouds
        vec3 summitTop = vec3(0.985, 0.96, 0.90);
        vec3 summitBot = vec3(0.93, 0.83, 0.62);
        vec3 summitSky = mix(summitBot, summitTop, smoothstep(0.0, 1.0, vUv.y));
        float cloudN = fbm(vUv * 3.2 + vec2(uTime * 0.02, -uProgress * 1.8));
        vec3 summitCloud = mix(vec3(0.84, 0.74, 0.56), vec3(1.0, 0.99, 0.95), smoothstep(0.25, 0.82, cloudN));
        vec3 summitCol = mix(summitSky, summitCloud, smoothstep(0.75, 0.0, vUv.y) * 0.75);

        vec3 col = mix(stormPhoto, summitCol, smoothstep(0.15, 0.95, uMix));
        gl_FragColor = vec4(col, 1.0);
      }
    `
  });
  const skyQuad = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), skyMat);
  skyQuad.frustumCulled = false;
  bgScene.add(skyQuad);

  // Realistic procedural noise cloud sprite shared across background + foreground layers
  function createCloudSprite() {
    const size = 256;
    const c = document.createElement("canvas");
    c.width = size; c.height = size;
    const ctx = c.getContext("2d");
    const img = ctx.createImageData(size, size);
    const d = img.data;
    function h(x, y) { const s = Math.sin(x * 127.1 + y * 311.7) * 43758.5453; return s - Math.floor(s); }
    function n(x, y) {
      const ix = Math.floor(x), iy = Math.floor(y), fx = x - ix, fy = y - iy;
      const ux = fx * fx * (3 - 2 * fx), uy = fy * fy * (3 - 2 * fy);
      const a = h(ix, iy), b = h(ix + 1, iy), c1 = h(ix, iy + 1), d1 = h(ix + 1, iy + 1);
      return (a + (b - a) * ux) + ((c1 + (d1 - c1) * ux) - (a + (b - a) * ux)) * uy;
    }
    function f(x, y) {
      let v = 0, amp = 0.5;
      for (let i = 0; i < 5; i++) { v += amp * n(x, y); x *= 2.02; y *= 2.02; amp *= 0.5; }
      return v;
    }
    for (let y = 0; y < size; y++) {
      for (let x = 0; x < size; x++) {
        const nx = (x / size) * 2 - 1, ny = (y / size) * 2 - 1;
        const radial = Math.max(0, 1 - Math.sqrt(nx * nx * 0.8 + ny * ny * 1.12));
        const val = f(x * 0.024 + 5.1, y * 0.024 + 2.3);
        const alpha = Math.max(0, Math.min(1, (val * 1.32 - 0.28) * Math.pow(radial, 1.3) * 1.85));
        const shade = Math.min(255, Math.floor(215 + (1 - ny) * 24 + val * 18));
        const idx = (y * size + x) * 4;
        d[idx] = shade; d[idx + 1] = Math.floor(shade * 0.96); d[idx + 2] = Math.floor(shade * 0.89); d[idx + 3] = Math.floor(alpha * 255);
      }
    }
    ctx.putImageData(img, 0, 0);
    return new THREE.CanvasTexture(c);
  }

  const wispTex = createCloudSprite();
  const bgClouds = [];
  for (let i = 0; i < 42; i++) {
    const mat = new THREE.SpriteMaterial({ map: wispTex, color: 0x3b3532, transparent: true, opacity: 0.45, depthWrite: false });
    const sp = new THREE.Sprite(mat);
    const scale = 6 + Math.random() * 12;
    sp.scale.set(scale * 1.75, scale * 0.85, 1);
    const angle = Math.random() * Math.PI * 2;
    const radius = 2.6 + Math.random() * 14;
    const baseZ = -48 + (i / 42) * 56;
    sp.position.set(Math.cos(angle) * radius, Math.sin(angle) * radius * 0.52 - 0.8, baseZ);
    sp.userData = {
      baseX: sp.position.x, baseY: sp.position.y, baseZ,
      drift: 0.25 + Math.random() * 0.45,
      stormCol: new THREE.Color(i % 4 === 0 ? 0xd9a441 : 0x364152),
      summitCol: new THREE.Color(i % 3 === 0 ? 0xfff3d4 : 0xfffdf8)
    };
    bgScene.add(sp);
    bgClouds.push(sp);
  }

  // ------------------------------------------------------------------
  // 2. Foreground AR Layer (passes IN FRONT of the eagle in Hero!)
  // ------------------------------------------------------------------
  let fgRenderer = null, fgScene = null, fgCam = null;
  const fgClouds = [];
  let windLines = null;
  const windCount = 55;
  const windPositions = new Float32Array(windCount * 6);

  if (fgCanvas) {
    fgRenderer = new THREE.WebGLRenderer({ canvas: fgCanvas, antialias: true, alpha: true, powerPreference: "high-performance" });
    fgRenderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
    fgRenderer.setSize(window.innerWidth, window.innerHeight);

    fgScene = new THREE.Scene();
    fgCam = new THREE.PerspectiveCamera(54, window.innerWidth / window.innerHeight, 0.1, 120);
    fgCam.position.set(0, 0, 12);

    // Subtle foreground mist wisps passing in front of the eagle edges
    for (let i = 0; i < 16; i++) {
      const mat = new THREE.SpriteMaterial({ map: wispTex, color: 0xffffff, transparent: true, opacity: 0.18, depthWrite: false });
      const sp = new THREE.Sprite(mat);
      const scale = 5 + Math.random() * 9;
      sp.scale.set(scale * 1.9, scale * 0.78, 1);
      const side = i % 2 === 0 ? 1 : -1;
      const baseZ = -34 + (i / 16) * 42;
      sp.position.set(side * (4.2 + Math.random() * 7), (Math.random() - 0.5) * 7, baseZ);
      sp.userData = {
        baseX: sp.position.x, baseY: sp.position.y, baseZ,
        drift: 0.4 + Math.random() * 0.5,
        stormCol: new THREE.Color(i % 3 === 0 ? 0xf2c66d : 0x8ea0b8),
        summitCol: new THREE.Color(0xfffcf4)
      };
      fgScene.add(sp);
      fgClouds.push(sp);
    }

    // Golden/mist AR wind streaks that speed up while scrolling
    const windGeo = new THREE.BufferGeometry();
    for (let i = 0; i < windCount; i++) {
      const x = (Math.random() - 0.5) * 22;
      const y = (Math.random() - 0.5) * 12;
      const z = -30 + Math.random() * 38;
      const len = 0.8 + Math.random() * 1.8;
      const idx = i * 6;
      windPositions[idx] = x; windPositions[idx + 1] = y; windPositions[idx + 2] = z;
      windPositions[idx + 3] = x; windPositions[idx + 4] = y; windPositions[idx + 5] = z + len;
    }
    windGeo.setAttribute("position", new THREE.BufferAttribute(windPositions, 3));
    const windMat = new THREE.LineBasicMaterial({ color: 0xf2c66d, transparent: true, opacity: 0.28 });
    windLines = new THREE.LineSegments(windGeo, windMat);
    fgScene.add(windLines);
  }

  let mouseX = 0, mouseY = 0, targetX = 0, targetY = 0;
  window.addEventListener("mousemove", (e) => {
    targetX = (e.clientX / window.innerWidth - 0.5) * 2;
    targetY = (e.clientY / window.innerHeight - 0.5) * 2;
  }, { passive: true });

  function getProgress() {
    const rect = hero.getBoundingClientRect();
    const scrollable = Math.max(1, hero.offsetHeight - window.innerHeight);
    return Math.min(1, Math.max(0, -rect.top / scrollable));
  }

  const clock = new THREE.Clock();
  let prevScroll = window.scrollY || 0;
  let scrollBoost = 0;

  function animate() {
    requestAnimationFrame(animate);
    const t = clock.getElapsedTime();
    const p = getProgress();
    const skyMix = Math.min(1, Math.max(0, (p - 0.42) / 0.40));

    const curScroll = window.scrollY || 0;
    const rawVel = Math.abs(curScroll - prevScroll);
    prevScroll = curScroll;
    scrollBoost = THREE.MathUtils.lerp(scrollBoost, Math.min(4.5, rawVel * 0.08), 0.14);

    mouseX += (targetX - mouseX) * 0.05;
    mouseY += (targetY - mouseY) * 0.05;

    skyUniforms.uTime.value = t;
    skyUniforms.uProgress.value = p;
    skyUniforms.uMix.value = skyMix;
    skyUniforms.uMouse.value.set(mouseX, mouseY);

    const zTravel = p * 54;
    const yClimb = p * 5.0;

    bgClouds.forEach((sp) => {
      const d = sp.userData;
      const z = ((d.baseZ + zTravel + t * d.drift * (1.4 + scrollBoost) + 48) % 56) - 48;
      const near = Math.max(0, (z + 10) / 22);
      sp.position.z = z;
      sp.position.x = d.baseX * (1 + near * 0.44);
      sp.position.y = d.baseY - yClimb * 0.16 + near * 0.3;
      sp.material.color.copy(d.stormCol).lerp(d.summitCol, skyMix);
      const fade = Math.min(1, (8 - z) / 6) * Math.min(1, (z + 48) / 8);
      sp.material.opacity = THREE.MathUtils.lerp(0.42, 0.52, skyMix) * Math.max(0, fade);
    });

    bgCam.position.x = mouseX * 0.7;
    bgCam.position.y = -mouseY * 0.35;
    bgRenderer.render(bgScene, bgCam);

    if (fgRenderer && fgScene && fgCam) {
      // Hide foreground AR overlay smoothly once scrolled below hero
      const heroVis = p < 0.96 ? 1 : 0;
      fgCanvas.style.opacity = heroVis ? String(1 - Math.max(0, (p - 0.85) / 0.11)) : "0";
      if (heroVis) {
        fgClouds.forEach((sp) => {
          const d = sp.userData;
          const z = ((d.baseZ + zTravel * 1.3 + t * d.drift * (1.8 + scrollBoost * 1.4) + 34) % 42) - 34;
          const near = Math.max(0, (z + 8) / 18);
          sp.position.z = z;
          sp.position.x = d.baseX * (1 + near * 0.5);
          sp.position.y = d.baseY;
          sp.material.color.copy(d.stormCol).lerp(d.summitCol, skyMix);
          const fade = Math.min(1, (8 - z) / 6) * Math.min(1, (z + 34) / 8);
          sp.material.opacity = THREE.MathUtils.lerp(0.24, 0.22, skyMix) * Math.max(0, fade);
        });

        if (windLines) {
          const speedZ = 0.22 + scrollBoost * 0.55;
          const posArr = windLines.geometry.attributes.position.array;
          for (let i = 0; i < windCount; i++) {
            const idx = i * 6;
            posArr[idx + 2] += speedZ;
            posArr[idx + 5] += speedZ;
            if (posArr[idx + 2] > 10) {
              const span = posArr[idx + 5] - posArr[idx + 2];
              posArr[idx + 2] = -30;
              posArr[idx + 5] = -30 + span;
            }
          }
          windLines.geometry.attributes.position.needsUpdate = true;
          windLines.material.opacity = 0.18 + Math.min(0.42, scrollBoost * 0.12);
        }

        fgCam.position.x = mouseX * 1.05;
        fgCam.position.y = -mouseY * 0.5;
        fgRenderer.render(fgScene, fgCam);
      }
    }
  }

  window.addEventListener("resize", () => {
    const w = window.innerWidth, h = window.innerHeight;
    bgCam.aspect = w / h;
    bgCam.updateProjectionMatrix();
    bgRenderer.setSize(w, h);
    skyUniforms.uResolution.value.set(w, h);
    if (fgRenderer && fgCam) {
      fgCam.aspect = w / h;
      fgCam.updateProjectionMatrix();
      fgRenderer.setSize(w, h);
    }
  });

  animate();
})();
