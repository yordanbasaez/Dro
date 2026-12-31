import React from 'react';
import { UNICORN_BOSS_PHASES } from '../game/assets';
import { DragonVariant, ElementType, HeroArchetype } from '../game/types';

export const LightModeAura: React.FC<{ scale?: number }> = ({ scale = 1 }) => (
  <g transform={`scale(${scale})`} pointerEvents="none">
    {/* Radiant ground light sigil */}
    <ellipse
      cx="0"
      cy="2"
      rx="26"
      ry="10"
      fill="rgba(254,240,138,0.28)"
      stroke="#fef08a"
      strokeWidth="1.2"
      strokeOpacity="0.85"
      className="animate-portal-pulse"
    />
    {/* Soft ascending divine glow halo behind figure */}
    <g transform="translate(0, -34)" className="animate-portal-pulse">
      <circle cx="0" cy="0" r="24" fill="rgba(255,251,235,0.22)" />
      <circle
        cx="0"
        cy="0"
        r="19"
        fill="none"
        stroke="#fde047"
        strokeWidth="1.5"
        strokeOpacity="0.8"
        strokeDasharray="6 4"
      />
      <circle cx="0" cy="0" r="12" fill="rgba(255,255,255,0.3)" />
    </g>
    {/* Subtle floating solar rays & motes */}
    <line x1="-18" y1="-8" x2="-18" y2="-44" stroke="#fef9c3" strokeWidth="1.1" strokeOpacity="0.45" />
    <line x1="18" y1="-10" x2="18" y2="-48" stroke="#fef9c3" strokeWidth="1.1" strokeOpacity="0.45" />
    <circle cx="-19" cy="-49" r="1.8" fill="#fef9c3" className="animate-portal-pulse" />
    <circle cx="19" cy="-44" r="1.5" fill="#fde047" className="animate-portal-pulse" />
    <circle cx="0" cy="-60" r="1.6" fill="#ffffff" className="animate-portal-pulse" />
    <ellipse cx="0" cy="-54" rx="10" ry="2.6" fill="none" stroke="#fef08a" strokeWidth="1.6" />
  </g>
);

export const ElementIcon: React.FC<{
  element: ElementType | 'neutral';
  className?: string;
}> = ({ element, className = 'w-4 h-4' }) => {
  switch (element) {
    case 'fire':
      return (
        <svg width="18" height="18" viewBox="0 0 24 24" fill="none" className={className} aria-hidden="true">
          <path
            d="M12.5 2.5C12.5 6 16.5 7.5 17 12.2C17.4 16.1 15 19.8 11.8 20.5C8.5 20.2 6.5 17.5 6.7 13.8C6.9 10.6 9.1 8.8 9.7 7C10.5 8.5 11.2 9 11.5 9C11.1 6.5 11.5 4.2 12.5 2.5Z"
            fill="#f97316"
            stroke="#591c0d"
            strokeWidth="1.8"
            strokeLinejoin="round"
          />
          <path
            d="M12 12C13.5 13.5 14 15.2 13.2 17C12.4 18.2 10.9 18.3 10.1 17C9.4 15.7 10.2 13.8 12 12Z"
            fill="#fde047"
          />
        </svg>
      );
    case 'water':
      return (
        <svg width="18" height="18" viewBox="0 0 24 24" fill="none" className={className} aria-hidden="true">
          <path
            d="M12 2.8C12 2.8 5.5 10.3 5.5 14.8C5.5 18.4 8.4 21 12 21C15.6 21 18.5 18.4 18.5 14.8C18.5 10.3 12 2.8 12 2.8Z"
            fill="#22b8e8"
            stroke="#0b3c5d"
            strokeWidth="1.8"
            strokeLinejoin="round"
          />
          <path
            d="M9.2 14.5C9.2 16.4 10.2 17.7 11.8 18"
            stroke="#e0f7ff"
            strokeWidth="1.8"
            strokeLinecap="round"
          />
        </svg>
      );
    case 'earth':
      return (
        <svg width="18" height="18" viewBox="0 0 24 24" fill="none" className={className} aria-hidden="true">
          <path
            d="M4.5 19L8.2 9.5L13 5L18.2 10L20 19H4.5Z"
            fill="#8eb038"
            stroke="#2f3f0e"
            strokeWidth="1.8"
            strokeLinejoin="round"
          />
          <path
            d="M13 5L13.8 12.5L9.5 19"
            stroke="#dce8a4"
            strokeWidth="1.5"
            strokeLinecap="round"
          />
        </svg>
      );
    case 'air':
      return (
        <svg width="18" height="18" viewBox="0 0 24 24" fill="none" className={className} aria-hidden="true">
          <path
            d="M4 10.5H14.5C16.2 10.5 17.5 9.3 17.5 7.8C17.5 6.3 16.3 5.2 14.8 5.2C13.6 5.2 12.6 5.9 12.2 6.9"
            stroke="#14b8a6"
            strokeWidth="2.2"
            strokeLinecap="round"
          />
          <path
            d="M3 14.5H17.5C19.2 14.5 20.5 15.6 20.5 17.2C20.5 18.7 19.3 19.8 17.8 19.8C16.5 19.8 15.5 19 15.1 17.9"
            stroke="#0f766e"
            strokeWidth="2.2"
            strokeLinecap="round"
          />
          <path d="M5.5 18H11.5" stroke="#5eead4" strokeWidth="2" strokeLinecap="round" />
        </svg>
      );
    default:
      return (
        <svg width="18" height="18" viewBox="0 0 24 24" fill="none" className={className} aria-hidden="true">
          <polygon
            points="12,3 19,12 12,21 5,12"
            fill="#f5b841"
            stroke="#4a2e08"
            strokeWidth="1.8"
            strokeLinejoin="round"
          />
        </svg>
      );
  }
};

