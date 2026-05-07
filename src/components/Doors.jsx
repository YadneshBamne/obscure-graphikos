import React, { useRef, useState, useEffect } from 'react';
import { useFrame } from '@react-three/fiber';
import { useStore } from '../store';
import { Vector3, MathUtils } from 'three';
import { getTerrainHeight } from '../utils/terrain';

const DOOR_POSITIONS = [
  new Vector3(8, 0, -12),
  new Vector3(-10, 0, -8),
  new Vector3(12, 0, 10),
  new Vector3(-8, 0, 15),
];

function Door({ position, index }) {
  const doorHingeRef = useRef();
  const frameRef = useRef();
  const [isOpen, setIsOpen] = useState(false);
  const [isNear, setIsNear] = useState(false);
  const INTERACT_DISTANCE = 4;

  const actualPosition = new Vector3(position.x, getTerrainHeight(position.x, position.z), position.z);

  useFrame((state, delta) => {
    const playerPos = useStore.getState().playerPosition;
    const distance = playerPos.distanceTo(actualPosition);
    
    const near = distance < INTERACT_DISTANCE;
    if (near !== isNear) {
      setIsNear(near);
      if (near) {
        useStore.getState().setInteractionPrompt(`Press ENTER to interact`);
      } else {
        const currentPrompt = useStore.getState().interactionPrompt;
        if (currentPrompt) useStore.getState().setInteractionPrompt(null);
      }
    }

    // Smooth door swinging
    const targetRotation = isOpen ? Math.PI / 1.8 : 0;
    if (doorHingeRef.current) {
      doorHingeRef.current.rotation.y = MathUtils.lerp(doorHingeRef.current.rotation.y, targetRotation, 5 * delta);
    }

    // Gentle pulse highlight on frame when near
    if (frameRef.current) {
      const targetEmissive = isNear ? 0.3 + Math.sin(state.clock.elapsedTime * 4) * 0.2 : 0;
      frameRef.current.material.emissiveIntensity = MathUtils.lerp(frameRef.current.material.emissiveIntensity, targetEmissive, 5 * delta);
    }
  });

  useEffect(() => {
    const handleKeyDown = (e) => {
      if (e.code === 'Enter' && isNear) {
        setIsOpen(o => !o);
        useStore.getState().setUiMessage(`This is Door ${index + 1}`);
        if (!isOpen) useStore.getState().setInteractionPrompt(null);
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [isNear, index, isOpen]);

  return (
    <group position={actualPosition}>
      {/* Door Frame */}
      <mesh ref={frameRef} position={[0, 1.6, 0]} castShadow receiveShadow>
        {/* Box with a hole can be simulated simply with 3 thin boxes, but let's use a solid backframe for simplicity or 3 pieces */}
        <boxGeometry args={[2.2, 3.2, 0.3]} />
        <meshStandardMaterial color="#3a2518" roughness={0.9} emissive="#ffddaa" emissiveIntensity={0} />
      </mesh>
      
      {/* Inner empty space to fake the frame hole */}
      <mesh position={[0, 1.5, 0.05]}>
        <boxGeometry args={[1.8, 3.0, 0.35]} />
        <meshBasicMaterial color="#000000" />
      </mesh>

      {/* The Door itself pivoted on a hinge */}
      <group position={[-0.9, 1.5, 0.1]} ref={doorHingeRef}>
        <mesh position={[0.9, 0, 0]} castShadow receiveShadow>
          <boxGeometry args={[1.8, 3.0, 0.1]} />
          <meshStandardMaterial color="#6a4528" roughness={0.8} metalness={0.1} />
        </mesh>
        
        {/* Doorknob */}
        <mesh position={[1.6, 0, 0.1]} castShadow>
          <sphereGeometry args={[0.08, 16, 16]} />
          <meshStandardMaterial color="#d4af37" metalness={0.8} roughness={0.2} />
        </mesh>
      </group>
    </group>
  );
}

export default function Doors() {
  return (
    <group>
      {DOOR_POSITIONS.map((pos, i) => (
        <Door key={i} position={pos} index={i} />
      ))}
    </group>
  );
}
