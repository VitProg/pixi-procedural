import type { Mesh3D } from '@pixi/3d';
import { createPart } from './resources.js';
import type { ModelResources } from './resources.js';
import type { MeshDescriptor, ProceduralModel } from './types.js';

const DEFAULT_PALETTE = {
    trunk: [0x9b6244, 0x805a46, 0xb0754d],
    foliage: [0x577a55, 0x718b54, 0x4d7864, 0x81945a],
    wall: [0xd9cdb2, 0xc98d78, 0x9eafb1, 0xd5b87f],
    roof: [0x333e3c, 0x5c554b, 0x41494b],
    bench: [0x866348, 0xa07850, 0x6e5d4c],
    metal: [0x343d3d, 0x4a5351],
    glass: [0x9cc7c9, 0x87b5ba],
} as const;

/** Options for a small low-poly tree. */
export interface TreeModelOptions {
    readonly seed?: number;
    readonly scale?: number;
    readonly trunkColor?: number;
    readonly foliageColor?: number;
    readonly accentColor?: number;
}

/** Tree parts exposed for later animation or batching. */
export interface TreeModelParts {
    readonly trunk: Mesh3D;
    readonly crowns: readonly Mesh3D[];
}

/** Options for a procedural low-rise building. */
export interface BuildingModelOptions {
    readonly seed?: number;
    readonly width?: number;
    readonly depth?: number;
    readonly floors?: number;
    readonly floorHeight?: number;
    readonly wallColor?: number;
    readonly roofColor?: number;
    readonly frameColor?: number;
    readonly windowColor?: number;
    readonly windows?: 'meshes' | 'descriptors' | 'none';
}

/** Building meshes and batch-friendly local window descriptors. */
export interface BuildingModelParts {
    readonly plinth: Mesh3D;
    readonly body: Mesh3D;
    readonly roof: Mesh3D;
    readonly windows: readonly Mesh3D[];
    readonly windowDescriptors: readonly WindowDescriptor[];
}

/** One local window transform for caller-owned batching. */
export interface WindowDescriptor extends MeshDescriptor {
    readonly key: string;
    readonly color: number;
    readonly face: 'front' | 'back' | 'left' | 'right';
    readonly row: number;
    readonly column: number;
}

/** Options for a simple backless bench. */
export interface BenchModelOptions {
    readonly seed?: number;
    readonly width?: number;
    readonly depth?: number;
    readonly seatHeight?: number;
    readonly woodColor?: number;
    readonly frameColor?: number;
}

/** Meshes composing a bench. */
export interface BenchModelParts {
    readonly seat: Mesh3D;
    readonly legs: readonly Mesh3D[];
    readonly braces: readonly Mesh3D[];
}

/** Options for a single-arm streetlight. */
export interface StreetlightModelOptions {
    readonly seed?: number;
    readonly height?: number;
    readonly armLength?: number;
    readonly poleColor?: number;
    readonly lampColor?: number;
}

/** Meshes composing a streetlight. */
export interface StreetlightModelParts {
    readonly pole: Mesh3D;
    readonly arm: Mesh3D;
    readonly lamp: Mesh3D;
}

/** Options for a small open-sided stop shelter. */
export interface StopShelterModelOptions {
    readonly seed?: number;
    readonly length?: number;
    readonly depth?: number;
    readonly roofHeight?: number;
    readonly frameColor?: number;
    readonly roofColor?: number;
    readonly glassColor?: number;
    readonly benchColor?: number;
}

/** Shelter platform, frame, roof, glazing and bench meshes. */
export interface StopShelterModelParts {
    readonly platform: Mesh3D;
    readonly roof: Mesh3D;
    readonly posts: readonly Mesh3D[];
    readonly glassPanels: readonly Mesh3D[];
    readonly bench: Mesh3D;
}