export const HeroSprite: React.FC<{
  archetype: HeroArchetype;
  facing: 'left' | 'right';
  isActive?: boolean;
  isBeastForm?: boolean;
}> = ({ archetype, facing, isActive, isBeastForm }) => {
  const flip = facing === 'left' ? -1 : 1;

  if (archetype === 'rogue') {
    // Rax — Hooded Tymador sapper matching user's artwork (slate cloak, brass goggles, mask, dual lit bombs, keys & gold glyph)
    return (
      <g transform={`scale(${flip}, 1)`}>
        <g className="animate-unit-bob">
          {/* Subtle glowing golden arcane rune circle beneath boots */}
          <ellipse
            cx="0"
            cy="3.5"
            rx="21"
            ry="8.5"
            fill="none"
            stroke="#f5c06b"
            strokeWidth="1.2"
            strokeDasharray="6 3"
            opacity="0.72"
            className="animate-portal-pulse"
          />

          {/* Fluttering scarf tail behind cloak */}
          <path
            d="M-8,-31 C-16,-31 -21,-33 -25,-30 C-21,-27 -15,-27 -9,-28 Z"
            fill="#394452"
            stroke="#161a20"
            strokeWidth="1.4"
            strokeLinejoin="round"
            className="animate-cape-sway"
          />

          {/* Tattered slate-blue-grey cloak with ragged hem */}
          <path
            d="M-8,-30 C-21,-24 -27,-9 -24,6 L-18,2 L-14,7 L-9,1 L-4,4 L0,-10 Z"
            fill="#3f4b5a"
            stroke="#161b22"
            strokeWidth="2"
            strokeLinejoin="round"
            className="animate-cape-sway"
          />
          <path
            d="M-19,-10 L-13,-12 L-12,-6 L-18,-4 Z"
            fill="#564a3e"
            stroke="#1b1815"
            strokeWidth="0.9"
            opacity="0.75"
            className="animate-cape-sway"
          />

          {/* Patched dark slate trousers & tall buckled brown leather boots */}
          <path
            d="M-9,-12 L-12,4 L-4,5.5 L-1.5,-10 Z"
            fill="#28303b"
            stroke="#14181e"
            strokeWidth="1.9"
            strokeLinejoin="round"
          />
          <path
            d="M2,-12 L4.5,5.5 L12.5,4 L9,-12 Z"
            fill="#222a34"
            stroke="#14181e"
            strokeWidth="1.9"
            strokeLinejoin="round"
          />
          {/* Knee patch */}
          <rect x="-8.5" y="-6.5" width="4.4" height="3.8" rx="0.6" fill="#6b513b" stroke="#221911" strokeWidth="0.9" />
          {/* Tall brown boots with turned-down cuffs & buckles */}
          <path d="M-12,-2 L-3,-1 L-3.5,5.5 L-12,4.5 Z" fill="#6b482e" stroke="#21160d" strokeWidth="1.6" />
          <path d="M3.5,-1 L12.5,-2 L12.5,4.5 L4,5.5 Z" fill="#5d3d26" stroke="#21160d" strokeWidth="1.6" />
          <path d="M-11.2,0.5 H-3.8 M-11.5,2.7 H-3.8 M4.2,0.5 H11.6" stroke="#d4a04a" strokeWidth="1" opacity="0.85" />

          {/* Dark rolled shirt sleeve & bandaged back arm holding hip bomb */}
          <path d="M-9,-28 L-14,-21 L-12,-14 L-8,-15 L-10,-21 L-6,-25 Z" fill="#d9b492" stroke="#241810" strokeWidth="1.4" />
          {/* Cloth forearm wraps */}
          <path d="M-14.2,-20 L-9.5,-21 M-13.8,-17.8 L-9,-18.8" stroke="#e5dbc5" strokeWidth="1.8" strokeLinecap="round" />
          {/* Second small lit bomb at hip */}
          <g transform="translate(-12, -10.5)">
            <circle cx="0" cy="0" r="4.2" fill="#3a414a" stroke="#14181c" strokeWidth="1.4" />
            <path d="M-4,0 H4" stroke="#b98b3e" strokeWidth="1.2" />
            <path d="M1,-4 Q3,-7 5,-6" fill="none" stroke="#c8b08a" strokeWidth="1.1" />
            <circle cx="5.2" cy="-6.2" r="1.8" fill="#fde047" className="animate-portal-pulse" />
          </g>

          {/* Rugged brown leather sapper vest torso */}
          <path
            d="M-10.5,-31 L10.5,-31 L9.5,-11 L-9.5,-11 Z"
            fill="#6c4930"
            stroke="#1e140d"
            strokeWidth="2.1"
            strokeLinejoin="round"
          />
          {/* Slate shoulder cowl/scarf wrap */}
          <path
            d="M-11.5,-32 Q0,-26.5 11.5,-32 L10,-27 Q0,-23 -10,-27 Z"
            fill="#343f4d"
            stroke="#141920"
            strokeWidth="1.7"
          />

          {/* Diagonal leather bandolier with metallic bombs */}
          <line x1="-8.5" y1="-30" x2="6.5" y2="-13" stroke="#3c2416" strokeWidth="3.8" strokeLinecap="round" />
          <circle cx="-6" cy="-27" r="2.6" fill="#4b5563" stroke="#14181e" strokeWidth="1.1" />
          <circle cx="-1.5" cy="-22" r="2.6" fill="#4b5563" stroke="#14181e" strokeWidth="1.1" />
          <circle cx="2.5" cy="-17.5" r="2.4" fill="#4b5563" stroke="#14181e" strokeWidth="1.1" />
          {/* Tiny red-tipped matches & brass pocket watch on vest */}
          <path d="M-4,-19 L-3.2,-23 M-2.2,-18.8 L-1.4,-22.8" stroke="#dc2626" strokeWidth="1.2" strokeLinecap="round" />
          <circle cx="4.8" cy="-21.5" r="2.4" fill="#fef3c7" stroke="#b8842c" strokeWidth="1.3" />

          {/* Leather belt, buckle, pouches & hanging brass keys */}
          <rect x="-10.5" y="-13" width="21" height="4" rx="1" fill="#422818" stroke="#1a110a" strokeWidth="1.4" />
          <rect x="-2.8" y="-13.6" width="5.6" height="5.2" rx="0.9" fill="#d9a13c" stroke="#261907" strokeWidth="1.1" />
          <rect x="-9.5" y="-10.5" width="4.4" height="5.2" rx="1" fill="#5e3b24" stroke="#1d130c" strokeWidth="1.1" />
          {/* Hanging key ring */}
          <circle cx="-3.5" cy="-8.5" r="1.6" fill="none" stroke="#cbd5e1" strokeWidth="1" />
          <path d="M-4,-7 L-4.5,-2.5 M-2.8,-7 L-2.2,-2" stroke="#cbd5e1" strokeWidth="1.1" strokeLinecap="round" />

          {/* Forward wrapped arm raising large lit iron bomb */}
          <path d="M7,-27 L14,-24 L17.5,-28" fill="none" stroke="#d9b492" strokeWidth="4.4" strokeLinecap="round" strokeLinejoin="round" />
          <path d="M12.5,-25 L16,-27" stroke="#4f3728" strokeWidth="4" strokeLinecap="round" />
          {/* Large lit iron bomb with riveted brass band & sparkling fuse */}
          <g transform="translate(19.5, -31)">
            <circle cx="0" cy="1" r="6.4" fill="#3a424c" stroke="#14181e" strokeWidth="1.9" />
            <path d="M-6.2,1 H6.2" stroke="#c8963e" strokeWidth="2.1" />
            <circle cx="-3" cy="1" r="0.85" fill="#fef08a" />
            <circle cx="0" cy="1" r="0.85" fill="#fef08a" />
            <circle cx="3" cy="1" r="0.85" fill="#fef08a" />
            <rect x="-2" y="-6.8" width="4" height="2.6" rx="0.8" fill="#525d69" stroke="#14181e" strokeWidth="1.1" />
            <path d="M0,-6.8 Q2.5,-11.5 6,-10" fill="none" stroke="#bfa27a" strokeWidth="1.4" strokeLinecap="round" />
            <circle cx="6.2" cy="-10.2" r="2.8" fill="#fb923c" opacity="0.88" className="animate-portal-pulse" />
            <circle cx="6.2" cy="-10.2" r="1.4" fill="#fef9c3" className="animate-portal-pulse" />
          </g>

          {/* Head + messy dark hair + cloth face mask + glowing golden eyes */}
          <circle cx="0" cy="-41.5" r="8.8" fill="#e5bd99" stroke="#221610" strokeWidth="1.9" />
          {/* Dark cloth mask covering nose & mouth */}
          <path
            d="M-8.5,-40.5 Q0,-37.5 8.5,-40.5 L7.2,-33.5 Q0,-31.5 -7.2,-33.5 Z"
            fill="#2b313a"
            stroke="#13161b"
            strokeWidth="1.6"
            strokeLinejoin="round"
          />
          {/* Intense glowing golden amber eyes */}
          <path d="M-4.6,-41.8 L-1,-41.2" stroke="#18120e" strokeWidth="2.2" strokeLinecap="round" />
          <path d="M1.4,-41.2 L5.2,-41.8" stroke="#18120e" strokeWidth="2.2" strokeLinecap="round" />
          <circle cx="-2.6" cy="-40.5" r="1.45" fill="#fbbf24" />
          <circle cx="3.2" cy="-40.5" r="1.45" fill="#fbbf24" />
          {/* Messy dark brown hair fringe */}
          <path d="M-8.5,-44 L-5,-48 L-2,-44.5 L1,-48.5 L4.5,-44 L8,-47 L8.5,-43.5 L-8.5,-43.5 Z" fill="#2c1d16" />

          {/* Pointed patched slate-blue-grey hood */}
          <path
            d="M-12.5,-38 C-14.5,-48 -10,-57 -1,-58.5 C-3,-55.5 -6,-57 -8,-55 C2,-59 10.5,-55 11.5,-45 C12,-41 11,-38 9.5,-37 C10,-43 7,-49 0,-50 C-7,-49 -10,-44 -9.5,-38 Z"
            fill="#435061"
            stroke="#141920"
            strokeWidth="2.1"
            strokeLinejoin="round"
          />
          {/* Stitched brown cloth patch on hood */}
          <path d="M-7.5,-53 L-2.5,-55 L-1,-50.5 L-6.2,-48.8 Z" fill="#6b523e" stroke="#1d1610" strokeWidth="1" />

          {/* Brass steampunk goggles resting on forehead under hood */}
          <circle cx="-3" cy="-46.8" r="3.4" fill="#b87c24" stroke="#211408" strokeWidth="1.4" />
          <circle cx="-3" cy="-46.8" r="2.1" fill="#fde047" />
          <circle cx="4.2" cy="-46.8" r="3.4" fill="#b87c24" stroke="#211408" strokeWidth="1.4" />
          <circle cx="4.2" cy="-46.8" r="2.1" fill="#fde047" />
        </g>
      </g>
    );
  }

  if (archetype === 'portal_mage') {
    // Lira — Smooth cel-shaded hooded violet & white portal/time mage matching user's reference
    return (
      <g transform={`scale(${flip}, 1)`}>
        <g className={isActive ? 'animate-hero-float' : 'animate-unit-bob'}>
          {/* Floating luminous violet crescent halo behind hood */}
          <g transform="translate(-16, -42)">
            <g className="animate-portal-pulse">
              <path
                d="M2,-13 A13,13 0 1,0 2,13 A9.5,9.5 0 1,1 2,-13 Z"
                fill="#c084fc"
                opacity="0.34"
                transform="scale(1.18)"
              />
              <path
                d="M2,-12.5 A12.5,12.5 0 1,0 2,12.5 A8.8,8.8 0 1,1 2,-12.5 Z"
                fill="#a855f7"
                stroke="#f5d0fe"
                strokeWidth="1.2"
                strokeLinejoin="round"
              />
              {/* Inner luminous crescent arc */}
              <path
                d="M-1,-8.5 A9.5,9.5 0 0,0 -1,8.5"
                fill="none"
                stroke="#f3e8ff"
                strokeWidth="1.8"
                strokeLinecap="round"
                opacity="0.88"
              />
            </g>
            {/* Floating glowing violet square rune below crescent */}
            <g transform="translate(-2, 18)" className="animate-unit-bob">
              <rect x="-4.5" y="-4.5" width="9" height="9" rx="1.5" fill="#9333ea" stroke="#f5d0fe" strokeWidth="1.2" />
              <rect x="-1.8" y="-1.8" width="3.6" height="3.6" rx="0.6" fill="#fae8ff" />
            </g>
          </g>

          {/* Back flowing cloak panel (violet-indigo with pale white inner lining) */}
          <path
            d="M-12,-31 C-24,-22 -30,-8 -33,3 L-18,1 L-10,-10 Z"
            fill="#6d5bd0"
            stroke="#1e1538"
            strokeWidth="2.1"
            strokeLinejoin="round"
            className="animate-cape-sway"
          />
          <path
            d="M-14,-24 C-22,-14 -27,-3 -29,2 L-14,2 L-9,-14 Z"
            fill="#f1eeff"
            stroke="#1e1538"
            strokeWidth="1.6"
            strokeLinejoin="round"
            className="animate-cape-sway"
          />

          {/* Right side flowing cape tail */}
          <path
            d="M8,-27 C17,-18 22,-7 24,2 L13,0 L6,-14 Z"
            fill="#5b4db8"
            stroke="#1e1538"
            strokeWidth="2"
            strokeLinejoin="round"
          />
          <path
            d="M11,-16 C16,-9 20,-2 22,2 L14,1 L9,-10 Z"
            fill="#ece8ff"
            stroke="#1e1538"
            strokeWidth="1.3"
            strokeLinejoin="round"
          />

          {/* Dark fitted legs & boots with pale lavender sole/cuff highlights */}
          <path d="M-8,-12 L-10,1 L-2,1 L-1,-12 Z" fill="#1e1830" stroke="#120d21" strokeWidth="1.9" strokeLinejoin="round" />
          <path d="M2,-12 L3,1 L11,1 L8,-12 Z" fill="#191329" stroke="#120d21" strokeWidth="1.9" strokeLinejoin="round" />
          {/* Left boot */}
          <path d="M-11,-1 L-2,-1 L-1,5 L-12,5 Z" fill="#251d3d" stroke="#110c1f" strokeWidth="1.8" strokeLinejoin="round" />
          <line x1="-11" y1="4" x2="-2" y2="4" stroke="#c4b5fd" strokeWidth="1.7" strokeLinecap="round" />
          {/* Right boot */}
          <path d="M2,-1 L11,-1 L13,5 L2,5 Z" fill="#251d3d" stroke="#110c1f" strokeWidth="1.8" strokeLinejoin="round" />
          <line x1="3" y1="4" x2="12" y2="4" stroke="#c4b5fd" strokeWidth="1.7" strokeLinecap="round" />

          {/* Dark charcoal-violet fitted tunic torso */}
          <path
            d="M-10,-32 L10,-32 L9,-11 L-9,-11 Z"
            fill="#211936"
            stroke="#110c1f"
            strokeWidth="2.1"
            strokeLinejoin="round"
          />
          {/* Subtle indigo tunic panel fold */}
          <path d="M-6,-28 L-5,-15 M6,-28 L5,-15" stroke="#43346e" strokeWidth="1.5" strokeLinecap="round" />

          {/* Diagonal chest strap with glowing cyan-blue rune */}
          <line x1="-8" y1="-30" x2="7" y2="-16" stroke="#4f467a" strokeWidth="2.8" strokeLinecap="round" />
          <circle cx="0" cy="-22.5" r="2.6" fill="#38bdf8" stroke="#1e1538" strokeWidth="1.1" />
          <circle cx="0" cy="-22.5" r="1.2" fill="#e0f2fe" />

          {/* Belt with silver-lavender square buckle */}
          <rect x="-9.8" y="-15.5" width="19.6" height="4.2" rx="1" fill="#473342" stroke="#130d1f" strokeWidth="1.5" />
          <rect x="-3.4" y="-16.2" width="6.8" height="5.6" rx="1" fill="#ddd6fe" stroke="#1e1538" strokeWidth="1.4" />
          <rect x="-1.4" y="-14.2" width="2.8" height="1.8" rx="0.4" fill="#3b2c59" />

          {/* Upper cloak mantle over shoulders */}
          <path
            d="M-14,-28 C-10,-34 10,-34 13,-28 L10,-20 C4,-24 -5,-23 -12,-18 Z"
            fill="#6b5cc4"
            stroke="#1e1538"
            strokeWidth="1.9"
            strokeLinejoin="round"
          />
          {/* Glowing circular white-and-blue shoulder orb clasp */}
          <g transform="translate(-10.5, -26)">
            <circle cx="0" cy="0" r="5.6" fill="#ede9fe" stroke="#1e1538" strokeWidth="1.6" />
            <circle cx="0" cy="0" r="3.4" fill="#38bdf8" />
            <circle cx="-1" cy="-1" r="1.2" fill="#e0f2fe" />
          </g>

          {/* Wrapped plush indigo-violet scarf around neck */}
          <path
            d="M-11.5,-32 C-6,-27 6,-27 11.5,-32 C12,-27 7,-23 -1,-23 C-9,-23 -12,-27 -11.5,-32 Z"
            fill="#7c6dd8"
            stroke="#1e1538"
            strokeWidth="1.8"
            strokeLinejoin="round"
          />
          <path d="M-7,-27.5 Q0,-25 7,-27.5" fill="none" stroke="#c4b5fd" strokeWidth="1.3" strokeLinecap="round" opacity="0.85" />

          {/* Head (pale peach face) */}
          <circle cx="1.2" cy="-40.5" r="9" fill="#f9dfd0" stroke="#1e1538" strokeWidth="1.8" />

          {/* Luminous deep violet eyes */}
          <ellipse cx="-1.6" cy="-39.5" rx="2.1" ry="2.7" fill="#4c1d95" />
          <ellipse cx="-1.6" cy="-38.8" rx="1.4" ry="1.6" fill="#a855f7" />
          <circle cx="-2.1" cy="-40.3" r="0.8" fill="#f5d0fe" />
          <ellipse cx="4.8" cy="-39.5" rx="2.1" ry="2.7" fill="#4c1d95" />
          <ellipse cx="4.8" cy="-38.8" rx="1.4" ry="1.6" fill="#a855f7" />
          <circle cx="4.3" cy="-40.3" r="0.8" fill="#f5d0fe" />

          {/* Shaggy dark indigo-black hair falling under hood */}
          <path
            d="M-9.5,-39 C-10.5,-49 -2,-53 7,-50 C11,-48 12,-43 10.5,-38 L8.5,-40 L6.8,-37.5 L4.5,-41 L2,-37.5 L-0.5,-41.5 L-3.2,-38 L-5.5,-41 L-7.8,-37 Z"
            fill="#1e1b33"
            stroke="#0e0b1a"
            strokeWidth="1.7"
            strokeLinejoin="round"
          />

          {/* Large pale periwinkle-lavender hood with crisp white fur trim */}
          <path
            d="M-13,-31 C-18,-44 -14,-59 0,-60 C11,-61 17,-52 15,-41 C13,-47 8,-52 0,-52 C-7,-52 -11,-46 -11,-39 C-11,-35 -11,-32 -13,-31 Z"
            fill="#8b7ce0"
            stroke="#1e1538"
            strokeWidth="2.1"
            strokeLinejoin="round"
          />
          {/* Subtle glowing sky-blue crystal specks on the hood */}
          <circle cx="-7.5" cy="-49.5" r="2.1" fill="#60a5fa" opacity="0.85" />
          <circle cx="-11.2" cy="-42.5" r="1.3" fill="#7dd3fc" opacity="0.9" />
          {/* Thick soft white hood trim edge */}
          <path
            d="M-12.5,-31 C-13.5,-43 -9,-53 2,-54 C9,-54.5 14,-49 15,-41.5 C12.5,-46 8,-49.5 1,-49.5 C-6,-49.5 -9.8,-44 -9.5,-38.5 C-9.4,-35 -9.5,-32 -12.5,-31 Z"
            fill="#f5f3ff"
            stroke="#1e1538"
            strokeWidth="1.6"
            strokeLinejoin="round"
          />
        </g>
      </g>
    );
  }

  if (archetype === 'bot') {
    // Bomba Ambulante — Fierce cel-shaded walking iron bomb with brass riveted belt, glowing eyes, and sizzling fuse
    return (
      <g transform={`scale(${flip}, 1)`}>
        <g className={isActive ? 'animate-hero-float' : 'animate-unit-bob'}>
          {/* Fiery ember ground glow */}
          <ellipse cx="0" cy="2" rx="13" ry="4.5" fill="#f97316" opacity="0.38" className="animate-portal-pulse" />
          {/* Chunky brass walking legs */}
          <rect x="-10" y="-7" width="6.5" height="9" rx="2.5" fill="#b45309" stroke="#181210" strokeWidth="1.9" />
          <rect x="3.5" y="-7" width="6.5" height="9" rx="2.5" fill="#92400e" stroke="#181210" strokeWidth="1.9" />
          <ellipse cx="-6" cy="2" rx="4.5" ry="2.4" fill="#451a03" stroke="#181210" strokeWidth="1.4" />
          <ellipse cx="7.5" cy="2" rx="4.5" ry="2.4" fill="#451a03" stroke="#181210" strokeWidth="1.4" />

          {/* Spherical cast-iron bomb body */}
          <circle cx="0" cy="-22" r="17" fill="#1e293b" stroke="#0f172a" strokeWidth="2.6" />
          {/* Metallic upper sheen */}
          <ellipse cx="-6" cy="-30" rx="6" ry="3.5" transform="rotate(-28 -6 -30)" fill="#475569" opacity="0.7" />
          {/* Riveted brass equatorial belt */}
          <path d="M-16.5,-20 Q0,-14 16.5,-20 L16.2,-15 Q0,-9 -16.2,-15 Z" fill="#d97706" stroke="#1c140e" strokeWidth="1.7" />
          <circle cx="-9" cy="-16" r="1.4" fill="#fef08a" />
          <circle cx="0" cy="-14.3" r="1.4" fill="#fef08a" />
          <circle cx="9" cy="-16" r="1.4" fill="#fef08a" />

          {/* Menacing bone-white skull face painted on the bomb */}
          <path
            d="M-10.5,-25 C-10.5,-34.5 10.5,-34.5 10.5,-25 C10.5,-20.5 7.2,-19 6.5,-16.5 L-6.5,-16.5 C-7.2,-19 -10.5,-20.5 -10.5,-25 Z"
            fill="#f5f0e1"
            stroke="#111827"
            strokeWidth="1.6"
            strokeLinejoin="round"
          />
          {/* Hollow dark eye sockets with blazing orange fire pupils */}
          <ellipse cx="-4.3" cy="-25.5" rx="3" ry="3.3" fill="#181210" />
          <ellipse cx="4.3" cy="-25.5" rx="3" ry="3.3" fill="#181210" />
          <circle cx="-4.3" cy="-25.3" r="1.6" fill="#f97316" className="animate-portal-pulse" />
          <circle cx="4.3" cy="-25.3" r="1.6" fill="#f97316" className="animate-portal-pulse" />
          <circle cx="-4.3" cy="-25.3" r="0.8" fill="#fef08a" />
          <circle cx="4.3" cy="-25.3" r="0.8" fill="#fef08a" />
          {/* Nasal cavity */}
          <polygon points="0,-23.2 -1.6,-20.4 1.6,-20.4" fill="#181210" />
          {/* Grinning skull teeth slits */}
          <line x1="-3.4" y1="-19" x2="-3.4" y2="-16.5" stroke="#181210" strokeWidth="1.2" />
          <line x1="0" y1="-19" x2="0" y2="-16.5" stroke="#181210" strokeWidth="1.2" />
          <line x1="3.4" y1="-19" x2="3.4" y2="-16.5" stroke="#181210" strokeWidth="1.2" />

          {/* Iron fuse collar */}
          <rect x="-5.5" y="-42" width="11" height="5.5" rx="2" fill="#475569" stroke="#0f172a" strokeWidth="2" />
          {/* Twisting lit fuse rope */}
          <path d="M0,-42 Q5,-50 12,-48" fill="none" stroke="#a88b68" strokeWidth="3.2" strokeLinecap="round" />
          {/* Sizzling bright spark flame */}
          <g className="animate-portal-pulse">
            <circle cx="13" cy="-48.5" r="5.5" fill="#f97316" opacity="0.85" />
            <circle cx="13" cy="-48.5" r="3.2" fill="#fef08a" />
            <path d="M13,-56 L14.5,-50 L20,-48.5 L14.5,-47 L13,-41 L11.5,-47 L6,-48.5 L11.5,-50 Z" fill="#fde047" />
          </g>
        </g>
      </g>
    );
  }

  if (archetype === 'beast_hound') {
    // Perro Bestia — Muscular feral wolf-hound with glowing amber runes and spiked collar
    return (
      <g transform={`scale(${flip}, 1)`}>
        <g className="animate-unit-bob">
          {/* Bushy tail */}
          <path d="M-16,-14 C-26,-20 -28,-28 -22,-31 C-19,-26 -16,-21 -12,-17 Z" fill="#4a372d" stroke="#1b120d" strokeWidth="2" strokeLinejoin="round" />
          {/* Back & front muscular legs */}
          <path d="M-14,-8 L-16,4 L-9,5 L-7,-8 Z" fill="#3b2b23" stroke="#1b120d" strokeWidth="1.9" />
          <path d="M6,-8 L7,5 L14,4 L12,-8 Z" fill="#4a372d" stroke="#1b120d" strokeWidth="1.9" />
          {/* Quadruped muscular torso */}
          <path
            d="M-16,-20 C-10,-26 8,-28 16,-20 C19,-14 16,-6 10,-6 L-12,-6 C-18,-6 -19,-14 -16,-20 Z"
            fill="#594236"
            stroke="#1b120d"
            strokeWidth="2.1"
            strokeLinejoin="round"
          />
          {/* Glowing amber runes on flank */}
          <path d="M-8,-16 L-4,-19 L-1,-14 M2,-17 L6,-13" stroke="#fbbf24" strokeWidth="1.8" strokeLinecap="round" fill="none" />
          {/* Spiked leather collar */}
          <path d="M9,-24 L17,-20 L14,-13 L6,-17 Z" fill="#7c2d12" stroke="#1b120d" strokeWidth="1.6" />
          <polygon points="10,-25 12,-29 14,-24" fill="#e2e8f0" stroke="#1b120d" strokeWidth="1" />
          <circle cx="15.5" cy="-14" r="2.8" fill="none" stroke="#eab308" strokeWidth="1.7" />
          {/* Wolf head with pointed ears & snarling fangs */}
          <path
            d="M9,-32 L13,-42 L18,-33 L24,-40 L25,-28 L31,-23 L29,-16 L18,-15 L10,-20 Z"
            fill="#594236"
            stroke="#1b120d"
            strokeWidth="2.1"
            strokeLinejoin="round"
          />
          {/* White fangs */}
          <polygon points="22,-18 24,-14 26,-18" fill="#fef9c3" />
          <polygon points="26,-19 28,-15 30,-19" fill="#fef9c3" />
          {/* Glowing amber eye */}
          <ellipse cx="20.5" cy="-26" rx="2.7" ry="1.8" fill="#fde047" stroke="#92400e" strokeWidth="0.9" />
          <circle cx="21" cy="-26" r="1" fill="#1c120d" />
          {/* Forehead rune */}
          <path d="M16,-31 L18,-28 L20,-31" stroke="#fbbf24" strokeWidth="1.5" fill="none" strokeLinecap="round" />
        </g>
      </g>
    );
  }

  if (archetype === 'beastmaster') {
    if (isBeastForm) {
      // Torin transformed — Towering muscular Hombre Bestia with glowing golden runes & crimson strap
      return (
        <g transform={`scale(${flip * 1.16}, ${1.16})`}>
          <g className="animate-unit-bob">
            {/* Ambient fiery golden aura ring behind shoulders */}
            <circle cx="0" cy="-30" r="24" fill="#f59e0b" opacity="0.16" className="animate-portal-pulse" />
            {/* Massive furred legs & claws */}
            <path d="M-11,-11 L-14,5 L-5,6 L-3,-11 Z" fill="#463329" stroke="#1a110c" strokeWidth="2" />
            <path d="M3,-11 L6,6 L14,5 L11,-11 Z" fill="#3a2a21" stroke="#1a110c" strokeWidth="2" />
            {/* Huge muscular torso & mane */}
            <path
              d="M-16,-36 L-12,-43 L12,-43 L17,-36 L14,-10 L-14,-10 Z"
              fill="#5a4134"
              stroke="#1a110c"
              strokeWidth="2.3"
              strokeLinejoin="round"
            />
            {/* Crimson rune shoulder strap across chest */}
            <path d="M-15,-34 L12,-12 L8,-8 L-17,-29 Z" fill="#b91c1c" stroke="#2b0c0c" strokeWidth="1.6" />
            <path d="M-11,-28 L-6,-24 M-2,-21 L3,-17" stroke="#fde047" strokeWidth="2" strokeLinecap="round" />
            {/* Huge clawed gauntleted arms */}
            <path d="M12,-34 L22,-25 L20,-16 L12,-21 Z" fill="#5a4134" stroke="#1a110c" strokeWidth="2" />
            <path d="M21,-20 L27,-22 M21,-17 L28,-16 M19,-15 L25,-12" stroke="#fef3c7" strokeWidth="2.2" strokeLinecap="round" />
            <path d="M-14,-32 L-22,-22 L-18,-15 L-11,-22 Z" fill="#4a352a" stroke="#1a110c" strokeWidth="2" />
            {/* Armored pauldron */}
            <path d="M-18,-38 Q-12,-44 -6,-36 L-10,-28 L-18,-31 Z" fill="#94a3b8" stroke="#1e293b" strokeWidth="1.8" />
            {/* Fierce roaring wolf head */}
            <path
              d="M-11,-44 L-14,-56 L-6,-50 L0,-58 L6,-50 L14,-56 L11,-44 L15,-39 L9,-34 L-9,-34 Z"
              fill="#4e382c"
              stroke="#1a110c"
              strokeWidth="2.2"
              strokeLinejoin="round"
            />
            {/* Glowing golden eyes */}
            <ellipse cx="-3.5" cy="-44" rx="2.4" ry="1.6" fill="#fde047" />
            <ellipse cx="4.5" cy="-44" rx="2.4" ry="1.6" fill="#fde047" />
            {/* Roaring fangs */}
            <path d="M-4,-38 L5,-38 L4,-35 L-3,-35 Z" fill="#7f1d1d" stroke="#1a110c" strokeWidth="1.1" />
            <polygon points="-2.5,-38 -1,-35.5 0.5,-38" fill="#fef9c3" />
            <polygon points="1.5,-38 3,-35.5 4.2,-38" fill="#fef9c3" />
          </g>
        </g>
      );
    }

    // Torin (human form) — Fur-mantled hunter with bone blade and tribal war paint
    return (
      <g transform={`scale(${flip}, 1)`}>
        <g className="animate-unit-bob">
          {/* Flowing dark cloak tail */}
          <path d="M-9,-30 C-20,-21 -21,-6 -15,5 L-5,2 Z" fill="#5c3a21" stroke="#1d120b" strokeWidth="2" className="animate-cape-sway" />
          {/* Bone-hilted hunting blade on back/side */}
          <path d="M10,-23 L25,-41 L28,-38 L13,-20 Z" fill="#cbd5e1" stroke="#1c1917" strokeWidth="1.8" strokeLinejoin="round" />
          <line x1="8" y1="-22" x2="14" y2="-16" stroke="#f5f0e1" strokeWidth="3.2" strokeLinecap="round" />
          {/* Boots & legs */}
          <path d="M-8,-9 L-10,4 L-3,5 L-1,-9 Z" fill="#462f1d" stroke="#1d140c" strokeWidth="2" />
          <path d="M2,-9 L4,5 L11,4 L8,-9 Z" fill="#3a2617" stroke="#1d140c" strokeWidth="2" />
          {/* Dark leather armor tunic */}
          <path d="M-10,-33 L10,-33 L10,-10 L-10,-10 Z" fill="#3f4a3c" stroke="#1a1c17" strokeWidth="2.1" strokeLinejoin="round" />
          <path d="M-8,-31 L8,-13 M8,-31 L-8,-13" stroke="#991b1b" strokeWidth="2.4" />
          {/* Wolf-fur mantle across shoulders */}
          <path
            d="M-15,-34 L-11,-27 L-6,-30 L0,-25 L6,-30 L11,-27 L15,-34 L10,-38 L-10,-38 Z"
            fill="#a89984"
            stroke="#241c15"
            strokeWidth="2"
            strokeLinejoin="round"
          />
          {/* Head */}
          <circle cx="0" cy="-42" r="8.8" fill="#f0c19a" stroke="#241810" strokeWidth="2.1" />
          {/* Tribal red war paint under eyes */}
          <line x1="-6" y1="-39.5" x2="-3" y2="-39" stroke="#b91c1c" strokeWidth="1.6" strokeLinecap="round" />
          <line x1="3" y1="-39" x2="6" y2="-39.5" stroke="#b91c1c" strokeWidth="1.6" strokeLinecap="round" />
          {/* Spiky dark chestnut hair */}
          <path
            d="M-10,-43 L-13,-50 L-6,-50 L-3,-57 L2,-51 L9,-55 L11,-48 L12,-43 C5,-49 -5,-49 -10,-43 Z"
            fill="#4b2e1e"
            stroke="#1a110b"
            strokeWidth="1.9"
            strokeLinejoin="round"
          />
          {/* Determined amber eyes */}
          <circle cx="3.6" cy="-41.5" r="1.5" fill="#d97706" stroke="#1a110b" strokeWidth="0.6" />
          <circle cx="-2" cy="-41.5" r="1.5" fill="#d97706" stroke="#1a110b" strokeWidth="0.6" />
          <path d="M-1.5,-37 Q2,-35.6 4.8,-37.2" stroke="#3b2618" strokeWidth="1.4" fill="none" strokeLinecap="round" />
        </g>
      </g>
    );
  }

  if (archetype === 'spartan') {
    // Leonidas — Spartan hoplite with bronze crested helmet, crimson cloak, round bronze shield (Λ) & spear
    return (
      <g transform={`scale(${flip}, 1)`}>
        <g className="animate-unit-bob">
          {/* Flowing crimson Spartan cape */}
          <path
            d="M-8,-31 C-23,-23 -27,-6 -21,6 L-6,2 L-2,-12 Z"
            fill="#991b1b"
            stroke="#2a0a0a"
            strokeWidth="2.1"
            strokeLinejoin="round"
            className="animate-cape-sway"
          />
          {/* Long bronze-tipped spear held across body */}
          <line x1="-18" y1="-8" x2="29" y2="-39" stroke="#5c3618" strokeWidth="3.6" strokeLinecap="round" />
          <polygon
            points="25,-36 36,-44 30,-31"
            fill="#d9a13c"
            stroke="#261706"
            strokeWidth="1.6"
            strokeLinejoin="round"
          />
          {/* Bronze greaves & sandals */}
          <path d="M-8,-9 L-10,4 L-3,5 L-1,-9 Z" fill="#b47b32" stroke="#231609" strokeWidth="2" />
          <path d="M2,-9 L4,5 L11,4 L8,-9 Z" fill="#9c6828" stroke="#231609" strokeWidth="2" />
          {/* Bronze muscle cuirass & crimson pteruges */}
          <path
            d="M-11,-32 L11,-32 L10,-11 L-10,-11 Z"
            fill="#c98e3a"
            stroke="#2b1b08"
            strokeWidth="2.1"
            strokeLinejoin="round"
          />
          <rect x="-10" y="-14" width="20" height="5" rx="1" fill="#7f1d1d" stroke="#230808" strokeWidth="1.4" />
          {/* Round bronze hoplite shield with crimson Λ emblem */}
          <g transform="translate(10, -21)">
            <ellipse cx="0" cy="0" rx="12" ry="13.5" fill="#d9a13c" stroke="#241506" strokeWidth="2.2" />
            <ellipse cx="0" cy="0" rx="9" ry="10.2" fill="#b47727" stroke="#59350b" strokeWidth="1.2" />
            <path d="M-4.5,5.5 L0,-5.5 L4.5,5.5" fill="none" stroke="#991b1b" strokeWidth="3.2" strokeLinecap="round" strokeLinejoin="round" />
          </g>
          {/* Head & Corinthian bronze helmet */}
          <circle cx="0" cy="-42" r="9" fill="#e8b891" stroke="#241610" strokeWidth="2" />
          <path
            d="M-10,-43 C-10,-53 10,-53 10,-43 L10,-37 L4,-39 L2,-43 L0,-38 L-2,-43 L-4,-39 L-10,-37 Z"
            fill="#d9a13c"
            stroke="#241506"
            strokeWidth="2"
            strokeLinejoin="round"
          />
          {/* Glowing fierce eye slits */}
          <rect x="-5.5" y="-42.5" width="3.6" height="1.8" rx="0.6" fill="#1c120d" />
          <rect x="2" y="-42.5" width="3.6" height="1.8" rx="0.6" fill="#1c120d" />
          {/* Tall crimson horsehair crest plume */}
          <path
            d="M-10,-50 C-6,-65 11,-65 14,-49 C9,-52 -2,-52 -10,-50 Z"
            fill="#b91c1c"
            stroke="#2a0a0a"
            strokeWidth="2"
            strokeLinejoin="round"
          />
          <rect x="-2.5" y="-53" width="5" height="4" rx="1" fill="#eab308" stroke="#261706" strokeWidth="1.1" />
        </g>
      </g>
    );
  }

  if (archetype === 'elemental_mage') {
    // Orin — Elemental Archmage with indigo-and-gold rune cloak, dark teal hair, prismatic staff & 4 orbiting elemental orbs
    return (
      <g transform={`scale(${flip}, 1)`}>
        <g className="animate-unit-bob">
          {/* Four orbiting elemental orbs (Fire, Water, Earth, Air) circling behind & around Orin */}
          <g transform="translate(0, -28)">
            <g className="animate-elem-orbit">
              {/* Fire orb */}
              <circle cx="-24" cy="-12" r="5" fill="#f97316" stroke="#7c2d12" strokeWidth="1.3" />
              <circle cx="-24" cy="-13" r="2.2" fill="#fef08a" />
              {/* Water orb */}
              <circle cx="24" cy="-12" r="4.8" fill="#0ea5e9" stroke="#082f49" strokeWidth="1.3" />
              <circle cx="23" cy="-13.5" r="1.9" fill="#e0f2fe" />
              {/* Earth crystal */}
              <polygon points="-18,17 -13,12 -8,17 -11,22 -16,22" fill="#84cc16" stroke="#365314" strokeWidth="1.2" />
              {/* Air swirl */}
              <circle cx="19" cy="16" r="4.6" fill="#2dd4bf" stroke="#134e4a" strokeWidth="1.3" />
              <circle cx="19" cy="16" r="2" fill="#ccfbf1" />
            </g>
          </g>

          {/* Flowing indigo & gold rune cloak */}
          <path
            d="M-11,-32 C-24,-22 -27,-4 -20,8 L-4,3 L4,3 L20,8 C24,-3 20,-20 11,-32 Z"
            fill="#312e81"
            stroke="#1e1b4b"
            strokeWidth="2.1"
            strokeLinejoin="round"
            className="animate-cape-sway"
          />
          <path
            d="M-18,4 L-12,-22 L-6,-22 L-10,5 Z M10,5 L6,-22 L12,-22 L17,4 Z"
            fill="#4338ca"
            opacity="0.72"
          />
          {/* Gold hem trim */}
          <path d="M-20,7 Q0,1 20,7" fill="none" stroke="#fbbf24" strokeWidth="2" strokeLinecap="round" />

          {/* Dark boots */}
          <path d="M-7,-6 L-9,5 L-2,5.5 L-1,-6 Z" fill="#1e293b" stroke="#0f172a" strokeWidth="1.8" />
          <path d="M1,-6 L2,5.5 L9,5 L7,-6 Z" fill="#1e293b" stroke="#0f172a" strokeWidth="1.8" />

          {/* Inner teal mage tunic & leather belt with glowing cyan buckle */}
          <path
            d="M-9.5,-30 L9.5,-30 L8,-6 L-8,-6 Z"
            fill="#155e75"
            stroke="#083344"
            strokeWidth="1.9"
            strokeLinejoin="round"
          />
          <rect x="-9" y="-15" width="18" height="3.8" rx="1" fill="#5c3618" stroke="#24140a" strokeWidth="1.2" />
          <polygon points="0,-16.5 3.4,-13.1 0,-9.7 -3.4,-13.1" fill="#38bdf8" stroke="#082f49" strokeWidth="1.1" />

          {/* High indigo mage collar with gold clasp */}
          <path
            d="M-12.5,-32 Q0,-23 12.5,-32 L10.5,-37 Q0,-30 -10.5,-37 Z"
            fill="#4338ca"
            stroke="#1e1b4b"
            strokeWidth="1.9"
            strokeLinejoin="round"
          />
          <path d="M-10,-31 Q0,-25 10,-31" fill="none" stroke="#fbbf24" strokeWidth="1.6" />
          <circle cx="0" cy="-29.5" r="2.8" fill="#fbbf24" stroke="#78350f" strokeWidth="1.1" />

          {/* Wooden arcane staff with prismatic crystal held forward */}
          <path
            d="M15,6 L18,-44 C18,-51 12,-53 10,-48 C9,-45 11,-43 13,-44"
            fill="none"
            stroke="#5c3618"
            strokeWidth="3.6"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
          <path
            d="M18,-44 C24,-49 23,-56 17,-57"
            fill="none"
            stroke="#78350f"
            strokeWidth="3"
            strokeLinecap="round"
          />
          {/* Prismatic glowing crystal at top of staff */}
          <g transform="translate(17, -49)" className="animate-portal-pulse">
            <polygon points="0,-8.5 5.8,-1 0,7.5 -5.8,-1" fill="#67e8f9" stroke="#1e1b4b" strokeWidth="1.4" />
            <polygon points="0,-8.5 5.8,-1 0,-1" fill="#f472b6" opacity="0.82" />
            <polygon points="-5.8,-1 0,-1 0,7.5" fill="#fde047" opacity="0.82" />
            <circle cx="0" cy="-1" r="2" fill="#ffffff" />
          </g>

          {/* Head, confident teal eyes & spiky dark teal hair */}
          <circle cx="0" cy="-42.5" r="8.8" fill="#f1c7a5" stroke="#231610" strokeWidth="1.9" />
          <path d="M-4.8,-43.2 L-1.4,-42.6 M1.4,-42.6 L4.8,-43.2" stroke="#18120e" strokeWidth="2.1" strokeLinecap="round" />
          <circle cx="-3" cy="-41" r="1.4" fill="#14b8a6" />
          <circle cx="3" cy="-41" r="1.4" fill="#14b8a6" />
          <path d="M-2.2,-37.5 Q0,-36.2 2.2,-37.5" fill="none" stroke="#7c4f32" strokeWidth="1.3" strokeLinecap="round" />
          {/* Spiky dark teal anime hair */}
          <path
            d="M-10.5,-42 C-12,-50 -8,-57 -1,-57.5 C3,-59 9.5,-56 10.5,-48 C12,-46 11,-42 9.5,-41 L7.5,-45.5 L4.5,-43 L2,-48 L-1,-43.5 L-4,-47.5 L-6.8,-43.5 L-9,-45 Z"
            fill="#0f4c5c"
            stroke="#08242b"
            strokeWidth="1.9"
            strokeLinejoin="round"
          />
          <path d="M-5,-53 L-1,-55 L4,-52" fill="none" stroke="#2dd4bf" strokeWidth="1.3" opacity="0.6" />
        </g>
      </g>
    );
  }

  if (archetype === 'ninja_assassin' || archetype === 'shadow_clone') {
    const isClone = archetype === 'shadow_clone';
    return (
      <g transform={`scale(${flip}, 1)`} opacity={isClone ? 0.78 : 1}>
        <g className="animate-unit-bob">
          {/* Flowing shadow aura for clone */}
          {isClone && (
            <ellipse
              cx="0"
              cy="-24"
              rx="18"
              ry="28"
              fill="#4c1d95"
              fillOpacity="0.28"
              className="animate-portal-pulse"
            />
          )}

          {/* Long flowing crimson / violet ninja scarf trailing behind */}
          <path
            d="M-5,-34 C-18,-36 -26,-27 -24,-15 C-19,-21 -14,-23 -7,-25 Z"
            fill={isClone ? '#7c3aed' : '#dc2626'}
            stroke={isClone ? '#1e1b4b' : '#450a0a'}
            strokeWidth="1.7"
            strokeLinejoin="round"
            className="animate-cape-sway"
          />
          <path
            d="M-7,-30 C-19,-26 -24,-14 -20,-4 C-15,-12 -11,-17 -5,-22 Z"
            fill={isClone ? '#5b21b6' : '#991b1b'}
            stroke={isClone ? '#1e1b4b' : '#450a0a'}
            strokeWidth="1.4"
            strokeLinejoin="round"
            className="animate-cape-sway"
          />

          {/* Agile ninja legs & armored shinobi boots */}
          <path
            d="M-7,-12 L-10,4 L-3.5,5 L-1.5,-12 Z"
            fill={isClone ? '#1e1b4b' : '#18181b'}
            stroke="#09090b"
            strokeWidth="1.8"
            strokeLinejoin="round"
          />
          <path
            d="M2,-12 L4.5,5 L10.5,4 L8,-12 Z"
            fill={isClone ? '#1e1b4b' : '#27272a'}
            stroke="#09090b"
            strokeWidth="1.8"
            strokeLinejoin="round"
          />
          {/* Crimson/violet leg wraps */}
          <path d="M-9,-2 L-3.5,-1.5 M4.2,-1.5 L9.8,-2" stroke={isClone ? '#a78bfa' : '#ef4444'} strokeWidth="1.8" />
          <path d="M-9.5,2 L-3.5,2.5 M4.5,2.5 L10.2,2" stroke={isClone ? '#a78bfa' : '#dc2626'} strokeWidth="1.6" />

          {/* Secondary katana sheath angled across back */}
          <line
            x1="-14"
            y1="-42"
            x2="9"
            y2="-15"
            stroke={isClone ? '#312e81' : '#3f3f46'}
            strokeWidth="3.2"
            strokeLinecap="round"
          />
          <line x1="-14" y1="-42" x2="-10" y2="-37" stroke={isClone ? '#c4b5fd' : '#dc2626'} strokeWidth="2.8" />

          {/* Sleek female shinobi tunic & crimson sash */}
          <path
            d="M-8.5,-32 L8.5,-32 L7.2,-11 L-7.2,-11 Z"
            fill={isClone ? '#2e1065' : '#1f2937'}
            stroke={isClone ? '#0f0a24' : '#09090b'}
            strokeWidth="1.9"
            strokeLinejoin="round"
          />
          {/* Diagonal crimson/violet trim */}
          <path d="M-6,-31 L6,-15" stroke={isClone ? '#8b5cf6' : '#dc2626'} strokeWidth="2.2" strokeLinecap="round" />
          {/* Waist sash & silver kunai buckle */}
          <rect
            x="-8.5"
            y="-16"
            width="17"
            height="4"
            rx="1.2"
            fill={isClone ? '#7c3aed' : '#b91c1c'}
            stroke={isClone ? '#1e1b4b' : '#450a0a'}
            strokeWidth="1.3"
          />
          <polygon points="0,-16.5 3.2,-14 0,-11.5 -3.2,-14" fill={isClone ? '#e9d5ff' : '#fca5a5'} stroke="#09090b" strokeWidth="1" />

          {/* Raised crimson-edged katana blade held ready */}
          <path
            d="M8,-20 L25,-43 L27,-41 L11,-17 Z"
            fill={isClone ? '#c4b5fd' : '#e2e8f0'}
            stroke={isClone ? '#4c1d95' : '#0f172a'}
            strokeWidth="1.3"
            strokeLinejoin="round"
          />
          <path
            d="M10.5,-18.5 L25.5,-42"
            stroke={isClone ? '#8b5cf6' : '#ef4444'}
            strokeWidth="1.3"
            opacity="0.9"
          />
          {/* Katana guard */}
          <ellipse cx="9" cy="-19" rx="3.8" ry="1.8" transform="rotate(-48 9 -19)" fill={isClone ? '#a78bfa' : '#d97706'} stroke="#09090b" strokeWidth="1.1" />

          {/* High ninja scarf/collar */}
          <path
            d="M-10,-33 Q0,-26 10,-33 L9,-38 Q0,-33 -9,-38 Z"
            fill={isClone ? '#6d28d9' : '#b91c1c'}
            stroke={isClone ? '#1e1b4b' : '#450a0a'}
            strokeWidth="1.7"
            strokeLinejoin="round"
          />

          {/* High dark ponytail swinging behind head */}
          <path
            d="M-4,-49 C-16,-54 -22,-45 -20,-34 C-15,-39 -12,-43 -7,-44 Z"
            fill={isClone ? '#1e1b4b' : '#18181b'}
            stroke={isClone ? '#4c1d95' : '#09090b'}
            strokeWidth="1.7"
            strokeLinejoin="round"
            className="animate-cape-sway"
          />
          {/* Hair tie */}
          <circle cx="-6" cy="-48" r="2.2" fill={isClone ? '#c4b5fd' : '#ef4444'} stroke="#09090b" strokeWidth="1" />

          {/* Head with lower ninja face mask & fierce glowing eyes */}
          <circle cx="0" cy="-43.5" r="8.4" fill={isClone ? '#3b0764' : '#f1c7a5'} stroke={isClone ? '#1e1b4b' : '#1f1612'} strokeWidth="1.8" />
          {/* Dark shinobi mask covering nose/mouth */}
          <path
            d="M-8.2,-42.5 Q0,-39 8.2,-42.5 L7.2,-36.5 Q0,-33.5 -7.2,-36.5 Z"
            fill={isClone ? '#1e1b4b' : '#18181b'}
            stroke="#09090b"
            strokeWidth="1.4"
            strokeLinejoin="round"
          />
          {/* Sharp glowing eyes */}
          <path d="M-5,-44.2 L-1.5,-43.4 M1.5,-43.4 L5,-44.2" stroke={isClone ? '#d8b4fe' : '#111827'} strokeWidth="1.7" strokeLinecap="round" />
          <ellipse cx="-3.1" cy="-42.9" rx="1.45" ry="1.15" fill={isClone ? '#e9d5ff' : '#ef4444'} />
          <ellipse cx="3.1" cy="-42.9" rx="1.45" ry="1.15" fill={isClone ? '#e9d5ff' : '#ef4444'} />
          <circle cx="-2.8" cy="-43.1" r="0.5" fill="#ffffff" />
          <circle cx="3.4" cy="-43.1" r="0.5" fill="#ffffff" />

          {/* Sleek ninja hair bangs & crimson/violet headband */}
          <path
            d="M-9.2,-44.5 C-10,-52 -5,-56 0,-56.2 C5.5,-56 9.8,-51.5 9.2,-44.5 L6,-47.5 L2.5,-45.5 L0,-48.2 L-3,-45.5 L-6.2,-47.2 Z"
            fill={isClone ? '#0f172a' : '#18181b'}
            stroke={isClone ? '#4c1d95' : '#09090b'}
            strokeWidth="1.7"
            strokeLinejoin="round"
          />
          {/* Headband ribbon */}
          <path d="M-8.8,-47.8 Q0,-49.8 8.8,-47.8" fill="none" stroke={isClone ? '#a78bfa' : '#dc2626'} strokeWidth="2.4" strokeLinecap="round" />
          <rect x="-3.4" y="-49.8" width="6.8" height="3.2" rx="0.8" fill={isClone ? '#ddd6fe' : '#cbd5e1'} stroke="#09090b" strokeWidth="1" />
        </g>
      </g>
    );
  }

  if (archetype === 'blood_dancer') {
    return (
      <g transform={`scale(${flip}, 1)`}>
        <g className="animate-unit-bob">
          {/* Swirling Sacrier crimson blood-energy aura ring behind body */}
          <ellipse
            cx="0"
            cy="-25"
            rx="21"
            ry="9"
            transform="rotate(-14 0 -25)"
            fill="none"
            stroke="#e11d48"
            strokeWidth="2.4"
            strokeOpacity="0.8"
            strokeDasharray="16 8"
            className="animate-portal-pulse"
          />
          <ellipse
            cx="0"
            cy="-18"
            rx="17"
            ry="6.5"
            transform="rotate(16 0 -18)"
            fill="none"
            stroke="#f59e0b"
            strokeWidth="1.6"
            strokeOpacity="0.72"
            strokeDasharray="10 7"
            className="animate-portal-pulse"
          />

          {/* Loose crimson & black capoeira abadá trousers in dynamic ginga stance */}
          <path
            d="M-8,-14 L-15,3 L-6.5,5.5 L-1.5,-11 Z"
            fill="#18181b"
            stroke="#09090b"
            strokeWidth="1.9"
            strokeLinejoin="round"
          />
          <path
            d="M2,-12 L6.5,5.5 L15,2.5 L9.5,-14 Z"
            fill="#27272a"
            stroke="#09090b"
            strokeWidth="1.9"
            strokeLinejoin="round"
          />
          {/* Crimson side stripes on capoeira pants */}
          <path d="M-11,-9 L-13,2.5" stroke="#e11d48" strokeWidth="2.4" strokeLinecap="round" />
          <path d="M8.5,-9.5 L12.8,2" stroke="#e11d48" strokeWidth="2.4" strokeLinecap="round" />
          {/* Athletic breakdance high-top sneakers */}
          <path d="M-16,3 L-7,5 L-6,7.5 L-15.5,6.8 Z" fill="#dc2626" stroke="#09090b" strokeWidth="1.4" strokeLinejoin="round" />
          <path d="M6.5,5 L15.5,2.2 L16,5.2 L7,7.5 Z" fill="#dc2626" stroke="#09090b" strokeWidth="1.4" strokeLinejoin="round" />
          <path d="M-15.5,6.5 L-6.5,7.2 M7,7.2 L15.8,5" stroke="#fef3c7" strokeWidth="1.3" strokeLinecap="round" />

          {/* Athletic sleeveless crimson/black torso */}
          <path
            d="M-9,-33 L9,-33 L8.2,-13 L-8.2,-13 Z"
            fill="#9f1239"
            stroke="#09090b"
            strokeWidth="1.9"
            strokeLinejoin="round"
          />
          {/* Black geometric streetwear vest stripes */}
          <path d="M-5.5,-32.5 L0,-23 L5.5,-32.5" fill="none" stroke="#18181b" strokeWidth="3.2" strokeLinejoin="round" />
          <path d="M-7.5,-22 L7.5,-22" stroke="#f59e0b" strokeWidth="1.2" opacity="0.65" />

          {/* Golden-red capoeira corda waist belt with trailing knot */}
          <rect
            x="-9.2"
            y="-16.5"
            width="18.4"
            height="4"
            rx="1.5"
            fill="#f59e0b"
            stroke="#451a03"
            strokeWidth="1.3"
          />
          <path
            d="M-4,-12.5 C-9,-7 -11,-3 -10,0"
            fill="none"
            stroke="#e11d48"
            strokeWidth="2.8"
            strokeLinecap="round"
            className="animate-cape-sway"
          />
          <path
            d="M-2,-12.5 C-5,-7 -6,-2 -4,1"
            fill="none"
            stroke="#f59e0b"
            strokeWidth="2.1"
            strokeLinecap="round"
            className="animate-cape-sway"
          />

          {/* Dynamic muscular breakdance arms with glowing blood-wrapped hands */}
          <path
            d="M-9,-31 L-17,-22 L-13,-16"
            fill="none"
            stroke="#7c472e"
            strokeWidth="5.2"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
          <path
            d="M9,-31 L18,-36 L22,-27"
            fill="none"
            stroke="#7c472e"
            strokeWidth="5.2"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
          {/* Crimson blood-soaked wrist wraps */}
          <path d="M-15.5,-19.5 L-12.5,-16" stroke="#e11d48" strokeWidth="4.2" strokeLinecap="round" />
          <path d="M19.5,-32.5 L22,-27" stroke="#e11d48" strokeWidth="4.2" strokeLinecap="round" />
          {/* Swirling energy whip from raised fist */}
          <path
            d="M22,-27 C27,-31 28,-38 22,-42 C18,-44 15,-40 16,-36"
            fill="none"
            stroke="#fb7185"
            strokeWidth="2.2"
            strokeLinecap="round"
            className="animate-portal-pulse"
          />

          {/* Braided dark hair sweeping dynamically */}
          <path
            d="M-6,-49 C-14,-53 -19,-46 -18,-38 C-14,-41 -11,-43 -7,-44 Z"
            fill="#18181b"
            stroke="#09090b"
            strokeWidth="1.7"
            strokeLinejoin="round"
            className="animate-cape-sway"
          />
          <circle cx="-13.5" cy="-46.5" r="1.4" fill="#f59e0b" />
          <circle cx="-15.8" cy="-42.5" r="1.3" fill="#e11d48" />

          {/* Head with confident grin & glowing ruby-red Sacrier eyes */}
          <circle cx="0" cy="-43.5" r="8.6" fill="#8d5538" stroke="#1f1612" strokeWidth="1.8" />
          {/* Confident grin */}
          <path d="M-3.5,-39.5 Q0.5,-36.8 4.4,-39.8" fill="#fef2f2" stroke="#1f1612" strokeWidth="1.2" strokeLinecap="round" />
          {/* Glowing ruby eyes */}
          <path d="M-5.2,-44.4 L-1.4,-43.4 M1.4,-43.4 L5.2,-44.4" stroke="#09090b" strokeWidth="1.6" strokeLinecap="round" />
          <ellipse cx="-3.1" cy="-42.8" rx="1.5" ry="1.2" fill="#f43f5e" />
          <ellipse cx="3.1" cy="-42.8" rx="1.5" ry="1.2" fill="#f43f5e" />
          <circle cx="-2.7" cy="-43" r="0.55" fill="#fff1f2" />
          <circle cx="3.5" cy="-43" r="0.55" fill="#fff1f2" />

          {/* Thick braided crown hair with gold & crimson beads */}
          <path
            d="M-9.5,-44.5 C-10,-53 -4,-57 1,-56.5 C6.5,-56 10.2,-51 9.5,-44.5 L6.5,-47.8 L3,-45.6 L0,-48.6 L-3.2,-45.8 L-6.4,-47.8 Z"
            fill="#18181b"
            stroke="#09090b"
            strokeWidth="1.7"
            strokeLinejoin="round"
          />
          <circle cx="4.5" cy="-49.5" r="1.35" fill="#f59e0b" />
          <circle cx="-4.2" cy="-50.2" r="1.25" fill="#e11d48" />
        </g>
      </g>
    );
  }

  if (archetype === 'reaction_mage') {
    return (
      <g transform={`scale(${flip}, 1)`}>
        <g className="animate-hero-float">
          {/* Orbiting alchemy runes & 4 tiny elemental spheres (Fire, Water, Earth, Air) */}
          <g className="animate-portal-pulse">
            <ellipse cx="0" cy="-28" rx="22" ry="9" fill="none" stroke="#a78bfa" strokeWidth="1.4" strokeDasharray="8 6" opacity="0.7" />
            <circle cx="-21" cy="-27" r="3.4" fill="#ef4444" stroke="#fef2f2" strokeWidth="1.1" />
            <circle cx="21" cy="-31" r="3.4" fill="#0ea5e9" stroke="#e0f2fe" strokeWidth="1.1" />
            <circle cx="-15" cy="-14" r="3" fill="#22c55e" stroke="#dcfce7" strokeWidth="1" />
            <circle cx="17" cy="-15" r="3" fill="#2dd4bf" stroke="#ccfbf1" strokeWidth="1" />
          </g>

          {/* Alchemical staff held on right side with glowing acid-violet prism */}
          <line x1="12" y1="3" x2="17" y2="-45" stroke="#4c1d95" strokeWidth="3.2" strokeLinecap="round" />
          <polygon points="17,-56 22,-47 17,-39 12,-47" fill="#a855f7" stroke="#f3e8ff" strokeWidth="1.4" />
          <circle cx="17" cy="-47.5" r="2.8" fill="#84cc16" opacity="0.95" />

          {/* Flowing royal violet & gold alchemy cloak */}
          <path
            d="M-11,-31 Q0,-34 11,-31 L14,2 Q0,8 -14,2 Z"
            fill="#5b21b6"
            stroke="#1e1b4b"
            strokeWidth="2"
            strokeLinejoin="round"
          />
          {/* Inner dark indigo robe with golden alchemy trim */}
          <path d="M-5.5,-29 L5.5,-29 L7.5,2 L-7.5,2 Z" fill="#2e1065" stroke="#1e1b4b" strokeWidth="1.2" />
          <path d="M0,-28 L0,2" stroke="#fbbf24" strokeWidth="1.6" />
          <path d="M-9,-28 Q0,-24 9,-28" fill="none" stroke="#fbbf24" strokeWidth="1.8" strokeLinecap="round" />
          <polygon points="0,-24 3.5,-20 0,-16 -3.5,-20" fill="#84cc16" stroke="#1e1b4b" strokeWidth="1" />

          {/* High flared violet mage collar */}
          <path
            d="M-12,-33 L-10,-40 Q0,-36 10,-40 L12,-33 Q0,-28 -12,-33 Z"
            fill="#6d28d9"
            stroke="#fbbf24"
            strokeWidth="1.3"
            strokeLinejoin="round"
          />

          {/* Face with sharp violet eyes & confident smile */}
          <circle cx="0" cy="-43.5" r="8.2" fill="#f6d6c1" stroke="#1e1b4b" strokeWidth="1.7" />
          <ellipse cx="-2.9" cy="-43.1" rx="1.4" ry="1.15" fill="#7c3aed" />
          <ellipse cx="2.9" cy="-43.1" rx="1.4" ry="1.15" fill="#7c3aed" />
          <circle cx="-2.6" cy="-43.4" r="0.5" fill="#f5f3ff" />
          <circle cx="3.2" cy="-43.4" r="0.5" fill="#f5f3ff" />
          <path d="M-2.2,-39 Q0.2,-37.4 2.6,-39.2" fill="none" stroke="#4c1d95" strokeWidth="1.2" strokeLinecap="round" />

          {/* Silver-white bob hair */}
          <path
            d="M-10,-43 C-11,-53 -5.5,-56.5 0,-56.5 C5.8,-56.5 11,-53 10,-43 C9.2,-37 7.6,-34.5 6,-34 L5.5,-44 L2.2,-46.5 L0,-44.5 L-2.5,-46.8 L-5.8,-44 L-6,-34 C-7.8,-34.5 -9.3,-37 -10,-43 Z"
            fill="#e2e8f0"
            stroke="#334155"
            strokeWidth="1.5"
            strokeLinejoin="round"
          />
          {/* Glowing violet alchemical circlet */}
          <path d="M-8.8,-47.8 Q0,-44.5 8.8,-47.8" fill="none" stroke="#c084fc" strokeWidth="2.1" strokeLinecap="round" />
          <polygon points="0,-48.2 2.4,-45.2 0,-42.5 -2.4,-45.2" fill="#84cc16" stroke="#4c1d95" strokeWidth="0.9" />
        </g>
      </g>
    );
  }

  if (archetype === 'wind_monk') {
    return (
      <g transform={`scale(${flip}, 1)`}>
        <g className="animate-hero-float">
          {/* Swirling cyan wind aura & floating jade leaves */}
          <g className="animate-portal-pulse">
            <ellipse cx="0" cy="-18" rx="23" ry="8" fill="none" stroke="#5eead4" strokeWidth="1.5" strokeDasharray="10 6" opacity="0.82" />
            <ellipse cx="0" cy="-34" rx="18" ry="6" fill="none" stroke="#ccfbf1" strokeWidth="1.1" strokeDasharray="7 7" opacity="0.68" />
            <path d="M-21,-26 Q-17,-31 -13,-27 Q-17,-23 -21,-26 Z" fill="#86efac" stroke="#0f766e" strokeWidth="0.9" />
            <path d="M16,-36 Q20,-40 23,-36 Q20,-33 16,-36 Z" fill="#bbf7d0" stroke="#0f766e" strokeWidth="0.9" />
            <path d="M19,-14 Q23,-17 25,-13 Q21,-11 19,-14 Z" fill="#99f6e4" stroke="#0f766e" strokeWidth="0.8" />
          </g>

          {/* Billowing cyan silk wind ribbons trailing behind */}
          <path
            d="M-6,-34 C-20,-42 -28,-32 -23,-22 C-20,-17 -14,-19 -17,-26 C-19,-31 -13,-35 -6,-31 Z"
            fill="#22d3ee"
            stroke="#0e7490"
            strokeWidth="1.4"
            className="animate-cape-sway"
          />
          <path
            d="M6,-34 C20,-43 29,-34 25,-22 C23,-17 17,-18 19,-25 C21,-31 14,-35 6,-31 Z"
            fill="#67e8f9"
            stroke="#0e7490"
            strokeWidth="1.3"
            className="animate-cape-sway"
          />

          {/* Flowing ivory-white & jade monk boots & dynamic stance legs */}
          <path d="M-8,-12 L-12,2 L-4,4 L-2,-11 Z" fill="#0f766e" stroke="#115e59" strokeWidth="1.6" strokeLinejoin="round" />
          <path d="M2,-12 L6,3 L12,1 L8,-11 Z" fill="#115e59" stroke="#042f2e" strokeWidth="1.6" strokeLinejoin="round" />
          <path d="M-12,1 L-4,4 L-3,6 L-13,4 Z" fill="#fef3c7" stroke="#78350f" strokeWidth="1.1" />
          <path d="M5,2 L12,0 L13,3 L6,5 Z" fill="#fef3c7" stroke="#78350f" strokeWidth="1.1" />

          {/* Wide flowing ivory-white and jade monk robe */}
          <path
            d="M-11,-32 Q0,-35 11,-32 L14,-6 Q0,1 -14,-6 Z"
            fill="#f0fdfa"
            stroke="#0f766e"
            strokeWidth="1.9"
            strokeLinejoin="round"
          />
          {/* Jade cross-collar sash & golden waist rope */}
          <path d="M-7,-32 L2,-18 L8,-32" fill="none" stroke="#14b8a6" strokeWidth="3.2" strokeLinecap="round" strokeLinejoin="round" />
          <path d="M-10,-16 Q0,-12 10,-16" fill="none" stroke="#f59e0b" strokeWidth="3.2" strokeLinecap="round" />
          <path d="M2,-14 L7,-6" stroke="#2dd4bf" strokeWidth="2.8" strokeLinecap="round" />
          <path d="M0,-14 L-4,-5" stroke="#2dd4bf" strokeWidth="2.4" strokeLinecap="round" />

          {/* Wide flared martial arts sleeves & golden wrist wraps */}
          <path d="M-10,-30 L-19,-21 L-13,-14 L-8,-23 Z" fill="#ccfbf1" stroke="#0f766e" strokeWidth="1.5" strokeLinejoin="round" />
          <path d="M10,-30 L20,-22 L14,-14 L8,-23 Z" fill="#5eead4" stroke="#0f766e" strokeWidth="1.5" strokeLinejoin="round" />
          <circle cx="-16" cy="-18" r="2.7" fill="#f3c6a5" stroke="#78350f" strokeWidth="1.1" />
          <circle cx="17" cy="-18" r="2.7" fill="#f3c6a5" stroke="#78350f" strokeWidth="1.1" />

          {/* Face with sharp teal eyes & confident grin */}
          <circle cx="0" cy="-43.5" r="8.1" fill="#f4cfa8" stroke="#134e4a" strokeWidth="1.7" />
          <ellipse cx="-2.8" cy="-43.2" rx="1.4" ry="1.1" fill="#0d9488" />
          <ellipse cx="2.9" cy="-43.2" rx="1.4" ry="1.1" fill="#0d9488" />
          <circle cx="-2.5" cy="-43.5" r="0.5" fill="#f0fdfa" />
          <circle cx="3.2" cy="-43.5" r="0.5" fill="#f0fdfa" />
          <path d="M-2.2,-39 Q0.3,-37.4 2.8,-39.2" fill="none" stroke="#78350f" strokeWidth="1.2" strokeLinecap="round" />

          {/* Wind-swept silver-white hair */}
          <path
            d="M-10,-43 C-12,-53 -5,-57 1,-56.5 C6,-56 12,-52 10.5,-44 L14,-48 L8.5,-49 L11,-54 L3.5,-54 L0,-59 L-4.5,-53 L-11,-51 L-7.5,-46 L-12,-42 Z"
            fill="#f1f5f9"
            stroke="#334155"
            strokeWidth="1.5"
            strokeLinejoin="round"
          />
          {/* Bamboo headband */}
          <path d="M-8.6,-47.5 Q0,-45 8.8,-47.8" fill="none" stroke="#d9a13c" strokeWidth="2.4" strokeLinecap="round" />
          <line x1="-3" y1="-47.6" x2="-3" y2="-45.2" stroke="#78350f" strokeWidth="1" />
          <line x1="3" y1="-47.6" x2="3" y2="-45.2" stroke="#78350f" strokeWidth="1" />
        </g>
      </g>
    );
  }

  if (archetype === 'colt_coffin') {
    return (
      <g>
        <g className="animate-unit-bob">
          {/* Eerie crimson spectral ground mist */}
          <ellipse cx="0" cy="4" rx="22" ry="9" fill="#450a0a" opacity="0.72" />
          <ellipse cx="0" cy="2" rx="18" ry="7" fill="none" stroke="#ef4444" strokeWidth="1.5" strokeDasharray="6 4" className="animate-portal-pulse" />
          {/* Iron chain shackle rings on sides */}
          <circle cx="-16" cy="-18" r="4.5" fill="none" stroke="#94a3b8" strokeWidth="2.4" />
          <circle cx="16" cy="-18" r="4.5" fill="none" stroke="#94a3b8" strokeWidth="2.4" />
          {/* Gothic hexagonal coffin body */}
          <polygon
            points="-9,-46 9,-46 16,-28 11,4 -11,4 -16,-28"
            fill="#3b2217"
            stroke="#160c08"
            strokeWidth="2.4"
            strokeLinejoin="round"
          />
          {/* Inner lid bevel */}
          <polygon
            points="-6.5,-42 6.5,-42 12,-27 8,0 -8,0 -12,-27"
            fill="#573122"
            stroke="#92400e"
            strokeWidth="1.3"
            strokeLinejoin="round"
          />
          {/* Crossed brass bands & glowing cursed seal */}
          <line x1="-13" y1="-27" x2="13" y2="-27" stroke="#d9a13c" strokeWidth="2.5" />
          <line x1="-9" y1="-8" x2="9" y2="-8" stroke="#d9a13c" strokeWidth="2" />
          <path d="M0,-36 L0,-16 M-5,-30 L5,-30" stroke="#f87171" strokeWidth="2.6" strokeLinecap="round" className="animate-portal-pulse" />
          <circle cx="0" cy="-30" r="2.6" fill="#fef08a" />
          {/* Brass corner rivets */}
          <circle cx="-6" cy="-41" r="1.3" fill="#fbbf24" />
          <circle cx="6" cy="-41" r="1.3" fill="#fbbf24" />
          <circle cx="-7" cy="-1" r="1.3" fill="#fbbf24" />
          <circle cx="7" cy="-1" r="1.3" fill="#fbbf24" />
        </g>
      </g>
    );
  }

  if (archetype === 'spore_necromancer') {
    return (
      <g transform={`scale(${flip}, 1)`}>
        <g className="animate-hero-float">
          {/* Drifting toxic green & purple spore aura */}
          <g className="animate-portal-pulse">
            <ellipse cx="0" cy="2" rx="22" ry="8" fill="#1a2e05" opacity="0.65" />
            <ellipse cx="0" cy="-16" rx="21" ry="8" fill="none" stroke="#84cc16" strokeWidth="1.3" strokeDasharray="5 6" opacity="0.72" />
            <circle cx="-18" cy="-32" r="2.2" fill="#a3e635" />
            <circle cx="19" cy="-24" r="1.9" fill="#c084fc" />
            <circle cx="-14" cy="-48" r="1.7" fill="#4ade80" />
            <circle cx="15" cy="-46" r="2.1" fill="#a3e635" />
          </g>

          {/* Wooden skull staff */}
          <path d="M16,4 L18,-48" stroke="#451a03" strokeWidth="3.4" strokeLinecap="round" />
          <path d="M16,4 L18,-48" stroke="#78350f" strokeWidth="1.8" strokeLinecap="round" />
          <circle cx="18" cy="-50" r="6.2" fill="#e7e5e4" stroke="#292524" strokeWidth="1.5" />
          <circle cx="16.1" cy="-50.5" r="1.5" fill="#84cc16" />
          <circle cx="19.9" cy="-50.5" r="1.5" fill="#84cc16" />
          <path d="M16.5,-46.5 L19.5,-46.5" stroke="#292524" strokeWidth="1.2" />

          {/* Tattered plum & moss necromancer robe */}
          <path
            d="M-12,-30 Q0,-34 12,-30 L16,2 L7,-2 L0,4 L-7,-2 L-16,2 Z"
            fill="#4a1d35"
            stroke="#1f1119"
            strokeWidth="2"
            strokeLinejoin="round"
            className="animate-cape-sway"
          />
          <path
            d="M-9,-30 Q0,-33 9,-30 L10,-4 Q0,2 -10,-4 Z"
            fill="#3f6212"
            stroke="#1a2e05"
            strokeWidth="1.6"
            strokeLinejoin="round"
          />
          {/* Thorny emerald vine sash */}
          <path d="M-11,-14 Q0,-9 11,-14" fill="none" stroke="#4ade80" strokeWidth="2.4" strokeLinecap="round" />
          <path d="M-8,-28 L4,-12" stroke="#84cc16" strokeWidth="1.6" strokeLinecap="round" />

          {/* Bioluminescent purple mushrooms sprouting on shoulders */}
          <path d="M-13,-28 L-15,-37" stroke="#e9d5ff" strokeWidth="2.2" strokeLinecap="round" />
          <ellipse cx="-15" cy="-38" rx="6.2" ry="3.4" fill="#9333ea" stroke="#3b0764" strokeWidth="1.3" />
          <circle cx="-17" cy="-39" r="1" fill="#f3e8ff" />
          <circle cx="-13" cy="-38" r="0.9" fill="#d8b4fe" />
          <path d="M10,-28 L12,-35" stroke="#e9d5ff" strokeWidth="1.8" strokeLinecap="round" />
          <ellipse cx="12" cy="-36" rx="4.6" ry="2.6" fill="#a855f7" stroke="#3b0764" strokeWidth="1.2" />

          {/* Hood & bone mask with glowing emerald eyes */}
          <path
            d="M-11,-34 C-13,-47 -6,-56 0,-57 C7,-56 13,-47 11,-34 C7,-31 -7,-31 -11,-34 Z"
            fill="#3f6212"
            stroke="#1a2e05"
            strokeWidth="1.8"
            strokeLinejoin="round"
          />
          <polygon points="-7,-45 0,-53 7,-45 5,-35 0,-32 -5,-35" fill="#e7e5e4" stroke="#292524" strokeWidth="1.5" strokeLinejoin="round" />
          <ellipse cx="-2.8" cy="-42.5" rx="1.7" ry="1.3" fill="#84cc16" />
          <ellipse cx="2.8" cy="-42.5" rx="1.7" ry="1.3" fill="#84cc16" />
          {/* Crown of thorns */}
          <path d="M-9,-47 L-4,-52 L0,-48 L4,-53 L9,-47" fill="none" stroke="#4ade80" strokeWidth="2" strokeLinejoin="round" />
        </g>
      </g>
    );
  }

  if (archetype === 'tide_crossbow') {
    return (
      <g transform={`scale(${flip}, 1)`}>
        <g className="animate-hero-float">
          {/* Subtle abyssal compass ground ring */}
          <ellipse cx="0" cy="3" rx="22" ry="8" fill="#042f2e" opacity="0.6" />
          <ellipse cx="0" cy="2" rx="18" ry="6.5" fill="none" stroke="#2dd4bf" strokeWidth="1.2" strokeDasharray="4 4" opacity="0.7" />

          {/* Heavy deep-sea teal diver coat & leather rope rigging */}
          <path
            d="M-13,-31 Q0,-35 13,-31 L16,3 L8,-1 L0,4 L-8,-1 L-16,3 Z"
            fill="#0f766e"
            stroke="#042f2e"
            strokeWidth="2"
            strokeLinejoin="round"
            className="animate-cape-sway"
          />
          {/* Aged brass breastplate + glowing compass rose */}
          <path d="M-9,-30 Q0,-33 9,-30 L8,-11 Q0,-6 -8,-11 Z" fill="#b45309" stroke="#292524" strokeWidth="1.6" strokeLinejoin="round" />
          <circle cx="0" cy="-21" r="5.5" fill="#1e293b" stroke="#fde68a" strokeWidth="1.5" />
          <polygon points="0,-25.5 1.8,-21 0,-16.5 -1.8,-21" fill="#fde047" />
          <polygon points="-4.5,-21 0,-19.4 4.5,-21 0,-22.6" fill="#22d3ee" opacity="0.85" />

          {/* Crossed cabuyería rope straps */}
          <line x1="-10" y1="-30" x2="9" y2="-10" stroke="#d6b482" strokeWidth="2.1" strokeLinecap="round" />
          <line x1="10" y1="-30" x2="-9" y2="-10" stroke="#d6b482" strokeWidth="1.8" strokeLinecap="round" strokeDasharray="3 2" />

          {/* Brass diving shoulder pauldrons */}
          <ellipse cx="-12" cy="-28" rx="6" ry="4.5" fill="#d97706" stroke="#292524" strokeWidth="1.5" />
          <ellipse cx="12" cy="-28" rx="6" ry="4.5" fill="#d97706" stroke="#292524" strokeWidth="1.5" />

          {/* Articulated arm harpoon crossbow */}
          <g transform="translate(10, -21)">
            <rect x="-2" y="-3" width="18" height="6" rx="2" fill="#92400e" stroke="#292524" strokeWidth="1.5" />
            <path d="M12,-10 Q18,0 12,10" fill="none" stroke="#fde68a" strokeWidth="2.4" strokeLinecap="round" />
            <line x1="12" y1="-9" x2="4" y2="0" stroke="#e5e7eb" strokeWidth="1" />
            <line x1="12" y1="9" x2="4" y2="0" stroke="#e5e7eb" strokeWidth="1" />
            {/* Steel harpoon tip */}
            <line x1="10" y1="0" x2="26" y2="0" stroke="#cbd5e1" strokeWidth="2.2" strokeLinecap="round" />
            <polygon points="30,0 22,-4 24,0 22,4" fill="#e0f2fe" stroke="#0f172a" strokeWidth="1" strokeLinejoin="round" />
            <circle cx="8" cy="0" r="2.2" fill="#22d3ee" />
          </g>

          {/* Weathered head + brass diving goggles */}
          <circle cx="0" cy="-42" r="9" fill="#fed7aa" stroke="#292524" strokeWidth="1.7" />
          {/* Dark beard & hair */}
          <path d="M-8.5,-40 Q-8,-32 0,-31 Q8,-32 8.5,-40 L6,-37 Q0,-34 -6,-37 Z" fill="#475569" stroke="#1e293b" strokeWidth="1.1" />
          {/* Diving hood & glowing amber visor goggles */}
          <path d="M-10,-43 Q0,-56 10,-43 Z" fill="#0d9488" stroke="#042f2e" strokeWidth="1.7" strokeLinejoin="round" />
          <rect x="-8" y="-48" width="16" height="6.2" rx="3" fill="#b45309" stroke="#292524" strokeWidth="1.5" />
          <circle cx="-3.6" cy="-45" r="2.3" fill="#fde047" />
          <circle cx="3.6" cy="-45" r="2.3" fill="#fde047" />
          <circle cx="-3.6" cy="-45" r="1" fill="#ffffff" />
          <circle cx="3.6" cy="-45" r="1" fill="#ffffff" />
        </g>
      </g>
    );
  }

  if (archetype === 'spore_mushroom') {
    return (
      <g>
        <g className="animate-unit-bob">
          {/* Toxic glowing spore puddle */}
          <ellipse cx="0" cy="4" rx="20" ry="8" fill="#1a2e05" opacity="0.7" />
          <ellipse cx="0" cy="2" rx="16" ry="6" fill="none" stroke="#84cc16" strokeWidth="1.4" strokeDasharray="4 4" className="animate-portal-pulse" />
          {/* Pale knotted stalk */}
          <path d="M-6,4 Q-8,-8 -5,-16 L5,-16 Q8,-8 6,4 Z" fill="#d6d3d1" stroke="#292524" strokeWidth="1.8" strokeLinejoin="round" />
          {/* Tiny eerie glowing eyes on stalk */}
          <circle cx="-2.2" cy="-7" r="1.2" fill="#84cc16" />
          <circle cx="2.2" cy="-7" r="1.2" fill="#84cc16" />
          {/* Big cursed violet-emerald mushroom cap */}
          <path
            d="M-19,-14 C-20,-33 20,-33 19,-14 Q0,-9 -19,-14 Z"
            fill="#7e22ce"
            stroke="#2e1065"
            strokeWidth="2.1"
            strokeLinejoin="round"
          />
          {/* Glowing toxic cap spots */}
          <ellipse cx="-8" cy="-21" rx="3.4" ry="2.2" fill="#a3e635" opacity="0.92" />
          <ellipse cx="6" cy="-23" rx="3.8" ry="2.4" fill="#a3e635" opacity="0.92" />
          <ellipse cx="11" cy="-16" rx="2.4" ry="1.6" fill="#bef264" opacity="0.88" />
          <ellipse cx="-1" cy="-16" rx="2.2" ry="1.5" fill="#d9f99d" opacity="0.85" />
          {/* Floating spore wisps */}
          <g className="animate-portal-pulse">
            <circle cx="-13" cy="-31" r="2.2" fill="#a3e635" />
            <circle cx="12" cy="-34" r="2.6" fill="#4ade80" />
            <circle cx="1" cy="-38" r="1.8" fill="#bef264" />
          </g>
        </g>
      </g>
    );
  }

  if (archetype === 'spore_living_shroom') {
    return (
      <g>
        <g className="animate-unit-bob">
          <ellipse cx="0" cy="4" rx="22" ry="9" fill="#1a2e05" opacity="0.72" />
          <ellipse cx="0" cy="2" rx="19" ry="7" fill="none" stroke="#a3e635" strokeWidth="1.6" strokeDasharray="5 3" className="animate-portal-pulse" />
          <path d="M-8,4 Q-10,-10 -6,-19 L6,-19 Q10,-10 8,4 Z" fill="#e7e5e4" stroke="#292524" strokeWidth="1.9" strokeLinejoin="round" />
          <ellipse cx="-3" cy="-9" rx="1.6" ry="2" fill="#84cc16" />
          <ellipse cx="3" cy="-9" rx="1.6" ry="2" fill="#84cc16" />
          <path d="M-23,-17 C-24,-39 24,-39 23,-17 Q0,-10 -23,-17 Z" fill="#6d28d9" stroke="#bef264" strokeWidth="2.1" strokeLinejoin="round" />
          <ellipse cx="-10" cy="-25" rx="4" ry="2.6" fill="#a3e635" />
          <ellipse cx="8" cy="-27" rx="4.2" ry="2.8" fill="#bef264" />
          <ellipse cx="0" cy="-19" rx="2.8" ry="1.8" fill="#4ade80" />
          <circle cx="-16" cy="-36" r="2.4" fill="#a3e635" className="animate-portal-pulse" />
          <circle cx="15" cy="-39" r="2.8" fill="#c084fc" className="animate-portal-pulse" />
        </g>
      </g>
    );
  }

  if (archetype === 'giant_mushroom') {
    return (
      <g transform="scale(1.52)">
        <g className="animate-unit-bob">
          {/* Ancient colossal spore ring */}
          <ellipse cx="0" cy="4" rx="25" ry="10" fill="#1a2e05" opacity="0.82" />
          <ellipse cx="0" cy="2" rx="23" ry="9" fill="none" stroke="#facc15" strokeWidth="1.8" strokeDasharray="6 4" className="animate-portal-pulse" />
          {/* Thick gnarled trunk with skull face */}
          <path d="M-11,4 Q-14,-11 -9,-23 L9,-23 Q14,-11 11,4 Z" fill="#d6d3d1" stroke="#1c1917" strokeWidth="2.2" strokeLinejoin="round" />
          <ellipse cx="-4" cy="-12" rx="2.2" ry="2.6" fill="#4ade80" stroke="#14532d" strokeWidth="0.9" />
          <ellipse cx="4" cy="-12" rx="2.2" ry="2.6" fill="#4ade80" stroke="#14532d" strokeWidth="0.9" />
          <path d="M-4,-6 L4,-6" stroke="#1c1917" strokeWidth="1.6" strokeLinecap="round" />
          {/* Colossal golden-violet royal mushroom cap */}
          <path d="M-27,-20 C-28,-48 28,-48 27,-20 Q0,-12 -27,-20 Z" fill="#581c87" stroke="#facc15" strokeWidth="2.2" strokeLinejoin="round" />
          {/* Glowing necromantic golden runes & toxic spots */}
          <ellipse cx="-12" cy="-30" rx="5" ry="3.2" fill="#a3e635" opacity="0.95" />
          <ellipse cx="11" cy="-32" rx="5.2" ry="3.4" fill="#bef264" opacity="0.95" />
          <ellipse cx="0" cy="-36" rx="4.2" ry="2.5" fill="#facc15" opacity="0.9" />
          <ellipse cx="-4" cy="-23" rx="3" ry="2" fill="#4ade80" opacity="0.9" />
          <ellipse cx="15" cy="-22" rx="3.2" ry="2" fill="#a3e635" opacity="0.9" />
          {/* Crown of ancient hovering soul wisps */}
          <g className="animate-portal-pulse">
            <circle cx="-20" cy="-42" r="2.8" fill="#67e8f9" />
            <circle cx="0" cy="-49" r="3.2" fill="#fde047" />
            <circle cx="20" cy="-42" r="2.8" fill="#67e8f9" />
          </g>
        </g>
      </g>
    );
  }

  if (archetype === 'monster_shark') {
    return (
      <g transform={`scale(${flip}, 1)`}>
        <g className="animate-unit-bob">
          {/* Deep abyssal water ripple shadow */}
          <ellipse cx="0" cy="5" rx="30" ry="11" fill="#0f172a" opacity="0.76" />
          <ellipse cx="0" cy="3" rx="27" ry="9" fill="none" stroke="#38bdf8" strokeWidth="1.6" strokeDasharray="6 4" className="animate-portal-pulse" opacity="0.8" />

          {/* Sweeping muscular crescent shark tail behind body */}
          <path
            d="M-12,-14 C-30,-10 -38,-28 -36,-46 C-42,-42 -43,-32 -40,-24 C-47,-26 -50,-33 -49,-38 C-50,-22 -44,-5 -24,0 Z"
            fill="#475569"
            stroke="#0f172a"
            strokeWidth="2.1"
            strokeLinejoin="round"
          />
          <path d="M-14,-11 C-28,-9 -34,-21 -35,-33" fill="none" stroke="#94a3b8" strokeWidth="1.5" opacity="0.55" />

          {/* Back clawed arm */}
          <path d="M12,-24 Q24,-18 26,-6 L21,-3 Q19,-10 10,-15 Z" fill="#334155" stroke="#0f172a" strokeWidth="1.9" strokeLinejoin="round" />
          <path d="M26,-6 L32,0 M24,-4 L28,3 M21,-3 L23,4" stroke="#e2e8f0" strokeWidth="1.8" strokeLinecap="round" />

          {/* Powerful dark hind legs */}
          <path d="M-15,-8 Q-20,3 -18,7 L-7,7 Q-6,1 -4,-6 Z" fill="#334155" stroke="#0f172a" strokeWidth="1.9" strokeLinejoin="round" />
          <path d="M1,-6 Q5,2 9,6 L19,6 Q17,-1 11,-8 Z" fill="#334155" stroke="#0f172a" strokeWidth="1.9" strokeLinejoin="round" />

          {/* Huge towering jagged dorsal fin */}
          <path
            d="M-10,-36 L-12,-62 L4,-40 L-10,-36 Z"
            fill="#3f5563"
            stroke="#0f172a"
            strokeWidth="2.1"
            strokeLinejoin="round"
          />
          <path d="M-11,-58 L-8,-42" stroke="#cbd5e1" strokeWidth="1.4" opacity="0.5" />

          {/* Hulking slate-blue muscular torso & pale scarred belly */}
          <path
            d="M-20,-12 C-24,-34 -10,-46 10,-42 C24,-39 30,-28 24,-14 C18,-2 0,1 -16,-3 Z"
            fill="#4b6473"
            stroke="#0f172a"
            strokeWidth="2.3"
            strokeLinejoin="round"
          />
          <path
            d="M-8,-6 C-6,-22 4,-32 16,-30 C20,-24 19,-13 11,-4 C4,-1 -4,-2 -8,-6 Z"
            fill="#cbd5e1"
            opacity="0.72"
          />

          {/* Shark head snout with gill slits */}
          <path
            d="M2,-39 C14,-44 29,-38 35,-30 C29,-24 18,-20 6,-22 Z"
            fill="#4b6473"
            stroke="#0f172a"
            strokeWidth="2.1"
            strokeLinejoin="round"
          />
          {/* Scarred white jaw under-snout */}
          <path d="M10,-25 C18,-21 27,-21 31,-26 C26,-16 14,-15 8,-21 Z" fill="#e2e8f0" stroke="#0f172a" strokeWidth="1.7" />
          {/* Dark gaping maw & serrated fangs */}
          <path d="M13,-27 L31,-28 C29,-20 20,-17 12,-22 Z" fill="#1e1b24" />
          <path d="M16,-27 L17.5,-23 L19,-27 L21,-23 L22.5,-27 L24.5,-23 L26,-27 L27.5,-24 L29,-27" fill="none" stroke="#f8fafc" strokeWidth="1.4" strokeLinejoin="round" />
          <path d="M16,-21 L18,-24 L20,-20.5 L22,-23.5 L24,-20.5 L26,-23" fill="none" stroke="#f8fafc" strokeWidth="1.2" strokeLinejoin="round" />
          {/* Fiery cold predator eye */}
          <circle cx="23" cy="-32" r="2.2" fill="#0f172a" />
          <circle cx="23.5" cy="-32.3" r="0.9" fill="#38bdf8" />
          {/* Gill slits */}
          <path d="M5,-35 L3,-27 M8.5,-35 L6.5,-27 M12,-34 L10,-27" stroke="#1e293b" strokeWidth="1.6" strokeLinecap="round" />
          <path d="M5.6,-34.5 L3.8,-27.5" stroke="#d97706" strokeWidth="0.8" opacity="0.65" />

          {/* Battle scars on shoulder */}
          <path d="M-8,-28 L-2,-23 M-5,-31 L0,-26" stroke="#f1f5f9" strokeWidth="1.2" opacity="0.7" />

          {/* Massive foreground muscular arm with triple razor claws */}
          <path
            d="M-6,-28 C-17,-24 -20,-10 -11,-1 L0,-2 C-2,-9 4,-16 8,-22 Z"
            fill="#4b6473"
            stroke="#0f172a"
            strokeWidth="2.1"
            strokeLinejoin="round"
          />
          <path d="M-11,-3 C-15,-9 -13,-16 -8,-20" fill="none" stroke="#cbd5e1" strokeWidth="1.5" opacity="0.45" />
          <path d="M-12,-1 L-2,7 M-7,-1 L4,6 M-2,-2 L8,4" stroke="#e2e8f0" strokeWidth="2.3" strokeLinecap="round" />
          <path d="M-12,-1 L-2,7 M-7,-1 L4,6 M-2,-2 L8,4" stroke="#64748b" strokeWidth="0.8" strokeLinecap="round" />

          {/* Water droplets dripping from jaws */}
          <line x1="25" y1="-22" x2="25" y2="-16" stroke="#bae6fd" strokeWidth="1.3" strokeLinecap="round" opacity="0.8" />
          <line x1="28" y1="-23" x2="28" y2="-17" stroke="#e0f2fe" strokeWidth="1.1" strokeLinecap="round" opacity="0.7" />
        </g>
      </g>
    );
  }

  if (archetype === 'kraken_tentacle') {
    return (
      <g transform={`scale(${flip}, 1)`}>
        <g className="animate-unit-bob">
          {/* Dark swirling abyssal ink pool */}
          <ellipse cx="0" cy="4" rx="28" ry="11" fill="#0f172a" opacity="0.88" />
          <ellipse cx="0" cy="3" rx="24" ry="8.5" fill="#3b0764" opacity="0.65" stroke="#22d3ee" strokeWidth="1.5" strokeDasharray="5 3" className="animate-portal-pulse" />
          {/* Secondary whipping mini tentacle */}
          <path
            d="M-10,2 C-22,-8 -25,-26 -14,-36 C-19,-26 -15,-14 -4,-4 Z"
            fill="#581c87"
            stroke="#0f172a"
            strokeWidth="1.8"
            strokeLinejoin="round"
          />
          {/* Towering curled Kraken Tentacle */}
          <path
            d="M-12,4 C-16,-16 -10,-42 12,-58 C24,-66 32,-54 22,-42 C16,-35 8,-36 10,-46 C14,-49 18,-47 16,-43 C11,-42 14,-53 20,-52 C24,-51 22,-45 17,-41 C4,-32 6,-12 10,4 Z"
            fill="#6b21a8"
            stroke="#0f172a"
            strokeWidth="2.3"
            strokeLinejoin="round"
          />
          {/* Teal-violet ridge highlight */}
          <path
            d="M-7,-2 C-9,-18 -4,-38 14,-52 C20,-56 24,-52 21,-47"
            fill="none"
            stroke="#2dd4bf"
            strokeWidth="2.4"
            strokeLinecap="round"
            opacity="0.7"
          />
          {/* Glowing bioluminescent cyan suckers along the tentacle */}
          <circle cx="-1" cy="-8" r="3.1" fill="#e0f2fe" stroke="#0e7490" strokeWidth="1.2" />
          <circle cx="0" cy="-18" r="2.8" fill="#a5f3fc" stroke="#0e7490" strokeWidth="1.2" />
          <circle cx="4" cy="-28" r="2.6" fill="#67e8f9" stroke="#0e7490" strokeWidth="1.1" />
          <circle cx="11" cy="-37" r="2.4" fill="#a5f3fc" stroke="#0e7490" strokeWidth="1.1" />
          <circle cx="17" cy="-47" r="2.1" fill="#e0f2fe" stroke="#0e7490" strokeWidth="1" />
          {/* Dark ink vapor droplets floating around */}
          <g className="animate-portal-pulse">
            <circle cx="-18" cy="-40" r="2.8" fill="#1e1b4b" stroke="#a855f7" strokeWidth="1" />
            <circle cx="24" cy="-30" r="2.4" fill="#0f172a" stroke="#22d3ee" strokeWidth="1" />
            <circle cx="10" cy="-64" r="2.6" fill="#3b0764" stroke="#c084fc" strokeWidth="1" />
          </g>
        </g>
      </g>
    );
  }

  if (archetype === 'war_ship') {
    return (
      <g transform={`scale(${flip}, 1)`}>
        <g className="animate-unit-bob">
          {/* Foaming ocean wake beneath hull */}
          <ellipse cx="0" cy="6" rx="34" ry="11" fill="#0369a1" opacity="0.58" />
          <ellipse cx="0" cy="5" rx="30" ry="9" fill="none" stroke="#bae6fd" strokeWidth="1.8" strokeDasharray="6 4" className="animate-portal-pulse" />
          {/* Rear mast & tall timber flagpole */}
          <line x1="-2" y1="-8" x2="-2" y2="-64" stroke="#451a03" strokeWidth="4.2" strokeLinecap="round" />
          <line x1="12" y1="-6" x2="12" y2="-46" stroke="#451a03" strokeWidth="3.2" strokeLinecap="round" />
          {/* Brass compass pennant at peak */}
          <polygon points="-2,-64 12,-59 -2,-54" fill="#f59e0b" stroke="#451a03" strokeWidth="1.3" strokeLinejoin="round" />
          {/* Billowing teal main sail with gold compass emblem */}
          <path
            d="M-2,-52 Q20,-42 18,-20 Q0,-22 -14,-20 Q-12,-40 -2,-52 Z"
            fill="#0d9488"
            stroke="#042f2e"
            strokeWidth="2"
            strokeLinejoin="round"
          />
          <circle cx="2" cy="-35" r="5.2" fill="#1e293b" stroke="#fde68a" strokeWidth="1.5" />
          <polygon points="2,-39.5 3.6,-35 2,-30.5 0.4,-35" fill="#fde047" />
          {/* Front jib sail */}
          <path d="M12,-42 Q26,-32 24,-18 L12,-18 Z" fill="#14b8a6" stroke="#042f2e" strokeWidth="1.6" strokeLinejoin="round" />
          {/* Sturdy wooden hull with brass ramming prow */}
          <path
            d="M-28,-10 L-22,-18 L-10,-16 L24,-14 L34,-20 L26,-4 C16,8 -14,8 -26,-2 Z"
            fill="#78350f"
            stroke="#292524"
            strokeWidth="2.3"
            strokeLinejoin="round"
          />
          {/* Aged brass armor trim & gun ports */}
          <path d="M-24,-10 L26,-10" stroke="#f59e0b" strokeWidth="2.8" strokeLinecap="round" />
          <rect x="-15" y="-12" width="6.5" height="4.5" rx="1" fill="#1c1917" stroke="#fde68a" strokeWidth="1" />
          <rect x="-3" y="-12" width="6.5" height="4.5" rx="1" fill="#1c1917" stroke="#fde68a" strokeWidth="1" />
          <rect x="9" y="-12" width="6.5" height="4.5" rx="1" fill="#1c1917" stroke="#fde68a" strokeWidth="1" />
          {/* Big front brass cannon barrel */}
          <path d="M22,-15 L36,-19 L37,-13 L23,-9 Z" fill="#44403c" stroke="#fde68a" strokeWidth="1.4" strokeLinejoin="round" />
          <circle cx="36.5" cy="-16" r="2.2" fill="#f97316" opacity="0.85" />
          {/* Stern lantern glow */}
          <circle cx="-22" cy="-21" r="3.2" fill="#fef08a" stroke="#78350f" strokeWidth="1.2" className="animate-portal-pulse" />
        </g>
      </g>
    );
  }

  // Colt — Fiery Red Skeleton Gunslinger (matches red-fire skeleton cowboy portrait on world map & battle)
  return (
    <g transform={`scale(${flip}, 1)`}>
      <g className="animate-unit-bob">
        {/* Glowing fiery crimson crescent moon floating behind left shoulder & hat */}
        <path
          d="M-13,-56 C-26,-52 -30,-37 -21,-27 C-17,-23 -11,-22 -7,-25 C-15,-26 -20,-33 -19,-42 C-18,-49 -15,-53 -13,-56 Z"
          fill="#ff2e2e"
          fillOpacity="0.88"
          stroke="#7f1d1d"
          strokeWidth="1.2"
          className="animate-portal-pulse"
        />
        <path
          d="M-15,-53 C-24,-49 -26,-38 -20,-30 C-17,-27 -13,-26 -10,-27 C-16,-29 -20,-35 -19,-43 C-18,-48 -16,-51 -15,-53 Z"
          fill="#ff8a4c"
          opacity="0.72"
          className="animate-portal-pulse"
        />

        {/* Fiery red spectral shoulder flames & ember sparks */}
        <g className="animate-portal-pulse">
          <path
            d="M-12,-33 C-17,-39 -16,-45 -11,-43 C-13,-39 -10,-36 -9,-33 Z"
            fill="#ef4444"
          />
          <path
            d="M11,-32 C16,-38 16,-44 11,-42 C12,-38 9,-35 8,-32 Z"
            fill="#ef4444"
          />
          <rect x="-24" y="-34" width="2.2" height="2.2" fill="#ff5a36" />
          <rect x="15" y="-44" width="2" height="2" fill="#ff7847" />
          <circle cx="-18" cy="-16" r="1.2" fill="#ff4d4d" />
          <circle cx="19" cy="-12" r="1.1" fill="#ff6b3d" />
        </g>

        {/* Tattered dark charcoal cape with faint crimson hem tint */}
        <path
          d="M-9,-31 C-21,-22 -24,-6 -19,7 L-13,2 L-10,5 L-5,-2 L1,-11 Z"
          fill="#2d2628"
          stroke="#140d0e"
          strokeWidth="2"
          strokeLinejoin="round"
          className="animate-cape-sway"
        />
        <path
          d="M-18,5 L-13,2 L-10,5 L-6,-1"
          fill="none"
          stroke="#7f1d1d"
          strokeWidth="1.2"
          opacity="0.7"
          className="animate-cape-sway"
        />

        {/* Glowing fiery red energy lasso coiled on Colt's side */}
        <g opacity="0.92" className="animate-portal-pulse">
          <ellipse cx="12" cy="-7" rx="4.2" ry="7.8" fill="none" stroke="#ff2e2e" strokeWidth="1.6" />
          <ellipse cx="13.5" cy="-6" rx="2.6" ry="6.2" fill="none" stroke="#ff7a59" strokeWidth="1" />
          <path d="M9,-14 Q6,-4 4,4" fill="none" stroke="#ff2e2e" strokeWidth="1.3" strokeLinecap="round" />
        </g>

        {/* Dark jeans, brown leather chaps, exposed bone knees & spurred boots */}
        <path d="M-8,-11 L-10,4 L-3,5 L-1,-11 Z" fill="#1e2430" stroke="#120d0c" strokeWidth="1.8" />
        <path d="M2,-11 L4,5 L11,4 L8,-11 Z" fill="#1a202c" stroke="#120d0c" strokeWidth="1.8" />
        {/* Brown leather chaps */}
        <path d="M-8.5,-11 L-4,-11 L-3.5,-5 L-9,-5 Z" fill="#6b3e26" stroke="#1a100c" strokeWidth="1.2" />
        <path d="M3,-11 L8.2,-11 L9,-5 L3.5,-5 Z" fill="#5b341f" stroke="#1a100c" strokeWidth="1.2" />
        {/* Exposed bone knees */}
        <ellipse cx="-6.2" cy="-3.2" rx="2.4" ry="2.2" fill="#e8dec3" stroke="#1c1510" strokeWidth="1.1" />
        <ellipse cx="6.2" cy="-3.2" rx="2.4" ry="2.2" fill="#e8dec3" stroke="#1c1510" strokeWidth="1.1" />
        {/* Dark boots with crimson swirl marks */}
        <path d="M-10,0 L-3,1 L-3,5.5 L-10,4.5 Z" fill="#2c2426" stroke="#120d0c" strokeWidth="1.5" />
        <path d="M3.5,1 L11,0 L11,4.5 L4,5.5 Z" fill="#261e20" stroke="#120d0c" strokeWidth="1.5" />
        <path d="M-7,1.2 L-5.5,3.2" stroke="#dc2626" strokeWidth="1" strokeLinecap="round" />
        <path d="M6.5,1.2 L8,3.2" stroke="#dc2626" strokeWidth="1" strokeLinecap="round" />
        {/* Silver spur */}
        <circle cx="-11.5" cy="3.6" r="1.8" fill="#cbd5e1" stroke="#1e293b" strokeWidth="0.8" />

        {/* Skeleton torso / ribcage beneath dark leather vest */}
        <path
          d="M-9.5,-32 L9.5,-32 L8.5,-11 L-8.5,-11 Z"
          fill="#1b1414"
          stroke="#120c0c"
          strokeWidth="1.9"
          strokeLinejoin="round"
        />
        {/* Exposed pale ivory ribs & spine */}
        <rect x="-1.2" y="-27" width="2.4" height="14" rx="0.8" fill="#dcd1b6" />
        <path d="M-5.8,-24.5 Q0,-23 5.8,-24.5 M-5.5,-21 Q0,-19.5 5.5,-21 M-5,-17.5 Q0,-16 5,-17.5" fill="none" stroke="#eee5ce" strokeWidth="2" strokeLinecap="round" />
        {/* Brown leather vest panels */}
        <path d="M-10,-32 L-4.2,-25 L-4.8,-11 L-9.5,-11 Z" fill="#5e3722" stroke="#1a0f0a" strokeWidth="1.6" />
        <path d="M10,-32 L4.2,-25 L4.8,-11 L9.5,-11 Z" fill="#512f1d" stroke="#1a0f0a" strokeWidth="1.6" />

        {/* Diagonal leather bandolier with fiery red-tipped bullets */}
        <path d="M-8,-29 L8,-13" stroke="#4a2b18" strokeWidth="4.2" strokeLinecap="round" />
        <path d="M-8,-29 L8,-13" stroke="#1c110a" strokeWidth="1" strokeDasharray="0.5 3.6" />
        <circle cx="-5.5" cy="-26.5" r="1.25" fill="#ef4444" />
        <circle cx="-2.8" cy="-23.8" r="1.25" fill="#f97316" />
        <circle cx="-0.1" cy="-21.1" r="1.25" fill="#ef4444" />
        <circle cx="2.6" cy="-18.4" r="1.25" fill="#f97316" />
        <circle cx="5.3" cy="-15.7" r="1.25" fill="#ef4444" />

        {/* Leather gunbelt & silver buckle */}
        <rect x="-10.5" y="-13" width="21" height="4" rx="1.2" fill="#4a2b17" stroke="#1a100a" strokeWidth="1.4" />
        <rect x="-3.4" y="-13.6" width="6.8" height="5" rx="0.9" fill="#94a3b8" stroke="#1e293b" strokeWidth="1.1" />

        {/* Deep crimson cowboy bandana with fluttering back tail */}
        <path d="M-9,-33 L-16,-35 L-14,-29 Z" fill="#991b1b" stroke="#2b0c0c" strokeWidth="1.3" strokeLinejoin="round" />
        <path
          d="M-11,-34 Q0,-28.5 11,-34 L8,-25.5 L0,-21.5 L-8,-25.5 Z"
          fill="#b91c1c"
          stroke="#2b0c0c"
          strokeWidth="1.9"
          strokeLinejoin="round"
        />
        <path d="M-7,-30 Q0,-26.5 7,-30" fill="none" stroke="#ef4444" strokeWidth="1" opacity="0.7" />

        {/* Skeletal back arm reaching toward hip holster */}
        <path d="M-9,-28 L-13,-19 L-9,-13" fill="none" stroke="#e8dec3" strokeWidth="3.2" strokeLinecap="round" strokeLinejoin="round" />
        <path d="M-9,-28 L-13,-19 L-9,-13" fill="none" stroke="#2b2019" strokeWidth="0.9" strokeLinecap="round" />

        {/* Extended sleeve & skeletal bone forearm holding steel revolver */}
        <path d="M6,-28 L12,-26 L11,-21.5 L5,-23 Z" fill="#334155" stroke="#120f12" strokeWidth="1.6" />
        <path d="M11.5,-24.5 L17.5,-23.5" stroke="#e8dec3" strokeWidth="3.2" strokeLinecap="round" />
        <circle cx="17.8" cy="-23.2" r="2.9" fill="#e8dec3" stroke="#1d1610" strokeWidth="1.3" />
        {/* Steel six-shooter revolver with fiery red glowing muzzle */}
        <path
          d="M17,-25.5 L31.5,-25.5 L31.5,-22 L21,-22 L19,-18.5 L16,-19.5 Z"
          fill="#cbd5e1"
          stroke="#1c1917"
          strokeWidth="1.6"
          strokeLinejoin="round"
        />
        <rect x="20" y="-25.5" width="5.2" height="3.8" rx="0.8" fill="#94a3b8" stroke="#1e293b" strokeWidth="1.1" />
        <circle cx="32.6" cy="-23.7" r="2.6" fill="#ff2e2e" opacity="0.9" className="animate-portal-pulse" />
        <circle cx="32.6" cy="-23.7" r="1.2" fill="#fde047" />

        {/* Skeleton Skull head */}
        <path
          d="M-8.5,-44 C-8.5,-50.5 8.5,-50.5 8.5,-44 C8.5,-40 6.8,-37.5 5.2,-36.8 L4.6,-33.2 L-4.6,-33.2 L-5.2,-36.8 C-6.8,-37.5 -8.5,-40 -8.5,-44 Z"
          fill="#efe7d2"
          stroke="#1b1410"
          strokeWidth="2.1"
          strokeLinejoin="round"
        />
        {/* Teeth markings */}
        <path d="M-3.5,-34.8 H3.5 M-2.2,-36.3 V-33.5 M0,-36.3 V-33.5 M2.2,-36.3 V-33.5" stroke="#2c221b" strokeWidth="0.95" />
        {/* Nasal cavity */}
        <path d="M0.8,-40.2 L-0.4,-37.8 L2,-37.8 Z" fill="#1c1310" />
        {/* Dark eye sockets with blazing fiery red flame eyes */}
        <ellipse cx="-2.2" cy="-42.2" rx="2.9" ry="2.6" fill="#140909" />
        <ellipse cx="4.2" cy="-42.2" rx="2.9" ry="2.6" fill="#140909" />
        <g className="animate-portal-pulse">
          <path d="M-4,-42.2 C-4,-44.5 -2,-45.8 -1,-43.4 C-1,-41.2 -3.4,-41 -4,-42.2 Z" fill="#ff2e2e" />
          <circle cx="-2.2" cy="-42.2" r="1.2" fill="#ff9f43" />
          <path d="M2.4,-42.2 C2.4,-44.5 4.4,-45.8 5.4,-43.4 C5.4,-41.2 3,-41 2.4,-42.2 Z" fill="#ff2e2e" />
          <circle cx="4.2" cy="-42.2" r="1.2" fill="#ff9f43" />
        </g>

        {/* Weathered dark cowboy hat with crimson red band, silver studs & mini skull emblem */}
        <ellipse cx="0" cy="-48.5" rx="18.5" ry="4.6" fill="#3a3130" stroke="#181210" strokeWidth="2.1" />
        <path
          d="M-10.5,-48.5 C-9.5,-58.5 -5,-61.5 -1,-59.2 C1,-58 3.5,-61.5 7.5,-59 C9.5,-57.5 10.5,-52 10.5,-48.5 Z"
          fill="#4a3f3e"
          stroke="#181210"
          strokeWidth="2.1"
          strokeLinejoin="round"
        />
        <rect x="-10.3" y="-51" width="20.6" height="3.2" rx="1" fill="#b91c1c" stroke="#2b0c0c" strokeWidth="1.2" />
        {/* Silver hatband studs */}
        <circle cx="-6.8" cy="-49.4" r="0.95" fill="#cbd5e1" />
        <circle cx="6.8" cy="-49.4" r="0.95" fill="#cbd5e1" />
        {/* Tiny skull buckle on hat */}
        <circle cx="0.2" cy="-49.6" r="2.6" fill="#efe7d2" stroke="#1c1410" strokeWidth="1" />
        <circle cx="-0.6" cy="-49.7" r="0.55" fill="#1c1410" />
        <circle cx="1.0" cy="-49.7" r="0.55" fill="#1c1410" />
      </g>
    </g>
  );
};

