import * as THREE from 'three';

export interface ScenePaletteMaterials {
  // Architectural ground & terrace
  darkBasePlinth: THREE.MeshStandardMaterial;
  brushedTitanium: THREE.MeshStandardMaterial;
  warmBrass: THREE.MeshStandardMaterial;
  channelGlass: THREE.MeshPhysicalMaterial;
  // US materials (Sapphire / Steel Cobalt)
  usPrimary: THREE.MeshPhysicalMaterial;
  usCeramic: THREE.MeshStandardMaterial;
  usCrystal: THREE.MeshPhysicalMaterial;
  usAccentGlow: THREE.MeshStandardMaterial;
  // China materials (Ceramic Vermilion / Terracotta)
  chinaPrimary: THREE.MeshPhysicalMaterial;
  chinaCeramic: THREE.MeshStandardMaterial;
  chinaCrystal: THREE.MeshPhysicalMaterial;
  chinaAccentGlow: THREE.MeshStandardMaterial;
  // Shared contact shadow
  contactShadow: THREE.MeshBasicMaterial;
  dispose: () => void;
}

export const REGION_COLORS = {
  us: {
    primary: 0x3b76bd,
    bright: 0x60a5fa,
    emissive: 0x1d4ed8,
    ceramic: 0x1f3654,
    hex: '#4f8fe0',
  },
  china: {
    primary: 0xc94a38,
    bright: 0xf87171,
    emissive: 0xb91c1c,
    ceramic: 0x4d201c,
    hex: '#e05a47',
  },
  brass: {
    primary: 0xd9b372,
    hex: '#d9b372',
  },
} as const;

export function createSceneMaterials(
  bumpMap: THREE.Texture,
  contactShadowMap: THREE.Texture,
  isSoftwareGl: boolean,
): ScenePaletteMaterials {
  const darkBasePlinth = new THREE.MeshStandardMaterial({
    color: 0x161f33,
    roughness: 0.72,
    metalness: 0.25,
    bumpMap,
    bumpScale: 0.015,
  });

  const brushedTitanium = new THREE.MeshStandardMaterial({
    color: 0x26324a,
    roughness: 0.28,
    metalness: 0.86,
    bumpMap,
    bumpScale: 0.01,
  });

  const warmBrass = new THREE.MeshStandardMaterial({
    color: REGION_COLORS.brass.primary,
    roughness: 0.22,
    metalness: 0.92,
  });

  const channelGlass = new THREE.MeshPhysicalMaterial({
    color: 0x101a2e,
    roughness: 0.14,
    metalness: 0.15,
    clearcoat: 1.0,
    clearcoatRoughness: 0.08,
    transparent: true,
    opacity: isSoftwareGl ? 0.52 : 0.65,
  });

  // U.S. Sapphire Anodized Aluminum & Matte Ceramic
  const usPrimary = new THREE.MeshPhysicalMaterial({
    color: REGION_COLORS.us.primary,
    roughness: 0.24,
    metalness: 0.72,
    clearcoat: 0.45,
    clearcoatRoughness: 0.2,
    emissive: new THREE.Color(REGION_COLORS.us.emissive),
    emissiveIntensity: 0.22,
  });

  const usCeramic = new THREE.MeshStandardMaterial({
    color: REGION_COLORS.us.ceramic,
    roughness: 0.74,
    metalness: 0.18,
    bumpMap,
    bumpScale: 0.012,
    emissive: new THREE.Color(0x172d4d),
    emissiveIntensity: 0.14,
  });

  const usCrystal = new THREE.MeshPhysicalMaterial({
    color: 0x7cb8ff,
    roughness: 0.08,
    metalness: 0.12,
    clearcoat: 1.0,
    clearcoatRoughness: 0.06,
    ior: 1.65,
    transparent: true,
    opacity: isSoftwareGl ? 0.82 : 0.88,
    emissive: new THREE.Color(0x2563eb),
    emissiveIntensity: 0.42,
  });

  const usAccentGlow = new THREE.MeshStandardMaterial({
    color: 0x93c5fd,
    roughness: 0.2,
    metalness: 0.1,
    emissive: new THREE.Color(0x3b82f6),
    emissiveIntensity: 1.35,
  });

  // China Vermilion Lacquer / Anodized Copper-Crimson & Ceramic
  const chinaPrimary = new THREE.MeshPhysicalMaterial({
    color: REGION_COLORS.china.primary,
    roughness: 0.24,
    metalness: 0.68,
    clearcoat: 0.5,
    clearcoatRoughness: 0.18,
    emissive: new THREE.Color(REGION_COLORS.china.emissive),
    emissiveIntensity: 0.24,
  });

  const chinaCeramic = new THREE.MeshStandardMaterial({
    color: REGION_COLORS.china.ceramic,
    roughness: 0.74,
    metalness: 0.18,
    bumpMap,
    bumpScale: 0.012,
    emissive: new THREE.Color(0x4a1915),
    emissiveIntensity: 0.14,
  });

  const chinaCrystal = new THREE.MeshPhysicalMaterial({
    color: 0xff8e7a,
    roughness: 0.08,
    metalness: 0.12,
    clearcoat: 1.0,
    clearcoatRoughness: 0.06,
    ior: 1.65,
    transparent: true,
    opacity: isSoftwareGl ? 0.82 : 0.88,
    emissive: new THREE.Color(0xdc2626),
    emissiveIntensity: 0.44,
  });

  const chinaAccentGlow = new THREE.MeshStandardMaterial({
    color: 0xfca5a5,
    roughness: 0.2,
    metalness: 0.1,
    emissive: new THREE.Color(0xef4444),
    emissiveIntensity: 1.35,
  });

  const contactShadow = new THREE.MeshBasicMaterial({
    map: contactShadowMap,
    transparent: true,
    depthWrite: false,
    opacity: 0.52,
  });

  const all = [
    darkBasePlinth,
    brushedTitanium,
    warmBrass,
    channelGlass,
    usPrimary,
    usCeramic,
    usCrystal,
    usAccentGlow,
    chinaPrimary,
    chinaCeramic,
    chinaCrystal,
    chinaAccentGlow,
    contactShadow,
  ];

  return {
    darkBasePlinth,
    brushedTitanium,
    warmBrass,
    channelGlass,
    usPrimary,
    usCeramic,
    usCrystal,
    usAccentGlow,
    chinaPrimary,
    chinaCeramic,
    chinaCrystal,
    chinaAccentGlow,
    contactShadow,
    dispose: () => {
      for (const mat of all) mat.dispose();
    },
  };
}
