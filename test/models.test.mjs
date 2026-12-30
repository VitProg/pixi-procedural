import assert from 'node:assert/strict';
import test from 'node:test';
import {
    createBenchModel,
    createBuildingModel,
    createBusModel,
    createCarModel,
    createModelResources,
    createStopShelterModel,
    createStreetlightModel,
    createTreeModel,
} from '../dist/index.js';

test('resource caches reuse equal shapes and separate different material parameters', () => {
    const resources = createModelResources();
    assert.strictEqual(resources.cube(), resources.cube());
    assert.strictEqual(resources.sphere({ widthSegments: 10 }), resources.sphere({ widthSegments: 10 }));
    assert.notStrictEqual(resources.sphere({ widthSegments: 10 }), resources.sphere({ widthSegments: 12 }));
    assert.strictEqual(
        resources.material({ color: 0xabcdef, roughness: 0.4, metallic: 0.1 }),
        resources.material({ color: 0xabcdef, roughness: 0.4, metallic: 0.1 }),
    );
    assert.notStrictEqual(
        resources.material({ color: 0xabcdef, roughness: 0.4, metallic: 0.1 }),
        resources.material({ color: 0xabcdef, roughness: 0.6, metallic: 0.1 }),
    );
    resources.dispose();
});

test('factories expose useful typed parts and deterministic batch window descriptors', () => {
    const resources = createModelResources();
    const tree = createTreeModel(resources, { seed: 23 });
    const treeAgain = createTreeModel(resources, { seed: 23 });
    const otherTree = createTreeModel(resources, { seed: 24 });
    const building = createBuildingModel(resources, {
        seed: 17,
        floors: 3,
        windows: 'descriptors',
    });
    const buildingAgain = createBuildingModel(resources, {
        seed: 17,
        floors: 3,
        windows: 'descriptors',
    });
    const bench = createBenchModel(resources);
    const streetlight = createStreetlightModel(resources);
    const shelter = createStopShelterModel(resources);
    const car = createCarModel(resources, { seed: 9 });
    const bus = createBusModel(resources, { seed: 9 });

    assert.equal(tree.parts.crowns.length, 2);
    assert.deepEqual(
        tree.parts.crowns.map((mesh) => [mesh.position.x, mesh.position.y, mesh.position.z]),
        treeAgain.parts.crowns.map((mesh) => [mesh.position.x, mesh.position.y, mesh.position.z]),
    );
    assert.notEqual(tree.parts.crowns[0].material, otherTree.parts.crowns[0].material);
    assert.equal(building.parts.windows.length, 0);
    assert.ok(building.parts.windowDescriptors.length > 0);
    assert.deepEqual(building.parts.windowDescriptors, buildingAgain.parts.windowDescriptors);
    assert.equal(bench.parts.legs.length, 4);
    assert.equal(streetlight.parts.pole.position.y, 1.22);
    assert.equal(shelter.parts.posts.length, 4);
    assert.equal(car.parts.wheels.length, 4);
    assert.equal(bus.parts.wheels.length, 4);
    assert.ok(bus.parts.windows.length > car.parts.windows.length);

    resources.dispose();
});

test('disposing one model leaves shared materials and geometry usable by other models', () => {
    const resources = createModelResources();
    const first = createTreeModel(resources, { seed: 7 });
    const second = createTreeModel(resources, { seed: 7 });
    const sharedGeometry = resources.cube();
    const sharedMaterial = first.parts.trunk.material;
    const secondTrunk = second.parts.trunk;

    first.dispose();
    first.dispose();

    assert.equal(first.root.parent, null);
    assert.equal(first.root.children.length, 0);
    assert.strictEqual(secondTrunk.geometry, sharedGeometry);
    assert.strictEqual(secondTrunk.material, sharedMaterial);
    assert.strictEqual(resources.cube(), sharedGeometry);

    resources.dispose();
    resources.dispose();
    assert.equal(second.root.parent, null);
    assert.equal(second.root.children.length, 0);
    assert.throws(() => resources.cube(), /disposed/);
});

test('invalid input is rejected without changing later resource use', () => {
    const resources = createModelResources();
    assert.throws(() => createBuildingModel(resources, { width: Number.NaN }), /positive finite/);
    assert.throws(() => createTreeModel(resources, { scale: -1 }), /positive finite/);
    assert.doesNotThrow(() => createBenchModel(resources));
    resources.dispose();
});


test('external view destruction releases resource ownership without destroying shared assets', () => {
    const resources = createModelResources();
    const tree = createTreeModel(resources);
    const cube = resources.cube();
    const originalGeometryDestroy = cube.destroy.bind(cube);
    let geometryDestroyCalls = 0;
    cube.destroy = (...args) => {
        geometryDestroyCalls += 1;
        originalGeometryDestroy(...args);
    };
    const originalDestroy = tree.root.destroy.bind(tree.root);
    let destroyCalls = 0;
    tree.root.destroy = (options) => {
        destroyCalls += 1;
        originalDestroy(options);
    };

    tree.root.destroy({ children: true, geometry: false, material: false });
    assert.equal(geometryDestroyCalls, 0);
    resources.dispose();
    assert.equal(geometryDestroyCalls, 1);
    assert.equal(destroyCalls, 1);
});