const DRAGON_PALETTES: Record<
  ElementType,
  { body: string; belly: string; wing: string; horn: string; eye: string; outline: string; accent: string }
> = {
  fire: {
    body: '#c73a24',
    belly: '#f5b041',
    wing: '#7d1e15',
    horn: '#f4c060',
    eye: '#fff066',
    outline: '#2b0e08',
    accent: '#ff7b29',
  },
  water: {
    body: '#167eb3',
    belly: '#b5ecfa',
    wing: '#0b4a73',
    horn: '#dcf4ff',
    eye: '#fef08a',
    outline: '#092438',
    accent: '#4ad4ff',
  },
  earth: {
    body: '#7a8a32',
    belly: '#d8c37c',
    wing: '#4f591f',
    horn: '#c7a454',
    eye: '#fde047',
    outline: '#23280c',
    accent: '#b8d14a',
  },
  air: {
    body: '#7e22ce',
    belly: '#e9d5ff',
    wing: '#4c1d95',
    horn: '#f3e8ff',
    eye: '#fde047',
    outline: '#1e0a36',
    accent: '#c084fc',
  },
};

const GRIFFIN_PALETTES: Record<
  'griffin_blue' | 'griffin_red' | 'griffin_green' | 'griffin_sky' | 'griffin_gold_boss',
  {
    body: string;
    shade: string;
    chest: string;
    chestShade: string;
    wingTop: string;
    wingMid: string;
    wingTip: string;
    wingStreak: string;
    beak: string;
    beakShade: string;
    eye: string;
    outline: string;
    accent: string;
    bracer: string;
    paw: string;
  }
