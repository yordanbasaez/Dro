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
    // Rax — Tymador-inspired bandit sapper with wide-brimmed hat, brass goggles, trench coat & lit bomb
    return (
      <g transform={`scale(${flip}, 1)`}>
        <g className="animate-unit-bob">
          {/* Flowing dark crimson-charcoal coat cape */}
          <path
            d="M-8,-29 C-22,-22 -27,-7 -22,6 L-6,2 Z"
            fill="#4c1d24"
            stroke="#1a1114"
            strokeWidth="2.1"
            strokeLinejoin="round"
            className="animate-cape-sway"
          />
          {/* Boots & dark trousers */}
          <path
            d="M-9,-9 L-11,4 L-3,5 L-2,-8 Z"
            fill="#2d2320"
            stroke="#181210"
            strokeWidth="2"
            strokeLinejoin="round"
          />
          <path
            d="M2,-9 L4,5 L12,4 L9,-9 Z"
            fill="#241c19"
            stroke="#181210"
            strokeWidth="2"
            strokeLinejoin="round"
          />
          {/* Rugged brown leather trench coat torso */}
          <path
            d="M-12,-32 L12,-32 L11,-10 L-11,-10 Z"
            fill="#5c3d28"
            stroke="#1f140d"
            strokeWidth="2.2"
            strokeLinejoin="round"
          />
          {/* Inner cream vest */}
          <path d="M-4,-31 L4,-31 L3,-12 L-3,-12 Z" fill="#c7b28f" stroke="#24170e" strokeWidth="1.4" />
          {/* Bandolier strap with glowing amber & teal rune bombs */}
          <line x1="-10" y1="-31" x2="10" y2="-13" stroke="#362216" strokeWidth="3.6" strokeLinecap="round" />
          <circle cx="-4" cy="-25" r="2.7" fill="#f59e0b" stroke="#241509" strokeWidth="1.2" />
          <circle cx="1.5" cy="-20" r="2.7" fill="#2dd4bf" stroke="#142926" strokeWidth="1.2" />
          <circle cx="6.5" cy="-16" r="2.4" fill="#f97316" stroke="#241509" strokeWidth="1.2" />
          {/* Belt with brass buckle */}
          <rect x="-11" y="-13" width="22" height="4" rx="1" fill="#3a2316" stroke="#1b110a" strokeWidth="1.4" />
          <rect x="-3" y="-13.6" width="6" height="5.2" rx="1" fill="#d9a13c" stroke="#261907" strokeWidth="1.2" />
          {/* High collar scarf mask */}
          <path
            d="M-11,-34 Q0,-29 11,-34 L9,-28 Q0,-24 -9,-28 Z"
            fill="#3c2f34"
            stroke="#181214"
            strokeWidth="1.8"
          />
          {/* Lit brass bomb held forward in gloved hand */}
          <g transform="translate(17, -23)">
            <circle cx="0" cy="2" r="6.8" fill="#473c36" stroke="#1c140e" strokeWidth="1.9" />
            <circle cx="0" cy="2" r="3.4" fill="#f59e0b" className="animate-portal-pulse" />
            <rect x="-2.4" y="-6.5" width="4.8" height="3" rx="1" fill="#d9a13c" stroke="#1c140e" strokeWidth="1.1" />
            <path d="M0,-6.5 Q3,-11 6,-9" fill="none" stroke="#a88b68" strokeWidth="1.4" strokeLinecap="round" />
            <circle cx="6.5" cy="-9" r="2.6" fill="#fef08a" className="animate-portal-pulse" />
          </g>
          {/* Head */}
          <circle cx="0" cy="-41.5" r="9.2" fill="#e8ba96" stroke="#241610" strokeWidth="2.1" />
          {/* Sharp sly amber eyes & grin */}
          <circle cx="3.8" cy="-41" r="1.5" fill="#d97706" />
          <circle cx="-2" cy="-41" r="1.5" fill="#d97706" />
          <path d="M-1.5,-36.5 Q2.5,-34.8 5.5,-37.2" stroke="#2a1610" strokeWidth="1.4" strokeLinecap="round" fill="none" />
          {/* Wide-brimmed dark bandit hat */}
          <ellipse cx="0" cy="-46.5" rx="17" ry="4.4" fill="#3a232b" stroke="#170d11" strokeWidth="2" />
          <path
            d="M-10,-47 C-9,-58 6,-62 12,-53 C10,-50 11,-48 10,-47 Z"
            fill="#4d2633"
            stroke="#170d11"
            strokeWidth="2"
            strokeLinejoin="round"
          />
          {/* Brass goggles perched on hat */}
          <circle cx="-3.5" cy="-50.5" r="3.4" fill="#b87c24" stroke="#24160a" strokeWidth="1.4" />
          <circle cx="-3.5" cy="-50.5" r="2" fill="#fde68a" />
          <circle cx="4.2" cy="-50.5" r="3.4" fill="#b87c24" stroke="#24160a" strokeWidth="1.4" />
          <circle cx="4.2" cy="-50.5" r="2" fill="#bae6fd" />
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

          {/* Fierce glowing fiery eyes */}
          <path d="M-9,-27 L-2,-24 L-8,-22 Z" fill="#fb923c" stroke="#450a0a" strokeWidth="1" strokeLinejoin="round" />
          <path d="M9,-27 L2,-24 L8,-22 Z" fill="#fb923c" stroke="#450a0a" strokeWidth="1" strokeLinejoin="round" />
          <circle cx="-5.5" cy="-24.6" r="1.3" fill="#fef08a" />
          <circle cx="5.5" cy="-24.6" r="1.3" fill="#fef08a" />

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

  // Colt — Wild West gunslinger with cowboy hat, red bandana, leather duster & six-shooter revolver
  return (
    <g transform={`scale(${flip}, 1)`}>
      <g className="animate-unit-bob">
        {/* Flowing desert duster coat tails */}
        <path
          d="M-10,-28 C-21,-18 -22,-3 -16,6 L-6,2 L0,-10 Z"
          fill="#5c361e"
          stroke="#23140b"
          strokeWidth="2"
          strokeLinejoin="round"
          className="animate-cape-sway"
        />
        {/* Legs & spurred leather boots */}
        <path d="M-8,-9 L-10,4 L-3,5 L-1,-9 Z" fill="#334155" stroke="#18120e" strokeWidth="2" />
        <path d="M2,-9 L4,5 L11,4 L8,-9 Z" fill="#293548" stroke="#18120e" strokeWidth="2" />
        <path d="M-10,1 L-3,2 L-3,5 L-10,4 Z" fill="#5c361e" stroke="#18120e" strokeWidth="1.5" />
        <path d="M4,2 L11,1 L11,4 L4,5 Z" fill="#4a2b17" stroke="#18120e" strokeWidth="1.5" />
        {/* Tiny brass spurs */}
        <circle cx="-11.5" cy="3.5" r="1.8" fill="#eab308" stroke="#291a06" strokeWidth="0.9" />
        {/* Cream shirt torso & leather vest */}
        <path
          d="M-10,-33 L10,-33 L10,-10 L-10,-10 Z"
          fill="#f2e6cf"
          stroke="#23170d"
          strokeWidth="2.1"
          strokeLinejoin="round"
        />
        <path d="M-10,-33 L-2,-22 L-3,-10 L-10,-10 Z" fill="#7c4724" stroke="#23140b" strokeWidth="1.7" />
        <path d="M10,-33 L2,-22 L3,-10 L10,-10 Z" fill="#6b3b1d" stroke="#23140b" strokeWidth="1.7" />
        {/* Brass gunbelt & buckle */}
        <rect x="-11" y="-12" width="22" height="4" rx="1.2" fill="#4a2b17" stroke="#1d120a" strokeWidth="1.4" />
        <rect x="-3.5" y="-12.5" width="7" height="5" rx="1" fill="#eab308" stroke="#3b2606" strokeWidth="1.2" />
        {/* Crimson cowboy bandana */}
        <path
          d="M-11,-34 Q0,-29 11,-34 L8,-25 L0,-21 L-8,-25 Z"
          fill="#c92a2a"
          stroke="#2b0c0c"
          strokeWidth="1.9"
          strokeLinejoin="round"
        />
        {/* Extended forearm & gloved hand holding brass six-shooter */}
        <path d="M6,-27 L17,-25 L16,-20 L5,-22 Z" fill="#f2e6cf" stroke="#23170d" strokeWidth="1.8" />
        <circle cx="17" cy="-22.5" r="3.4" fill="#4a2b17" stroke="#1d120a" strokeWidth="1.6" />
        {/* Six-shooter revolver */}
        <path d="M16,-24.5 L30,-24.5 L30,-21.2 L20,-21.2 L18,-18 L15,-19 Z" fill="#cbd5e1" stroke="#1c1917" strokeWidth="1.6" strokeLinejoin="round" />
        <rect x="19.5" y="-24.6" width="5" height="3.8" rx="0.8" fill="#eab308" stroke="#291a06" strokeWidth="1.2" />
        <circle cx="32.2" cy="-22.8" r="2.1" fill="#fde047" opacity="0.85" />
        {/* Head */}
        <circle cx="0" cy="-42" r="8.8" fill="#efc097" stroke="#241810" strokeWidth="2.1" />
        {/* Light stubble */}
        <path d="M-7,-39 Q0,-34 7,-39 Q5,-33 0,-33 Q-5,-33 -7,-39 Z" fill="#5c4033" opacity="0.4" />
        {/* Sharp cowboy eyes & confident grin */}
        <circle cx="3.6" cy="-41.5" r="1.4" fill="#1f1610" />
        <circle cx="-2" cy="-41.5" r="1.4" fill="#1f1610" />
        <path d="M-1.5,-37 Q2,-35.6 4.8,-37.2" stroke="#3b2618" strokeWidth="1.4" fill="none" strokeLinecap="round" />
        {/* Wide-brimmed cowboy hat with gold band */}
        <ellipse cx="0" cy="-48" rx="18" ry="4.5" fill="#5c361e" stroke="#21120a" strokeWidth="2" />
        <path
          d="M-10,-48 C-9,-58 -5,-61 -1,-59 C1,-58 3,-61 7,-59 C9,-58 10,-52 10,-48 Z"
          fill="#6e4124"
          stroke="#21120a"
          strokeWidth="2"
          strokeLinejoin="round"
        />
        <rect x="-10" y="-50.5" width="20" height="3" rx="1" fill="#eab308" stroke="#3b2606" strokeWidth="1.1" />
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
  const scale = isBoss ? 1.24 : 0.94;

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
