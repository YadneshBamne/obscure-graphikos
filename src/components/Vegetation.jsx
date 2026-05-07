import React, { useRef, useMemo, useEffect } from 'react';
import { useFrame } from '@react-three/fiber';
import { useStore } from '../store';
import { getTerrainHeight } from '../utils/terrain';
import * as THREE from 'three';

const CHUNK_SIZE = 50;
const RENDER_DISTANCE = 2; // Spawn within +/- 2 chunks
const WATER_LEVEL = 2.5;   // Don't spawn below this
const SNOW_LINE = 22.0;    // Don't spawn above this

function pseudoRandom(x, z) {
  return Math.abs(Math.sin(x * 12.9898 + z * 78.233) * 43758.5453) % 1;
}

const maxChunks = Math.pow(RENDER_DISTANCE * 2 + 1, 2);
const MAX_GRASS = maxChunks * 200;
const MAX_TREES = maxChunks * 15;

export default function Vegetation() {
  const grassRef = useRef();
  const treeTrunkRef = useRef();
  const treeLeavesRef = useRef();

  // Track the last chunk to avoid rebuilding matrices every frame
  const lastChunk = useRef({ x: null, z: null });

  const tempMatrix = useMemo(() => new THREE.Matrix4(), []);
  const tempPos = useMemo(() => new THREE.Vector3(), []);
  const tempQuat = useMemo(() => new THREE.Quaternion(), []);
  const tempScale = useMemo(() => new THREE.Vector3(), []);

  const [grassGeo, treeTrunkGeo, treeLeavesGeo] = useMemo(() => [
    new THREE.ConeGeometry(0.15, 0.6, 3),
    new THREE.CylinderGeometry(0.2, 0.4, 2.5, 6),
    new THREE.ConeGeometry(1.8, 4, 7)
  ], []);

  const [grassMat, treeTrunkMat, treeLeavesMat] = useMemo(() => {
    const onBeforeCompileGrass = (shader) => {
      shader.uniforms.time = { value: 0 };
      shader.uniforms.playerPos = { value: new THREE.Vector3() };
      shader.vertexShader = `
        uniform float time;
        uniform vec3 playerPos;
        ${shader.vertexShader}
      `.replace(
        `#include <begin_vertex>`,
        `
        #include <begin_vertex>
        vec3 worldPos = (instanceMatrix * vec4(position, 1.0)).xyz;
        float dist = distance(playerPos, vec3(worldPos.x, playerPos.y, worldPos.z));
        
        float scaleDist = smoothstep(90.0, 60.0, dist);
        transformed *= scaleDist;

        float wind = sin(time * 3.0 + worldPos.x * 0.5 + worldPos.z * 0.5) * 0.15;
        transformed.x += wind * max(0.0, transformed.y) * scaleDist;
        transformed.z += wind * max(0.0, transformed.y) * scaleDist;
        `
      );
      grassMat.userData.shader = shader;
    };

    const onBeforeCompileLeaves = (shader) => {
      shader.uniforms.time = { value: 0 };
      shader.uniforms.playerPos = { value: new THREE.Vector3() };
      shader.vertexShader = `
        uniform float time;
        uniform vec3 playerPos;
        ${shader.vertexShader}
      `.replace(
        `#include <begin_vertex>`,
        `
        #include <begin_vertex>
        vec3 worldPos = (instanceMatrix * vec4(position, 1.0)).xyz;
        float dist = distance(playerPos, vec3(worldPos.x, playerPos.y, worldPos.z));
        float scaleDist = smoothstep(100.0, 70.0, dist);
        transformed *= scaleDist;

        float wind = sin(time * 2.0 + worldPos.x * 0.2 + worldPos.z * 0.2) * 0.1;
        transformed.x += wind * max(0.0, transformed.y);
        transformed.z += wind * max(0.0, transformed.y);
        `
      );
      treeLeavesMat.userData.shader = shader;
    };

    const onBeforeCompileTrunk = (shader) => {
      shader.uniforms.playerPos = { value: new THREE.Vector3() };
      shader.vertexShader = `
        uniform vec3 playerPos;
        ${shader.vertexShader}
      `.replace(
        `#include <begin_vertex>`,
        `
        #include <begin_vertex>
        vec3 worldPos = (instanceMatrix * vec4(position, 1.0)).xyz;
        float dist = distance(playerPos, vec3(worldPos.x, playerPos.y, worldPos.z));
        float scaleDist = smoothstep(100.0, 70.0, dist);
        transformed *= scaleDist;
        `
      );
      treeTrunkMat.userData.shader = shader;
    };

    const grassM = new THREE.MeshStandardMaterial({ color: '#5e9447', roughness: 0.8 });
    grassM.onBeforeCompile = onBeforeCompileGrass;

    const trunkM = new THREE.MeshStandardMaterial({ color: '#4a3525', roughness: 0.9 });
    trunkM.onBeforeCompile = onBeforeCompileTrunk;

    const leavesM = new THREE.MeshStandardMaterial({ color: '#2d5a27', roughness: 0.7 });
    leavesM.onBeforeCompile = onBeforeCompileLeaves;

    return [grassM, trunkM, leavesM];
  }, []);

  useEffect(() => {
    return () => {
      grassGeo.dispose();
      treeTrunkGeo.dispose();
      treeLeavesGeo.dispose();
      grassMat.dispose();
      treeTrunkMat.dispose();
      treeLeavesMat.dispose();
    };
  }, [grassGeo, treeTrunkGeo, treeLeavesGeo, grassMat, treeTrunkMat, treeLeavesMat]);

  useFrame((state) => {
    if (!grassRef.current || !treeTrunkRef.current || !treeLeavesRef.current) return;

    const playerPos = useStore.getState().playerPosition;
    const time = state.clock.getElapsedTime();

    // 1. Update shaders every frame (Very fast, GPU handles this)
    if (grassMat.userData.shader) {
      grassMat.userData.shader.uniforms.time.value = time;
      grassMat.userData.shader.uniforms.playerPos.value.copy(playerPos);
    }
    if (treeLeavesMat.userData.shader) {
      treeLeavesMat.userData.shader.uniforms.time.value = time;
      treeLeavesMat.userData.shader.uniforms.playerPos.value.copy(playerPos);
    }
    if (treeTrunkMat.userData.shader) {
      treeTrunkMat.userData.shader.uniforms.playerPos.value.copy(playerPos);
    }

    // 2. Determine current chunk
    const currentChunkX = Math.floor(playerPos.x / CHUNK_SIZE);
    const currentChunkZ = Math.floor(playerPos.z / CHUNK_SIZE);

    // 3. ONLY rebuild matrices if the player entered a new chunk
    if (lastChunk.current.x !== currentChunkX || lastChunk.current.z !== currentChunkZ) {
      lastChunk.current.x = currentChunkX;
      lastChunk.current.z = currentChunkZ;

      let grassCount = 0;
      let treeCount = 0;

      for (let x = -RENDER_DISTANCE; x <= RENDER_DISTANCE; x++) {
        for (let z = -RENDER_DISTANCE; z <= RENDER_DISTANCE; z++) {
          const cx = currentChunkX + x;
          const cz = currentChunkZ + z;

          // Trees
          for (let i = 0; i < 15; i++) {
            if (treeCount >= MAX_TREES) break;
            
            const randX = pseudoRandom(cx * 3.1 + i, cz * 2.7);
            const randZ = pseudoRandom(cz * 4.3, cx * 1.9 + i);
            const tx = cx * CHUNK_SIZE + randX * CHUNK_SIZE;
            const tz = cz * CHUNK_SIZE + randZ * CHUNK_SIZE;
            
            const height = getTerrainHeight(tx, tz);
            
            // Biome constraint: Don't spawn in water or on steep peaks
            if (height > WATER_LEVEL && height < SNOW_LINE) {
              const scale = 0.8 + pseudoRandom(cx * i + 1, cz * i + 1) * 0.6;

              // Trunk
              tempPos.set(tx, height + 1.2 * scale, tz);
              tempQuat.identity();
              tempScale.set(scale, scale, scale);
              tempMatrix.compose(tempPos, tempQuat, tempScale);
              treeTrunkRef.current.setMatrixAt(treeCount, tempMatrix);

              // Leaves
              tempPos.set(tx, height + 3.5 * scale, tz);
              tempMatrix.compose(tempPos, tempQuat, tempScale);
              treeLeavesRef.current.setMatrixAt(treeCount, tempMatrix);

              treeCount++;
            }
          }

          // Grass
          for (let i = 0; i < 200; i++) {
            if (grassCount >= MAX_GRASS) break;
            
            const randX = pseudoRandom(cx * 5.1 + i, cz * 1.7);
            const randZ = pseudoRandom(cz * 2.3, cx * 8.9 + i);
            const gx = cx * CHUNK_SIZE + randX * CHUNK_SIZE;
            const gz = cz * CHUNK_SIZE + randZ * CHUNK_SIZE;

            const height = getTerrainHeight(gx, gz);
            
            // Biome constraint
            if (height > WATER_LEVEL && height < SNOW_LINE) {
              const rotY = pseudoRandom(cx + i, cz + i * 0.5) * Math.PI * 2;
              const scale = 0.7 + pseudoRandom(cx * i + 1, cz * i + 1) * 0.8;

              tempPos.set(gx, height + 0.3 * scale, gz);
              tempQuat.setFromEuler(new THREE.Euler(0, rotY, 0));
              tempScale.set(scale, scale, scale);
              tempMatrix.compose(tempPos, tempQuat, tempScale);

              grassRef.current.setMatrixAt(grassCount, tempMatrix);
              grassCount++;
            }
          }
        }
      }

      // Tell Three.js the matrices have been updated and update counts
      grassRef.current.count = grassCount;
      grassRef.current.instanceMatrix.needsUpdate = true;
      
      treeTrunkRef.current.count = treeCount;
      treeTrunkRef.current.instanceMatrix.needsUpdate = true;
      
      treeLeavesRef.current.count = treeCount;
      treeLeavesRef.current.instanceMatrix.needsUpdate = true;
    }
  });

  return (
    <group>
      <instancedMesh ref={grassRef} args={[grassGeo, grassMat, MAX_GRASS]} castShadow receiveShadow />
      <instancedMesh ref={treeTrunkRef} args={[treeTrunkGeo, treeTrunkMat, MAX_TREES]} castShadow receiveShadow />
      <instancedMesh ref={treeLeavesRef} args={[treeLeavesGeo, treeLeavesMat, MAX_TREES]} castShadow receiveShadow />
    </group>
  );
} 