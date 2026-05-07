import React, { useRef, useState, useEffect } from 'react';
import { useFrame } from '@react-three/fiber';
import { Vector3, Quaternion, Euler, MathUtils } from 'three';
import { useStore } from '../store';
import { getTerrainHeight } from '../utils/terrain';
import { RoundedBox } from '@react-three/drei';

function useKeyboard() {
  const [keys, setKeys] = useState({});
  useEffect(() => {
    const handleKeyDown = (e) => setKeys((k) => ({ ...k, [e.code]: true }));
    const handleKeyUp = (e) => setKeys((k) => ({ ...k, [e.code]: false }));
    window.addEventListener('keydown', handleKeyDown);
    window.addEventListener('keyup', handleKeyUp);
    return () => {
      window.removeEventListener('keydown', handleKeyDown);
      window.removeEventListener('keyup', handleKeyUp);
    };
  }, []);
  return keys;
}

// Handles mouse drag + scroll zoom for the camera
function useCameraInput() {
  const yaw = useRef(0);
  const pitch = useRef(0.3);
  const zoom = useRef(6);
  const isDragging = useRef(false);
  const lastMouse = useRef({ x: 0, y: 0 });

  useEffect(() => {
    const onMouseDown = (e) => {
      if (e.button === 2 || e.button === 0) {
        isDragging.current = true;
        lastMouse.current = { x: e.clientX, y: e.clientY };
      }
    };
    const onMouseUp = () => { isDragging.current = false; };
    const onMouseMove = (e) => {
      if (!isDragging.current) return;
      const dx = e.clientX - lastMouse.current.x;
      const dy = e.clientY - lastMouse.current.y;
      lastMouse.current = { x: e.clientX, y: e.clientY };
      yaw.current -= dx * 0.005;
      pitch.current = MathUtils.clamp(pitch.current + dy * 0.005, 0.1, 1.2);
    };
    const onWheel = (e) => {
      zoom.current = MathUtils.clamp(zoom.current + e.deltaY * 0.01, 2, 14);
    };
    const onContextMenu = (e) => e.preventDefault();

    window.addEventListener('mousedown', onMouseDown);
    window.addEventListener('mouseup', onMouseUp);
    window.addEventListener('mousemove', onMouseMove);
    window.addEventListener('wheel', onWheel);
    window.addEventListener('contextmenu', onContextMenu);
    return () => {
      window.removeEventListener('mousedown', onMouseDown);
      window.removeEventListener('mouseup', onMouseUp);
      window.removeEventListener('mousemove', onMouseMove);
      window.removeEventListener('wheel', onWheel);
      window.removeEventListener('contextmenu', onContextMenu);
    };
  }, []);

  return { yaw, pitch, zoom };
}

