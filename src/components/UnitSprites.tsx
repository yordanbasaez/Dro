import React from 'react';
import { DragonVariant, ElementType, HeroArchetype } from '../game/types';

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
    body: '#168f91',
    belly: '#f2e09d',
    wing: '#0f5c73',
    horn: '#f7efd2',
    eye: '#fef08a',
    outline: '#0d2630',
    accent: '#ffd166',
  },
};

export const DragonSprite: React.FC<{
  variant: DragonVariant;
  element: ElementType;
  facing: 'left' | 'right';
  isBoss?: boolean;
}> = ({ element, facing, isBoss }) => {
  const pal = DRAGON_PALETTES[element];
  const flip = facing === 'right' ? -1 : 1; // Default dragon faces left toward heroes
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