/** Creates a low-poly tree with a trunk and two shared-geometry crowns. */
export function createTreeModel(
    resources: ModelResources,
    options: TreeModelOptions = {},
): ProceduralModel<TreeModelParts> {
    const scale = options.scale ?? 1;
    validatePositive(scale, 'tree scale');
    const seed = options.seed ?? 0;
    validateSeed(seed);
    const trunkColor = options.trunkColor ?? paletteColor(DEFAULT_PALETTE.trunk, seed, 0);
    const foliageColor = options.foliageColor ?? paletteColor(DEFAULT_PALETTE.foliage, seed, 1);
    const accentColor = options.accentColor ?? paletteColor(DEFAULT_PALETTE.foliage, seed, 2);
    validateColor(trunkColor, 'tree trunkColor');
    validateColor(foliageColor, 'tree foliageColor');
    validateColor(accentColor, 'tree accentColor');
    const root = resources.createRoot();
    const trunk = createPart(
        resources,
        root,
        resources.cube(),
        trunkColor,
        { x: 0, y: 0.68 * scale, z: 0 },
        { x: 0.22 * scale, y: 1.36 * scale, z: 0.22 * scale },
    );
    const crowns = [
        createPart(
            resources,
            root,
            resources.sphere({ widthSegments: 10, heightSegments: 7 }),
            foliageColor,
            { x: 0, y: 1.72 * scale, z: 0 },
            { x: 0.78 * scale, y: 0.92 * scale, z: 0.78 * scale },
        ),
        createPart(
            resources,
            root,
            resources.sphere({ widthSegments: 10, heightSegments: 7 }),
            accentColor,
            { x: 0.2 * scale, y: 1.94 * scale, z: -0.08 * scale },
            { x: 0.43 * scale, y: 0.55 * scale, z: 0.43 * scale },
        ),
    ];

    return resources.createModel(root, { trunk, crowns });
}

/** Creates a compact building and optional individual window meshes. */
export function createBuildingModel(
    resources: ModelResources,
    options: BuildingModelOptions = {},
): ProceduralModel<BuildingModelParts> {
    const width = options.width ?? 3.2;
    const depth = options.depth ?? 2.7;
    const floors = options.floors ?? 2;
    const floorHeight = options.floorHeight ?? 0.78;
    validatePositive(width, 'building width');
    validatePositive(depth, 'building depth');
    validateIntegerAtLeast(floors, 'building floors', 1);
    validatePositive(floorHeight, 'building floorHeight');

    const seed = options.seed ?? 0;
    validateSeed(seed);
    const wallColor = options.wallColor ?? paletteColor(DEFAULT_PALETTE.wall, seed, 0);
    const roofColor = options.roofColor ?? paletteColor(DEFAULT_PALETTE.roof, seed, 1);
    const frameColor = options.frameColor ?? 0xdad7c8;
    const windowColor = options.windowColor ?? DEFAULT_PALETTE.glass[seedIndex(seed, 0, DEFAULT_PALETTE.glass.length)]!;
    validateColor(wallColor, 'building wallColor');
    validateColor(roofColor, 'building roofColor');
    validateColor(frameColor, 'building frameColor');
    validateColor(windowColor, 'building windowColor');
    const windowMode = options.windows ?? 'meshes';
    const height = floors * floorHeight;
    const root = resources.createRoot();
    const plinth = createPart(
        resources,
        root,
        resources.cube(),
        frameColor,
        { x: 0, y: 0.15, z: 0 },
        { x: width + 0.14, y: 0.3, z: depth + 0.14 },
    );
    const body = createPart(
        resources,
        root,
        resources.cube(),
        wallColor,
        { x: 0, y: 0.3 + height / 2, z: 0 },
        { x: width, y: height, z: depth },
    );
    const roof = createPart(
        resources,
        root,
        resources.cube(),
        roofColor,
        { x: 0, y: height + 0.34, z: 0 },
        { x: width + 0.08, y: 0.08, z: depth + 0.08 },
    );
    const windowDescriptors = createWindowDescriptors(width, depth, floors, floorHeight, windowColor);
    const windows = windowMode === 'meshes'
        ? windowDescriptors.map((descriptor) =>
              createPart(
                  resources,
                  root,
                  resources.cube(),
                  descriptor.color,
                  descriptor.position,
                  descriptor.scale,
                  { castShadow: false, receiveShadow: false },
              ),
          )
        : [];

    return resources.createModel(root, {
        plinth,
        body,
        roof,
        windows,
        windowDescriptors,
    });
}

