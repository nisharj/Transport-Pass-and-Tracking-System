import { LinearGradient } from 'expo-linear-gradient';
import { useSyncExternalStore } from 'react';
import { Platform, ScrollView, useWindowDimensions, StyleSheet, View, type ViewProps } from 'react-native';
import Svg, { Circle, Path, Rect, G } from 'react-native-svg';

export const transit = {
  night: '#102C30', blue: '#006B60', ice: '#DDF5EB', paper: '#F3F6F2',
  ink: '#122D30', muted: '#506869', mint: '#BDFA78', line: '#D9E5DF',
  action: ['#006B60', '#00816C'] as const,
};

export function Masthead({ children, style }: ViewProps) {
  return (
    <LinearGradient colors={[transit.night, '#08594F']} start={{x:0,y:0}} end={{x:1,y:1}} style={style}>
      <View pointerEvents="none" style={StyleSheet.absoluteFill}>
        <Svg width="100%" height="100%" viewBox="0 0 400 200" preserveAspectRatio="xMaxYMid slice">
          <G opacity={0.13} stroke="#A9F4C9" strokeWidth={3} fill="none">
            <Path d="M110 220 L260 70 Q270 60 285 60 H355 Q370 60 380 50 L440 -10"/>
            <Path d="M240 -20 V75 Q240 90 250 100 L300 150 Q310 160 325 160 H420"/>
            <Path d="M315 220 V110 Q315 95 330 95 H415"/>
            {[[240,90],[315,60],[315,159],[365,95],[210,120]].map(([cx,cy]) =>
              <Circle key={cx+','+cy} cx={cx} cy={cy} r={6} fill={transit.night}/>)}
          </G>
        </Svg>
      </View>
      {children}
    </LinearGradient>
  );
}

export function CityBus() {
  return (
    <Svg width="100%" height="100%" viewBox="0 0 220 140">
      <Circle cx={145} cy={60} r={52} fill="#FFBD61"/>
      <Path fill="#3E9182" d="M5 116V62H24V44H46V75H56V28H83V63H110V80H171V52H188V37H206V116Z"/>
      <Path stroke="#98D5B7" strokeWidth={4} strokeDasharray="4 5" d="M63 36V62 M73 36V62 M32 51V70 M40 51V70 M195 44V78"/>
      <Path stroke="white" opacity={0.7} strokeLinecap="round" strokeWidth={3} d="M97 22h22m-32 6h18m70-9h19"/>
      <Path fill="#236960" d="M0 116V86H34V57H69V89H150V68H177V81H220V116Z"/>
      <Rect x={12} y={115} width={198} height={4} rx={2} fill="#A8D9BF"/>
      <Path stroke="#FFBE64" strokeWidth={3} strokeDasharray="14 8" d="M26 126H190"/>
      <G transform="translate(35 50)">
        <Rect width={151} height={58} rx={10} fill={transit.mint}/>
        <Path fill="#F7FFFC" d="M0 40H151V54Q151 60 145 60H6Q0 60 0 54Z"/>
        <Rect x={7} y={7} width={137} height={29} rx={5} fill={transit.night}/>
        <Path d="M29 7V36 M51 7V36 M73 7V36 M95 7V36 M118 7V36" stroke={transit.mint} strokeWidth={3}/>
        <Rect x={96} y={7} width={21} height={48} rx={3} fill={transit.night}/>
        <Path d="M106 10V53 M13 29L23 14 M35 29L45 14 M126 29L136 14" stroke="#39746F" strokeWidth={3}/>
        <Rect x={140} y={43} width={11} height={7} rx={2} fill="#FF9A32"/>
        {[27,126].map(x=><Circle key={x} cx={x} cy={57} r={8} fill="#C8D9FC" stroke={transit.night} strokeWidth={6}/>)}
      </G>
    </Svg>
  );
}

const subscribeToHydration = () => () => {};

export function useHydrated() {
  return useSyncExternalStore(subscribeToHydration, () => true, () => false);
}

export function useTransitLayout() {
  const { width, height, fontScale } = useWindowDimensions();
  const hydrated = useHydrated();
  return {
    columns: hydrated && width >= 820 * Math.max(fontScale, 1),
    compact: hydrated && (height < 540 || fontScale > 1.4),
  };
}

export function TransitSheet({ children, style }: ViewProps) {
  const { width } = useWindowDimensions();
  const desktop = useDesktopWeb();
  return (
    <ScrollView
      style={{ width: '100%', maxWidth: 520, maxHeight: '92%', flexGrow: 0, alignSelf: 'center',
        backgroundColor: 'white', borderRadius: desktop ? 28 : 0, borderTopLeftRadius: 28, borderTopRightRadius: 28 }}
      automaticallyAdjustKeyboardInsets
      keyboardShouldPersistTaps="handled"
      contentContainerStyle={[style, width < 375 && { paddingHorizontal: 14 }]}
    >
      {children}
    </ScrollView>
  );
}

export function useDesktopWeb() {
  const { width, fontScale } = useWindowDimensions();
  const hydrated = useHydrated();
  return hydrated && Platform.OS === 'web' && width >= 900 * Math.max(1, fontScale);
}
