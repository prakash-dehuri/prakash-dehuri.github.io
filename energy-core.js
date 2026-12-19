import * as THREE from "three";

const additive = {
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending
};

// Shade the plasma directly on the sphere. The hot filaments follow the
// rotating surface, while the edge light stays aligned with the camera.
function plasma(mobile) {
    const material = new THREE.ShaderMaterial({
        uniforms: { time: { value: 0 } },
        vertexShader: `
            varying vec3 surface;
            varying vec3 viewNormal;
            void main() {
                surface = normal;
                viewNormal = normalMatrix * normal;
                gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
            }
        `,
        fragmentShader: `
            uniform float time;
            varying vec3 surface;
            varying vec3 viewNormal;

            void main() {
                vec3 p = normalize(surface);
                vec3 n = normalize(viewNormal);
                float edge = 1.0 - max(0.0, n.z);
                float radius = length(n.xy);
                float flow = time * 0.55;
                p += 0.14 * sin(p.yzx * 6.0 + flow);
                p += 0.06 * sin(p.zxy * 13.0 - flow);
                float pattern = sin(7.0*p.x + 4.0*p.z + flow)
                              + sin(9.0*p.y - 5.0*p.x - flow)
                              + cos(6.0*p.z + 4.0*p.y + flow);
                float filaments = 0.04 / (0.045 + abs(pattern));
                float glow = 0.5 + 0.5 * cos(pattern * 2.0);
                float pulse = 0.93 + 0.07 * sin(time * 1.9);
                vec3 color = vec3(0.048, 0.001, 0.016);
                color += vec3(0.30, 0.008, 0.06) * glow;
                color += vec3(1.5, 0.125, 0.14) * filaments * pulse;
                color += vec3(2.2, 0.09, 0.18) * pow(edge, 2.0);
                color += vec3(1.4, 1.0, 0.7) * smoothstep(0.69, 0.91, edge);
                color += vec3(1.45, 0.08, 0.08) * exp(-radius * 4.7) * pulse;
                color += vec3(1.5, 1.2, 0.8) * exp(-radius * radius * 85.0) * pulse;
                gl_FragColor = vec4(color, 1.0);
            }
        `
    });
    return new THREE.Mesh(new THREE.SphereGeometry(1.07, mobile ? 28 : 44, 24), material);
}

// Pack the concentric traces, graduated ticks and tapering arcs into a
// single indexed mesh per orbit instead of one draw call per mark.
function orbit(radius, tilt, bank, mobile) {
    const positions = [];
    const colors = [];
    const indices = [];
    const resolution = mobile ? 96 : 160;
    function strip(r, width, start, length, steps, intensity, taper = false) {
        for (let i = 0; i <= steps; i++) {
            const u = i / steps;
            const angle = start + u * length;
            const glow = intensity * (taper ? u * u : 1);
            const offset = positions.length / 3;
            for (const side of [-1, 1]) {
                const distance = r + side * width * (taper ? u : 1);
                positions.push(distance * Math.cos(angle), distance * Math.sin(angle), 0);
                colors.push(glow, glow * glow * .14, glow * .23);
            }
            if (i > 0) indices.push(offset - 2, offset - 1, offset, offset, offset - 1, offset + 1);
        }
    }

    const circle = Math.PI * 2;
    strip(radius, .007, 0, circle, resolution, .53);
    const ticks = mobile ? 60 : 96;
    for (let i = 0; i < ticks; i++) {
        const major = i % 6 === 0;
        strip(radius + .07, major ? .045 : .015, i * circle / ticks, .012, 1, major ? .9 : .42);
    }
    for (const start of [0, Math.PI]) {
        strip(radius, .04, start, 1.95, resolution / 4, 2.6, true);
        strip(radius, .095, start + .8, 1.15, resolution / 4, .45, true);
        strip(radius - .055, .009, start + 2.02, .55, 16, 1.2);
    }
    const geometry = new THREE.BufferGeometry();
    geometry.setAttribute("position", new THREE.Float32BufferAttribute(positions, 3));
    geometry.setAttribute("color", new THREE.Float32BufferAttribute(colors, 3));
    geometry.setIndex(indices);
    const material = new THREE.MeshBasicMaterial({ ...additive, side: THREE.DoubleSide, vertexColors: true });
    material.forceSinglePass = true;
    const mesh = new THREE.Mesh(geometry, material);
    const pivot = new THREE.Group();
    pivot.rotation.set(tilt, 0, bank, "ZXY");
    pivot.add(mesh);
    return pivot;
}

function pointCloud(positions, map, size, color) {
    const geometry = new THREE.BufferGeometry();
    geometry.setAttribute("position", new THREE.Float32BufferAttribute(positions, 3));
    return new THREE.Points(geometry, new THREE.PointsMaterial({ ...additive, map, size, color }));
}

function neuralShell(map, mobile) {
    const shell = new THREE.Group();
    const lattice = new THREE.IcosahedronGeometry(1.33, mobile ? 2 : 3);
    const wires = new THREE.WireframeGeometry(lattice);
    const lines = new THREE.LineSegments(wires,
        new THREE.LineBasicMaterial({ ...additive, color: 0xff5262, opacity: .52 }));
    shell.add(lines);

    // The unindexed triangles share vertices. Draw each light only once.
    const unique = new Map();
    const vertices = lattice.attributes.position;
    for (let i = 0; i < vertices.count; i++) {
        const vertex = new THREE.Vector3().fromBufferAttribute(vertices, i);
        unique.set(vertex.toArray().map(v => Math.round(v * 1000)).join(), vertex);
    }
    const nodes = Array.from(unique.values()).flatMap(vertex => vertex.toArray());
    shell.add(pointCloud(nodes, map, .14, 0xff5360), pointCloud(nodes, map, .055, 0xfff4db));
    lattice.dispose();
    return shell;
}