/** Creates a reusable bench from a seat slab, four legs and two braces. */
export function createBenchModel(
    resources: ModelResources,
    options: BenchModelOptions = {},
): ProceduralModel<BenchModelParts> {
    const width = options.width ?? 1.45;
    const depth = options.depth ?? 0.42;
    const seatHeight = options.seatHeight ?? 0.48;
    validatePositive(width, 'bench width');
    validatePositive(depth, 'bench depth');
    validatePositive(seatHeight, 'bench seatHeight');
    const seed = options.seed ?? 0;
    validateSeed(seed);
    const woodColor = options.woodColor ?? paletteColor(DEFAULT_PALETTE.bench, seed, 0);
    const frameColor = options.frameColor ?? paletteColor(DEFAULT_PALETTE.metal, seed, 1);
    validateColor(woodColor, 'bench woodColor');
    validateColor(frameColor, 'bench frameColor');
    const root = resources.createRoot();
    const seat = createPart(
        resources,
        root,
        resources.cube(),
        woodColor,
        { x: 0, y: seatHeight, z: 0 },
        { x: width, y: 0.12, z: depth },
    );
    const legX = width * 0.38;
    const legZ = depth * 0.32;
    const legs = [
        { x: -legX, z: -legZ },
        { x: -legX, z: legZ },
        { x: legX, z: -legZ },
        { x: legX, z: legZ },
    ].map(({ x, z }) =>
        createPart(
            resources,
            root,
            resources.cube(),
            frameColor,
            { x, y: seatHeight / 2, z },
            { x: 0.08, y: seatHeight, z: 0.08 },
        ),
    );
    const braces = [-1, 1].map((side) =>
        createPart(
            resources,
            root,
            resources.cube(),
            woodColor,
            { x: 0, y: seatHeight - 0.03, z: side * depth * 0.24 },
            { x: width * 0.78, y: 0.06, z: 0.09 },
        ),
    );

    return resources.createModel(root, { seat, legs, braces });
}

/** Creates a pole, short horizontal arm and lamp housing. */
export function createStreetlightModel(
    resources: ModelResources,
    options: StreetlightModelOptions = {},
): ProceduralModel<StreetlightModelParts> {
    const height = options.height ?? 2.44;
    const armLength = options.armLength ?? 0.64;
    validatePositive(height, 'streetlight height');
    validatePositive(armLength, 'streetlight armLength');
    const seed = options.seed ?? 0;
    validateSeed(seed);
    const poleColor = options.poleColor ?? paletteColor(DEFAULT_PALETTE.metal, seed, 0);
    const lampColor = options.lampColor ?? 0xf3d798;
    validateColor(poleColor, 'streetlight poleColor');
    validateColor(lampColor, 'streetlight lampColor');
    const root = resources.createRoot();
    const pole = createPart(
        resources,
        root,
        resources.cylinder({ radius: 0.5, height: 1, radialSegments: 10 }),
        poleColor,
        { x: 0, y: height / 2, z: 0 },
        { x: 0.08, y: height, z: 0.08 },
    );
    const arm = createPart(
        resources,
        root,
        resources.cube(),
        poleColor,
        { x: armLength * 0.42, y: height - 0.1, z: 0 },
        { x: armLength, y: 0.07, z: 0.07 },
    );
    const lamp = createPart(
        resources,
        root,
        resources.cube(),
        lampColor,
        { x: armLength * 0.84, y: height - 0.22, z: 0 },
        { x: 0.22, y: 0.15, z: 0.2 },
        { roughness: 0.42 },
    );

    return resources.createModel(root, { pole, arm, lamp });
}

/** Creates an open-sided stop shelter with a standing platform and bench. */
export function createStopShelterModel(
    resources: ModelResources,
    options: StopShelterModelOptions = {},
): ProceduralModel<StopShelterModelParts> {
    const length = options.length ?? 1.58;
    const depth = options.depth ?? 0.84;
    const roofHeight = options.roofHeight ?? 2.18;
    validatePositive(length, 'shelter length');
    validatePositive(depth, 'shelter depth');
    validatePositive(roofHeight, 'shelter roofHeight');
    const seed = options.seed ?? 0;
    validateSeed(seed);
    const frameColor = options.frameColor ?? paletteColor(DEFAULT_PALETTE.metal, seed, 2);
    const roofColor = options.roofColor ?? 0xdad7c8;
    const glassColor = options.glassColor ?? DEFAULT_PALETTE.glass[seedIndex(seed, 1, DEFAULT_PALETTE.glass.length)]!;
    const benchColor = options.benchColor ?? paletteColor(DEFAULT_PALETTE.bench, seed, 2);
    validateColor(frameColor, 'shelter frameColor');
    validateColor(roofColor, 'shelter roofColor');
    validateColor(glassColor, 'shelter glassColor');
    validateColor(benchColor, 'shelter benchColor');
    const root = resources.createRoot();
    const platform = createPart(
        resources,
        root,
        resources.cube(),
        0x9b9e8e,
        { x: 0, y: 0.08, z: 0 },
        { x: length + 0.12, y: 0.16, z: depth + 0.12 },
    );
    const roof = createPart(
        resources,
        root,
        resources.cube(),
        roofColor,
        { x: 0, y: roofHeight, z: 0 },
        { x: length + 0.18, y: 0.12, z: depth + 0.18 },
    );
    const postX = length * 0.43;
    const postZ = depth * 0.42;
    const posts = [
        { x: -postX, z: -postZ },
        { x: -postX, z: postZ },
        { x: postX, z: -postZ },
        { x: postX, z: postZ },
    ].map(({ x, z }) =>
        createPart(
            resources,
            root,
            resources.cylinder({ radius: 0.5, height: 1, radialSegments: 8 }),
            frameColor,
            { x, y: roofHeight / 2, z },
            { x: 0.045, y: roofHeight, z: 0.045 },
        ),
    );
    const glassPanels = [-1, 1].map((side) =>
        createPart(
            resources,
            root,
            resources.cube(),
            glassColor,
            { x: 0, y: roofHeight * 0.53, z: side * postZ },
            { x: length * 0.76, y: roofHeight * 0.68, z: 0.035 },
            { roughness: 0.22, castShadow: false },
        ),
    );
    const bench = createPart(
        resources,
        root,
        resources.cube(),
        benchColor,
        { x: 0, y: 0.53, z: -depth * 0.24 },
        { x: length * 0.68, y: 0.12, z: 0.3 },
    );

    return resources.createModel(root, { platform, roof, posts, glassPanels, bench });
}

