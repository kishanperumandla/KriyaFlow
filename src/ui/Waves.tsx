import { StyleSheet, View, useWindowDimensions } from 'react-native';
import Svg, { Defs, LinearGradient, Path, Stop } from 'react-native-svg';

/** Soft golden waves for the bottom of a screen. Purely decorative; ignores touches. */
export function Waves({ height = 150, opacity = 1 }: { height?: number; opacity?: number }) {
  const { width } = useWindowDimensions();
  return (
    <View pointerEvents="none" style={[StyleSheet.absoluteFill, { top: undefined, height, opacity }]}>
      <Svg width={width} height={height} viewBox="0 0 400 150" preserveAspectRatio="none">
        <Defs>
          <LinearGradient id="w1" x1="0" y1="0" x2="0" y2="1">
            <Stop offset="0" stopColor="#E8C77A" stopOpacity="0.28" />
            <Stop offset="1" stopColor="#E8C77A" stopOpacity="0.05" />
          </LinearGradient>
        </Defs>
        <Path d="M0 70 C80 20 150 110 230 70 S350 20 400 55 L400 150 L0 150 Z" fill="url(#w1)" />
        <Path d="M0 100 C90 60 160 130 250 98 S360 70 400 92 L400 150 L0 150 Z" fill="url(#w1)" />
      </Svg>
    </View>
  );
}