> = {
  griffin_blue: {
    body: '#1e3a8a',
    shade: '#102255',
    chest: '#f4f8ff',
    chestShade: '#c7d9f2',
    wingTop: '#f1f5f9',
    wingMid: '#1d4ed8',
    wingTip: '#0d1b44',
    wingStreak: '#60a5fa',
    beak: '#7c93ad',
    beakShade: '#425770',
    eye: '#f59e0b',
    outline: '#0d1528',
    accent: '#93c5fd',
    bracer: '#94a3b8',
    paw: '#9eb1c8',
  },
  griffin_red: {
    body: '#7f1d1d',
    shade: '#4a0d0d',
    chest: '#fff7f5',
    chestShade: '#e8c7c2',
    wingTop: '#fef2f2',
    wingMid: '#b91c1c',
    wingTip: '#350808',
    wingStreak: '#f87171',
    beak: '#788496',
    beakShade: '#434c59',
    eye: '#fbbf24',
    outline: '#1f0a09',
    accent: '#fca5a5',
    bracer: '#a8a29e',
    paw: '#b8a8a6',
  },
  griffin_green: {
    body: '#14532d',
    shade: '#0a2f18',
    chest: '#f3fcf5',
    chestShade: '#c3e0cb',
    wingTop: '#f0fdf4',
    wingMid: '#15803d',
    wingTip: '#052110',
    wingStreak: '#4ade80',
    beak: '#7b8c87',
    beakShade: '#42524d',
    eye: '#facc15',
    outline: '#081f11',
    accent: '#86efac',
    bracer: '#9aa7a2',
    paw: '#a7beb2',
  },
  griffin_sky: {
    body: '#581c87',
    shade: '#3b0764',
    chest: '#faf5ff',
    chestShade: '#e0cff0',
    wingTop: '#f5f3ff',
    wingMid: '#7e22ce',
    wingTip: '#2e1065',
    wingStreak: '#c084fc',
    beak: '#827c99',
    beakShade: '#4b4561',
    eye: '#f59e0b',
    outline: '#1b0b2e',
    accent: '#d8b4fe',
    bracer: '#a1a1aa',
    paw: '#b6abc4',
  },
  griffin_gold_boss: {
    body: '#f59e0b',
    shade: '#b45309',
    chest: '#fffbeb',
    chestShade: '#fde68a',
    wingTop: '#fde047',
    wingMid: '#d97706',
    wingTip: '#92400e',
    wingStreak: '#fef08a',
    beak: '#fef9c3',
    beakShade: '#b45309',
    eye: '#ffffff',
    outline: '#451a03',
    accent: '#fef08a',
    bracer: '#fcd34d',
    paw: '#f59e0b',
  },
};

