import type { Mesh3D } from '@pixi/3d';
import { createPart } from './resources.js';
import type { ModelResources } from './resources.js';
import type { ProceduralModel } from './types.js';

/** Supported vehicle body layouts. Local forward is positive X. */
export type VehicleModelKind = 'car' | 'bus';

/** Options shared by the low-poly car and bus factories. */
export interface VehicleModelOptions {
    readonly seed?: number;
    readonly scale?: number;
    readonly bodyColor?: number;
    readonly glassColor?: number;
    readonly trimColor?: number;
    readonly lampColor?: number;
}

/** Mesh collections exposed to a renderer or later batching adapter. */
export interface VehicleModelParts {
    readonly bodyPanels: readonly Mesh3D[];
    readonly windows: readonly Mesh3D[];
    readonly wheels: readonly Mesh3D[];
    readonly headlights: readonly Mesh3D[];
    readonly trim: readonly Mesh3D[];
}

interface VehiclePartLayout {
    readonly key: string;
    readonly colorRole: 'body' | 'glass' | 'trim';
    readonly position: readonly [number, number, number];
    readonly scale: readonly [number, number, number];
    readonly rotationZ?: number;
}

const CAR_LAYOUT: readonly VehiclePartLayout[] = [
    { key: 'chassis', colorRole: 'body', position: [0, 0.38, 0], scale: [1.52, 0.34, 0.82] },
    { key: 'rear-deck', colorRole: 'body', position: [-0.56, 0.5, 0], scale: [0.32, 0.22, 0.76] },
    { key: 'cabin', colorRole: 'body', position: [-0.06, 0.68, 0], scale: [0.72, 0.4, 0.66] },
    {
        key: 'windshield',
        colorRole: 'glass',
        position: [0.27, 0.7, 0],
        scale: [0.09, 0.3, 0.58],
        rotationZ: -0.28,
    },
    {
        key: 'rear-glass',
        colorRole: 'glass',
        position: [-0.4, 0.69, 0],
        scale: [0.08, 0.27, 0.56],
        rotationZ: 0.42,
    },
    { key: 'front-bumper', colorRole: 'trim', position: [0.79, 0.3, 0], scale: [0.08, 0.12, 0.84] },
    { key: 'rear-bumper', colorRole: 'trim', position: [-0.79, 0.3, 0], scale: [0.08, 0.12, 0.84] },
];

const BUS_LAYOUT: readonly VehiclePartLayout[] = [
    { key: 'lower-body', colorRole: 'body', position: [0, 0.47, 0], scale: [2.08, 0.48, 0.9] },
    { key: 'upper-body', colorRole: 'body', position: [-0.02, 0.81, 0], scale: [1.98, 0.3, 0.86] },
    {
        key: 'front-windshield',
        colorRole: 'glass',
        position: [1.03, 0.75, 0],
        scale: [0.06, 0.38, 0.72],
    },
    { key: 'rear-window', colorRole: 'glass', position: [-1.03, 0.75, 0], scale: [0.06, 0.34, 0.7] },
    { key: 'front-bumper', colorRole: 'trim', position: [1.08, 0.28, 0], scale: [0.09, 0.14, 0.92] },
    { key: 'rear-bumper', colorRole: 'trim', position: [-1.08, 0.28, 0], scale: [0.09, 0.14, 0.92] },
    ...[-0.7, -0.24, 0.22, 0.66].flatMap((localX) => [
        {
            key: `left-window-${localX}`,
            colorRole: 'glass' as const,
            position: [localX, 0.8, -0.46] as const,
            scale: [0.34, 0.28, 0.04] as const,
        },
        {
            key: `right-window-${localX}`,
            colorRole: 'glass' as const,
            position: [localX, 0.8, 0.46] as const,
            scale: [0.34, 0.28, 0.04] as const,
        },
    ]),
];

/** Creates the City-sized low-poly car layout. */
export function createCarModel(
    resources: ModelResources,
    options: VehicleModelOptions = {},
): ProceduralModel<VehicleModelParts> {
    return createVehicleModel(resources, 'car', options);
}

/** Creates the City-sized low-poly bus layout. */
export function createBusModel(
    resources: ModelResources,
    options: VehicleModelOptions = {},
): ProceduralModel<VehicleModelParts> {
    return createVehicleModel(resources, 'bus', options);
}

