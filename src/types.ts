import type { Container3D, Mesh3D } from '@pixi/3d';

/** Local position or scale in the model's Y-up coordinate system. */
export interface Vector3 {
    readonly x: number;
    readonly y: number;
    readonly z: number;
}

/** Local pose used for batch-friendly mesh descriptors. */
export interface MeshDescriptor {
    readonly position: Vector3;
    readonly scale: Vector3;
    readonly rotationY?: number;
}

/** A model root and only the resources owned by that model instance. */
export interface ProceduralModel<TParts extends object> {
    readonly root: Container3D;
    readonly parts: TParts;
    dispose(): void;
}

/** A single local mesh descriptor with a semantic material key. */
export interface PartDescriptor extends MeshDescriptor {
    readonly key: string;
    readonly color: number;
}

/** Typed mesh collections returned by factories. */
export type MeshParts = Record<string, Mesh3D | readonly Mesh3D[]>;
