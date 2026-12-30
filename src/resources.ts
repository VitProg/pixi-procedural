import {
    Container3D,
    CubeGeometry,
    CylinderGeometry,
    Material3D,
    Mesh3D,
    SphereGeometry,
} from '@pixi/3d';
import type { Geometry3D } from '@pixi/3d';
import type { ProceduralModel } from './types.js';

/** PBR options included in the material cache key. */
export interface SharedMaterialOptions {
    readonly color: number;
    readonly roughness?: number;
    readonly metallic?: number;
}

/** Geometry parameters for the shared unit cylinder. */
export interface CylinderGeometryOptions {
    readonly radius?: number;
    readonly height?: number;
    readonly radialSegments?: number;
}

/** Geometry parameters for the shared unit sphere. */
export interface SphereGeometryOptions {
    readonly radius?: number;
    readonly widthSegments?: number;
    readonly heightSegments?: number;
}

/** Application-owned geometry and material caches for procedural instances. */
export interface ModelResources {
    cube(): Geometry3D;
    sphere(options?: SphereGeometryOptions): Geometry3D;
    cylinder(options?: CylinderGeometryOptions): Geometry3D;
    material(options: SharedMaterialOptions): Material3D;
    createRoot(): Container3D;
    discardRoot(root: Container3D): void;
    createMesh(
        root: Container3D,
        geometry: Geometry3D,
        material: Material3D,
        options?: { readonly castShadow?: boolean; readonly receiveShadow?: boolean },
    ): Mesh3D;
    createModel<TParts extends object>(
        root: Container3D,
        parts: TParts,
    ): ProceduralModel<TParts>;
    dispose(): void;
}

/** Creates shared, explicitly owned resources for one application or world. */
export function createModelResources(): ModelResources {
    let cube: Geometry3D | undefined;
    const spheres = new Map<string, Geometry3D>();
    const cylinders = new Map<string, Geometry3D>();
    const materials = new Map<string, Material3D>();
    const roots = new Set<Container3D>();
    let disposed = false;

    const assertUsable = (): void => {
        if (disposed) {
            throw new Error('Model resources have been disposed.');
        }
    };

    const destroyInstance = (root: Container3D): void => {
        if (!roots.delete(root)) {
            return;
        }

        // Mesh3D.destroy({ children: true }) leaves shared geometry and material alive.
        root.destroy({ children: true, geometry: false, material: false });
    };

    return {
        cube(): Geometry3D {
            assertUsable();
            cube ??= new CubeGeometry();
            return cube;
        },

        sphere(options: SphereGeometryOptions = {}): Geometry3D {
            assertUsable();
            const radius = options.radius ?? 1;
            const widthSegments = options.widthSegments ?? 12;
            const heightSegments = options.heightSegments ?? 8;
            validatePositive(radius, 'sphere radius');
            validateSegments(widthSegments, 'sphere widthSegments', 3);
            validateSegments(heightSegments, 'sphere heightSegments', 2);
            const key = `${radius}|${widthSegments}|${heightSegments}`;
            let geometry = spheres.get(key);

            if (!geometry) {
                geometry = new SphereGeometry({ radius, widthSegments, heightSegments });
                spheres.set(key, geometry);
            }

            return geometry;
        },

        cylinder(options: CylinderGeometryOptions = {}): Geometry3D {
            assertUsable();
            const radius = options.radius ?? 0.5;
            const height = options.height ?? 1;
            const radialSegments = options.radialSegments ?? 12;
            validatePositive(radius, 'cylinder radius');
            validatePositive(height, 'cylinder height');
            validateSegments(radialSegments, 'cylinder radialSegments', 3);
            const key = `${radius}|${height}|${radialSegments}`;
            let geometry = cylinders.get(key);

            if (!geometry) {
                geometry = new CylinderGeometry({
                    radiusTop: radius,
                    radiusBottom: radius,
                    height,
                    radialSegments,
                });
                cylinders.set(key, geometry);
            }

            return geometry;
        },

        material(options): Material3D {
            assertUsable();
            validateColor(options.color);
            const roughness = options.roughness ?? 0.82;
            const metallic = options.metallic ?? 0;
            validateUnitInterval(roughness, 'roughness');
            validateUnitInterval(metallic, 'metallic');
            const key = `${options.color >>> 0}|${roughness}|${metallic}`;
            let material = materials.get(key);

            if (!material) {
                material = new Material3D({
                    baseColor: options.color,
                    roughness,
                    metallic,
                });
                materials.set(key, material);
            }

            return material;
        },

        createRoot(): Container3D {
            assertUsable();
            const root = new Container3D();
            roots.add(root);
            root.once('destroyed', () => {
                roots.delete(root);
            });
            return root;
        },

        discardRoot(root): void {
            assertUsable();
            destroyInstance(root);
        },

        createMesh(root, geometry, material, options = {}): Mesh3D {
            assertUsable();

            if (!roots.has(root)) {
                throw new Error('Mesh root is not owned by these model resources.');
            }

            const mesh = new Mesh3D({
                geometry,
                material,
                castShadow: options.castShadow ?? true,
                receiveShadow: options.receiveShadow ?? true,
            });
            root.addChild(mesh);
            return mesh;
        },

        createModel<TParts extends object>(
            root: Container3D,
            parts: TParts,
        ): ProceduralModel<TParts> {
            assertUsable();

            if (!roots.has(root)) {
                throw new Error('Model root is not owned by these model resources.');
            }

            let instanceDisposed = false;

            return {
                root,
                parts,
                dispose(): void {
                    if (instanceDisposed) {
                        return;
                    }

                    instanceDisposed = true;
                    destroyInstance(root);
                },
            };
        },

        dispose(): void {
            if (disposed) {
                return;
            }

            for (const root of [...roots]) {
                destroyInstance(root);
            }

            for (const material of materials.values()) {
                material.destroy();
            }

            for (const geometry of spheres.values()) {
                geometry.destroy();
            }

            for (const geometry of cylinders.values()) {
                geometry.destroy();
            }

            cube?.destroy();
            materials.clear();
            spheres.clear();
            cylinders.clear();
            cube = undefined;
            disposed = true;
        },
    };
}

