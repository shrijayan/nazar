import { Image, StyleSheet, Text, View, useWindowDimensions } from 'react-native';
import type { ImageSourcePropType } from 'react-native';

import { colors, inset, onboard } from '../../design/tokens';
import { PillButton } from './Parts';

const THALI: ImageSourcePropType = require('../../../assets/onboarding/thali.jpg');
const POHA: ImageSourcePropType = require('../../../assets/onboarding/poha.jpg');

const MAX_LENS = 172;
const HALO = 5;
const EDGE = 16;
const BRIDGE = 14;

function Lens({ size, source }: { size: number; source: ImageSourcePropType }) {
  const outer = size + HALO * 2;
  return (
    <View style={[styles.halo, { width: outer, height: outer, borderRadius: outer / 2 }]}>
      <View style={[styles.rim, { width: size, height: size, borderRadius: size / 2 }]}>
        <Image source={source} style={styles.photo} resizeMode="cover" />
      </View>
    </View>
  );
}

/** First screen: the glasses, the promise, one button. */
export function Welcome({ onStart }: { onStart: () => void }) {
  const { width } = useWindowDimensions();
  const size = Math.min(MAX_LENS, (width - EDGE * 2 - BRIDGE) / 2);
  const outer = size + HALO * 2;
  const temple = (width - outer * 2 - (BRIDGE - HALO * 2)) / 2;
  // The headline scales with the screen so "Just" and "look." keep the design's proportions on small phones.
  const headline = Math.min(112, width * 0.285);

  return (
    <View style={styles.screen}>
      <Text style={styles.wordmark}>Nazar</Text>
      <View style={[styles.specs, { height: outer }]}>
        <View style={[styles.temple, { left: 0, width: temple, top: outer * 0.42 }]} />
        <View style={[styles.temple, { right: 0, width: temple, top: outer * 0.42 }]} />
        <Lens size={size} source={THALI} />
        <View style={{ width: BRIDGE - HALO * 2 }} />
        <Lens size={size} source={POHA} />
        <View style={[styles.bridge, { top: outer * 0.38 }]} />
      </View>
      <View style={styles.copy}>
        <Text style={[styles.headline, { fontSize: headline, lineHeight: headline * 0.9 }]}>{'Just\nlook.'}</Text>
        <Text style={styles.sub}>Glance. Say it. Logged.</Text>
      </View>
      <View style={styles.footer}>
        <PillButton label="Get started" onPress={onStart} />
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: colors.background, paddingTop: inset.top },
  wordmark: { marginLeft: 30, fontSize: 18, fontWeight: '700', letterSpacing: -0.4, color: colors.navy },
  specs: { marginTop: 44, flexDirection: 'row', justifyContent: 'center', alignItems: 'center' },
  halo: { borderWidth: HALO, borderColor: onboard.mintRing, alignItems: 'center', justifyContent: 'center' },
  rim: { borderWidth: 2, borderColor: colors.navy, padding: 7, backgroundColor: colors.background, overflow: 'hidden' },
  photo: { width: '100%', height: '100%', borderRadius: 999, backgroundColor: onboard.wash },
  temple: { position: 'absolute', height: 2, backgroundColor: colors.navy },
  bridge: {
    position: 'absolute',
    alignSelf: 'center',
    left: '50%',
    marginLeft: -11,
    width: 22,
    height: 14,
    borderWidth: 2,
    borderBottomWidth: 0,
    borderColor: colors.navy,
    borderTopLeftRadius: 11,
    borderTopRightRadius: 11,
  },
  copy: { flex: 1, justifyContent: 'center', paddingHorizontal: 28 },
  headline: { fontWeight: '700', letterSpacing: -5, color: colors.navy },
  sub: { marginTop: 14, marginLeft: 2, fontSize: 18, letterSpacing: -0.2, color: onboard.grey },
  footer: { paddingHorizontal: onboard.gutter, paddingBottom: inset.bottom + 16 },
});
