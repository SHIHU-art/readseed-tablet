import type { ReactNode } from 'react';
import type { SceneBackdrop, SceneVisualSpec } from '../types/models';

interface StorySceneArtProps {
  spec?: SceneVisualSpec;
  title?: string;
  className?: string;
}

const BACKDROP_PALETTES: Record<
  SceneBackdrop,
  { skyTop: string; skyBottom: string; hillFar: string; hillNear: string; isDark?: boolean }
> = {
  morning_meadow: { skyTop: '#B5E6FA', skyBottom: '#F2F9E4', hillFar: '#A3D695', hillNear: '#77BC6C' },
  bamboo_forest: { skyTop: '#C1E8E2', skyBottom: '#EBF7E5', hillFar: '#7BB87D', hillNear: '#51965C' },
  outer_space: { skyTop: '#0F1738', skyBottom: '#2B3D78', hillFar: '#3B4D80', hillNear: '#586999', isDark: true },
  ocean_deep: { skyTop: '#60C5E8', skyBottom: '#1F6CA0', hillFar: '#1E6091', hillNear: '#164B75', isDark: true },
  sunny_park: { skyTop: '#9CD9FA', skyBottom: '#E8F7E3', hillFar: '#92CE7A', hillNear: '#6FB35C' },
  rainy_window: { skyTop: '#8FAAC0', skyBottom: '#D6E4EC', hillFar: '#7E98A8', hillNear: '#627E8E' },
  starry_night: { skyTop: '#141E42', skyBottom: '#2E457A', hillFar: '#24355E', hillNear: '#1B2A4A', isDark: true },
  desert_dunes: { skyTop: '#F8CE8B', skyBottom: '#FDEAC2', hillFar: '#E6AE62', hillNear: '#D49245' },
  snowy_yard: { skyTop: '#B8D9F2', skyBottom: '#EFF7FC', hillFar: '#D8EBF7', hillNear: '#F5FAFD' },
  mountain_valley: { skyTop: '#BFDDE3', skyBottom: '#ECF5EF', hillFar: '#7CA39C', hillNear: '#5B8B77' },
  cozy_room: { skyTop: '#F9E7C9', skyBottom: '#F2D2A2', hillFar: '#E3BE8E', hillNear: '#C99B68' },
  sunset_hills: { skyTop: '#E89B7C', skyBottom: '#FCE2AE', hillFar: '#92A875', hillNear: '#698A5C' },
  school_campus: { skyTop: '#A8DCFA', skyBottom: '#EEF7E6', hillFar: '#A1D18D', hillNear: '#75B466' },
  ancient_street: { skyTop: '#242F52', skyBottom: '#5E4B68', hillFar: '#3C364D', hillNear: '#2B283A', isDark: true },
  volcano_island: { skyTop: '#8FC8DF', skyBottom: '#F6E1BC', hillFar: '#6C8F7C', hillNear: '#478EB0' },
  forest_lake: { skyTop: '#2D4B66', skyBottom: '#7BB0A8', hillFar: '#3E6E64', hillNear: '#2E7D96', isDark: true },
};

