import * as tf from '@tensorflow/tfjs';
import { isWebGPUSupported } from '../utils/common.js';

export class DetectionService {
  constructor() {
    this.model = null;
    this.labels = [];
    this.config = null;
  }

  async loadModel(onProgress) {
    try {
      // Setup WebGPU with WebGL fallback if supported and requested
      if (isWebGPUSupported()) {
        try {
          await tf.setBackend('webgpu');
          await tf.ready();
        } catch (e) {
          console.warn('WebGPU not available, falling back to webgl', e);
          await tf.setBackend('webgl');
          await tf.ready();
        }
      } else {
        await tf.setBackend('webgl');
        await tf.ready();
      }

      const metadataResponse = await fetch('/model/metadata.json');
      const metadata = await metadataResponse.json();
      this.labels = metadata.labels;

      this.model = await tf.loadLayersModel('/model/model.json', {
        onProgress: (fraction) => {
          if (onProgress) {
            onProgress(Math.round(fraction * 100));
          }
        }
      });
    } catch (error) {
      console.error('Failed to load model', error);
      throw new Error(`Gagal memuat model: ${error.message}`);
    }
  }

  async predict(imageElement) {
    if (!this.model) {
      throw new Error('Model belum dimuat');
    }

    try {
      const result = tf.tidy(() => {
        const tensor = tf.browser.fromPixels(imageElement)
          .resizeBilinear([224, 224])
          .expandDims(0)
          .toFloat()
          .div(tf.scalar(127.5))
          .sub(tf.scalar(1));

        const predictions = this.model.predict(tensor);
        const scores = predictions.dataSync();
        const maxScore = Math.max(...scores);
        const maxIndex = scores.indexOf(maxScore);

        return {
          className: this.labels[maxIndex],
          score: maxScore,
          isValid: maxScore >= 0.7
        };
      });
      return result;
    } catch (error) {
      console.error('Prediction error', error);
      throw new Error(`Prediksi gagal: ${error.message}`);
    }
  }

  isLoaded() {
    return this.model !== null;
  }
}