/** Creates a mesh at a local position/scale under a resource-owned root. */
export function createPart(
    resources: ModelResources,
    root: Container3D,
    geometry: Geometry3D,
    color: number,
    position: { readonly x: number; readonly y: number; readonly z: number },
    scale: { readonly x: number; readonly y: number; readonly z: number },
    options: {
        readonly roughness?: number;
        readonly metallic?: number;
        readonly rotationY?: number;
        readonly rotationX?: number;
        readonly castShadow?: boolean;
        readonly receiveShadow?: boolean;
    } = {},
): Mesh3D {
    try {
        const mesh = resources.createMesh(
            root,
            geometry,
            resources.material({
                color,
                ...(options.roughness === undefined ? {} : { roughness: options.roughness }),
                ...(options.metallic === undefined ? {} : { metallic: options.metallic }),
            }),
            {
                ...(options.castShadow === undefined ? {} : { castShadow: options.castShadow }),
                ...(options.receiveShadow === undefined ? {} : { receiveShadow: options.receiveShadow }),
            },
        );
        mesh.position.set(position.x, position.y, position.z);
        mesh.scale.set(scale.x, scale.y, scale.z);

        if (options.rotationY !== undefined) {
            mesh.rotation.y = options.rotationY;
        }

        if (options.rotationX !== undefined) {
            mesh.rotation.x = options.rotationX;
        }

        return mesh;
    } catch (error) {
        resources.discardRoot(root);
        throw error;
    }
}

function validatePositive(value: number, name: string): void {
    if (!Number.isFinite(value) || value <= 0) {
        throw new RangeError(`${name} must be a positive finite number.`);
    }
}

function validateSegments(value: number, name: string, minimum: number): void {
    if (!Number.isSafeInteger(value) || value < minimum) {
        throw new RangeError(`${name} must be an integer of at least ${minimum}.`);
    }
}

function validateColor(value: number): void {
    if (!Number.isInteger(value) || value < 0 || value > 0xffffff) {
        throw new RangeError('Material color must be a 24-bit RGB integer.');
    }
}

function validateUnitInterval(value: number, name: string): void {
    if (!Number.isFinite(value) || value < 0 || value > 1) {
        throw new RangeError(`${name} must be between 0 and 1.`);
    }
}
