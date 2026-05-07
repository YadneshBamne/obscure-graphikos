import React, { Suspense, useState, useCallback, useEffect } from 'react';
import { Canvas, useThree } from '@react-three/fiber';
import { Sky, SoftShadows, Environment } from '@react-three/drei';
import Player from './components/Player';
import World from './components/World';
import Doors from './components/Doors';
import Vegetation from './components/Vegetation';
import UI from './components/UI';

// Utility component to handle WebGL context events gracefully
function ContextLossHandler({ onLost, onRestored }) {
  const { gl } = useThree();
  useEffect(() => {
    const canvas = gl.domElement;
    canvas.addEventListener('webglcontextlost', onLost);
    canvas.addEventListener('webglcontextrestored', onRestored);
    return () => {
      canvas.removeEventListener('webglcontextlost', onLost);
      canvas.removeEventListener('webglcontextrestored', onRestored);
    };
  }, [gl, onLost, onRestored]);
  return null;
}

export default function App() {
  const [contextLost, setContextLost] = useState(false);

  const handleContextLost = useCallback((e) => {
    e.preventDefault(); // crucial to allow the context to be restored
    console.warn('[WebGL] Context lost');
    setContextLost(true);
  }, []);

  const handleContextRestored = useCallback((e) => {
    console.log('[WebGL] Context restored');
    setContextLost(false);
  }, []);

  return (
    <>
      <UI />

      {contextLost && (
        <div style={{
          position: 'absolute', top: 0, left: 0, right: 0, bottom: 0,
          display: 'flex', alignItems: 'center', justifyContent: 'center',
          backgroundColor: 'rgba(0, 0, 0, 0.95)', color: '#fff',
          fontSize: '28px', fontFamily: 'sans-serif', zIndex: 100, pointerEvents: 'none'
        }}>
          <div style={{ textAlign: 'center' }}>
            <h1 style={{ marginBottom: '16px', fontWeight: 'bold' }}>WebGL Context Lost</h1>
            <p style={{ fontSize: '18px', color: '#aaa', animation: 'pulse 1.5s infinite' }}>Restoring 3D Scene...</p>
          </div>
          <style>{`
            @keyframes pulse {
              0% { opacity: 0.5; }
              50% { opacity: 1; }
              100% { opacity: 0.5; }
            }
          `}</style>
        </div>
      )}

      <Canvas 
        shadows 
        camera={{ fov: 75 }}
        gl={{ powerPreference: 'high-performance', antialias: true }}
      >
        <ContextLossHandler onLost={handleContextLost} onRestored={handleContextRestored} />
        
        {/* Aggressive cleanup: Unmounting Suspense/Scene ensures buffers are destroyed.
            Re-mounting will recompile shaders and initialize geometries cleanly. */}
        {!contextLost && (
          <Suspense fallback={null}>
            {/* Realistic Lighting & Environment */}
            <color attach="background" args={['#87CEEB']} />
            <fog attach="fog" args={['#87CEEB', 30, 100]} />
            <Sky sunPosition={[100, 20, 100]} turbidity={0.3} rayleigh={0.5} />
            <Environment preset="park" background={false} />
            
            <ambientLight intensity={0.6} />
            <directionalLight
              castShadow
              position={[50, 50, 30]}
              intensity={1.5}
              shadow-mapSize={[2048, 2048]}
              shadow-camera-left={-50}
              shadow-camera-right={50}
              shadow-camera-top={50}
              shadow-camera-bottom={-50}
              shadow-bias={-0.0001}
            />
            {/* Enable soft shadows for realism */}
            <SoftShadows size={15} samples={16} focus={0.5} />

            <World />
            <Vegetation />
            <Doors />
            <Player />
          </Suspense>
        )}
      </Canvas>
    </>
  );
}
