/* ==========================================================================
   3D FORTRIS - PHONE VR (CARDBOARD) HEAD TRACKING
   For a phone in a Cardboard-style viewer, where WebXR is not available
   (the Android app's WebView, many phone browsers). The phone's motion
   sensors turn the view as the head turns; the game is played with a
   Bluetooth gamepad, a keyboard or the phone-controller page.
   Recentre: tap the screen (the viewer's button taps it too).
   ========================================================================== */

const DEG = Math.PI / 180;

export class CardboardHead {
  constructor() {
    this.quaternion = new THREE.Quaternion(); // head turn relative to the recentred pose
    this.active = false;
    this.hasData = false;
    this._raw = new THREE.Quaternion();
    this._ref = new THREE.Quaternion();
    this._needRecenter = true;
    this._euler = new THREE.Euler();
    this._q1 = new THREE.Quaternion(-Math.sqrt(0.5), 0, 0, Math.sqrt(0.5)); // -90° about X: camera looks out of the screen's back
    this._zee = new THREE.Vector3(0, 0, 1);
    this._q0 = new THREE.Quaternion();
    this._onOrient = e => this._handle(e);
  }

  /** Must be called from a tap (iOS asks for permission). Resolves true when the sensors are available. */
  async start() {
    if (this.active) return true;
    // iOS asks the player first; other browsers may also offer requestPermission but send the
    // events anyway, so listen whatever the answer (no events simply means no head tracking).
    let granted = true;
    try {
      const DOE = window.DeviceOrientationEvent;
      if (DOE && typeof DOE.requestPermission === 'function') granted = (await DOE.requestPermission()) === 'granted';
    } catch (_) { granted = false; }
    window.addEventListener('deviceorientation', this._onOrient);
    this.active = true;
    this._needRecenter = true;
    return granted;
  }

  stop() {
    window.removeEventListener('deviceorientation', this._onOrient);
    this.active = false;
    this.hasData = false;
    this.quaternion.identity();
  }

  recenter() { this._needRecenter = true; }

  _screenAngle() {
    const so = screen.orientation;
    if (so && typeof so.angle === 'number') return so.angle;
    return typeof window.orientation === 'number' ? window.orientation : 0;
  }

  _handle(e) {
    if (e.alpha == null && e.beta == null && e.gamma == null) return;
    const alpha = (e.alpha || 0) * DEG, beta = (e.beta || 0) * DEG, gamma = (e.gamma || 0) * DEG;
    const orient = this._screenAngle() * DEG;
    // Same maths as three.js DeviceOrientationControls (device frame -> camera frame)
    this._euler.set(beta, alpha, -gamma, 'YXZ');
    this._raw.setFromEuler(this._euler);
    this._raw.multiply(this._q1);
    this._raw.multiply(this._q0.setFromAxisAngle(this._zee, -orient));
    if (this._needRecenter) {
      // Keep only the heading of the current pose as "straight ahead", so the horizon stays level
      const fwd = new THREE.Vector3(0, 0, -1).applyQuaternion(this._raw);
      this._ref.setFromAxisAngle(new THREE.Vector3(0, 1, 0), Math.atan2(-fwd.x, -fwd.z));
      this._needRecenter = false;
    }
    this.quaternion.copy(this._ref).invert().multiply(this._raw);
    this.hasData = true;
  }
}