function renderBackdropExtras(backdrop: SceneBackdrop): ReactNode {
  switch (backdrop) {
    case 'outer_space':
      return (
        <>
          <circle cx="110" cy="90" r="3" fill="#FFF7CC" />
          <circle cx="230" cy="65" r="4" fill="#FDE68A" />
          <circle cx="490" cy="75" r="3.5" fill="#FFF7CC" />
          <circle cx="670" cy="110" r="4" fill="#FDE68A" />
          <circle cx="720" cy="240" r="3" fill="#FFF" />
          <circle cx="150" cy="260" r="2.5" fill="#FFF" />
          <ellipse cx="400" cy="595" rx="440" ry="120" fill="#B8C5DB" />
          <ellipse cx="260" cy="545" rx="45" ry="14" fill="#98A6BF" />
          <ellipse cx="560" cy="560" rx="60" ry="18" fill="#98A6BF" />
        </>
      );
    case 'ocean_deep':
      return (
        <>
          <path d="M0 130 Q200 100 400 130 T800 120 L800 600 L0 600 Z" fill="#2A84B8" opacity="0.5" />
          <circle cx="130" cy="220" r="10" fill="#BFEFFF" opacity="0.45" />
          <circle cx="155" cy="185" r="6" fill="#BFEFFF" opacity="0.55" />
          <circle cx="670" cy="200" r="12" fill="#BFEFFF" opacity="0.4" />
          <path d="M0 515 Q260 470 520 515 T800 495 L800 600 L0 600 Z" fill="#E8CFA0" />
        </>
      );
    case 'cozy_room':
      return (
        <>
          <rect x="0" y="420" width="800" height="180" fill="#CFA172" />
          <line x1="0" y1="420" x2="800" y2="420" stroke="#B07F50" strokeWidth="5" />
          <rect x="65" y="75" width="185" height="175" rx="14" fill="#CBE7F8" stroke="#9D7248" strokeWidth="10" />
          <line x1="157" y1="75" x2="157" y2="250" stroke="#9D7248" strokeWidth="6" />
          <line x1="65" y1="162" x2="250" y2="162" stroke="#9D7248" strokeWidth="6" />
          <circle cx="660" cy="110" r="52" fill="#FFF3C4" opacity="0.45" />
        </>
      );
    case 'rainy_window':
      return (
        <>
          <g stroke="#EBF6FC" strokeWidth="3.5" strokeLinecap="round" opacity="0.72">
            <line x1="110" y1="45" x2="90" y2="120" />
            <line x1="250" y1="75" x2="230" y2="150" />
            <line x1="410" y1="40" x2="390" y2="115" />
            <line x1="560" y1="80" x2="540" y2="155" />
            <line x1="690" y1="50" x2="670" y2="125" />
          </g>
          <path d="M0 430 Q260 390 540 435 T800 415 L800 600 L0 600 Z" fill="#6D8D83" />
        </>
      );
    case 'ancient_street':
      return (
        <>
          <rect x="40" y="260" width="170" height="250" fill="#463E57" />
          <polygon points="20,265 125,210 230,265" fill="#2A2438" />
          <rect x="590" y="250" width="175" height="260" fill="#463E57" />
          <polygon points="570,255 678,200 785,255" fill="#2A2438" />
          <rect x="0" y="495" width="800" height="105" fill="#3B354B" />
          <line x1="0" y1="175" x2="800" y2="175" stroke="#221D2E" strokeWidth="3" />
        </>
      );
    case 'desert_dunes':
      return (
        <>
          <circle cx="650" cy="115" r="56" fill="#FFE285" />
          <path d="M0 395 Q220 305 460 395 T800 365 L800 600 L0 600 Z" fill="#E9B266" />
          <path d="M0 475 Q280 410 560 475 T800 455 L800 600 L0 600 Z" fill="#D99848" />
        </>
      );
    case 'snowy_yard':
      return (
        <>
          <path d="M0 400 Q240 350 520 405 T800 385 L800 600 L0 600 Z" fill="#E3F1FA" />
          <path d="M0 475 Q280 435 580 475 T800 460 L800 600 L0 600 Z" fill="#F8FCFF" />
          {[100, 210, 340, 480, 620, 730].map((cx, i) => (
            <circle key={cx} cx={cx} cy={70 + (i % 3) * 55} r={5 + (i % 2) * 2} fill="#FFFFFF" opacity="0.88" />
          ))}
        </>
      );
    case 'starry_night':
      return (
        <>
          {[95, 195, 310, 455, 580, 710].map((cx, i) => (
            <circle key={cx} cx={cx} cy={68 + (i % 3) * 42} r={3.5 + (i % 2) * 2} fill="#FEF08A" />
          ))}
          <path d="M0 435 Q220 355 460 430 T800 405 L800 600 L0 600 Z" fill="#23365E" />
          <path d="M0 495 Q280 455 560 495 T800 480 L800 600 L0 600 Z" fill="#182747" />
        </>
      );
    case 'bamboo_forest':
      return (
        <>
          <path d="M0 420 Q240 365 500 420 T800 400 L800 600 L0 600 Z" fill="#7FC27E" />
          {[75, 130, 670, 730].map((x) => (
            <g key={x}>
              <rect x={x - 8} y="40" width="16" height="520" rx="6" fill="#468C57" />
              <ellipse cx={x + 22} cy="160" rx="26" ry="8" fill="#6BB875" />
              <ellipse cx={x - 20} cy="240" rx="24" ry="8" fill="#57A363" />
            </g>
          ))}
        </>
      );
    case 'mountain_valley':
    case 'volcano_island':
      return (
        <>
          <path d="M0 390 L185 185 L360 350 L545 160 L740 340 L800 285 L800 600 L0 600 Z" fill="#7EA39C" />
          <path d="M0 455 Q260 415 540 455 T800 440 L800 600 L0 600 Z" fill="#55A5C9" />
        </>
      );
    case 'forest_lake':
      return (
        <>
          <path d="M0 365 Q240 315 500 365 T800 345 L800 600 L0 600 Z" fill="#3D7266" />
          <ellipse cx="400" cy="515" rx="370" ry="95" fill="#4FA3BF" />
          <path d="M180 510 Q310 495 440 512" stroke="#C0EEF9" strokeWidth="4" fill="none" opacity="0.65" />
        </>
      );
    default:
      return (
        <>
          <circle cx="670" cy="105" r="52" fill="#FFE07A" />
          <circle cx="670" cy="105" r="76" fill="#FFE07A" opacity="0.25" />
          <g opacity="0.88" fill="#FFFFFF">
            <circle cx="145" cy="95" r="24" />
            <circle cx="172" cy="88" r="30" />
            <circle cx="204" cy="96" r="22" />
          </g>
          <path d="M0 410 Q240 340 490 405 T800 385 L800 600 L0 600 Z" fill={BACKDROP_PALETTES[backdrop].hillFar} />
          <path d="M0 480 Q280 435 560 480 T800 465 L800 600 L0 600 Z" fill={BACKDROP_PALETTES[backdrop].hillNear} />
        </>
      );
  }
}