/** Returns deterministic box descriptors for building windows. */
function createWindowDescriptors(
    width: number,
    depth: number,
    floors: number,
    floorHeight: number,
    color: number,
): WindowDescriptor[] {
    const descriptors: WindowDescriptor[] = [];
    const rows = Math.max(1, floors);
    const columns = Math.max(1, Math.min(3, Math.floor(width / 0.78)));
    const windowHeight = Math.min(0.4, floorHeight * 0.48);
    const windowWidth = Math.min(0.3, width / (columns + 1) * 0.58);

    for (let row = 0; row < rows; row += 1) {
        const y = 0.3 + row * floorHeight + Math.min(0.34, floorHeight * 0.45);

        for (let column = 0; column < columns; column += 1) {
            const x = -width / 2 + ((column + 1) * width) / (columns + 1);
            const z = -depth / 2 + ((column + 1) * depth) / (columns + 1);
            descriptors.push(
                {
                    key: `front-${row}-${column}`,
                    face: 'front',
                    row,
                    column,
                    color,
                    position: { x, y, z: depth / 2 + 0.035 },
                    scale: { x: windowWidth, y: windowHeight, z: 0.07 },
                },
                {
                    key: `back-${row}-${column}`,
                    face: 'back',
                    row,
                    column,
                    color,
                    position: { x, y, z: -depth / 2 - 0.035 },
                    scale: { x: windowWidth, y: windowHeight, z: 0.07 },
                },
                {
                    key: `right-${row}-${column}`,
                    face: 'right',
                    row,
                    column,
                    color,
                    position: { x: width / 2 + 0.035, y, z },
                    scale: { x: 0.07, y: windowHeight, z: windowWidth },
                },
                {
                    key: `left-${row}-${column}`,
                    face: 'left',
                    row,
                    column,
                    color,
                    position: { x: -width / 2 - 0.035, y, z },
                    scale: { x: 0.07, y: windowHeight, z: windowWidth },
                },
            );
        }
    }

    return descriptors;
}

function paletteColor(palette: readonly number[], seed: number, salt: number): number {
    return palette[seedIndex(seed, salt, palette.length)] ?? palette[0] ?? 0xffffff;
}

function seedIndex(seed: number, salt: number, paletteLength: number): number {
    let value = (Math.trunc(seed) ^ Math.imul(salt + 1, 0x9e3779b1)) >>> 0;
    value ^= value >>> 16;
    value = Math.imul(value, 0x7feb352d);
    value ^= value >>> 15;
    return (value >>> 0) % paletteLength;
}

function validatePositive(value: number, name: string): void {
    if (!Number.isFinite(value) || value <= 0) {
        throw new RangeError(`${name} must be a positive finite number.`);
    }
}

function validateIntegerAtLeast(value: number, name: string, minimum: number): void {
    if (!Number.isSafeInteger(value) || value < minimum) {
        throw new RangeError(`${name} must be an integer of at least ${minimum}.`);
    }
}

function validateSeed(seed: number): void {
    if (!Number.isSafeInteger(seed)) {
        throw new RangeError('seed must be a safe integer.');
    }
}

function validateColor(color: number, name: string): void {
    if (!Number.isInteger(color) || color < 0 || color > 0xffffff) {
        throw new RangeError(`${name} must be a 24-bit RGB integer.`);
    }
}
