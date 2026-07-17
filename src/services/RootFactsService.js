import { pipeline, env } from '@huggingface/transformers';
import { TONE_CONFIG } from '../utils/config.js';
import { isWebGPUSupported } from '../utils/common.js';

// Optimasi memori
env.allowLocalModels = false;

export class RootFactsService {
  constructor() {
    this.generator = null;
    this.isModelLoaded = false;
    this.isGenerating = false;
    this.currentTone = TONE_CONFIG.defaultTone;
  }

  async loadModel(onProgress) {
    try {
      let device = 'webgl';
      // Setup WebGPU with WebGL fallback if supported and requested
      if (isWebGPUSupported()) {
        device = 'webgpu';
        console.log('RootFactsService: using webgpu backend');
      }

      this.generator = await pipeline('text2text-generation', 'Xenova/LaMini-Flan-T5-77M', {
        dtype: 'q4',
        device: device,
        progress_callback: (info) => {
          if (onProgress && info.status === 'progress') {
            const percentage = Math.round((info.loaded / info.total) * 100);
            onProgress(percentage);
          }
        }
      });
      this.isModelLoaded = true;
    } catch (error) {
      console.error('Error loading Transformers.js model', error);
      // Fallback to default if webgpu fails
      try {
        console.warn('Falling back to default device for pipeline');
        this.generator = await pipeline('text2text-generation', 'Xenova/LaMini-Flan-T5-77M', {
          dtype: 'q4',
          progress_callback: (info) => {
            if (onProgress && info.status === 'progress') {
              const percentage = Math.round((info.loaded / info.total) * 100);
              onProgress(percentage);
            }
          }
        });
        this.isModelLoaded = true;
      } catch (e2) {
        throw new Error(`Failed to load FunFact model: ${e2.message}`);
      }
    }
  }

  setTone(tone) {
    this.currentTone = tone;
  }

  async generateFacts(vegetableName) {
    if (!this.isModelLoaded || this.isGenerating) {
      throw new Error('Model belum siap atau sedang menghasilkan fakta');
    }

    if (!vegetableName || typeof vegetableName !== 'string') {
      throw new Error('Nama sayuran yang valid diperlukan');
    }

    this.isGenerating = true;

    try {
      // Membersihkan input
      const cleanVegetable = vegetableName.replace(/[^a-zA-Z0-9 ]/g, '').trim().substring(0, 50);

      let promptText = '';
      if (this.currentTone === 'funny') {
        promptText = `Tell me one funny and surprising fact about the vegetable ${cleanVegetable} in a humorous way, 2-3 sentences.`;
      } else if (this.currentTone === 'history') {
        promptText = `Tell me one historical or cultural fact about the vegetable ${cleanVegetable} from ancient times, 2-3 sentences.`;
      } else {
        promptText = `Tell me one interesting health or nutritional fact about the vegetable ${cleanVegetable} in 2-3 sentences.`;
      }

      const output = await this.generator(promptText, {
        max_new_tokens: 100,
        temperature: 0.7,
        top_p: 0.9,
        do_sample: true,
        repetition_penalty: 1.1
      });

      const generatedText = output[0].generated_text;
      const cleanText = generatedText.trim();

      return cleanText;
    } catch (error) {
      console.error('Error generating fun fact', error);
      throw new Error(`Failed to generate fun fact: ${error.message}`);
    } finally {
      this.isGenerating = false;
    }
  }

  isReady() {
    return this.isModelLoaded && !this.isGenerating;
  }
}

