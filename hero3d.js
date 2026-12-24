/* Three.js GLSL FBM Volumetric Clouds + Scroll-Driven 3D Cloud Fly-Through
   Also automatically activates scroll-scrubbed <video> if assets/hero.webm is added. */
(function () {
  const hero = document.getElementById("uq-hero");
  const canvas = document.getElementById("uq-hero-canvas");
  const heroVideo = document.getElementById("uq-hero-video");
  if (!hero || !canvas || typeof THREE === "undefined") return;

  // Optional video drop-in mode: set window.UQAAB_ASSETS = { heroVideo: "assets/hero.webm" } once added
  const cfg = window.UQAAB_ASSETS || {};
  if (heroVideo && cfg.heroVideo) {
    heroVideo.src = cfg.heroVideo;
    heroVideo.style.display = "block";
    canvas.style.display = "none";
    const scrub = () => {
      if (!heroVideo.duration) return;
      const rect = hero.getBoundingClientRect();
      const scrollable = Math.max(1, hero.offsetHeight - window.innerHeight);
      const p = Math.min(1, Math.max(0, -rect.top / scrollable));
      heroVideo.currentTime = p * heroVideo.duration;
    };
    window.addEventListener("scroll", scrub, { passive: true });
    heroVideo.addEventListener("loadedmetadata", scrub);
    return;
  }

  const renderer = new THREE.WebGLRenderer({
    canvas,
    antialias: true,
    alpha: false,
    powerPreference: "high-performance"
  });
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
  renderer.setSize(window.innerWidth, window.innerHeight);

  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(54, window.innerWidth / window.innerHeight, 0.1, 220);
  camera.position.set(0, 0, 14);

  const skyUniforms = {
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
        vec2 i = floor(p);
        vec2 f = fract(p);
        vec2 u = f * f * (3.0 - 2.0 * f);
        float a = hash(i);
        float b = hash(i + vec2(1.0, 0.0));
        float c = hash(i + vec2(0.0, 1.0));
        float d = hash(i + vec2(1.0, 1.0));
        return mix(mix(a, b, u.x), mix(c, d, u.x), u.y);
      }

      float fbm(vec2 p) {
        float v = 0.0;
        float a = 0.52;
        mat2 rot = mat2(0.8, 0.6, -0.6, 0.8);
        for (int i = 0; i < 6; i++) {
          v += a * noise(p);
          p = rot * p * 2.03 + vec2(17.1, 31.7);
          a *= 0.5;
        }
        return v;
      }

      void main() {
        vec2 aspectUv = (vUv - 0.5) * vec2(uResolution.x / max(1.0, uResolution.y), 1.0);
        // Zoom & vertical climb tied directly to scroll progress for true cloud fly-through
        float zoom = mix(1.0, 0.62, uProgress);
        vec2 climb = vec2(uTime * 0.022, -uProgress * 1.65) + uMouse * 0.04;
        vec2 p = aspectUv * 2.1 * zoom + climb;

        float baseN = fbm(p);
        float detailN = fbm(p * 2.45 - vec2(uTime * 0.03, uProgress * 0.8) + vec2(baseN * 1.15));
        float density = smoothstep(0.28, 0.86, baseN * 0.72 + detailN * 0.38);

        vec2 sunPos = vec2(0.42, mix(0.32, 0.24, uMix));
        float sunDist = length(aspectUv - sunPos);
        float sunGlow = exp(-sunDist * 2.4);
        float sunCore = exp(-sunDist * 8.0);

        float offsetN = fbm(p + vec2(0.05, 0.05));
        float selfShadow = clamp((baseN - offsetN) * 3.8 + 0.55, 0.0, 1.0);

        // Storm palette
        vec3 stormSky = mix(vec3(0.05, 0.04, 0.03), vec3(0.14, 0.10, 0.07), vUv.y);
        vec3 stormDark = vec3(0.07, 0.06, 0.05);
        vec3 stormLit = vec3(0.48, 0.32, 0.13);
        vec3 stormCol = mix(stormSky, mix(stormDark, stormLit, selfShadow * (0.35 + 0.65 * sunGlow)), density);
        stormCol += vec3(0.96, 0.64, 0.18) * pow(sunGlow, 2.0) * (1.0 - density * 0.48) * 0.55;

        // Breaking-through amber mist peak around mid-scroll
        float breakPeak = exp(-pow((uProgress - 0.46) * 4.5, 2.0));
        stormCol += vec3(0.92, 0.68, 0.26) * breakPeak * (0.28 + 0.35 * (1.0 - density));

        // Summit palette
        vec3 summitTop = vec3(0.985, 0.96, 0.90);
        vec3 summitBot = vec3(0.93, 0.83, 0.62);
        vec3 summitSky = mix(summitBot, summitTop, smoothstep(0.0, 1.0, vUv.y));
        vec3 cloudShadow = vec3(0.80, 0.69, 0.50);
        vec3 cloudBright = vec3(1.0, 0.99, 0.95);
        vec3 summitCloud = mix(cloudShadow, cloudBright, smoothstep(0.22, 0.84, selfShadow + sunGlow * 0.35));

        float floorMask = smoothstep(0.76, 0.0, vUv.y) * 0.92 + 0.1;
        vec3 summitCol = mix(summitSky, summitCloud, density * floorMask * 0.92);
        summitCol += vec3(1.0, 0.84, 0.42) * sunGlow * 0.32 + vec3(1.0, 0.96, 0.82) * sunCore * 0.44;

        vec3 col = mix(stormCol, summitCol, uMix);
        gl_FragColor = vec4(col, 1.0);
      }
    `
  });

  const skyQuad = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), skyMat);
  skyQuad.frustumCulled = false;
  scene.add(skyQuad);

  // Volumetric 3D Tunnel of Cloud Wisps that rush past camera as you scroll!
  function createCloudSprite() {
    const size = 256;
    const c = document.createElement("canvas");
    c.width = size;
    c.height = size;
    const ctx = c.getContext("2d");
    const img = ctx.createImageData(size, size);
    const d = img.data;

    function h(x, y) {
      const s = Math.sin(x * 127.1 + y * 311.7) * 43758.5453;
      return s - Math.floor(s);
    }
    function n(x, y) {
      const ix = Math.floor(x), iy = Math.floor(y);
      const fx = x - ix, fy = y - iy;
      const ux = fx * fx * (3 - 2 * fx), uy = fy * fy * (3 - 2 * fy);
      const a = h(ix, iy), b = h(ix + 1, iy), c1 = h(ix, iy + 1), d1 = h(ix + 1, iy + 1);
      return (a + (b - a) * ux) + ((c1 + (d1 - c1) * ux) - (a + (b - a) * ux)) * uy;
    }
    function f(x, y) {
      let v = 0, amp = 0.5;
      for (let i = 0; i < 5; i++) {
        v += amp * n(x, y);
        x *= 2.02; y *= 2.02; amp *= 0.5;
      }
      return v;
    }

    for (let y = 0; y < size; y++) {
      for (let x = 0; x < size; x++) {
        const nx = (x / size) * 2 - 1;
        const ny = (y / size) * 2 - 1;
        const radial = Math.max(0, 1 - Math.sqrt(nx * nx * 0.8 + ny * ny * 1.12));
        const val = f(x * 0.024 + 5.1, y * 0.024 + 2.3);
        const alpha = Math.max(0, Math.min(1, (val * 1.3 - 0.25) * Math.pow(radial, 1.3) * 1.9));
        const shade = Math.min(255, Math.floor(215 + (1 - ny) * 24 + val * 18));
        const idx = (y * size + x) * 4;
        d[idx] = shade;
        d[idx + 1] = Math.floor(shade * 0.96);
        d[idx + 2] = Math.floor(shade * 0.88);
        d[idx + 3] = Math.floor(alpha * 255);
      }
    }
    ctx.putImageData(img, 0, 0);
    return new THREE.CanvasTexture(c);
  }

  const wispTex = createCloudSprite();
  const cloudLayers = [];
  for (let i = 0; i < 56; i++) {
    const mat = new THREE.SpriteMaterial({
      map: wispTex,
      color: 0x2c241c,
      transparent: true,
      opacity: 0.65,
      depthWrite: false
    });
    const sp = new THREE.Sprite(mat);
    const scale = 6 + Math.random() * 13;
    sp.scale.set(scale * 1.75, scale * 0.85, 1);

    // Arrange around outer/mid tunnel so clouds sweep past the sides as you climb!
    const angle = Math.random() * Math.PI * 2;
    const radius = 2.5 + Math.random() * 15;
    const baseZ = -48 + (i / 56) * 58;
    sp.position.set(
      Math.cos(angle) * radius,
      Math.sin(angle) * radius * 0.55 - 1.2,
      baseZ
    );
    sp.userData = {
      baseX: sp.position.x,
      baseY: sp.position.y,
      baseZ,
      drift: 0.2 + Math.random() * 0.45,
      stormCol: new THREE.Color(i % 4 === 0 ? 0x6b4b22 : 0x221b15),
      summitCol: new THREE.Color(i % 3 === 0 ? 0xfff3d4 : 0xfffdf8)
    };
    scene.add(sp);
    cloudLayers.push(sp);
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
  function animate() {
    requestAnimationFrame(animate);
    const t = clock.getElapsedTime();
    const p = getProgress();
    const skyMix = Math.min(1, Math.max(0, (p - 0.34) / 0.44));

    mouseX += (targetX - mouseX) * 0.05;
    mouseY += (targetY - mouseY) * 0.05;

    skyUniforms.uTime.value = t;
    skyUniforms.uProgress.value = p;
    skyUniforms.uMix.value = skyMix;
    skyUniforms.uMouse.value.set(mouseX, mouseY);

    // Scroll drives 3D forward & upward flight through the cloud banks!
    const zTravel = p * 44;
    const yClimb = p * 5.2;

    cloudLayers.forEach((sp) => {
      const d = sp.userData;
      // Wrap Z smoothly so clouds keep passing you cleanly during scroll + ambient breeze
      let z = ((d.baseZ + zTravel + t * d.drift * 1.4 + 48) % 58) - 48;
      // Expand outward slightly as they near the camera for immersive fly-through
      const nearFactor = Math.max(0, (z + 10) / 22);
      sp.position.z = z;
      sp.position.x = d.baseX * (1 + nearFactor * 0.42);
      sp.position.y = d.baseY - yClimb * 0.18 + nearFactor * 0.35;

      sp.material.color.copy(d.stormCol).lerp(d.summitCol, skyMix);
      // Fade cleanly near camera plane so there's never an abrupt pop
      const edgeFade = Math.min(1, (10 - z) / 6) * Math.min(1, (z + 48) / 8);
      sp.material.opacity = THREE.MathUtils.lerp(0.62, 0.56, skyMix) * Math.max(0, edgeFade);
    });

    camera.position.x = mouseX * 0.75;
    camera.position.y = -mouseY * 0.4;
    renderer.render(scene, camera);
  }

  window.addEventListener("resize", () => {
    camera.aspect = window.innerWidth / window.innerHeight;
    camera.updateProjectionMatrix();
    renderer.setSize(window.innerWidth, window.innerHeight);
    skyUniforms.uResolution.value.set(window.innerWidth, window.innerHeight);
  });

  animate();
})();
