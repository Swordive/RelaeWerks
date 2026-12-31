import { useEffect, useRef, useLayoutEffect } from "react";

// Glossy metal fins around a torus, lit mostly by a painted studio environment.
export default function RibbonRing({ className = "", dark = false, control, calm = false }) {
  const darkRef = useRef(dark), applyRef = useRef(null);
  // Recolour the live scene: rebuilding it would blank the ring mid-transition.
  useLayoutEffect(() => { darkRef.current = dark; applyRef.current?.(); }, [dark]);
  const ref = useRef(null);
  useEffect(() => {
    const host = ref.current;
    let dispose = () => {}, dead = false;

    import("three").then((THREE) => {
      if (dead) return;
      const still = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
      const renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true });
      renderer.setPixelRatio(calm ? 0.6 : Math.min(window.devicePixelRatio, 1.25));
      renderer.toneMapping = THREE.NeutralToneMapping;
      renderer.shadowMap.enabled = true;
      renderer.shadowMap.type = THREE.PCFSoftShadowMap;
      host.appendChild(renderer.domElement);
      const scene = new THREE.Scene();
      const camera = new THREE.PerspectiveCamera(30, 1, 0.1, 50);

      // Softboxes around the ring: these become the reflections.
      const studio = new THREE.Scene();
      studio.background = new THREE.Color();
      const panel = (color, power, w, h, x, y, z) => {
        const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshBasicMaterial({ color, side: THREE.DoubleSide }));
        m.material.color.multiplyScalar(power);
        m.position.set(x, y, z);
        m.lookAt(0, 0, 0);
        studio.add(m);
      };
      panel("#ffffff", 5, 9, 1.4, 0, 6, 3);
      panel("#ffffff", 4, 0.8, 9, -3, 0, 6);
      panel("#dfe8ff", 2.2, 5, 8, 7, 1, 1);
      panel("#f4f1f5", 2.4, 4, 6, -7, 2, 0);
      panel("#c9c6d4", 1.8, 5, 3, 4, -5, 3);
      panel("#07112a", 1, 10, 5, -2, -6, -1);
      panel("#0a1c40", 1, 5, 9, 3, 0, -7);
      panel("#ffffff", 1.5, 5, 4, -5, -3, 4);
      const pmrem = new THREE.PMREMGenerator(renderer);
      // One environment per theme, baked once.
      const envs = ["#aab4cc", "#1b2236"].map((c) => { studio.background.set(c); return pmrem.fromScene(studio, 0.015); });

      const key = new THREE.DirectionalLight("#fff1e0", 3.2);
      key.position.set(-4, 5, 4);
      key.castShadow = true;
      key.shadow.mapSize.set(1024, 1024);
      Object.assign(key.shadow.camera, { left: -3.5, right: 3.5, top: 3.5, bottom: -3.5 });
      key.shadow.bias = -0.0004;
      key.shadow.normalBias = 0.02;
      const rim = new THREE.DirectionalLight("#cfdcff", 1.4);
      rim.position.set(5, -1, 2);
      scene.add(key, rim);

      // A disc with a rounded edge, so every fin catches a highlight.
      const R = 0.68, t = 0.042, profile = [new THREE.Vector2(0, -t / 2)];
      for (let i = 0; i <= 8; i++) {
        const a = -Math.PI / 2 + (i / 8) * Math.PI;
        profile.push(new THREE.Vector2(R - t / 2 + (Math.cos(a) * t) / 2, (Math.sin(a) * t) / 2));
      }
      profile.push(new THREE.Vector2(0, t / 2));
      const geometry = new THREE.LatheGeometry(profile, 48);
      // Two finishes, one per theme. Each fin is drawn by whichever finish it currently wears,
      // so the change can travel piece by piece while the ring itself never moves.
      const COUNT = 86;
      const finish = [["#4f86d9", "#c3c4e0", "#d9825f"], ["#3d7bff", "#8d86c9", "#ff8a55"]].map((hex, night) => {
        const material = new THREE.MeshPhysicalMaterial({
          metalness: 0.92, roughness: 0.17, clearcoat: 1, clearcoatRoughness: 0.06,
          envMap: envs[night].texture, envMapIntensity: 1,
        });
        const [cA, cB, cC] = hex.map((c) => new THREE.Color(c));
        // One gradient fixed in space: fins spin through it instead of carrying colours.
        material.onBeforeCompile = (shader) => {
          Object.assign(shader.uniforms, { cA: { value: cA }, cB: { value: cB }, cC: { value: cC } });
          shader.vertexShader = "varying vec3 vRing;\n" + shader.vertexShader.replace("#include <project_vertex>",
            "#include <project_vertex>\nvRing = (modelMatrix * instanceMatrix * vec4(transformed, 1.0)).xyz;");
          shader.fragmentShader = "varying vec3 vRing;\nuniform vec3 cA, cB, cC;\n" + shader.fragmentShader.replace("#include <color_fragment>",
            "#include <color_fragment>\nfloat g = smoothstep(-2.6, 2.2, (vRing.x - vRing.y) * 0.75);\ndiffuseColor.rgb *= mix(mix(cA, cB, smoothstep(0.0, 0.5, g)), cC, smoothstep(0.5, 1.0, g));");
        };
        const mesh = new THREE.InstancedMesh(geometry, material, COUNT);
        mesh.castShadow = mesh.receiveShadow = true;
        mesh.frustumCulled = false;
        return mesh;
      });
      const dummy = new THREE.Object3D(), hidden = new THREE.Matrix4().makeScale(0, 0, 0);
      const wear = (i, night) => {
        const u = (i / COUNT) * Math.PI * 2;
        dummy.position.set(Math.cos(u) * 1.56, Math.sin(u) * 1.56, 0);
        dummy.rotation.z = u;
        dummy.updateMatrix();
        finish.forEach((mesh, m) => {
          mesh.setMatrixAt(i, m === night ? dummy.matrix : hidden);
          mesh.instanceMatrix.needsUpdate = true;
        });
      };
      const fogs = ["#e2e6f7", "#121736"].map((c) => new THREE.Color(c));
      const fog = new THREE.Color(), fogFrom = new THREE.Color();
      let wave = null, held = false;
      const paint = (night) => {
        for (let i = 0; i < COUNT; i++) wear(i, night);
        fog.copy(fogs[night]);
        scene.fog?.color.copy(fog);
      };
      paint(darkRef.current ? 1 : 0);
      const pose = new THREE.Group();
      pose.add(...finish);
      scene.add(pose);

      // Tilt about a diagonal axis, then sway toward the pointer.
      const tilt = new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0.8, -0.6, 0).normalize(), -0.86);
      const sway = new THREE.Quaternion(), euler = new THREE.Euler();
      const target = { x: 0, y: 0 }, now = { x: 0, y: 0 };
      const onMove = (e) => {
        target.x = e.clientX / window.innerWidth - 0.5;
        target.y = e.clientY / window.innerHeight - 0.5;
      };
      // Phones and tablets: frame the whole ring, and let it move by itself (no mouse).
      const compact = window.matchMedia("(max-width: 1100px), (max-height: 600px) and (pointer: coarse)");
      const draw = (time = 0) => {
        const s = still ? 0 : time / 1000;
        now.x += (target.x - now.x) * 0.04;
        now.y += (target.y - now.y) * 0.04;
        const drift = compact.matches ? 1 : 0;
        euler.set(now.y * 0.3 + drift * Math.sin(s * 0.5) * 0.05, now.x * 0.4 + drift * Math.sin(s * 0.35) * 0.07, 0);
        pose.quaternion.copy(sway.setFromEuler(euler)).multiply(tilt);
        finish.forEach((mesh) => { mesh.rotation.z = s * (drift ? 0.14 : 0.05); });
        if (wave) {
          const t = Math.min(1, (performance.now() - wave.at) / 1800);
          for (let i = 0; i < COUNT; i++) if (i / COUNT <= t) wear(i, wave.night);
          scene.fog?.color.copy(fog.copy(fogFrom).lerp(fogs[wave.night], t));
          if (t === 1) wave = null;
        }
        renderer.render(scene, camera);
      };
      // Behind the app's frosted panels every new frame is re-blurred, so the calm ring
      // runs at about 30 fps and holds still while someone is typing.
      let last = 0;
      const frame = (time) => {
        if (calm && !wave) {
          if (document.activeElement?.matches("input:not([type=range], [type=checkbox]), textarea") || time - last < 32) return;
          last = time;
        }
        draw(time);
      };
      applyRef.current = () => {
        if (held) return; // the wave will bring the new colours
        wave = null;
        paint(darkRef.current ? 1 : 0);
        if (host.clientWidth) draw(performance.now());
      };
      if (control) control.current = {
        // Freeze the ring until the old frame has been captured.
        hold() {
          if (still) return;
          held = true;
          renderer.setAnimationLoop(null);
        },
        release(night) {
          if (still) return;
          held = false;
          fogFrom.copy(fog);
          wave = { night: night ? 1 : 0, at: performance.now() };
          renderer.setAnimationLoop(frame);
        },
      };
      const observer = new ResizeObserver(() => {
        const w = host.clientWidth, h = host.clientHeight;
        if (!w || !h) return;
        renderer.setSize(w, h, false);
        camera.aspect = w / h;
        const wide = !compact.matches && w > 700;
        camera.position.z = compact.matches ? (camera.aspect > 1 ? 6.2 : 7.8) : (w > 700 ? 6.2 : 7.6) / Math.min(1, camera.aspect * 0.95);
        // Compact: the ring is bigger than the screen, centred just past the left edge.
        const halfWidth = camera.position.z * Math.tan((camera.fov * Math.PI) / 360) * camera.aspect;
        pose.position.set(compact.matches ? -halfWidth * (camera.aspect > 1 ? 0.85 : 1.25) : wide ? -0.55 : 0, wide ? 0.08 : 0, 0);
        // Far fins fade into the page colour, so the ring sits in the same air as the text.
        scene.fog = new THREE.Fog(fog, camera.position.z - 0.4, camera.position.z + 3.4);
        camera.updateProjectionMatrix();
        draw(performance.now());
      });
      observer.observe(host);
      if (!still) {
        if (!calm) window.addEventListener("pointermove", onMove);
        renderer.setAnimationLoop(frame);
      }
      dispose = () => {
        applyRef.current = null;
        if (control) control.current = null;
        observer.disconnect();
        window.removeEventListener("pointermove", onMove);
        renderer.setAnimationLoop(null);
        [geometry, ...finish, ...finish.map((mesh) => mesh.material), ...envs, pmrem, renderer].forEach((o) => o.dispose());
        studio.traverse((o) => { o.geometry?.dispose(); o.material?.dispose(); });
        renderer.domElement.remove();
      };
    }).catch(() => {}); // Without WebGL the page still works, minus the ring.

    return () => { dead = true; dispose(); };
  }, []);
  return <div ref={ref} className={className} aria-hidden="true" />;
}