function renderSubject(subject: string, slotIndex: number): ReactNode {
  const positions = [
    { x: 400, y: 365, scale: 1.15 },
    { x: 215, y: 380, scale: 0.92 },
    { x: 585, y: 375, scale: 0.92 },
    { x: 400, y: 205, scale: 0.85 },
  ];
  const pos = positions[slotIndex % positions.length];

  const wrap = (inner: ReactNode, customX = pos.x, customY = pos.y, customScale = pos.scale) => (
    <g key={`${subject}_${slotIndex}`} transform={`translate(${customX}, ${customY}) scale(${customScale})`}>
      {inner}
    </g>
  );

  switch (subject) {
    case 'panda':
      return wrap(
        <>
          <ellipse cx="0" cy="40" rx="46" ry="42" fill="#FFFDF8" stroke="#1E293B" strokeWidth="4" />
          <circle cx="-30" cy="-42" r="15" fill="#1E293B" />
          <circle cx="30" cy="-42" r="15" fill="#1E293B" />
          <ellipse cx="0" cy="-16" rx="44" ry="36" fill="#FFFDF8" stroke="#1E293B" strokeWidth="4" />
          <ellipse cx="-16" cy="-16" rx="12" ry="15" fill="#1E293B" />
          <ellipse cx="16" cy="-16" rx="12" ry="15" fill="#1E293B" />
          <circle cx="-14" cy="-18" r="4" fill="#FFF" />
          <circle cx="14" cy="-18" r="4" fill="#FFF" />
          <ellipse cx="0" cy="-6" rx="7" ry="4.5" fill="#1E293B" />
        </>
      );
    case 'mars_rover':
      return wrap(
        <>
          <rect x="-54" y="-8" width="108" height="38" rx="10" fill="#E2E8F0" stroke="#475569" strokeWidth="4" />
          <rect x="-92" y="-2" width="42" height="14" rx="3" fill="#2563EB" stroke="#93C5FD" strokeWidth="2" />
          <rect x="50" y="-2" width="42" height="14" rx="3" fill="#2563EB" stroke="#93C5FD" strokeWidth="2" />
          <line x1="-18" y1="-8" x2="-18" y2="-56" stroke="#64748B" strokeWidth="7" />
          <rect x="-36" y="-72" width="38" height="22" rx="6" fill="#F8FAFC" stroke="#475569" strokeWidth="3" />
          <circle cx="-22" cy="-61" r="6" fill="#38BDF8" />
          <circle cx="-42" cy="46" r="16" fill="#334155" />
          <circle cx="0" cy="46" r="16" fill="#334155" />
          <circle cx="42" cy="46" r="16" fill="#334155" />
        </>
      );
    case 'smart_bus':
      return wrap(
        <>
          <rect x="-92" y="-32" width="184" height="82" rx="22" fill="#38BDF8" stroke="#0369A1" strokeWidth="4" />
          <rect x="-76" y="-18" width="152" height="36" rx="10" fill="#E0F2FE" />
          <rect x="-18" y="-48" width="36" height="16" rx="6" fill="#0F172A" />
          <circle cx="0" cy="-40" r="5" fill="#22C55E" />
          <circle cx="-54" cy="54" r="20" fill="#1E293B" />
          <circle cx="54" cy="54" r="20" fill="#1E293B" />
        </>
      );
    case 'space_station':
      return wrap(
        <>
          <rect x="-110" y="-44" width="54" height="88" rx="6" fill="#1D4ED8" stroke="#93C5FD" strokeWidth="3" />
          <rect x="56" y="-44" width="54" height="88" rx="6" fill="#1D4ED8" stroke="#93C5FD" strokeWidth="3" />
          <line x1="-56" y1="0" x2="56" y2="0" stroke="#CBD5E1" strokeWidth="10" />
          <rect x="-28" y="-22" width="56" height="44" rx="12" fill="#F8FAFC" stroke="#64748B" strokeWidth="4" />
          <circle cx="0" cy="0" r="11" fill="#38BDF8" />
        </>,
        pos.x,
        240,
        pos.scale
      );
    case 'drone':
      return wrap(
        <>
          <line x1="-72" y1="-16" x2="72" y2="-16" stroke="#334155" strokeWidth="8" strokeLinecap="round" />
          <ellipse cx="-68" cy="-24" rx="26" ry="5" fill="#94A3B8" />
          <ellipse cx="68" cy="-24" rx="26" ry="5" fill="#94A3B8" />
          <rect x="-34" y="-24" width="68" height="24" rx="10" fill="#FFFFFF" stroke="#475569" strokeWidth="3" />
          <rect x="-24" y="4" width="48" height="38" rx="6" fill="#F97316" stroke="#C2410C" strokeWidth="3" />
        </>,
        pos.x,
        225,
        pos.scale
      );
    case 'webb_telescope':
      return wrap(
        <>
          <polygon points="-95,38 0,68 95,38 68,14 -68,14" fill="#CBD5E1" stroke="#64748B" strokeWidth="3" />
          <polygon points="0,-64 46,-38 46,12 0,36 -46,12 -46,-38" fill="#FACC15" stroke="#B45309" strokeWidth="4" />
          <polygon points="0,-38 22,-24 22,0 0,12 -22,0 -22,-24" fill="#FDE047" stroke="#B45309" strokeWidth="2" />
        </>,
        pos.x,
        255,
        pos.scale
      );
    case 'ai_city':
      return wrap(
        <>
          <rect x="-86" y="-44" width="52" height="128" rx="10" fill="#60A5FA" stroke="#1D4ED8" strokeWidth="3" />
          <rect x="-24" y="-82" width="58" height="166" rx="12" fill="#34D399" stroke="#047857" strokeWidth="3" />
          <rect x="44" y="-26" width="48" height="110" rx="10" fill="#93C5FD" stroke="#2563EB" strokeWidth="3" />
          <rect x="-12" y="-56" width="34" height="14" rx="4" fill="#DCFCE7" />
          <rect x="-12" y="-22" width="34" height="14" rx="4" fill="#DCFCE7" />
          <rect x="-12" y="14" width="34" height="14" rx="4" fill="#DCFCE7" />
        </>
      );
    case 'ai_buddy':
      return wrap(
        <>
          <circle cx="0" cy="0" r="46" fill="#38BDF8" opacity="0.28" />
          <circle cx="0" cy="0" r="32" fill="#E0F2FE" stroke="#0284C7" strokeWidth="4" />
          <circle cx="-11" cy="-4" r="5" fill="#0284C7" />
          <circle cx="11" cy="-4" r="5" fill="#0284C7" />
          <path d="M-10 10 Q0 18 10 10" stroke="#0284C7" strokeWidth="3" fill="none" />
        </>
      );
    case 'pixel_cabin':
      return wrap(
        <>
          <rect x="-64" y="-12" width="128" height="92" fill="#B47B46" stroke="#6B4423" strokeWidth="5" />
          <polygon points="-78,-12 0,-74 78,-12" fill="#7C4A22" stroke="#4A2B12" strokeWidth="5" />
          <rect x="-18" y="24" width="36" height="56" fill="#6B4423" />
          <rect x="28" y="12" width="24" height="24" fill="#BAE6FD" stroke="#4A2B12" strokeWidth="3" />
          <rect x="-50" y="12" width="24" height="24" fill="#FDE047" stroke="#4A2B12" strokeWidth="3" />
        </>
      );
    case 'pixel_diamond':
      return wrap(
        <>
          <polygon points="0,-54 46,-12 34,42 -34,42 -46,-12" fill="#38BDF8" stroke="#0369A1" strokeWidth="5" />
          <polygon points="0,-54 22,-12 0,42 -22,-12" fill="#BAE6FD" opacity="0.7" />
        </>
      );
    case 'pixel_dragon':
      return wrap(
        <>
          <rect x="-62" y="-18" width="108" height="56" fill="#312E81" stroke="#1E1B4B" strokeWidth="4" />
          <rect x="34" y="-44" width="44" height="40" fill="#4338CA" stroke="#1E1B4B" strokeWidth="4" />
          <rect x="56" y="-32" width="12" height="10" fill="#E879F9" />
          <polygon points="-18,-18 -86,-76 -48,10" fill="#4C1D95" />
        </>
      );
    case 'monkey_king':
      return wrap(
        <>
          <ellipse cx="0" cy="48" rx="68" ry="20" fill="#FFFDF8" opacity="0.92" />
          <circle cx="0" cy="-16" r="36" fill="#F5B971" stroke="#8C5422" strokeWidth="4" />
          <path d="M-26 -42 Q0 -58 26 -42" stroke="#FACC15" strokeWidth="7" fill="none" />
          <line x1="-68" y1="12" x2="68" y2="-32" stroke="#EAB308" strokeWidth="10" strokeLinecap="round" />
          <circle cx="-12" cy="-20" r="4.5" fill="#1E293B" />
          <circle cx="12" cy="-20" r="4.5" fill="#1E293B" />
        </>
      );
    case 'nezha':
      return wrap(
        <>
          <circle cx="-34" cy="68" r="20" fill="none" stroke="#F97316" strokeWidth="7" />
          <circle cx="34" cy="68" r="20" fill="none" stroke="#F97316" strokeWidth="7" />
          <path d="M-74 6 Q0 -44 74 6" stroke="#EF4444" strokeWidth="12" fill="none" strokeLinecap="round" />
          <circle cx="0" cy="-10" r="28" fill="#FCD5B5" />
          <circle cx="-22" cy="-34" r="11" fill="#1E293B" />
          <circle cx="22" cy="-34" r="11" fill="#1E293B" />
          <circle cx="54" cy="-28" r="16" fill="none" stroke="#FACC15" strokeWidth="6" />
        </>
      );
    case 'mulan':
      return wrap(
        <>
          <path d="M-38 8 L38 8 L48 76 L-48 76 Z" fill="#DC2626" stroke="#991B1B" strokeWidth="4" />
          <circle cx="0" cy="-24" r="28" fill="#FCD5B5" />
          <path d="M-28 -26 Q0 -62 28 -26" fill="#1E293B" />
          <line x1="48" y1="-48" x2="48" y2="68" stroke="#94A3B8" strokeWidth="6" strokeLinecap="round" />
        </>
      );
    case 'lion':
      return wrap(
        <>
          <circle cx="0" cy="-10" r="54" fill="#B45309" />
          <circle cx="0" cy="-10" r="38" fill="#FBBF24" />
          <circle cx="-13" cy="-16" r="5" fill="#1E293B" />
          <circle cx="13" cy="-16" r="5" fill="#1E293B" />
          <polygon points="-7,-4 7,-4 0,4" fill="#78350F" />
        </>
      );
    case 'pig':
      return wrap(
        <>
          <circle cx="0" cy="0" r="44" fill="#FBCFE8" stroke="#DB2777" strokeWidth="4" />
          <ellipse cx="0" cy="8" rx="18" ry="12" fill="#F472B6" />
          <circle cx="-6" cy="8" r="3.5" fill="#831843" />
          <circle cx="6" cy="8" r="3.5" fill="#831843" />
          <circle cx="-16" cy="-12" r="4.5" fill="#1E293B" />
          <circle cx="16" cy="-12" r="4.5" fill="#1E293B" />
        </>
      );
    case 'beanstalk':
      return wrap(
        <>
          <path d="M-12 110 C-42 30, 42 -30, -8 -110" stroke="#16A34A" strokeWidth="20" fill="none" strokeLinecap="round" />
          <ellipse cx="-42" cy="18" rx="28" ry="13" fill="#4ADE80" />
          <ellipse cx="38" cy="-34" rx="28" ry="13" fill="#4ADE80" />
        </>
      );
    case 'swan':
    case 'duckling':
      return wrap(
        <>
          <ellipse cx="0" cy="36" rx="54" ry="30" fill={subject === 'swan' ? '#FFFFFF' : '#94A3B8'} stroke="#475569" strokeWidth="3" />
          <path d="M32 22 C44 -18, 22 -48, 42 -48" stroke={subject === 'swan' ? '#FFFFFF' : '#94A3B8'} strokeWidth="16" fill="none" strokeLinecap="round" />
          <polygon points="48,-50 64,-44 48,-38" fill="#F97316" />
        </>
      );
    case 'straw_boat':
    case 'boat':
      return wrap(
        <>
          <path d="M-82 22 L82 22 L58 62 L-58 62 Z" fill="#8C5A3C" stroke="#5A3620" strokeWidth="4" />
          <polygon points="0,-64 52,18 0,18" fill="#FEF3C7" stroke="#D97706" strokeWidth="3" />
          <rect x="-56" y="-6" width="112" height="28" rx="8" fill="#FACC15" opacity="0.88" />
        </>
      );
    case 'yellow_brick':
      return wrap(
        <>
          <path d="M-130 110 Q-20 20 80 -60 L120 -60 Q40 20 -40 110 Z" fill="#FACC15" stroke="#CA8A04" strokeWidth="4" />
        </>
      );
    case 'crown':
      return wrap(
        <>
          <polygon points="-58,34 -66,-26 -24,6 0,-42 24,6 66,-26 58,34" fill="#FACC15" stroke="#B45309" strokeWidth="4" />
          <circle cx="0" cy="12" r="9" fill="#EF4444" />
        </>
      );
    case 'rocket':
      return wrap(
        <>
          <ellipse cx="0" cy="98" rx="18" ry="34" fill="#F97316" />
          <ellipse cx="0" cy="92" rx="10" ry="22" fill="#FDE047" />
          <path d="M-34 55 L-56 92 L-24 76 Z" fill="#DC2626" />
          <path d="M34 55 L56 92 L24 76 Z" fill="#DC2626" />
          <path d="M0 -95 C38 -52, 40 24, 34 72 L-34 72 C-40 24, -38 -52, 0 -95 Z" fill="#FFFDF8" stroke="#CBD5E1" strokeWidth="3" />
          <path d="M0 -95 C20 -70, 26 -46, 28 -32 L-28 -32 C-26 -46, -20 -70, 0 -95 Z" fill="#E64B3C" />
          <circle cx="0" cy="4" r="22" fill="#60A5FA" stroke="#334155" strokeWidth="5" />
          <circle cx="-6" cy="-2" r="6" fill="#E0F2FE" opacity="0.8" />
        </>,
        pos.x,
        295,
        pos.scale
      );
    case 'cat':
      return wrap(
        <>
          <ellipse cx="0" cy="48" rx="44" ry="40" fill="#F59E56" />
          <polygon points="-36,-54 -14,-22 -44,-14" fill="#F59E56" />
          <polygon points="36,-54 14,-22 44,-14" fill="#F59E56" />
          <circle cx="0" cy="-16" r="40" fill="#F8B06B" />
          <circle cx="-14" cy="-20" r="5" fill="#1F2937" />
          <circle cx="14" cy="-20" r="5" fill="#1F2937" />
          <polygon points="-5,-8 5,-8 0,-2" fill="#E16B7A" />
          <path d="M-10 2 Q0 10 10 2" stroke="#1F2937" strokeWidth="3" fill="none" />
          <circle cx="0" cy="-14" r="52" fill="none" stroke="#BAE6FD" strokeWidth="3" opacity="0.7" />
        </>
      );
    case 'dino':
      return wrap(
        <>
          <ellipse cx="0" cy="42" rx="58" ry="44" fill="#52B768" />
          <path d="M44 52 C88 46, 112 18, 92 4 C72 28, 56 32, 34 32 Z" fill="#52B768" />
          <ellipse cx="-26" cy="-26" rx="42" ry="34" fill="#61C777" />
          <circle cx="-40" cy="-34" r="5.5" fill="#1E293B" />
          <circle cx="-38" cy="-36" r="2" fill="#FFF" />
          <path d="M-58 -16 Q-42 -6 -26 -14" stroke="#1E3A28" strokeWidth="3" fill="none" />
          <circle cx="-2" cy="-58" r="9" fill="#F5B841" />
          <circle cx="18" cy="-42" r="9" fill="#F5B841" />
          <circle cx="32" cy="-20" r="8" fill="#F5B841" />
          <rect x="-34" y="70" width="22" height="32" rx="9" fill="#409A55" />
          <rect x="14" y="70" width="22" height="32" rx="9" fill="#409A55" />
        </>
      );
    case 'bike':
      return wrap(
        <>
          <circle cx="-62" cy="45" r="38" fill="none" stroke="#2D3748" strokeWidth="9" />
          <circle cx="62" cy="45" r="38" fill="none" stroke="#2D3748" strokeWidth="9" />
          <path d="M-62 45 L-12 -12 L48 -12 L62 45 M-12 -12 L8 45 L-62 45" stroke="#E53E3E" strokeWidth="8" fill="none" strokeLinejoin="round" />
          <line x1="-22" y1="-22" x2="2" y2="-22" stroke="#1E293B" strokeWidth="8" strokeLinecap="round" />
          <path d="M42 -36 L58 -36 L48 -12" stroke="#1E293B" strokeWidth="7" fill="none" strokeLinecap="round" />
        </>
      );
    case 'robot':
      return wrap(
        <>
          <line x1="0" y1="-78" x2="0" y2="-52" stroke="#64748B" strokeWidth="6" />
          <circle cx="0" cy="-84" r="9" fill="#F59E0B" />
          <rect x="-44" y="-52" width="88" height="62" rx="16" fill="#60A5FA" stroke="#2563EB" strokeWidth="4" />
          <circle cx="-18" cy="-22" r="10" fill="#FEF08A" />
          <circle cx="18" cy="-22" r="10" fill="#FEF08A" />
          <rect x="-18" y="-2" width="36" height="6" rx="3" fill="#1E3A8A" />
          <rect x="-52" y="18" width="104" height="72" rx="18" fill="#3B82F6" stroke="#1D4ED8" strokeWidth="4" />
          <rect x="-26" y="34" width="52" height="32" rx="8" fill="#DBEAFE" />
          <circle cx="-10" cy="50" r="6" fill="#22C55E" />
          <circle cx="10" cy="50" r="6" fill="#F97316" />
        </>
      );
    case 'dumpling':
    case 'bowl':
    case 'noodle':
      return wrap(
        <>
          <path d="M-82 14 L82 14 C72 78, -72 78, -82 14 Z" fill="#FFFDF8" stroke="#C8A97E" strokeWidth="5" />
          <path d="M-76 32 Q0 46 76 32" stroke="#D95D4A" strokeWidth="5" fill="none" />
          <ellipse cx="-26" cy="4" rx="28" ry="17" fill="#FAF0D7" stroke="#DFC89B" strokeWidth="3" />
          <ellipse cx="26" cy="2" rx="28" ry="17" fill="#FAF0D7" stroke="#DFC89B" strokeWidth="3" />
          <ellipse cx="0" cy="-8" rx="30" ry="18" fill="#FFF9E8" stroke="#DFC89B" strokeWidth="3" />
          <path d="M-24 -36 Q-34 -62 -18 -78" stroke="#FFFFFF" strokeWidth="5" fill="none" strokeLinecap="round" opacity="0.85" />
          <path d="M18 -40 Q8 -66 24 -84" stroke="#FFFFFF" strokeWidth="5" fill="none" strokeLinecap="round" opacity="0.85" />
        </>
      );
    case 'dog':
      return wrap(
        <>
          <ellipse cx="0" cy="44" rx="50" ry="36" fill="#EA8C3A" />
          <ellipse cx="-40" cy="-20" rx="14" ry="28" transform="rotate(18 -40 -20)" fill="#B8621E" />
          <ellipse cx="40" cy="-20" rx="14" ry="28" transform="rotate(-18 40 -20)" fill="#B8621E" />
          <circle cx="0" cy="-18" r="38" fill="#F3A256" />
          <ellipse cx="0" cy="-2" rx="18" ry="14" fill="#FDE6C4" />
          <circle cx="-13" cy="-24" r="5" fill="#1F2937" />
          <circle cx="13" cy="-24" r="5" fill="#1F2937" />
          <ellipse cx="0" cy="-8" rx="8" ry="5.5" fill="#1F2937" />
          <path d="M-8 4 Q0 12 8 4" stroke="#1F2937" strokeWidth="3" fill="none" />
        </>
      );
    case 'whale':
      return wrap(
        <>
          <path d="M-85 18 C-75 -46, 25 -52, 72 -4 C98 -22, 114 -12, 102 12 C118 28, 100 44, 72 28 C38 62, -62 60, -85 18 Z" fill="#3B82F6" />
          <path d="M-76 26 C-38 50, 26 48, 58 24 C20 34, -36 36, -76 26 Z" fill="#DBEAFE" />
          <circle cx="-46" cy="4" r="5.5" fill="#0F172A" />
          <circle cx="-44" cy="2" r="2" fill="#FFF" />
          <path d="M-20 -46 Q-36 -86 -54 -74 M-20 -46 Q-4 -86 14 -74" stroke="#BAE6FD" strokeWidth="6" fill="none" strokeLinecap="round" />
        </>
      );
    case 'lantern':
      return wrap(
        <>
          <line x1="0" y1="-92" x2="0" y2="-62" stroke="#F59E0B" strokeWidth="4" />
          <rect x="-22" y="-62" width="44" height="12" rx="4" fill="#D97706" />
          <ellipse cx="0" cy="0" rx="56" ry="52" fill="#E53E3E" stroke="#F59E0B" strokeWidth="4" />
          <ellipse cx="0" cy="0" rx="28" ry="50" fill="none" stroke="#FCA5A5" strokeWidth="2.5" opacity="0.7" />
          <rect x="-20" y="48" width="40" height="11" rx="4" fill="#D97706" />
          <line x1="0" y1="59" x2="0" y2="95" stroke="#F59E0B" strokeWidth="5" />
        </>,
        pos.x,
        245,
        pos.scale
      );
    case 'soccer':
      return wrap(
        <>
          <circle cx="0" cy="18" r="52" fill="#FFFFFF" stroke="#1E293B" strokeWidth="4" />
          <polygon points="0,-6 18,8 12,28 -12,28 -18,8" fill="#1E293B" />
          <polygon points="0,-34 14,-22 -14,-22" fill="#1E293B" />
          <polygon points="44,12 30,22 36,38" fill="#1E293B" />
          <polygon points="-44,12 -30,22 -36,38" fill="#1E293B" />
        </>
      );
    case 'owl':
      return wrap(
        <>
          <ellipse cx="0" cy="24" rx="46" ry="54" fill="#8C5E3C" />
          <ellipse cx="0" cy="34" rx="28" ry="34" fill="#E6CCB2" />
          <circle cx="-18" cy="-16" r="18" fill="#FFFDF8" stroke="#6B4423" strokeWidth="3" />
          <circle cx="18" cy="-16" r="18" fill="#FFFDF8" stroke="#6B4423" strokeWidth="3" />
          <circle cx="-18" cy="-16" r="8" fill="#1E293B" />
          <circle cx="18" cy="-16" r="8" fill="#1E293B" />
          <polygon points="-7,-2 7,-2 0,10" fill="#F59E0B" />
        </>
      );
    case 'watermelon':
      return wrap(
        <>
          <path d="M-76 6 A76 76 0 0 0 76 6 Z" fill="#2F855A" />
          <path d="M-66 6 A66 66 0 0 0 66 6 Z" fill="#F0FDF4" />
          <path d="M-60 6 A60 60 0 0 0 60 6 Z" fill="#EF4444" />
          <circle cx="-26" cy="26" r="4" fill="#1E293B" />
          <circle cx="0" cy="36" r="4" fill="#1E293B" />
          <circle cx="26" cy="26" r="4" fill="#1E293B" />
        </>
      );
    case 'snowman':
      return wrap(
        <>
          <circle cx="0" cy="48" r="48" fill="#FFFFFF" stroke="#CBD5E1" strokeWidth="3" />
          <circle cx="0" cy="-18" r="34" fill="#FFFFFF" stroke="#CBD5E1" strokeWidth="3" />
          <rect x="-26" y="-66" width="52" height="22" rx="4" fill="#334155" />
          <rect x="-36" y="-48" width="72" height="8" rx="4" fill="#334155" />
          <rect x="-28" y="6" width="56" height="14" rx="7" fill="#E53E3E" />
          <rect x="12" y="12" width="14" height="36" rx="6" fill="#E53E3E" />
          <circle cx="-11" cy="-24" r="4" fill="#1E293B" />
          <circle cx="11" cy="-24" r="4" fill="#1E293B" />
          <polygon points="0,-16 26,-10 0,-4" fill="#F97316" />
        </>
      );
    case 'rainbow':
      return wrap(
        <>
          <path d="M-150 40 A150 150 0 0 1 150 40" stroke="#F87171" strokeWidth="14" fill="none" />
          <path d="M-136 40 A136 136 0 0 1 136 40" stroke="#FBBF24" strokeWidth="14" fill="none" />
          <path d="M-122 40 A122 122 0 0 1 122 40" stroke="#4ADE80" strokeWidth="14" fill="none" />
          <path d="M-108 40 A108 108 0 0 1 108 40" stroke="#60A5FA" strokeWidth="14" fill="none" />
          <path d="M-94 40 A94 94 0 0 1 94 40" stroke="#A78BFA" strokeWidth="14" fill="none" />
        </>,
        400,
        290,
        1.25
      );
    case 'tent':
      return wrap(
        <>
          <polygon points="0,-68 92,66 -92,66" fill="#F97316" stroke="#C2410C" strokeWidth="4" />
          <polygon points="0,-12 32,66 -32,66" fill="#FDE68A" />
        </>
      );
    case 'bee':
      return wrap(
        <>
          <ellipse cx="-14" cy="-28" rx="18" ry="24" transform="rotate(-24 -14 -28)" fill="#E0F2FE" opacity="0.85" />
          <ellipse cx="14" cy="-28" rx="18" ry="24" transform="rotate(24 14 -28)" fill="#E0F2FE" opacity="0.85" />
          <ellipse cx="0" cy="4" rx="44" ry="30" fill="#FACC15" stroke="#1E293B" strokeWidth="3" />
          <rect x="-12" y="-25" width="12" height="58" fill="#1E293B" />
          <rect x="10" y="-23" width="12" height="54" fill="#1E293B" />
          <circle cx="-26" cy="-2" r="4.5" fill="#1E293B" />
        </>
      );
    case 'turtle':
      return wrap(
        <>
          <path d="M-56 26 C-52 -32, 52 -32, 56 26 Z" fill="#2F855A" stroke="#1C4532" strokeWidth="4" />
          <circle cx="68" cy="10" r="20" fill="#68D391" />
          <circle cx="74" cy="4" r="3.5" fill="#1E293B" />
          <rect x="-42" y="26" width="22" height="20" rx="8" fill="#68D391" />
          <rect x="20" y="26" width="22" height="20" rx="8" fill="#68D391" />
        </>
      );
    case 'volcano':
      return wrap(
        <>
          <polygon points="-98,80 -28,-54 28,-54 98,80" fill="#6B5B52" />
          <path d="M-28 -54 Q0 -34 28 -54 L42 -24 Q0 -6 -42 -24 Z" fill="#F97316" />
          <circle cx="-12" cy="-78" r="18" fill="#FDBA74" opacity="0.85" />
          <circle cx="16" cy="-94" r="24" fill="#FED7AA" opacity="0.78" />
        </>
      );
    case 'camel':
      return wrap(
        <>
          <ellipse cx="-18" cy="14" rx="36" ry="30" fill="#C98A46" />
          <ellipse cx="22" cy="14" rx="34" ry="28" fill="#C98A46" />
          <path d="M44 18 Q72 8 76 -26" stroke="#C98A46" strokeWidth="20" fill="none" strokeLinecap="round" />
          <ellipse cx="82" cy="-34" rx="22" ry="14" fill="#D49A56" />
          <circle cx="88" cy="-37" r="3.5" fill="#1E293B" />
          <line x1="-32" y1="36" x2="-36" y2="88" stroke="#B37635" strokeWidth="11" strokeLinecap="round" />
          <line x1="28" y1="36" x2="32" y2="88" stroke="#B37635" strokeWidth="11" strokeLinecap="round" />
        </>
      );
    case 'dragon':
      return wrap(
        <>
          <path d="M-66 42 C-58 -36, 48 -40, 62 28 C28 54, -36 58, -66 42 Z" fill="#34A867" />
          <path d="M-12 -14 L-68 -62 L-46 6 Z" fill="#74D69D" />
          <circle cx="52" cy="-22" r="28" fill="#46BF7A" />
          <circle cx="60" cy="-28" r="4.5" fill="#1E293B" />
          <circle cx="94" cy="-16" r="14" fill="#FDE047" opacity="0.8" />
        </>
      );
    case 'solar_car':
      return wrap(
        <>
          <rect x="-78" y="8" width="156" height="36" rx="14" fill="#F59E0B" />
          <polygon points="-58,8 -38,-22 44,-22 58,8" fill="#1D4ED8" stroke="#93C5FD" strokeWidth="3" />
          <line x1="-12" y1="-22" x2="-12" y2="8" stroke="#93C5FD" strokeWidth="2" />
          <line x1="16" y1="-22" x2="16" y2="8" stroke="#93C5FD" strokeWidth="2" />
          <circle cx="-46" cy="46" r="22" fill="#1E293B" />
          <circle cx="-46" cy="46" r="9" fill="#CBD5E1" />
          <circle cx="46" cy="46" r="22" fill="#1E293B" />
          <circle cx="46" cy="46" r="9" fill="#CBD5E1" />
        </>
      );
    case 'mask':
      return wrap(
        <>
          <path d="M-54 -48 C-54 -76, 54 -76, 54 -48 C58 26, 36 72, 0 80 C-36 72, -58 26, -54 -48 Z" fill="#DC2626" stroke="#FACC15" strokeWidth="5" />
          <path d="M-40 -26 Q-18 -42 0 -22 Q18 -42 40 -26" stroke="#FFFDF8" strokeWidth="7" fill="none" />
          <ellipse cx="-20" cy="-6" rx="14" ry="8" fill="#1E293B" />
          <ellipse cx="20" cy="-6" rx="14" ry="8" fill="#1E293B" />
          <path d="M-24 34 Q0 54 24 34" stroke="#FACC15" strokeWidth="6" fill="none" strokeLinecap="round" />
        </>
      );
    case 'octopus':
      return wrap(
        <>
          <circle cx="0" cy="-22" r="46" fill="#E86A92" />
          <circle cx="-16" cy="-18" r="8" fill="#FFF" />
          <circle cx="16" cy="-18" r="8" fill="#FFF" />
          <circle cx="-15" cy="-18" r="4" fill="#1E293B" />
          <circle cx="17" cy="-18" r="4" fill="#1E293B" />
          {[-56, -24, 14, 48].map((dx, i) => (
            <path
              key={dx}
              d={`M${dx * 0.5} 18 Q${dx} 54 ${dx + (i % 2 === 0 ? -12 : 12)} 76`}
              stroke="#E86A92"
              strokeWidth="14"
              fill="none"
              strokeLinecap="round"
            />
          ))}
        </>
      );
    case 'penguin':
      return wrap(
        <>
          <ellipse cx="0" cy="22" rx="44" ry="58" fill="#1E293B" />
          <ellipse cx="0" cy="30" rx="28" ry="42" fill="#FFFDF8" />
          <circle cx="-13" cy="-12" r="4.5" fill="#FFF" />
          <circle cx="13" cy="-12" r="4.5" fill="#FFF" />
          <polygon points="-9,-2 9,-2 0,10" fill="#F97316" />
          <ellipse cx="-18" cy="78" rx="16" ry="8" fill="#F97316" />
          <ellipse cx="18" cy="78" rx="16" ry="8" fill="#F97316" />
        </>
      );
    case 'bridge':
      return wrap(
        <>
          <path d="M-150 48 Q0 -62 150 48" stroke="#2F6F4E" strokeWidth="16" fill="none" strokeLinecap="round" />
          <line x1="-160" y1="48" x2="160" y2="48" stroke="#334155" strokeWidth="12" strokeLinecap="round" />
          <line x1="-70" y1="-2" x2="-70" y2="48" stroke="#64748B" strokeWidth="6" />
          <line x1="0" y1="-16" x2="0" y2="48" stroke="#64748B" strokeWidth="6" />
          <line x1="70" y1="-2" x2="70" y2="48" stroke="#64748B" strokeWidth="6" />
        </>
      );
    case 'kite':
      return wrap(
        <>
          <path d="M0 44 C-18 82, 22 108, -8 142" stroke="#7A5A3E" strokeWidth="3" fill="none" />
          <polygon points="0,-58 44,0 0,58 -44,0" fill="#3B82F6" stroke="#FFF" strokeWidth="3" />
          <polygon points="0,-58 44,0 0,0" fill="#FBBF24" />
        </>,
        pos.x,
        240,
        pos.scale
      );
    case 'cake':
      return wrap(
        <>
          <rect x="-56" y="4" width="112" height="58" rx="12" fill="#FDE68A" stroke="#D97706" strokeWidth="4" />
          <path d="M-56 16 Q-36 32 -18 16 Q0 32 18 16 Q36 32 56 16 L56 4 L-56 4 Z" fill="#F472B6" />
          {[-24, 0, 24].map((x) => (
            <g key={x}>
              <rect x={x - 4} y="-26" width="8" height="30" rx="3" fill="#60A5FA" />
              <ellipse cx={x} cy="-34" rx="5" ry="9" fill="#FACC15" />
            </g>
          ))}
        </>
      );
    case 'trophy':
      return wrap(
        <>
          <path d="M-38 -42 L38 -42 L26 16 Q0 36 -26 16 Z" fill="#FACC15" stroke="#CA8A04" strokeWidth="4" />
          <rect x="-10" y="24" width="20" height="28" fill="#CA8A04" />
          <rect x="-34" y="48" width="68" height="14" rx="5" fill="#92400E" />
        </>
      );
    case 'moon':
      return wrap(
        <>
          <circle cx="0" cy="0" r="44" fill="#FEF08A" />
          <circle cx="18" cy="-10" r="38" fill="#1E2D5A" />
        </>,
        650,
        115,
        0.95
      );
    case 'planet':
      return wrap(
        <>
          <circle cx="0" cy="0" r="40" fill="#F59E0B" />
          <ellipse cx="0" cy="4" rx="68" ry="14" transform="rotate(-16)" fill="none" stroke="#FDE68A" strokeWidth="7" />
        </>,
        175,
        155,
        0.9
      );
    case 'bird':
      return wrap(
        <>
          <ellipse cx="0" cy="0" rx="28" ry="20" fill="#E65A4F" />
          <path d="M-24 2 L-42 -10 L-36 10 Z" fill="#C94138" />
          <circle cx="12" cy="-5" r="3.5" fill="#1E293B" />
          <polygon points="24,-4 38,0 24,6" fill="#F59E0B" />
        </>,
        pos.x,
        245,
        pos.scale
      );
    case 'book':
      return wrap(
        <>
          <path d="M-66 -32 Q-32 -44 0 -28 Q32 -44 66 -32 L66 42 Q32 30 0 46 Q-32 30 -66 42 Z" fill="#FFFDF8" stroke="#2F6F4E" strokeWidth="5" />
          <line x1="0" y1="-28" x2="0" y2="46" stroke="#C7B99E" strokeWidth="3" />
        </>
      );
    case 'music':
      return wrap(
        <>
          <path d="M-18 32 L-18 -34 L34 -46 L34 20" stroke="#F59E0B" strokeWidth="8" fill="none" strokeLinecap="round" />
          <circle cx="-26" cy="34" r="13" fill="#F59E0B" />
          <circle cx="26" cy="22" r="13" fill="#F59E0B" />
        </>,
        pos.x,
        230,
        0.9
      );
    case 'flower':
    case 'dandelion':
      return wrap(
        <>
          <line x1="0" y1="8" x2="0" y2="74" stroke="#4D9E59" strokeWidth="6" />
          {[0, 60, 120, 180, 240, 300].map((deg) => (
            <ellipse
              key={deg}
              cx="0"
              cy="-24"
              rx="14"
              ry="22"
              transform={`rotate(${deg})`}
              fill={subject === 'dandelion' ? '#FFFDF8' : '#F472B6'}
            />
          ))}
          <circle cx="0" cy="0" r="15" fill="#FACC15" />
        </>
      );
    case 'firefly':
    case 'stars':
    case 'meteor':
      return wrap(
        <>
          <circle cx="-40" cy="-24" r="12" fill="#FEF08A" opacity="0.4" />
          <circle cx="-40" cy="-24" r="5" fill="#FEF9C3" />
          <circle cx="32" cy="-42" r="14" fill="#A7F3D0" opacity="0.45" />
          <circle cx="32" cy="-42" r="6" fill="#ECFDF5" />
          {subject === 'meteor' && (
            <line x1="-110" y1="-70" x2="60" y2="10" stroke="#FEF08A" strokeWidth="6" strokeLinecap="round" />
          )}
        </>,
        pos.x,
        205,
        1
      );
    default:
      return wrap(
        <>
          <circle cx="0" cy="0" r="34" fill="#FFFDF8" opacity="0.9" stroke="#2F6F4E" strokeWidth="4" />
          <circle cx="0" cy="0" r="14" fill="#F4B942" />
        </>
      );
  }
}