export default function Player() {
  const groupRef = useRef();
  const hipsRef = useRef();
  const spineRef = useRef();
  const torsoRef = useRef();
  const headRef = useRef();
  const leftUpperLegRef = useRef(), leftLowerLegRef = useRef();
  const rightUpperLegRef = useRef(), rightLowerLegRef = useRef();
  const leftUpperArmRef = useRef(), leftLowerArmRef = useRef();
  const rightUpperArmRef = useRef(), rightLowerArmRef = useRef();

  const keys = useKeyboard();
  const { yaw, pitch, zoom } = useCameraInput();

  const velocity = useRef(new Vector3());
  const facingY = useRef(0); // character's facing direction in world space
  const isFirstFrame = useRef(true);

  const maxSpeed = 8;
  const acceleration = 14;
  const deceleration = 16;

  useFrame((state, delta) => {
    if (!groupRef.current) return;

    // --- 1. Build movement vector relative to CAMERA YAW ---
    const moveZ = (keys['KeyS'] || keys['ArrowDown'] ? 1 : 0) - (keys['KeyW'] || keys['ArrowUp'] ? 1 : 0);
    const moveX = (keys['KeyD'] || keys['ArrowRight'] ? 1 : 0) - (keys['KeyA'] || keys['ArrowLeft'] ? 1 : 0);

    let inputDir = new Vector3(moveX, 0, moveZ);
    const isMoving = inputDir.lengthSq() > 0;

    if (isMoving) {
      inputDir.normalize();
      // Rotate input by camera yaw so W = "into screen" from camera's view
      inputDir.applyEuler(new Euler(0, yaw.current, 0));

      velocity.current.x = MathUtils.lerp(velocity.current.x, inputDir.x * maxSpeed, acceleration * delta);
      velocity.current.z = MathUtils.lerp(velocity.current.z, inputDir.z * maxSpeed, acceleration * delta);

      // Character faces movement direction
      facingY.current = Math.atan2(velocity.current.x, velocity.current.z);
    } else {
      velocity.current.x = MathUtils.lerp(velocity.current.x, 0, deceleration * delta);
      velocity.current.z = MathUtils.lerp(velocity.current.z, 0, deceleration * delta);
    }

    const currentSpeed = Math.sqrt(velocity.current.x ** 2 + velocity.current.z ** 2);

    // Apply movement
    groupRef.current.position.x += velocity.current.x * delta;
    groupRef.current.position.z += velocity.current.z * delta;

    // Snap to terrain
    const groundY = getTerrainHeight(groupRef.current.position.x, groupRef.current.position.z);
    groupRef.current.position.y = MathUtils.lerp(groupRef.current.position.y, groundY, 15 * delta);

    // Rotate character to face movement direction
    if (currentSpeed > 0.1) {
      const targetQuat = new Quaternion().setFromEuler(new Euler(0, facingY.current, 0));
      groupRef.current.quaternion.slerp(targetQuat, 10 * delta);
    }

    // Sync position to store
    useStore.getState().playerPosition.copy(groupRef.current.position);

    // --- 2. Animation ---
    const time = state.clock.getElapsedTime();
    const breathe = Math.sin(time * 1.2) * 0.03;
    const walkCycle = Math.sin(time * 8) * (currentSpeed / maxSpeed);
    const armSwing  = Math.sin(time * 8) * (currentSpeed / maxSpeed) * 0.6;

    if (!hipsRef.current) return;

    hipsRef.current.position.y = 0.95 + breathe + Math.abs(Math.sin(time * 8)) * (currentSpeed / maxSpeed) * 0.04;
    hipsRef.current.rotation.set(0, 0, 0);

    // Legs
    leftUpperLegRef.current.rotation.x  =  walkCycle * 0.7;
    rightUpperLegRef.current.rotation.x = -walkCycle * 0.7;
    leftLowerLegRef.current.rotation.x  = Math.max(0, -walkCycle) * 0.6;
    rightLowerLegRef.current.rotation.x = Math.max(0, walkCycle) * 0.6;

    // Torso counter-rotate slightly
    spineRef.current.rotation.y = -walkCycle * 0.1;
    torsoRef.current.rotation.set(breathe, 0, 0);

    // Arms swing opposite to legs
    leftUpperArmRef.current.rotation.x  = 0.05 - armSwing;
    rightUpperArmRef.current.rotation.x = 0.05 + armSwing;
    leftLowerArmRef.current.rotation.x  = -0.1;
    rightLowerArmRef.current.rotation.x = -0.1;

    headRef.current.rotation.set(breathe * 0.5, 0, 0);

    // --- 3. Third-person camera orbit ---
    if (isFirstFrame.current) {
      isFirstFrame.current = false;
    }

    // Camera orbits around the player using yaw + pitch
    const camDist = zoom.current;
    const camX = groupRef.current.position.x + camDist * Math.sin(yaw.current) * Math.cos(pitch.current);
    const camY = groupRef.current.position.y + camDist * Math.sin(pitch.current) + 1.5;
    const camZ = groupRef.current.position.z + camDist * Math.cos(yaw.current) * Math.cos(pitch.current);

    state.camera.position.lerp(new Vector3(camX, camY, camZ), 8 * delta);
    state.camera.fov = 75;
    state.camera.updateProjectionMatrix();

    const lookTarget = groupRef.current.position.clone().add(new Vector3(0, 1.4, 0));
    state.camera.lookAt(lookTarget);
  });

  const skin  = "#ffc099";
  const shirt = "#ff5e5e";
  const pants = "#2b2b2b";
  const shoes = "#ffffff";

  return (
    <group ref={groupRef} position={[0, 0, 0]}>
      <group ref={hipsRef} position={[0, 0.95, 0]}>
        <RoundedBox args={[0.35, 0.25, 0.25]} radius={0.08} smoothness={4} castShadow receiveShadow>
          <meshStandardMaterial color={pants} roughness={0.7} />
        </RoundedBox>

        {/* Left Leg */}
        <group position={[-0.12, -0.1, 0]} ref={leftUpperLegRef}>
          <RoundedBox args={[0.16, 0.45, 0.16]} radius={0.06} smoothness={4} position={[0, -0.2, 0]} castShadow receiveShadow>
            <meshStandardMaterial color={pants} roughness={0.7} />
          </RoundedBox>
          <group position={[0, -0.4, 0]} ref={leftLowerLegRef}>
            <RoundedBox args={[0.13, 0.45, 0.13]} radius={0.05} smoothness={4} position={[0, -0.2, 0]} castShadow receiveShadow>
              <meshStandardMaterial color={skin} roughness={0.5} />
            </RoundedBox>
            <RoundedBox args={[0.16, 0.14, 0.24]} radius={0.05} smoothness={4} position={[0, -0.45, 0.04]} castShadow receiveShadow>
              <meshStandardMaterial color={shoes} roughness={0.9} />
            </RoundedBox>
          </group>
        </group>

        {/* Right Leg */}
        <group position={[0.12, -0.1, 0]} ref={rightUpperLegRef}>
          <RoundedBox args={[0.16, 0.45, 0.16]} radius={0.06} smoothness={4} position={[0, -0.2, 0]} castShadow receiveShadow>
            <meshStandardMaterial color={pants} roughness={0.7} />
          </RoundedBox>
          <group position={[0, -0.4, 0]} ref={rightLowerLegRef}>
            <RoundedBox args={[0.13, 0.45, 0.13]} radius={0.05} smoothness={4} position={[0, -0.2, 0]} castShadow receiveShadow>
              <meshStandardMaterial color={skin} roughness={0.5} />
            </RoundedBox>
            <RoundedBox args={[0.16, 0.14, 0.24]} radius={0.05} smoothness={4} position={[0, -0.45, 0.04]} castShadow receiveShadow>
              <meshStandardMaterial color={shoes} roughness={0.9} />
            </RoundedBox>
          </group>
        </group>

        {/* Spine -> Torso */}
        <group ref={spineRef} position={[0, 0.1, 0]}>
          <group ref={torsoRef} position={[0, 0.25, 0]}>
            <RoundedBox args={[0.4, 0.5, 0.28]} radius={0.1} smoothness={4} castShadow receiveShadow>
              <meshStandardMaterial color={shirt} roughness={0.8} />
            </RoundedBox>

            {/* Neck & Head */}
            <group position={[0, 0.3, 0]}>
              <RoundedBox args={[0.12, 0.15, 0.12]} radius={0.04} smoothness={4} position={[0, 0.05, 0]} castShadow receiveShadow>
                <meshStandardMaterial color={skin} roughness={0.5} />
              </RoundedBox>
              <group ref={headRef} position={[0, 0.15, 0]}>
                <RoundedBox args={[0.45, 0.45, 0.45]} radius={0.15} smoothness={4} position={[0, 0.2, 0]} castShadow receiveShadow>
                  <meshStandardMaterial color={skin} roughness={0.5} />
                </RoundedBox>
                <mesh position={[-0.1, 0.25, 0.22]}>
                  <sphereGeometry args={[0.04, 16, 16]} />
                  <meshStandardMaterial color="#000000" roughness={0.2} />
                </mesh>
                <mesh position={[0.1, 0.25, 0.22]}>
                  <sphereGeometry args={[0.04, 16, 16]} />
                  <meshStandardMaterial color="#000000" roughness={0.2} />
                </mesh>
              </group>
            </group>

            {/* Left Arm */}
            <group position={[-0.26, 0.15, 0]} ref={leftUpperArmRef}>
              <RoundedBox args={[0.14, 0.35, 0.14]} radius={0.05} smoothness={4} position={[0, -0.15, 0]} castShadow receiveShadow>
                <meshStandardMaterial color={shirt} roughness={0.8} />
              </RoundedBox>
              <group position={[0, -0.32, 0]} ref={leftLowerArmRef}>
                <RoundedBox args={[0.12, 0.35, 0.12]} radius={0.04} smoothness={4} position={[0, -0.15, 0]} castShadow receiveShadow>
                  <meshStandardMaterial color={skin} roughness={0.5} />
                </RoundedBox>
                <RoundedBox args={[0.14, 0.16, 0.14]} radius={0.05} smoothness={4} position={[0, -0.35, 0]} castShadow receiveShadow>
                  <meshStandardMaterial color={skin} roughness={0.5} />
                </RoundedBox>
              </group>
            </group>

            {/* Right Arm */}
            <group position={[0.26, 0.15, 0]} ref={rightUpperArmRef}>
              <RoundedBox args={[0.14, 0.35, 0.14]} radius={0.05} smoothness={4} position={[0, -0.15, 0]} castShadow receiveShadow>
                <meshStandardMaterial color={shirt} roughness={0.8} />
              </RoundedBox>
              <group position={[0, -0.32, 0]} ref={rightLowerArmRef}>
                <RoundedBox args={[0.12, 0.35, 0.12]} radius={0.04} smoothness={4} position={[0, -0.15, 0]} castShadow receiveShadow>
                  <meshStandardMaterial color={skin} roughness={0.5} />
                </RoundedBox>
                <RoundedBox args={[0.14, 0.16, 0.14]} radius={0.05} smoothness={4} position={[0, -0.35, 0]} castShadow receiveShadow>
                  <meshStandardMaterial color={skin} roughness={0.5} />
                </RoundedBox>
              </group>
            </group>
          </group>
        </group>
      </group>
    </group>
  );
}