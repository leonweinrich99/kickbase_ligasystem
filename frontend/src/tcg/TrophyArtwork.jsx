import React from 'react';
import ligaLogo from '../assets/logo.png';

/**
 * Trophäen-Artworks (alle 4 Hauptpokale als 1:1 abgestimmte 3D-Studio-Renders):
 *  - liga1: Meisterpokal Liga 1 (Pyramide, Top-Stufe Blau + Gold-Krone)
 *  - liga2: Meisterpokal Liga 2 (Pyramide, Mittel-Stufe Orange + Silber-Krone)
 *  - liga3: Meisterpokal Liga 3 (Pyramide, Basis-Stufe Grün + Bronze-Krone)
 *  - pokal: Ligasystem-Pokal (Oktagon-Sockel, blaue/orange/grüne Facetten)
 */

const TROPHY_IMAGE_MAP = {
  liga1: { src: '/tcg/cutout-liga1.png', alt: 'Meisterpokal Liga 1' },
  liga2: { src: '/tcg/cutout-liga2.png', alt: 'Meisterpokal Liga 2' },
  liga3: { src: '/tcg/cutout-liga3.png', alt: 'Meisterpokal Liga 3' },
  pokal: { src: '/tcg/cutout-pokal.png', alt: 'Ligasystem-Pokal' },
};

export default function TrophyArtwork({ artKey, className = 'w-full h-full' }) {
  const img = TROPHY_IMAGE_MAP[artKey];
  if (img) {
    return (
      <div className={`relative flex items-center justify-center overflow-hidden ${className}`}>
        <img
          src={img.src}
          alt={img.alt}
          loading="lazy"
          className="w-[88%] h-[88%] object-contain select-none"
          style={{ filter: 'drop-shadow(0 12px 22px rgba(0,0,0,0.68))' }}
        />
      </div>
    );
  }

  return (
    <div className={`relative flex items-center justify-center ${className}`}>
      <img src={ligaLogo} alt="Kickbase Ligasystem" className="w-[74%] h-[74%] object-contain" />
    </div>
  );
}
