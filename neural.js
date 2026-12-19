
import * as THREE from "three";
import { createEnergyCore } from "./energy-core.js";

// =====================================
// RED CYBERPUNK NEURAL NETWORK
// =====================================

const container = document.getElementById("neural-background");

function initNeuralNetwork() {

    if (!container) return;

    const motion = window.matchMedia("(prefers-reduced-motion: reduce)");
    const coreView = document.querySelector(".core-view");
    const orb = document.querySelector("#orb");
    const quality = document.documentElement.dataset;
    const panel = coreView.closest(".energy-core");

    // SCENE
    const scene = new THREE.Scene();

    // CAMERA
    const camera = new THREE.PerspectiveCamera(
        60, 1, 0.1, 1000
    );

    camera.position.set(0, 3, 12);

    // RENDERER
    const compactScreen = window.matchMedia("(max-width: 767px)");
    const mobile = compactScreen.matches;
    let renderer;

    try {
        renderer = new THREE.WebGLRenderer({
            alpha: true,
            antialias: false
        });
    } catch (error) {
        console.warn("WebGL unavailable:", error);
        return;
    }

    renderer.setClearColor(0x000000, 0);

    // =====================================
    // NEURAL PARTICLES
    // =====================================

    const particleCount = mobile ? 76 : 144;

    const positions = new Float32Array(
        particleCount * 3
    );

    for (let i = 0; i < particleCount; i++) {

        positions[i * 3] =
            (Math.random() - 0.5) * 25;

        positions[i * 3 + 1] =
            (Math.random() - 0.5) * 12;

        positions[i * 3 + 2] =
            (Math.random() - 0.5) * 15;

    }

    const particleGeometry = new THREE.BufferGeometry();

    particleGeometry.setAttribute(
        "position",
        new THREE.BufferAttribute(positions, 3)
    );

    // Share one soft, luminous sprite across the existing network nodes.
    const sprite = document.createElement("canvas");
    sprite.width = sprite.height = 32;
    const brush = sprite.getContext("2d");
    const glow = brush.createRadialGradient(16, 16, 0, 16, 16, 16);
    glow.addColorStop(0, "#fff");
    glow.addColorStop(.22, "#fff");
    glow.addColorStop(.4, "#ffffff75");
    glow.addColorStop(1, "#ffffff00");
    brush.fillStyle = glow;
    brush.fillRect(0, 0, 32, 32);

    const particleMaterial = new THREE.PointsMaterial({
        map: new THREE.CanvasTexture(sprite),
        color: 0xff1744,
        size: mobile ? 0.19 : 0.24,
        transparent: true,
        opacity: 0.9,
        blending: THREE.AdditiveBlending,
        depthWrite: false
    });

    const particles = new THREE.Points(
        particleGeometry,
        particleMaterial
    );

    // =====================================
    // CONNECTED NEURAL LINES
    // =====================================

    const linePositions = [];

    for (let i = 0; i < particleCount; i++) {

        for (let j = i + 1; j < particleCount; j++) {

            const a = i * 3;
            const b = j * 3;

            const dx = positions[a] - positions[b];

            const dy =
                positions[a + 1] - positions[b + 1];

            const dz =
                positions[a + 2] - positions[b + 2];

            if (dx * dx + dy * dy + dz * dz < 2.5 * 2.5) {

                linePositions.push(
                    positions[a],
                    positions[a + 1],
                    positions[a + 2],

                    positions[b],
                    positions[b + 1],
                    positions[b + 2]
                );

            }

        }

    }

    const lineGeometry = new THREE.BufferGeometry();

    lineGeometry.setAttribute(
        "position",
        new THREE.Float32BufferAttribute(
            linePositions, 3
        )
    );

    const lineMaterial = new THREE.LineBasicMaterial({
        color: 0xff1744,
        transparent: true,
        opacity: 0.18,
        depthWrite: false
    });

    const neuralLines = new THREE.LineSegments(
        lineGeometry,
        lineMaterial
    );

    const neuralGroup = new THREE.Group();

    neuralGroup.add(particles);
    neuralGroup.add(neuralLines);

    scene.add(neuralGroup);

    // =====================================
    // ANIMATED WIREFRAME WAVE
    // =====================================

    const waveGeometry = new THREE.PlaneGeometry(
        40,
        25,
        mobile ? 22 : 42,
        mobile ? 14 : 26
    );

    const waveMaterial = new THREE.MeshBasicMaterial({
        color: 0xff1744,
        wireframe: true,
        transparent: true,
        opacity: 0.18,
        depthWrite: false
    });

    const wave = new THREE.Mesh(
        waveGeometry,
        waveMaterial
    );

    wave.rotation.x = -Math.PI / 2;

    wave.position.y = -4;

    scene.add(wave);

    const waveVertices =
        waveGeometry.attributes.position;

    // =====================================
    // MOUSE INTERACTION
    // =====================================

    let mouseX = 0;
    let mouseY = 0;

    if (matchMedia("(any-pointer: fine)").matches) {
        container.closest(".hero").addEventListener("pointermove", event => {
            if (motion.matches || event.pointerType === "touch") return;
            mouseX = (event.clientX / window.innerWidth - 0.5) * 2;
            mouseY = (event.clientY / window.innerHeight - 0.5) * 2;
        }, { passive: true });
    }

    // The hero and agent section share one canvas and one animation loop.
    camera.lookAt(0, 0, 0);
    const columns = waveGeometry.parameters.widthSegments + 1;
    const heights = new Float32Array(columns);
    waveVertices.setUsage(THREE.DynamicDrawUsage);

    let active = null;
    let core;
    let heroTime = 0;
    let frame = null;
    let lastFrame = 0;
    let samples = 0, elapsedTotal = 0;

    let avatar, loading;
    function updateAvatar() {
        if (!orb.closest("dialog").open || quality.quality==="lite") {
            avatar?.dispose();
            avatar=null;
            delete orb.dataset.ready;
        } else if (!avatar && !loading && active===orb) {
            loading=import("./companion.js").then(m=>m.character(orb)).then(model=>{
                avatar=model;
                orb.dataset.ready="true";
                updateAvatar();
            }).catch(()=>{orb.dataset.fallback="true";}).finally(()=>{loading=null;});
        }
        syncRendering();
    }
    orb.addEventListener("pose",updateAvatar);
    orb.closest("dialog").addEventListener("close",updateAvatar);
    addEventListener("qualitychange",updateAvatar);
    function render(delta) {
        if(active===orb) {
            if(avatar) avatar.draw(renderer,delta,motion.matches);
            else renderer.clear();
        } else if (active === coreView) {
            core.draw(renderer, delta);
        } else {
            heroTime += delta;
            drawHero(heroTime);
        }
    }

    function animate(now) {
        frame = requestAnimationFrame(animate);
        const elapsed = now - lastFrame;
        // Share the mobile frame budget between the hero and the Energy Core.
        // Rotation and waves use elapsed time, so their speed stays the same.
        const auto = quality.mode === "auto";
        const interval = active===orb && quality.assembling ? 66 :
            quality.quality === "economy" ? (active === container ? 66 : 50) : auto && compactScreen.matches ? 33 : 16;
        if (elapsed < interval-1) return;
        lastFrame = now;
        if (auto && quality.quality === "balanced" && elapsed < 1500) {
            elapsedTotal += elapsed;
            if (++samples >= 12 || elapsedTotal >= 500) {
                if (elapsedTotal / samples > (compactScreen.matches ? 46 : 27)) {
                    quality.quality = "economy";
                    resize();
                    return;
                }
                samples = elapsedTotal = 0;
            }
        }
        render(Math.min(elapsed / 1000, .05));
    }

    function syncRendering() {
        cancelAnimationFrame(frame);
        frame = null;
        const visible = active && !document.hidden && quality.quality !== "lite";
        const playing = visible && (active !== orb || avatar) && (active === coreView ? !core.paused : !motion.matches);
        panel.classList.toggle("is-playing", !!playing && active === coreView);
        if (!visible) return;
        render(0);
        if (playing) {
            lastFrame = performance.now();
            frame = requestAnimationFrame(animate);
        }
    }

    let bufferWidth, bufferHeight, bufferRatio;
    function resize() {
        if (!active || quality.quality==="lite") return syncRendering();
        const width = active.clientWidth;
        const height = active.clientHeight;
        if (!width || !height) return;
        const ultra = quality.quality === "ultra", low = quality.quality === "economy";
        const ratio = Math.min(window.devicePixelRatio, active===orb ? (low?.85:1.75) : ultra ? 1.5 : low ? .45 : .8);
        const fraction = ultra ? 1 : low ? .32 : .65;
        particleGeometry.setDrawRange(0,Math.floor(particleCount*fraction));
        lineGeometry.setDrawRange(0,2*Math.floor(linePositions.length/6*fraction));
        wave.visible = !low;
        if (width !== bufferWidth || height !== bufferHeight || ratio !== bufferRatio) {
            renderer.setDrawingBufferSize(width, height, ratio);
            bufferWidth = width;
            bufferHeight = height;
            bufferRatio = ratio;
        }
        if (active === coreView) {
            core.resize(width / height);
        } else {
            camera.aspect = width / height;
            camera.updateProjectionMatrix();
        }
        syncRendering();
    }

    const sizes = new ResizeObserver(entries => {
        if (entries.some(entry => entry.target === active)) resize();
    });
    const visibleViews = new Set();
    function selectView(entries = []) {
        for (const entry of entries) {
            if (entry.isIntersecting) visibleViews.add(entry.target);
            else visibleViews.delete(entry.target);
        }
        const next = quality.quality==="lite" ? null : visibleViews.has(orb) ? orb : visibleViews.has(coreView) ? coreView : visibleViews.has(container) ? container : null;
        if (next === active) return;
        active = next;
        if (!active) {
            syncRendering();
            return;
        }
        if (active===orb) updateAvatar();
        if (active===coreView && !core) {
            core = createEnergyCore(panel, particleMaterial.map, mobile, motion.matches, syncRendering);
        }
        if (renderer.domElement.parentNode !== active) active.appendChild(renderer.domElement);
        resize();
    }
    const observer = new IntersectionObserver(selectView);
    addEventListener("qualitychange",()=>{
        samples = elapsedTotal = 0;
        selectView();
        resize();
        if (quality.quality==="lite") {
            renderer.domElement.remove();
            renderer.setDrawingBufferSize(1,1,1);
            bufferWidth = 0;
        }
    });
    addEventListener("pagehide",event=>{
        if (event.persisted) return;
        cancelAnimationFrame(frame);
        observer.disconnect();
        sizes.disconnect();
        for (const mesh of [particles,neuralLines,wave]) {
            mesh.geometry.dispose();
            mesh.material.dispose();
        }
        avatar?.dispose();
        core?.dispose();
        particleMaterial.map.dispose();
        renderer.dispose();
    });
    for (const view of [container, coreView, orb]) {
        observer.observe(view);
        sizes.observe(view);
    }
    document.addEventListener("visibilitychange", syncRendering);
    motion.addEventListener("change", () => {
        if (core) core.paused = motion.matches;
        syncRendering();
    });

    function drawHero(time) {
        neuralGroup.rotation.y = time * 0.045;
        particleMaterial.opacity = 0.87 + 0.12 * Math.sin(time * 1.5);

        neuralGroup.rotation.x =
            Math.sin(time * 0.2) * 0.12;

        // PlaneGeometry stores a regular grid, so each column and row
        // needs just one sine or cosine calculation per frame.
        if (wave.visible) updateWave(time);
        camera.position.x += (mouseX * .7 - camera.position.x) * .025;
        camera.position.y += (3 + mouseY * .4 - camera.position.y) * .025;
        camera.lookAt(0, 0, 0);
        renderer.render(scene, camera);
    }

    function updateWave(time) {
        for (let col = 0; col < columns; col++) {
            heights[col] = Math.sin(waveVertices.getX(col) * 0.45 + time * 0.8) * 0.8;
        }
        for (let row = 0; row < waveVertices.count; row += columns) {
            const offset = Math.cos(waveVertices.getY(row) * 0.35 + time * 0.6) * 0.6;
            for (let col = 0; col < columns; col++) {
                waveVertices.setZ(row + col, heights[col] + offset);
            }
        }
        waveVertices.needsUpdate = true;
    }

}

initNeuralNetwork();