export const DragonSprite: React.FC<{
  variant: DragonVariant;
  element: ElementType;
  facing: 'left' | 'right';
  isBoss?: boolean;
  unicornPhaseIndex?: number;
  isRolling?: boolean;
  isBunnyBeast?: boolean;
}> = ({ variant, element, facing, isBoss, unicornPhaseIndex, isRolling, isBunnyBeast }) => {
  const pal = DRAGON_PALETTES[element];
  const flip = facing === 'right' ? -1 : 1; // Default enemy faces left toward heroes

  if (variant === 'mystic_elk') {
    const eScale = 1.12;
    return (
      <g transform={`scale(${flip * eScale}, ${eScale})`}>
        <ellipse cx="0" cy="4" rx="18" ry="6" fill="rgba(26, 46, 22, 0.28)" />
        <g className="animate-dragon-breath">
          {/* Floating mystical forest spores */}
          <circle cx="-26" cy="-58" r="1.4" fill="#bef264" className="animate-portal-pulse" />
          <circle cx="24" cy="-64" r="1.2" fill="#86efac" className="animate-portal-pulse" />
          <circle cx="28" cy="-22" r="1.3" fill="#fde047" className="animate-portal-pulse" />

          {/* Sweeping feathered fern/leaf tail curving gracefully upward */}
          <g className="animate-tail-sway">
            <path
              d="M14,-24 C29,-16 39,-24 37,-42 C36,-48 33,-54 29,-58 C28,-46 27,-34 19,-28 Z"
              fill="#4d6b3c"
              stroke="#1f2e17"
              strokeWidth="1.5"
              strokeLinejoin="round"
            />
            <path
              d="M21,-22 C33,-19 36,-33 32,-48 C29,-41 27,-32 20,-26 Z"
              fill="#7c8f43"
              opacity="0.88"
            />
            {/* Individual dark-olive & amber tail feathers */}
            <path d="M35,-24 L42,-28 M36,-32 L44,-36 M36,-40 L43,-45 M34,-48 L40,-54 M24,-20 L27,-12 M31,-21 L36,-14" stroke="#364a22" strokeWidth="1.6" strokeLinecap="round" />
            <path d="M31,-28 L33,-38 L31,-49" fill="none" stroke="#d9b45b" strokeWidth="1.2" strokeLinecap="round" opacity="0.85" />
          </g>

          {/* Slender cream & mossy-green spirit elk legs with dark hooves */}
          <path d="M-9,-18 L-13,-3 L-11,4 L-7,3 L-8,-4 L-5,-16 Z" fill="#d8dccf" stroke="#24331d" strokeWidth="1.4" strokeLinejoin="round" />
          <path d="M-11,4 L-7,3 L-6.5,5.5 L-11.2,6 Z" fill="#2c241b" />
          <path d="M-1,-16 L-4,-1 L-2,5 L2,4 L1,-2 L3,-15 Z" fill="#e7e9df" stroke="#24331d" strokeWidth="1.4" strokeLinejoin="round" />
          <path d="M-2,5 L2,4 L2.6,6.4 L-2.2,7 Z" fill="#2c241b" />
          <path d="M9,-18 L12,-3 L11,4.5 L15,4 L15.5,-3 L13,-17 Z" fill="#5e764d" stroke="#24331d" strokeWidth="1.4" strokeLinejoin="round" />
          <path d="M11,4.5 L15,4 L15.5,6.4 L10.8,6.8 Z" fill="#2c241b" />
          <path d="M13,-19 L18,-4 L19,3.5 L22.5,2.5 L21.5,-5 L16,-19 Z" fill="#d8dccf" stroke="#24331d" strokeWidth="1.4" strokeLinejoin="round" />
          <path d="M19,3.5 L22.5,2.5 L23,4.8 L18.8,5.6 Z" fill="#2c241b" />

          {/* Spiky amber-olive dorsal crest down neck & back */}
          <path
            d="M-6,-42 L0,-50 L-1,-40 L7,-47 L3,-36 L12,-41 L7,-31 L16,-33 L10,-25 Z"
            fill="#8c7a36"
            stroke="#24331d"
            strokeWidth="1.2"
            strokeLinejoin="round"
          />

          {/* Graceful dappled moss-green torso & cream chest */}
          <path
            d="M-13,-24 C-14,-35 -4,-40 8,-36 C17,-33 21,-26 17,-18 C11,-12 -4,-13 -13,-24 Z"
            fill="#607b52"
            stroke="#24331d"
            strokeWidth="1.7"
            strokeLinejoin="round"
          />
          <path
            d="M-11,-24 C-11,-31 -4,-34 4,-31 C1,-23 -4,-17 -11,-24 Z"
            fill="#e8eadf"
            opacity="0.92"
          />
          {/* Soft cream fawn spots along flank */}
          <circle cx="4" cy="-29" r="1.4" fill="#e8eadf" opacity="0.82" />
          <circle cx="9" cy="-27" r="1.6" fill="#e8eadf" opacity="0.78" />
          <circle cx="13" cy="-24" r="1.3" fill="#e8eadf" opacity="0.75" />
          <circle cx="7" cy="-22" r="1.2" fill="#e8eadf" opacity="0.7" />
          <circle cx="1" cy="-26" r="1.1" fill="#e8eadf" opacity="0.75" />

          {/* Slender arched neck & fluffy ruff */}
          <path
            d="M-12,-28 C-14,-38 -11,-46 -5,-49 C-1,-46 1,-38 -2,-30 Z"
            fill="#d9dfd0"
            stroke="#24331d"
            strokeWidth="1.5"
            strokeLinejoin="round"
          />
          <path
            d="M-11,-32 C-15,-34 -14,-41 -9,-44"
            fill="none"
            stroke="#738c56"
            strokeWidth="3.2"
            strokeLinecap="round"
          />

          {/* Magnificent wide mossy-amber branching elk antlers */}
          <path
            d="M-7,-50 C-14,-61 -25,-66 -32,-63 C-26,-67 -20,-71 -16,-76 M-20,-64 C-25,-69 -28,-74 -29,-79 M-12,-58 C-11,-66 -12,-73 -15,-81 M-4,-51 C2,-63 14,-70 25,-68 M5,-62 C10,-68 15,-74 21,-79 M-1,-56 C2,-67 4,-76 2,-84 M-18,-62 C-24,-59 -29,-58 -33,-56"
            fill="none"
            stroke="#3a4520"
            strokeWidth="4.4"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
          <path
            d="M-7,-50 C-14,-61 -25,-66 -32,-63 C-26,-67 -20,-71 -16,-76 M-20,-64 C-25,-69 -28,-74 -29,-79 M-12,-58 C-11,-66 -12,-73 -15,-81 M-4,-51 C2,-63 14,-70 25,-68 M5,-62 C10,-68 15,-74 21,-79 M-1,-56 C2,-67 4,-76 2,-84 M-18,-62 C-24,-59 -29,-58 -33,-56"
            fill="none"
            stroke="#9fb053"
            strokeWidth="2.3"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
          {/* Small mossy vine sprigs hanging from antlers */}
          <path d="M-21,-61 L-21,-56 M-13,-64 L-12,-59 M10,-64 L11,-58" stroke="#65a30d" strokeWidth="1.2" strokeLinecap="round" />

          {/* Tall slender spirit-elk ear */}
          <path
            d="M-5,-49 C-1,-57 4,-60 7,-56 C5,-50 1,-46 -3,-46 Z"
            fill="#e8eadf"
            stroke="#24331d"
            strokeWidth="1.4"
            strokeLinejoin="round"
          />

          {/* Refined triangular forest-spirit elk head */}
          <path
            d="M-21,-40 C-16,-45 -12,-51 -5,-51 C-1,-48 -1,-43 -6,-39 C-11,-36 -17,-36 -21,-40 Z"
            fill="#e7eadf"
            stroke="#24331d"
            strokeWidth="1.6"
            strokeLinejoin="round"
          />
          <path d="M-19,-40 L-12,-46 L-5,-47 C-6,-42 -11,-39 -19,-40 Z" fill="#6f8754" opacity="0.72" />
          {/* Dark nose & sharp crimson-amber eye */}
          <circle cx="-21" cy="-39.5" r="1.8" fill="#1f1d18" />
          <path d="M-13.5,-44.5 L-9,-45.5 L-10.5,-42.5 Z" fill="#b91c1c" />
          <circle cx="-11.5" cy="-44.3" r="0.7" fill="#fef08a" />
        </g>
      </g>
    );
  }

  if (variant === 'white_tiger') {
    const tScale = 1.16;
    return (
      <g transform={`scale(${flip * tScale}, ${tScale})`}>
        <ellipse cx="0" cy="4" rx="22" ry="7" fill="rgba(30, 27, 75, 0.30)" />
        {/* Soft radiant golden energy aura around horns */}
        <ellipse cx="-10" cy="-62" rx="22" ry="20" fill="rgba(251, 191, 36, 0.18)" className="animate-portal-pulse" />
        <g className="animate-dragon-breath">
          {/* Tiny floating golden sparks */}
          <circle cx="-26" cy="-64" r="1.5" fill="#fde047" className="animate-portal-pulse" />
          <circle cx="8" cy="-76" r="1.4" fill="#fef08a" className="animate-portal-pulse" />
          <circle cx="-24" cy="-34" r="1.3" fill="#38bdf8" className="animate-portal-pulse" />

          {/* Sweeping snowy tiger tail */}
          <g className="animate-tail-sway">
            <path
              d="M19,-18 C32,-20 39,-30 35,-39 C31,-34 27,-28 19,-23 Z"
              fill="#f1f5f9"
              stroke="#334155"
              strokeWidth="1.5"
              strokeLinejoin="round"
            />
            <path d="M27,-24 L30,-20 M31,-30 L35,-28" stroke="#7e22ce" strokeWidth="1.6" strokeLinecap="round" opacity="0.85" />
          </g>

          {/* Powerful muscular snowy-white tiger legs & claws */}
          <path d="M-14,-15 L-17,-2 L-15,5 L-7,5 L-6,-4 L-5,-15 Z" fill="#e2e8f0" stroke="#334155" strokeWidth="1.6" strokeLinejoin="round" />
          <path d="M-15,5 L-17,6.5 M-12,5 L-13,6.8 M-9,5 L-9.5,6.8" stroke="#1e293b" strokeWidth="1.4" strokeLinecap="round" />
          <path d="M-3,-14 L-4,-1 L-2,6 L6,5.5 L6,-3 L6,-14 Z" fill="#f8fafc" stroke="#334155" strokeWidth="1.6" strokeLinejoin="round" />
          <path d="M-2,6 L-3.5,7.4 M1.5,5.8 L0.8,7.4 M4.5,5.6 L4.2,7.3" stroke="#1e293b" strokeWidth="1.4" strokeLinecap="round" />
          <path d="M9,-15 L10,-2 L11,5 L18,4.5 L18,-4 L16,-16 Z" fill="#e2e8f0" stroke="#334155" strokeWidth="1.6" strokeLinejoin="round" />
          <path d="M11,5 L9.8,6.5 M14,4.8 L13.5,6.5 M16.8,4.6 L16.8,6.4" stroke="#1e293b" strokeWidth="1.4" strokeLinecap="round" />

          {/* Muscular white tiger torso with purple flank stripes */}
          <path
            d="M-18,-24 C-20,-37 -7,-44 8,-40 C20,-37 25,-26 21,-15 C14,-9 -8,-9 -18,-24 Z"
            fill="#f8fafc"
            stroke="#334155"
            strokeWidth="1.9"
            strokeLinejoin="round"
          />
          {/* Shading along belly & hindquarter */}
          <path d="M-14,-16 Q2,-8 18,-16" fill="none" stroke="#cbd5e1" strokeWidth="4.2" opacity="0.7" />
          {/* Signature violet/purple tiger stripes */}
          <path
            d="M4,-39 C2,-32 1,-26 3,-20 M9,-39 C7,-32 6,-24 8,-18 M15,-36 C13,-30 13,-23 15,-18 M19,-30 C18,-26 18,-22 19,-18"
            fill="none"
            stroke="#7e22ce"
            strokeWidth="2.3"
            strokeLinecap="round"
            opacity="0.88"
          />

          {/* Fluffy white neck & shoulder ruff */}
          <path
            d="M-21,-28 C-23,-36 -18,-46 -8,-48 C-2,-46 1,-36 -4,-26 C-11,-23 -18,-24 -21,-28 Z"
            fill="#ffffff"
            stroke="#334155"
            strokeWidth="1.7"
            strokeLinejoin="round"
          />

          {/* Two tall spiraling GLOWING GOLDEN energy horns */}
          <path
            d="M-16,-45 C-23,-58 -25,-70 -19,-79 C-16,-84 -10,-82 -12,-76"
            fill="none"
            stroke="#f59e0b"
            strokeWidth="5.8"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
          <path
            d="M-16,-45 C-23,-58 -25,-70 -19,-79 C-16,-84 -10,-82 -12,-76"
            fill="none"
            stroke="#fef08a"
            strokeWidth="2.8"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
          <path
            d="M-7,-46 C-4,-60 5,-72 12,-78 C17,-82 22,-78 18,-72"
            fill="none"
            stroke="#f59e0b"
            strokeWidth="6.2"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
          <path
            d="M-7,-46 C-4,-60 5,-72 12,-78 C17,-82 22,-78 18,-72"
            fill="none"
            stroke="#fef08a"
            strokeWidth="3.0"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
          {/* Crackle lines along golden horns */}
          <path d="M-21,-58 L-16,-61 L-21,-67 M0,-60 L6,-64 L4,-70" fill="none" stroke="#ffffff" strokeWidth="1.1" strokeLinecap="round" opacity="0.9" />

          {/* Pointed white tiger ear */}
          <path d="M-6,-44 L-1,-52 L2,-42 Z" fill="#f1f5f9" stroke="#334155" strokeWidth="1.5" strokeLinejoin="round" />
          <path d="M-4,-45 L-1,-49 L0.5,-43.5 Z" fill="#fda4af" opacity="0.7" />

          {/* Fierce white tiger head */}
          <path
            d="M-24,-33 C-26,-40 -21,-47 -12,-47 C-4,-47 0,-41 -2,-33 C-4,-27 -10,-25 -16,-25 C-21,-25 -23,-29 -24,-33 Z"
            fill="#ffffff"
            stroke="#334155"
            strokeWidth="1.8"
            strokeLinejoin="round"
          />
          {/* Subtle purple brow stripe */}
          <path d="M-19,-42 L-16,-40 M-8,-43 L-11,-40" stroke="#7e22ce" strokeWidth="1.6" strokeLinecap="round" opacity="0.82" />
          {/* Glowing golden forehead runes */}
          <polygon points="-15,-45 -13.5,-42 -15,-39 -16.5,-42" fill="#fde047" className="animate-portal-pulse" />
          <polygon points="-10,-45.5 -8.7,-43 -10,-40.5 -11.3,-43" fill="#fef08a" className="animate-portal-pulse" />

          {/* Piercing glowing BLUE eyes ("de ojos azules") */}
          <ellipse cx="-18.2" cy="-35.8" rx="3.4" ry="2.2" fill="rgba(56,189,248,0.45)" className="animate-portal-pulse" />
          <path d="M-21,-36.2 Q-18.2,-38.2 -15.4,-35.6 Q-18.2,-33.8 -21,-36.2 Z" fill="#38bdf8" stroke="#0c4a6e" strokeWidth="1" />
          <circle cx="-18.4" cy="-35.9" r="1.2" fill="#e0f2fe" />
          <ellipse cx="-11.5" cy="-35.6" rx="2.9" ry="1.9" fill="rgba(56,189,248,0.45)" className="animate-portal-pulse" />
          <path d="M-13.8,-36 Q-11.5,-37.7 -9.2,-35.4 Q-11.5,-33.8 -13.8,-36 Z" fill="#38bdf8" stroke="#0c4a6e" strokeWidth="1" />
          <circle cx="-11.7" cy="-35.7" r="1.05" fill="#e0f2fe" />

          {/* Snout, rosy nose & saber fang */}
          <path d="M-22.5,-30.5 L-19,-32 L-16.5,-30 L-19.5,-28 Z" fill="#f43f5e" stroke="#4c0519" strokeWidth="1" strokeLinejoin="round" />
          <path d="M-22,-27 Q-19,-26 -15,-27.5" fill="none" stroke="#334155" strokeWidth="1.2" strokeLinecap="round" />
          <polygon points="-20.5,-26.5 -19.2,-21.8 -17.8,-26.5" fill="#fefce8" stroke="#475569" strokeWidth="0.9" />
          <polygon points="-15.8,-27 -14.8,-23.2 -13.8,-27" fill="#fefce8" stroke="#475569" strokeWidth="0.9" />
        </g>
      </g>
    );
  }

  if (variant === 'unicorn_pig') {
    const pScale = 1.06;
    return (
      <g transform={`scale(${flip * pScale}, ${pScale})`}>
        {/* Soft ground shadow indicating low float just above the tile */}
        <ellipse cx="0" cy="4" rx="14" ry="5" fill="rgba(45, 24, 34, 0.22)" />
        <g className="animate-pig-float">
          {/* Tiny floating sparkle stars around piglet */}
          <circle cx="-22" cy="-42" r="1.4" fill="#fde047" className="animate-portal-pulse" />
          <circle cx="24" cy="-38" r="1.2" fill="#7dd3fc" className="animate-portal-pulse" />
          <circle cx="-18" cy="-14" r="1.1" fill="#fde047" className="animate-portal-pulse" />

          {/* Iridescent cyan-pink fairy wings (gentle flutter) */}
          <g className="animate-pig-wing-gentle">
            <path
              d="M2,-27 C10,-43 24,-51 31,-46 C27,-34 17,-25 4,-22 Z"
              fill="#a5f3fc"
              stroke="#0e7490"
              strokeWidth="1.4"
              strokeLinejoin="round"
              opacity="0.88"
            />
            <path
              d="M5,-26 C14,-39 23,-45 27,-42 C22,-34 15,-27 6,-24 Z"
              fill="#fbcfe8"
              opacity="0.6"
            />
            <path d="M5,-26 L23,-40 M7,-25 L19,-32" stroke="#0891b2" strokeWidth="0.9" opacity="0.7" />
          </g>
          {/* Far small wing peeking behind ear */}
          <path
            d="M-3,-30 C-1,-42 4,-50 8,-47 C6,-38 3,-32 -1,-28 Z"
            fill="#67e8f9"
            stroke="#0e7490"
            strokeWidth="1.2"
            opacity="0.8"
          />

          {/* Cute curly pink tail */}
          <path
            d="M17,-20 C22,-22 23,-17 20,-15 C18,-14 19,-18 22,-17"
            fill="none"
            stroke="#9d174d"
            strokeWidth="1.4"
            strokeLinecap="round"
          />

          {/* Dainty little pink pig legs & hooves */}
          <path d="M-9,-11 L-11,1 L-7.5,2 L-5,-10 Z" fill="#f9d2dc" stroke="#6b2b3d" strokeWidth="1.3" strokeLinejoin="round" />
          <path d="M-11,1 L-7.5,2 L-8,4.2 L-11.2,3.5 Z" fill="#5b2c35" />
          <path d="M-3,-10 L-4,2 L-0.5,2.5 L1.5,-9 Z" fill="#f5bccb" stroke="#6b2b3d" strokeWidth="1.3" strokeLinejoin="round" />
          <path d="M-4,2 L-0.5,2.5 L-1,4.6 L-4.2,4 Z" fill="#5b2c35" />
          <path d="M7,-10 L7.5,1.5 L11,1.5 L11,-10 Z" fill="#f5bccb" stroke="#6b2b3d" strokeWidth="1.3" strokeLinejoin="round" />
          <path d="M7.5,1.5 L11,1.5 L10.6,3.8 L7.4,3.8 Z" fill="#5b2c35" />
          <path d="M12,-12 L15,0.5 L18.5,-0.5 L15.5,-12 Z" fill="#f9d2dc" stroke="#6b2b3d" strokeWidth="1.3" strokeLinejoin="round" />
          <path d="M15,0.5 L18.5,-0.5 L18.8,1.8 L15.3,2.6 Z" fill="#5b2c35" />

          {/* Plump pastel-pink piglet torso */}
          <ellipse cx="2" cy="-20" rx="16.5" ry="12" fill="#fce4ec" stroke="#6b2b3d" strokeWidth="1.7" />
          <path d="M-10,-15 Q2,-7 15,-14" fill="none" stroke="#f4b6c8" strokeWidth="4" opacity="0.65" />

          {/* Cute round piglet head */}
          <ellipse cx="-11" cy="-28" rx="11.5" ry="10.5" fill="#fce4ec" stroke="#6b2b3d" strokeWidth="1.7" />
          {/* Rosy blush cheek */}
          <ellipse cx="-12.5" cy="-23.5" rx="4.2" ry="2.6" fill="#f48fb1" opacity="0.55" />

          {/* Floppy pointed pink ear */}
          <path
            d="M-5,-34 C2,-36 8,-33 11,-28 C6,-25 0,-25 -4,-29 Z"
            fill="#f48fb1"
            stroke="#6b2b3d"
            strokeWidth="1.4"
            strokeLinejoin="round"
          />

          {/* Adorable round rosy pig snout & nostrils */}
          <ellipse cx="-21.5" cy="-28.5" rx="5.2" ry="4.4" fill="#f48fb1" stroke="#6b2b3d" strokeWidth="1.5" />
          <ellipse cx="-22.8" cy="-28.7" rx="1.1" ry="1.4" fill="#5b2c35" />
          <ellipse cx="-19.8" cy="-28.5" rx="1.1" ry="1.4" fill="#5b2c35" />

          {/* Cute smiling dark eye */}
          <path d="M-15.5,-31.5 C-14,-33 -11.5,-33 -10,-31.2" fill="none" stroke="#1f1713" strokeWidth="1.8" strokeLinecap="round" />
          <circle cx="-13" cy="-31.2" r="1.4" fill="#1f1713" />
          <circle cx="-13.5" cy="-31.7" r="0.5" fill="#ffffff" />
          {/* Happy gentle smile */}
          <path d="M-20.5,-24 C-18.5,-22.2 -15.5,-22.5 -14,-24" fill="none" stroke="#6b2b3d" strokeWidth="1.2" strokeLinecap="round" />

          {/* Spiraled unicorn horn */}
          <path
            d="M-14,-37 L-15.5,-54 L-9,-38 Z"
            fill="#9d4edd"
            stroke="#4c1d95"
            strokeWidth="1.3"
            strokeLinejoin="round"
          />
          <path d="M-14.2,-42 L-10.5,-41.5 M-14.7,-46.5 L-12,-46 M-15.1,-50.5 L-13.5,-50" stroke="#fce4ec" strokeWidth="1.1" />
          <circle cx="-15.5" cy="-54" r="2.2" fill="#fde047" opacity="0.9" className="animate-portal-pulse" />
        </g>
      </g>
    );
  }

  if (variant === 'unicorn_bunny') {
    const bScale = isBunnyBeast ? 1.44 : 1.06;
    const furMain = isBunnyBeast ? '#7c3f1d' : '#a8673a';
    const furLight = isBunnyBeast ? '#fed7aa' : '#f5f0e8';
    const furSpot = isBunnyBeast ? '#3b1507' : '#4a2a14';
    const outline = isBunnyBeast ? '#270a03' : '#3a2112';
    const hornFill = isBunnyBeast ? '#fde047' : '#d4a359';
    return (
      <g transform={`scale(${flip * bScale}, ${bScale})`}>
        <g className="animate-dragon-breath">
          {/* Fierce beast aura when transformed! */}
          {isBunnyBeast && (
            <ellipse
              cx="1"
              cy="-24"
              rx="28"
              ry="26"
              fill="rgba(251,146,60,0.28)"
              stroke="#fde047"
              strokeWidth="2.2"
              strokeDasharray="7 5"
              className="animate-portal-pulse"
            />
          )}

          {/* Fluffy cream bobtail */}
          <circle cx="16" cy="-8" r={isBunnyBeast ? 6.8 : 5.5} fill={furLight} stroke={outline} strokeWidth="1.4" />

          {/* Strong bunny haunches & feet */}
          <ellipse cx="7" cy="-12" rx="11.5" ry="10.5" fill={furMain} stroke={outline} strokeWidth="1.6" />
          {/* Dark spots on flank like the artwork */}
          <circle cx="9" cy="-15" r="2.2" fill={furSpot} opacity="0.82" />
          <circle cx="13" cy="-11" r="1.9" fill={furSpot} opacity="0.78" />
          <circle cx="5" cy="-9" r="1.6" fill={furSpot} opacity="0.75" />
          <path d="M-2,-3 L-11,-1.5 L-11,2.5 L8,2.5 C12,1.5 11,-2.5 5,-3 Z" fill={isBunnyBeast ? '#5c2b12' : '#7a4626'} stroke={outline} strokeWidth="1.5" strokeLinejoin="round" />

          {/* Plump upright torso & fluffy white chest tuft */}
          <ellipse cx="0" cy="-21" rx="12.5" ry="13.5" fill={furMain} stroke={outline} strokeWidth="1.6" />
          <path
            d="M-11,-26 C-13,-18 -9,-10 -1,-10 C3,-13 1,-21 -3,-28 Z"
            fill={furLight}
            stroke={isBunnyBeast ? '#9a3412' : '#9c8671'}
            strokeWidth="1.1"
          />

          {/* Cute tucked front paws (sharper claws in Beast Mode!) */}
          <path
            d="M-9,-22 C-15,-18 -17,-12 -14,-8 L-10,-9 C-11,-13 -9,-16 -5,-19 Z"
            fill={furMain}
            stroke={outline}
            strokeWidth="1.4"
            strokeLinejoin="round"
          />
          {isBunnyBeast && (
            <path d="M-14,-8 L-17.5,-6 M-12.5,-8.5 L-15.5,-5.5" stroke="#fef08a" strokeWidth="1.4" strokeLinecap="round" />
          )}

          {/* Round fluffy bunny head */}
          <ellipse cx="-5" cy="-35" rx="11.5" ry="9.5" fill={furMain} stroke={outline} strokeWidth="1.6" />
          {/* Bristled beast mane crest */}
          {isBunnyBeast && (
            <path
              d="M4,-41 L11,-46 L8,-38 L14,-39 L9,-33 L13,-29 L5,-30"
              fill="#f97316"
              stroke="#450a0a"
              strokeWidth="1.1"
              strokeLinejoin="round"
            />
          )}

          {/* Lop drooping ears */}
          <path
            d="M-11,-40 C-20,-39 -23,-29 -19,-22 C-14,-23 -11,-29 -9,-36 Z"
            fill={isBunnyBeast ? '#5c2b12' : '#7a4626'}
            stroke={outline}
            strokeWidth="1.5"
            strokeLinejoin="round"
          />
          <path
            d="M2,-40 C10,-39 14,-29 11,-21 C6,-22 3,-29 1,-36 Z"
            fill={isBunnyBeast ? '#431407' : '#5e341b'}
            stroke={outline}
            strokeWidth="1.5"
            strokeLinejoin="round"
          />

          {/* Fluffy cheek muzzle & cute nose */}
          <ellipse cx="-11" cy="-32.5" rx="5.2" ry="3.8" fill={isBunnyBeast ? '#c27140' : '#c68352'} />
          <polygon points="-13.5,-34 -10.5,-34 -12,-32.2" fill="#f472b6" stroke={outline} strokeWidth="0.8" strokeLinejoin="round" />
          {/* Fierce beast fangs when transformed */}
          {isBunnyBeast && (
            <>
              <polygon points="-13.2,-31.5 -12.4,-28.6 -11.6,-31.5" fill="#ffffff" stroke="#270a03" strokeWidth="0.6" />
              <polygon points="-10.6,-31.5 -9.8,-28.8 -9.1,-31.5" fill="#ffffff" stroke="#270a03" strokeWidth="0.6" />
            </>
          )}

          {/* Glossy eyes (fierce glowing amber in Beast Mode!) */}
          <circle cx="-11.5" cy="-36.5" r={isBunnyBeast ? 2.5 : 2.1} fill={isBunnyBeast ? '#facc15' : '#1c120d'} stroke={isBunnyBeast ? '#450a0a' : 'none'} strokeWidth="0.7" />
          <circle cx="-12.1" cy="-37.2" r="0.75" fill="#ffffff" />
          <circle cx="-4.8" cy="-36" r={isBunnyBeast ? 2.8 : 2.3} fill={isBunnyBeast ? '#fde047' : '#1c120d'} stroke={isBunnyBeast ? '#450a0a' : 'none'} strokeWidth="0.7" />
          <circle cx="-5.5" cy="-36.8" r="0.85" fill="#ffffff" />
          {isBunnyBeast && (
            <path d="M-13.5,-39.5 L-9.5,-38 M-7,-38.2 L-2.5,-40" stroke="#270a03" strokeWidth="1.5" strokeLinecap="round" />
          )}

          {/* Tall spiraling golden unicorn horn */}
          <path
            d="M-8,-42 L-9,-66 L-2,-42 Z"
            fill={hornFill}
            stroke={outline}
            strokeWidth="1.4"
            strokeLinejoin="round"
          />
          <path d="M-7.8,-47 L-3.6,-46.5 M-8.1,-52 L-4.8,-51.5 M-8.5,-57 L-6.2,-56.5" stroke="#fffbeb" strokeWidth="1.15" />
          {isBunnyBeast && (
            <circle cx="-9" cy="-66" r="4.2" fill="#fef08a" opacity="0.95" className="animate-portal-pulse" />
          )}
        </g>
      </g>
    );
  }

  if (variant === 'cabbage_frog') {
    const fScale = 1.06;
    if (isRolling) {
      return (
        <g transform={`scale(${flip * fScale}, ${fScale})`}>
          {/* Speed dust shadow underneath rolling ball */}
          <ellipse cx="14" cy="2" rx="14" ry="4" fill="rgba(163,230,53,0.42)" />
          <g transform="translate(0, -21)">
            <g className="animate-cabbage-roll">
              {/* Outer plump curled cabbage ball */}
              <circle cx="0" cy="0" r="20.5" fill="#65924a" stroke="#2c4420" strokeWidth="2.1" />
              {/* Layered spiral leaf folds */}
              <path
                d="M-19,-3 C-10,-16 8,-18 19,-6 C10,-2 -4,-2 -19,-3 Z"
                fill="#7ea95a"
                stroke="#2c4420"
                strokeWidth="1.5"
                strokeLinejoin="round"
              />
              <path
                d="M-14,14 C-18,0 -6,-14 10,-14 C10,-2 2,10 -14,14 Z"
                fill="#598341"
                stroke="#2c4420"
                strokeWidth="1.4"
                strokeLinejoin="round"
              />
              <path
                d="M17,9 C6,19 -10,16 -16,5 C-5,0 7,1 17,9 Z"
                fill="#8cb363"
                stroke="#2c4420"
                strokeWidth="1.4"
                strokeLinejoin="round"
              />
              {/* Cream cabbage ribs & spiral swirl */}
              <path
                d="M-14,-8 C-4,-14 8,-11 13,-2 M-11,10 C-2,14 9,10 14,2 M-6,0 C0,-7 9,-4 6,5"
                fill="none"
                stroke="#d6da9b"
                strokeWidth="1.8"
                strokeLinecap="round"
                opacity="0.9"
              />
              {/* Cute tucked frog eye peeking while spinning */}
              <circle cx="-7" cy="-5" r="4.2" fill="#efe3a5" stroke="#2c4420" strokeWidth="1.3" />
              <ellipse cx="-8" cy="-5" rx="2.3" ry="1.6" fill="#1e596b" />
              <circle cx="-6.6" cy="-6" r="0.8" fill="#ffffff" />
            </g>
            {/* Dynamic motion arcs around the rolling ball */}
            <path d="M18,-14 A22,22 0 0,1 22,10" fill="none" stroke="#d9f99d" strokeWidth="2.4" strokeLinecap="round" opacity="0.9" />
            <path d="M15,16 A24,24 0 0,1 -6,21" fill="none" stroke="#a3e635" strokeWidth="1.8" strokeLinecap="round" opacity="0.8" />
          </g>
        </g>
      );
    }
    return (
      <g transform={`scale(${flip * fScale}, ${fScale})`}>
        <g className="animate-dragon-breath">
          {/* Plump round cabbage-frog base body */}
          <ellipse cx="2" cy="-21" rx="22" ry="18.5" fill="#6b9651" stroke="#2c4420" strokeWidth="1.9" />
          {/* Rear folded cabbage leaf shell */}
          <path
            d="M-14,-28 C-6,-42 15,-41 24,-24 C27,-16 26,-9 21,-5 C15,-12 10,-22 -2,-27 C-7,-28 -11,-27 -14,-28 Z"
            fill="#5e8a45"
            stroke="#2c4420"
            strokeWidth="1.6"
            strokeLinejoin="round"
          />
          {/* Leaf veins on back */}
          <path
            d="M-2,-34 C6,-32 14,-25 20,-15 M2,-29 C10,-25 16,-19 21,-10 M-8,-31 C0,-33 10,-32 18,-27"
            fill="none"
            stroke="#a9c779"
            strokeWidth="1.4"
            strokeLinecap="round"
            opacity="0.82"
          />
          {/* Big plump folded throat / belly cabbage leaf */}
          <path
            d="M-18,-22 C-22,-13 -20,-3 -9,2 C2,5 12,1 15,-9 C9,-19 -4,-23 -18,-22 Z"
            fill="#7da458"
            stroke="#2c4420"
            strokeWidth="1.7"
            strokeLinejoin="round"
          />
          {/* Cream-tan belly fade & curved cabbage ribs */}
          <path
            d="M-15,-21 C-16,-11 -12,-3 -3,1 M-9,-21 C-8,-12 -4,-4 3,-1 M-3,-19 C1,-12 4,-6 9,-4"
            fill="none"
            stroke="#c5cb87"
            strokeWidth="1.5"
            strokeLinecap="round"
            opacity="0.88"
          />
          {/* Cute wide frog mouth ridge */}
          <path
            d="M-19,-22 C-13,-24 -7,-23 -2,-20"
            fill="none"
            stroke="#2c4420"
            strokeWidth="1.9"
            strokeLinecap="round"
          />
          {/* Pale cream-yellow snout ridge running between the bulging eyes */}
          <path
            d="M-16,-24 C-15,-31 -12,-36 -7,-38 C-3,-36 -4,-30 -6,-23 Z"
            fill="#d4d299"
            stroke="#3f5226"
            strokeWidth="1.2"
            strokeLinejoin="round"
          />
          {/* Far bulging eye */}
          <ellipse cx="-16" cy="-31" rx="5.2" ry="5.6" fill="#e5d99f" stroke="#2c4420" strokeWidth="1.5" />
          <ellipse cx="-17.2" cy="-31.2" rx="3" ry="2.2" fill="#215568" transform="rotate(-12 -17 -31)" />
          <circle cx="-18" cy="-32.5" r="1.2" fill="#ffffff" />
          {/* Near bulging eye */}
          <ellipse cx="-6.5" cy="-30.5" rx="6.6" ry="6.8" fill="#efe3a5" stroke="#2c4420" strokeWidth="1.7" />
          <ellipse cx="-7.5" cy="-30.2" rx="4.2" ry="2.7" fill="#1e596b" transform="rotate(-10 -7.5 -30.2)" />
          <circle cx="-5.5" cy="-32" r="1.5" fill="#ffffff" />
          {/* Rear bent green/tan leg */}
          <path
            d="M11,-15 C14,-23 22,-20 23,-9 C23,-4 21,0 16,2 L12,3 L14,5 L21,5 C23,4 22,1 19,-1"
            fill="#6c914d"
            stroke="#2c4420"
            strokeWidth="1.5"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
          {/* Little tan webbed toes (back foot) */}
          <path d="M11,2 L8,4.2 L12,5.5 L16,5.5 L19,4.2" fill="#b8a773" stroke="#2c4420" strokeWidth="1.3" strokeLinejoin="round" />
          {/* Front little tan-olive leg & toes */}
          <path
            d="M-5,-12 L-8,2 L-11,4.8 L-6,6 L-2.5,5.2 L-1,1 L1,-11 Z"
            fill="#7b9e59"
            stroke="#2c4420"
            strokeWidth="1.5"
            strokeLinejoin="round"
          />
          <path d="M-11,4.5 L-13,5.6 M-8.5,5.8 L-9.5,7.2 M-5.2,6.2 L-5.2,7.5" stroke="#b8a773" strokeWidth="2.1" strokeLinecap="round" />
          <path d="M-17,-3 L-20,0 L-16,1.8 L-13,0.6" fill="#b8a773" stroke="#2c4420" strokeWidth="1.3" strokeLinejoin="round" />
          {/* Soft green leaf sheen dot */}
          <ellipse cx="4" cy="-33" rx="6" ry="2.4" fill="#b5d484" opacity="0.55" transform="rotate(-10 4 -33)" />
        </g>
      </g>
    );
  }

  if (variant === 'crystal_lynx') {
    const lScale = 1.08;
    return (
      <g transform={`scale(${flip * lScale}, ${lScale})`}>
        <g className="animate-dragon-breath">
          {/* Curved fluffy armored tail with pink stripes */}
          <g className="animate-tail-sway">
            <path
              d="M12,-14 C23,-15 30,-7 26,1 C22,5 15,3 14,-2 C18,-1 21,-3 20,-7 C18,-10 14,-11 10,-10 Z"
              fill="#b5aa86"
              stroke="#2e2a1f"
              strokeWidth="1.5"
              strokeLinejoin="round"
            />
            <path d="M18,-13 L21,-9 M23,-10 L25,-5 M24,-2 L21,2" stroke="#c026d3" strokeWidth="1.9" strokeLinecap="round" opacity="0.82" />
          </g>

          {/* Strong armored hind legs & claws */}
          <path d="M6,-15 L14,-7 L11,2 L16,3.5 L15,5.5 L6,5 L4,-1 C2,-6 4,-12 6,-15 Z" fill="#8f8969" stroke="#2e2a1f" strokeWidth="1.5" strokeLinejoin="round" />
          <path d="M6,5 L4,6 M9,5.5 L7.5,6.6 M12,5.5 L11,6.6" stroke="#18181b" strokeWidth="1.2" strokeLinecap="round" />

          {/* Slight front paws raised alertly like the artwork */}
          <path d="M-8,-18 L-15,-10 L-13,-2 L-9,-3 L-10,-9 L-5,-15 Z" fill="#9c9472" stroke="#2e2a1f" strokeWidth="1.4" strokeLinejoin="round" />
          <path d="M-13,-2 L-14.5,0.5 M-11,-2.2 L-12,0.5" stroke="#18181b" strokeWidth="1.1" strokeLinecap="round" />
          <path d="M-4,-17 L-9,-9 L-7,0 L-3,-1 L-4,-8 L0,-14 Z" fill="#c7bc98" stroke="#2e2a1f" strokeWidth="1.4" strokeLinejoin="round" />
          <path d="M-7,0 L-8,2.2 M-4.5,0 L-5.2,2.2" stroke="#18181b" strokeWidth="1.1" strokeLinecap="round" />

          {/* Upright agile feline-lizard torso */}
          <path
            d="M-7,-28 C-11,-22 -10,-14 -4,-10 C2,-6 11,-7 15,-13 C17,-19 13,-25 6,-28 Z"
            fill="#b5aa85"
            stroke="#2e2a1f"
            strokeWidth="1.7"
            strokeLinejoin="round"
          />
          {/* Armored green-brown reptile scale plates across back */}
          <path
            d="M-1,-27 C5,-28 13,-23 15,-15 C11,-12 6,-13 2,-17 C-1,-20 -2,-24 -1,-27 Z"
            fill="#66684f"
            stroke="#2e2a1f"
            strokeWidth="1.3"
            strokeLinejoin="round"
          />
          <path d="M2,-25 L7,-21 M5,-23 L10,-18 M8,-20 L13,-15" stroke="#3f4130" strokeWidth="1.2" strokeLinecap="round" />

          {/* Vivid magenta-pink crystal markings across chest & flank */}
          <path d="M-8,-23 L-2,-20 M-9,-18 L-1,-15 M2,-12 L8,-10" stroke="#d946ef" strokeWidth="2.1" strokeLinecap="round" opacity="0.88" />
          <path d="M-7,-26 L-1,-24" stroke="#ec4899" strokeWidth="1.8" strokeLinecap="round" />

          {/* Sharp ivory horn spikes protruding from back & shoulders */}
          <polygon points="1,-28 4,-34 7,-27" fill="#f5f5f0" stroke="#2e2a1f" strokeWidth="1.2" strokeLinejoin="round" />
          <polygon points="6,-26 11,-32 12,-23" fill="#f5f5f0" stroke="#2e2a1f" strokeWidth="1.2" strokeLinejoin="round" />
          <polygon points="11,-21 17,-25 16,-17" fill="#e7e5dc" stroke="#2e2a1f" strokeWidth="1.2" strokeLinejoin="round" />

          {/* Expressive upright feline head with plated crown & jaw spikes */}
          <path
            d="M-13,-37 C-15,-43 -10,-48 -4,-47 C3,-46 7,-40 5,-33 C3,-29 -4,-28 -10,-31 C-13,-32 -14,-35 -13,-37 Z"
            fill="#cfc5a1"
            stroke="#2e2a1f"
            strokeWidth="1.6"
            strokeLinejoin="round"
          />
          {/* Pointed lynx ears with pink inner ear */}
          <polygon points="-10,-45 -9,-54 -4,-47" fill="#b5aa85" stroke="#2e2a1f" strokeWidth="1.3" strokeLinejoin="round" />
          <polygon points="-8.5,-46 -8.2,-51.5 -5.5,-47" fill="#f472b6" />
          <polygon points="-3,-46 2,-55 4,-44" fill="#9c9472" stroke="#2e2a1f" strokeWidth="1.3" strokeLinejoin="round" />
          <polygon points="-1.2,-46 1.5,-52 2.6,-45" fill="#ec4899" />

          {/* Cheek & chin ivory spikes */}
          <polygon points="3,-37 9,-39 5,-33" fill="#f5f5f0" stroke="#2e2a1f" strokeWidth="1.1" strokeLinejoin="round" />
          <polygon points="-1,-31 3,-27 -4,-29" fill="#f5f5f0" stroke="#2e2a1f" strokeWidth="1.1" strokeLinejoin="round" />
          {/* Little forehead ridge horns */}
          <polygon points="-7,-47 -6,-51 -4,-47" fill="#e7e5dc" stroke="#2e2a1f" strokeWidth="1" />

          {/* Vivid magenta face stripes */}
          <path d="M-2,-37 L3,-35 M-1,-40 L4,-39" stroke="#d946ef" strokeWidth="1.5" strokeLinecap="round" />

          {/* Big expressive golden-amber eyes */}
          <circle cx="-10" cy="-39.5" r="2.8" fill="#18181b" />
          <circle cx="-10" cy="-39.5" r="2.1" fill="#eab308" />
          <circle cx="-10.2" cy="-39.5" r="1.2" fill="#18181b" />
          <circle cx="-10.8" cy="-40.4" r="0.7" fill="#ffffff" />

          <circle cx="-3.5" cy="-39" r="3.1" fill="#18181b" />
          <circle cx="-3.5" cy="-39" r="2.4" fill="#facc15" />
          <circle cx="-3.7" cy="-39" r="1.3" fill="#18181b" />
          <circle cx="-4.4" cy="-39.9" r="0.8" fill="#ffffff" />

          {/* Cute pink feline nose & fierce little white fangs */}
          <polygon points="-9.5,-35.5 -7,-35.5 -8.3,-33.8" fill="#f472b6" stroke="#2e2a1f" strokeWidth="0.8" strokeLinejoin="round" />
          <path d="M-11,-32.8 L-8.3,-33.4 L-5.5,-32.5" fill="none" stroke="#2e2a1f" strokeWidth="1.1" strokeLinecap="round" />
          <polygon points="-10.3,-33 -9.4,-30.5 -8.7,-33" fill="#ffffff" stroke="#2e2a1f" strokeWidth="0.7" />
          <polygon points="-7.2,-32.8 -6.3,-30.2 -5.7,-32.5" fill="#ffffff" stroke="#2e2a1f" strokeWidth="0.7" />

          {/* Subtle glowing pink crystal motes */}
          <circle cx="19" cy="-31" r="1.5" fill="#f472b6" opacity="0.8" className="animate-portal-pulse" />
          <circle cx="-16" cy="-46" r="1.2" fill="#e879f9" opacity="0.7" className="animate-portal-pulse" />
        </g>
      </g>
    );
  }

  if (variant === 'shadow_steed') {
    const sScale = 1.24;
    return (
      <g transform={`scale(${flip * sScale}, ${sScale})`}>
        <g className="animate-dragon-breath">
          <ellipse cx="2" cy="-26" rx="30" ry="20" fill="rgba(88,28,135,0.22)" stroke="#7c3aed" strokeWidth="1.1" strokeDasharray="5 5" className="animate-portal-pulse" />
          {/* Tattered spectral back wing */}
          <g className="animate-wing-flap">
            <path d="M-2,-28 C0,-43 5,-58 10,-65 C15,-57 21,-51 27,-48 C20,-43 15,-37 11,-31 C7,-33 3,-30 -2,-28 Z" fill="#1e1b2e" stroke="#09090b" strokeWidth="1.3" strokeLinejoin="round" />
            <path d="M10,-65 L12,-42 M10,-65 L19,-48" stroke="#7c3aed" strokeWidth="1" opacity="0.7" />
          </g>
          {/* Wispy violet-black tail */}
          <g className="animate-tail-sway">
            <path d="M16,-24 C25,-31 34,-23 35,-9 C33,-3 30,2 28,6 C27,-4 24,-12 20,-16 C18,-12 16,-7 15,-2 Z" fill="#18122b" stroke="#09090b" strokeWidth="1.2" strokeLinejoin="round" />
            <path d="M19,-22 C27,-24 32,-17 32,-6" fill="none" stroke="#a855f7" strokeWidth="1" opacity="0.7" />
          </g>
          {/* Slender skeletal legs */}
          <path d="M11,-17 L16,-8 L12,3 L14,5 L19,-8 L14,-17 Z" fill="#18122b" stroke="#09090b" strokeWidth="1.2" />
          <path d="M16,-16 L21,-6 L16,0 L18.5,2 L24,-6 L19,-17 Z" fill="#231942" stroke="#09090b" strokeWidth="1.2" />
          <path d="M-10,-18 L-17,-13 L-14,-4 L-16,-2 L-12,-2.5 L-15,-12 L-8,-17 Z" fill="#18122b" stroke="#09090b" strokeWidth="1.2" />
          <path d="M-6,-17 L-9,-8 L-10,3.5 L-7.5,3.5 L-6.5,-8 L-3,-16 Z" fill="#231942" stroke="#09090b" strokeWidth="1.2" />
          {/* Gaunt shadow body with glowing violet ribs */}
          <path d="M-13,-24 C-10,-31 1,-31 8,-28 C14,-26 18,-26 20,-22 C18,-16 14,-15 9,-16 C5,-18 2,-12 -4,-13 C-9,-14 -13,-18 -13,-24 Z" fill="#1e1b2e" stroke="#09090b" strokeWidth="1.5" strokeLinejoin="round" />
          <path d="M-7,-26 C-9,-21 -8,-17 -5,-15 M-3.5,-27 C-5,-21 -4,-17 -1,-14.5 M0,-27 C-1.5,-21 -0.5,-17 2.5,-15 M3.5,-26 C2,-21 3,-17 6,-15.5" fill="none" stroke="#67e8f9" strokeWidth="1.15" opacity="0.78" strokeLinecap="round" />
          {/* Neck & front wing */}
          <path d="M-12,-23 C-15,-32 -16,-39 -12,-44 L-6,-41 C-8,-35 -6,-28 -3,-22 Z" fill="#18122b" stroke="#09090b" strokeWidth="1.4" />
          <g className="animate-wing-flap">
            <path d="M-5,-27 C-4,-42 1,-56 7,-69 C11,-63 18,-58 24,-57 C20,-51 16,-46 13,-42 C17,-42 20,-41 22,-38 C16,-37 11,-34 8,-29 C3,-30 -1,-28 -5,-27 Z" fill="#2b2147" stroke="#09090b" strokeWidth="1.5" strokeLinejoin="round" />
            <path d="M-2,-28 C-1,-41 3,-55 7,-68 M7,-68 L10,-39 M7,-68 L16,-49 M7,-68 L23,-57" fill="none" stroke="#9333ea" strokeWidth="1.1" opacity="0.78" strokeLinecap="round" />
          </g>
          {/* Smoky mane */}
          <g className="animate-cape-sway">
            <path d="M-11,-44 C-17,-40 -19,-32 -16,-23 L-13,-28 L-11,-21 L-8,-29 L-6,-24 C-4,-32 -4,-39 -8,-44 Z" fill="#3b0764" stroke="#09090b" strokeWidth="1" opacity="0.92" />
          </g>
          {/* Skull-like head & cyan eye */}
          <path d="M-10,-46 L-26,-35 L-25,-30.5 L-21,-32 L-19,-30 L-11,-36 L-6,-42 Z" fill="#1e1b2e" stroke="#09090b" strokeWidth="1.4" strokeLinejoin="round" />
          <polygon points="-10,-45 -7,-54 -5.5,-44" fill="#18122b" stroke="#09090b" strokeWidth="1.2" />
          <circle cx="-13.5" cy="-40.5" r="2" fill="#09090b" />
          <circle cx="-13.7" cy="-40.5" r="1.4" fill="#67e8f9" className="animate-portal-pulse" />
          <circle cx="-21" cy="-50" r="1.2" fill="#c084fc" opacity="0.75" className="animate-portal-pulse" />
          <circle cx="22" cy="-44" r="1.3" fill="#67e8f9" opacity="0.65" className="animate-portal-pulse" />
        </g>
      </g>
    );
  }

  if (variant === 'shadow_hound') {
    const hScale = 1.2;
    return (
      <g transform={`scale(${flip * hScale}, ${hScale})`}>
        <g className="animate-dragon-breath">
          <ellipse cx="2" cy="-18" rx="28" ry="15" fill="rgba(59,7,100,0.25)" stroke="#a855f7" strokeWidth="1.1" strokeDasharray="5 4" className="animate-portal-pulse" />
          {/* Wispy spiked shadow tail */}
          <g className="animate-tail-sway">
            <path d="M16,-19 C26,-29 33,-24 34,-15 C30,-18 27,-13 24,-10 C22,-14 19,-14 16,-16 Z" fill="#1e1b2e" stroke="#09090b" strokeWidth="1.2" strokeLinejoin="round" />
            <path d="M18,-18 C25,-25 30,-22 31,-16" fill="none" stroke="#c084fc" strokeWidth="1" opacity="0.75" />
          </g>
          {/* Legs */}
          <path d="M10,-14 L15,-6 L12,3 L15,3 L18,-6 L13,-14 Z" fill="#18122b" stroke="#09090b" strokeWidth="1.2" />
          <path d="M15,-14 L21,-5 L18,4 L21,4 L24,-5 L18,-14 Z" fill="#2e1065" stroke="#09090b" strokeWidth="1.2" />
          <path d="M-12,-14 L-16,-5 L-17,3.5 L-14,3.5 L-13,-5 L-9,-14 Z" fill="#18122b" stroke="#09090b" strokeWidth="1.2" />
          <path d="M-7,-14 L-10,-5 L-11,4.5 L-8,4.5 L-7,-5 L-4,-14 Z" fill="#2e1065" stroke="#09090b" strokeWidth="1.2" />
          {/* Lean skeletal wolf body + jagged shadow spine */}
          <path d="M-14,-21 C-10,-28 2,-28 11,-24 C16,-22 19,-21 19,-16 C16,-11 11,-11 6,-13 C1,-15 -5,-11 -11,-13 C-15,-15 -16,-18 -14,-21 Z" fill="#1e1b2e" stroke="#09090b" strokeWidth="1.5" strokeLinejoin="round" />
          <path d="M-10,-26 L-7,-32 L-3,-27 L1,-33 L5,-26 L10,-30 L13,-24" fill="#3b0764" stroke="#09090b" strokeWidth="1" strokeLinejoin="round" />
          {/* Exposed glowing ribs */}
          <path d="M-7,-23 C-9,-19 -8,-15 -5,-14 M-3,-24 C-5,-19 -4,-15 -1,-13.5 M1,-23 C-1,-19 0,-15 3,-14 M5,-22 C3,-19 4,-16 7,-15" fill="none" stroke="#a855f7" strokeWidth="1.2" strokeLinecap="round" opacity="0.85" />
          {/* Snarling wolf skull head */}
          <path d="M-12,-24 L-21,-30 L-31,-23 L-29,-18 L-23,-19 L-20,-15 L-12,-17 Z" fill="#18122b" stroke="#09090b" strokeWidth="1.4" strokeLinejoin="round" />
          <path d="M-28,-19.5 L-26.5,-21 L-25,-19.2 L-23.5,-21 L-22,-19" fill="none" stroke="#e2e8f0" strokeWidth="1" strokeLinejoin="round" />
          <polygon points="-14,-27 -11,-36 -8,-25" fill="#1e1b2e" stroke="#09090b" strokeWidth="1.2" />
          <polygon points="-18,-27 -16,-34 -13,-26" fill="#2e1065" stroke="#09090b" strokeWidth="1.1" />
          <circle cx="-19" cy="-24" r="2.2" fill="#09090b" />
          <circle cx="-19.2" cy="-24" r="1.45" fill="#38bdf8" className="animate-portal-pulse" />
        </g>
      </g>
    );
  }

  if (variant === 'shadow_raven') {
    const rScale = 1.24;
    return (
      <g transform={`scale(${flip * rScale}, ${rScale}) translate(0, -10)`}>
        <g className="animate-griffin-hover">
          <ellipse cx="0" cy="-22" rx="28" ry="18" fill="rgba(15,23,42,0.28)" stroke="#67e8f9" strokeWidth="1" strokeDasharray="5 5" className="animate-portal-pulse" />
          {/* Rear tattered raven wing */}
          <g className="animate-wing-flap">
            <path d="M-2,-24 C6,-38 18,-48 30,-44 C25,-37 22,-31 20,-26 C24,-25 26,-23 27,-20 C19,-18 11,-18 4,-20 Z" fill="#18122b" stroke="#09090b" strokeWidth="1.3" strokeLinejoin="round" />
          </g>
          {/* Ragged shadow tail feathers */}
          <g className="animate-tail-sway">
            <path d="M10,-16 L28,-8 L22,-5 L30,0 L16,-4 L20,2 L8,-10 Z" fill="#1e1b2e" stroke="#09090b" strokeWidth="1.2" strokeLinejoin="round" />
          </g>
          {/* Small bony talons */}
          <path d="M-2,-10 L-5,-1 L-9,0 M-5,-1 L-3,2 M4,-11 L2,-2 L-2,-1" stroke="#09090b" strokeWidth="1.4" strokeLinecap="round" fill="none" />
          {/* Obsidian raven torso */}
          <ellipse cx="0" cy="-20" rx="13" ry="10" transform="rotate(-18 0 -20)" fill="#1e1b2e" stroke="#09090b" strokeWidth="1.5" />
          <path d="M-6,-22 C-2,-20 2,-20 6,-22 M-4,-17 C0,-15 4,-16 7,-18" stroke="#c084fc" strokeWidth="1.1" fill="none" opacity="0.72" strokeLinecap="round" />
          {/* Front giant tattered shadow wing */}
          <g className="animate-wing-flap">
            <path d="M-5,-22 C-12,-42 -2,-60 12,-66 C10,-56 14,-49 20,-45 C14,-42 10,-37 8,-31 C13,-31 16,-29 17,-25 C10,-24 3,-22 -5,-22 Z" fill="#2e1065" stroke="#09090b" strokeWidth="1.5" strokeLinejoin="round" />
            <path d="M-2,-26 C-4,-42 2,-55 12,-65 M12,-65 L6,-34 M12,-65 L14,-46" fill="none" stroke="#67e8f9" strokeWidth="1.1" opacity="0.75" strokeLinecap="round" />
          </g>
          {/* Gothic skull beak head */}
          <path d="M-8,-28 C-14,-35 -12,-43 -4,-42 C2,-41 4,-35 1,-29 Z" fill="#18122b" stroke="#09090b" strokeWidth="1.4" />
          <path d="M-12,-36 L-28,-31 L-24,-28 L-10,-30 Z" fill="#0f172a" stroke="#09090b" strokeWidth="1.3" strokeLinejoin="round" />
          <circle cx="-7" cy="-35.5" r="2.2" fill="#09090b" />
          <circle cx="-7.2" cy="-35.5" r="1.45" fill="#e879f9" className="animate-portal-pulse" />
          <circle cx="-18" cy="-48" r="1.4" fill="#67e8f9" opacity="0.8" className="animate-portal-pulse" />
          <circle cx="24" cy="-34" r="1.3" fill="#c084fc" opacity="0.75" className="animate-portal-pulse" />
        </g>
      </g>
    );
  }

  if (variant === 'shadow_drake') {
    const dScale = 1.28;
    return (
      <g transform={`scale(${flip * dScale}, ${dScale})`}>
        <g className="animate-dragon-breath">
          {/* Dark eclipse aura ring */}
          <ellipse
            cx="0"
            cy="-2"
            rx="28"
            ry="10"
            fill="rgba(30,10,55,0.42)"
            stroke="#c084fc"
            strokeWidth="1.2"
            strokeDasharray="6 4"
            className="animate-portal-pulse"
          />
          {/* Rear tattered shadow wing */}
          <g className="animate-wing-flap">
            <path
              d="M2,-28 C12,-48 26,-56 36,-48 C30,-40 26,-33 23,-26 C28,-24 30,-20 27,-16 C18,-18 10,-22 2,-28 Z"
              fill="#180d29"
              stroke="#09090b"
              strokeWidth="1.4"
              strokeLinejoin="round"
            />
          </g>
          {/* Spiked shadow tail */}
          <g className="animate-tail-sway">
            <path
              d="M12,-14 C24,-10 34,-14 40,-24 L36,-14 L42,-8 L30,-8 C22,-4 15,-5 10,-10 Z"
              fill="#1e1b2e"
              stroke="#09090b"
              strokeWidth="1.4"
              strokeLinejoin="round"
            />
          </g>
          {/* Clawed legs */}
          <path d="M-8,-10 L-11,1 L-16,3 M-11,1 L-8,4 M8,-10 L6,1 L2,3 M6,1 L9,4" stroke="#09090b" strokeWidth="2.8" strokeLinecap="round" fill="none" />
          <path d="M-8,-10 L-11,1 M8,-10 L6,1" stroke="#3b0764" strokeWidth="1.5" strokeLinecap="round" fill="none" />
          {/* Armored obsidian dragon torso */}
          <path
            d="M-16,-14 C-18,-26 -6,-34 10,-28 C20,-24 22,-12 14,-8 C4,-4 -10,-6 -16,-14 Z"
            fill="#1e1230"
            stroke="#09090b"
            strokeWidth="1.6"
            strokeLinejoin="round"
          />
          {/* Glowing violet underbelly ribs */}
          <path
            d="M-12,-14 C-6,-10 4,-10 10,-14 M-9,-18 C-4,-15 4,-15 9,-18 M-6,-22 C-2,-20 4,-20 8,-22"
            stroke="#a855f7"
            strokeWidth="1.3"
            fill="none"
            strokeLinecap="round"
            opacity="0.82"
          />
          {/* Front jagged skeletal shadow wing */}
          <g className="animate-wing-flap">
            <path
              d="M-2,-26 C-8,-46 6,-62 22,-60 C16,-50 18,-42 25,-36 C17,-34 12,-29 10,-22 C16,-21 19,-18 17,-14 C9,-16 3,-20 -2,-26 Z"
              fill="#2e1065"
              stroke="#09090b"
              strokeWidth="1.6"
              strokeLinejoin="round"
            />
            <path
              d="M0,-28 C2,-42 10,-53 20,-58 M20,-58 L10,-29 M20,-58 L18,-40"
              fill="none"
              stroke="#67e8f9"
              strokeWidth="1.2"
              opacity="0.78"
              strokeLinecap="round"
            />
          </g>
          {/* Neck & horned shadow dragon head */}
          <path
            d="M-10,-24 C-16,-32 -18,-40 -14,-44 C-10,-46 -6,-40 -4,-30 Z"
            fill="#1e1230"
            stroke="#09090b"
            strokeWidth="1.5"
            strokeLinejoin="round"
          />
          <path
            d="M-12,-42 L-30,-38 L-28,-32 L-16,-31 L-10,-36 Z"
            fill="#180d29"
            stroke="#09090b"
            strokeWidth="1.5"
            strokeLinejoin="round"
          />
          {/* Twin swept-back horns */}
          <path d="M-14,-42 L-4,-54 L-9,-40 M-18,-41 L-12,-52 L-14,-40" fill="#4c1d95" stroke="#09090b" strokeWidth="1.2" strokeLinejoin="round" />
          {/* Glowing cyan-violet eye & fangs */}
          <circle cx="-18" cy="-38" r="2.2" fill="#09090b" />
          <circle cx="-18.3" cy="-38" r="1.4" fill="#67e8f9" className="animate-portal-pulse" />
          <path d="M-27,-32 L-25,-29 L-23,-32 M-22,-31.5 L-20,-28.5 L-18,-31" fill="#e9d5ff" />
          {/* Floating shadow embers */}
          <circle cx="-26" cy="-46" r="1.6" fill="#c084fc" className="animate-portal-pulse" />
          <circle cx="28" cy="-38" r="1.5" fill="#67e8f9" className="animate-portal-pulse" />
          <circle cx="2" cy="-54" r="1.3" fill="#e879f9" opacity="0.85" className="animate-portal-pulse" />
        </g>
      </g>
    );
  }

  if (variant === 'shadow_boss') {
    const bScale = 1.56;
    return (
      <g transform={`scale(${flip * bScale}, ${bScale})`}>
        <g className="animate-dragon-breath">
          {/* Solar Eclipse halo behind Umbrion */}
          <g transform="translate(2, -48)" className="animate-portal-pulse">
            <circle cx="0" cy="0" r="26" fill="rgba(168,85,247,0.22)" stroke="#67e8f9" strokeWidth="1.8" strokeDasharray="8 5" />
            <circle cx="0" cy="0" r="19" fill="#0b0817" stroke="#c084fc" strokeWidth="2.2" />
          </g>
          {/* Massive back wing */}
          <g className="animate-wing-flap">
            <path d="M-3,-28 C-2,-50 6,-70 15,-82 C21,-70 30,-62 38,-59 C29,-52 22,-44 16,-35 C10,-38 4,-33 -3,-28 Z" fill="#18122b" stroke="#09090b" strokeWidth="1.5" strokeLinejoin="round" />
            <path d="M15,-82 L15,-48 M15,-82 L26,-58 M15,-82 L36,-59" stroke="#a855f7" strokeWidth="1.2" opacity="0.75" />
          </g>
          {/* Blazing violet flame tail */}
          <g className="animate-tail-sway">
            <path d="M18,-25 C31,-37 43,-28 45,-10 C42,-2 38,4 34,9 C32,-4 29,-13 24,-18 C21,-13 19,-7 17,-1 Z" fill="#581c87" stroke="#09090b" strokeWidth="1.3" strokeLinejoin="round" />
            <path d="M22,-24 C32,-29 38,-20 38,-5" fill="none" stroke="#e879f9" strokeWidth="1.3" opacity="0.88" />
          </g>
          {/* Armored skeletal legs with violet flame hooves */}
          <path d="M12,-18 L18,-9 L13,2 L15,4 L20,-9 L15,-18 Z" fill="#18122b" stroke="#09090b" strokeWidth="1.3" />
          <path d="M17,-17 L24,-6 L17,0 L19.5,2 L26,-6.5 L20,-18 Z" fill="#2e1065" stroke="#09090b" strokeWidth="1.3" />
          <path d="M-11,-19 L-19,-14 L-15,-4 L-17.5,-2 L-13,-2.5 L-17,-13 L-9,-18 Z" fill="#18122b" stroke="#09090b" strokeWidth="1.3" />
          <path d="M-7,-18 L-10,-8 L-11,3.5 L-8.5,3.5 L-7.5,-8 L-4,-17 Z" fill="#2e1065" stroke="#09090b" strokeWidth="1.3" />
          <circle cx="-9.5" cy="4.5" r="2.2" fill="#e879f9" opacity="0.7" className="animate-portal-pulse" />
          <circle cx="19" cy="3" r="2" fill="#67e8f9" opacity="0.65" className="animate-portal-pulse" />
          {/* Sovereign armored rib torso */}
          <path d="M-14,-25 C-11,-33 1,-33 10,-29 C16,-27 21,-28 23,-23 C21,-17 16,-14 11,-16 C6,-18 2,-11 -5,-13 C-11,-14 -14,-19 -14,-25 Z" fill="#1e1b2e" stroke="#09090b" strokeWidth="1.7" strokeLinejoin="round" />
          <path d="M-8,-27 C-10,-22 -9,-17 -6,-15 M-4,-28 C-6,-22 -5,-17 -2,-14.5 M0,-28 C-2,-22 -1,-17 2,-15 M4,-27 C2,-22 3,-18 6,-16 M8,-26 C6,-22 7,-19 9.5,-17.5" fill="none" stroke="#c084fc" strokeWidth="1.45" strokeLinecap="round" />
          {/* Grand front wing */}
          <g className="animate-wing-flap">
            <path d="M-6,-28 C-6,-48 1,-67 10,-85 C16,-76 25,-70 33,-68 C28,-60 23,-54 19,-48 C24,-49 27,-47 29,-43 C21,-42 15,-38 11,-31 C5,-33 0,-31 -6,-28 Z" fill="#2e1065" stroke="#09090b" strokeWidth="1.7" strokeLinejoin="round" />
            <path d="M-3,-30 C-2,-47 4,-65 10,-84 M10,-84 L13,-44 M10,-84 L21,-57 M10,-84 L31,-68" fill="none" stroke="#67e8f9" strokeWidth="1.3" strokeLinecap="round" opacity="0.82" />
          </g>
          {/* Neck + blazing violet flame mane */}
          <path d="M-13,-24 C-16,-34 -17,-42 -13,-48 L-6,-44 C-9,-37 -7,-29 -4,-22 Z" fill="#18122b" stroke="#09090b" strokeWidth="1.6" />
          <g className="animate-cape-sway">
            <path d="M-12,-48 C-20,-43 -23,-33 -19,-22 L-16,-29 L-14,-20 L-11,-28 L-8,-20 L-6,-32 L-4,-25 C-2,-34 -3,-42 -8,-48 Z" fill="#9333ea" stroke="#2e1065" strokeWidth="1.2" opacity="0.92" />
          </g>
          {/* Crowned skull head with twin curved obsidian horns */}
          <path d="M-11,-50 L-30,-37 L-29,-31.5 L-24,-33 L-21,-31 L-12,-38 L-6,-45 Z" fill="#1e1b2e" stroke="#09090b" strokeWidth="1.6" strokeLinejoin="round" />
          <path d="M-27,-33 L-25.5,-35 L-24,-33 L-22.5,-35.2 L-21,-33" fill="none" stroke="#e2e8f0" strokeWidth="1" />
          {/* Twin curved shadow crown horns */}
          <path d="M-12,-48 C-14,-59 -22,-64 -26,-62 C-21,-59 -17,-54 -15,-46 Z" fill="#09090b" stroke="#c084fc" strokeWidth="1.2" strokeLinejoin="round" />
          <path d="M-8,-49 C-6,-62 2,-68 6,-65 C1,-61 -3,-55 -5,-47 Z" fill="#09090b" stroke="#67e8f9" strokeWidth="1.2" strokeLinejoin="round" />
          {/* Small obsidian crown jewel */}
          <polygon points="-11,-50 -9,-55 -7,-50 -9,-48" fill="#e879f9" stroke="#09090b" strokeWidth="0.9" />
          {/* Blazing cyan-violet eye */}
          <circle cx="-15" cy="-43.5" r="2.6" fill="#09090b" />
          <circle cx="-15.2" cy="-43.5" r="1.8" fill="#67e8f9" className="animate-portal-pulse" />
          <circle cx="-15.6" cy="-44" r="0.6" fill="#ffffff" />
          {/* Floating eclipse sparks */}
          <circle cx="-27" cy="-55" r="1.5" fill="#e879f9" opacity="0.85" className="animate-portal-pulse" />
          <circle cx="28" cy="-50" r="1.6" fill="#67e8f9" opacity="0.8" className="animate-portal-pulse" />
          <circle cx="-30" cy="-22" r="1.3" fill="#c084fc" opacity="0.75" className="animate-portal-pulse" />
        </g>
      </g>
    );
  }

  if (variant === 'light_gold_dragon') {
    const gScale = 1.24;
    return (
      <g transform={`scale(${flip * gScale}, ${gScale})`}>
        <g className="animate-dragon-breath">
          {/* Radiant golden solar halo behind dragon */}
          <g transform="translate(0, -34)" className="animate-portal-pulse">
            <circle cx="0" cy="0" r="24" fill="rgba(253,224,71,0.22)" stroke="#fde047" strokeWidth="1.6" strokeDasharray="7 5" />
          </g>
          {/* Back crystalline gold wing */}
          <g className="animate-wing-flap-back">
            <path d="M2,-25 C12,-58 34,-68 46,-40 C36,-38 24,-26 12,-20 Z" fill="#f59e0b" stroke="#78350f" strokeWidth="1.8" strokeLinejoin="round" />
            <path d="M8,-26 L40,-48 M12,-24 L40,-37" stroke="#fef9c3" strokeWidth="1.6" strokeLinecap="round" opacity="0.92" />
          </g>
          {/* Luminous ivory & gold tail */}
          <path d="M12,-10 C28,-8 36,4 44,-10 C40,6 28,14 10,4 Z" fill="#fffbeb" stroke="#78350f" strokeWidth="1.8" strokeLinejoin="round" className="animate-tail-sway" />
          <path d="M39,-7 L46,-14 L42,-4 Z" fill="#fbbf24" stroke="#78350f" strokeWidth="1.2" className="animate-tail-sway" />
          {/* Back leg */}
          <path d="M6,-8 L12,6 L2,8 L0,-5 Z" fill="#fde68a" stroke="#78350f" strokeWidth="1.7" strokeLinejoin="round" />
          {/* Sleek pearl-ivory body with gold chest plates */}
          <path d="M-11,-30 C2,-35 20,-24 17,-4 C14,8 -6,10 -12,-4 C-16,-14 -16,-26 -11,-30 Z" fill="#fffbeb" stroke="#78350f" strokeWidth="2.1" strokeLinejoin="round" />
          <path d="M-11,-21 C-2,-21 4,-12 2,2 C-4,6 -12,1 -13,-10 Z" fill="#fbbf24" stroke="#78350f" strokeWidth="1.5" />
          <path d="M-11,-14 L2,-12 M-11,-8 L2,-6 M-9,-2 L1,-1" stroke="#fef9c3" strokeWidth="1.2" opacity="0.85" />
          {/* Front clawed foot */}
          <path d="M-9,-3 L-16,8 L-6,10 L-2,2 Z" fill="#fffbeb" stroke="#78350f" strokeWidth="1.8" strokeLinejoin="round" />
          {/* Grand front golden feathered/crystal wing */}
          <g className="animate-wing-flap">
            <path d="M-2,-26 C4,-56 26,-68 38,-46 C28,-44 24,-34 18,-28 C23,-26 26,-23 26,-19 C16,-22 8,-19 -2,-20 Z" fill="#fde047" stroke="#78350f" strokeWidth="1.9" strokeLinejoin="round" />
            <path d="M2,-27 L32,-48 M4,-24 L26,-35 M2,-22 L19,-26" stroke="#ffffff" strokeWidth="1.5" strokeLinecap="round" opacity="0.9" />
          </g>
          {/* Regal neck & head */}
          <path d="M-10,-28 C-14,-39 -15,-47 -10,-52 L-3,-47 C-6,-39 -5,-31 -2,-24 Z" fill="#fffbeb" stroke="#78350f" strokeWidth="1.9" />
          <path d="M-8,-52 L-29,-40 L-27,-34 L-19,-34 L-10,-39 L-4,-47 Z" fill="#fffbeb" stroke="#78350f" strokeWidth="1.9" strokeLinejoin="round" />
          {/* Crown-like golden horns */}
          <path d="M-10,-51 C-10,-62 -3,-68 1,-64 C-2,-59 -4,-54 -5,-48 Z" fill="#fbbf24" stroke="#78350f" strokeWidth="1.4" strokeLinejoin="round" />
          <path d="M-14,-50 C-18,-60 -24,-63 -26,-59 C-21,-56 -18,-52 -16,-46 Z" fill="#fde047" stroke="#78350f" strokeWidth="1.3" strokeLinejoin="round" />
          {/* Glowing amber-white eye */}
          <ellipse cx="-14" cy="-44" rx="2.6" ry="2.2" fill="#f59e0b" stroke="#78350f" strokeWidth="0.9" />
          <circle cx="-14.6" cy="-44.4" r="0.9" fill="#ffffff" />
          {/* Floating golden sparkles */}
          <circle cx="-26" cy="-52" r="1.6" fill="#fef08a" className="animate-portal-pulse" />
          <circle cx="24" cy="-54" r="1.5" fill="#ffffff" className="animate-portal-pulse" />
          <circle cx="-28" cy="-24" r="1.3" fill="#fbbf24" className="animate-portal-pulse" />
        </g>
      </g>
    );
  }

  if (variant === 'light_unicorn') {
    const uScale = 1.24;
    return (
      <g transform={`scale(${flip * uScale}, ${uScale})`}>
        <g className="animate-dragon-breath">
          {/* Golden stardust glow matching user's winged gold unicorn artwork */}
          <circle cx="-28" cy="-48" r="1.8" fill="#fef08a" className="animate-portal-pulse" />
          <circle cx="26" cy="-56" r="1.7" fill="#fde047" className="animate-portal-pulse" />
          <circle cx="32" cy="-24" r="1.4" fill="#fffbeb" className="animate-portal-pulse" />
          <circle cx="-22" cy="-16" r="1.3" fill="#fbbf24" className="animate-portal-pulse" />
          {/* Flowing silver-ivory & gold flame tail */}
          <g className="animate-tail-sway">
            <path d="M16,-25 C31,-30 41,-21 42,-6 C38,4 32,8 27,12 C28,-1 27,-12 20,-18 Z" fill="#fffbeb" stroke="#92400e" strokeWidth="1.4" strokeLinejoin="round" />
            <path d="M21,-22 C31,-23 36,-15 35,-3 C32,2 29,4 26,6" fill="none" stroke="#fbbf24" strokeWidth="1.5" strokeLinecap="round" opacity="0.9" />
          </g>
          {/* Back golden feathered wing */}
          <g className="animate-wing-flap-back">
            <path d="M0,-28 C4,-54 18,-74 34,-82 C31,-66 28,-54 24,-45 C29,-47 34,-46 37,-42 C27,-39 18,-33 10,-26 Z" fill="#d97706" stroke="#78350f" strokeWidth="1.5" strokeLinejoin="round" />
            <path d="M10,-32 L30,-74 M14,-30 L32,-58 M16,-28 L33,-44" stroke="#fef08a" strokeWidth="1.4" opacity="0.9" />
          </g>
          {/* Graceful white legs with feathered fetlocks & gold hooves */}
          <path d="M11,-17 L16,-8 L12,3 L16,4 L20,-8 L15,-18 Z" fill="#fffbeb" stroke="#78350f" strokeWidth="1.4" strokeLinejoin="round" />
          <path d="M16,-16 L22,-6 L17,1 L21,2 L25,-6 L19,-17 Z" fill="#fef3c7" stroke="#78350f" strokeWidth="1.4" strokeLinejoin="round" />
          <path d="M-11,-19 L-19,-13 L-14,-2 L-10,-3 L-15,-13 L-8,-18 Z" fill="#fffbeb" stroke="#78350f" strokeWidth="1.4" strokeLinejoin="round" />
          <path d="M-6,-18 L-9,-8 L-10,3 L-6,3 L-5,-8 L-3,-17 Z" fill="#fef3c7" stroke="#78350f" strokeWidth="1.4" strokeLinejoin="round" />
          {/* Golden hooves */}
          <path d="M-14,-2 L-10,-3 L-9.5,0 L-14.5,0.5 Z" fill="#f59e0b" stroke="#78350f" strokeWidth="0.9" />
          <path d="M-10,3 L-6,3 L-5.5,5.5 L-10.5,5.5 Z" fill="#f59e0b" stroke="#78350f" strokeWidth="0.9" />
          <path d="M12,3 L16,4 L16.2,6 L11.5,5.5 Z" fill="#f59e0b" stroke="#78350f" strokeWidth="0.9" />
          <path d="M17,1 L21,2 L21.2,4 L16.5,3.5 Z" fill="#f59e0b" stroke="#78350f" strokeWidth="0.9" />
          {/* Pearlescent white horse torso with ornate golden filigree armor */}
          <path d="M-14,-25 C-11,-34 2,-34 11,-30 C18,-27 21,-22 18,-16 C12,-10 -5,-11 -13,-18 C-16,-21 -16,-23 -14,-25 Z" fill="#ffffff" stroke="#78350f" strokeWidth="1.8" strokeLinejoin="round" />
          <path d="M-11,-27 C-5,-23 0,-21 7,-24 M-8,-22 C-2,-17 5,-18 11,-21" fill="none" stroke="#f59e0b" strokeWidth="1.8" strokeLinecap="round" />
          <path d="M-12,-28 L-6,-18 L-10,-15 L-15,-22 Z" fill="#fbbf24" stroke="#78350f" strokeWidth="1.1" strokeLinejoin="round" opacity="0.92" />
          {/* Sweeping grand front golden feathered wing */}
          <g className="animate-wing-flap">
            <path d="M-5,-26 C-2,-52 12,-76 28,-88 C29,-74 26,-62 21,-52 C28,-54 35,-53 40,-48 C30,-44 23,-40 16,-35 C21,-35 26,-33 28,-29 C17,-29 6,-26 -5,-26 Z" fill="#fbbf24" stroke="#78350f" strokeWidth="1.8" strokeLinejoin="round" />
            <path d="M0,-28 C4,-49 14,-70 28,-88 M10,-32 L26,-66 M12,-29 L34,-48 M9,-27 L25,-31" fill="none" stroke="#fffbeb" strokeWidth="1.6" strokeLinecap="round" opacity="0.95" />
          </g>
          {/* Arched neck & windswept luminous white-gold mane */}
          <path d="M-12,-24 C-16,-35 -16,-44 -12,-50 L-4,-45 C-7,-37 -6,-29 -3,-22 Z" fill="#ffffff" stroke="#78350f" strokeWidth="1.7" />
          <g className="animate-cape-sway">
            <path d="M-12,-50 C-6,-56 1,-54 5,-44 C0,-43 -2,-36 1,-29 C-5,-31 -7,-27 -6,-23 C-10,-28 -11,-38 -12,-50 Z" fill="#fef9c3" stroke="#b45309" strokeWidth="1.2" strokeLinejoin="round" />
          </g>
          {/* Noble white unicorn head */}
          <path d="M-11,-50 L-28,-38 L-27,-33 L-20,-33 L-11,-39 L-5,-46 Z" fill="#ffffff" stroke="#78350f" strokeWidth="1.7" strokeLinejoin="round" />
          {/* Golden eyebrow filigree & warm golden eye */}
          <path d="M-17,-45 L-11,-46" stroke="#f59e0b" strokeWidth="1.4" strokeLinecap="round" />
          <circle cx="-14.5" cy="-43" r="1.9" fill="#d97706" />
          <circle cx="-15" cy="-43.4" r="0.7" fill="#ffffff" />
          {/* Spiral golden horn pointing majestically forward */}
          <path d="M-13,-48 L-34,-64 L-16,-44 Z" fill="#fde047" stroke="#78350f" strokeWidth="1.4" strokeLinejoin="round" />
          <path d="M-17,-49 L-19,-46 M-22,-53 L-24,-50 M-27,-57 L-28.5,-54.5" stroke="#b45309" strokeWidth="1.2" />
          {/* Bright stardust glint at horn tip */}
          <circle cx="-34" cy="-64" r="2.2" fill="#ffffff" className="animate-portal-pulse" />
        </g>
      </g>
    );
  }

  if (variant === 'light_elemental_dragon') {
    const eScale = 1.2;
    return (
      <g transform={`scale(${flip * eScale}, ${eScale})`}>
        <g className="animate-dragon-breath">
          {/* Orbiting elemental prisms (fire, water, earth, air) fused with gold */}
          <g className="animate-portal-pulse">
            <polygon points="-24,-40 -21,-35 -24,-30 -27,-35" fill="#f97316" stroke="#fef08a" strokeWidth="1.2" />
            <polygon points="22,-48 25,-43 22,-38 19,-43" fill="#38bdf8" stroke="#fef08a" strokeWidth="1.2" />
            <polygon points="-26,-16 -23,-11 -26,-6 -29,-11" fill="#84cc16" stroke="#fef08a" strokeWidth="1.2" />
            <polygon points="26,-18 29,-13 26,-8 23,-13" fill="#2dd4bf" stroke="#fef08a" strokeWidth="1.2" />
          </g>
          {/* Back gilded elemental wing */}
          <g className="animate-wing-flap-back">
            <path d="M2,-24 C16,-52 34,-50 36,-28 C26,-26 18,-18 10,-16 Z" fill="#b45309" stroke="#451a03" strokeWidth="2" strokeLinejoin="round" />
            <path d="M8,-24 L29,-37" stroke="#67e8f9" strokeWidth="1.9" strokeLinecap="round" opacity="0.9" />
          </g>
          {/* Tail */}
          <path d="M12,-8 C28,-6 35,4 42,-8 C38,4 28,12 10,4 Z" fill="#f59e0b" stroke="#451a03" strokeWidth="2" strokeLinejoin="round" className="animate-tail-sway" />
          {/* Back leg */}
          <path d="M6,-8 L12,6 L2,8 L0,-5 Z" fill="#d97706" stroke="#451a03" strokeWidth="1.8" strokeLinejoin="round" />
          {/* Chunky armored gold elemental dragon body */}
          <path d="M-10,-28 C2,-32 18,-22 16,-4 C14,8 -6,10 -12,-4 C-16,-14 -16,-24 -10,-28 Z" fill="#fbbf24" stroke="#451a03" strokeWidth="2.1" strokeLinejoin="round" />
          <path d="M-11,-20 C-2,-20 4,-12 2,2 C-4,6 -12,1 -13,-10 Z" fill="#fef9c3" stroke="#78350f" strokeWidth="1.6" />
          {/* Front clawed foot */}
          <path d="M-9,-3 L-16,8 L-6,10 L-2,2 Z" fill="#f59e0b" stroke="#451a03" strokeWidth="1.8" strokeLinejoin="round" />
          {/* Front radiant prism-gold wing */}
          <g className="animate-wing-flap">
            <path d="M-2,-24 C6,-50 24,-54 30,-32 C22,-30 14,-20 6,-16 Z" fill="#fde047" stroke="#78350f" strokeWidth="2" strokeLinejoin="round" />
            <path d="M4,-24 L23,-38" stroke="#f97316" strokeWidth="1.8" strokeLinecap="round" opacity="0.9" />
            <path d="M6,-20 L21,-28" stroke="#38bdf8" strokeWidth="1.5" strokeLinecap="round" opacity="0.9" />
          </g>
          {/* Head & golden crown horns */}
          <path d="M-10,-26 C-16,-36 -14,-48 -4,-50 C4,-50 10,-42 8,-32 C2,-26 -6,-24 -10,-26 Z" fill="#fbbf24" stroke="#451a03" strokeWidth="2.1" strokeLinejoin="round" />
          <path d="M-12,-42 L-23,-36 L-21,-30 L-10,-32 Z" fill="#fde047" stroke="#451a03" strokeWidth="1.8" strokeLinejoin="round" />
          <path d="M-6,-49 L-2,-60 L2,-49 Z" fill="#fffbeb" stroke="#78350f" strokeWidth="1.4" strokeLinejoin="round" />
          <path d="M2,-48 L9,-58 L7,-45 Z" fill="#fffbeb" stroke="#78350f" strokeWidth="1.4" strokeLinejoin="round" />
          {/* Luminous cyan-gold eye */}
          <circle cx="-8" cy="-40" r="2.7" fill="#0f172a" />
          <circle cx="-8.5" cy="-40" r="1.7" fill="#fef08a" />
          <circle cx="-9" cy="-40.5" r="0.6" fill="#ffffff" />
        </g>
      </g>
    );
  }

  if (variant === 'light_lettuce_toad') {
    const fScale = 1.08;
    if (isRolling) {
      return (
        <g transform={`scale(${flip * fScale}, ${fScale})`}>
          <ellipse cx="14" cy="2" rx="14" ry="4" fill="rgba(253,224,71,0.52)" />
          <g transform="translate(0, -21)">
            <g className="animate-cabbage-roll">
              <circle cx="0" cy="0" r="20.5" fill="#fef08a" stroke="#92400e" strokeWidth="2.1" />
              <path d="M-19,-3 C-10,-16 8,-18 19,-6 C10,-2 -4,-2 -19,-3 Z" fill="#dcfce7" stroke="#854d0e" strokeWidth="1.5" strokeLinejoin="round" />
              <path d="M-14,14 C-18,0 -6,-14 10,-14 C10,-2 2,10 -14,14 Z" fill="#fde047" stroke="#854d0e" strokeWidth="1.4" strokeLinejoin="round" />
              <path d="M17,9 C6,19 -10,16 -16,5 C-5,0 7,1 17,9 Z" fill="#bbf7d0" stroke="#854d0e" strokeWidth="1.4" strokeLinejoin="round" />
              <path d="M-14,-8 C-4,-14 8,-11 13,-2 M-11,10 C-2,14 9,10 14,2" fill="none" stroke="#ffffff" strokeWidth="1.9" strokeLinecap="round" opacity="0.92" />
              <circle cx="-7" cy="-5" r="4.2" fill="#fffbeb" stroke="#854d0e" strokeWidth="1.3" />
              <ellipse cx="-8" cy="-5" rx="2.3" ry="1.6" fill="#d97706" />
              <circle cx="-6.6" cy="-6" r="0.8" fill="#ffffff" />
            </g>
            <path d="M18,-14 A22,22 0 0,1 22,10" fill="none" stroke="#fef9c3" strokeWidth="2.6" strokeLinecap="round" opacity="0.95" />
            <path d="M15,16 A24,24 0 0,1 -6,21" fill="none" stroke="#fbbf24" strokeWidth="2" strokeLinecap="round" opacity="0.85" />
          </g>
        </g>
      );
    }
    return (
      <g transform={`scale(${flip * fScale}, ${fScale})`}>
        <g className="animate-dragon-breath">
          {/* Glowing golden halo floating above Sapo Lechuga Luz */}
          <ellipse cx="0" cy="-46" rx="13" ry="3.8" fill="none" stroke="#fde047" strokeWidth="2.3" className="animate-portal-pulse" />
          {/* Radiant golden-cream & soft mint lettuce toad body */}
          <ellipse cx="2" cy="-21" rx="22" ry="18.5" fill="#fef08a" stroke="#854d0e" strokeWidth="1.9" />
          <path d="M-14,-28 C-6,-42 15,-41 24,-24 C27,-16 26,-9 21,-5 C15,-12 10,-22 -2,-27 C-7,-28 -11,-27 -14,-28 Z" fill="#bbf7d0" stroke="#854d0e" strokeWidth="1.6" strokeLinejoin="round" />
          <path d="M-2,-34 C6,-32 14,-25 20,-15 M2,-29 C10,-25 16,-19 21,-10 M-8,-31 C0,-33 10,-32 18,-27" fill="none" stroke="#ffffff" strokeWidth="1.6" strokeLinecap="round" opacity="0.9" />
          <path d="M-18,-22 C-22,-13 -20,-3 -9,2 C2,5 12,1 15,-9 C9,-19 -4,-23 -18,-22 Z" fill="#dcfce7" stroke="#854d0e" strokeWidth="1.7" strokeLinejoin="round" />
          <path d="M-15,-21 C-16,-11 -12,-3 -3,1 M-9,-21 C-8,-12 -4,-4 3,-1 M-3,-19 C1,-12 4,-6 9,-4" fill="none" stroke="#fbbf24" strokeWidth="1.6" strokeLinecap="round" opacity="0.88" />
          <path d="M-19,-22 C-13,-24 -7,-23 -2,-20" fill="none" stroke="#854d0e" strokeWidth="1.9" strokeLinecap="round" />
          <path d="M-16,-24 C-15,-31 -12,-36 -7,-38 C-3,-36 -4,-30 -6,-23 Z" fill="#fffbeb" stroke="#a16207" strokeWidth="1.2" strokeLinejoin="round" />
          {/* Luminous bulging eyes */}
          <ellipse cx="-16" cy="-31" rx="5.2" ry="5.6" fill="#fffbeb" stroke="#854d0e" strokeWidth="1.5" />
          <ellipse cx="-17.2" cy="-31.2" rx="3" ry="2.2" fill="#f59e0b" transform="rotate(-12 -17 -31)" />
          <circle cx="-18" cy="-32.5" r="1.2" fill="#ffffff" />
          <ellipse cx="-6.5" cy="-30.5" rx="6.6" ry="6.8" fill="#ffffff" stroke="#854d0e" strokeWidth="1.7" />
          <ellipse cx="-7.5" cy="-30.2" rx="4.2" ry="2.7" fill="#d97706" transform="rotate(-10 -7.5 -30.2)" />
          <circle cx="-5.5" cy="-32" r="1.5" fill="#ffffff" />
          {/* Back & front golden webbed legs */}
          <path d="M11,-15 C14,-23 22,-20 23,-9 C23,-4 21,0 16,2 L12,3 L14,5 L21,5 C23,4 22,1 19,-1" fill="#fde047" stroke="#854d0e" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" />
          <path d="M11,2 L8,4.2 L12,5.5 L16,5.5 L19,4.2" fill="#fbbf24" stroke="#854d0e" strokeWidth="1.3" strokeLinejoin="round" />
          <path d="M-5,-12 L-8,2 L-11,4.8 L-6,6 L-2.5,5.2 L-1,1 L1,-11 Z" fill="#fef08a" stroke="#854d0e" strokeWidth="1.5" strokeLinejoin="round" />
          <path d="M-11,4.5 L-13,5.6 M-8.5,5.8 L-9.5,7.2 M-5.2,6.2 L-5.2,7.5" stroke="#f59e0b" strokeWidth="2.1" strokeLinecap="round" />
          <circle cx="-22" cy="-38" r="1.5" fill="#fef08a" className="animate-portal-pulse" />
          <circle cx="24" cy="-34" r="1.4" fill="#ffffff" className="animate-portal-pulse" />
        </g>
      </g>
    );
  }

  if (variant === 'light_seraph_boss') {
    const sScale = 1.56;
    return (
      <g transform={`scale(${flip * sScale}, ${sScale})`}>
        <g className="animate-dragon-breath">
          {/* Radiant golden solar halo behind Aurelion */}
          <g transform="translate(0, -48)" className="animate-portal-pulse">
            <circle cx="0" cy="0" r="28" fill="rgba(253,224,71,0.22)" stroke="#fef08a" strokeWidth="2" strokeDasharray="9 5" />
            <circle cx="0" cy="0" r="17" fill="rgba(255,251,235,0.45)" stroke="#fbbf24" strokeWidth="1.8" />
          </g>
          {/* Upper & lower back golden seraph wings */}
          <g className="animate-wing-flap-back">
            <path d="M4,-32 C18,-56 36,-70 46,-74 C41,-56 33,-42 20,-30 Z" fill="#f59e0b" stroke="#78350f" strokeWidth="1.6" strokeLinejoin="round" />
            <path d="M6,-24 C22,-38 38,-44 48,-40 C38,-28 24,-22 12,-18 Z" fill="#fde047" stroke="#78350f" strokeWidth="1.5" strokeLinejoin="round" />
          </g>
          {/* Upper & lower front golden seraph wings */}
          <g className="animate-wing-flap">
            <path d="M-4,-34 C-18,-58 -36,-72 -46,-74 C-40,-56 -32,-42 -18,-30 Z" fill="#fbbf24" stroke="#78350f" strokeWidth="1.7" strokeLinejoin="round" />
            <path d="M-6,-24 C-22,-38 -36,-42 -44,-36 C-34,-26 -22,-20 -10,-16 Z" fill="#fef9c3" stroke="#78350f" strokeWidth="1.5" strokeLinejoin="round" />
          </g>
          {/* Flowing ivory & gold sovereign robe */}
          <path d="M-11,-32 L11,-32 L16,4 Q0,9 -16,4 Z" fill="#fffbeb" stroke="#78350f" strokeWidth="1.9" strokeLinejoin="round" />
          <path d="M-4,-30 L4,-30 L6,4 L-6,4 Z" fill="#fbbf24" stroke="#92400e" strokeWidth="1.2" />
          {/* Ornate white-and-gold chestplate & pauldrons */}
          <path d="M-15,-34 C-10,-40 10,-40 15,-34 L12,-22 L0,-16 L-12,-22 Z" fill="#ffffff" stroke="#78350f" strokeWidth="1.8" strokeLinejoin="round" />
          <circle cx="-13" cy="-32" r="5" fill="#fde047" stroke="#78350f" strokeWidth="1.4" />
          <circle cx="13" cy="-32" r="5" fill="#fde047" stroke="#78350f" strokeWidth="1.4" />
          <polygon points="0,-31 3,-25 0,-19 -3,-25" fill="#fef08a" stroke="#b45309" strokeWidth="1" />
          {/* Radiant golden greatsword */}
          <line x1="-18" y1="-26" x2="-24" y2="6" stroke="#b45309" strokeWidth="3.2" strokeLinecap="round" />
          <path d="M-18,-26 L-24,-58 L-15,-48 L-12,-24 Z" fill="#fef9c3" stroke="#b45309" strokeWidth="1.5" strokeLinejoin="round" />
          <rect x="-25" y="-27" width="14" height="3.6" rx="1.2" fill="#f59e0b" stroke="#78350f" strokeWidth="1.1" />
          {/* Noble face & glowing golden eyes */}
          <circle cx="0" cy="-45" r="7.5" fill="#fde7d3" stroke="#78350f" strokeWidth="1.6" />
          <ellipse cx="-2.6" cy="-45" rx="1.5" ry="1.1" fill="#f59e0b" />
          <ellipse cx="2.6" cy="-45" rx="1.5" ry="1.1" fill="#f59e0b" />
          <circle cx="-2.6" cy="-45.2" r="0.6" fill="#ffffff" />
          <circle cx="2.6" cy="-45.2" r="0.6" fill="#ffffff" />
          {/* Flowing golden hair & radiant solar crown */}
          <path d="M-9,-46 C-11,-55 0,-58 9,-46 C8,-40 6,-39 6,-44 L-6,-44 C-6,-39 -8,-40 -9,-46 Z" fill="#fbbf24" stroke="#78350f" strokeWidth="1.3" />
          <path d="M-8,-50 L-10,-57 L-4,-53 L0,-61 L4,-53 L10,-57 L8,-50 Z" fill="#fde047" stroke="#78350f" strokeWidth="1.3" strokeLinejoin="round" />
          {/* Floating solar halo ring above crown */}
          <ellipse cx="0" cy="-65" rx="11" ry="3.2" fill="none" stroke="#fef08a" strokeWidth="2.1" className="animate-portal-pulse" />
        </g>
      </g>
    );
  }

  if (variant === 'light_deity_boss') {
    const dScale = 1.66;
    return (
      <g transform={`scale(${flip * dScale}, ${dScale})`}>
        <g className="animate-dragon-breath">
          {/* Sacred luminous base pillar & ground circle */}
          <ellipse cx="0" cy="4" rx="30" ry="11" fill="rgba(254,249,195,0.42)" stroke="#fde047" strokeWidth="1.6" />
          <ellipse cx="0" cy="4" rx="20" ry="7" fill="rgba(255,255,255,0.6)" stroke="#fbbf24" strokeWidth="1.1" />
          <path d="M-24,4 L-16,-70 L16,-70 L24,4 Z" fill="rgba(255,251,235,0.16)" />

          {/* Grand Sacred Geometric Sun Mandala Halo behind Elohim */}
          <g transform="translate(0, -44)" className="animate-portal-pulse">
            <circle cx="0" cy="0" r="35" fill="rgba(254,240,138,0.16)" stroke="#fde047" strokeWidth="1.5" strokeDasharray="4 4" />
            <circle cx="0" cy="0" r="28" fill="rgba(255,251,235,0.34)" stroke="#fbbf24" strokeWidth="2.1" />
            <circle cx="0" cy="0" r="21" fill="rgba(255,255,255,0.45)" stroke="#fef08a" strokeWidth="1.3" />
            {/* 12 divine sun rays */}
            {[0, 30, 60, 90, 120, 150, 180, 210, 240, 270, 300, 330].map((deg) => (
              <polygon
                key={deg}
                points="0,-24 -2.2,-39 0,-43 2.2,-39"
                fill={deg % 60 === 0 ? '#fde047' : '#fef9c3'}
                stroke="#b45309"
                strokeWidth="0.6"
                transform={`rotate(${deg})`}
              />
            ))}
          </g>

          {/* Subtle translucent radiant light veil behind robes */}
          <path
            d="M-6,-38 C-26,-52 -42,-42 -44,-22 C-34,-26 -24,-22 -14,-12 Z"
            fill="rgba(254,249,195,0.75)"
            stroke="#f59e0b"
            strokeWidth="1.1"
          />
          <path
            d="M6,-38 C26,-52 42,-42 44,-22 C34,-26 24,-22 14,-12 Z"
            fill="rgba(254,249,195,0.75)"
            stroke="#f59e0b"
            strokeWidth="1.1"
          />

          {/* Flowing white & gold divine tunic and mantle */}
          <g transform="translate(0, -4)">
            <path
              d="M-12,-34 L12,-34 L19,4 Q0,11 -19,4 Z"
              fill="#fffdf5"
              stroke="#92400e"
              strokeWidth="1.6"
              strokeLinejoin="round"
            />
            {/* Soft shadowed drapery folds */}
            <path d="M-8,-32 L-12,4 L-4,6 L-3,-30 Z" fill="#fef3c7" opacity="0.8" />
            <path d="M8,-32 L12,4 L4,6 L3,-30 Z" fill="#fef3c7" opacity="0.8" />
            {/* Central luminous golden sash & sacred diamond */}
            <path d="M-4,-34 L4,-34 L5.5,6 L-5.5,6 Z" fill="#fde047" stroke="#b45309" strokeWidth="1.1" />
            <path d="M-12,-28 L12,-14 L12,-20 L-12,-34 Z" fill="#fbbf24" opacity="0.88" stroke="#92400e" strokeWidth="0.9" />
            <polygon points="0,-29 3.6,-23 0,-17 -3.6,-23" fill="#ffffff" stroke="#d97706" strokeWidth="1.1" />

            {/* Outstretched welcoming arms emanating golden grace */}
            <path
              d="M-11,-31 L-24,-22 L-22,-15 L-10,-22 Z"
              fill="#fffdf5"
              stroke="#92400e"
              strokeWidth="1.4"
              strokeLinejoin="round"
            />
            <circle cx="-25" cy="-19" r="3.6" fill="#fef9c3" stroke="#d97706" strokeWidth="1.1" />
            <circle cx="-25" cy="-19" r="7" fill="rgba(253,224,71,0.34)" className="animate-portal-pulse" />
            <path
              d="M11,-31 L24,-22 L22,-15 L10,-22 Z"
              fill="#fffdf5"
              stroke="#92400e"
              strokeWidth="1.4"
              strokeLinejoin="round"
            />
            <circle cx="25" cy="-19" r="3.6" fill="#fef9c3" stroke="#d97706" strokeWidth="1.1" />
            <circle cx="25" cy="-19" r="7" fill="rgba(253,224,71,0.34)" className="animate-portal-pulse" />

            {/* Long luminous flowing hair & gentle bearded/serene silhouette */}
            <path
              d="M-10,-48 C-14,-40 -15,-27 -11,-20 C-9,-22 -7,-29 -7,-37 L7,-37 C7,-29 9,-22 11,-20 C15,-27 14,-40 10,-48 Z"
              fill="#fde68a"
              stroke="#92400e"
              strokeWidth="1.2"
              strokeLinejoin="round"
            />
            {/* Serene divine face */}
            <circle cx="0" cy="-45" r="7.2" fill="#fff7ed" stroke="#92400e" strokeWidth="1.4" />
            {/* Flowing luminous locks framing forehead */}
            <path
              d="M-7.5,-47 C-6,-54 6,-54 7.5,-47 C4,-50 1.5,-49 0,-51 C-1.5,-49 -4,-50 -7.5,-47 Z"
              fill="#fef08a"
              stroke="#b45309"
              strokeWidth="1"
            />
            {/* Gentle luminous beard */}
            <path d="M-4.6,-40.5 Q0,-35 4.6,-40.5 Q2.5,-38 0,-38.2 Q-2.5,-38 -4.6,-40.5 Z" fill="#fef08a" opacity="0.9" />
            {/* Radiant golden eyes */}
            <ellipse cx="-2.4" cy="-45.2" rx="1.4" ry="1" fill="#f59e0b" />
            <ellipse cx="2.4" cy="-45.2" rx="1.4" ry="1" fill="#f59e0b" />
            <circle cx="-2.4" cy="-45.4" r="0.55" fill="#ffffff" />
            <circle cx="2.4" cy="-45.4" r="0.55" fill="#ffffff" />
          </g>

          {/* Elevated divine halo ring */}
          <ellipse cx="0" cy="-65" rx="13" ry="3.5" fill="none" stroke="#ffffff" strokeWidth="2.4" className="animate-portal-pulse" />
          <ellipse cx="0" cy="-65" rx="15" ry="4.4" fill="none" stroke="#fde047" strokeWidth="1.2" />

          {/* Floating celestial light motes */}
          <circle cx="-29" cy="-40" r="1.9" fill="#fef9c3" className="animate-portal-pulse" />
          <circle cx="30" cy="-42" r="1.7" fill="#fde047" className="animate-portal-pulse" />
          <circle cx="-20" cy="-61" r="1.5" fill="#ffffff" className="animate-portal-pulse" />
          <circle cx="21" cy="-59" r="1.6" fill="#fef08a" className="animate-portal-pulse" />
        </g>
      </g>
    );
  }

  if (variant === 'thestral_boss') {
    const tScale = 1.48;
    return (
      <g transform={`scale(${flip * tScale}, ${tScale})`}>
        <g className="animate-dragon-breath">
          {/* Eerie dark spectral aura behind Thestral */}
          <ellipse
            cx="2"
            cy="-28"
            rx="34"
            ry="24"
            fill="rgba(15,23,42,0.28)"
            stroke="#52525b"
            strokeWidth="1.2"
            strokeDasharray="6 6"
            className="animate-portal-pulse"
          />

          {/* Back leathery tattered bat-like skeletal wing */}
          <g className="animate-wing-flap">
            <path
              d="M-3,-28 C-1,-46 5,-64 11,-72 C17,-62 24,-55 30,-52 C22,-47 16,-40 12,-33 C8,-36 3,-32 -3,-28 Z"
              fill="#1f2024"
              stroke="#09090b"
              strokeWidth="1.4"
              strokeLinejoin="round"
              opacity="0.92"
            />
            <path
              d="M11,-72 L13,-46 M11,-72 L21,-52"
              stroke="#3f3f46"
              strokeWidth="1.1"
              strokeLinecap="round"
              opacity="0.7"
            />
          </g>

          {/* Long ragged wispy black tail (inspired by drawing) */}
          <g className="animate-tail-sway">
            <path
              d="M18,-25 C28,-33 38,-25 39,-10 C37,-4 35,2 32,7 C31,-4 28,-12 24,-17 C21,-13 20,-7 18,-2 C18,-10 17,-18 18,-25 Z"
              fill="#18181b"
              stroke="#09090b"
              strokeWidth="1.2"
              strokeLinejoin="round"
            />
            <path
              d="M21,-24 C30,-27 36,-19 36,-6 M24,-21 C32,-20 34,-11 31,4 M20,-19 C25,-16 26,-9 24,2 M28,-25 C34,-21 38,-14 38,-4"
              fill="none"
              stroke="#52525b"
              strokeWidth="0.9"
              strokeLinecap="round"
              opacity="0.82"
            />
          </g>

          {/* Thin bony jointed hind & front legs with tattered wisps & dark hooves */}
          {/* Far hind leg */}
          <path d="M12,-18 L18,-9 L13,2 L15,4 L20,-9 L15,-18 Z" fill="#18181b" stroke="#09090b" strokeWidth="1.2" strokeLinejoin="round" />
          <path d="M13,2 L15,4 L15.5,6.2 L12,6.2 Z" fill="#09090b" />
          {/* Near hind leg (raised slightly, sharp hock & ragged fetlock wisps) */}
          <path d="M17,-17 L23,-6 L17,0 L19.5,1.8 L26,-6.5 L20,-18 Z" fill="#27272a" stroke="#09090b" strokeWidth="1.3" strokeLinejoin="round" />
          <path d="M17,0 L19.5,1.8 L20.5,4.2 L16.2,3.4 Z" fill="#09090b" />
          <path d="M17.5,2 L16,8 M19.5,2 L19,7.5" stroke="#3f3f46" strokeWidth="0.8" strokeLinecap="round" />

          {/* Far front leg (bent high like the drawing) */}
          <path d="M-11,-19 L-19,-14 L-15,-4 L-17.5,-2 L-13,-2.5 L-17,-13 L-9,-18 Z" fill="#18181b" stroke="#09090b" strokeWidth="1.2" strokeLinejoin="round" />
          <path d="M-17.5,-2 L-13,-2.5 L-14.2,0.2 L-18.8,-0.2 Z" fill="#09090b" />
          <path d="M-17.5,-0.5 L-18.5,5.5 M-15.5,0 L-16,4.5" stroke="#3f3f46" strokeWidth="0.8" strokeLinecap="round" />

          {/* Near front leg (planted slender bone leg) */}
          <path d="M-7,-18 L-10,-8 L-11,3.5 L-8.5,3.5 L-7.5,-8 L-4,-17 Z" fill="#27272a" stroke="#09090b" strokeWidth="1.3" strokeLinejoin="round" />
          <path d="M-11,3.5 L-8.5,3.5 L-7.8,6.2 L-12.4,6.2 Z" fill="#09090b" />
          {/* Joint highlights */}
          <circle cx="-8.8" cy="-8" r="1.2" fill="#52525b" opacity="0.65" />
          <circle cx="23.5" cy="-6.2" r="1.3" fill="#52525b" opacity="0.65" />

          {/* Gaunt skeletal torso with sharply tucked waist & bony hips */}
          <path
            d="M-14,-25 C-11,-32 1,-32 9,-29 C15,-27 20,-28 22,-23 C20,-17 16,-15 11,-17 C6,-19 3,-12 -4,-13 C-10,-14 -14,-19 -14,-25 Z"
            fill="#1f2024"
            stroke="#09090b"
            strokeWidth="1.6"
            strokeLinejoin="round"
          />
          {/* Bony spine ridge & hip point */}
          <path
            d="M-2,-30 L2,-31.5 L5,-29.5 L8,-31 L11,-28.5 L14,-29.5 L18,-26.5"
            fill="none"
            stroke="#71717a"
            strokeWidth="1.1"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
          {/* Distinct protruding ribs (signature Thestral look) */}
          <path
            d="M-8,-27 C-10,-22 -9,-17 -6,-15 M-5,-28 C-7,-22 -6,-17 -3,-14.5 M-2,-28 C-4,-22 -3,-17 0,-14.5 M1,-28 C-1,-22 0,-17 3,-15 M4,-27 C2,-22 3,-18 6,-16 M7,-26 C5,-22 6,-19 8.5,-17.5"
            fill="none"
            stroke="#71717a"
            strokeWidth="1.35"
            strokeLinecap="round"
          />
          <path
            d="M-6.5,-26 C-8,-21.5 -7.5,-17.5 -5,-15.5 M-3.5,-27 C-5,-21.5 -4.5,-17 -2,-15 M-0.5,-27 C-2,-21.5 -1.5,-17 1,-15 M2.5,-27 C1,-21.5 1.5,-17.5 4,-15.5"
            fill="none"
            stroke="#09090b"
            strokeWidth="1.1"
            strokeLinecap="round"
          />

          {/* Gaunt arched neck */}
          <path
            d="M-13,-24 C-16,-33 -17,-41 -13,-46 L-7,-43 C-9,-36 -7,-29 -4,-22 Z"
            fill="#1c1d21"
            stroke="#09090b"
            strokeWidth="1.5"
            strokeLinejoin="round"
          />

          {/* Prominent near tattered leathery bat-like wing rising steeply */}
          <g className="animate-wing-flap">
            <path
              d="M-6,-28 C-5,-44 0,-60 7,-76 C12,-69 19,-64 26,-63 C22,-56 18,-51 15,-46 C19,-47 22,-46 24,-43 C17,-42 12,-38 9,-32 C4,-33 0,-31 -6,-28 Z"
              fill="#27272a"
              stroke="#09090b"
              strokeWidth="1.6"
              strokeLinejoin="round"
            />
            {/* Wing membrane highlights & bony struts */}
            <path
              d="M-3,-30 C-2,-44 2,-59 7,-75 M7,-75 L10,-43 M7,-75 L17,-54 M7,-75 L25,-63"
              fill="none"
              stroke="#52525b"
              strokeWidth="1.15"
              strokeLinecap="round"
            />
            {/* Tattered notch detail on trailing edge */}
            <path
              d="M1,-31 L5,-44 M5,-31 L9,-36"
              stroke="#09090b"
              strokeWidth="0.9"
              opacity="0.85"
            />
          </g>

          {/* Ragged stringy black mane falling over neck & shoulder */}
          <g className="animate-cape-sway">
            <path
              d="M-12,-46 C-18,-42 -21,-33 -18,-23 L-16,-29 L-14,-21 L-12,-28 L-9,-20 L-8,-31 L-6,-24 C-4,-32 -4,-40 -9,-46 Z"
              fill="#111113"
              stroke="#09090b"
              strokeWidth="1.1"
              strokeLinejoin="round"
            />
            <path
              d="M-13,-44 C-16,-38 -17,-31 -16,-24 M-11,-43 C-12,-36 -11,-29 -10,-22 M-9,-43 C-8,-36 -7,-30 -7,-24 M-15,-43 C-19,-37 -19,-30 -18,-24"
              fill="none"
              stroke="#52525b"
              strokeWidth="0.8"
              strokeLinecap="round"
              opacity="0.75"
            />
          </g>

          {/* Elongated skull-like horse head with exposed teeth & hollow cheek */}
          <path
            d="M-11,-48 L-28,-36 L-27,-31.5 L-23,-33 L-21,-31 L-12,-37 L-7,-44 Z"
            fill="#1f2024"
            stroke="#09090b"
            strokeWidth="1.5"
            strokeLinejoin="round"
          />
          {/* Bony cheek & skull ridge highlight */}
          <path d="M-14,-44 L-24,-36.5 M-16,-41 L-21,-37" stroke="#71717a" strokeWidth="1" strokeLinecap="round" />
          {/* Exposed snarling teeth */}
          <path
            d="M-26.2,-32.8 L-25.2,-34.4 L-24.2,-32.8 L-23.1,-34.5 L-22.2,-33 L-21.1,-34.7"
            fill="none"
            stroke="#d4d4d8"
            strokeWidth="0.95"
            strokeLinejoin="round"
          />
          {/* Small pointed dark ear */}
          <polygon points="-11,-47 -7.5,-56.5 -6,-46" fill="#18181b" stroke="#09090b" strokeWidth="1.3" strokeLinejoin="round" />
          {/* Eerie pale round eye */}
          <circle cx="-14.5" cy="-42.5" r="2.1" fill="#09090b" />
          <circle cx="-14.7" cy="-42.5" r="1.45" fill="#f4f4f5" className="animate-portal-pulse" />
          <circle cx="-15" cy="-42.8" r="0.45" fill="#ffffff" />

          {/* Floating shadow/ash embers around boss */}
          <circle cx="-24" cy="-52" r="1.2" fill="#a1a1aa" opacity="0.7" className="animate-portal-pulse" />
          <circle cx="24" cy="-48" r="1.4" fill="#d4d4d8" opacity="0.6" className="animate-portal-pulse" />
          <circle cx="-28" cy="-22" r="1.1" fill="#71717a" opacity="0.65" className="animate-portal-pulse" />
        </g>
      </g>
    );
  }

  const isUnicorn = variant.startsWith('unicorn_');
  if (isUnicorn) {
    const isUniBoss = variant === 'unicorn_boss' || Boolean(isBoss);
    const uScale = isUniBoss ? 1.46 : 1.02;
    const isRainbowMode = isUniBoss && (unicornPhaseIndex === undefined || unicornPhaseIndex < 0);
    const bossPhase = UNICORN_BOSS_PHASES[Math.max(0, unicornPhaseIndex ?? 0) % UNICORN_BOSS_PHASES.length];
    const isGoldMode = isUniBoss && !isRainbowMode && Boolean(bossPhase.isGold);
    const rainbowPal = {
      coat: 'url(#uni-rainbow-coat)',
      shade: 'url(#uni-rainbow-mane)',
      mane: 'url(#uni-rainbow-mane)',
      maneAlt: 'url(#uni-rainbow-horn)',
      horn: 'url(#uni-rainbow-horn)',
      hoof: '#9333ea',
      eye: '#2563eb',
      outline: '#312e81',
      aura: 'rgba(192,132,252,0.22)',
    };
    const uPal = isUniBoss
      ? isRainbowMode
        ? rainbowPal
        : bossPhase
      : variant === 'unicorn_crystal'
        ? { coat: '#ecfeff', shade: '#a5f3fc', mane: '#38bdf8', maneAlt: '#a78bfa', horn: '#67e8f9', hoof: '#0284c7', eye: '#0369a1', outline: '#0c4a6e', aura: 'rgba(192,132,252,0.2)' }
        : variant === 'unicorn_lunar'
          ? { coat: '#f5f3ff', shade: '#ddd6fe', mane: '#a855f7', maneAlt: '#f472b6', horn: '#e879f9', hoof: '#6b21a8', eye: '#581c87', outline: '#3b0764', aura: 'rgba(192,132,252,0.2)' }
          : { coat: '#fffbeb', shade: '#fde68a', mane: '#f59e0b', maneAlt: '#fb7185', horn: '#fde047', hoof: '#b45309', eye: '#92400e', outline: '#451a03', aura: 'rgba(251,191,36,0.24)' };

    return (
      <g transform={`scale(${flip * uScale}, ${uScale})`}>
        {isRainbowMode && (
          <defs>
            <linearGradient id="uni-rainbow-coat" x1="0%" y1="0%" x2="100%" y2="100%">
              <stop offset="0%" stopColor="#e0f2fe" />
              <stop offset="28%" stopColor="#dcfce7" />
              <stop offset="56%" stopColor="#ffe4e6" />
              <stop offset="80%" stopColor="#f3e8ff" />
              <stop offset="100%" stopColor="#fef9c3" />
            </linearGradient>
            <linearGradient id="uni-rainbow-mane" x1="0%" y1="0%" x2="100%" y2="100%">
              <stop offset="0%" stopColor="#38bdf8" />
              <stop offset="25%" stopColor="#4ade80" />
              <stop offset="50%" stopColor="#f43f5e" />
              <stop offset="75%" stopColor="#a855f7" />
              <stop offset="100%" stopColor="#facc15" />
            </linearGradient>
            <linearGradient id="uni-rainbow-horn" x1="0%" y1="100%" x2="100%" y2="0%">
              <stop offset="0%" stopColor="#a855f7" />
              <stop offset="30%" stopColor="#38bdf8" />
              <stop offset="55%" stopColor="#4ade80" />
              <stop offset="80%" stopColor="#facc15" />
              <stop offset="100%" stopColor="#fb7185" />
            </linearGradient>
          </defs>
        )}
        <g className="animate-dragon-breath">
          {/* Radiant phase aura behind Unicorn Boss */}
          {isUniBoss && (
            <>
              <ellipse
                cx="-2"
                cy="-30"
                rx={isGoldMode ? 38 : isRainbowMode ? 35 : 32}
                ry={isGoldMode ? 29 : isRainbowMode ? 27 : 24}
                fill={uPal.aura}
                stroke={isGoldMode ? '#fffbeb' : isRainbowMode ? 'url(#uni-rainbow-mane)' : bossPhase.horn}
                strokeWidth={isGoldMode ? 2.6 : isRainbowMode ? 2.2 : 1.6}
                strokeDasharray={isGoldMode ? '8 5' : '10 7'}
                className="animate-portal-pulse"
              />
              {isGoldMode && (
                <g opacity="0.92" className="animate-portal-pulse">
                  <path
                    d="M-2,-72 L0,-61 L11,-63 L2,-56 L7,-46 L-2,-52 L-11,-46 L-6,-56 L-15,-63 L-4,-61 Z"
                    fill="#fde047"
                    stroke="#78350f"
                    strokeWidth="0.9"
                    transform="translate(-14, -4) scale(0.75)"
                  />
                  <line x1="-22" y1="-64" x2="-34" y2="-76" stroke="#fef08a" strokeWidth="1.6" strokeLinecap="round" />
                  <line x1="16" y1="-48" x2="28" y2="-60" stroke="#fde047" strokeWidth="1.5" strokeLinecap="round" />
                  <line x1="22" y1="-28" x2="36" y2="-32" stroke="#fef08a" strokeWidth="1.4" strokeLinecap="round" />
                </g>
              )}
              {isRainbowMode && (
                <g opacity="0.9" className="animate-portal-pulse">
                  <circle cx="-26" cy="-58" r="2.2" fill="#38bdf8" />
                  <circle cx="-14" cy="-66" r="2.0" fill="#4ade80" />
                  <circle cx="8" cy="-58" r="2.2" fill="#f43f5e" />
                  <circle cx="24" cy="-42" r="2.1" fill="#a855f7" />
                  <circle cx="30" cy="-22" r="2.0" fill="#facc15" />
                </g>
              )}
            </>
          )}

          {/* Flowing cosmic tail */}
          <path
            d="M16,-24 C30,-30 38,-18 33,-2 C28,-10 22,-11 16,-16 Z"
            fill={uPal.mane}
            stroke={uPal.outline}
            strokeWidth="1.6"
            strokeLinejoin="round"
            className="animate-tail-sway"
          />
          <path
            d="M18,-20 C27,-22 33,-12 28,2 C24,-5 20,-9 15,-13 Z"
            fill={uPal.maneAlt}
            opacity="0.88"
            className="animate-tail-sway"
          />

          {/* Graceful slender unicorn legs & glowing hooves */}
          <path d="M-12,-14 L-17,2 L-12,4 L-7,-12 Z" fill={uPal.coat} stroke={uPal.outline} strokeWidth="1.6" strokeLinejoin="round" />
          <path d="M-17,2 L-12,4 L-12.5,6.5 L-17.5,5 Z" fill={isRainbowMode ? '#38bdf8' : uPal.hoof} stroke={uPal.outline} strokeWidth="1.2" />
          <path d="M-5,-12 L-7,4 L-2,5 L1,-11 Z" fill={uPal.shade} stroke={uPal.outline} strokeWidth="1.6" strokeLinejoin="round" />
          <path d="M-7,4 L-2,5 L-2.5,7.2 L-7.2,6.4 Z" fill={isRainbowMode ? '#4ade80' : uPal.hoof} stroke={uPal.outline} strokeWidth="1.2" />
          <path d="M7,-13 L6,4 L11,4.5 L12,-12 Z" fill={uPal.shade} stroke={uPal.outline} strokeWidth="1.6" strokeLinejoin="round" />
          <path d="M6,4 L11,4.5 L10.8,6.8 L6,6.3 Z" fill={isRainbowMode ? '#f43f5e' : uPal.hoof} stroke={uPal.outline} strokeWidth="1.2" />
          <path d="M12,-15 L17,3 L22,2 L17,-14 Z" fill={uPal.coat} stroke={uPal.outline} strokeWidth="1.6" strokeLinejoin="round" />
          <path d="M17,3 L22,2 L22.2,4.5 L17.2,5.3 Z" fill={isRainbowMode ? '#facc15' : uPal.hoof} stroke={uPal.outline} strokeWidth="1.2" />

          {/* Muscular pearlescent torso */}
          <ellipse cx="2" cy="-21" rx="18" ry="10.5" fill={uPal.coat} stroke={uPal.outline} strokeWidth="1.9" />
          <path d="M-12,-17 Q2,-10 15,-16" fill="none" stroke={uPal.shade} strokeWidth="3.5" opacity="0.72" />

          {/* Flowing sweeping neck & majestic mane */}
          <path
            d="M-14,-23 C-16,-35 -15,-45 -8,-49 L-2,-46 C-4,-37 -3,-27 1,-20 Z"
            fill={uPal.coat}
            stroke={uPal.outline}
            strokeWidth="1.8"
            strokeLinejoin="round"
          />
          <path
            d="M-6,-49 C4,-52 10,-43 7,-32 C2,-35 -1,-33 -3,-27 C-6,-34 -5,-42 -6,-49 Z"
            fill={uPal.mane}
            stroke={uPal.outline}
            strokeWidth="1.5"
            strokeLinejoin="round"
            className="animate-cape-sway"
          />
          <path
            d="M-4,-45 C2,-46 5,-38 2,-30"
            fill="none"
            stroke={uPal.maneAlt}
            strokeWidth="2.8"
            strokeLinecap="round"
            className="animate-cape-sway"
          />

          {/* Ornate neck collar for Unicorn Boss */}
          {isUniBoss && (
            <path
              d="M-13,-28 Q-6,-22 0,-26 L-2,-21 Q-8,-17 -14,-23 Z"
              fill={isGoldMode ? '#fffbeb' : isRainbowMode ? 'url(#uni-rainbow-mane)' : '#f59e0b'}
              stroke={isGoldMode ? '#b45309' : '#312e81'}
              strokeWidth="1.3"
            />
          )}

          {/* Noble unicorn head & muzzle */}
          <path
            d="M-11,-52 L-25,-42 L-23,-37 L-9,-43 L-5,-50 Z"
            fill={uPal.coat}
            stroke={uPal.outline}
            strokeWidth="1.7"
            strokeLinejoin="round"
          />
          {/* Ear */}
          <polygon points="-9,-51 -5,-61 -3,-51" fill={uPal.coat} stroke={uPal.outline} strokeWidth="1.4" strokeLinejoin="round" />
          {/* Glowing eye */}
          <ellipse cx="-12.5" cy="-46.8" rx="1.7" ry="1.4" fill={isGoldMode ? '#fef08a' : uPal.eye} />
          <circle cx="-13" cy="-47.1" r="0.55" fill="#ffffff" />

          {/* Tall spiraling prismatic horn */}
          <path
            d="M-16,-50 L-29,-69 L-12,-53 Z"
            fill={uPal.horn}
            stroke={uPal.outline}
            strokeWidth="1.5"
            strokeLinejoin="round"
          />
          <path d="M-19,-55 L-15.5,-54 M-22.5,-60 L-19.5,-59 M-25.5,-64.5 L-23.5,-64" stroke="#ffffff" strokeWidth="1.3" opacity="0.9" />
          {/* Glowing star at horn tip */}
          <circle cx="-29" cy="-69" r={isGoldMode ? 5.2 : isRainbowMode ? 4.4 : isUniBoss ? 3.8 : 2.6} fill={isGoldMode ? '#fef08a' : '#ffffff'} opacity="0.96" className="animate-portal-pulse" />
        </g>
      </g>
    );
  }

  const isGriffin = variant.startsWith('griffin_');

  if (isGriffin) {
    const gPal =
      GRIFFIN_PALETTES[
        variant as 'griffin_blue' | 'griffin_red' | 'griffin_green' | 'griffin_sky' | 'griffin_gold_boss'
      ];
    const isGoldBoss = variant === 'griffin_gold_boss' || Boolean(isBoss);
    const gScale = isGoldBoss ? 1.58 : 1.02;

    if (!isGoldBoss) {
      // Normal Griffin redesigned to match user's reference artwork:
      // Tall proud eagle-lion stance, shaggy white mane/chest/belly, dark rich colored wings & rump
      // with bright elemental feather streaks, far wing arching forward, swept dark-tipped ear tufts,
      // sleek slate hooked beak, silver ankle bracers, curved dark talons & dark-tipped tufted tail.
      return (
        <g transform={`scale(${flip * gScale}, ${gScale})`}>
          <g className="animate-dragon-breath">
            {/* Far wing arching forward/left behind the puffed white chest */}
            <g className="animate-wing-flap-back">
              <path
                d="M-6,-28 C-18,-32 -32,-31 -39,-24 C-41,-21 -38,-18 -34,-14 C-36,-11 -32,-9 -28,-11 C-29,-8 -25,-6 -20,-8 L-10,-15 Z"
                fill={gPal.shade}
                stroke={gPal.outline}
                strokeWidth="1.9"
                strokeLinejoin="round"
              />
              {/* Vivid elemental highlight feather streak on far wing */}
              <path
                d="M-12,-24 C-22,-24 -30,-21 -35,-17 L-28,-13 C-22,-17 -16,-19 -10,-19 Z"
                fill={gPal.wingStreak}
                opacity="0.88"
              />
              {/* Feathered rim accent along top edge of far wing */}
              <path
                d="M-8,-27 C-19,-30 -31,-29 -37,-23"
                fill="none"
                stroke={gPal.wingTop}
                strokeWidth="1.3"
                strokeLinecap="round"
                opacity="0.7"
              />
            </g>

            {/* Long slender curved light tail whipping up into a dark-tipped feathered tuft */}
            <g className="animate-tail-sway">
              <path
                d="M17,-18 C25,-12 28,-4 33,0 C38,4 43,1 42,-5"
                fill="none"
                stroke={gPal.outline}
                strokeWidth="4.6"
                strokeLinecap="round"
              />
              <path
                d="M17,-18 C25,-12 28,-4 33,0 C38,4 43,1 42,-5"
                fill="none"
                stroke={gPal.chest}
                strokeWidth="2.5"
                strokeLinecap="round"
              />
              {/* Soft shadow strand beside tail */}
              <path
                d="M19,-15 C24,-7 25,-1 27,3"
                fill="none"
                stroke={gPal.chestShade}
                strokeWidth="1.2"
                strokeLinecap="round"
              />
              {/* Fanned tail feather tuft (white base + dark color tip) */}
              <path
                d="M41,-5 C45,-8 47,-14 43,-18 C40,-15 39,-11 36,-14 C35,-9 37,-6 41,-5 Z"
                fill={gPal.chest}
                stroke={gPal.outline}
                strokeWidth="1.5"
                strokeLinejoin="round"
              />
              <path
                d="M43,-18 C46,-15 46,-11 43,-9 C41,-11 40,-14 40,-15 Z"
                fill={gPal.wingTip}
              />
              <path
                d="M36,-14 C38,-14 39,-12 39,-10 L36,-10 Z"
                fill={gPal.body}
              />
            </g>

            {/* Far rear lion leg */}
            <path
              d="M12,-18 C16,-14 17,-6 14,-1 L16,3 L9,4 L8,0 C10,-6 10,-12 6,-16 Z"
              fill={gPal.chestShade}
              stroke={gPal.outline}
              strokeWidth="1.7"
              strokeLinejoin="round"
            />
            <path d="M9,3 L6,5 M11,4 L9,6" stroke={gPal.outline} strokeWidth="1.4" strokeLinecap="round" />

            {/* Far front foreleg (behind front leg) */}
            <path
              d="M-8,-15 L-9,-2 L-11,2 L-16,3 L-15,-2 L-14,-16 Z"
              fill={gPal.chestShade}
              stroke={gPal.outline}
              strokeWidth="1.6"
              strokeLinejoin="round"
            />
            {/* Engraved silver ankle bracer on far front leg */}
            <rect
              x="-14.8"
              y="-5.8"
              width="6.4"
              height="3.2"
              rx="0.9"
              fill={gPal.bracer}
              stroke={gPal.outline}
              strokeWidth="1.2"
            />

            {/* Main proud standing torso (white belly + dark upper back/rump) */}
            <path
              d="M-15,-34 C-12,-42 -2,-42 6,-34 C14,-27 20,-22 20,-13 C18,-8 12,-9 6,-12 C1,-14 -4,-13 -9,-16 C-15,-21 -18,-27 -15,-34 Z"
              fill={gPal.chest}
              stroke={gPal.outline}
              strokeWidth="2"
              strokeLinejoin="round"
            />
            {/* Belly cool shadow */}
            <path
              d="M-6,-15 C-1,-14 4,-14 8,-16 C6,-19 0,-21 -5,-22 Z"
              fill={gPal.chestShade}
            />

            {/* Dark colored rump & upper thigh feather cap */}
            <path
              d="M4,-25 C12,-28 20,-22 21,-13 C18,-13 15,-16 12,-14 C9,-16 7,-13 4,-17 C3,-20 3,-23 4,-25 Z"
              fill={gPal.body}
              stroke={gPal.outline}
              strokeWidth="1.6"
              strokeLinejoin="round"
            />

            {/* Near rear lion leg (muscular fluffy white thigh + light shank + slate paw + dark talons) */}
            <path
              d="M5,-16 C9,-15 13,-13 14,-8 C14,-4 10,-2 8,1 L10,4 L2,5 L2,1 C4,-3 3,-8 1,-13 Z"
              fill={gPal.chest}
              stroke={gPal.outline}
              strokeWidth="1.8"
              strokeLinejoin="round"
            />
            {/* Rear paw */}
            <path
              d="M1,1 L8,1 L9,5 L0,5 Z"
              fill={gPal.paw}
              stroke={gPal.outline}
              strokeWidth="1.4"
              strokeLinejoin="round"
            />
            <path
              d="M1,4 L-3,6 M3,5 L0,7 M6,5 L4,7"
              stroke={gPal.outline}
              strokeWidth="1.5"
              strokeLinecap="round"
            />

            {/* Near front foreleg (fluffy white upper thigh, light leg, engraved silver bracer, dark talons) */}
            <path
              d="M-11,-21 C-6,-22 -2,-18 -2,-12 L-4,0 L-2,4 L-12,5 L-11,0 C-12,-7 -13,-15 -11,-21 Z"
              fill={gPal.chest}
              stroke={gPal.outline}
              strokeWidth="1.85"
              strokeLinejoin="round"
            />
            {/* Dark shoulder cap blending into front wing */}
            <path
              d="M-9,-22 C-5,-23 -1,-20 -1,-16 C-4,-15 -7,-16 -10,-18 Z"
              fill={gPal.body}
            />
            {/* Silver wrist bracer with etched line */}
            <rect
              x="-11.2"
              y="-5.8"
              width="7.8"
              height="3.8"
              rx="1"
              fill={gPal.bracer}
              stroke={gPal.outline}
              strokeWidth="1.35"
            />
            <path d="M-10.4,-4 L-4.2,-4" stroke={gPal.chest} strokeWidth="0.9" opacity="0.85" />
            {/* Front paw & powerful curved talons */}
            <path
              d="M-11,0 L-3,0 L-2,4.5 L-13,4.8 Z"
              fill={gPal.paw}
              stroke={gPal.outline}
              strokeWidth="1.5"
              strokeLinejoin="round"
            />
            <path
              d="M-12,3.5 C-15,3.5 -17,5 -17.5,7 M-9,4.5 C-11,5 -12,6.8 -12,8 M-5,4.5 C-6,5.5 -6.5,7 -6,8"
              stroke={gPal.outline}
              strokeWidth="1.6"
              strokeLinecap="round"
            />

            {/* Upright puffed white chest & shaggy jagged layered mane/ruff */}
            <path
              d="M-19,-32 C-22,-25 -19,-18 -12,-14 C-7,-11 -1,-14 0,-21 C-2,-28 -9,-34 -19,-32 Z"
              fill={gPal.chest}
              stroke={gPal.outline}
              strokeWidth="1.9"
              strokeLinejoin="round"
            />
            {/* Layered jagged shaggy mane feathers fanning outward around neck */}
            <path
              d="M-17,-44 L-23,-40 L-18,-38 L-24,-34 L-18,-32 L-22,-27 L-14,-28 L-16,-22 L-8,-26 L-5,-21 L-2,-28 L4,-27 L-1,-33 L7,-34 L-2,-38 L4,-41 L-5,-43 L-1,-47 L-10,-46 Z"
              fill={gPal.chest}
              stroke={gPal.outline}
              strokeWidth="1.7"
              strokeLinejoin="round"
            />
            {/* Inner cool-shaded mane tier lines for fluffy volume */}
            <path
              d="M-14,-36 L-8,-33 L-12,-30 L-5,-28 M-13,-41 L-7,-39"
              fill="none"
              stroke={gPal.chestShade}
              strokeWidth="1.6"
              strokeLinecap="round"
              strokeLinejoin="round"
            />

            {/* Massive sweeping near feathered wing stretching high up and far back right */}
            <g className="animate-wing-flap-front">
              <path
                d="M-5,-26 C-1,-40 4,-54 14,-57 C23,-60 36,-56 50,-48 C48,-43 45,-39 40,-37 C46,-33 43,-28 36,-28 C38,-23 32,-19 24,-21 C26,-16 19,-14 13,-17 C9,-14 1,-15 -4,-20 Z"
                fill={gPal.body}
                stroke={gPal.outline}
                strokeWidth="2.1"
                strokeLinejoin="round"
              />
              {/* Crisp bright upper wing edge highlight */}
              <path
                d="M8,-52 C17,-57 30,-56 46,-47 C42,-45 36,-46 30,-48 C22,-51 14,-51 8,-49 Z"
                fill={gPal.wingTop}
                opacity="0.95"
              />
              {/* Layered deep mid-wing coverts */}
              <path
                d="M-2,-26 C4,-39 11,-46 21,-45 C29,-44 37,-40 44,-36 C38,-35 31,-35 24,-33 C17,-31 10,-26 2,-22 Z"
                fill={gPal.wingMid}
                opacity="0.62"
              />
              {/* Iconic vivid elemental feather streaks across outer primaries */}
              <path
                d="M17,-50 C27,-48 37,-44 46,-38 L41,-35 C33,-40 24,-44 15,-46 Z"
                fill={gPal.wingStreak}
                opacity="0.95"
              />
              <path
                d="M21,-44 C30,-41 38,-37 44,-32 L38,-31 C32,-35 25,-39 19,-41 Z"
                fill={gPal.accent}
                opacity="0.72"
              />
              {/* Subtle feather separation strokes */}
              <path
                d="M6,-34 C12,-41 20,-45 28,-44 M5,-27 C12,-34 21,-36 30,-34 M8,-21 C14,-26 21,-27 27,-25 M16,-19 C20,-22 25,-22 30,-20"
                fill="none"
                stroke={gPal.wingTip}
                strokeWidth="1.5"
                strokeLinecap="round"
                opacity="0.78"
              />
            </g>

            {/* Regal eagle head, swept-back dark-tipped ear tufts, golden-amber eye & hooked slate beak */}
            <g transform="translate(-14, -49)">
              {/* Lower swept-back ear tuft */}
              <path
                d="M4,-4 L19,-9 L11,-1 L15,-2 L6,2 Z"
                fill={gPal.chest}
                stroke={gPal.outline}
                strokeWidth="1.5"
                strokeLinejoin="round"
              />
              <path d="M12,-6 L19,-9 L13,-3 Z" fill={gPal.wingTip} />
              {/* Upper swept-back ear tuft */}
              <path
                d="M0,-8 L11,-15 L5,-5 Z"
                fill={gPal.chest}
                stroke={gPal.outline}
                strokeWidth="1.5"
                strokeLinejoin="round"
              />
              <path d="M5,-11 L11,-15 L7,-7 Z" fill={gPal.wingTip} />

              {/* Angular eagle head & neck silhouette */}
              <path
                d="M-10,-3 C-10,-9 -3,-11 3,-8 C8,-5 10,2 6,7 C2,10 -5,9 -9,4 Z"
                fill={gPal.chest}
                stroke={gPal.outline}
                strokeWidth="1.9"
                strokeLinejoin="round"
              />
              {/* Subtle cheek shadow under eye */}
              <path
                d="M-6,4 C-1,6 3,5 5,3 C3,7 -2,8 -6,5 Z"
                fill={gPal.chestShade}
              />

              {/* Fierce golden-amber eye + sharp brow ridge */}
              <ellipse cx="-3.5" cy="-1.2" rx="2.4" ry="1.8" fill="#fef08a" stroke={gPal.outline} strokeWidth="0.9" />
              <circle cx="-3.8" cy="-1.2" r="1.2" fill={gPal.eye} />
              <circle cx="-4.1" cy="-1.2" r="0.65" fill={gPal.outline} />
              <path
                d="M-7.5,-3.2 L-0.8,-1.8"
                stroke={gPal.outline}
                strokeWidth="1.9"
                strokeLinecap="round"
              />

              {/* Sleek hooked steel-grey/slate eagle beak */}
              <path
                d="M-8.5,-1.8 C-14.5,-2.4 -18.5,1.2 -17.5,6.8 C-15.8,4.6 -13.6,3.4 -11,3.3 L-8,3.3 Z"
                fill={gPal.beak}
                stroke={gPal.outline}
                strokeWidth="1.75"
                strokeLinejoin="round"
              />
              {/* Beak lower jaw shadow & nostril */}
              <path
                d="M-17.2,6.2 C-15,3.2 -12,2.2 -8.5,2.2 L-8.5,3.3 C-12,3.4 -15,4.2 -17.2,6.2 Z"
                fill={gPal.beakShade}
              />
              <circle cx="-11.5" cy="0.3" r="0.7" fill={gPal.outline} />
            </g>
          </g>
        </g>
      );
    }

    // Golden Griffin Boss (Aurelios) — monstrous dark-bronze & spotted-gold apex predator
    // matching user's reference artwork: colossal outstretched splayed wings with amber-gold rim-light,
    // spiky swept-back savage hackle crest, spotted tawny-gold hindquarters, circular bronze chest
    // medallion with fluttering royal blue ribbon, fierce glowing yellow eye & obsidian hooked beak.
    return (
      <g transform={`scale(${flip * gScale}, ${gScale})`}>
        <g className="animate-dragon-breath">
          {/* Ominous dark-bronze & blazing molten-gold boss aura */}
          <ellipse
            cx="0"
            cy="5"
            rx="34"
            ry="12"
            fill="rgba(180,83,9,0.28)"
            stroke="#fbbf24"
            strokeWidth="1.5"
            strokeDasharray="6 3"
            className="animate-portal-pulse"
          />
          <circle cx="0" cy="-30" r="30" fill="rgba(217,119,6,0.14)" className="animate-portal-pulse" />
          <circle cx="0" cy="-34" r="21" fill="rgba(253,224,71,0.12)" className="animate-portal-pulse" />

          {/* Colossal outstretched FAR wing sweeping wide forward/left with splayed fingered primaries */}
          <g className="animate-wing-flap-back">
            <path
              d="M-6,-28 C-18,-36 -33,-43 -48,-46 C-52,-43 -56,-39 -52,-37 C-58,-34 -59,-30 -51,-29 C-56,-25 -54,-20 -46,-21 C-50,-16 -46,-12 -38,-14 C-41,-10 -36,-7 -28,-10 C-29,-7 -23,-7 -16,-12 L-8,-18 Z"
              fill="#3d2211"
              stroke="#160a04"
              strokeWidth="1.8"
              strokeLinejoin="round"
            />
            {/* Deep bronze covert layers */}
            <path
              d="M-8,-28 C-20,-34 -33,-38 -45,-38 C-38,-32 -29,-27 -18,-23 C-14,-21 -10,-22 -8,-28 Z"
              fill="#5c3317"
            />
            {/* Blazing molten-gold sunset glow catching underside primaries */}
            <path
              d="M-12,-23 L-47,-39 L-42,-34 L-14,-20 Z M-14,-19 L-49,-27 L-42,-23 L-13,-17 Z M-14,-16 L-44,-18 L-37,-14 L-12,-14 Z M-13,-13 L-35,-10 L-29,-9 L-11,-11 Z"
              fill="#d97706"
              opacity="0.72"
            />
            <path
              d="M-28,-29 L-50,-36 M-26,-23 L-48,-25 M-24,-18 L-43,-17 M-22,-13 L-34,-10"
              stroke="#fde047"
              strokeWidth="1.15"
              strokeLinecap="round"
              opacity="0.82"
            />
            {/* Razor feather shadows */}
            <path
              d="M-10,-29 L-44,-43 M-10,-24 L-48,-31 M-11,-19 L-44,-21 M-12,-14 L-36,-13"
              stroke="#1f0f06"
              strokeWidth="1.1"
              strokeLinecap="round"
              opacity="0.7"
            />
          </g>

          {/* Whipping tawny-gold lion tail with savage dark bronze tuft */}
          <g className="animate-tail-sway">
            <path
              d="M17,-16 C31,-14 39,-20 43,-31"
              fill="none"
              stroke="#1c0e06"
              strokeWidth="5"
              strokeLinecap="round"
            />
            <path
              d="M17,-16 C31,-14 39,-20 43,-31"
              fill="none"
              stroke="#b78238"
              strokeWidth="2.6"
              strokeLinecap="round"
            />
            {/* Savage flared dark tail tuft */}
            <path
              d="M42,-30 C47,-34 48,-40 42,-43 C39,-38 38,-35 35,-36 C36,-31 39,-29 42,-30 Z"
              fill="#3d2211"
              stroke="#160a04"
              strokeWidth="1.5"
              strokeLinejoin="round"
            />
            <path d="M41,-32 L44,-40" stroke="#d97706" strokeWidth="1" strokeLinecap="round" opacity="0.8" />
          </g>

          {/* Far rear spotted lion leg */}
          <path
            d="M13,-17 C18,-12 20,-5 19,1 L21,4 L14,4.8 L13,1 C14,-4 12,-10 8,-14 Z"
            fill="#9a6b2e"
            stroke="#1c0e06"
            strokeWidth="1.65"
            strokeLinejoin="round"
          />
          <circle cx="15.5" cy="-9" r="1" fill="#2d170b" />
          <circle cx="17" cy="-5" r="0.9" fill="#2d170b" />

          {/* Far front muscular spotted foreleg */}
          <path
            d="M-6,-15 L-8,-1 L-11,3 L-16,4 L-15,-1 L-13,-16 Z"
            fill="#ad7b36"
            stroke="#1c0e06"
            strokeWidth="1.6"
            strokeLinejoin="round"
          />
          {/* Thin royal blue ribbon around far ankle */}
          <path d="M-13.5,-3 L-8.5,-3.2" stroke="#0284c7" strokeWidth="1.5" strokeLinecap="round" />

          {/* Powerful tawny-gold lion hindquarters & spotted belly */}
          <path
            d="M-11,-24 C-4,-28 11,-27 19,-19 C22,-13 18,-6 10,-7 C4,-8 -4,-9 -10,-14 C-14,-18 -14,-21 -11,-24 Z"
            fill="#c79240"
            stroke="#1c0e06"
            strokeWidth="1.9"
            strokeLinejoin="round"
          />
          {/* Sunlit gold belly rim & shadow */}
          <path
            d="M-6,-14 C0,-10 9,-9 15,-12 C11,-15 4,-17 -3,-18 Z"
            fill="#8f5d22"
            opacity="0.55"
          />
          {/* Dark leopard/jaguar spots across golden body */}
          <g fill="#2d170b" opacity="0.88">
            <circle cx="3" cy="-21" r="1.25" />
            <circle cx="8" cy="-20" r="1.1" />
            <circle cx="13" cy="-18" r="1.3" />
            <circle cx="6" cy="-16" r="1.15" />
            <circle cx="11" cy="-14" r="1.2" />
            <circle cx="15.5" cy="-13.5" r="1.05" />
            <circle cx="1.5" cy="-17" r="1.1" />
            <circle cx="-1" cy="-21" r="1.2" />
            <circle cx="-4" cy="-18" r="1.15" />
          </g>

          {/* Near rear muscular spotted lion leg & razor claws */}
          <path
            d="M6,-17 C11,-17 16,-14 16,-9 C15,-4 12,-1 11,2 L13,5 L5,5.5 L5,1.5 C6,-3 4,-9 2,-13 Z"
            fill="#d4a14d"
            stroke="#1c0e06"
            strokeWidth="1.8"
            strokeLinejoin="round"
          />
          <circle cx="10.5" cy="-12" r="1.2" fill="#2d170b" opacity="0.88" />
          <circle cx="12.5" cy="-8.5" r="1.05" fill="#2d170b" opacity="0.88" />
          <circle cx="9" cy="-6" r="1" fill="#2d170b" opacity="0.85" />
          <path
            d="M5,4.2 L1.5,6.2 M7.5,5.2 L5,7.2 M10.5,5.2 L9,7.2"
            stroke="#160a04"
            strokeWidth="1.6"
            strokeLinecap="round"
          />

          {/* Near front muscular spotted foreleg with bright amber edge-light & razor talons */}
          <path
            d="M-11,-22 C-5,-23 -1,-18 -1,-12 L-3,0 L-1,4.5 L-11,5.2 L-10.5,0 C-11.5,-7 -13,-15 -11,-22 Z"
            fill="#dea950"
            stroke="#1c0e06"
            strokeWidth="1.9"
            strokeLinejoin="round"
          />
          {/* Dark front spots */}
          <circle cx="-7" cy="-16" r="1.2" fill="#2d170b" opacity="0.85" />
          <circle cx="-5" cy="-12" r="1.1" fill="#2d170b" opacity="0.82" />
          <circle cx="-8.5" cy="-11" r="0.95" fill="#2d170b" opacity="0.8" />
          {/* Thin royal blue ankle ribbon + flutter tail */}
          <path
            d="M-10.5,-3 L-3,-3.2 M-10.5,-3 L-15,-1.2"
            stroke="#0284c7"
            strokeWidth="1.6"
            strokeLinecap="round"
          />
          {/* Fearsome dark curved raptor talons */}
          <path
            d="M-10.5,3.5 C-14,3.5 -17,5 -18,7.2 M-7.5,4.8 C-10,5.5 -11.5,7 -12,8.5 M-4,4.8 C-5.5,6 -6,7.4 -5.5,8.6"
            stroke="#160a04"
            strokeWidth="1.8"
            strokeLinecap="round"
          />

          {/* Massive dark espresso-brown & bronze shaggy eagle breast/neck */}
          <path
            d="M-18,-34 C-22,-27 -19,-18 -11,-14 C-4,-11 3,-14 5,-23 C4,-32 -4,-40 -14,-41 Z"
            fill="#361d0e"
            stroke="#140903"
            strokeWidth="2"
            strokeLinejoin="round"
          />
          {/* Jagged bronze chest plume highlights */}
          <path
            d="M-16,-31 L-19,-26 L-14,-24 L-16,-19 L-10,-20 L-11,-15 L-5,-18 L-4,-14 L0,-20 L3,-26 L-4,-32 Z"
            fill="#5e3418"
            opacity="0.88"
          />
          {/* Shaggy dark collar spike transition over spotted belly */}
          <path
            d="M-17,-20 L-14,-13 L-10,-16 L-7,-11 L-3,-15 L1,-12 L3,-17"
            fill="none"
            stroke="#140903"
            strokeWidth="1.7"
            strokeLinecap="round"
            strokeLinejoin="round"
          />

          {/* Ornate bronze & gold sun-medallion chest strap + royal blue fluttering ribbon */}
          <path
            d="M-14,-20 C-7,-17 0,-18 6,-22"
            fill="none"
            stroke="#78350f"
            strokeWidth="2.8"
            strokeLinecap="round"
          />
          {/* Fluttering royal cerulean blue sash/tassel */}
          <path
            d="M-6,-18 C-11,-16 -15,-14 -18,-10 C-14,-11 -11,-13 -7,-15 Z"
            fill="#0284c7"
            stroke="#082f49"
            strokeWidth="1.1"
            strokeLinejoin="round"
          />
          <path
            d="M-5,-17 C-9,-14 -12,-11 -14,-7"
            stroke="#38bdf8"
            strokeWidth="1.5"
            strokeLinecap="round"
          />
          {/* Circular antique gold-bronze sun medallion */}
          <circle cx="-5" cy="-18.5" r="4.2" fill="#92400e" stroke="#1c0e06" strokeWidth="1.35" />
          <circle cx="-5" cy="-18.5" r="2.7" fill="#d4a14d" stroke="#451a03" strokeWidth="0.9" />
          <circle cx="-5" cy="-18.5" r="1.2" fill="#fef08a" />

          {/* Colossal soaring NEAR wing sweeping violently UP & BACK with splayed black-gold primaries */}
          <g className="animate-wing-flap-front">
            <path
              d="M2,-22 C4,-38 11,-58 19,-74 C22,-69 24,-62 24,-55 C28,-61 32,-67 36,-72 C36,-63 34,-54 31,-48 C37,-54 42,-59 48,-62 C44,-52 38,-44 33,-38 C39,-42 46,-45 53,-46 C46,-38 39,-32 32,-28 C39,-29 46,-29 52,-28 C44,-22 36,-19 28,-18 C32,-16 37,-14 42,-12 C31,-9 20,-10 11,-14 C5,-16 2,-19 2,-22 Z"
              fill="#2f190c"
              stroke="#120803"
              strokeWidth="1.95"
              strokeLinejoin="round"
            />
            {/* Warm dark-bronze inner wing shoulder & layered coverts */}
            <path
              d="M4,-22 C7,-35 12,-48 18,-56 C22,-47 26,-38 30,-30 C24,-22 14,-16 4,-22 Z"
              fill="#633719"
            />
            {/* Blazing golden-amber leading edge & splayed razor feather rim-light */}
            <path
              d="M17,-68 C15,-56 11,-44 7,-33 M22,-54 L33,-66 M29,-45 L44,-58 M31,-35 L49,-43 M30,-26 L48,-27"
              stroke="#fbbf24"
              strokeWidth="1.45"
              strokeLinecap="round"
              opacity="0.88"
            />
            {/* Sharp pale-gold outer wing blade gleam */}
            <path
              d="M18,-72 C14,-60 9,-48 5,-35 L8,-33 C12,-45 16,-57 20,-67 Z"
              fill="#fef08a"
              opacity="0.82"
            />
            {/* Dark feather rachis lines for monstrous texture */}
            <path
              d="M10,-32 L18,-56 M12,-28 L29,-53 M13,-24 L37,-46 M14,-20 L40,-34 M14,-17 L36,-22"
              stroke="#140903"
              strokeWidth="1.1"
              strokeLinecap="round"
              opacity="0.8"
            />
          </g>

          {/* Fierce predatory raptor head, spiky savage swept hackle crest, golden predator eye & obsidian beak */}
          <g transform="translate(-13, -44)">
            {/* Violent spiky swept-back crown & neck hackle feathers */}
            <path
              d="M-3,-9 L10,-19 L4,-9 L16,-14 L7,-5 L20,-7 L9,0 L19,1 L8,5 L16,9 L4,7 L-4,2 Z"
              fill="#30190c"
              stroke="#120803"
              strokeWidth="1.65"
              strokeLinejoin="round"
            />
            {/* Bronze-gold edge glint on spiky crest tips */}
            <path
              d="M1,-10 L9,-17 M5,-7 L15,-13 M8,-3 L18,-6"
              stroke="#d97706"
              strokeWidth="1.15"
              strokeLinecap="round"
              opacity="0.85"
            />

            {/* Sharp angular dark-bronze skull */}
            <path
              d="M-11,-3 C-10,-9 -3,-11 4,-8 C9,-5 10,2 6,7 C1,10 -6,9 -10,4 Z"
              fill="#3d2211"
              stroke="#120803"
              strokeWidth="1.9"
              strokeLinejoin="round"
            />
            {/* Golden-amber rim lighting along forehead & cheek */}
            <path
              d="M-9,-6 C-4,-9 2,-9 5,-6"
              fill="none"
              stroke="#d97706"
              strokeWidth="1.35"
              strokeLinecap="round"
              opacity="0.9"
            />
            <path
              d="M-7,4 C-2,6 3,5 5,2"
              fill="none"
              stroke="#b45309"
              strokeWidth="1.3"
              strokeLinecap="round"
              opacity="0.7"
            />

            {/* Piercing glowing yellow predator eye under low heavy menacing brow */}
            <ellipse cx="-3.6" cy="-1.2" rx="2.6" ry="1.8" fill="#fef08a" stroke="#120803" strokeWidth="1" />
            <circle cx="-4" cy="-1.2" r="1.2" fill="#ca8a04" />
            <rect x="-4.4" y="-2.5" width="0.8" height="2.6" rx="0.4" fill="#120803" />
            <path
              d="M-8.6,-3.8 L0.2,-1.6"
              stroke="#0f0602"
              strokeWidth="2.4"
              strokeLinecap="round"
            />

            {/* Sharp hooked charcoal-obsidian raptor beak with subtle gold edge */}
            <path
              d="M-9.2,-2.2 C-16,-3 -20.5,1 -19.5,7.2 C-17.2,4.8 -14.6,3.4 -11.5,3.2 L-8.5,3.2 Z"
              fill="#27272a"
              stroke="#0c0704"
              strokeWidth="1.8"
              strokeLinejoin="round"
            />
            <path
              d="M-9.5,-1.5 C-14.5,-2 -18,0.5 -18.6,4.5"
              fill="none"
              stroke="#fbbf24"
              strokeWidth="0.95"
              strokeLinecap="round"
              opacity="0.7"
            />
            {/* Nostril & fierce beak crease */}
            <circle cx="-12.2" cy="0.2" r="0.75" fill="#0c0704" />
            <path d="M-18.8,6.4 C-16,3 -12.5,2 -9,2.1" stroke="#0c0704" strokeWidth="1.15" fill="none" />
          </g>
        </g>
      </g>
    );
  }

  const scale = isBoss ? 1.52 : 0.9;

  if (isBoss) {
    // Towering Dungeon Boss Red Dragon matching user's artwork (chained horns, molten chest cracks, tattered wings, gold bands, spiked tail & golden rune circle)
    return (
      <g transform={`scale(${flip * scale}, ${scale})`}>
        <g className="animate-dragon-breath">
          {/* Glowing golden arcane rune ring under boss feet */}
          <ellipse
            cx="0"
            cy="5"
            rx="30"
            ry="11"
            fill="rgba(234,88,12,0.16)"
            stroke="#fbbf24"
            strokeWidth="1.2"
            strokeDasharray="6 3"
            className="animate-portal-pulse"
          />

          {/* Massive tattered back bat-wing */}
          <g className="animate-wing-flap-back">
            <path
              d="M4,-32 C16,-62 42,-70 50,-42 C46,-41 44,-36 42,-39 C38,-35 35,-38 30,-32 C24,-31 20,-24 14,-22 Z"
              fill="#6e1614"
              stroke="#240907"
              strokeWidth="2.1"
              strokeLinejoin="round"
            />
            {/* Wing tears & glowing ember veins */}
            <path d="M10,-34 L34,-54 M12,-30 L42,-44 M10,-26 L30,-33" stroke="#b91c1c" strokeWidth="1.5" strokeLinecap="round" />
            <polygon points="34,-54 37,-60 40,-53" fill="#e5d5b7" stroke="#240907" strokeWidth="0.9" />
            {/* Small golden tattered banner hanging off wing elbow */}
            <path d="M22,-31 L25,-19 L21,-22 L19,-18 Z" fill="#b48a4e" stroke="#2e1d0a" strokeWidth="0.8" />
          </g>

          {/* Long muscular spiked crimson tail with pale bony blade tip */}
          <g className="animate-tail-sway">
            <path
              d="M12,-8 C28,-6 37,5 45,-5 C41,7 29,14 10,4 Z"
              fill="#a8241d"
              stroke="#240907"
              strokeWidth="2"
              strokeLinejoin="round"
            />
            {/* Spikes along tail & pale serrated tip */}
            <path d="M22,-2 L24,-7 L27,-2 M30,1 L33,-4 L35,1" fill="#443c3a" stroke="#1c0d0c" strokeWidth="0.8" />
            <polygon points="40,-1 48,-8 46,2 42,4" fill="#d9cbb0" stroke="#240907" strokeWidth="1.1" />
          </g>

          {/* Back clawed leg */}
          <path d="M6,-10 L13,5 L3,8 L-1,-4 Z" fill="#7c1914" stroke="#240907" strokeWidth="1.9" strokeLinejoin="round" />
          <path d="M3,7 L0,9 M6,7 L4,9.5 M10,6 L9,8.5" stroke="#271c19" strokeWidth="1.6" strokeLinecap="round" />

          {/* Muscular crimson armored torso */}
          <path
            d="M-11,-30 C2,-35 20,-24 17,-4 C14,8 -6,10 -14,-5 C-18,-15 -17,-25 -11,-30 Z"
            fill="#b82920"
            stroke="#240907"
            strokeWidth="2.2"
            strokeLinejoin="round"
          />
          {/* Segmented chest plates with glowing molten magma cracks */}
          <path
            d="M-12,-23 C-2,-23 4,-14 2,2 C-4,6 -12,1 -14,-11 Z"
            fill="#8c261c"
            stroke="#240907"
            strokeWidth="1.6"
          />
          <path
            d="M-11,-17 Q-4,-15 2,-17 M-12,-11 Q-5,-9 2,-11 M-10,-5 Q-5,-3 1,-5"
            fill="none"
            stroke="#fb923c"
            strokeWidth="1.4"
            opacity="0.92"
            className="animate-portal-pulse"
          />
          {/* Shoulder dark spikes */}
          <polygon points="-2,-26 1,-32 4,-25" fill="#4b4240" stroke="#1f0e0d" strokeWidth="1" />
          <polygon points="4,-23 8,-29 10,-22" fill="#4b4240" stroke="#1f0e0d" strokeWidth="1" />
          <polygon points="8,-19 13,-24 14,-17" fill="#4b4240" stroke="#1f0e0d" strokeWidth="1" />

          {/* Heavy front clawed arm with ornate golden cuff & forearm spikes */}
          <path
            d="M-9,-6 L-18,7 L-7,10 L-1,1 Z"
            fill="#b82920"
            stroke="#240907"
            strokeWidth="2"
            strokeLinejoin="round"
          />
          {/* Ornate gold wrist cuff */}
          <path d="M-15.5,2.5 L-6,5.5" stroke="#d9a13c" strokeWidth="3.6" strokeLinecap="round" />
          <path d="M-15.5,2.5 L-6,5.5" stroke="#fef08a" strokeWidth="1" strokeDasharray="1.5 2.5" strokeLinecap="round" />
          {/* Dark sharp claws */}
          <path d="M-17,7.5 L-21,9.5 M-13,8.8 L-16,11 M-8.5,9.5 L-10.5,11.5" stroke="#1f1715" strokeWidth="1.9" strokeLinecap="round" />

          {/* Massive tattered front wing crest with gold ring */}
          <g className="animate-wing-flap-front">
            <path
              d="M9,-27 C24,-52 46,-46 47,-18 C42,-20 39,-16 34,-21 C28,-16 22,-20 15,-16 Z"
              fill="#9e1f1a"
              stroke="#240907"
              strokeWidth="2.1"
              strokeLinejoin="round"
            />
            <path d="M14,-26 L38,-37 M16,-22 L42,-25" stroke="#d93829" strokeWidth="1.4" strokeLinecap="round" />
            <ellipse cx="22" cy="-31" rx="2.6" ry="3.8" fill="none" stroke="#d9a13c" strokeWidth="1.8" />
            <polygon points="36,-38 39,-45 42,-36" fill="#dfd0b2" stroke="#240907" strokeWidth="0.9" />
          </g>

          {/* Powerful spiked dragon neck & fierce head */}
          <path
            d="M-10,-25 C-19,-37 -18,-51 -4,-54 C7,-56 12,-45 6,-33 L2,-22 Z"
            fill="#b82920"
            stroke="#240907"
            strokeWidth="2.2"
            strokeLinejoin="round"
          />
          {/* Neck dorsal spines */}
          <path d="M6,-46 L11,-49 L8,-41 M8,-38 L13,-40 L9,-33 M6,-31 L11,-32 L6,-26" fill="#524644" stroke="#1c0d0c" strokeWidth="0.9" />
          {/* Armored lower jaw & roaring fiery mouth */}
          <path
            d="M-12,-48 L-28,-44 C-31,-39 -27,-32 -20,-31 L-9,-35 Z"
            fill="#c73226"
            stroke="#240907"
            strokeWidth="2.1"
            strokeLinejoin="round"
          />
          {/* Blazing inner fire glow inside jaws + wisps of smoke */}
          <path d="M-27,-37 L-15,-36 L-19,-32 L-25,-33 Z" fill="#ff7b00" className="animate-portal-pulse" />
          <path d="M-26,-36 L-18,-35 L-21,-33 Z" fill="#fef08a" className="animate-portal-pulse" />
          {/* Jagged ivory fangs */}
          <polygon points="-25,-37 -23,-32 -21,-37" fill="#fffbeb" stroke="#240907" strokeWidth="0.8" />
          <polygon points="-19,-36 -17,-31 -15,-36" fill="#fffbeb" stroke="#240907" strokeWidth="0.8" />
          {/* Tiny curling nostril ember */}
          <circle cx="-27" cy="-42.5" r="1.4" fill="#fb923c" opacity="0.85" className="animate-portal-pulse" />

          {/* Dark ridged sweeping horns with gold rings & dangling steel chain */}
          <path
            d="M-6,-52 C-12,-70 5,-76 16,-66 C7,-62 1,-57 -1,-50 Z"
            fill="#3f3636"
            stroke="#1c0d0c"
            strokeWidth="2"
            strokeLinejoin="round"
          />
          <path
            d="M2,-50 C8,-62 20,-59 24,-50 C16,-49 10,-47 6,-42 Z"
            fill="#352d2d"
            stroke="#1c0d0c"
            strokeWidth="1.9"
            strokeLinejoin="round"
          />
          {/* Gold band around horn */}
          <path d="M-2,-60 L6,-58" stroke="#eab308" strokeWidth="2.8" strokeLinecap="round" />
          {/* Silver chain hanging off lower horn */}
          <path d="M6,-51 L2,-44 L-1,-38" fill="none" stroke="#94a3b8" strokeWidth="1.5" strokeDasharray="1.8 1.5" strokeLinecap="round" />

          {/* Blazing golden-orange dragon eye */}
          <polygon points="-17,-45.5 -9,-48 -10,-41.5" fill="#fde047" stroke="#240907" strokeWidth="1.3" />
          <ellipse cx="-12.5" cy="-44.5" rx="1.6" ry="2.1" fill="#ea580c" />
          <circle cx="-12.5" cy="-44.5" r="0.85" fill="#1c0905" />

          {/* Fiery crown crest */}
          <path
            d="M-5,-53 L-2,-61 L2,-55 L6,-62 L9,-52"
            fill="#dc2626"
            stroke="#240907"
            strokeWidth="1.4"
            strokeLinejoin="round"
          />
        </g>
      </g>
    );
  }

  return (
    <g transform={`scale(${flip * scale}, ${scale})`}>
      <g className="animate-dragon-breath">
        {/* Sweeping back wing */}
        <g className="animate-wing-flap-back">
          <path
            d={
              isBoss
                ? 'M4,-30 C22,-64 44,-66 48,-36 C34,-34 28,-22 18,-22 Z'
                : 'M2,-24 C16,-50 32,-48 34,-28 C24,-26 18,-18 10,-16 Z'
            }
            fill={pal.wing}
            stroke={pal.outline}
            strokeWidth="2.3"
            strokeLinejoin="round"
          />
          {/* Wing ribs */}
          <path
            d={isBoss ? 'M10,-32 L38,-48 M12,-28 L38,-36' : 'M8,-24 L27,-36'}
            stroke={pal.accent}
            strokeWidth="1.8"
            strokeLinecap="round"
            opacity="0.85"
          />
        </g>

        {/* Tail curling behind */}
        <path
          d="M12,-8 C28,-6 35,4 42,-8 C38,4 28,12 10,4 Z"
          fill={pal.body}
          stroke={pal.outline}
          strokeWidth="2.2"
          strokeLinejoin="round"
          className="animate-tail-sway"
        />

        {/* Back leg */}
        <path
          d="M6,-8 L12,6 L2,8 L0,-5 Z"
          fill={pal.wing}
          stroke={pal.outline}
          strokeWidth="2"
          strokeLinejoin="round"
        />

        {/* Main chunky Dofus-style body */}
        <path
          d="M-10,-28 C2,-32 18,-22 16,-4 C14,8 -6,10 -12,-4 C-16,-14 -16,-24 -10,-28 Z"
          fill={pal.body}
          stroke={pal.outline}
          strokeWidth="2.4"
          strokeLinejoin="round"
        />
        {/* Segmented lighter belly */}
        <path
          d="M-11,-20 C-2,-20 4,-12 2,2 C-4,6 -12,1 -13,-10 Z"
          fill={pal.belly}
          stroke={pal.outline}
          strokeWidth="1.8"
        />
        {/* Front clawed foot */}
        <path
          d="M-9,-3 L-16,8 L-6,10 L-2,2 Z"
          fill={pal.body}
          stroke={pal.outline}
          strokeWidth="2"
          strokeLinejoin="round"
        />

        {/* Front wing crest */}
        <path
          d={
            isBoss
              ? 'M8,-26 C26,-44 46,-36 42,-16 C32,-20 22,-16 14,-16 Z'
              : 'M6,-20 C20,-34 32,-28 30,-14 C22,-16 14,-12 8,-12 Z'
          }
          fill={pal.body}
          stroke={pal.outline}
          strokeWidth="2.1"
          strokeLinejoin="round"
          className="animate-wing-flap-front"
        />

        {/* Thick curved neck & head */}
        <path
          d="M-10,-24 C-18,-36 -18,-50 -4,-52 C6,-54 12,-44 6,-32 L2,-22 Z"
          fill={pal.body}
          stroke={pal.outline}
          strokeWidth="2.3"
          strokeLinejoin="round"
        />
        {/* Snout */}
        <path
          d="M-12,-48 L-28,-43 C-30,-38 -27,-33 -21,-33 L-10,-36 Z"
          fill={pal.body}
          stroke={pal.outline}
          strokeWidth="2.3"
          strokeLinejoin="round"
        />
        {/* Fangs */}
        <polygon points="-24,-34 -22,-29 -19,-34" fill="#fff9eb" stroke={pal.outline} strokeWidth="1" />
        <polygon points="-18,-35 -16,-31 -14,-35" fill="#fff9eb" stroke={pal.outline} strokeWidth="1" />

        {/* Majestic sweeping horns */}
        <path
          d={
            isBoss
              ? 'M-6,-51 C-10,-69 6,-72 16,-64 C6,-61 0,-56 -1,-49 Z'
              : 'M-5,-51 C-6,-63 5,-64 11,-57 C4,-55 0,-52 -1,-48 Z'
          }
          fill={pal.horn}
          stroke={pal.outline}
          strokeWidth="2"
          strokeLinejoin="round"
        />
        <path
          d="M2,-48 C8,-58 18,-56 22,-48 C15,-48 10,-46 6,-42 Z"
          fill={pal.horn}
          stroke={pal.outline}
          strokeWidth="1.9"
          strokeLinejoin="round"
        />

        {/* Fierce glowing eye */}
        <polygon points="-16,-45 -9,-47 -10,-41" fill={pal.eye} stroke={pal.outline} strokeWidth="1.4" />
        <circle cx="-12.2" cy="-44" r="1.4" fill={pal.outline} />

        {/* Boss glowing elemental crest */}
        {isBoss && (
          <path
            d="M-4,-52 L-2,-60 L3,-54 L7,-61 L9,-51"
            fill={pal.accent}
            stroke={pal.outline}
            strokeWidth="1.5"
            strokeLinejoin="round"
          />
        )}
      </g>
    </g>
  );
};
