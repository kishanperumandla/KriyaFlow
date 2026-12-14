import { StyleSheet, Text, View } from 'react-native';
import Svg, { Rect } from 'react-native-svg';
import { colors, fonts } from './theme';

/** Last 7 days of practice, bars = minutes. `days` comes from weekMinutes() (oldest first). */
export function WeekChart({ days, width = 300, height = 96 }: { days: { label: string; minutes: number }[]; width?: number; height?: number }) {
  const max = Math.max(10, ...days.map((d) => d.minutes));
  const slot = width / days.length;
  const bar = Math.min(26, slot * 0.5);
  return (
    <View>
      <Svg width={width} height={height}>
        {days.map((d, i) => {
          const h = d.minutes > 0 ? Math.max(4, (d.minutes / max) * (height - 8)) : 3;
          return <Rect key={i} x={i * slot + (slot - bar) / 2} y={height - h} width={bar} height={h} rx={bar / 2.6} fill={d.minutes > 0 ? colors.accent : colors.sand} />;
        })}
      </Svg>
      <View style={{ flexDirection: 'row', width }}>
        {days.map((d, i) => (
          <Text key={i} style={[styles.day, { width: slot }]}>{d.label}</Text>
        ))}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({ day: { textAlign: 'center', fontFamily: fonts.body, fontSize: 11, color: colors.inkSoft, marginTop: 4 } });
