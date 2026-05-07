export function getTerrainHeight(x, z) {
  // Gentle rolling hills combining multiple sine waves for realistic variation
  const y1 = Math.sin(x * 0.05) * Math.cos(z * 0.05) * 3;
  const y2 = Math.sin(x * 0.015 + 1) * Math.cos(z * 0.02 - 2) * 8;
  const y3 = Math.sin(x * 0.1) * Math.cos(z * 0.1) * 0.5; // fine details
  return y1 + y2 + y3;
}
