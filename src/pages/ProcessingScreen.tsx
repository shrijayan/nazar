import { useEffect, useRef } from 'react';
import { Animated, Easing, StyleSheet, Text, View } from 'react-native';
import { StatusBar } from 'expo-status-bar';
import Svg, { Circle } from 'react-native-svg';

import { PrimaryButton } from '../components/ui/Controls';
import { colors, inset, radius, space, tint } from '../design/tokens';

type Props = {
  message: string;
  failed: boolean;
  onRetry: () => void;
  onClose: () => void;
};

const SIZE = 220;
const C = SIZE / 2;

/** The dark scene while photos are read on the phone (an iris turning and pulsing), and when that fails. */
export function ProcessingScreen({ message, failed, onRetry, onClose }: Props) {
  const turn = useRef(new Animated.Value(0)).current;
  const pulse = useRef(new Animated.Value(0)).current;

  useEffect(() => {
    if (failed) return;
    const spin = Animated.loop(Animated.timing(turn, { toValue: 1, duration: 5200, easing: Easing.linear, useNativeDriver: true }));
    const beat = Animated.loop(Animated.timing(pulse, { toValue: 1, duration: 1600, easing: Easing.out(Easing.quad), useNativeDriver: true }));
    spin.start();
    beat.start();
    return () => {
      spin.stop();
      beat.stop();
    };
  }, [failed, turn, pulse]);

  const rotate = turn.interpolate({ inputRange: [0, 1], outputRange: ['0deg', '360deg'] });
  const counter = turn.interpolate({ inputRange: [0, 1], outputRange: ['0deg', '-720deg'] });
  const scale = pulse.interpolate({ inputRange: [0, 1], outputRange: [0.62, 1.05] });
  const opacity = pulse.interpolate({ inputRange: [0, 1], outputRange: [0.9, 0] });

  return (
    <View style={styles.screen}>
      <StatusBar style="light" />
      <View style={styles.pill}>
        <View style={styles.pillDot} />
        <Text style={styles.pillText}>On device</Text>
      </View>
      <View style={styles.centre}>
        {!failed && (
          <View style={styles.iris}>
            <Animated.View style={[StyleSheet.absoluteFill, { transform: [{ rotate }] }]}>
              <Svg width={SIZE} height={SIZE}>
                <Circle cx={C} cy={C} r={96} stroke={colors.mint} strokeOpacity={0.35} strokeWidth={1.5} strokeDasharray={[2, 10]} strokeLinecap="round" fill="none" />
                <Circle cx={C} cy={C} r={78} stroke={colors.mint} strokeWidth={2.4} strokeDasharray={[150, 340]} strokeLinecap="round" fill="none" />
              </Svg>
            </Animated.View>
            <Animated.View style={[StyleSheet.absoluteFill, { transform: [{ rotate: counter }] }]}>
              <Svg width={SIZE} height={SIZE}>
                <Circle cx={C} cy={C} r={58} stroke={colors.teal} strokeWidth={2} strokeDasharray={[70, 294]} strokeLinecap="round" fill="none" />
              </Svg>
            </Animated.View>
            <Animated.View style={[styles.wave, { opacity, transform: [{ scale }] }]} />
            <View style={styles.core} />
          </View>
        )}
        <Text style={styles.message}>{failed ? message : message || 'Reading photos'}</Text>
      </View>
      {failed && (
        <View style={styles.actions}>
          <PrimaryButton label="Try again" variant="onDark" onPress={onRetry} />
          <PrimaryButton label="Close" variant="ghost" onPress={onClose} />
        </View>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: tint.night, paddingTop: inset.top - space.lg, paddingHorizontal: space.xl, paddingBottom: inset.bottom + space.lg },
  pill: { alignSelf: 'center', flexDirection: 'row', alignItems: 'center', gap: space.sm, paddingVertical: 6, paddingHorizontal: space.lg, borderRadius: radius.pill, backgroundColor: tint.onNavyTrack },
  pillDot: { width: 8, height: 8, borderRadius: 4, backgroundColor: colors.mint },
  pillText: { fontSize: 13, fontWeight: '600', color: tint.white },
  centre: { flex: 1, alignItems: 'center', justifyContent: 'center', gap: space.xl * 2 },
  iris: { width: SIZE, height: SIZE, alignItems: 'center', justifyContent: 'center' },
  wave: { position: 'absolute', width: 190, height: 190, borderRadius: 95, borderWidth: 2, borderColor: colors.mint },
  core: { width: 56, height: 56, borderRadius: 28, backgroundColor: 'rgba(17,218,172,0.16)', borderWidth: 2, borderColor: colors.mint },
  message: { fontSize: 22, fontWeight: '300', letterSpacing: -0.3, color: tint.white, textAlign: 'center' },
  actions: { flexDirection: 'row', gap: space.sm },
});
