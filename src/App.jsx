import { useRef, useState, useEffect } from 'react';
import Header from './components/Header';
import CameraSection from './components/CameraSection';
import InfoPanel from './components/InfoPanel';
import { useAppState } from './hooks/useAppState';
import { CameraService } from './services/CameraService';
import { DetectionService } from './services/DetectionService';
import { RootFactsService } from './services/RootFactsService';
import { APP_CONFIG, isValidDetection } from './utils/config';

function App() {
  const { state, actions } = useAppState();
  const detectionCleanupRef = useRef(null);
  const isRunningRef = useRef(false);
  const servicesRef = useRef(null);
  const activeVegetableRef = useRef(null);
  const [currentTone, setCurrentTone] = useState('normal');
  const [copyFeedback, setCopyFeedback] = useState('none');

  useEffect(() => {
    let isMounted = true;

    const initServices = async () => {
      try {
        const camera = new CameraService();
        const detector = new DetectionService();
        const generator = new RootFactsService();

        servicesRef.current = { camera, detector, generator };
        actions.setServices({ camera, detector, generator });

        actions.setModelStatus('Memuat Model Deteksi... 0%');
        await detector.loadModel((percent) => {
          actions.setModelStatus(`Memuat Model Deteksi... ${percent}%`);
        });

        actions.setModelStatus('Memuat FunFact Model... 0%');
        await generator.loadModel((percent) => {
          actions.setModelStatus(`Memuat FunFact Model... ${percent}%`);
        });

        if (isMounted) {
          actions.setModelStatus('Model AI Siap');
        }
      } catch (error) {
        if (isMounted) {
          actions.setModelStatus('Gagal memuat model');
          actions.setError(error.message);
        }
      }
    };

    initServices();

    return () => {
      isMounted = false;
      stopDetection();
    };
  }, []);

  const startDetectionLoop = () => {
    isRunningRef.current = true;
    let lastDetectionTime = 0;

    const loop = async () => {
      if (!isRunningRef.current) return;

      const { camera, detector, generator } = servicesRef.current;
      if (!camera || !detector || !generator) return;

      const now = Date.now();
      const fpsInterval = 1000 / (camera.fps || 30);

      if (now - lastDetectionTime >= fpsInterval && camera.isReady()) {
        lastDetectionTime = now;
        try {
          const result = await detector.predict(camera.video);

          if (isValidDetection(result) && result.className !== activeVegetableRef.current) {
            activeVegetableRef.current = result.className;

            // Temporary pause detection for showing facts
            isRunningRef.current = false;
            actions.setAppState('analyzing');

            setTimeout(async () => {
              actions.setDetectionResult(result);
              actions.setAppState('result');
              actions.setFunFactData(null); // trigger loading UI

              try {
                const factText = await generator.generateFacts(result.className);
                actions.setFunFactData(factText);
              } catch (e) {
                console.error(e);
                actions.setFunFactData('error');
              }
            }, APP_CONFIG.analyzingDelay);

            return; // stop the loop for now
          }
        } catch (error) {
          console.error('Detection error:', error);
        }
      }

      detectionCleanupRef.current = requestAnimationFrame(loop);
    };

    loop();
  };

  const stopDetection = () => {
    isRunningRef.current = false;
    if (detectionCleanupRef.current) {
      cancelAnimationFrame(detectionCleanupRef.current);
    }
    if (servicesRef.current && servicesRef.current.camera) {
      servicesRef.current.camera.stopCamera();
    }
    activeVegetableRef.current = null;
  };

  const toggleCamera = async (deviceId = null) => {
    if (state.isRunning) {
      stopDetection();
      actions.setRunning(false);
      actions.resetResults();
    } else {
      try {
        await servicesRef.current.camera.startCamera(deviceId);
        // Coba force play agar video element aktif
        if (servicesRef.current.camera.video) {
          await servicesRef.current.camera.video.play().catch((e) => console.warn('Video play interrupted', e));
        }
        actions.setRunning(true);
        actions.setAppState('idle');
        startDetectionLoop();
      } catch (e) {
        actions.setError(`Kamera gagal diaktifkan: ${e.message}`);
      }
    }
  };

  const handleToneChange = (newTone) => {
    setCurrentTone(newTone);
    if (servicesRef.current && servicesRef.current.generator) {
      servicesRef.current.generator.setTone(newTone);
    }
    activeVegetableRef.current = null;
  };

  const handleCopyFact = async () => {
    if (state.funFactData && state.funFactData !== 'error') {
      try {
        await navigator.clipboard.writeText(state.funFactData);
        setCopyFeedback('copied');
        setTimeout(() => setCopyFeedback('none'), 2000);
      } catch (err) {
        console.error('Failed to copy', err);
      }
    }
  };

  return (
    <div className="app-container">
      <Header modelStatus={state.modelStatus} />

      <main className="main-content">
        <CameraSection
          isRunning={state.isRunning}
          onToggleCamera={toggleCamera}
          onToneChange={handleToneChange}
          services={state.services}
          modelStatus={state.modelStatus}
          error={state.error}
          currentTone={currentTone}
        />

        <InfoPanel
          appState={state.appState}
          detectionResult={state.detectionResult}
          funFactData={state.funFactData}
          error={state.error}
          onCopyFact={handleCopyFact}
          copyFeedback={copyFeedback}
        />
      </main>

      <footer className="footer">
        <p>Powered by TensorFlow.js & Transformers.js</p>
      </footer>

      {state.error && (
        <div style={{
          position: 'fixed',
          bottom: '1rem',
          left: '50%',
          transform: 'translateX(-50%)',
          maxWidth: '380px',
          padding: '0.875rem 1rem',
          background: '#fef2f2',
          border: '1px solid #fecaca',
          borderRadius: 'var(--radius-md)',
          color: '#991b1b',
          fontSize: '0.8125rem',
          boxShadow: 'var(--shadow-lg)',
          display: 'flex',
          alignItems: 'center',
          gap: '0.5rem',
          zIndex: 1000
        }}>
          <strong>Error:</strong> {state.error}
          <button
            onClick={() => actions.setError(null)}
            style={{
              marginLeft: 'auto',
              background: 'transparent',
              border: 'none',
              fontSize: '1.25rem',
              cursor: 'pointer',
              color: '#991b1b',
              padding: 0,
              lineHeight: 1
            }}
          >
            ×
          </button>
        </div>
      )}
    </div>
  );
}

export default App;

