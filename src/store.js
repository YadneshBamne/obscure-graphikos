import { create } from 'zustand';
import { Vector3 } from 'three';

// Zustand store for sharing state between R3F and standard React (UI)
export const useStore = create((set) => ({
  // Player position reference (updated frequently, avoid subscribing directly in React components if possible, or use transient updates)
  playerPosition: new Vector3(0, 0, 0),
  
  // UI State
  interactionPrompt: null, // e.g., "Press ENTER to interact with Door 1"
  uiMessage: null,         // e.g., "This is Door 1"
  
  // Actions
  setInteractionPrompt: (prompt) => set({ interactionPrompt: prompt }),
  setUiMessage: (message) => {
    set({ uiMessage: message });
    // Auto-clear message after 3 seconds
    if (message) {
      setTimeout(() => set({ uiMessage: null }), 3000);
    }
  },
}));