function createVehicleModel(
    resources: ModelResources,
    kind: VehicleModelKind,
    options: VehicleModelOptions,
): ProceduralModel<VehicleModelParts> {
    const scale = options.scale ?? (kind === 'car' ? 0.8 : 1);
    validatePositive(scale, 'vehicle scale');
    const seed = options.seed ?? 0;
    validateSeed(seed);
    const bodyColor = options.bodyColor ?? vehicleColor(seed);
    const glassColor = options.glassColor ?? 0x9ec5c8;
    const trimColor = options.trimColor ?? 0x17211f;
    const lampColor = options.lampColor ?? 0xfff0c1;
    validateColor(bodyColor, 'vehicle bodyColor');
    validateColor(glassColor, 'vehicle glassColor');
    validateColor(trimColor, 'vehicle trimColor');
    validateColor(lampColor, 'vehicle lampColor');
    const root = resources.createRoot();
    root.scale.set(scale, scale, scale);
    const bodyPanels: Mesh3D[] = [];
    const windows: Mesh3D[] = [];
    const trim: Mesh3D[] = [];

    for (const part of kind === 'car' ? CAR_LAYOUT : BUS_LAYOUT) {
        const color =
            part.colorRole === 'body'
                ? bodyColor
                : part.colorRole === 'glass'
                  ? glassColor
                  : trimColor;
        const mesh = createPart(
            resources,
            root,
            resources.cube(),
            color,
            { x: part.position[0], y: part.position[1], z: part.position[2] },
            { x: part.scale[0], y: part.scale[1], z: part.scale[2] },
            {
                ...(part.rotationZ === undefined ? {} : { rotationZ: part.rotationZ }),
                castShadow: part.colorRole === 'body',
            },
        );

        if (part.colorRole === 'body') {
            bodyPanels.push(mesh);
        } else if (part.colorRole === 'glass') {
            windows.push(mesh);
        } else {
            trim.push(mesh);
        }
    }

    const radius = kind === 'car' ? 0.2 : 0.25;
    const halfTrack = kind === 'car' ? 0.33 : 0.46;
    const axleDistance = kind === 'car' ? 0.52 : 0.76;
    const wheelThickness = kind === 'car' ? 0.12 : 0.16;
    const wheelPositions = [
        { x: axleDistance, z: -halfTrack },
        { x: axleDistance, z: halfTrack },
        { x: -axleDistance, z: -halfTrack },
        { x: -axleDistance, z: halfTrack },
    ];
    const wheels = wheelPositions.map(({ x, z }) =>
        createPart(
            resources,
            root,
            resources.cylinder({ radius: 0.5, height: 1, radialSegments: 10 }),
            trimColor,
            { x, y: radius, z },
            { x: radius * 2, y: wheelThickness, z: radius * 2 },
            { rotationX: Math.PI / 2, castShadow: false },
        ),
    );
    const frontX = kind === 'car' ? 0.78 : 1.08;
    const sideOffset = kind === 'car' ? 0.28 : 0.32;
    const headlights = [-1, 1].map((side) =>
        createPart(
            resources,
            root,
            resources.cube(),
            lampColor,
            { x: frontX, y: 0.43, z: side * sideOffset },
            { x: 0.09, y: 0.1, z: kind === 'car' ? 0.14 : 0.17 },
            { roughness: 0.4, castShadow: false },
        ),
    );

    return resources.createModel(root, { bodyPanels, windows, wheels, headlights, trim });
}

function vehicleColor(seed: number): number {
    const palette = [0x79aebe, 0x8eae93, 0xd8877f, 0xa595bd, 0x9ca5a5] as const;
    return palette[hashSeed(seed) % palette.length] ?? palette[0];
}

function hashSeed(seed: number): number {
    let hash = Math.trunc(seed) >>> 0;
    hash ^= hash >>> 16;
    hash = Math.imul(hash, 0x045d9f3b);
    hash ^= hash >>> 16;
    return hash >>> 0;
}

function validatePositive(value: number, name: string): void {
    if (!Number.isFinite(value) || value <= 0) {
        throw new RangeError(`${name} must be a positive finite number.`);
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
