import * as THREE from 'three'

/**
 * Draws the walls from a saved picture of their lighting.
 *
 * The walls fill most of the screen when a work is open, and as a lit MeshStandardMaterial every
 * one of those pixels ran the full PBR, light and environment-map shading. The light changes slowly
 * across a wall, so each wall is rendered with the real lit material into a small texture and then
 * drawn unlit from it. Tone mapping and fog still happen on screen, as before. Measured in
 * docs/week11-frame-rate.md.
 *
 * The walls have a faint sheen that depends on where the visitor stands, so a picture is taken
 * from the visitor's eye and taken again once they have moved. Standing still costs nothing, and
 * a new picture is 32k pixels against about a million on a phone's screen.
 */

// About 7 cm per texel. Half-float, so the dark walls do not band.
const TEX_W = 256
const TEX_H = 128
/** How far the visitor moves before a wall's picture is taken again, in metres. */
const MOVE_M = 0.02
// Only the wall being rendered and the lights are on this layer, and only while it is rendered.
const BAKE_LAYER = 1

export interface WallBake {
  /** The theme changed the walls or the lights: take every picture again. */
  invalidate: () => void
  /** Call before each render. `steady` is false while the lights are changing (the opening reveal). */
  update: (steady: boolean) => void
}

type Wall = THREE.Mesh<THREE.PlaneGeometry, THREE.Material>

export function createWallBake(
  renderer: THREE.WebGLRenderer,
  scene: THREE.Scene,
  viewer: THREE.Camera,
  walls: Wall[],
  lit: THREE.MeshStandardMaterial,
): WallBake {
  // Without float render targets the walls simply stay lit.
  const supported =
    renderer.extensions.has('EXT_color_buffer_float') || renderer.extensions.has('EXT_color_buffer_half_float')
  if (!supported) return { invalidate: () => {}, update: () => {} }

  const baked = walls.map((wall) => {
    const target = new THREE.WebGLRenderTarget(TEX_W, TEX_H, { type: THREE.HalfFloatType, depthBuffer: false })
    return {
      wall,
      target,
      material: new THREE.MeshBasicMaterial({ map: target.texture }),
      eye: new THREE.Vector3(),
      stale: true,
    }
  })
  const invalidate = () => baked.forEach((b) => (b.stale = true))
  // A lost context takes the saved pictures with it.
  renderer.domElement.addEventListener('webglcontextrestored', invalidate)

  const bakeCamera = new THREE.PerspectiveCamera()
  bakeCamera.layers.set(BAKE_LAYER)
  const eye = new THREE.Vector3()
  const local = new THREE.Vector3()
  const frustum = new THREE.Frustum()
  const viewProjection = new THREE.Matrix4()

  /** Stand the camera at the eye, square to the wall, with a frustum whose edges are the wall's edges. */
  function aimAt(wall: Wall) {
    const { width, height } = wall.geometry.parameters
    wall.worldToLocal(local.copy(eye))
    const distance = Math.max(local.z, 0.1)
    const near = distance / 2
    bakeCamera.projectionMatrix.makePerspective(
      (-width / 2 - local.x) / 2,
      (width / 2 - local.x) / 2,
      (height / 2 - local.y) / 2,
      (-height / 2 - local.y) / 2,
      near,
      distance * 2,
    )
    bakeCamera.projectionMatrixInverse.copy(bakeCamera.projectionMatrix).invert()
    // A plane faces its own +Z and a camera looks along its -Z, so the same turn faces the wall.
    bakeCamera.quaternion.copy(wall.quaternion)
    bakeCamera.position.copy(wall.localToWorld(local.setZ(distance)))
  }

  function bake(due: typeof baked) {
    const before = {
      target: renderer.getRenderTarget(),
      xr: renderer.xr.enabled,
      fog: scene.fog,
      background: scene.background,
    }
    const lights: THREE.Object3D[] = []
    scene.traverse((o) => {
      if ((o as THREE.Light).isLight) lights.push(o)
    })
    renderer.xr.enabled = false
    scene.fog = null
    scene.background = null
    for (const light of lights) light.layers.enable(BAKE_LAYER)
    try {
      for (const b of due) {
        aimAt(b.wall)
        b.wall.material = lit
        b.wall.layers.enable(BAKE_LAYER)
        renderer.setRenderTarget(b.target)
        renderer.render(scene, bakeCamera)
        b.wall.layers.disable(BAKE_LAYER)
        b.eye.copy(eye)
        b.stale = false
      }
    } finally {
      for (const light of lights) light.layers.disable(BAKE_LAYER)
      renderer.setRenderTarget(before.target)
      renderer.xr.enabled = before.xr
      scene.fog = before.fog
      scene.background = before.background
    }
  }

  return {
    invalidate,
    update(steady) {
      if (steady) {
        viewer.updateMatrixWorld()
        eye.setFromMatrixPosition(viewer.matrixWorld)
        viewProjection.multiplyMatrices(viewer.projectionMatrix, viewer.matrixWorldInverse)
        frustum.setFromProjectionMatrix(viewProjection)
        // A wall out of view waits until it is seen. In a headset each eye has its own view, so
        // no wall waits.
        const due = baked.filter(
          (b) =>
            (b.stale || b.eye.distanceTo(eye) > MOVE_M) &&
            (renderer.xr.isPresenting || frustum.intersectsObject(b.wall)),
        )
        if (due.length) bake(due)
      }
      for (const b of baked) b.wall.material = steady ? b.material : lit
    },
  }
}
