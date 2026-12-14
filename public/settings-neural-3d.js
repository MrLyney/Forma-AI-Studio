/**
 * Interactive 3D Neural Link Visualizer for Forma AI Studio Settings.
 * Pure white neon glow aesthetic: volumetric radial bloom sprites, curved
 * dual-pass neon synaptic filaments, and luminous comet pulses.
 */
import * as THREE from "/vendor/three/three.module.js";

(() => {
    const stage = document.getElementById("neuralStage");
    const canvas = document.getElementById("neuralCanvas");
    const tooltip = document.getElementById("neuralTooltip");
    const statsEl = document.getElementById("neuralStats");
    const modelBadge = document.getElementById("neuralModelBadge");
    const resetBtn = document.getElementById("neuralResetBtn");
    const pulseBtn = document.getElementById("neuralPulseBtn");
    if (!stage || !canvas) return;

    let renderer = null;
    let scene = null;
    let camera = null;
    let rootGroup = null;
    let coreMesh = null;
    let coreGlow = null;
    let glowTex = null;

    let rafId = 0;
    let lastTime = 0;
    let isActive = false;
    let isDragging = false;
    let dragStart = { x: 0, y: 0 };
    let pointerDownPos = { x: 0, y: 0 };
    let targetRot = { x: 0.22, y: 0.38 };
    let currentRot = { x: 0.22, y: 0.38 };
    let targetZoom = 4.95;
    let currentZoom = 4.95;
    let hoveredNode = null;
    let selectedNode = null;

    function isMobileOrTablet(e) {
        if (e && (e.pointerType === "touch" || e.pointerType === "pen")) return true;
        if (typeof window !== "undefined") {
            if (window.innerWidth <= 1024) return true;
            if (window.matchMedia?.("(hover: none), (pointer: coarse)")?.matches) return true;
        }
        return false;
    }

    const raycaster = new THREE.Raycaster();
    const pointerNdc = new THREE.Vector2(-99, -99);

    const neuronEntries = [];
    const curves = []; // { curve: THREE.QuadraticBezierCurve3 | THREE.LineCurve3 }
    const pulses = []; // { curve, t, speed, mesh, glow }
    let shockwaveBoost = 0;

    function createGlowTexture() {
        if (glowTex) return glowTex;
        const c = document.createElement("canvas");
        c.width = 128;
        c.height = 128;
        const ctx = c.getContext("2d");
        const grad = ctx.createRadialGradient(64, 64, 2, 64, 64, 64);
        grad.addColorStop(0.0, "rgba(255, 255, 255, 1.0)");
        grad.addColorStop(0.18, "rgba(255, 255, 255, 0.72)");
        grad.addColorStop(0.45, "rgba(240, 248, 255, 0.22)");
        grad.addColorStop(1.0, "rgba(255, 255, 255, 0.0)");
        ctx.fillStyle = grad;
        ctx.fillRect(0, 0, 128, 128);
        glowTex = new THREE.CanvasTexture(c);
        return glowTex;
    }

    function makeGlowSprite(scale, opacity = 0.75) {
        const mat = new THREE.SpriteMaterial({
            map: createGlowTexture(),
            color: 0xffffff,
            transparent: true,
            opacity,
            blending: THREE.AdditiveBlending,
            depthWrite: false
        });
        const sprite = new THREE.Sprite(mat);
        sprite.scale.setScalar(scale);
        return sprite;
    }

    function collectMemoryItems() {
        const keyFn = (k) => (window.formaStorageKey ? window.formaStorageKey(k) : `${k}:signed-out`);
        const note = localStorage.getItem(keyFn("forma-ai-user-memory-v1")) || "";
        let storedChats = [];
        try {
            storedChats = JSON.parse(localStorage.getItem(keyFn("forma-ai-chats-v1")) || "[]");
        } catch {
            storedChats = [];
        }
        const items = [];
        if (note.trim()) {
            items.push({ label: "Постоянная память", detail: note.trim().slice(0, 110), kind: "memory" });
        }
        if (Array.isArray(storedChats)) {
            storedChats.slice(0, 7).forEach((chat, i) => {
                const msg = chat.messages?.[0]?.text || chat.title || "Диалог";
                items.push({
                    label: chat.title || `Диалог ${i + 1}`,
                    detail: String(msg).slice(0, 110),
                    kind: i % 2 === 0 ? "chat" : "topic"
                });
            });
        }
        return items;
    }

    function clearNetwork() {
        if (!rootGroup) return;
        while (rootGroup.children.length) {
            rootGroup.remove(rootGroup.children[0]);
        }
        neuronEntries.length = 0;
        curves.length = 0;
        pulses.length = 0;
        hoveredNode = null;
        selectedNode = null;
        if (tooltip) tooltip.style.opacity = "0";
    }

    function buildNetwork() {
        if (!rootGroup) return;
        clearNetwork();
        const isDark = document.documentElement.dataset.theme === "dark";

        // 1. Radiant White Neon Core
        const coreGeo = new THREE.SphereGeometry(0.28, 32, 32);
        const coreMat = new THREE.MeshStandardMaterial({
            color: 0xffffff,
            emissive: 0xffffff,
            emissiveIntensity: isDark ? 0.85 : 0.45,
            roughness: 0.15,
            metalness: 0.05
        });
        coreMesh = new THREE.Mesh(coreGeo, coreMat);
        coreGlow = makeGlowSprite(1.55, isDark ? 0.85 : 0.48);
        coreMesh.add(coreGlow);
        rootGroup.add(coreMesh);

        // 2. Crisp White Neural Lattice Nodes with Soft Neon Auras
        const memItems = collectMemoryItems();
        const totalNodes = Math.max(24, memItems.length + 17);
        const goldenAngle = Math.PI * (3 - Math.sqrt(5));
        const nodeGeo = new THREE.SphereGeometry(1, 22, 22);

        const roleMeta = [
            { kind: "reasoning", label: "Слой рассуждений", detail: "Логический вывод и пошаговый анализ" },
            { kind: "attention", label: "Механизм внимания", detail: "Связывание контекста и ключевых токенов" },
            { kind: "syntax", label: "Синтаксис и код", detail: "Структурирование кода, таблиц и форматов" },
            { kind: "search", label: "Веб-граундинг", detail: "Проверка фактов и источников в сети" }
        ];

        for (let i = 0; i < totalNodes; i++) {
            const t = (i + 0.5) / totalNodes;
            const y = 1 - 2 * t;
            const rAtY = Math.sqrt(Math.max(0, 1 - y * y));
            const theta = goldenAngle * i;
            const isInner = i < memItems.length || i % 3 === 0;
            const radius = isInner ? 1.24 : 1.82;

            const pos = new THREE.Vector3(
                Math.cos(theta) * rAtY * radius,
                y * radius * 0.86,
                Math.sin(theta) * rAtY * radius
            );

            let label, detail, baseScale, kind;
            if (i < memItems.length) {
                const m = memItems[i];
                label = m.label;
                detail = m.detail;
                kind = m.kind;
                baseScale = m.kind === "memory" ? 0.095 : 0.078;
            } else {
                const role = roleMeta[i % roleMeta.length];
                label = `${role.label} #${i + 1}`;
                detail = role.detail;
                kind = role.kind;
                baseScale = 0.056 + (i % 2) * 0.012;
            }

            const mat = new THREE.MeshStandardMaterial({
                color: 0xffffff,
                emissive: 0xffffff,
                emissiveIntensity: isDark ? 0.65 : 0.3,
                roughness: 0.2,
                metalness: 0.05
            });
            const mesh = new THREE.Mesh(nodeGeo, mat);
            mesh.position.copy(pos);
            mesh.scale.setScalar(baseScale);

            const glow = makeGlowSprite(4.2, isDark ? 0.52 : 0.28);
            mesh.add(glow);

            const entry = {
                index: i,
                mesh,
                glow,
                pos,
                baseScale,
                kind,
                label,
                detail,
                phase: i * 0.65
            };
            mesh.userData.neuron = entry;
            neuronEntries.push(entry);
            rootGroup.add(mesh);
        }

        // 3. Curved & Straight Dual-Pass Neon Synapses
        const segPositions = [];
        const addCurvedSynapse = (a, b, bow = 0.22) => {
            const mid = new THREE.Vector3().addVectors(a, b).multiplyScalar(0.5);
            const normal = new THREE.Vector3(mid.y, -mid.x, mid.z).normalize();
            mid.addScaledVector(normal, bow);
            const curve = new THREE.QuadraticBezierCurve3(a.clone(), mid, b.clone());
            curves.push(curve);
            const pts = curve.getPoints(14);
            for (let s = 0; s < pts.length - 1; s++) {
                segPositions.push(pts[s].x, pts[s].y, pts[s].z, pts[s + 1].x, pts[s + 1].y, pts[s + 1].z);
            }
        };

        const origin = new THREE.Vector3(0, 0, 0);
        for (let i = 0; i < neuronEntries.length; i++) {
            const a = neuronEntries[i];
            if (a.kind === "memory" || a.kind === "chat" || i % 3 === 0) {
                addCurvedSynapse(origin, a.pos, (i % 2 === 0 ? 1 : -1) * 0.18);
            }
            const dists = [];
            for (let j = i + 1; j < neuronEntries.length; j++) {
                dists.push({ j, d: a.pos.distanceTo(neuronEntries[j].pos) });
            }
            dists.sort((u, v) => u.d - v.d);
            for (let k = 0; k < Math.min(2, dists.length); k++) {
                if (dists[k].d < 1.88) {
                    addCurvedSynapse(a.pos, neuronEntries[dists[k].j].pos, 0.08);
                }
            }
        }

        const lineGeo = new THREE.BufferGeometry();
        lineGeo.setAttribute("position", new THREE.Float32BufferAttribute(segPositions, 3));

        // Inner bright neon filament
        const coreLineMat = new THREE.LineBasicMaterial({
            color: isDark ? 0xffffff : 0x64748b,
            transparent: true,
            opacity: isDark ? 0.42 : 0.48,
            blending: isDark ? THREE.AdditiveBlending : THREE.NormalBlending
        });
        rootGroup.add(new THREE.LineSegments(lineGeo, coreLineMat));

        // Soft outer neon bloom pass (subtle offset thickness)
        if (isDark) {
            const bloomLineMat = new THREE.LineBasicMaterial({
                color: 0xe2e8f0,
                transparent: true,
                opacity: 0.18,
                blending: THREE.AdditiveBlending
            });
            const bloomLines = new THREE.LineSegments(lineGeo, bloomLineMat);
            bloomLines.scale.setScalar(1.004);
            rootGroup.add(bloomLines);
        }

        // 4. Luminous White Comet Pulses gliding along Curved Synapses
        const pulseGeo = new THREE.SphereGeometry(0.022, 12, 12);
        const pulseMat = new THREE.MeshBasicMaterial({ color: 0xffffff });
        const pulseCount = Math.min(22, curves.length);
        for (let i = 0; i < pulseCount; i++) {
            const curve = curves[Math.floor((i / pulseCount) * curves.length)];
            const pMesh = new THREE.Mesh(pulseGeo, pulseMat);
            const pGlow = makeGlowSprite(0.18, isDark ? 0.95 : 0.55);
            pMesh.add(pGlow);
            rootGroup.add(pMesh);
            pulses.push({
                curve,
                t: Math.random(),
                speed: 0.28 + (i % 5) * 0.09,
                mesh: pMesh,
                glow: pGlow
            });
        }

        const activeModel = window.formaComposerState?.model && window.formaComposerState.model !== "auto"
            ? window.formaComposerState.model
            : (window.formaUser?.preferences?.model || "Авто");
        if (modelBadge) modelBadge.textContent = activeModel;
        if (statsEl) {
            statsEl.textContent = `${neuronEntries.length} узлов · ${curves.length} связей · ${pulses.length} импульсов`;
        }
    }

    function initWebGL() {
        if (renderer) return true;
        try {
            renderer = new THREE.WebGLRenderer({
                canvas,
                alpha: true,
                antialias: true,
                powerPreference: "high-performance"
            });
            renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
            renderer.outputColorSpace = THREE.SRGBColorSpace;
            renderer.toneMapping = THREE.ACESFilmicToneMapping;
            renderer.toneMappingExposure = 1.15;

            scene = new THREE.Scene();
            camera = new THREE.PerspectiveCamera(40, 1, 0.1, 60);
            camera.position.set(0, 0, targetZoom);

            const hemi = new THREE.HemisphereLight(0xffffff, 0x1e293b, 1.4);
            const key = new THREE.DirectionalLight(0xffffff, 1.8);
            key.position.set(4, 5, 5);
            scene.add(hemi, key);

            rootGroup = new THREE.Group();
            scene.add(rootGroup);
            buildNetwork();
            resize();
            return true;
        } catch (err) {
            console.error("[neural-3d] WebGL init failed:", err);
            return false;
        }
    }

    function resize() {
        const w = stage.clientWidth;
        const h = stage.clientHeight;
        if (!w || !h || !renderer || !camera) return;
        renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
        renderer.setSize(w, h, false);
        camera.aspect = w / h;
        camera.updateProjectionMatrix();
    }

    function updateTooltipPosition(entry) {
        if (!tooltip || !camera || !entry) return;
        const worldPos = new THREE.Vector3();
        entry.mesh.getWorldPosition(worldPos);
        worldPos.project(camera);
        const x = (worldPos.x * 0.5 + 0.5) * stage.clientWidth;
        const y = (-worldPos.y * 0.5 + 0.5) * stage.clientHeight;
        const tr = window.formaT || ((s) => s);
        const lang = window.formaGetLang?.() || "ru";
        const key = `${entry.label}\n${entry.detail}\n${lang}`;
        if (tooltip.dataset.lastKey !== key) {
            tooltip.dataset.lastKey = key;
            tooltip.innerHTML = `<strong></strong><small></small>`;
            tooltip.querySelector("strong").textContent = tr(entry.label);
            tooltip.querySelector("small").textContent = tr(entry.detail);
        }
        tooltip.style.left = `${Math.max(56, Math.min(stage.clientWidth - 56, x))}px`;
        tooltip.style.top = `${Math.max(36, Math.min(stage.clientHeight - 16, y - 12))}px`;
        tooltip.style.opacity = "1";
    }

    function renderFrame(time = 0) {
        if (!isActive || !renderer || !scene || !camera || !rootGroup) {
            rafId = 0;
            lastTime = 0;
            return;
        }
        const dt = lastTime ? Math.min((time - lastTime) / 1000, 0.05) : 0.016;
        lastTime = time;
        const elapsed = time * 0.001;

        if (!isDragging) {
            targetRot.y += 0.11 * dt;
        }
        shockwaveBoost = Math.max(0, shockwaveBoost - shockwaveBoost * Math.min(1, 2.2 * dt));

        const damp = 1 - Math.exp(-8 * dt);
        currentRot.x += (targetRot.x - currentRot.x) * damp;
        currentRot.y += (targetRot.y - currentRot.y) * damp;
        currentZoom += (targetZoom - currentZoom) * damp;
        camera.position.z = currentZoom;

        rootGroup.rotation.x = currentRot.x;
        rootGroup.rotation.y = currentRot.y;

        if (coreMesh && coreGlow) {
            const breathe = 1 + Math.sin(elapsed * 2.0) * 0.04 + shockwaveBoost * 0.16;
            coreMesh.scale.setScalar(breathe);
            coreGlow.scale.setScalar(5.5 + Math.sin(elapsed * 2.0) * 0.4 + shockwaveBoost * 2.2);
        }

        if (!isDragging && !isMobileOrTablet() && pointerNdc.x > -2) {
            raycaster.setFromCamera(pointerNdc, camera);
            const hits = raycaster.intersectObjects(neuronEntries.map((n) => n.mesh), false);
            const nextHover = hits[0]?.object?.userData?.neuron || null;
            if (nextHover !== hoveredNode) {
                hoveredNode = nextHover;
                canvas.style.cursor = hoveredNode ? "pointer" : "grab";
                if (!hoveredNode && !selectedNode && tooltip) tooltip.style.opacity = "0";
            }
        }

        const activeNode = hoveredNode || selectedNode;
        const speedMul = 1 + shockwaveBoost * 2.2;
        for (const n of neuronEntries) {
            const isHov = n === activeNode;
            const pulseWave = Math.sin(elapsed * 2.1 + n.phase) * 0.08;
            const targetS = n.baseScale * (isHov ? 1.55 : 1 + pulseWave + shockwaveBoost * 0.16);
            n.mesh.scale.setScalar(n.mesh.scale.x + (targetS - n.mesh.scale.x) * damp);
            n.glow.material.opacity = isHov ? 0.95 : 0.42 + pulseWave * 0.6 + shockwaveBoost * 0.35;
        }
        if (activeNode) updateTooltipPosition(activeNode);

        for (const p of pulses) {
            p.t = (p.t + p.speed * speedMul * dt) % 1;
            p.curve.getPoint(p.t, p.mesh.position);
            const s = 0.85 + Math.sin(p.t * Math.PI) * 0.4 + shockwaveBoost * 0.45;
            p.mesh.scale.setScalar(s);
        }

        renderer.render(scene, camera);
        rafId = requestAnimationFrame(renderFrame);
    }

    function startNeural() {
        if (!initWebGL()) return;
        isActive = true;
        buildNetwork();
        resize();
        if (!rafId) rafId = requestAnimationFrame(renderFrame);
    }

    function stopNeural() {
        isActive = false;
        if (rafId) {
            cancelAnimationFrame(rafId);
            rafId = 0;
        }
        lastTime = 0;
    }

    canvas.addEventListener("pointerdown", (e) => {
        isDragging = true;
        dragStart = { x: e.clientX, y: e.clientY };
        pointerDownPos = { x: e.clientX, y: e.clientY };
        canvas.style.cursor = "grabbing";
        canvas.setPointerCapture?.(e.pointerId);
    });
    canvas.addEventListener("pointermove", (e) => {
        const rect = canvas.getBoundingClientRect();
        pointerNdc.x = ((e.clientX - rect.left) / Math.max(1, rect.width)) * 2 - 1;
        pointerNdc.y = -((e.clientY - rect.top) / Math.max(1, rect.height)) * 2 + 1;
        if (isDragging) {
            targetRot.y += (e.clientX - dragStart.x) * 0.011;
            targetRot.x += (e.clientY - dragStart.y) * 0.011;
            dragStart = { x: e.clientX, y: e.clientY };
        }
    });
    const endDrag = (e) => {
        if (!isDragging) return;
        isDragging = false;
        canvas.releasePointerCapture?.(e.pointerId);
        const touchMode = isMobileOrTablet(e);
        if (Math.hypot(e.clientX - pointerDownPos.x, e.clientY - pointerDownPos.y) < 8) {
            const rect = canvas.getBoundingClientRect();
            pointerNdc.x = ((e.clientX - rect.left) / Math.max(1, rect.width)) * 2 - 1;
            pointerNdc.y = -((e.clientY - rect.top) / Math.max(1, rect.height)) * 2 + 1;
            let tappedNode = null;
            if (camera && neuronEntries.length) {
                raycaster.setFromCamera(pointerNdc, camera);
                const hits = raycaster.intersectObjects(neuronEntries.map((n) => n.mesh), false);
                tappedNode = hits[0]?.object?.userData?.neuron || null;
            }
            if (touchMode) {
                selectedNode = tappedNode;
                hoveredNode = tappedNode;
                if (tappedNode) {
                    updateTooltipPosition(tappedNode);
                } else if (tooltip) {
                    tooltip.style.opacity = "0";
                }
            } else {
                shockwaveBoost = 1.25;
                if (tappedNode) {
                    selectedNode = tappedNode;
                    updateTooltipPosition(tappedNode);
                } else {
                    selectedNode = null;
                }
            }
        }
        canvas.style.cursor = hoveredNode || selectedNode ? "pointer" : "grab";
    };
    canvas.addEventListener("pointerup", endDrag);
    canvas.addEventListener("pointercancel", endDrag);
    canvas.addEventListener("pointerleave", (e) => {
        if (isMobileOrTablet(e)) return;
        pointerNdc.set(-99, -99);
        hoveredNode = null;
        if (!selectedNode && tooltip) tooltip.style.opacity = "0";
    });
    canvas.addEventListener("wheel", (e) => {
        e.preventDefault();
        targetZoom = Math.max(2.9, Math.min(7.2, targetZoom + e.deltaY * 0.003));
    }, { passive: false });

    resetBtn?.addEventListener("click", () => {
        targetRot = { x: 0.22, y: 0.38 };
        targetZoom = 4.95;
    });
    pulseBtn?.addEventListener("click", () => {
        shockwaveBoost = 1.35;
    });

    window.addEventListener("forma:neural-start", startNeural);
    window.addEventListener("forma:neural-stop", stopNeural);
    window.addEventListener("resize", () => {
        if (isActive) resize();
    });
})();
