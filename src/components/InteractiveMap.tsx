import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  LayoutChangeEvent,
  PanResponder,
  Pressable,
  StyleSheet,
  Text,
  View,
  useWindowDimensions,
} from 'react-native';
import Svg, { Circle, G, Path } from 'react-native-svg';
import { Colors, Radii } from '../theme';
import { hapticTap } from '../utils/haptics';

export interface MapFeature {
  id: string;
  name: string;
  d: string;
  cx: number;
  cy: number;
  bbox: number[];
  area?: number;
  small?: boolean;
}

interface InteractiveMapProps {
  features: MapFeature[];
  baseViewBox: [number, number, number, number];
  initialViewBox?: [number, number, number, number];
  featureColors?: Record<string, string>;
  playableIds?: Set<string>;
  showSmallPins?: boolean;
  onSelectFeature?: (id: string) => void;
  height?: number;
  fill?: boolean;
}

export function InteractiveMap({
  features,
  baseViewBox,
  initialViewBox,
  featureColors = {},
  playableIds,
  showSmallPins = true,
  onSelectFeature,
  height,
  fill = false,
}: InteractiveMapProps) {
  const { width: winWidth, height: winHeight } = useWindowDimensions();
  const defaultVb = initialViewBox ?? baseViewBox;
  const aspectRatio = baseViewBox[3] / Math.max(1, baseViewBox[2]);
  const adaptiveHeight =
    height ??
    Math.round(
      Math.max(220, Math.min(winHeight * 0.44, (winWidth - 36) * aspectRatio)),
    );

  const [vb, setVb] = useState<[number, number, number, number]>(defaultVb);
  const [layout, setLayout] = useState({ width: Math.max(300, winWidth - 32), height: adaptiveHeight });
  const vbRef = useRef(vb);
  vbRef.current = vb;

  // Reset camera when initialViewBox changes (e.g., switching continent/region)
  const vbKey = defaultVb.join(',');
  useEffect(() => {
    setVb(defaultVb);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [vbKey]);

  const clampVb = (next: [number, number, number, number]): [number, number, number, number] => {
    const [bx, by, bw, bh] = baseViewBox;
    const minW = bw / 8;
    const maxW = bw;
    const w = Math.max(minW, Math.min(maxW, next[2]));
    const h = (w / bw) * bh;
    const x = Math.max(bx - bw * 0.1, Math.min(bx + bw - w + bw * 0.1, next[0]));
    const y = Math.max(by - bh * 0.1, Math.min(by + bh - h + bh * 0.1, next[1]));
    return [x, y, w, h];
  };

  const zoomBy = (factor: number) => {
    hapticTap();
    setVb((prev) => {
      const [x, y, w, h] = prev;
      const nextW = w * factor;
      const nextH = h * factor;
      const nx = x + (w - nextW) / 2;
      const ny = y + (h - nextH) / 2;
      return clampVb([nx, ny, nextW, nextH]);
    });
  };

  const resetZoom = () => {
    hapticTap();
    setVb(defaultVb);
  };

  // Pan & pinch support (leaves short taps to SVG Path onPress)
  const gestureStart = useRef<{
    vb: [number, number, number, number];
    pinchDist: number | null;
  }>({ vb: defaultVb, pinchDist: null });

  const panResponder = useMemo(
    () =>
      PanResponder.create({
        onMoveShouldSetPanResponder: (evt, gs) => {
          if (evt.nativeEvent.touches && evt.nativeEvent.touches.length >= 2) return true;
          return Math.abs(gs.dx) > 7 || Math.abs(gs.dy) > 7;
        },
        onPanResponderGrant: (evt) => {
          const touches = evt.nativeEvent.touches;
          let pinchDist: number | null = null;
          if (touches && touches.length >= 2) {
            const dx = touches[0].pageX - touches[1].pageX;
            const dy = touches[0].pageY - touches[1].pageY;
            pinchDist = Math.hypot(dx, dy);
          }
          gestureStart.current = { vb: vbRef.current, pinchDist };
        },
        onPanResponderMove: (evt, gs) => {
          const touches = evt.nativeEvent.touches;
          const [sx, sy, sw, sh] = gestureStart.current.vb;

          if (touches && touches.length >= 2) {
            const dx = touches[0].pageX - touches[1].pageX;
            const dy = touches[0].pageY - touches[1].pageY;
            const dist = Math.hypot(dx, dy);
            if (!gestureStart.current.pinchDist) {
              gestureStart.current.pinchDist = dist;
              return;
            }
            const ratio = gestureStart.current.pinchDist / Math.max(10, dist);
            const nw = sw * ratio;
            const nh = sh * ratio;
            const nx = sx + (sw - nw) / 2;
            const ny = sy + (sh - nh) / 2;
            setVb(clampVb([nx, ny, nw, nh]));
            return;
          }

          // Single-finger pan
          const scaleX = sw / Math.max(1, layout.width);
          const scaleY = sh / Math.max(1, layout.height);
          const scale = Math.max(scaleX, scaleY);
          setVb(clampVb([sx - gs.dx * scale, sy - gs.dy * scale, sw, sh]));
        },
      }),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [layout.width, layout.height, baseViewBox],
  );

  const onLayout = (e: LayoutChangeEvent) => {
    const { width, height: h } = e.nativeEvent.layout;
    setLayout({ width, height: h });
  };

  // Scale stroke, pin radius, and controls cleanly with current zoom and screen size
  const zoomRatio = vb[2] / baseViewBox[2];
  const strokeWidth = Math.max(0.5, 1.3 * zoomRatio);
  const pinRadius = Math.max(2.6, 5.8 * zoomRatio);
  const isLargeViewport = layout.width >= 560;

  return (
    <View
      style={[styles.wrap, fill ? styles.wrapFill : { height: adaptiveHeight }]}
      onLayout={onLayout}
      {...panResponder.panHandlers}
    >
      <Svg
        width="100%"
        height="100%"
        viewBox={`${vb[0]} ${vb[1]} ${vb[2]} ${vb[3]}`}
        preserveAspectRatio="xMidYMid meet"
      >
        <G>
          {features.map((f) => {
            const isPlayable = !playableIds || playableIds.has(f.id);
            const fill =
              featureColors[f.id] ?? (isPlayable ? Colors.mapLand : '#D5E1EC');
            return (
              <Path
                key={f.id}
                d={f.d}
                fill={fill}
                stroke={Colors.mapLandStroke}
                strokeWidth={strokeWidth}
                onPress={
                  onSelectFeature && isPlayable
                    ? () => onSelectFeature(f.id)
                    : undefined
                }
              />
            );
          })}

          {showSmallPins
            ? features
                .filter((f) => f.small && (!playableIds || playableIds.has(f.id)))
                .map((f) => {
                  const fill = featureColors[f.id] ?? Colors.blue;
                  return (
                    <Circle
                      key={`pin-${f.id}`}
                      cx={f.cx}
                      cy={f.cy}
                      r={pinRadius}
                      fill={fill}
                      stroke={Colors.white}
                      strokeWidth={Math.max(0.7, 1.4 * zoomRatio)}
                      onPress={onSelectFeature ? () => onSelectFeature(f.id) : undefined}
                    />
                  );
                })
            : null}
        </G>
      </Svg>

      {/* Floating Zoom Controls */}
      <View style={styles.controls}>
        <Pressable
          onPress={() => zoomBy(0.72)}
          style={[styles.ctrlBtn, isLargeViewport && styles.ctrlBtnLarge]}
          accessibilityLabel="Zoom in"
        >
          <Text style={[styles.ctrlText, isLargeViewport && styles.ctrlTextLarge]}>+</Text>
        </Pressable>
        <Pressable
          onPress={() => zoomBy(1.38)}
          style={[styles.ctrlBtn, isLargeViewport && styles.ctrlBtnLarge]}
          accessibilityLabel="Zoom out"
        >
          <Text style={[styles.ctrlText, isLargeViewport && styles.ctrlTextLarge]}>−</Text>
        </Pressable>
        <Pressable
          onPress={resetZoom}
          style={[styles.ctrlBtn, isLargeViewport && styles.ctrlBtnLarge]}
          accessibilityLabel="Reset view"
        >
          <Text style={[styles.ctrlReset, isLargeViewport && styles.ctrlResetLarge]}>⟲</Text>
        </Pressable>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: {
    width: '100%',
    backgroundColor: Colors.mapOcean,
    borderRadius: Radii.lg,
    borderWidth: 2,
    borderBottomWidth: 4,
    borderColor: Colors.blueDark,
    overflow: 'hidden',
    position: 'relative',
  },
  wrapFill: {
    flex: 1,
    minHeight: 240,
  },
  controls: {
    position: 'absolute',
    right: 10,
    bottom: 10,
    gap: 6,
  },
  ctrlBtn: {
    width: 36,
    height: 36,
    borderRadius: 10,
    backgroundColor: 'rgba(255,255,255,0.94)',
    borderWidth: 2,
    borderColor: Colors.borderDark,
    alignItems: 'center',
    justifyContent: 'center',
  },
  ctrlBtnLarge: {
    width: 44,
    height: 44,
    borderRadius: 12,
  },
  ctrlText: {
    fontSize: 20,
    fontWeight: '900',
    color: Colors.ink,
    lineHeight: 22,
  },
  ctrlTextLarge: {
    fontSize: 24,
    lineHeight: 26,
  },
  ctrlReset: {
    fontSize: 16,
    fontWeight: '900',
    color: Colors.ink,
  },
  ctrlResetLarge: {
    fontSize: 20,
  },
});
