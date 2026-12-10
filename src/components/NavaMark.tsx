import * as React from 'react';
import Svg, { Path } from 'react-native-svg';

interface Props {
  size?: number;
  color?: string;
}

/**
 * Official Nava brand mark — "نقطهٔ نوا" (Persian Noon vessel + diamond nuqta).
 */
export const NavaMark: React.FC<Props> = ({
  size = 24,
  color = '#E59A1A',
}) => (
  <Svg width={size} height={size} viewBox="0 0 64 64">
    <Path
      fill={color}
      d="M 32 54 C 18.75 54 8 43.25 8 30 A 5.25 5.25 0 0 1 18.5 30 C 18.5 37.46 24.54 43.5 32 43.5 C 39.46 43.5 45.5 37.46 45.5 30 A 5.25 5.25 0 0 1 56 30 C 56 43.25 45.25 54 32 54 Z M 32 10 L 41.2 19.2 L 32 28.4 L 22.8 19.2 Z"
    />
  </Svg>
);
