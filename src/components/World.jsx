import React, { useMemo } from 'react';
import { getTerrainHeight } from '../utils/terrain';
import * as THREE from 'three';

export default function World() {
  const geometry = useMemo(() => {
    const geo = new THREE.PlaneGeometry(600, 600, 150, 150);
    geo.rotateX(-Math.PI / 2);
    const pos = geo.attributes.position;
    for (let i = 0; i < pos.count; i++) {
      const x = pos.getX(i);
      const z = pos.getZ(i);
      pos.setY(i, getTerrainHeight(x, z));
    }
    geo.computeVertexNormals();
    return geo;
  }, []);

  const material = useMemo(() => {
    return new THREE.MeshStandardMaterial({ 
      color: '#426938', 
      roughness: 0.9,
      metalness: 0.1,
    });
  }, []);

  return (
    <mesh geometry={geometry} material={material} receiveShadow position={[0, 0, 0]}>
    </mesh>
  );
}
