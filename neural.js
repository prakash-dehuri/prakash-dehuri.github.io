
import * as THREE from "three";

// =====================================
// RED CYBERPUNK NEURAL NETWORK
// =====================================

const container = document.getElementById("neural-background");

function initNeuralNetwork() {

    if (!container) return;

    const reduceMotion = window.matchMedia(
        "(prefers-reduced-motion: reduce)"
    ).matches;

    // SCENE
    const scene = new THREE.Scene();

    // CAMERA
    const camera = new THREE.PerspectiveCamera(
        60, 1, 0.1, 1000
    );

    camera.position.set(0, 3, 12);

    // RENDERER
    const mobile = window.innerWidth < 768;
    let renderer;

    try {
        renderer = new THREE.WebGLRenderer({
            alpha: true,
            antialias: true
        });
    } catch (error) {
        console.warn("WebGL unavailable:", error);
        return;
    }

    renderer.setPixelRatio(
        Math.min(window.devicePixelRatio, mobile ? 1.25 : 1.5)
    );

    renderer.setClearColor(0x000000, 0);

    container.appendChild(renderer.domElement);

    // =====================================
    // NEURAL PARTICLES
    // =====================================

    const particleCount = mobile ? 90 : 180;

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
        mobile ? 30 : 65,
        mobile ? 20 : 40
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

    if (!reduceMotion && matchMedia("(any-pointer: fine)").matches) {
        window.addEventListener("pointermove", event => {
            if (event.pointerType === "touch") return;
            mouseX = (event.clientX / window.innerWidth - 0.5) * 2;
            mouseY = (event.clientY / window.innerHeight - 0.5) * 2;
        }, { passive: true });
    }

    // =====================================
    // RESPONSIVE CANVAS
    // =====================================

    function resize() {

        const width = container.clientWidth;
        const height = container.clientHeight;

        if (!width || !height) return;

        camera.aspect = width / height;

        camera.updateProjectionMatrix();

        renderer.setSize(width, height);

        if (reduceMotion) {
            renderer.render(scene, camera);
        }

    }

    window.addEventListener("resize", resize);

    camera.lookAt(0, 0, 0);
    resize();
    if (reduceMotion) return;

    const startTime = performance.now();
    const columns = waveGeometry.parameters.widthSegments + 1;
    const heights = new Float32Array(columns);
    waveVertices.setUsage(THREE.DynamicDrawUsage);
    let visible = false;
    let frame = null;

    function syncRendering() {
        if (!visible || document.hidden) {
            cancelAnimationFrame(frame);
            frame = null;
        } else if (frame === null) {
            frame = requestAnimationFrame(animate);
        }
    }
    document.addEventListener("visibilitychange", syncRendering);
    const observer = new IntersectionObserver(([entry]) => {
        visible = entry.isIntersecting;
        syncRendering();
    });
    observer.observe(container);

    function animate(now) {
        frame = requestAnimationFrame(animate);
        const time = (now - startTime) / 1000;

        neuralGroup.rotation.y = time * 0.045;
        particleMaterial.opacity = 0.87 + 0.12 * Math.sin(time * 1.5);

        neuralGroup.rotation.x =
            Math.sin(time * 0.2) * 0.12;

        // PlaneGeometry stores a regular grid, so each column and row
        // needs just one sine or cosine calculation per frame.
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

        camera.position.x +=
            (mouseX * 0.7 - camera.position.x) * 0.025;

        camera.position.y +=
            (3 + mouseY * 0.4 - camera.position.y) * 0.025;

        camera.lookAt(0, 0, 0);

        renderer.render(scene, camera);

    }

}

initNeuralNetwork();
