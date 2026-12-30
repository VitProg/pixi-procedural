import {
    Container3D,
    DirectionalLight,
    View3D,
} from '@pixi/3d';
import { Application } from 'pixi.js';
import './style.css';
import {
    createBenchModel,
    createBuildingModel,
    createBusModel,
    createCarModel,
    createModelResources,
    createStopShelterModel,
    createStreetlightModel,
    createTreeModel,
} from '../src/index';

const host = document.querySelector<HTMLElement>('#gallery');

if (!host) {
    throw new Error('Gallery host element was not found.');
}

const app = new Application();
await app.init({
    preference: 'webgpu',
    background: '#aabac2',
    antialias: true,
    resolution: Math.min(globalThis.devicePixelRatio || 1, 2),
    autoDensity: true,
    resizeTo: host,
});
host.appendChild(app.canvas);

const view = new View3D({
    autoResize: true,
    environment: { skyColor: 0xd7e3d8, groundColor: 0x728173 },
});
app.stage.addChild(view);
const light = new DirectionalLight({ intensity: 2.4, castShadow: true });
light.position.set(-5, 9, 7);
light.lookAt({ x: 0, y: 0, z: 0 });
view.root.addChild(light);

const resources = createModelResources();
const instances: Array<{ root: Container3D; dispose(): void }> = [];
const models = [
    { x: -5.2, z: -2.2, model: createTreeModel(resources, { seed: 8, scale: 1.15 }) },
    { x: -2.2, z: -2.2, model: createBuildingModel(resources, { seed: 23, floors: 3 }) },
    { x: 1.5, z: -2.2, model: createBenchModel(resources, { seed: 41 }) },
    { x: 4.7, z: -2.2, model: createStreetlightModel(resources) },
    { x: -3.2, z: 2, model: createStopShelterModel(resources) },
    { x: 0.6, z: 2, model: createCarModel(resources, { seed: 19 }) },
    { x: 4, z: 2, model: createBusModel(resources, { seed: 4 }) },
];

for (const entry of models) {
    entry.model.root.position.set(entry.x, 0, entry.z);
    view.root.addChild(entry.model.root);
    instances.push(entry.model);
}

const floor = resources.createRoot();
const floorMesh = resources.createMesh(
    floor,
    resources.cube(),
    resources.material({ color: 0x758578, roughness: 0.9 }),
    { castShadow: false, receiveShadow: false },
);
floorMesh.position.set(0, -0.22, 0);
floorMesh.scale.set(15, 0.35, 8);
view.root.addChild(floor);
view.camera.position.set(0, 7.5, 13);
view.camera.lookAt({ x: 0, y: 0, z: 0 });

const canvas = app.canvas;
let lastPointer: { x: number; y: number } | undefined;
canvas.style.touchAction = 'none';
canvas.addEventListener('pointerdown', (event) => {
    lastPointer = { x: event.clientX, y: event.clientY };
    canvas.setPointerCapture(event.pointerId);
});
canvas.addEventListener('pointermove', (event) => {
    if (!lastPointer) {
        return;
    }
    const dx = event.clientX - lastPointer.x;
    const dy = event.clientY - lastPointer.y;
    lastPointer = { x: event.clientX, y: event.clientY };
    view.camera.position.x -= dx * 0.025;
    view.camera.position.y = Math.max(3, Math.min(12, view.camera.position.y + dy * 0.025));
    view.camera.lookAt({ x: 0, y: 0, z: 0 });
});
canvas.addEventListener('pointerup', () => {
    lastPointer = undefined;
});
canvas.addEventListener('pointercancel', () => {
    lastPointer = undefined;
});
canvas.addEventListener('wheel', (event) => {
    view.camera.position.z = Math.max(7, Math.min(24, view.camera.position.z + event.deltaY * 0.008));
    view.camera.lookAt({ x: 0, y: 0, z: 0 });
    event.preventDefault();
}, { passive: false });

if (import.meta.hot) {
    import.meta.hot.dispose(() => {
        for (const instance of instances) {
            instance.dispose();
        }
        resources.dispose();
        app.destroy(true, { children: true });
    });
}
