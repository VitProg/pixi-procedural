# Pixi Procedural

Small procedural 3D model factories for PixiJS 8 and `@pixi/3d`. The library is independent of ECS and returns plain `Container3D` roots with typed references to useful model parts.

The package is private while its npm name is under review. It is not published.

## Compatibility

- `pixi.js` 8.24.x
- `@pixi/3d` 0.2.x
- TypeScript 6 or later

Pixi packages are peers so the application can share its existing Pixi runtime. The development setup pins Pixi 8.24.0 and `@pixi/3d` 0.2.1.

## Create and own resources

```ts
import { createModelResources, createTreeModel } from 'pixi-procedural';

const resources = createModelResources();
const tree = createTreeModel(resources, { seed: 23, scale: 1.1 });
view.root.addChild(tree.root);

// Remove this model while keeping cached geometry and materials available.
tree.dispose();

// At application shutdown, dispose any remaining instances and shared caches.
resources.dispose();
```

Create one `ModelResources` per application or scene owner and reuse it across instances. Each instance has its own root and meshes. Geometries and materials are shared and cached by shape parameters or the complete material key `(color, roughness, metallic)`. `instance.dispose()` destroys its root and mesh nodes with geometry and material destruction disabled. `resources.dispose()` first destroys every remaining instance, then releases shared materials and geometries. Both calls are idempotent.

Model roots are local-space `Container3D` objects. Positive Y is up and static props rest at `y = 0`. Vehicle forward is positive X and vehicle width runs along Z. Factories do not create an application, a scene, simulation state, or per-frame updates.

## Model factories

| Factory | Returned parts |
| --- | --- |
| `createTreeModel` | trunk and crown meshes |
| `createBuildingModel` | plinth, body, roof, individual windows, window descriptors |
| `createBenchModel` | seat, legs and braces |
| `createStreetlightModel` | pole, arm and lamp housing |
| `createStopShelterModel` | platform, roof, posts, glass panels and bench |
| `createCarModel` | body panels, windows, wheels, headlights and trim |
| `createBusModel` | body panels, windows, wheels, headlights and trim |

Factories accept validated dimensions and colors. A seed selects stable palette variants. `createBuildingModel({ windows: 'descriptors' })` skips individual window meshes and returns local `windowDescriptors` for an application-owned batch. `windows: 'none'` omits window meshes while retaining descriptors. `windows: 'meshes'` is the default.

The parts arrays and descriptors make it possible for a later renderer adapter to batch windows or other repeated geometry. The package itself does not own a batch, ECS entity, or world transform.

## Gallery and checks

```sh
pnpm install --frozen-lockfile
pnpm run gallery
pnpm run typecheck
pnpm run build
pnpm run test
pnpm run gallery:build
```

The headless tests cover deterministic options, shared cache behavior, returned part groups and instance/resource ownership. They do not measure rendered appearance or GPU performance. The browser gallery shows all seven factories.
