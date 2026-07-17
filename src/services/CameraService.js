export class CameraService {
  constructor() {
    this.stream = null;
    this.video = null;
    this.canvas = null;
    this.fps = 30;
  }

  setVideoElement(videoElement) {
    this.video = videoElement;
  }

  setCanvasElement(canvasElement) {
    this.canvas = canvasElement;
  }

  async loadCameras() {
    try {
      await navigator.mediaDevices.getUserMedia({ video: true, audio: false });
      const devices = await navigator.mediaDevices.enumerateDevices();
      return devices.filter((device) => device.kind === 'videoinput');
    } catch (error) {
      throw new Error(error.name);
    }
  }

  async startCamera(selectedCameraId) {
    if (this.stream) {
      this.stopCamera();
    }

    const constraints = {
      video: selectedCameraId
        ? { deviceId: { exact: selectedCameraId } }
        : { facingMode: 'environment' },
      audio: false
    };

    try {
      this.stream = await navigator.mediaDevices.getUserMedia(constraints);
      if (this.video) {
        this.video.srcObject = this.stream;
        return new Promise((resolve) => {
          this.video.onloadedmetadata = () => {
            resolve();
          };
        });
      }
    } catch (error) {
      throw new Error(error.name);
    }
  }

  stopCamera() {
    if (this.stream) {
      this.stream.getTracks().forEach((track) => track.stop());
      this.stream = null;
    }
    if (this.video) {
      this.video.srcObject = null;
    }
  }

  setFPS(fps) {
    this.fps = fps;
  }

  isActive() {
    return this.stream !== null && this.stream.active;
  }

  isReady() {
    return this.video && this.video.readyState >= 2;
  }
}