export function StorySceneArt({ spec, title, className }: StorySceneArtProps) {
  const backdrop: SceneBackdrop = spec?.backdrop || 'morning_meadow';
  const palette = BACKDROP_PALETTES[backdrop];
  const subjects = spec?.subjects || ['book', 'sun'];
  const gradId = `scene_grad_${backdrop}_${subjects[0] || 'x'}`;

  return (
    <svg
      xmlns="http://www.w3.org/2000/svg"
      viewBox="0 0 800 600"
      className={className}
      role="img"
      aria-label={spec?.captionZh || title || '缁樻湰鍦烘櫙鎻掔敾'}
      style={{ width: '100%', height: '100%', display: 'block' }}
    >
      <defs>
        <linearGradient id={gradId} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor={palette.skyTop} />
          <stop offset="100%" stopColor={palette.skyBottom} />
        </linearGradient>
        <radialGradient id={`${gradId}_glow`} cx="50%" cy="40%" r="60%">
          <stop offset="0%" stopColor="#FFFFFF" stopOpacity="0.22" />
          <stop offset="100%" stopColor="#000000" stopOpacity="0.08" />
        </radialGradient>
      </defs>

      <rect width="800" height="600" fill={`url(#${gradId})`} />
      {renderBackdropExtras(backdrop)}
      {subjects.slice(0, 4).map((subj, idx) => renderSubject(subj, idx))}
      <rect width="800" height="600" fill={`url(#${gradId}_glow)`} pointerEvents="none" />
    </svg>
  );
}

