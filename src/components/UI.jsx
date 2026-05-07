import React from 'react';
import { useStore } from '../store';

export default function UI() {
  const interactionPrompt = useStore((state) => state.interactionPrompt);
  const uiMessage = useStore((state) => state.uiMessage);

  return (
    <div style={{
      position: 'absolute',
      top: 0,
      left: 0,
      width: '100%',
      height: '100%',
      pointerEvents: 'none', // Let clicks pass through to the canvas
      display: 'flex',
      flexDirection: 'column',
      justifyContent: 'center',
      alignItems: 'center',
      zIndex: 10,
    }}>
      
      {/* Interaction Prompt (e.g. Press Enter) */}
      {interactionPrompt && !uiMessage && (
        <div style={{
          position: 'absolute',
          bottom: '20%',
          backgroundColor: 'rgba(0,0,0,0.7)',
          color: 'white',
          padding: '10px 20px',
          borderRadius: '8px',
          fontSize: '18px',
          fontFamily: 'sans-serif',
          fontWeight: 'bold',
          border: '1px solid rgba(255,255,255,0.3)',
        }}>
          {interactionPrompt}
        </div>
      )}

      {/* Actual Message (e.g. This is Door 1) */}
      {uiMessage && (
        <div style={{
          backgroundColor: 'rgba(76, 175, 80, 0.9)',
          color: 'white',
          padding: '20px 40px',
          borderRadius: '12px',
          fontSize: '24px',
          fontFamily: 'sans-serif',
          fontWeight: 'bold',
          boxShadow: '0 4px 15px rgba(0,0,0,0.5)',
          animation: 'popIn 0.3s ease-out forwards'
        }}>
          {uiMessage}
        </div>
      )}
      
      <style>{`
        @keyframes popIn {
          0% { transform: scale(0.8); opacity: 0; }
          100% { transform: scale(1); opacity: 1; }
        }
      `}</style>
    </div>
  );
}
