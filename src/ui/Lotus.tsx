import { useId } from 'react';
import Svg, { Circle, Defs, G, LinearGradient, Path, Stop } from 'react-native-svg';
import { COLORS, PETAL, PETALS, transformOf, WATER } from './lotusGeometry';

/** KriyaFlow lotus drawn as vectors (no image files). `halo` adds the thin circle around it. */
export function Lotus({ size = 96, halo = false, opacity = 1 }: { size?: number; halo?: boolean; opacity?: number }) {
  const id = `lg${useId().replace(/[^a-zA-Z0-9]/g, '')}`;
  return (
    <Svg width={size} height={size} viewBox="0 0 100 100" opacity={opacity}>
      <Defs>
        <LinearGradient id={id} x1="0" y1="0" x2="0" y2="1">
          <Stop offset="0" stopColor={COLORS.top} stopOpacity="0.95" />
          <Stop offset="1" stopColor={COLORS.bottom} stopOpacity="0.7" />
        </LinearGradient>
      </Defs>
      {halo ? <Circle cx="50" cy="50" r="47" fill="none" stroke={COLORS.stroke} strokeWidth="1.2" opacity="0.8" /> : null}
      {PETALS.map((p, i) => (
        <G key={i} transform={transformOf(p)}>
          <Path d={PETAL} fill={`url(#${id})`} stroke={COLORS.stroke} strokeWidth={1.6 / p.s} strokeLinejoin="round" />
        </G>
      ))}
      <Path d={WATER} fill="none" stroke={COLORS.stroke} strokeWidth="1.6" strokeLinecap="round" />
    </Svg>
  );
}
