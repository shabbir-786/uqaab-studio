/* Real 24,800-Triangle Rigged 3D Eagle (assets/eagle.glb)
   - Procedural 3D Object-Space Golden Eagle Plumage Shader (wings, golden nape, barred tail, dark beak, talons)
   - Crossfades smoothly between rigged 'EagleArmature|Flying' and 'EagleArmature|Idle' (perched)
   - Full-page aerodynamic mouse chase + neck/head tracking + button perch on #finalCallBtn */
(function () {
  const canvas = document.getElementById("uq-eagle-canvas");
  const hero = document.getElementById("uq-hero");
  const finalCallBtn = document.getElementById("finalCallBtn");
  if (!canvas || typeof THREE === "undefined") return;

  const renderer = new THREE.WebGLRenderer({
    canvas,
    antialias: true,
    alpha: true,
    powerPreference: "high-performance"
  });
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
  renderer.setSize(window.innerWidth, window.innerHeight);
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.25;

  const scene = new THREE.Scene();
  const FOV = 40;
  const CAM_Z = 14;
  const camera = new THREE.PerspectiveCamera(FOV, window.innerWidth / window.innerHeight, 0.1, 100);
  camera.position.set(0, 0, CAM_Z);

  // Cinematic Golden Hour + Studio Rim Lighting
  const hemi = new THREE.HemisphereLight(0xffe7b8, 0x21150c, 1.35);
  scene.add(hemi);

  const keySun = new THREE.DirectionalLight(0xffe3a8, 2.8);
  keySun.position.set(8, 12, 10);
  scene.add(keySun);

  const rimGold = new THREE.DirectionalLight(0xf5b800, 2.4);
  rimGold.position.set(-10, 5, -8);
  scene.add(rimGold);

  const fillLight = new THREE.DirectionalLight(0xfff4dd, 0.85);
  fillLight.position.set(0, -6, 8);
  scene.add(fillLight);

  // ------------------------------------------------------------------
  // 1. Object-Space Golden Eagle Plumage Material (for untextured sculpted GLB)
  // ------------------------------------------------------------------
  function createEaglePartMaterial(partIndex) {
    const mat = new THREE.MeshStandardMaterial({
      color: 0xffffff,
      roughness: partIndex === 3 ? 0.24 : 0.56,
      metalness: partIndex === 3 ? 0.25 : 0.08
    });

    mat.onBeforeCompile = (shader) => {
      shader.uniforms.uPart = { value: partIndex };
      shader.vertexShader = shader.vertexShader
        .replace(
          "#include <common>",
          `#include <common>
           varying vec3 vObjPos;
           varying vec3 vObjNorm;`
        )
        .replace(
          "#include <begin_vertex>",
          `#include <begin_vertex>
           vObjPos = position;
           vObjNorm = normal;`
        );

      shader.fragmentShader = shader.fragmentShader
        .replace(
          "#include <common>",
          `#include <common>
           varying vec3 vObjPos;
           varying vec3 vObjNorm;
           uniform float uPart;

           float hash3(vec3 p) {
             p = fract(p * 0.3183099 + vec3(0.1, 0.2, 0.3));
             p *= 17.0;
             return fract(p.x * p.y * p.z * (p.x + p.y + p.z));
           }
           float noise3(vec3 x) {
             vec3 i = floor(x);
             vec3 f = fract(x);
             f = f * f * (3.0 - 2.0 * f);
             return mix(
               mix(mix(hash3(i + vec3(0,0,0)), hash3(i + vec3(1,0,0)), f.x),
                   mix(hash3(i + vec3(0,1,0)), hash3(i + vec3(1,1,0)), f.x), f.y),
               mix(mix(hash3(i + vec3(0,0,1)), hash3(i + vec3(1,0,1)), f.x),
                   mix(hash3(i + vec3(0,1,1)), hash3(i + vec3(1,1,1)), f.x), f.y),
               f.z
             );
           }`
        )
        .replace(
          "#include <color_fragment>",
          `#include <color_fragment>
           // Normalized INT16 attributes decode directly to ~[-1.0 .. 1.0] in object space
           vec3 p = vObjPos;
           float featherGrain = noise3(p * vec3(140.0, 260.0, 140.0));
           float scallop = noise3(p * vec3(65.0, 95.0, 65.0));

           vec3 deepUmber = vec3(0.045, 0.025, 0.015);
           vec3 richBrown = vec3(0.125, 0.072, 0.036);
           vec3 bronzeGold = vec3(0.46, 0.27, 0.09);
           vec3 paleBar = vec3(0.32, 0.22, 0.13);
           vec3 goldenYellow = vec3(0.84, 0.58, 0.07);
           vec3 slateBeak = vec3(0.09, 0.085, 0.095);

           vec3 col = mix(deepUmber, richBrown, 0.3 + 0.65 * scallop);

           if (uPart < 0.5) {
             // Prim 0: Wings (x in [-1..1], y in [-0.23..0.21])
             float span = abs(p.x);
             float trail = smoothstep(0.10, -0.18, p.y);
             float tipDark = smoothstep(0.42, 0.85, span);
             float covertBand = smoothstep(0.06, 0.18, p.y) * (1.0 - smoothstep(0.35, 0.68, span));
             col = mix(richBrown, bronzeGold, covertBand * (0.35 + 0.5 * featherGrain));
             col = mix(col, deepUmber, clamp(tipDark * 0.88 + trail * 0.5, 0.0, 1.0));
             float bar = smoothstep(0.65, 0.9, sin(p.y * 95.0 + featherGrain * 2.5));
             col = mix(col, paleBar, bar * 0.14 * (1.0 - tipDark));
           } else if (uPart < 1.5) {
             // Prim 1: Upper body, neck, head, beak (y in [-0.41..0.355])
             float headRegion = smoothstep(0.15, 0.26, p.y);
             float napeZone = headRegion * smoothstep(0.05, 0.38, vObjNorm.z);
             col = mix(deepUmber, richBrown, 0.25 + 0.5 * featherGrain);
             col = mix(col, bronzeGold, napeZone * 0.72);
             float cereZone = smoothstep(0.285, 0.318, p.y) * (1.0 - smoothstep(0.318, 0.336, p.y));
             float beakZone = smoothstep(0.322, 0.345, p.y);
             col = mix(col, goldenYellow, cereZone * 0.88);
             col = mix(col, slateBeak, beakZone);
           } else if (uPart < 2.5) {
             // Prim 2: Lower body, tail, legs/toes (y in [-0.12..0.41], z in [-0.11..0.07])
             float tailZone = smoothstep(-0.02, -0.09, p.y);
             float tailBar = smoothstep(0.45, 0.85, sin(p.y * 120.0 + featherGrain * 2.0));
             vec3 tailCol = mix(richBrown, paleBar, tailBar * 0.35);
             col = mix(col, tailCol, tailZone);
             float footZone = smoothstep(-0.075, -0.10, p.z) * (1.0 - tailZone);
             col = mix(col, goldenYellow, footZone * 0.9);
           } else {
             // Prim 3: Obsidian talons / claws
             col = vec3(0.06, 0.055, 0.055);
           }

           col *= 0.84 + 0.32 * featherGrain;
           diffuseColor.rgb = col;`
        );
    };
    return mat;
  }

  // ------------------------------------------------------------------
  // 2. Load Sculpted Rigged GLB Eagle & Bone Rig
  // ------------------------------------------------------------------
  const activeEagle = new THREE.Group();
  scene.add(activeEagle);

  let eagleModel = null;
  let mixer = null;
  let flyAction = null;
  let idleAction = null;
  let headBone = null;
  let neckBone = null;

  const cfg = window.UQAAB_ASSETS || {};
  const glbPath = cfg.eagleGlb || "assets/eagle.glb";

  if (typeof THREE.GLTFLoader === "function") {
    const startLoad = () => {
      const loader = new THREE.GLTFLoader();
      if (typeof MeshoptDecoder !== "undefined") {
        loader.setMeshoptDecoder(MeshoptDecoder);
      }
      loader.load(
        glbPath,
        (gltf) => {
          eagleModel = gltf.scene;

          const meshes = [];
          eagleModel.traverse((c) => {
            if (c.isMesh || c.isSkinnedMesh) meshes.push(c);
          });
          meshes.forEach((m, idx) => {
            m.material = createEaglePartMaterial(idx);
            m.frustumCulled = false;
          });

          eagleModel.traverse((b) => {
            if (b.isBone) {
              if (b.name === "Bone.002") neckBone = b;
              if (b.name === "Bone.003") headBone = b;
            }
          });

          // eagle.glb wingspan is 12.46 m; scale to 0.38 -> ~4.73 units wide, rotate PI so beak faces camera
          eagleModel.scale.setScalar(0.38);
          eagleModel.rotation.y = Math.PI;
          eagleModel.position.set(0, -0.35, 0);

          activeEagle.add(eagleModel);

          if (gltf.animations && gltf.animations.length) {
            mixer = new THREE.AnimationMixer(eagleModel);
            const flyClip = gltf.animations.find((a) => a.name.toLowerCase().includes("fly")) || gltf.animations[0];
            const idleClip = gltf.animations.find((a) => a.name.toLowerCase().includes("idle")) || gltf.animations[1] || flyClip;

            flyAction = mixer.clipAction(flyClip);
            idleAction = mixer.clipAction(idleClip);
            flyAction.play();
            idleAction.play();
            flyAction.setEffectiveWeight(1);
            idleAction.setEffectiveWeight(0);
          }
        },
        undefined,
        (err) => {
          console.error("Failed to load eagle.glb:", err);
        }
      );
    };

    if (typeof MeshoptDecoder !== "undefined" && MeshoptDecoder.ready) {
      MeshoptDecoder.ready.then(startLoad);
    } else {
      startLoad();
    }
  }

  // ------------------------------------------------------------------
  // 3. Full-Page Mouse Chasing + Perch on #finalCallBtn
  // ------------------------------------------------------------------
  let mouseClientX = window.innerWidth * 0.68;
  let mouseClientY = window.innerHeight * 0.42;
  let hasMovedMouse = false;

  window.addEventListener("mousemove", (e) => {
    mouseClientX = e.clientX;
    mouseClientY = e.clientY;
    hasMovedMouse = true;
  }, { passive: true });

  const updateTouch = (e) => {
    if (e.touches && e.touches.length) {
      mouseClientX = e.touches[0].clientX;
      mouseClientY = e.touches[0].clientY;
      hasMovedMouse = true;
    }
  };
  window.addEventListener("touchstart", updateTouch, { passive: true });
  window.addEventListener("touchmove", updateTouch, { passive: true });

  function clientToWorld(cx, cy) {
    const halfH = Math.tan(THREE.MathUtils.degToRad(FOV / 2)) * CAM_Z;
    const halfW = halfH * (window.innerWidth / window.innerHeight);
    const ndcX = (cx / window.innerWidth) * 2 - 1;
    const ndcY = -(cy / window.innerHeight) * 2 + 1;
    return { x: ndcX * halfW, y: ndcY * halfH, halfW, halfH };
  }

  let eaglePos = new THREE.Vector3(2.4, 1.35, 0.5);
  let eagleVel = new THREE.Vector3(0, 0, 0);
  let perchMix = 0;
  let currentScale = 0.85;
  let yaw = -0.35;
  let pitch = 0.08;
  let roll = 0;

  const clock = new THREE.Clock();

  function animate() {
    requestAnimationFrame(animate);
    const dt = Math.min(0.05, clock.getDelta());
    const t = clock.getElapsedTime();

    const scrollY = window.scrollY || window.pageYOffset || 0;
    const heroProgress = hero
      ? Math.min(1, Math.max(0, scrollY / Math.max(1, hero.offsetHeight - window.innerHeight)))
      : 1;
    const inHero = hero ? heroProgress < 0.94 : false;

    // Detect when #finalCallBtn is visible in the viewport at the bottom CTA section
    let shouldPerch = false;
    let perchTarget = { x: 0, y: -1.5 };
    if (finalCallBtn) {
      const btnRect = finalCallBtn.getBoundingClientRect();
      const inView = btnRect.top > 120 && btnRect.top < window.innerHeight * 0.88;
      if (inView) {
        shouldPerch = true;
        const topWorld = clientToWorld(btnRect.left + btnRect.width * 0.5, btnRect.top);
        perchTarget = { x: topWorld.x, y: topWorld.y + (window.innerWidth <= 900 ? 0.54 : 0.72) };
      }
    }

    perchMix = THREE.MathUtils.lerp(perchMix, shouldPerch ? 1 : 0, 0.07);

    // Keep Flying clip active; when perched, smoothly hold at high raised-wing landing flare
    // so wings stay spread majestically ABOVE #finalCallBtn without drooping over text
    if (mixer && flyAction) {
      const speed = eagleVel.length();
      const flapSpeed = THREE.MathUtils.lerp(0.85, 1.55, Math.min(1, speed / 5.0));
      flyAction.setEffectiveWeight(1);
      if (idleAction) idleAction.setEffectiveWeight(0);
      if (perchMix > 0.65) {
        flyAction.setEffectiveTimeScale(0);
        const targetTime = 0.05 + Math.sin(t * 1.4) * 0.04;
        flyAction.time = THREE.MathUtils.lerp(flyAction.time, targetTime, 0.12);
      } else {
        flyAction.setEffectiveTimeScale(flapSpeed);
      }
      mixer.update(dt);
    }

    const mouseWorld = clientToWorld(mouseClientX, mouseClientY);
    let desiredPos = new THREE.Vector3();
    let desiredScale = 0.85;

    const isMobile = window.innerWidth <= 900;
    const mobileScale = Math.max(0.48, Math.min(1, window.innerWidth / 960));

    if (shouldPerch) {
      desiredPos.set(perchTarget.x, perchTarget.y, 0.4);
      desiredScale = 0.66 * mobileScale;
    } else if (inHero) {
      const skyMix = Math.min(1, Math.max(0, (heroProgress - 0.34) / 0.44));
      const baseHeroX = isMobile
        ? Math.sin(t * 0.6) * 0.35
        : THREE.MathUtils.lerp(mouseWorld.halfW * 0.35, mouseWorld.halfW * 0.50, skyMix);
      const baseHeroY = isMobile
        ? THREE.MathUtils.lerp(1.65, 3.05, skyMix) + Math.sin(t * 1.4) * 0.10
        : THREE.MathUtils.lerp(1.38, 0.24, skyMix) + Math.sin(t * 1.4) * 0.16;
      const pullX = hasMovedMouse ? (mouseWorld.x - baseHeroX) * 0.22 : 0;
      const pullY = hasMovedMouse ? (mouseWorld.y - baseHeroY) * 0.18 : 0;
      desiredPos.set(baseHeroX + pullX, baseHeroY + pullY, THREE.MathUtils.lerp(0.4, 1.1, skyMix));
      desiredScale = THREE.MathUtils.lerp(0.78, 0.92, skyMix) * mobileScale;
    } else {
      // Full-page aerodynamic mouse/touch chase
      const hoverOffsetX = isMobile ? 0 : (mouseWorld.x > 0 ? -0.95 : 0.95);
      const hoverOffsetY = (isMobile ? 0.85 : 0.65) + Math.sin(t * 2.0) * 0.14;
      desiredPos.set(
        THREE.MathUtils.clamp(mouseWorld.x + hoverOffsetX, -mouseWorld.halfW * 0.85, mouseWorld.halfW * 0.85),
        THREE.MathUtils.clamp(mouseWorld.y + hoverOffsetY, -mouseWorld.halfH * 0.80, mouseWorld.halfH * 0.80),
        0.8
      );
      desiredScale = 0.58 * mobileScale;
    }

    const toTarget = new THREE.Vector3().subVectors(desiredPos, eaglePos);
    const stiffness = shouldPerch ? 5.2 : (inHero ? 3.2 : 3.8);
    eagleVel.lerp(toTarget.multiplyScalar(stiffness), Math.min(1, dt * 6));
    eaglePos.addScaledVector(eagleVel, dt);
    currentScale = THREE.MathUtils.lerp(currentScale, desiredScale, 0.08);

    activeEagle.position.copy(eaglePos);
    activeEagle.scale.setScalar(currentScale);

    // Bank into flight direction; face slightly angled when perched
    const flyYaw = THREE.MathUtils.clamp(eagleVel.x * 0.35 - 0.28, -1.25, 1.25);
    const flyPitch = THREE.MathUtils.clamp(-eagleVel.y * 0.22 + 0.16, -0.55, 0.65);
    const flyRoll = THREE.MathUtils.clamp(-eagleVel.x * 0.32, -0.65, 0.65);

    const perchYaw = -0.58 + THREE.MathUtils.clamp((mouseWorld.x - eaglePos.x) * 0.14, -0.42, 0.42);
    const perchPitch = -0.42;
    const perchRoll = 0;

    yaw = THREE.MathUtils.lerp(yaw, THREE.MathUtils.lerp(flyYaw, perchYaw, perchMix), 0.09);
    pitch = THREE.MathUtils.lerp(pitch, THREE.MathUtils.lerp(flyPitch, perchPitch, perchMix), 0.09);
    roll = THREE.MathUtils.lerp(roll, THREE.MathUtils.lerp(flyRoll, perchRoll, perchMix), 0.09);

    activeEagle.rotation.order = "YXZ";
    activeEagle.rotation.set(pitch, yaw, roll);

    // Subtle rigged neck/head look toward cursor (applied smoothly on top of mixer pose)
    const lookDx = THREE.MathUtils.clamp((mouseWorld.x - eaglePos.x) * 0.08, -0.25, 0.25);
    const lookDy = THREE.MathUtils.clamp((mouseWorld.y - eaglePos.y) * 0.07, -0.18, 0.18);
    if (neckBone) {
      neckBone.rotation.z += lookDx * 0.5;
    }
    if (headBone) {
      headBone.rotation.z += lookDx * 0.6;
      headBone.rotation.x += -lookDy;
    }

    renderer.render(scene, camera);
  }

  window.addEventListener("resize", () => {
    camera.aspect = window.innerWidth / window.innerHeight;
    camera.updateProjectionMatrix();
    renderer.setSize(window.innerWidth, window.innerHeight);
  });

  animate();
})();
