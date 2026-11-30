import * as THREE from 'three'

/**
 * Read-only probe for `npm run walk` (scripts/walk.mjs). Loaded only when the page is opened with
 * `?walk`, so it works on the built gallery and normal visitors never download it. It changes
 * nothing: it reports what is on the wall art meshes and where they are on screen.
 */

interface Art {
  mesh: THREE.Mesh<THREE.PlaneGeometry, THREE.MeshBasicMaterial>
  no: number
}

export function installWalkProbe(renderer: THREE.WebGLRenderer, scene: THREE.Scene, camera: THREE.PerspectiveCamera): void {
  const frustum = new THREE.Frustum()
  const projScreen = new THREE.Matrix4()
  const sphere = new THREE.Sphere()
  const camPos = new THREE.Vector3()

  function arts(): Art[] {
    const out: Art[] = []
    scene.traverse((o) => {
      const mesh = o as Art['mesh']
      const config = o.userData.config as { no?: number } | undefined
      if (mesh.isMesh && o.userData.artwork && !o.userData.frame && config?.no !== undefined && mesh.material.isMeshBasicMaterial) {
        out.push({ mesh, no: config.no })
      }
    })
    return out
  }

  function updateCamera() {
    camera.updateMatrixWorld()
    camera.getWorldPosition(camPos)
    frustum.setFromProjectionMatrix(projScreen.multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse))
  }

  function bounds(mesh: Art['mesh']): THREE.Sphere {
    if (!mesh.geometry.boundingSphere) mesh.geometry.computeBoundingSphere()
    mesh.updateWorldMatrix(true, false)
    return sphere.copy(mesh.geometry.boundingSphere!).applyMatrix4(mesh.matrixWorld)
  }

  /** No image, an image that has not loaded, or the drawn placeholder used when a load fails. */
  function isBlank(map: THREE.Texture | null): boolean {
    const image = map?.image as (HTMLImageElement & HTMLCanvasElement) | undefined
    if (!image || !image.width || image.complete === false) return true
    return image instanceof HTMLCanvasElement
  }

  const probe = {
    /** Works on the walls now, works in view with no picture, and wall-art GPU bytes. */
    snapshot() {
      updateCamera()
      const works: number[] = []
      const blank: number[] = []
      const textures = new Set<THREE.Texture>()
      let inView = 0
      for (const { mesh, no } of arts()) {
        works.push(no)
        const map = mesh.material.map
        if (map) textures.add(map)
        if (!frustum.intersectsSphere(bounds(mesh))) continue
        inView++
        if (isBlank(map)) blank.push(no)
      }
      // GPU bytes with mipmaps: width x height x 4 x 4/3.
      let bytes = 0
      for (const t of textures) {
        const image = t.image as { width?: number; height?: number } | undefined
        if (image?.width && image.height) bytes += (image.width * image.height * 4 * 4) / 3
      }
      return { works, inView, blank, bytes: Math.round(bytes) }
    },

    /** The work drawn biggest on screen, with the point to tap. */
    target() {
      updateCamera()
      const rect = renderer.domElement.getBoundingClientRect()
      let best: { no: number; x: number; y: number; size: number; distance: number } | null = null
      for (const { mesh, no } of arts()) {
        const s = bounds(mesh)
        const p = s.center.clone().project(camera)
        if (Math.abs(p.x) > 0.95 || Math.abs(p.y) > 0.8 || p.z > 1) continue
        const distance = s.center.distanceTo(camPos)
        const size = s.radius / distance
        if (!best || size > best.size) {
          best = { no, size, distance, x: rect.left + ((p.x + 1) / 2) * rect.width, y: rect.top + ((1 - p.y) / 2) * rect.height }
        }
      }
      return best
    },

    /** Camera distance to a work, to check that a tap really flew in. */
    distance(no: number) {
      updateCamera()
      const art = arts().find((a) => a.no === no)
      return art ? bounds(art.mesh).center.distanceTo(camPos) : null
    },
  }

  ;(window as unknown as Record<string, unknown>).__walk = probe
}
