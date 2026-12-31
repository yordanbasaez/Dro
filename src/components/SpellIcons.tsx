import React from 'react';
import { ElementType } from '../game/types';

export const SpellGlyph: React.FC<{
  spellId: string;
  element: ElementType;
  className?: string;
}> = ({ spellId, element, className = 'w-6 h-6' }) => {
  const stroke = '#221712';
  const fillByEl: Record<ElementType, string> = {
    fire: '#ff7a33',
    water: '#22b8e8',
    earth: '#95b93a',
    air: '#2dd4bf',
  };
  const fill = fillByEl[element];

  if (spellId.includes('portal')) {
    return (
      <svg viewBox="0 0 28 28" fill="none" className={className} aria-hidden="true">
        <ellipse cx="14" cy="14" rx="9" ry="11" fill="#0e7490" stroke={stroke} strokeWidth="2" />
        <ellipse cx="14" cy="14" rx="5.5" ry="7.5" fill="#67e8f9" />
        <ellipse cx="14" cy="14" rx="2.6" ry="4" fill="#ecfeff" />
      </svg>
    );
  }
  if (spellId.includes('bomba')) {
    return (
      <svg viewBox="0 0 28 28" fill="none" className={className} aria-hidden="true">
        <circle cx="13" cy="16" r="8.5" fill="#3a2f2b" stroke={stroke} strokeWidth="2" />
        <circle cx="13" cy="16" r="4.2" fill={fill} />
        <rect x="10.5" y="5.5" width="5" height="3.2" rx="1" fill="#d9a13c" stroke={stroke} strokeWidth="1.4" />
        <path d="M13,5.5 Q17,2 21,5" stroke="#a88b68" strokeWidth="1.8" strokeLinecap="round" />
        <circle cx="21.5" cy="5.5" r="2.4" fill="#fde047" />
      </svg>
    );
  }
  if (spellId.includes('detonacion')) {
    return (
      <svg viewBox="0 0 28 28" fill="none" className={className} aria-hidden="true">
        <polygon
          points="14,3 17,10 25,9 19,15 23,23 14,19 5,23 9,15 3,9 11,10"
          fill={fill}
          stroke={stroke}
          strokeWidth="1.8"
          strokeLinejoin="round"
        />
        <circle cx="14" cy="14" r="3.8" fill="#fef9c3" />
      </svg>
    );
  }
  if (spellId.includes('bomba_ambulante') || spellId.includes('tymabot')) {
    return (
      <svg viewBox="0 0 28 28" fill="none" className={className} aria-hidden="true">
        <path d="M14,7 Q16,3 20,4" stroke="#a88b68" strokeWidth="2" strokeLinecap="round" />
        <circle cx="21" cy="4.5" r="2.4" fill="#fde047" stroke={stroke} strokeWidth="1" />
        <circle cx="14" cy="15" r="8" fill="#1e293b" stroke={stroke} strokeWidth="2" />
        <circle cx="11" cy="14" r="1.8" fill="#f97316" />
        <circle cx="17" cy="14" r="1.8" fill="#f97316" />
        <rect x="8.5" y="22.5" width="4" height="3.5" rx="1.2" fill="#d97706" stroke={stroke} strokeWidth="1.2" />
        <rect x="15.5" y="22.5" width="4" height="3.5" rx="1.2" fill="#d97706" stroke={stroke} strokeWidth="1.2" />
      </svg>
    );
  }
  if (spellId.includes('bomba_estallar')) {
    return (
      <svg viewBox="0 0 28 28" fill="none" className={className} aria-hidden="true">
        <polygon points="14,2 17,9 25,8 19,14 24,22 16,19 13,26 10,18 3,20 8,13 4,6 11,9" fill="#f97316" stroke={stroke} strokeWidth="1.8" strokeLinejoin="round" />
        <circle cx="14" cy="14" r="3.6" fill="#fef08a" />
      </svg>
    );
  }
  if (spellId.includes('bomba_estabilizar')) {
    return (
      <svg viewBox="0 0 28 28" fill="none" className={className} aria-hidden="true">
        <circle cx="14" cy="14" r="9.5" fill="none" stroke="#fde047" strokeWidth="2.2" strokeDasharray="3 2" />
        <circle cx="14" cy="14" r="5.5" fill="#1e293b" stroke={stroke} strokeWidth="1.8" />
        <circle cx="14" cy="14" r="2.2" fill="#f97316" />
      </svg>
    );
  }
  if (spellId.includes('cambio_bomba')) {
    return (
      <svg viewBox="0 0 28 28" fill="none" className={className} aria-hidden="true">
        <path d="M5,11 Q14,3 22,10" stroke={stroke} strokeWidth="2.4" strokeLinecap="round" fill="none" />
        <polyline points="18,6 23,10 18,13" stroke={stroke} strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
        <path d="M23,17 Q14,25 6,18" stroke="#f97316" strokeWidth="2.4" strokeLinecap="round" fill="none" />
        <polyline points="10,22 5,18 10,15" stroke="#f97316" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
      </svg>
    );
  }
  if (spellId.includes('ojo_halcon')) {
    return (
      <svg viewBox="0 0 28 28" fill="none" className={className} aria-hidden="true">
        <path d="M3,14 Q14,4 25,14 Q14,24 3,14 Z" fill="#fef3c7" stroke={stroke} strokeWidth="2" strokeLinejoin="round" />
        <circle cx="14" cy="14" r="4.8" fill="#ea580c" stroke={stroke} strokeWidth="1.5" />
        <circle cx="14" cy="14" r="2" fill="#1c1917" />
        <circle cx="15.5" cy="12.5" r="1" fill="#fff" />
      </svg>
    );
  }
  if (spellId.includes('bot_empujar')) {
    return (
      <svg viewBox="0 0 28 28" fill="none" className={className} aria-hidden="true">
        <path d="M4,14 H20" stroke={stroke} strokeWidth="4.4" strokeLinecap="round" />
        <path d="M4,14 H20" stroke={fill} strokeWidth="2.4" strokeLinecap="round" />
        <polyline points="15,8 23,14 15,20" stroke={stroke} strokeWidth="2.6" strokeLinecap="round" strokeLinejoin="round" />
        <circle cx="6" cy="14" r="3" fill="#fde047" stroke={stroke} strokeWidth="1.4" />
      </svg>
    );
  }
  if (spellId.includes('bot_atraer')) {
    return (
      <svg viewBox="0 0 28 28" fill="none" className={className} aria-hidden="true">
        <path d="M24,14 H8" stroke={stroke} strokeWidth="4.4" strokeLinecap="round" />
        <path d="M24,14 H8" stroke={fill} strokeWidth="2.4" strokeLinecap="round" />
        <polyline points="13,8 5,14 13,20" stroke={stroke} strokeWidth="2.6" strokeLinecap="round" strokeLinejoin="round" />
        <circle cx="22" cy="14" r="3" fill="#67e8f9" stroke={stroke} strokeWidth="1.4" />
      </svg>
    );
  }
  if (spellId.includes('patada')) {
    return (
      <svg viewBox="0 0 28 28" fill="none" className={className} aria-hidden="true">
        <path d="M4,14 H19" stroke={stroke} strokeWidth="4.4" strokeLinecap="round" />
        <path d="M4,14 H19" stroke={fill} strokeWidth="2.4" strokeLinecap="round" />
        <polyline points="15,8 23,14 15,20" stroke={stroke} strokeWidth="2.6" strokeLinecap="round" strokeLinejoin="round" />
      </svg>
    );
  }
  if (spellId.includes('invocar_perro') || spellId.includes('mordisco')) {
    return (
      <svg viewBox="0 0 28 28" fill="none" className={className} aria-hidden="true">
        <path d="M5,11 L9,4 L12,10 L16,10 L19,4 L23,11 L22,20 L14,24 L6,20 Z" fill="#7c5c46" stroke={stroke} strokeWidth="1.8" strokeLinejoin="round" />
        <circle cx="10.5" cy="14" r="1.6" fill="#fde047" />
        <circle cx="17.5" cy="14" r="1.6" fill="#fde047" />
        <polygon points="11,18.5 12.5,22 14,18.5" fill="#fef9c3" />
        <polygon points="14,18.5 15.5,22 17,18.5" fill="#fef9c3" />
      </svg>
    );
  }
  if (spellId.includes('furia_salvaje')) {
    return (
      <svg viewBox="0 0 28 28" fill="none" className={className} aria-hidden="true">
        <circle cx="14" cy="14" r="10" fill={fill} stroke={stroke} strokeWidth="1.9" />
        <path d="M14,6 L17,13 H22 L17.5,17 L19.5,23 L14,19 L8.5,23 L10.5,17 L6,13 H11 Z" fill="#fef08a" stroke={stroke} strokeWidth="1.3" strokeLinejoin="round" />
      </svg>
    );
  }
  if (spellId.includes('fusion_bestial')) {
    return (
      <svg viewBox="0 0 28 28" fill="none" className={className} aria-hidden="true">
        <circle cx="14" cy="14" r="10.5" fill="#7c2d12" stroke="#facc15" strokeWidth="2.2" />
        <path d="M7,19 L11,7 L14,12 L17,7 L21,19 L14,22 Z" fill="#f59e0b" stroke={stroke} strokeWidth="1.5" strokeLinejoin="round" />
        <circle cx="11.5" cy="15" r="1.5" fill="#fef9c3" />
        <circle cx="16.5" cy="15" r="1.5" fill="#fef9c3" />
      </svg>
    );
  }
  if (spellId.includes('garra_salvaje')) {
    return (
      <svg viewBox="0 0 28 28" fill="none" className={className} aria-hidden="true">
        <path d="M6,6 Q11,14 9,23" stroke={fill} strokeWidth="3.5" strokeLinecap="round" />
        <path d="M14,4 Q18,13 15,24" stroke="#facc15" strokeWidth="3.5" strokeLinecap="round" />
        <path d="M22,6 Q24,14 21,22" stroke={fill} strokeWidth="3.5" strokeLinecap="round" />
      </svg>
    );
  }
  if (spellId.includes('rugido_sismico')) {
    return (
      <svg viewBox="0 0 28 28" fill="none" className={className} aria-hidden="true">
        <circle cx="14" cy="14" r="10" fill="none" stroke={fill} strokeWidth="2.6" strokeDasharray="4 2" />
        <circle cx="14" cy="14" r="6" fill="#fde047" stroke={stroke} strokeWidth="1.8" />
        <circle cx="14" cy="14" r="2.5" fill="#dc2626" />
      </svg>
    );
  }
  if (spellId.includes('lanza_arrastre')) {
    return (
      <svg viewBox="0 0 28 28" fill="none" className={className} aria-hidden="true">
        <line x1="23" y1="6" x2="8" y2="21" stroke="#5c3618" strokeWidth="3" strokeLinecap="round" />
        <polygon points="10,14 4,24 14,20" fill="#d9a13c" stroke={stroke} strokeWidth="1.8" strokeLinejoin="round" />
        <path d="M18,16 L24,22 M18,22 H24 V16" stroke={fill} strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" />
      </svg>
    );
  }
  if (spellId.includes('embate_escudo')) {
    return (
      <svg viewBox="0 0 28 28" fill="none" className={className} aria-hidden="true">
        <ellipse cx="10" cy="14" rx="6.5" ry="9" fill="#d9a13c" stroke={stroke} strokeWidth="2" />
        <path d="M7,17 L10,9 L13,17" fill="none" stroke="#991b1b" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" />
        <path d="M18,8 Q22,14 18,20" stroke="#f97316" strokeWidth="2.4" strokeLinecap="round" />
        <path d="M22,5 Q27,14 22,23" stroke="#fde047" strokeWidth="2.2" strokeLinecap="round" />
      </svg>
    );
  }
  if (spellId.includes('guardia_escudo')) {
    return (
      <svg viewBox="0 0 28 28" fill="none" className={className} aria-hidden="true">
        <path d="M14,3 L24,7 V15 C24,20 19,24 14,26 C9,24 4,20 4,15 V7 Z" fill="#d9a13c" stroke={stroke} strokeWidth="2" strokeLinejoin="round" />
        <path d="M9.5,18 L14,8.5 L18.5,18" fill="none" stroke="#991b1b" strokeWidth="2.8" strokeLinecap="round" strokeLinejoin="round" />
      </svg>
    );
  }
  if (spellId.includes('estocada_hoplita')) {
    return (
      <svg viewBox="0 0 28 28" fill="none" className={className} aria-hidden="true">
        <line x1="4" y1="22" x2="19" y2="7" stroke="#5c3618" strokeWidth="3" strokeLinecap="round" />
        <polygon points="15,6 25,3 22,13" fill={fill} stroke={stroke} strokeWidth="1.8" strokeLinejoin="round" />
      </svg>
    );
  }
  if (spellId.includes('salto_falange')) {
    return (
      <svg viewBox="0 0 28 28" fill="none" className={className} aria-hidden="true">
        <path d="M5,21 Q14,2 23,19" stroke="#fde047" strokeWidth="3.4" strokeLinecap="round" />
        <polyline points="17,15 24,20 23,11" stroke={stroke} strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round" />
        <circle cx="6" cy="21" r="3" fill="#b91c1c" stroke={stroke} strokeWidth="1.4" />
      </svg>
    );
  }
  if (spellId.includes('salto_feroz') || spellId.includes('tajo_cazador') || spellId.includes('lanza_colmillos')) {
    return (
      <svg viewBox="0 0 28 28" fill="none" className={className} aria-hidden="true">
        <path d="M5,22 L19,6 L23,8 L9,24 Z" fill={fill} stroke={stroke} strokeWidth="1.9" strokeLinejoin="round" />
        <path d="M7,17 L13,22" stroke="#f5f0e1" strokeWidth="2.6" strokeLinecap="round" />
      </svg>
    );
  }
  if (spellId.includes('dinamita')) {
    return (
      <svg viewBox="0 0 28 28" fill="none" className={className} aria-hidden="true">
        <rect x="8" y="9" width="5" height="14" rx="1.5" fill="#dc2626" stroke={stroke} strokeWidth="1.6" />
        <rect x="13" y="9" width="5" height="14" rx="1.5" fill="#ef4444" stroke={stroke} strokeWidth="1.6" />
        <rect x="7" y="14" width="12" height="3" fill="#292524" />
        <path d="M13,9 Q16,3 21,5" stroke="#a88b68" strokeWidth="1.8" strokeLinecap="round" />
        <circle cx="21.5" cy="5.5" r="2.6" fill="#fde047" />
      </svg>
    );
  }
  if (spellId.includes('duelo')) {
    return (
      <svg viewBox="0 0 28 28" fill="none" className={className} aria-hidden="true">
        <circle cx="14" cy="14" r="9" fill="#fef3c7" stroke={stroke} strokeWidth="2" />
        <circle cx="14" cy="14" r="5.5" fill="#ef4444" stroke={stroke} strokeWidth="1.2" />
        <circle cx="14" cy="14" r="3" fill="#22c55e" />
        <circle cx="14" cy="14" r="1.4" fill="#fde047" />
        <line x1="14" y1="2" x2="14" y2="7" stroke={stroke} strokeWidth="2" strokeLinecap="round" />
        <line x1="14" y1="21" x2="14" y2="26" stroke={stroke} strokeWidth="2" strokeLinecap="round" />
        <line x1="2" y1="14" x2="7" y2="14" stroke={stroke} strokeWidth="2" strokeLinecap="round" />
        <line x1="21" y1="14" x2="26" y2="14" stroke={stroke} strokeWidth="2" strokeLinecap="round" />
      </svg>
    );
  }
  if (spellId.includes('castigo')) {
    return (
      <svg viewBox="0 0 28 28" fill="none" className={className} aria-hidden="true">
        <polygon points="14,2 20,10 26,12 19,17 21,26 14,21 7,26 9,17 2,12 8,10" fill={fill} stroke={stroke} strokeWidth="1.9" strokeLinejoin="round" />
        <path d="M14,8 L14,19 M10,13 L14,8 L18,13" stroke="#fef08a" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" />
      </svg>
    );
  }
  if (spellId.includes('tiro_') || spellId.includes('bala_')) {
    return (
      <svg viewBox="0 0 28 28" fill="none" className={className} aria-hidden="true">
        <path d="M5,18 L10,18 L12,13 L23,13 L23,9 L11,9 L7,10 L4,16 Z" fill="#cbd5e1" stroke={stroke} strokeWidth="1.8" strokeLinejoin="round" />
        <rect x="11" y="9" width="5.5" height="4.4" rx="1" fill="#eab308" stroke={stroke} strokeWidth="1.3" />
        <path d="M6,17 L5,23 L9,23 L10,18 Z" fill="#7c4724" stroke={stroke} strokeWidth="1.6" strokeLinejoin="round" />
        <circle cx="24.5" cy="11" r="2.6" fill={fill} stroke={stroke} strokeWidth="1" />
      </svg>
    );
  }
  if (spellId.includes('flecha') || spellId.includes('disparo')) {
    return (
      <svg viewBox="0 0 28 28" fill="none" className={className} aria-hidden="true">
        <line x1="5" y1="23" x2="20" y2="8" stroke="#5c3618" strokeWidth="2.6" strokeLinecap="round" />
        <polygon points="15,6 24,4 22,13" fill={fill} stroke={stroke} strokeWidth="1.7" strokeLinejoin="round" />
        <path d="M5,19 L4,24 L9,23" fill="#f7eed3" stroke={stroke} strokeWidth="1.5" strokeLinejoin="round" />
      </svg>
    );
  }
  if (spellId.includes('asalto') || spellId.includes('espada') || spellId.includes('castigo')) {
    return (
      <svg viewBox="0 0 28 28" fill="none" className={className} aria-hidden="true">
        <path d="M6,22 L20,5 L23,8 L9,25 Z" fill={fill} stroke={stroke} strokeWidth="1.9" strokeLinejoin="round" />
        <line x1="6" y1="18" x2="11" y2="23" stroke="#d9a13c" strokeWidth="3" strokeLinecap="round" />
        <path d="M13,4 L18,4" stroke="#fff3c4" strokeWidth="1.8" strokeLinecap="round" />
      </svg>
    );
  }
  if (spellId.includes('atraccion') || spellId.includes('transposicion') || spellId.includes('salto')) {
    return (
      <svg viewBox="0 0 28 28" fill="none" className={className} aria-hidden="true">
        <path d="M5,14 H21" stroke={stroke} strokeWidth="4.2" strokeLinecap="round" />
        <path d="M5,14 H21" stroke={fill} strokeWidth="2.2" strokeLinecap="round" />
        <polyline points="16,9 22,14 16,19" stroke={stroke} strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round" />
        <polyline points="10,9 4,14 10,19" stroke={stroke} strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round" />
      </svg>
    );
  }
  if (spellId === 'bola_fuego') {
    return (
      <svg viewBox="0 0 28 28" fill="none" className={className} aria-hidden="true">
        <path d="M14,3 C18,8 23,11 22,18 C21.5,22.5 18,25 14,25 C9.5,25 6,22 6,17.5 C6,13.5 9,11 10.5,8 C11.5,10 12.5,10.5 13,10 C12.5,6.5 13.5,4 14,3 Z" fill="#f97316" stroke={stroke} strokeWidth="1.9" strokeLinejoin="round" />
        <circle cx="14" cy="18" r="4" fill="#fef08a" />
      </svg>
    );
  }
  if (spellId === 'lanza_hielo') {
    return (
      <svg viewBox="0 0 28 28" fill="none" className={className} aria-hidden="true">
        <polygon points="4,24 17,6 24,4 21,11 10,23" fill="#38bdf8" stroke={stroke} strokeWidth="1.9" strokeLinejoin="round" />
        <line x1="8" y1="20" x2="21" y2="7" stroke="#e0f2fe" strokeWidth="1.8" strokeLinecap="round" />
      </svg>
    );
  }
  if (spellId === 'pilar_roca') {
    return (
      <svg viewBox="0 0 28 28" fill="none" className={className} aria-hidden="true">
        <polygon points="6,24 9,9 14,4 19,8 22,24" fill="#84cc16" stroke={stroke} strokeWidth="1.9" strokeLinejoin="round" />
        <polygon points="10,24 14,4 18,24" fill="#bef264" opacity="0.6" />
        <line x1="4" y1="24" x2="24" y2="24" stroke={stroke} strokeWidth="2.2" strokeLinecap="round" />
      </svg>
    );
  }
  if (spellId === 'ciclon_arcano') {
    return (
      <svg viewBox="0 0 28 28" fill="none" className={className} aria-hidden="true">
        <ellipse cx="14" cy="8" rx="9" ry="3.2" fill="#2dd4bf" stroke={stroke} strokeWidth="1.7" />
        <ellipse cx="14" cy="14" rx="6.5" ry="2.6" fill="#5eead4" stroke={stroke} strokeWidth="1.6" />
        <ellipse cx="14" cy="19.5" rx="4" ry="2" fill="#99f6e4" stroke={stroke} strokeWidth="1.5" />
        <circle cx="14" cy="24" r="1.8" fill={stroke} />
      </svg>
    );
  }
  if (spellId === 'convergencia_elemental') {
    return (
      <svg viewBox="0 0 28 28" fill="none" className={className} aria-hidden="true">
        <circle cx="14" cy="14" r="9.5" fill="none" stroke={stroke} strokeWidth="1.8" strokeDasharray="3 2" />
        <circle cx="14" cy="5.5" r="3" fill="#f97316" stroke={stroke} strokeWidth="1.2" />
        <circle cx="22.5" cy="14" r="3" fill="#0ea5e9" stroke={stroke} strokeWidth="1.2" />
        <circle cx="14" cy="22.5" r="3" fill="#84cc16" stroke={stroke} strokeWidth="1.2" />
        <circle cx="5.5" cy="14" r="3" fill="#2dd4bf" stroke={stroke} strokeWidth="1.2" />
        <circle cx="14" cy="14" r="3.6" fill="#fef08a" stroke={stroke} strokeWidth="1.3" />
      </svg>
    );
  }
  if (spellId.includes('tormenta')) {
    return (
      <svg viewBox="0 0 28 28" fill="none" className={className} aria-hidden="true">
        <path
          d="M14,4 C20,4 24,8.5 24,14 C24,19.5 19.5,24 14,24 C8.5,24 4,19.5 4,14 C4,10 7,6.5 11,5.2"
          stroke={fill}
          strokeWidth="3"
          strokeLinecap="round"
        />
        <circle cx="14" cy="14" r="4" fill="#e0faff" stroke={stroke} strokeWidth="1.8" />
      </svg>
    );
  }
  if (spellId === 'corte_sombrio') {
    return (
      <svg viewBox="0 0 28 28" fill="none" className={className} aria-hidden="true">
        <path d="M4,23 L21,5 L24,7 L8,25 Z" fill="#e2e8f0" stroke={stroke} strokeWidth="1.7" strokeLinejoin="round" />
        <path d="M6,18 Q14,12 22,8" stroke="#dc2626" strokeWidth="2.4" strokeLinecap="round" />
        <path d="M21,17 C21,17 24,21 24,22.8 C24,24.4 22.7,25.5 21,25.5 C19.3,25.5 18,24.4 18,22.8 C18,21 21,17 21,17 Z" fill="#dc2626" stroke={stroke} strokeWidth="1.1" />
      </svg>
    );
  }
  if (spellId === 'shuriken_carmesi') {
    return (
      <svg viewBox="0 0 28 28" fill="none" className={className} aria-hidden="true">
        <polygon
          points="14,2 17.5,10.5 26,14 17.5,17.5 14,26 10.5,17.5 2,14 10.5,10.5"
          fill="#dc2626"
          stroke={stroke}
          strokeWidth="1.8"
          strokeLinejoin="round"
        />
        <circle cx="14" cy="14" r="3.2" fill="#fee2e2" stroke={stroke} strokeWidth="1.4" />
      </svg>
    );
  }
  if (spellId === 'danza_espadas') {
    return (
      <svg viewBox="0 0 28 28" fill="none" className={className} aria-hidden="true">
        <circle cx="14" cy="14" r="9.5" fill="none" stroke="#dc2626" strokeWidth="2.2" strokeDasharray="5 2.5" />
        <path d="M6,22 L22,6" stroke="#e2e8f0" strokeWidth="3" strokeLinecap="round" />
        <path d="M22,22 L6,6" stroke="#ef4444" strokeWidth="2.6" strokeLinecap="round" />
        <circle cx="14" cy="14" r="2.8" fill="#fef08a" stroke={stroke} strokeWidth="1.2" />
      </svg>
    );
  }
  if (spellId === 'sombra_gemela') {
    return (
      <svg viewBox="0 0 28 28" fill="none" className={className} aria-hidden="true">
        <ellipse cx="10" cy="15" rx="6" ry="9" fill="#5b21b6" stroke="#1e1b4b" strokeWidth="1.7" opacity="0.82" />
        <ellipse cx="18" cy="14" rx="6" ry="9" fill="#dc2626" stroke={stroke} strokeWidth="1.7" />
        <circle cx="16.5" cy="12" r="1.4" fill="#fff" />
        <circle cx="20.5" cy="12" r="1.4" fill="#fff" />
      </svg>
    );
  }
  if (spellId === 'clon_eco') {
    return (
      <svg viewBox="0 0 28 28" fill="none" className={className} aria-hidden="true">
        <circle cx="11" cy="14" r="7" fill="none" stroke="#a78bfa" strokeWidth="2" opacity="0.7" />
        <circle cx="17" cy="14" r="7" fill="#7c3aed" stroke="#1e1b4b" strokeWidth="1.7" />
        <path d="M13,18 L21,10" stroke="#f8fafc" strokeWidth="2.2" strokeLinecap="round" />
      </svg>
    );
  }
  if (spellId === 'clon_permuta') {
    return (
      <svg viewBox="0 0 28 28" fill="none" className={className} aria-hidden="true">
        <path d="M5,10 Q14,3 22,10" stroke="#7c3aed" strokeWidth="2.6" strokeLinecap="round" fill="none" />
        <polyline points="18,6 23,10 18,13" stroke="#7c3aed" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
        <path d="M23,18 Q14,25 6,18" stroke="#dc2626" strokeWidth="2.6" strokeLinecap="round" fill="none" />
        <polyline points="10,22 5,18 10,15" stroke="#dc2626" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
      </svg>
    );
  }
  if (spellId === 'bomba_humo') {
    return (
      <svg viewBox="0 0 28 28" fill="none" className={className} aria-hidden="true">
        <path
          d="M7,19 C4.5,19 3,17 3,14.8 C3,12.5 4.8,11 7,11 C7.6,7.8 10.2,6 13.4,6 C16.3,6 18.8,7.6 19.8,10.2 C22.8,10.2 25,12.4 25,15 C25,17.6 22.8,19 20,19 Z"
          fill="#312e81"
          stroke="#c4b5fd"
          strokeWidth="1.7"
          strokeLinejoin="round"
        />
        <ellipse cx="14" cy="14" rx="4.2" ry="3.2" fill="#0f172a" stroke="#a78bfa" strokeWidth="1.4" />
      </svg>
    );
  }
  if (spellId === 'zephir_patada') {
    return (
      <svg viewBox="0 0 28 28" fill="none" className={className} aria-hidden="true">
        <path d="M5,19 Q12,6 23,9" stroke="#0d9488" strokeWidth="3.2" strokeLinecap="round" fill="none" />
        <path d="M7,23 Q15,12 24,14" stroke="#5eead4" strokeWidth="2.2" strokeLinecap="round" fill="none" />
        <polygon points="21,6 26,10 19,12" fill="#ccfbf1" stroke="#0f766e" strokeWidth="1.3" strokeLinejoin="round" />
      </svg>
    );
  }
  if (spellId === 'zephir_rebote') {
    return (
      <svg viewBox="0 0 28 28" fill="none" className={className} aria-hidden="true">
        <polyline points="4,22 13,6 20,18 25,7" stroke="#14b8a6" strokeWidth="2.8" strokeLinecap="round" strokeLinejoin="round" fill="none" />
        <circle cx="13" cy="6" r="2.6" fill="#fde047" stroke="#0f766e" strokeWidth="1.2" />
        <circle cx="20" cy="18" r="2.6" fill="#fde047" stroke="#0f766e" strokeWidth="1.2" />
        <polygon points="25,4 27,10 22,8" fill="#ccfbf1" stroke="#0f766e" strokeWidth="1.2" />
      </svg>
    );
  }
  if (spellId === 'zephir_impulso') {
    return (
      <svg viewBox="0 0 28 28" fill="none" className={className} aria-hidden="true">
        <rect x="3" y="5" width="5" height="18" rx="1.5" fill="#475569" stroke="#0f172a" strokeWidth="1.5" />
        <path d="M9,18 Q15,8 24,10" stroke="#2dd4bf" strokeWidth="2.8" strokeLinecap="round" fill="none" />
        <polyline points="19,6 25,10 20,15" stroke="#0f766e" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" fill="none" />
      </svg>
    );
  }
  if (spellId === 'zephir_torbellino') {
    return (
      <svg viewBox="0 0 28 28" fill="none" className={className} aria-hidden="true">
        <ellipse cx="14" cy="8" rx="9" ry="3.5" fill="#99f6e4" stroke="#0f766e" strokeWidth="1.6" />
        <ellipse cx="14" cy="14" rx="7" ry="2.8" fill="#2dd4bf" stroke="#0f766e" strokeWidth="1.5" />
        <ellipse cx="14" cy="20" rx="4.5" ry="2.1" fill="#0d9488" stroke="#115e59" strokeWidth="1.4" />
        <circle cx="14" cy="24" r="1.8" fill="#ccfbf1" />
      </svg>
    );
  }
  if (spellId === 'zephir_dragon_viento') {
    return (
      <svg viewBox="0 0 28 28" fill="none" className={className} aria-hidden="true">
        <path d="M4,20 C8,8 16,6 24,12 C18,12 14,15 12,21 Z" fill="#14b8a6" stroke="#042f2e" strokeWidth="1.7" strokeLinejoin="round" />
        <circle cx="18" cy="10.5" r="1.6" fill="#fef08a" />
        <path d="M4,23 Q11,17 19,20" stroke="#99f6e4" strokeWidth="2" strokeLinecap="round" fill="none" />
      </svg>
    );
  }
  if (spellId === 'recarga_escopeta') {
    return (
      <svg viewBox="0 0 28 28" fill="none" className={className} aria-hidden="true">
        <rect x="6" y="7" width="6" height="15" rx="1.2" fill="#dc2626" stroke={stroke} strokeWidth="1.5" />
        <rect x="6" y="17" width="6" height="5" fill="#f59e0b" stroke={stroke} strokeWidth="1.3" />
        <rect x="16" y="5" width="6" height="15" rx="1.2" fill="#dc2626" stroke={stroke} strokeWidth="1.5" />
        <rect x="16" y="15" width="6" height="5" fill="#f59e0b" stroke={stroke} strokeWidth="1.3" />
      </svg>
    );
  }
  if (spellId === 'escopeta_colt') {
    return (
      <svg viewBox="0 0 28 28" fill="none" className={className} aria-hidden="true">
        <path d="M3,18 L15,10 L17,13 L9,18 L6,21 Z" fill="#475569" stroke={stroke} strokeWidth="1.6" strokeLinejoin="round" />
        <polygon points="16,11 26,4 25,11 27,16 17,14" fill="#fb923c" stroke="#9a3412" strokeWidth="1.2" strokeLinejoin="round" />
        <circle cx="22" cy="11" r="2.2" fill="#fef08a" />
      </svg>
    );
  }
  if (spellId === 'canon_mano_colt') {
    return (
      <svg viewBox="0 0 28 28" fill="none" className={className} aria-hidden="true">
        <circle cx="15" cy="14" r="8.5" fill="#1e293b" stroke="#fbbf24" strokeWidth="2" />
        <circle cx="12.5" cy="11.5" r="2.5" fill="#64748b" />
        <path d="M3,18 L7,15" stroke="#f97316" strokeWidth="2.6" strokeLinecap="round" />
        <path d="M22,6 L25,4 M24,13 L27,13" stroke="#fde047" strokeWidth="2" strokeLinecap="round" />
      </svg>
    );
  }
  if (spellId === 'cambio_modo_colt') {
    return (
      <svg viewBox="0 0 28 28" fill="none" className={className} aria-hidden="true">
        <circle cx="14" cy="14" r="9.5" fill="#fef3c7" stroke="#b45309" strokeWidth="2" />
        <path d="M14,6 L16.5,11.5 L22.5,12 L18,16 L19.5,22 L14,18.8 L8.5,22 L10,16 L5.5,12 L11.5,11.5 Z" fill="#dc2626" stroke="#450a0a" strokeWidth="1.1" strokeLinejoin="round" />
      </svg>
    );
  }
  if (spellId === 'ojo_plomo_colt') {
    return (
      <svg viewBox="0 0 28 28" fill="none" className={className} aria-hidden="true">
        <polygon points="14,2 26,14 14,26 2,14" fill="#fb923c" stroke={stroke} strokeWidth="1.8" strokeLinejoin="round" opacity="0.9" />
        <polygon points="14,6 22,14 14,22 6,14" fill="#fde047" stroke="#9a3412" strokeWidth="1.2" strokeLinejoin="round" />
        <circle cx="14" cy="14" r="3.4" fill="#7c2d12" />
        <circle cx="14" cy="14" r="1.4" fill="#fef9c3" />
      </svg>
    );
  }
  if (spellId === 'tiro_rebote_colt') {
    return (
      <svg viewBox="0 0 28 28" fill="none" className={className} aria-hidden="true">
        <path d="M4,20 L13,9 L23,14" stroke="#f97316" strokeWidth="2.8" strokeLinecap="round" strokeLinejoin="round" />
        <circle cx="13" cy="9" r="3" fill="#fef08a" stroke={stroke} strokeWidth="1.4" />
        <polygon points="21,9 26,15 19,17" fill="#dc2626" stroke={stroke} strokeWidth="1.4" strokeLinejoin="round" />
        <circle cx="4.5" cy="20" r="2.2" fill="#cbd5e1" stroke={stroke} strokeWidth="1.2" />
      </svg>
    );
  }
  if (spellId === 'ataud_maldito') {
    return (
      <svg viewBox="0 0 28 28" fill="none" className={className} aria-hidden="true">
        <polygon points="10,4 18,4 22,12 18,24 10,24 6,12" fill="#573122" stroke="#160c08" strokeWidth="1.8" strokeLinejoin="round" />
        <path d="M14,8 L14,19 M10.5,11.5 L17.5,11.5" stroke="#ef4444" strokeWidth="2.2" strokeLinecap="round" />
        <circle cx="14" cy="11.5" r="1.4" fill="#fef08a" />
      </svg>
    );
  }
  if (spellId === 'morwen_hongo') {
    return (
      <svg viewBox="0 0 28 28" fill="none" className={className} aria-hidden="true">
        <path d="M11,16 L10,24 H18 L17,16 Z" fill="#e7e5e4" stroke={stroke} strokeWidth="1.6" strokeLinejoin="round" />
        <path d="M4,16 C4,6 24,6 24,16 Z" fill="#9333ea" stroke="#2e1065" strokeWidth="1.8" strokeLinejoin="round" />
        <circle cx="10" cy="11.5" r="2" fill="#a3e635" />
        <circle cx="17.5" cy="12" r="2.2" fill="#bef264" />
        <circle cx="14" cy="8.5" r="1.3" fill="#4ade80" />
      </svg>
    );
  }
  if (spellId === 'morwen_contagio') {
    return (
      <svg viewBox="0 0 28 28" fill="none" className={className} aria-hidden="true">
        <circle cx="14" cy="14" r="5" fill="#84cc16" stroke="#1a2e05" strokeWidth="1.6" />
        <circle cx="5" cy="7" r="2.8" fill="#a855f7" stroke="#2e1065" strokeWidth="1.3" />
        <circle cx="23" cy="8" r="2.8" fill="#a855f7" stroke="#2e1065" strokeWidth="1.3" />
        <circle cx="14" cy="24" r="2.8" fill="#4ade80" stroke="#14532d" strokeWidth="1.3" />
        <path d="M7.5,8.5 L10.5,11 M20.5,9.5 L17.5,11.5 M14,19 L14,21.5" stroke="#1a2e05" strokeWidth="1.8" strokeLinecap="round" />
      </svg>
    );
  }
  if (spellId === 'morwen_invocar_viviente') {
    return (
      <svg viewBox="0 0 28 28" fill="none" className={className} aria-hidden="true">
        <path d="M9,16 L8,24 H20 L19,16 Z" fill="#e7e5e4" stroke="#1a2e05" strokeWidth="1.6" strokeLinejoin="round" />
        <path d="M3,16 C3,5 25,5 25,16 Z" fill="#7e22ce" stroke="#a3e635" strokeWidth="2" strokeLinejoin="round" />
        <circle cx="10" cy="11.5" r="2.2" fill="#a3e635" />
        <circle cx="18" cy="11.5" r="2.2" fill="#bef264" />
        <circle cx="11.5" cy="19.5" r="1.2" fill="#84cc16" />
        <circle cx="16.5" cy="19.5" r="1.2" fill="#84cc16" />
      </svg>
    );
  }
  if (spellId === 'morwen_hongo_gigante') {
    return (
      <svg viewBox="0 0 28 28" fill="none" className={className} aria-hidden="true">
        <path d="M9,16 L7,25 H21 L19,16 Z" fill="#d6d3d1" stroke="#1c1917" strokeWidth="1.6" strokeLinejoin="round" />
        <path d="M1,16 C1,2 27,2 27,16 Z" fill="#581c87" stroke="#facc15" strokeWidth="2" strokeLinejoin="round" />
        <circle cx="9" cy="10" r="2.4" fill="#a3e635" />
        <circle cx="19" cy="10" r="2.4" fill="#bef264" />
        <circle cx="14" cy="6.5" r="2" fill="#facc15" />
      </svg>
    );
  }
  if (spellId === 'hongo_revivir_ultimo') {
    return (
      <svg viewBox="0 0 28 28" fill="none" className={className} aria-hidden="true">
        <circle cx="14" cy="14" r="10" fill="#0e7490" stroke="#fde047" strokeWidth="2" />
        <circle cx="14" cy="12" r="4.5" fill="#ecfeff" stroke="#164e63" strokeWidth="1.2" />
        <path d="M14,22 V17 M11,19 L14,16 L17,19" stroke="#fde047" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" />
      </svg>
    );
  }
  if (spellId === 'hongo_sacrificio_vida') {
    return (
      <svg viewBox="0 0 28 28" fill="none" className={className} aria-hidden="true">
        <path d="M14,23.5 C14,23.5 4.5,17.2 4.5,10.8 C4.5,7.3 7.1,4.8 10.2,4.8 C12.1,4.8 13.4,5.9 14,7 C14.6,5.9 15.9,4.8 17.8,4.8 C20.9,4.8 23.5,7.3 23.5,10.8 C23.5,17.2 14,23.5 14,23.5 Z" fill="#6b21a8" stroke="#a3e635" strokeWidth="1.8" strokeLinejoin="round" />
        <path d="M14,10 V17 M10.5,13.5 H17.5" stroke="#bef264" strokeWidth="2.4" strokeLinecap="round" />
      </svg>
    );
  }
  if (spellId === 'morwen_zona_infestada') {
    return (
      <svg viewBox="0 0 28 28" fill="none" className={className} aria-hidden="true">
        <polygon points="14,3 26,14 14,25 2,14" fill="#3f6212" stroke="#a3e635" strokeWidth="2" strokeLinejoin="round" />
        <circle cx="10" cy="14" r="2.6" fill="#a855f7" />
        <circle cx="18" cy="13" r="2.4" fill="#bef264" />
        <circle cx="14" cy="19" r="2" fill="#4ade80" />
      </svg>
    );
  }
  if (spellId === 'morwen_transforma_hongo') {
    return (
      <svg viewBox="0 0 28 28" fill="none" className={className} aria-hidden="true">
        <path d="M9,16 L8,24 H20 L19,16 Z" fill="#e7e5e4" stroke="#1a2e05" strokeWidth="1.6" strokeLinejoin="round" />
        <path d="M3,16 C3,5 25,5 25,16 Z" fill="#7e22ce" stroke="#a3e635" strokeWidth="2" strokeLinejoin="round" />
        <circle cx="10" cy="11.5" r="2.2" fill="#a3e635" />
        <circle cx="18" cy="11.5" r="2.2" fill="#bef264" />
        <path d="M14,2 V6 M11,4 L14,6 L17,4" stroke="#4ade80" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" />
      </svg>
    );
  }
  if (spellId === 'hongo_estallar') {
    return (
      <svg viewBox="0 0 28 28" fill="none" className={className} aria-hidden="true">
        <polygon points="14,1 18,9 26,7 20,14 25,22 16,19 14,27 11,19 3,22 8,14 2,7 10,9" fill="#9333ea" stroke="#fef08a" strokeWidth="1.5" strokeLinejoin="round" />
        <circle cx="14" cy="14" r="4.8" fill="#a3e635" stroke="#1a2e05" strokeWidth="1.4" />
      </svg>
    );
  }
  if (spellId === 'hongo_devorar' || spellId === 'hongo_maldito_devorar') {
    return (
      <svg viewBox="0 0 28 28" fill="none" className={className} aria-hidden="true">
        <circle cx="14" cy="14" r="10" fill={spellId === 'hongo_maldito_devorar' ? '#881337' : '#3f6212'} stroke="#1a2e05" strokeWidth="1.8" />
        <path d="M7,12 L11,15 L14,11 L17,15 L21,12 L19,19 Q14,22 9,19 Z" fill="#fef9c3" stroke="#1a2e05" strokeWidth="1.2" strokeLinejoin="round" />
        <circle cx="10.5" cy="9" r="1.5" fill={spellId === 'hongo_maldito_devorar' ? '#fb7185' : '#c084fc'} />
        <circle cx="17.5" cy="9" r="1.5" fill={spellId === 'hongo_maldito_devorar' ? '#fb7185' : '#c084fc'} />
      </svg>
    );
  }
  if (spellId === 'hongo_maldito_impacto') {
    return (
      <svg viewBox="0 0 28 28" fill="none" className={className} aria-hidden="true">
        <polygon points="14,1 18,9 26,6 21,14 27,21 17,19 14,27 10,19 2,21 7,14 2,6 10,9" fill="#e11d48" stroke="#fef08a" strokeWidth="1.6" strokeLinejoin="round" />
        <circle cx="14" cy="14" r="5" fill="#fef08a" stroke="#7f1d1d" strokeWidth="1.3" />
      </svg>
    );
  }
  if (spellId === 'hongo_replantar') {
    return (
      <svg viewBox="0 0 28 28" fill="none" className={className} aria-hidden="true">
        <path d="M5,9 Q14,2 23,9 Q25,12 21,13 H7 Q3,12 5,9 Z" fill="#6b21a8" stroke="#2e1065" strokeWidth="1.4" />
        <path d="M11.5,18 L10.5,24 H17.5 L16.5,18 Z" fill="#e7e5e4" stroke={stroke} strokeWidth="1.3" />
        <path d="M6,19 C6,13 22,13 22,19 Z" fill="#a3e635" stroke="#1a2e05" strokeWidth="1.5" strokeLinejoin="round" />
      </svg>
    );
  }
  if (spellId === 'morwen_zarza') {
    return (
      <svg viewBox="0 0 28 28" fill="none" className={className} aria-hidden="true">
        <path d="M4,23 Q10,10 16,14 T24,5" stroke="#4d7c0f" strokeWidth="3.2" strokeLinecap="round" fill="none" />
        <polygon points="8,14 5,9 11,11" fill="#84cc16" stroke="#1a2e05" strokeWidth="1.1" />
        <polygon points="16,13 18,7 20,13" fill="#84cc16" stroke="#1a2e05" strokeWidth="1.1" />
        <polygon points="13,18 17,22 10,21" fill="#a3e635" stroke="#1a2e05" strokeWidth="1.1" />
      </svg>
    );
  }
  if (spellId === 'morwen_peste') {
    return (
      <svg viewBox="0 0 28 28" fill="none" className={className} aria-hidden="true">
        <circle cx="11" cy="14" r="6" fill="#4ade80" stroke="#14532d" strokeWidth="1.6" />
        <circle cx="18" cy="12" r="5" fill="#84cc16" stroke="#1a2e05" strokeWidth="1.5" />
        <circle cx="14" cy="19" r="5" fill="#7e22ce" stroke="#2e1065" strokeWidth="1.5" />
        <circle cx="12" cy="13" r="1.4" fill="#fef9c3" />
        <circle cx="17" cy="11" r="1.4" fill="#fef9c3" />
      </svg>
    );
  }
  if (spellId === 'morwen_cosecha') {
    return (
      <svg viewBox="0 0 28 28" fill="none" className={className} aria-hidden="true">
        <circle cx="14" cy="13" r="7.5" fill="#e7e5e4" stroke="#292524" strokeWidth="1.8" />
        <circle cx="11.2" cy="12.5" r="1.9" fill="#84cc16" />
        <circle cx="16.8" cy="12.5" r="1.9" fill="#84cc16" />
        <path d="M11,20 V23 M14,20 V23 M17,20 V23" stroke="#292524" strokeWidth="1.8" strokeLinecap="round" />
        <path d="M21,5 L24,2 M7,5 L4,2" stroke="#4ade80" strokeWidth="2" strokeLinecap="round" />
      </svg>
    );
  }
  if (spellId === 'morwen_lluvia_esporas') {
    return (
      <svg viewBox="0 0 28 28" fill="none" className={className} aria-hidden="true">
        <path d="M6,10 Q14,3 22,10 Q25,13 21,15 H7 Q3,13 6,10 Z" fill="#6b21a8" stroke="#2e1065" strokeWidth="1.6" />
        <circle cx="9" cy="19.5" r="2" fill="#a3e635" stroke="#1a2e05" strokeWidth="1" />
        <circle cx="15" cy="22.5" r="2.2" fill="#4ade80" stroke="#14532d" strokeWidth="1" />
        <circle cx="20" cy="18.5" r="1.8" fill="#bef264" stroke="#1a2e05" strokeWidth="1" />
      </svg>
    );
  }
  if (spellId === 'morwen_enredadera') {
    return (
      <svg viewBox="0 0 28 28" fill="none" className={className} aria-hidden="true">
        <path d="M24,14 H7" stroke="#4d7c0f" strokeWidth="3.6" strokeLinecap="round" />
        <polyline points="12,8 5,14 12,20" stroke="#1a2e05" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round" />
        <circle cx="19" cy="10" r="2" fill="#a855f7" />
        <circle cx="15" cy="18" r="2" fill="#84cc16" />
      </svg>
    );
  }
  if (spellId === 'morwen_estallido') {
    return (
      <svg viewBox="0 0 28 28" fill="none" className={className} aria-hidden="true">
        <polygon points="14,2 17,9 25,8 19,14 24,22 16,19 13,26 10,18 3,20 8,13 4,6 11,9" fill="#84cc16" stroke="#1a2e05" strokeWidth="1.6" strokeLinejoin="round" />
        <circle cx="14" cy="14" r="4.2" fill="#a855f7" stroke="#fef08a" strokeWidth="1.4" />
      </svg>
    );
  }
  if (spellId === 'morwen_coraza') {
    return (
      <svg viewBox="0 0 28 28" fill="none" className={className} aria-hidden="true">
        <path d="M14,3 L24,7 V15 C24,20 19,24 14,26 C9,24 4,20 4,15 V7 Z" fill="#3f6212" stroke="#1a2e05" strokeWidth="2" strokeLinejoin="round" />
        <path d="M8,16 Q14,8 20,16" stroke="#a3e635" strokeWidth="2.4" strokeLinecap="round" fill="none" />
        <circle cx="14" cy="17" r="2.6" fill="#e7e5e4" stroke="#292524" strokeWidth="1.2" />
      </svg>
    );
  }
  if (spellId === 'morwen_epidemia') {
    return (
      <svg viewBox="0 0 28 28" fill="none" className={className} aria-hidden="true">
        <circle cx="14" cy="14" r="9.5" fill="#1a2e05" stroke="#a3e635" strokeWidth="2" />
        <path d="M14,6 V22 M6,14 H22" stroke="#4ade80" strokeWidth="2.2" strokeLinecap="round" />
        <circle cx="14" cy="14" r="4" fill="#a855f7" stroke="#fef9c3" strokeWidth="1.4" />
        <circle cx="8" cy="8" r="1.8" fill="#bef264" />
        <circle cx="20" cy="8" r="1.8" fill="#bef264" />
        <circle cx="8" cy="20" r="1.8" fill="#bef264" />
        <circle cx="20" cy="20" r="1.8" fill="#bef264" />
      </svg>
    );
  }
  if (spellId === 'varek_invocar_tiburon') {
    return (
      <svg viewBox="0 0 28 28" fill="none" className={className} aria-hidden="true">
        <ellipse cx="14" cy="21" rx="10" ry="3.6" fill="#0e7490" stroke="#67e8f9" strokeWidth="1.5" />
        <path d="M7,20 C8,10 13,5 19,5 C16,10 17,15 21,20 Z" fill="#475569" stroke="#e0f2fe" strokeWidth="1.8" strokeLinejoin="round" />
        <path d="M11,14 L15,12" stroke="#bae6fd" strokeWidth="1.3" strokeLinecap="round" />
      </svg>
    );
  }
  if (spellId === 'tiburon_rastreo') {
    return (
      <svg viewBox="0 0 28 28" fill="none" className={className} aria-hidden="true">
        <circle cx="14" cy="14" r="9.5" stroke="#f87171" strokeWidth="2" strokeDasharray="3 2" />
        <path d="M8,18 C9,10 13,6 18,6 C15.5,11 16.5,14.5 20,18 Z" fill="#334155" stroke="#fecaca" strokeWidth="1.6" strokeLinejoin="round" />
        <path d="M14,2 V6 M14,22 V26 M2,14 H6 M22,14 H26" stroke="#fbbf24" strokeWidth="1.8" strokeLinecap="round" />
      </svg>
    );
  }
  if (spellId === 'tiburon_submarino') {
    return (
      <svg viewBox="0 0 28 28" fill="none" className={className} aria-hidden="true">
        <path d="M2,18 Q7,14 12,18 T22,18 T26,18" stroke="#38bdf8" strokeWidth="2.4" strokeLinecap="round" />
        <path d="M9,16 C11,9 15,6 19,6 C17,11 18,13 21,16 Z" fill="#475569" stroke="#e0f2fe" strokeWidth="1.7" strokeLinejoin="round" />
        <path d="M3,13 H8 M2,16 H6" stroke="#bae6fd" strokeWidth="1.6" strokeLinecap="round" />
      </svg>
    );
  }
  if (spellId === 'tiburon_mordisco') {
    return (
      <svg viewBox="0 0 28 28" fill="none" className={className} aria-hidden="true">
        <path d="M4,11 Q14,3 24,11" stroke="#38bdf8" strokeWidth="2.4" strokeLinecap="round" />
        <path d="M4,17 Q14,25 24,17" stroke="#38bdf8" strokeWidth="2.4" strokeLinecap="round" />
        <path d="M6,11 L9,15 L12,10 L14,15 L17,10 L19.5,15 L22,11" fill="#f8fafc" stroke="#0f172a" strokeWidth="1.2" strokeLinejoin="round" />
        <path d="M7,17 L10,13.5 L14,18 L18,13.5 L21,17" fill="#e2e8f0" stroke="#0f172a" strokeWidth="1.1" strokeLinejoin="round" />
      </svg>
    );
  }
  if (spellId === 'varek_ancla') {
    return (
      <svg viewBox="0 0 28 28" fill="none" className={className} aria-hidden="true">
        <circle cx="14" cy="6.5" r="3" stroke="#f59e0b" strokeWidth="2" />
        <line x1="14" y1="9.5" x2="14" y2="23" stroke="#fde68a" strokeWidth="2.8" strokeLinecap="round" />
        <line x1="8" y1="12.5" x2="20" y2="12.5" stroke="#d97706" strokeWidth="2.4" strokeLinecap="round" />
        <path d="M6,17 Q8,24 14,24 Q20,24 22,17" fill="none" stroke="#fde68a" strokeWidth="2.6" strokeLinecap="round" />
        <path d="M4,18 L6,15 L8.5,17.5 M24,18 L22,15 L19.5,17.5" stroke="#fef08a" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" />
      </svg>
    );
  }
  if (spellId === 'varek_arpon') {
    return (
      <svg viewBox="0 0 28 28" fill="none" className={className} aria-hidden="true">
        <line x1="4" y1="24" x2="20" y2="8" stroke="#d6b482" strokeWidth="2.6" strokeLinecap="round" />
        <polygon points="25,3 14,6 19,9 22,14" fill="#e0f2fe" stroke="#0c4a6e" strokeWidth="1.6" strokeLinejoin="round" />
        <circle cx="9" cy="19" r="3" fill="#22d3ee" stroke="#164e63" strokeWidth="1.2" />
      </svg>
    );
  }
  if (spellId === 'varek_invocar_tentaculo') {
    return (
      <svg viewBox="0 0 28 28" fill="none" className={className} aria-hidden="true">
        <ellipse cx="14" cy="23" rx="10" ry="3.2" fill="#3b0764" stroke="#22d3ee" strokeWidth="1.4" />
        <path d="M9,22 C7,12 12,4 20,4 C24,4 24,10 19,11 C15,12 14,17 17,22 Z" fill="#7e22ce" stroke="#e0f2fe" strokeWidth="1.6" strokeLinejoin="round" />
        <circle cx="13" cy="14" r="1.6" fill="#a5f3fc" />
        <circle cx="16" cy="9" r="1.4" fill="#a5f3fc" />
      </svg>
    );
  }
  if (spellId === 'tentaculo_tinta') {
    return (
      <svg viewBox="0 0 28 28" fill="none" className={className} aria-hidden="true">
        <circle cx="14" cy="14" r="8" fill="#1e1b4b" stroke="#c084fc" strokeWidth="1.8" />
        <circle cx="6" cy="9" r="2.6" fill="#3b0764" stroke="#67e8f9" strokeWidth="1.2" />
        <circle cx="22" cy="8" r="2.2" fill="#0f172a" stroke="#a855f7" strokeWidth="1.2" />
        <circle cx="21" cy="21" r="2.8" fill="#1e1b4b" stroke="#67e8f9" strokeWidth="1.2" />
        <circle cx="7" cy="20" r="2" fill="#3b0764" />
      </svg>
    );
  }
  if (spellId === 'tentaculo_azote') {
    return (
      <svg viewBox="0 0 28 28" fill="none" className={className} aria-hidden="true">
        <path d="M4,22 Q10,6 24,6 Q17,12 18,18" stroke="#a855f7" strokeWidth="4" strokeLinecap="round" fill="none" />
        <path d="M4,22 Q10,6 24,6" stroke="#67e8f9" strokeWidth="1.6" strokeLinecap="round" strokeDasharray="3 3" fill="none" />
      </svg>
    );
  }
  if (spellId === 'varek_invocar_barco') {
    return (
      <svg viewBox="0 0 28 28" fill="none" className={className} aria-hidden="true">
        <line x1="13" y1="4" x2="13" y2="18" stroke="#fde68a" strokeWidth="2.2" strokeLinecap="round" />
        <path d="M13,5 Q22,10 20,16 L8,16 Q9,10 13,5 Z" fill="#0d9488" stroke="#e0f2fe" strokeWidth="1.5" strokeLinejoin="round" />
        <path d="M3,18 L25,18 L21,24 L7,24 Z" fill="#b45309" stroke="#292524" strokeWidth="1.6" strokeLinejoin="round" />
      </svg>
    );
  }
  if (spellId === 'barco_atraccion') {
    return (
      <svg viewBox="0 0 28 28" fill="none" className={className} aria-hidden="true">
        <path d="M23,6 C17,6 17,22 10,22 H5" stroke="#d6b482" strokeWidth="2.8" strokeLinecap="round" fill="none" />
        <polygon points="3,22 9,17 9,27" fill="#fbbf24" stroke="#451a03" strokeWidth="1.3" strokeLinejoin="round" />
        <circle cx="22" cy="6" r="3.5" fill="#0d9488" stroke="#fef08a" strokeWidth="1.4" />
      </svg>
    );
  }
  if (spellId === 'barco_canonazo') {
    return (
      <svg viewBox="0 0 28 28" fill="none" className={className} aria-hidden="true">
        <circle cx="11" cy="17" r="6.5" fill="#334155" stroke="#fde68a" strokeWidth="1.7" />
        <path d="M17,11 L24,5 M19,15 L26,12 M13,9 L17,3" stroke="#f97316" strokeWidth="2.2" strokeLinecap="round" />
      </svg>
    );
  }
  if (spellId === 'barco_bala_gigante') {
    return (
      <svg viewBox="0 0 28 28" fill="none" className={className} aria-hidden="true">
        <circle cx="14" cy="14" r="10.5" fill="#991b1b" stroke="#fde047" strokeWidth="2" />
        <circle cx="14" cy="14" r="6.8" fill="#1c1917" stroke="#f97316" strokeWidth="1.6" />
        <path d="M14,2 L16,7 L21,4 M24,14 L20,16 M14,26 L12,21" stroke="#fef08a" strokeWidth="1.8" strokeLinecap="round" />
      </svg>
    );
  }
  if (spellId === 'varek_cruce_mareal') {
    return (
      <svg viewBox="0 0 28 28" fill="none" className={className} aria-hidden="true">
        <path d="M14,2 L17,11 L26,14 L17,17 L14,26 L11,17 L2,14 L11,11 Z" fill="#06b6d4" stroke="#e0f2fe" strokeWidth="1.7" strokeLinejoin="round" />
        <circle cx="14" cy="14" r="3.5" fill="#fef08a" />
      </svg>
    );
  }
  if (spellId === 'varek_coraza_laton') {
    return (
      <svg viewBox="0 0 28 28" fill="none" className={className} aria-hidden="true">
        <circle cx="14" cy="14" r="10.5" fill="#b45309" stroke="#292524" strokeWidth="2" />
        <circle cx="14" cy="14" r="6.8" fill="#0e7490" stroke="#fde68a" strokeWidth="1.8" />
        <path d="M14,8 V20 M8,14 H20" stroke="#a5f3fc" strokeWidth="1.8" strokeLinecap="round" />
      </svg>
    );
  }
  if (spellId === 'varek_cadena_ancla') {
    return (
      <svg viewBox="0 0 28 28" fill="none" className={className} aria-hidden="true">
        <ellipse cx="9" cy="19" rx="5.5" ry="3.5" transform="rotate(-45 9 19)" stroke="#fde68a" strokeWidth="2.8" />
        <ellipse cx="14" cy="14" rx="5.5" ry="3.5" transform="rotate(-45 14 14)" stroke="#22d3ee" strokeWidth="2.8" />
        <ellipse cx="19" cy="9" rx="5.5" ry="3.5" transform="rotate(-45 19 9)" stroke="#fde68a" strokeWidth="2.8" />
      </svg>
    );
  }
  if (spellId === 'varek_traslacion') {
    return (
      <svg viewBox="0 0 28 28" fill="none" className={className} aria-hidden="true">
        <path d="M4,23 Q10,8 22,6" stroke="#67e8f9" strokeWidth="2.6" strokeLinecap="round" strokeDasharray="3 2" />
        <polygon points="26,5 17,2 20,7 19,12" fill="#fde047" stroke="#78350f" strokeWidth="1.2" strokeLinejoin="round" />
        <circle cx="5" cy="22" r="3" fill="#0d9488" stroke="#fef08a" strokeWidth="1.3" />
      </svg>
    );
  }
  if (spellId === 'varek_torrente_abismal') {
    return (
      <svg viewBox="0 0 28 28" fill="none" className={className} aria-hidden="true">
        <circle cx="14" cy="14" r="11" fill="#042f2e" stroke="#22d3ee" strokeWidth="2" />
        <path d="M14,4 A10,10 0 0,1 24,14 A6,6 0 0,1 14,20 A4,4 0 0,1 10,14" fill="none" stroke="#67e8f9" strokeWidth="2.5" strokeLinecap="round" />
        <circle cx="14" cy="14" r="2.8" fill="#fde047" />
      </svg>
    );
  }
  // Rax new spells
  if (spellId === 'bomba_sismica' || spellId === 'bomba_hidrica') {
    const isWater = spellId === 'bomba_hidrica';
    return (
      <svg viewBox="0 0 28 28" fill="none" className={className} aria-hidden="true">
        <circle cx="14" cy="15.5" r="8.5" fill={isWater ? '#0284c7' : '#92400e'} stroke="#1c1917" strokeWidth="2" />
        <path d="M14,7 Q16,3 20,4" stroke={isWater ? '#7dd3fc' : '#f59e0b'} strokeWidth="2.2" strokeLinecap="round" />
        <circle cx="20.5" cy="4.2" r="2.1" fill={isWater ? '#e0f2fe' : '#fde047'} />
        <circle cx="11" cy="13" r="2.2" fill="#fff" fillOpacity="0.35" />
      </svg>
    );
  }
  if (spellId === 'imantacion_polvora') {
    return (
      <svg viewBox="0 0 28 28" fill="none" className={className} aria-hidden="true">
        <path d="M7,6 V16 A7,7 0 0,0 21,16 V6" stroke="#38bdf8" strokeWidth="3.5" strokeLinecap="round" />
        <rect x="4.5" y="4" width="5" height="4" rx="1" fill="#ef4444" stroke="#1c1917" strokeWidth="1" />
        <rect x="18.5" y="4" width="5" height="4" rx="1" fill="#e2e8f0" stroke="#1c1917" strokeWidth="1" />
      </svg>
    );
  }
  if (spellId === 'metralla_humo') {
    return (
      <svg viewBox="0 0 28 28" fill="none" className={className} aria-hidden="true">
        <polygon points="14,3 17,10 25,9 19,14 23,22 14,18 6,23 9,14 3,9 11,10" fill="#ea580c" stroke="#1c1917" strokeWidth="1.6" strokeLinejoin="round" />
        <circle cx="14" cy="13.5" r="3" fill="#fef08a" />
      </svg>
    );
  }
  // Shield + optional fury/heal icons (shared visual family across heroes)
  if (
    spellId === 'coraza_hollin' ||
    spellId === 'estasis_crono' ||
    spellId === 'aullido_manada' ||
    spellId === 'grito_esparta' ||
    spellId === 'infusion_arcana' ||
    spellId === 'velo_escarlata' ||
    spellId === 'ginga_esquiva' ||
    spellId === 'escudo_prisma' ||
    spellId === 'respiro_viento'
  ) {
    const isHeal = spellId === 'estasis_crono' || spellId === 'infusion_arcana' || spellId === 'ginga_esquiva' || spellId === 'respiro_viento';
    const isFury = spellId === 'aullido_manada' || spellId === 'grito_esparta' || spellId === 'velo_escarlata';
    const shieldColor = spellId === 'coraza_hollin' ? '#57534e' : spellId === 'escudo_prisma' ? '#0891b2' : isFury ? '#b91c1c' : '#0284c7';
    return (
      <svg viewBox="0 0 28 28" fill="none" className={className} aria-hidden="true">
        <path d="M14,3 L24,7 V15 C24,20.5 19.2,24.2 14,26 C8.8,24.2 4,20.5 4,15 V7 Z" fill={shieldColor} stroke="#fef08a" strokeWidth="1.8" strokeLinejoin="round" />
        {isHeal && <path d="M14,10 V19 M9.5,14.5 H18.5" stroke="#bbf7d0" strokeWidth="2.6" strokeLinecap="round" />}
        {isFury && <path d="M14,8 L18,16 H14 L15,21 L10,13 H14 Z" fill="#fde047" />}
        {!isHeal && !isFury && <circle cx="14" cy="14" r="4" fill="#e0f2fe" fillOpacity="0.85" />}
      </svg>
    );
  }
  // Teleport / Dash / Swap icons
  if (
    spellId === 'espejismo_temporal' ||
    spellId === 'salto_cazador' ||
    spellId === 'paso_viento_orin' ||
    spellId === 'paso_sombra'
  ) {
    return (
      <svg viewBox="0 0 28 28" fill="none" className={className} aria-hidden="true">
        <circle cx="14" cy="14" r="9.5" fill="#312e81" stroke="#38bdf8" strokeWidth="2" strokeDasharray="4 2" />
        <path d="M8,14 H20 M15,9 L20,14 L15,19" stroke="#e0f2fe" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" />
      </svg>
    );
  }
  // Lira new spells
  if (spellId === 'fisura_astral' || spellId === 'paradoja_wakfu') {
    return (
      <svg viewBox="0 0 28 28" fill="none" className={className} aria-hidden="true">
        <ellipse cx="14" cy="14" rx="10" ry="6" transform="rotate(-25 14 14)" fill="#5b21b6" stroke="#38bdf8" strokeWidth="2" />
        <circle cx="14" cy="14" r="3.2" fill="#fef08a" />
      </svg>
    );
  }
  if (spellId === 'reloj_arena') {
    return (
      <svg viewBox="0 0 28 28" fill="none" className={className} aria-hidden="true">
        <path d="M7,5 H21 L15,14 L21,23 H7 L13,14 Z" fill="#ca8a04" stroke="#1c1917" strokeWidth="1.8" strokeLinejoin="round" />
        <line x1="6" y1="5" x2="22" y2="5" stroke="#fef08a" strokeWidth="2.4" strokeLinecap="round" />
        <line x1="6" y1="23" x2="22" y2="23" stroke="#fef08a" strokeWidth="2.4" strokeLinecap="round" />
      </svg>
    );
  }
  // Torin & Kairo lifesteal / blood / bite / pact icons
  if (spellId === 'mordida_vampirica' || spellId === 'chapa_vampirica' || spellId === 'estocada_carmesi' || spellId === 'pacto_ritmo') {
    return (
      <svg viewBox="0 0 28 28" fill="none" className={className} aria-hidden="true">
        <path d="M14,3 C14,3 22,12 22,17 A8,8 0 0,1 6,17 C6,12 14,3 14,3 Z" fill="#dc2626" stroke="#fecaca" strokeWidth="1.6" />
        <path d="M10,16 L13,19 L18,13" stroke="#fef08a" strokeWidth="2.1" strokeLinecap="round" strokeLinejoin="round" />
      </svg>
    );
  }
  if (spellId === 'trampa_cazador' || spellId === 'lluvia_lanzas' || spellId === 'jabalina_bronce') {
    return (
      <svg viewBox="0 0 28 28" fill="none" className={className} aria-hidden="true">
        <line x1="5" y1="23" x2="22" y2="6" stroke="#d6d3d1" strokeWidth="3" strokeLinecap="round" />
        <polygon points="24,4 16,6 22,12" fill="#f59e0b" stroke="#1c1917" strokeWidth="1.2" />
      </svg>
    );
  }
  // Leonidas new spells
  if (spellId === 'muro_espartano' || spellId === 'carga_falange' || spellId === 'rompe_escudos') {
    return (
      <svg viewBox="0 0 28 28" fill="none" className={className} aria-hidden="true">
        <rect x="4" y="8" width="20" height="12" rx="2" fill="#991b1b" stroke="#f59e0b" strokeWidth="2" />
        <line x1="10" y1="8" x2="10" y2="20" stroke="#fde047" strokeWidth="1.5" />
        <line x1="18" y1="8" x2="18" y2="20" stroke="#fde047" strokeWidth="1.5" />
        <path d="M12,11 L16,14 L12,17" stroke="#fef08a" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
      </svg>
    );
  }
  // Orin & Nyx elemental spells
  if (spellId === 'rayo_ignea' || spellId === 'erupcion_ceniza') {
    return (
      <svg viewBox="0 0 28 28" fill="none" className={className} aria-hidden="true">
        <path d="M14,3 C18,9 23,12 22,18 A8,8 0 0,1 6,18 C5,12 10,9 14,3 Z" fill="#ea580c" stroke="#fef08a" strokeWidth="1.6" />
        <circle cx="14" cy="18" r="3.4" fill="#fde047" />
      </svg>
    );
  }
  if (spellId === 'ventisca_glacial' || spellId === 'oleada_alquimica') {
    return (
      <svg viewBox="0 0 28 28" fill="none" className={className} aria-hidden="true">
        <path d="M14,3 V25 M3,14 H25 M6,6 L22,22 M22,6 L6,22" stroke="#38bdf8" strokeWidth="2.4" strokeLinecap="round" />
        <circle cx="14" cy="14" r="3.5" fill="#e0f2fe" stroke="#0284c7" strokeWidth="1.4" />
      </svg>
    );
  }
  if (spellId === 'terremoto_runico' || spellId === 'temblor_mineral') {
    return (
      <svg viewBox="0 0 28 28" fill="none" className={className} aria-hidden="true">
        <polygon points="4,22 10,8 15,15 20,6 24,22" fill="#92400e" stroke="#fde047" strokeWidth="1.6" strokeLinejoin="round" />
        <path d="M2,22 H26" stroke="#451a03" strokeWidth="2.5" strokeLinecap="round" />
      </svg>
    );
  }
  if (spellId === 'remolino_etereo' || spellId === 'rafaga_circular' || spellId === 'danza_tempestad') {
    return (
      <svg viewBox="0 0 28 28" fill="none" className={className} aria-hidden="true">
        <path d="M5,10 C9,5 21,5 22,12 C23,18 11,22 7,17" stroke="#2dd4bf" strokeWidth="2.6" strokeLinecap="round" fill="none" />
        <path d="M8,14 C10,10 18,10 18,15 C18,18 12,19 10,16" stroke="#e0f2fe" strokeWidth="2" strokeLinecap="round" fill="none" />
      </svg>
    );
  }
  // Akane kunai/needle
  if (spellId === 'lluvia_kunais' || spellId === 'dardo_venenoso_akane') {
    const isPoison = spellId === 'dardo_venenoso_akane';
    return (
      <svg viewBox="0 0 28 28" fill="none" className={className} aria-hidden="true">
        <polygon points="24,4 11,13 15,17" fill={isPoison ? '#84cc16' : '#e2e8f0'} stroke="#1c1917" strokeWidth="1.5" strokeLinejoin="round" />
        <line x1="6" y1="22" x2="12" y2="16" stroke="#991b1b" strokeWidth="2.6" strokeLinecap="round" />
        <circle cx="5" cy="23" r="2.2" fill={isPoison ? '#a855f7' : '#ef4444'} />
      </svg>
    );
  }
  // Kairo & Zephir acrobatic kicks
  if (spellId === 'headspin_carmesi' || spellId === 'armada_dupla' || spellId === 'patada_ciclonica' || spellId === 'asalto_acrobatico') {
    const isWind = spellId === 'patada_ciclonica' || spellId === 'asalto_acrobatico';
    return (
      <svg viewBox="0 0 28 28" fill="none" className={className} aria-hidden="true">
        <circle cx="14" cy="14" r="9.5" stroke={isWind ? '#14b8a6' : '#e11d48'} strokeWidth="2.4" strokeDasharray="5 3" fill="none" />
        <path d="M9,18 L19,8 M14,8 H19 V13" stroke={isWind ? '#99f6e4' : '#fde047'} strokeWidth="2.3" strokeLinecap="round" strokeLinejoin="round" />
      </svg>
    );
  }
  return (
    <svg viewBox="0 0 28 28" fill="none" className={className} aria-hidden="true">
      <polygon points="14,3 23,14 14,25 5,14" fill={fill} stroke={stroke} strokeWidth="2" strokeLinejoin="round" />
      <circle cx="14" cy="14" r="3.5" fill="#fff7e6" />
    </svg>
  );
};
