/**
 * Interactive 3D Hero Stage powered by Three.js (with Canvas2D fallback).
 * Static front-facing desk objects per category; rotates only when dragged.
 */
import * as THREE from "/vendor/three/three.module.js";

(() => {
    const canvas = document.getElementById("forma3dCanvas");
    const stage = document.getElementById("forma3dStage");
    const welcome = document.getElementById("welcome");
    if (!canvas || !stage) return;

    const MODES = [
        { key: "everyday", initialRot: { x: 0.22, y: -0.22 } },
        { key: "study", initialRot: { x: 0.28, y: -0.08 } },
        { key: "writing", initialRot: { x: 0.26, y: -0.22 } },
        { key: "work", initialRot: { x: 0.24, y: -0.35 } },
        { key: "search", initialRot: { x: 0.14, y: -0.22 } },
        { key: "code", initialRot: { x: 1.02, y: -0.18 } },
        { key: "incognito", initialRot: { x: 0.14, y: -0.18 } }
    ];

    let activePresetIdx = 0;
    let rafId = 0;
    let lastTime = 0;
    let isVisible = true;
    let isDragging = false;
    let dragStart = { x: 0, y: 0 };
    let targetRot = { ...MODES[0].initialRot };
    let currentRot = { ...MODES[0].initialRot };
    let pointerTilt = { x: 0, y: 0 };

    const reducedMotionMedia = window.matchMedia?.("(prefers-reduced-motion: reduce)");

    function readThemeColors() {
        const styles = getComputedStyle(document.documentElement);
        const isDark = document.documentElement.dataset.theme === "dark";
        const accent = styles.getPropertyValue("--lime").trim() || "#d7fa67";
        const coral = "#d96b52";
        const brass = "#c8a464";
        const wood = "#c79c6e";
        const paper = isDark ? "#dedad2" : "#f3f1ec";
        const slate = isDark ? "#2a3342" : "#475569";
        const darkSlate = isDark ? "#181e28" : "#293241";
        const aluminum = isDark ? "#94a3b8" : "#cbd5e1";
        const sage = "#7c9885";
        return { isDark, accent, coral, brass, wood, paper, slate, darkSlate, aluminum, sage };
    }

    function isStageActive() {
        if (document.hidden || !isVisible) return false;
        if (welcome?.hidden) return false;
        return stage.clientWidth > 0 && stage.clientHeight > 0;
    }

    let renderer = null;
    let scene = null;
    let camera = null;
    let rootGroup = null;
    let activeSculpture = null;
    let usingFallback = false;

    const mats = {};
    const sculptureCache = new Map();

    function ensureMaterials() {
        if (mats.accent) return mats;
        const matte = (rough = 0.72, metal = 0.04) =>
            new THREE.MeshStandardMaterial({ roughness: rough, metalness: metal });

        mats.accent = matte(0.48, 0.08);
        mats.coral = matte(0.62, 0.04);
        mats.brass = matte(0.32, 0.78);
        mats.wood = matte(0.76, 0.02);
        mats.paper = matte(0.86, 0.0);
        mats.slate = matte(0.65, 0.08);
        mats.darkSlate = matte(0.55, 0.14);
        mats.aluminum = matte(0.36, 0.65);
        mats.sage = matte(0.7, 0.04);
        mats.glass = new THREE.MeshPhysicalMaterial({
            roughness: 0.14,
            metalness: 0.05,
            clearcoat: 0.85,
            clearcoatRoughness: 0.12,
            transparent: true,
            opacity: 0.42
        });
        return mats;
    }

    function syncWebGLMaterials() {
        if (!mats.accent) return;
        const c = readThemeColors();
        mats.accent.color.set(c.accent);
        mats.coral.color.set(c.coral);
        mats.brass.color.set(c.brass);
        mats.wood.color.set(c.wood);
        mats.paper.color.set(c.paper);
        mats.slate.color.set(c.slate);
        mats.darkSlate.color.set(c.darkSlate);
        mats.aluminum.color.set(c.aluminum);
        mats.sage.color.set(c.sage);
        mats.glass.color.set(c.paper);
    }

    // 1. Everyday: Tactile Pocket Compass (front-facing)
    function buildEveryday() {
        const g = new THREE.Group();

        const body = new THREE.Mesh(new THREE.CylinderGeometry(0.86, 0.9, 0.22, 48), mats.darkSlate);
        body.rotation.x = Math.PI / 2;

        const bezel = new THREE.Mesh(new THREE.TorusGeometry(0.84, 0.045, 16, 48), mats.brass);
        bezel.position.z = 0.11;

        const dial = new THREE.Mesh(new THREE.CylinderGeometry(0.78, 0.78, 0.04, 48), mats.paper);
        dial.rotation.x = Math.PI / 2;
        dial.position.z = 0.1;

        const innerRing = new THREE.Mesh(new THREE.TorusGeometry(0.68, 0.012, 10, 48), mats.aluminum);
        innerRing.position.z = 0.125;

        const ticks = new THREE.Group();
        for (let i = 0; i < 4; i++) {
            const tick = new THREE.Mesh(new THREE.BoxGeometry(0.028, 0.09, 0.016), i === 0 ? mats.coral : mats.brass);
            const ang = (i * Math.PI) / 2;
            tick.position.set(Math.sin(ang) * 0.62, Math.cos(ang) * 0.62, 0.125);
            tick.rotation.z = -ang;
            ticks.add(tick);
        }

        const needle = new THREE.Group();
        const north = new THREE.Mesh(new THREE.ConeGeometry(0.09, 0.52, 4), mats.coral);
        north.position.y = 0.26;
        const south = new THREE.Mesh(new THREE.ConeGeometry(0.09, 0.52, 4), mats.slate);
        south.rotation.x = Math.PI;
        south.position.y = -0.26;
        const pin = new THREE.Mesh(new THREE.CylinderGeometry(0.065, 0.065, 0.07, 20), mats.brass);
        pin.rotation.x = Math.PI / 2;
        needle.add(north, south, pin);
        needle.position.z = 0.15;
        needle.rotation.z = -0.5;

        const crystal = new THREE.Mesh(new THREE.CylinderGeometry(0.79, 0.79, 0.02, 48), mats.glass);
        crystal.rotation.x = Math.PI / 2;
        crystal.position.z = 0.19;

        const crown = new THREE.Mesh(new THREE.CylinderGeometry(0.09, 0.09, 0.14, 20), mats.brass);
        crown.position.y = 0.95;
        const bail = new THREE.Mesh(new THREE.TorusGeometry(0.11, 0.022, 12, 28), mats.brass);
        bail.position.y = 1.08;

        g.add(body, bezel, dial, innerRing, ticks, needle, crystal, crown, bail);
        return g;
    }

    // 2. Study: Closed Hardcover Book with Exercise Notebook Stacked on Top
    function buildStudy() {
        const g = new THREE.Group();

        const makeRoundedRect = (w, h, r) => {
            const s = new THREE.Shape();
            const hw = w / 2;
            const hh = h / 2;
            s.moveTo(-hw, -hh);
            s.lineTo(hw - r, -hh);
            s.quadraticCurveTo(hw, -hh, hw, -hh + r);
            s.lineTo(hw, hh - r);
            s.quadraticCurveTo(hw, hh, hw - r, hh);
            s.lineTo(-hw, hh);
            s.closePath();
            return s;
        };

        // --- Bottom: Closed Hardcover Book ---
        const book = new THREE.Group();
        const bCoverGeo = new THREE.ExtrudeGeometry(makeRoundedRect(1.02, 1.32, 0.065), {
            depth: 0.032,
            bevelEnabled: true,
            bevelThickness: 0.008,
            bevelSize: 0.008,
            bevelSegments: 2,
            curveSegments: 12
        });
        const bCoverBot = new THREE.Mesh(bCoverGeo, mats.sage);
        bCoverBot.position.z = -0.11;
        const bCoverTop = new THREE.Mesh(bCoverGeo, mats.sage);
        bCoverTop.position.z = 0.078;

        const bPagesGeo = new THREE.ExtrudeGeometry(makeRoundedRect(0.95, 1.24, 0.05), {
            depth: 0.156,
            bevelEnabled: false,
            curveSegments: 12
        });
        const bPages = new THREE.Mesh(bPagesGeo, mats.paper);
        bPages.position.set(0.015, 0, -0.078);

        const bSpine = new THREE.Mesh(new THREE.CylinderGeometry(0.115, 0.115, 1.335, 20), mats.sage);
        bSpine.position.set(-0.49, 0, 0);

        const bBand1 = new THREE.Mesh(new THREE.CylinderGeometry(0.12, 0.12, 0.055, 20), mats.brass);
        bBand1.position.set(-0.49, 0.46, 0);
        const bBand2 = new THREE.Mesh(new THREE.CylinderGeometry(0.12, 0.12, 0.055, 20), mats.brass);
        bBand2.position.set(-0.49, -0.46, 0);

        const bBookmark = new THREE.Mesh(new THREE.BoxGeometry(0.075, 0.22, 0.014), mats.coral);
        bBookmark.position.set(0.12, -0.68, -0.01);

        book.add(bCoverBot, bCoverTop, bPages, bSpine, bBand1, bBand2, bBookmark);
        book.scale.setScalar(0.84);
        book.position.set(-0.46, 0.04, 0);
        book.rotation.y = 0.24;

        // --- Right: Thin Exercise Notebook (Тетрадь) separated beside the book ---
        const copybook = new THREE.Group();
        const nCoverGeo = new THREE.ExtrudeGeometry(makeRoundedRect(0.80, 1.04, 0.045), {
            depth: 0.018,
            bevelEnabled: true,
            bevelThickness: 0.005,
            bevelSize: 0.005,
            bevelSegments: 2,
            curveSegments: 10
        });
        const nCoverBot = new THREE.Mesh(nCoverGeo, mats.slate);
        nCoverBot.position.z = -0.042;
        const nCoverTop = new THREE.Mesh(nCoverGeo, mats.slate);
        nCoverTop.position.z = 0.024;

        const nPagesGeo = new THREE.ExtrudeGeometry(makeRoundedRect(0.76, 0.99, 0.035), {
            depth: 0.048,
            bevelEnabled: false,
            curveSegments: 10
        });
        const nPages = new THREE.Mesh(nPagesGeo, mats.paper);
        nPages.position.set(0.01, 0, -0.024);

        const nSpineTape = new THREE.Mesh(new THREE.BoxGeometry(0.085, 1.055, 0.092), mats.darkSlate);
        nSpineTape.position.set(-0.37, 0, 0);

        const nLabel = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.24, 0.01), mats.paper);
        nLabel.position.set(0.04, 0.22, 0.046);
        const nRule1 = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.016, 0.008), mats.aluminum);
        nRule1.position.set(0.04, 0.26, 0.053);
        const nRule2 = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.016, 0.008), mats.aluminum);
        nRule2.position.set(0.0, 0.19, 0.053);

        copybook.add(nCoverBot, nCoverTop, nPages, nSpineTape, nLabel, nRule1, nRule2);
        copybook.scale.setScalar(0.86);
        copybook.position.set(0.46, -0.06, 0.06);
        copybook.rotation.set(0, -0.20, -0.06);

        g.add(book, copybook);
        return g;
    }

    // 3. Writing: Rounded Hardcover Notebook & Precision Hexagonal Pencil
    function buildWriting() {
        const g = new THREE.Group();

        const makeRoundedRect = (w, h, r) => {
            const s = new THREE.Shape();
            const hw = w / 2;
            const hh = h / 2;
            s.moveTo(-hw, -hh);
            s.lineTo(hw - r, -hh);
            s.quadraticCurveTo(hw, -hh, hw, -hh + r);
            s.lineTo(hw, hh - r);
            s.quadraticCurveTo(hw, hh, hw - r, hh);
            s.lineTo(-hw, hh);
            s.closePath();
            return s;
        };

        // Cover boards with rounded outer corners
        const coverGeo = new THREE.ExtrudeGeometry(makeRoundedRect(0.92, 1.24, 0.07), {
            depth: 0.026,
            bevelEnabled: true,
            bevelThickness: 0.008,
            bevelSize: 0.008,
            bevelSegments: 2,
            curveSegments: 12
        });
        const coverBack = new THREE.Mesh(coverGeo, mats.darkSlate);
        coverBack.position.set(0, 0, -0.07);

        const coverFront = new THREE.Mesh(coverGeo, mats.darkSlate);
        coverFront.position.set(0, 0, 0.044);

        // Cream page block inset cleanly inside the covers
        const pagesGeo = new THREE.ExtrudeGeometry(makeRoundedRect(0.86, 1.18, 0.055), {
            depth: 0.084,
            bevelEnabled: false,
            curveSegments: 12
        });
        const pageBlock = new THREE.Mesh(pagesGeo, mats.paper);
        pageBlock.position.set(0.015, 0, -0.042);

        // Smooth rounded spine + hinge groove
        const spine = new THREE.Mesh(new THREE.CylinderGeometry(0.075, 0.075, 1.256, 20), mats.darkSlate);
        spine.position.set(-0.44, 0, 0);
        const hingeGroove = new THREE.Mesh(new THREE.BoxGeometry(0.018, 1.24, 0.012), mats.slate);
        hingeGroove.position.set(-0.34, 0, 0.075);

        // Elastic closure band wrapping cleanly around the right side
        const band = new THREE.Mesh(new THREE.BoxGeometry(0.042, 1.275, 0.165), mats.accent);
        band.position.set(0.29, 0, 0);

        // Embossed cover label plate with brass trim
        const plateTrim = new THREE.Mesh(new THREE.BoxGeometry(0.46, 0.22, 0.01), mats.brass);
        plateTrim.position.set(-0.04, 0.25, 0.074);
        const plate = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.18, 0.014), mats.paper);
        plate.position.set(-0.04, 0.25, 0.076);

        // Precision hexagonal wooden pencil seated flush on the front cover
        const pencil = new THREE.Group();
        const shaft = new THREE.Mesh(new THREE.CylinderGeometry(0.056, 0.056, 0.92, 6), mats.wood);
        const collar1 = new THREE.Mesh(new THREE.CylinderGeometry(0.058, 0.058, 0.11, 20), mats.brass);
        collar1.position.y = 0.515;
        const ferruleRing = new THREE.Mesh(new THREE.TorusGeometry(0.058, 0.008, 8, 20), mats.darkSlate);
        ferruleRing.rotation.x = Math.PI / 2;
        ferruleRing.position.y = 0.515;
        const eraser = new THREE.Mesh(new THREE.CylinderGeometry(0.053, 0.053, 0.075, 20), mats.coral);
        eraser.position.y = 0.605;
        const eraserCap = new THREE.Mesh(new THREE.SphereGeometry(0.053, 16, 12, 0, Math.PI * 2, 0, Math.PI / 2), mats.coral);
        eraserCap.position.y = 0.642;

        const cone = new THREE.Mesh(new THREE.ConeGeometry(0.056, 0.16, 6), mats.paper);
        cone.rotation.x = Math.PI;
        cone.position.y = -0.54;
        const lead = new THREE.Mesh(new THREE.ConeGeometry(0.02, 0.058, 6), mats.darkSlate);
        lead.rotation.x = Math.PI;
        lead.position.y = -0.61;

        pencil.add(shaft, collar1, ferruleRing, eraser, eraserCap, cone, lead);
        pencil.position.set(0.11, -0.06, 0.134);
        pencil.rotation.z = -0.26;

        g.add(coverBack, pageBlock, coverFront, spine, hingeGroove, band, plateTrim, plate, pencil);
        return g;
    }

    // 4. Work: Tactile Desk Planner Stand with Checklist Bars & Brass Stylus
    function buildWork() {
        const g = new THREE.Group();

        const base = new THREE.Mesh(new THREE.BoxGeometry(1.38, 0.1, 0.72), mats.darkSlate);
        base.position.set(0, -0.58, 0.02);
        const baseTrim = new THREE.Mesh(new THREE.BoxGeometry(1.4, 0.025, 0.74), mats.brass);
        baseTrim.position.set(0, -0.52, 0.02);

        const board = new THREE.Group();
        const backPlate = new THREE.Mesh(new THREE.BoxGeometry(1.1, 1.18, 0.06), mats.slate);
        const card = new THREE.Mesh(new THREE.BoxGeometry(1.0, 1.08, 0.05), mats.paper);
        card.position.z = 0.04;

        const headerBar = new THREE.Mesh(new THREE.BoxGeometry(0.84, 0.14, 0.03), mats.accent);
        headerBar.position.set(0, 0.36, 0.075);

        for (let i = 0; i < 3; i++) {
            const y = 0.12 - i * 0.22;
            const check = new THREE.Mesh(
                new THREE.BoxGeometry(0.11, 0.11, 0.03),
                i === 0 ? mats.accent : mats.sage
            );
            check.position.set(-0.32, y, 0.075);
            const rowBar = new THREE.Mesh(
                new THREE.BoxGeometry(0.62 - i * 0.08, 0.08, 0.025),
                i === 0 ? mats.darkSlate : mats.aluminum
            );
            rowBar.position.set(0.08 - i * 0.04, y, 0.075);
            board.add(check, rowBar);
        }

        for (let r = -1; r <= 1; r++) {
            const ring = new THREE.Mesh(new THREE.TorusGeometry(0.055, 0.015, 10, 20), mats.brass);
            ring.rotation.y = Math.PI / 2;
            ring.position.set(r * 0.3, 0.6, 0.03);
            board.add(ring);
        }

        board.add(backPlate, card, headerBar);
        board.rotation.x = -0.18;
        board.position.set(0, 0.04, -0.02);

        const stylus = new THREE.Mesh(new THREE.CylinderGeometry(0.036, 0.036, 0.88, 16), mats.brass);
        stylus.rotation.z = Math.PI / 2;
        stylus.rotation.y = 0.12;
        stylus.position.set(0.04, -0.46, 0.24);

        g.add(base, baseTrim, board, stylus);
        return g;
    }

    // 5. Ideas: Frosted Glass Bulb with Brass Base
    function buildIdeas() {
        const g = new THREE.Group();

        const points = [
            new THREE.Vector2(0.01, -0.34),
            new THREE.Vector2(0.22, -0.33),
            new THREE.Vector2(0.26, -0.16),
            new THREE.Vector2(0.48, 0.08),
            new THREE.Vector2(0.55, 0.34),
            new THREE.Vector2(0.46, 0.6),
            new THREE.Vector2(0.25, 0.77),
            new THREE.Vector2(0.0, 0.82)
        ];
        const bulb = new THREE.Mesh(new THREE.LatheGeometry(points, 36), mats.glass);

        const stem = new THREE.Mesh(new THREE.CylinderGeometry(0.025, 0.035, 0.44, 12), mats.aluminum);
        stem.position.y = -0.02;
        const filament = new THREE.Mesh(new THREE.TorusGeometry(0.14, 0.022, 10, 28, Math.PI * 1.4), mats.accent);
        filament.position.y = 0.26;
        filament.rotation.z = -0.7;

        const base = new THREE.Mesh(new THREE.CylinderGeometry(0.22, 0.2, 0.24, 24), mats.brass);
        base.position.y = -0.45;
        const thread1 = new THREE.Mesh(new THREE.TorusGeometry(0.215, 0.016, 10, 24), mats.aluminum);
        thread1.rotation.x = Math.PI / 2;
        thread1.position.y = -0.4;
        const thread2 = new THREE.Mesh(new THREE.TorusGeometry(0.205, 0.016, 10, 24), mats.aluminum);
        thread2.rotation.x = Math.PI / 2;
        thread2.position.y = -0.48;
        const contact = new THREE.Mesh(new THREE.CylinderGeometry(0.12, 0.08, 0.08, 20), mats.darkSlate);
        contact.position.y = -0.61;

        g.add(bulb, stem, filament, base, thread1, thread2, contact);
        g.position.y = -0.06;
        return g;
    }

    // 6. Search: Precision Magnifier Hovering Over Grounded Result Card
    function buildSearch() {
        const g = new THREE.Group();

        const doc = new THREE.Group();
        const docBase = new THREE.Mesh(new THREE.BoxGeometry(1.04, 1.24, 0.06), mats.paper);
        const docBorder = new THREE.Mesh(new THREE.BoxGeometry(1.08, 1.28, 0.04), mats.slate);
        docBorder.position.z = -0.02;
        const docTag = new THREE.Mesh(new THREE.BoxGeometry(0.36, 0.1, 0.03), mats.accent);
        docTag.position.set(-0.22, 0.42, 0.04);
        const docLine1 = new THREE.Mesh(new THREE.BoxGeometry(0.76, 0.075, 0.025), mats.darkSlate);
        docLine1.position.set(0, 0.2, 0.04);
        const docLine2 = new THREE.Mesh(new THREE.BoxGeometry(0.68, 0.065, 0.025), mats.aluminum);
        docLine2.position.set(-0.04, 0.02, 0.04);
        const docLine3 = new THREE.Mesh(new THREE.BoxGeometry(0.54, 0.065, 0.025), mats.aluminum);
        docLine3.position.set(-0.11, -0.16, 0.04);
        doc.add(docBorder, docBase, docTag, docLine1, docLine2, docLine3);
        doc.position.set(-0.16, 0.02, -0.16);
        doc.rotation.y = 0.14;

        const loupe = new THREE.Group();
        const rim = new THREE.Mesh(new THREE.TorusGeometry(0.46, 0.058, 20, 56), mats.brass);
        const innerBezel = new THREE.Mesh(new THREE.TorusGeometry(0.41, 0.018, 12, 56), mats.aluminum);
        const lens = new THREE.Mesh(new THREE.CylinderGeometry(0.41, 0.41, 0.035, 48), mats.glass);
        lens.rotation.x = Math.PI / 2;

        const collar = new THREE.Mesh(new THREE.CylinderGeometry(0.062, 0.072, 0.12, 16), mats.aluminum);
        collar.position.set(0.36, -0.36, 0);
        collar.rotation.z = Math.PI / 4;

        const handle = new THREE.Mesh(new THREE.CylinderGeometry(0.062, 0.08, 0.6, 20), mats.darkSlate);
        handle.position.set(0.6, -0.6, 0);
        handle.rotation.z = Math.PI / 4;

        const pommel = new THREE.Mesh(new THREE.SphereGeometry(0.08, 18, 14), mats.brass);
        pommel.position.set(0.81, -0.81, 0);

        loupe.add(rim, innerBezel, lens, collar, handle, pommel);
        loupe.position.set(0.16, 0.06, 0.24);
        loupe.rotation.set(-0.08, -0.18, 0);

        g.add(doc, loupe);
        return g;
    }

    // 7. Code: Sculpted Mechanical Keycap with < / > Legend
    function buildCode() {
        const g = new THREE.Group();

        const switchBase = new THREE.Mesh(new THREE.BoxGeometry(1.22, 0.22, 1.22), mats.darkSlate);
        switchBase.position.y = -0.34;
        const switchCollar = new THREE.Mesh(new THREE.BoxGeometry(1.06, 0.05, 1.06), mats.aluminum);
        switchCollar.position.y = -0.21;

        const keycap = new THREE.Mesh(new THREE.CylinderGeometry(0.68, 0.86, 0.52, 4), mats.slate);
        keycap.rotation.y = Math.PI / 4;
        const keycapTop = new THREE.Mesh(new THREE.BoxGeometry(0.92, 0.04, 0.92), mats.darkSlate);
        keycapTop.position.y = 0.245;

        const legend = new THREE.Group();
        const barGeo = new THREE.BoxGeometry(0.24, 0.055, 0.03);

        const lTop = new THREE.Mesh(barGeo, mats.accent);
        lTop.rotation.z = 0.72;
        lTop.position.set(-0.26, 0.07, 0);
        const lBot = new THREE.Mesh(barGeo, mats.accent);
        lBot.rotation.z = -0.72;
        lBot.position.set(-0.26, -0.07, 0);

        const slash = new THREE.Mesh(new THREE.BoxGeometry(0.055, 0.42, 0.03), mats.accent);
        slash.rotation.z = -0.34;

        const rTop = new THREE.Mesh(barGeo, mats.accent);
        rTop.rotation.z = -0.72;
        rTop.position.set(0.26, 0.07, 0);
        const rBot = new THREE.Mesh(barGeo, mats.accent);
        rBot.rotation.z = 0.72;
        rBot.position.set(0.26, -0.07, 0);

        legend.add(lTop, lBot, slash, rTop, rBot);
        legend.rotation.x = -Math.PI / 2;
        legend.position.y = 0.27;

        g.add(switchBase, switchCollar, keycap, keycapTop, legend);
        return g;
    }

    // 8. Incognito: Detective Fedora Hat & Twin Round Sunglasses Emblem
    function buildIncognito() {
        const g = new THREE.Group();

        // Hat wide brim
        const brim = new THREE.Mesh(new THREE.CylinderGeometry(1.06, 1.08, 0.055, 48), mats.darkSlate);
        brim.position.y = 0.08;
        const brimEdge = new THREE.Mesh(new THREE.TorusGeometry(1.05, 0.024, 12, 48), mats.brass);
        brimEdge.rotation.x = Math.PI / 2;
        brimEdge.position.y = 0.08;

        // Hat crown + ribbon band
        const crown = new THREE.Mesh(new THREE.CylinderGeometry(0.46, 0.62, 0.62, 40), mats.slate);
        crown.position.y = 0.4;
        const crownTop = new THREE.Mesh(new THREE.CylinderGeometry(0.42, 0.46, 0.06, 40), mats.darkSlate);
        crownTop.position.y = 0.72;
        const hatBand = new THREE.Mesh(new THREE.CylinderGeometry(0.61, 0.62, 0.12, 40), mats.accent);
        hatBand.position.y = 0.165;

        // Classic incognito spectacles below brim
        const glassesGroup = new THREE.Group();
        glassesGroup.position.set(0, -0.34, 0.2);

        const rimGeo = new THREE.TorusGeometry(0.31, 0.038, 14, 36);
        const lensGeo = new THREE.CylinderGeometry(0.285, 0.285, 0.032, 32);
        const leftRim = new THREE.Mesh(rimGeo, mats.brass);
        leftRim.position.x = -0.39;
        const leftLens = new THREE.Mesh(lensGeo, mats.darkSlate);
        leftLens.rotation.x = Math.PI / 2;
        leftLens.position.x = -0.39;

        const rightRim = new THREE.Mesh(rimGeo, mats.brass);
        rightRim.position.x = 0.39;
        const rightLens = new THREE.Mesh(lensGeo, mats.darkSlate);
        rightLens.rotation.x = Math.PI / 2;
        rightLens.position.x = 0.39;

        const bridge = new THREE.Mesh(new THREE.CylinderGeometry(0.028, 0.028, 0.22, 12), mats.brass);
        bridge.rotation.z = Math.PI / 2;
        bridge.position.y = 0.05;

        glassesGroup.add(leftRim, leftLens, rightRim, rightLens, bridge);
        g.add(brim, brimEdge, crown, crownTop, hatBand, glassesGroup);
        return g;
    }

    const BUILDERS = {
        everyday: buildEveryday,
        study: buildStudy,
        writing: buildWriting,
        work: buildWork,
        ideas: buildIdeas,
        search: buildSearch,
        code: buildCode,
        incognito: buildIncognito
    };

    function getSculpture(key) {
        if (sculptureCache.has(key)) return sculptureCache.get(key);
        const builder = BUILDERS[key] || buildEveryday;
        const built = builder();
        sculptureCache.set(key, built);
        return built;
    }

    function applyPreset(idx) {
        activePresetIdx = ((idx % MODES.length) + MODES.length) % MODES.length;
        const preset = MODES[activePresetIdx];
        targetRot = { ...preset.initialRot };
        if (usingFallback) {
            renderOnce();
            return;
        }
        if (rootGroup) {
            if (activeSculpture) rootGroup.remove(activeSculpture);
            activeSculpture = getSculpture(preset.key);
            rootGroup.add(activeSculpture);
        }
        renderOnce();
    }

    function initWebGL() {
        try {
            renderer = new THREE.WebGLRenderer({
                canvas,
                alpha: true,
                antialias: true,
                powerPreference: "high-performance"
            });
            renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 1.5));
            renderer.outputColorSpace = THREE.SRGBColorSpace;
            renderer.toneMapping = THREE.ACESFilmicToneMapping;
            renderer.toneMappingExposure = 1.05;

            scene = new THREE.Scene();
            camera = new THREE.PerspectiveCamera(35, 1, 0.1, 50);
            camera.position.set(0, 0.12, 4.35);

            const hemi = new THREE.HemisphereLight(0xf8fafc, 0x334155, 1.3);
            const keyLight = new THREE.DirectionalLight(0xfffbeb, 1.95);
            keyLight.position.set(3.5, 4.5, 4.5);
            const fillLight = new THREE.DirectionalLight(0xe2e8f0, 0.85);
            fillLight.position.set(-3.5, -1.5, 3);
            const rimLight = new THREE.DirectionalLight(0xffffff, 1.25);
            rimLight.position.set(-2.5, 3.0, -4.0);
            scene.add(hemi, keyLight, fillLight, rimLight);

            ensureMaterials();
            syncWebGLMaterials();

            rootGroup = new THREE.Group();
            scene.add(rootGroup);
            resizeStage();
            return true;
        } catch (err) {
            console.error("[forma-3d] WebGL init failed:", err);
            usingFallback = true;
            renderer = null;
            return false;
        }
    }

    function drawFallback2D() {
        const ctx = canvas.getContext("2d");
        if (!ctx) return;
        const w = stage.clientWidth || 248;
        const h = stage.clientHeight || 220;
        const ratio = Math.min(window.devicePixelRatio || 1, 2);
        if (canvas.width !== Math.floor(w * ratio) || canvas.height !== Math.floor(h * ratio)) {
            canvas.width = Math.floor(w * ratio);
            canvas.height = Math.floor(h * ratio);
        }
        ctx.setTransform(ratio, 0, 0, ratio, 0, 0);
        ctx.clearRect(0, 0, w, h);

        const c = readThemeColors();
        const cx = w * 0.5;
        const cy = h * 0.5;
        const r = Math.min(w, h) * 0.24;
        ctx.save();
        if (MODES[activePresetIdx]?.key === "incognito") {
            ctx.strokeStyle = c.paper;
            ctx.fillStyle = c.darkSlate;
            ctx.lineWidth = 2.4;
            ctx.beginPath();
            ctx.moveTo(cx - r * 1.15, cy - r * 0.12);
            ctx.lineTo(cx + r * 1.15, cy - r * 0.12);
            ctx.moveTo(cx - r * 0.65, cy - r * 0.12);
            ctx.lineTo(cx - r * 0.45, cy - r * 0.85);
            ctx.lineTo(cx + r * 0.45, cy - r * 0.85);
            ctx.lineTo(cx + r * 0.65, cy - r * 0.12);
            ctx.stroke();
            ctx.beginPath();
            ctx.arc(cx - r * 0.44, cy + r * 0.42, r * 0.34, 0, Math.PI * 2);
            ctx.arc(cx + r * 0.44, cy + r * 0.42, r * 0.34, 0, Math.PI * 2);
            ctx.fill();
            ctx.stroke();
            ctx.beginPath();
            ctx.moveTo(cx - r * 0.1, cy + r * 0.38);
            ctx.lineTo(cx + r * 0.1, cy + r * 0.38);
            ctx.stroke();
        } else {
            ctx.strokeStyle = c.brass;
            ctx.fillStyle = c.paper;
            ctx.lineWidth = 2;
            ctx.beginPath();
            ctx.arc(cx, cy, r, 0, Math.PI * 2);
            ctx.fill();
            ctx.stroke();
        }
        ctx.restore();
    }

    function resizeStage() {
        const w = stage.clientWidth;
        const h = stage.clientHeight;
        if (!w || !h) return;
        if (renderer && camera) {
            renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 1.5));
            renderer.setSize(w, h, false);
            camera.aspect = w / h;
            camera.updateProjectionMatrix();
        }
    }

    function renderFrame(time = 0) {
        if (!isStageActive()) {
            rafId = 0;
            lastTime = 0;
            return;
        }
        const dt = lastTime ? Math.min((time - lastTime) / 1000, 0.05) : 0.016;
        lastTime = time;

        const damp = 1 - Math.exp(-10 * dt);
        const goalX = targetRot.x + pointerTilt.y * 0.08;
        const goalY = targetRot.y + pointerTilt.x * 0.1;
        currentRot.x += (goalX - currentRot.x) * damp;
        currentRot.y += (goalY - currentRot.y) * damp;

        if (usingFallback) {
            drawFallback2D();
        } else if (renderer && scene && camera && rootGroup) {
            rootGroup.rotation.x = currentRot.x;
            rootGroup.rotation.y = currentRot.y;
            renderer.render(scene, camera);
        }

        const settled = Math.abs(goalX - currentRot.x) < 0.0005 && Math.abs(goalY - currentRot.y) < 0.0005;
        if (isDragging || (!settled && !reducedMotionMedia?.matches)) {
            rafId = requestAnimationFrame(renderFrame);
        } else {
            currentRot.x = goalX;
            currentRot.y = goalY;
            if (renderer && scene && camera && rootGroup) {
                rootGroup.rotation.x = currentRot.x;
                rootGroup.rotation.y = currentRot.y;
                renderer.render(scene, camera);
            }
            rafId = 0;
            lastTime = 0;
        }
    }

    function renderOnce() {
        if (!rafId && isStageActive()) {
            rafId = requestAnimationFrame(renderFrame);
        }
    }

    canvas.addEventListener("pointerdown", (event) => {
        isDragging = true;
        dragStart = { x: event.clientX, y: event.clientY };
        canvas.setPointerCapture?.(event.pointerId);
        renderOnce();
    });
    canvas.addEventListener("pointermove", (event) => {
        const rect = canvas.getBoundingClientRect();
        const nx = ((event.clientX - rect.left) / Math.max(1, rect.width)) * 2 - 1;
        const ny = ((event.clientY - rect.top) / Math.max(1, rect.height)) * 2 - 1;
        pointerTilt.x = nx;
        pointerTilt.y = ny;
        if (isDragging) {
            targetRot.y += (event.clientX - dragStart.x) * 0.012;
            targetRot.x += (event.clientY - dragStart.y) * 0.012;
            dragStart = { x: event.clientX, y: event.clientY };
        }
        renderOnce();
    });
    const endDrag = (event) => {
        if (!isDragging) return;
        isDragging = false;
        canvas.releasePointerCapture?.(event.pointerId);
        renderOnce();
    };
    canvas.addEventListener("pointerup", endDrag);
    canvas.addEventListener("pointercancel", endDrag);
    canvas.addEventListener("pointerleave", () => {
        pointerTilt = { x: 0, y: 0 };
        renderOnce();
    });

    window.addEventListener("forma:mode-changed", (event) => {
        if (document.body.classList.contains("incognito-active")) return;
        const mode = event.detail?.mode;
        const idx = MODES.findIndex((m) => m.key === mode);
        if (idx >= 0) applyPreset(idx);
    });

    window.addEventListener("forma:incognito-changed", (event) => {
        if (event.detail?.active) {
            const idx = MODES.findIndex((m) => m.key === "incognito");
            if (idx >= 0) applyPreset(idx);
            currentRot.y = targetRot.y - 0.55;
            currentRot.x = targetRot.x + 0.12;
            renderOnce();
        } else {
            const activeChipMode = document.querySelector(".ag-chip.active")?.dataset?.agMode || "everyday";
            const idx = MODES.findIndex((m) => m.key === activeChipMode);
            applyPreset(idx >= 0 ? idx : 0);
        }
    });

    window.addEventListener("forma:welcome-replay", () => {
        currentRot.y = targetRot.y - 0.55;
        currentRot.x = targetRot.x + 0.14;
        renderOnce();
    });

    const themeObserver = new MutationObserver(() => {
        syncWebGLMaterials();
        renderOnce();
    });
    themeObserver.observe(document.documentElement, { attributes: true, attributeFilter: ["data-theme", "style"] });

    if (welcome) {
        new MutationObserver(() => {
            if (!welcome.hidden) {
                resizeStage();
                renderOnce();
            } else if (rafId) {
                cancelAnimationFrame(rafId);
                rafId = 0;
            }
        }).observe(welcome, { attributes: true, attributeFilter: ["hidden"] });
    }

    if (typeof IntersectionObserver === "function") {
        new IntersectionObserver((entries) => {
            isVisible = Boolean(entries[0]?.isIntersecting);
            if (isVisible) renderOnce();
        }, { threshold: 0.05 }).observe(stage);
    }

    document.addEventListener("visibilitychange", () => {
        if (document.hidden && rafId) {
            cancelAnimationFrame(rafId);
            rafId = 0;
        } else if (!document.hidden) {
            renderOnce();
        }
    });

    if (typeof ResizeObserver === "function") {
        new ResizeObserver(() => {
            resizeStage();
            renderOnce();
        }).observe(stage);
    }

    window.addEventListener("resize", () => {
        resizeStage();
        renderOnce();
    });

    initWebGL();
    applyPreset(0);
    renderOnce();
})();
