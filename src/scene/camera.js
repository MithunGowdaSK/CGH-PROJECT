import { MathUtils, OrthographicCamera, Spherical, Vector3 } from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';

export function createCamera(host) {
  const camera = new OrthographicCamera(-13, 13, 4, -4, 0.1, 160);
  const controls = new OrbitControls(camera, host);
  controls.enableDamping = true;
  controls.dampingFactor = 0.105;
  controls.enablePan = false;
  controls.rotateSpeed = 0.55;
  controls.zoomSpeed = 0.78;
  controls.minZoom = 0.62;
  controls.maxZoom = 4.8;
  controls.minPolarAngle = 0.07;
  controls.maxPolarAngle = Math.PI - 0.07;
  const homeTarget = new Vector3(),
    homeOffset = new Vector3(0.3, 2.8, 29);
  let resetAnimation = null,
    lastWidth = 0;
  const scratch = new Vector3();
  function home() {
    controls.target.copy(homeTarget);
    camera.position.copy(homeTarget).add(homeOffset);
    camera.zoom = 1;
    camera.updateProjectionMatrix();
    controls.update();
  }
  function reset() {
    // Drain orbit inertia before starting the new camera interpolation.
    controls.enableDamping = false;
    controls.update();
    controls.enableDamping = true;
    resetAnimation = {
      from: camera.position.clone(),
      target: controls.target.clone(),
      zoom: camera.zoom,
      t: 0,
    };
  }
  function resize(w, h) {
    const small = w < 610;
    const width = Math.max(small ? 20.8 : 25.2, ((small ? 6.9 : 7.4) * w) / h);
    camera.left = -width / 2;
    camera.right = width / 2;
    camera.top = (width * h) / w / 2;
    camera.bottom = -camera.top;
    const previous = homeTarget.clone();
    homeTarget.set(small ? -1.08 : 0, 0.02, 0);
    if (!lastWidth) home();
    else if (!previous.equals(homeTarget)) {
      scratch.copy(homeTarget).sub(previous);
      camera.position.add(scratch);
      controls.target.add(scratch);
    }
    lastWidth = w;
    camera.updateProjectionMatrix();
  }
  controls.addEventListener('start', () => {
    resetAnimation = null;
    host.classList.add('dragging');
  });
  controls.addEventListener('end', () => host.classList.remove('dragging'));
  host.addEventListener('keydown', (e) => {
    if (!['ArrowLeft', 'ArrowRight', 'ArrowUp', 'ArrowDown', '+', '=', '-', '_'].includes(e.key))
      return;
    e.preventDefault();
    resetAnimation = null;
    if (e.key.startsWith('Arrow')) {
      const angle = new Spherical().setFromVector3(
        scratch.copy(camera.position).sub(controls.target)
      );
      if (e.key === 'ArrowLeft') angle.theta -= 0.105;
      if (e.key === 'ArrowRight') angle.theta += 0.105;
      if (e.key === 'ArrowUp') angle.phi -= 0.105;
      if (e.key === 'ArrowDown') angle.phi += 0.105;
      angle.phi = MathUtils.clamp(angle.phi, controls.minPolarAngle, controls.maxPolarAngle);
      camera.position.copy(controls.target).add(scratch.setFromSpherical(angle));
    } else {
      camera.zoom = MathUtils.clamp(
        camera.zoom * (e.key === '-' || e.key === '_' ? 1 / 1.15 : 1.15),
        controls.minZoom,
        controls.maxZoom
      );
      camera.updateProjectionMatrix();
    }
    controls.update();
  });
  return {
    camera,
    resize,
    reset,
    update(realDelta) {
      if (resetAnimation) {
        const a = resetAnimation;
        a.t = Math.min(1, a.t + realDelta / 0.48);
        const k = 1 - (1 - a.t) ** 3;
        controls.target.lerpVectors(a.target, homeTarget, k);
        // Keep the camera on its orbital path even when resetting from the opposite side.
        const first = new Spherical().setFromVector3(scratch.copy(a.from).sub(a.target));
        const last = new Spherical().setFromVector3(homeOffset);
        const delta = Math.atan2(
          Math.sin(last.theta - first.theta),
          Math.cos(last.theta - first.theta)
        );
        first.theta += delta * k;
        first.phi += (last.phi - first.phi) * k;
        first.radius += (last.radius - first.radius) * k;
        camera.position.copy(controls.target).add(scratch.setFromSpherical(first));
        camera.zoom = a.zoom + (1 - a.zoom) * k;
        camera.updateProjectionMatrix();
        if (a.t === 1) resetAnimation = null;
      }
      controls.update(realDelta);
      camera.updateMatrixWorld();
    },
  };
}
