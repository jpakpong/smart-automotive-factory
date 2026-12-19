import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { CameraPreset } from '../types/factory';

interface CameraGoal {
  position: THREE.Vector3;
  target: THREE.Vector3;
  fov: number;
}

/**
 * Manages OrbitControls with full mouse + touch navigation, zoom/polar limits,
 * and smoothly damped camera preset / equipment focus transitions that cancel
 * immediately when the user grabs the camera.
 */
export class CameraController {
  public readonly camera: THREE.PerspectiveCamera;
  public readonly controls: OrbitControls;

  private activeGoal: CameraGoal | null = null;
  private readonly isSoftwareGl: boolean;
  private readonly _offset = new THREE.Vector3();

  constructor(canvas: HTMLCanvasElement, aspect: number, isSoftwareGl: boolean) {
    this.isSoftwareGl = isSoftwareGl;
    // Narrow FOV isometric-style perspective camera for crisp miniature factory depth
    this.camera = new THREE.PerspectiveCamera(34, aspect, 0.5, 280);
    this.camera.position.set(30, 32, 42);

    this.controls = new OrbitControls(this.camera, canvas);
    this.controls.target.set(-1.0, 0.8, 0.5);
    this.controls.enableDamping = !isSoftwareGl;
    this.controls.dampingFactor = 0.06;
    this.controls.enablePan = true;
    this.controls.enableZoom = true;
    this.controls.enableRotate = true;
    this.controls.screenSpacePanning = true;
    this.controls.minDistance = 8;
    this.controls.maxDistance = 95;
    this.controls.minPolarAngle = 0.06;
    this.controls.maxPolarAngle = Math.PI / 2 - 0.06;
    this.controls.mouseButtons = {
      LEFT: THREE.MOUSE.ROTATE,
      MIDDLE: THREE.MOUSE.DOLLY,
      RIGHT: THREE.MOUSE.PAN,
    };
    this.controls.touches = {
      ONE: THREE.TOUCH.ROTATE,
      TWO: THREE.TOUCH.DOLLY_PAN,
    };
    this.controls.update();

    // Cancel scripted camera flights whenever the user starts dragging/zooming
    this.controls.addEventListener('start', () => {
      this.activeGoal = null;
    });
  }

  public setPreset(preset: CameraPreset): void {
    switch (preset) {
      case CameraPreset.ISOMETRIC:
        this.activeGoal = {
          position: new THREE.Vector3(30, 32, 42),
          target: new THREE.Vector3(-1.0, 0.8, 0.5),
          fov: 34,
        };
        break;
      case CameraPreset.FULL:
        this.activeGoal = {
          position: new THREE.Vector3(0, 46, 56),
          target: new THREE.Vector3(0, 0.2, 0.5),
          fov: 36,
        };
        break;
      case CameraPreset.TOP:
        this.activeGoal = {
          position: new THREE.Vector3(0, 68, 3.2),
          target: new THREE.Vector3(0, 0, 0),
          fov: 34,
        };
        break;
      case CameraPreset.PERSPECTIVE:
        this.activeGoal = {
          position: new THREE.Vector3(-28, 16, 30),
          target: new THREE.Vector3(1.5, 1.2, 0.0),
          fov: 46,
        };
        break;
    }

    if (this.isSoftwareGl && this.activeGoal) {
      this.camera.position.copy(this.activeGoal.position);
      this.controls.target.copy(this.activeGoal.target);
      this.camera.fov = this.activeGoal.fov;
      this.camera.updateProjectionMatrix();
      this.controls.update();
      this.activeGoal = null;
    }
  }

  public focusOn(target: [number, number, number], offset: [number, number, number] = [9, 9.5, 12]): void {
    const t = new THREE.Vector3(...target);
    const p = t.clone().add(this._offset.set(...offset));
    this.activeGoal = { position: p, target: t, fov: 36 };
    if (this.isSoftwareGl) {
      this.camera.position.copy(p);
      this.controls.target.copy(t);
      this.camera.fov = 36;
      this.camera.updateProjectionMatrix();
      this.controls.update();
      this.activeGoal = null;
    }
  }

  public resize(width: number, height: number): void {
    this.camera.aspect = width / Math.max(1, height);
    this.camera.updateProjectionMatrix();
  }

  public update(delta: number): void {
    if (this.activeGoal) {
      const lambda = 5.5;
      this.camera.position.x = THREE.MathUtils.damp(this.camera.position.x, this.activeGoal.position.x, lambda, delta);
      this.camera.position.y = THREE.MathUtils.damp(this.camera.position.y, this.activeGoal.position.y, lambda, delta);
      this.camera.position.z = THREE.MathUtils.damp(this.camera.position.z, this.activeGoal.position.z, lambda, delta);

      this.controls.target.x = THREE.MathUtils.damp(this.controls.target.x, this.activeGoal.target.x, lambda, delta);
      this.controls.target.y = THREE.MathUtils.damp(this.controls.target.y, this.activeGoal.target.y, lambda, delta);
      this.controls.target.z = THREE.MathUtils.damp(this.controls.target.z, this.activeGoal.target.z, lambda, delta);

      if (Math.abs(this.camera.fov - this.activeGoal.fov) > 0.05) {
        this.camera.fov = THREE.MathUtils.damp(this.camera.fov, this.activeGoal.fov, lambda, delta);
        this.camera.updateProjectionMatrix();
      }

      if (
        this.camera.position.distanceTo(this.activeGoal.position) < 0.08 &&
        this.controls.target.distanceTo(this.activeGoal.target) < 0.08
      ) {
        this.camera.position.copy(this.activeGoal.position);
        this.controls.target.copy(this.activeGoal.target);
        this.camera.fov = this.activeGoal.fov;
        this.camera.updateProjectionMatrix();
        this.activeGoal = null;
      }
    }

    this.controls.update();
  }

  public dispose(): void {
    this.controls.dispose();
  }
}
