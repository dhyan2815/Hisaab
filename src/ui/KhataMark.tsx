import Svg, { Circle, Path, Rect } from 'react-native-svg';

const RUPEE = 'M46 32H60M46 38.5H60M46 32H51C55 32 57 35 57 38.5C57 42 54 45 49 45H46L58 57';

/** The Khata logo mark. Same artwork and framing as assets/images/splash-icon.png. */
export function KhataMark({ size }: { size: number }) {
  return (
    <Svg width={size} height={size} viewBox="17.5 17.5 66 66">
      <Rect x={31} y={27} width={44} height={51} rx={5} fill="#FFF1DC" />
      <Rect x={26} y={23} width={44} height={52} rx={6} fill="#E4483B" />
      <Rect x={26} y={23} width={10} height={52} rx={6} fill="#C2362C" />
      <Rect x={31} y={23} width={5} height={52} fill="#C2362C" />
      <Path d={RUPEE} fill="none" stroke="#FFF1DC" strokeWidth={3.2} strokeLinecap="round" strokeLinejoin="round" />
      <Rect x={26} y={62} width={44} height={4} fill="#F6B73C" />
      <Circle cx={58} cy={64} r={3.6} fill="#F6B73C" />
      <Path d="M57 66.5L54.5 73M59 66.5L61.5 72" fill="none" stroke="#F6B73C" strokeWidth={2.2} strokeLinecap="round" />
    </Svg>
  );
}