function controls(panel, model, refresh) {
    const field = panel.querySelector(".core-field");
    const toggle = panel.querySelector(".core-toggle");
    const hint = panel.querySelector("#core-hint");
    field.tabIndex = 0;
    field.setAttribute("aria-describedby", hint.id);
    hint.hidden = toggle.hidden = false;

    let drag;
    const resetTilt = () => { model.pitch = model.yaw = 0; };
    toggle.addEventListener("click", () => {
        model.paused = !model.paused;
        refresh();
    });
    field.addEventListener("keydown", event => {
        if (!["ArrowLeft", "ArrowRight", "Home"].includes(event.key)) return;
        event.preventDefault();
        model.angle = event.key === "Home" ? 0 :
            model.angle + (event.key === "ArrowRight" ? 1 : -1) * Math.PI / 8;
        if (model.paused) refresh();
    });
    field.addEventListener("pointerdown", event => {
        if (!event.isPrimary || event.button !== 0) return;
        field.setPointerCapture(event.pointerId);
        drag = { id: event.pointerId, x: event.clientX, angle: model.angle };
    });
    field.addEventListener("pointermove", event => {
        if (!event.isPrimary) return;
        const bounds = field.getBoundingClientRect();
        if (drag && drag.id === event.pointerId) {
            model.angle = drag.angle + (event.clientX - drag.x) * 7 / bounds.width;
            if (model.paused) refresh();
        } else if (!model.paused && event.pointerType === "mouse") {
            model.yaw = ((event.clientX - bounds.left) / bounds.width - .5) * 1.8;
            model.pitch = ((event.clientY - bounds.top) / bounds.height - .5) * .8;
        }
    });
    field.addEventListener("lostpointercapture", () => { drag = null; });
    field.addEventListener("pointerleave", resetTilt);
    return toggle;
}

export function createEnergyCore(panel, map, mobile, reduced, refresh) {
    const camera = new THREE.PerspectiveCamera(38, 1, .1, 30);
    const scene = new THREE.Scene();
    const system = new THREE.Group();
    const sphere = plasma(mobile);
    const shell = neuralShell(map, mobile);
    const rings = [
        orbit(2.21, 1.16, -.36, mobile),
        orbit(1.82, 1.04, .72, mobile),
        orbit(1.56, .39, -.74, mobile)
    ];
    system.add(sphere, shell, ...rings);
    scene.add(system);

    const dust = [];
    for (let i = 0; i < (mobile ? 100 : 240); i++) {
        const a = Math.random() * Math.PI * 2;
        const r = 1.35 + Math.random() ** 2 * 3.1;
        dust.push(Math.cos(a) * r, Math.sin(a) * r * .68, (Math.random() - .5) * 3);
    }
    const sparks = pointCloud(dust, map, mobile ? .073 : .056, 0xff555a);
    scene.add(sparks);

    // The same soft texture that lights the hero nodes makes the core's
    // halo and anamorphic flare. Neither needs a full-screen bloom pass.
    function flare(size, height, opacity, depth) {
        const sprite = new THREE.Sprite(new THREE.SpriteMaterial({
            ...additive, color: 0xff183f, map, opacity
        }));
        sprite.scale.set(size, height, 1);
        sprite.position.z = depth;
        scene.add(sprite);
        return sprite;
    }
    const halo = flare(6.6, 6.6, .84, 0);
    const beam = flare(5.8, .055, .8, 1.12);
    flare(2.1, .19, .45, 1.13);

    const model = { pitch: 0, yaw: 0, angle: 0, paused: reduced };
    const toggle = controls(panel, model, refresh);
    let elapsed = 0;
    let yaw = 0;
    let pitch = 0;

    const core = {
        dispose() {
            scene.traverse(node=>{
                node.geometry?.dispose();
                node.material?.dispose();
            });
        },
        get paused() { return model.paused; },
        set paused(value) {
            model.paused = value;
            toggle.setAttribute("aria-label", value ? "Play energy core" : "Pause energy core");
        },
        resize(aspect) {
            camera.aspect = aspect;
            camera.position.z = 8.2 * Math.max(1, 1.04 / aspect);
            camera.updateProjectionMatrix();
        },
        draw(renderer, delta) {
            elapsed += delta;
            const smoothing = 1 - Math.exp(-delta * 7);
            yaw += (model.yaw - yaw) * smoothing;
            pitch += (model.pitch - pitch) * smoothing;
            system.rotation.set(pitch, yaw + model.angle, 0);
            sphere.rotation.y = elapsed * .17;
            sphere.material.uniforms.time.value = elapsed;
            shell.rotation.set(.18 * Math.sin(elapsed * .34), -elapsed * .19, .3);
            rings.forEach((ring, i) => {
                ring.children[0].rotation.z = i * 1.45 + elapsed * (i === 1 ? -.46 : .32);
            });
            sparks.rotation.y = elapsed * .16;
            sparks.rotation.z = Math.sin(elapsed * .23) * .24;
            const pulse = Math.sin(elapsed * 1.9);
            halo.material.opacity = .8 + pulse * .15;
            beam.material.opacity = .74 + pulse * .19;
            renderer.render(scene, camera);
        }
    };
    core.paused = reduced;
    return core;
}
