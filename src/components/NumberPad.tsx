import React from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { Colors, Radii } from '../theme';
import { hapticTap } from '../utils/haptics';

interface NumberPadProps {
  value: string;
  onChange: (next: string) => void;
  onSubmit: () => void;
  allowNegative?: boolean;
  allowDecimal?: boolean;
  disabled?: boolean;
  submitLabel?: string;
}

export function NumberPad({
  value,
  onChange,
  onSubmit,
  allowNegative = false,
  allowDecimal = false,
  disabled = false,
  submitLabel = 'Check',
}: NumberPadProps) {
  const pressDigit = (d: string) => {
    if (disabled) return;
    hapticTap();
    if (d === '.' && value.includes('.')) return;
    if (value.length >= 8) return;
    onChange(value + d);
  };

  const toggleSign = () => {
    if (disabled) return;
    hapticTap();
    if (value.startsWith('-')) onChange(value.slice(1));
    else onChange('-' + value);
  };

  const backspace = () => {
    if (disabled) return;
    hapticTap();
    onChange(value.slice(0, -1));
  };

  const bottomLeft = allowDecimal ? '.' : allowNegative ? '±' : 'C';

  const handleBottomLeft = () => {
    if (disabled) return;
    if (allowDecimal) pressDigit('.');
    else if (allowNegative) toggleSign();
    else {
      hapticTap();
      onChange('');
    }
  };

  const rows = [
    ['1', '2', '3'],
    ['4', '5', '6'],
    ['7', '8', '9'],
  ];

  return (
    <View style={styles.wrap}>
      {rows.map((row, idx) => (
        <View key={idx} style={styles.row}>
          {row.map((d) => (
            <Pressable
              key={d}
              onPress={() => pressDigit(d)}
              style={({ pressed }) => [
                styles.key,
                pressed && styles.keyPressed,
              ]}
            >
              <Text style={styles.keyText}>{d}</Text>
            </Pressable>
          ))}
        </View>
      ))}
      <View style={styles.row}>
        <Pressable
          onPress={handleBottomLeft}
          style={({ pressed }) => [styles.key, styles.keyAlt, pressed && styles.keyPressed]}
        >
          <Text style={styles.keyText}>{bottomLeft}</Text>
        </Pressable>
        <Pressable
          onPress={() => pressDigit('0')}
          style={({ pressed }) => [styles.key, pressed && styles.keyPressed]}
        >
          <Text style={styles.keyText}>0</Text>
        </Pressable>
        <Pressable
          onPress={backspace}
          style={({ pressed }) => [styles.key, styles.keyAlt, pressed && styles.keyPressed]}
        >
          <Text style={styles.keyText}>⌫</Text>
        </Pressable>
      </View>

      <Pressable
        disabled={disabled || value.length === 0 || value === '-' || value === '.'}
        onPress={() => {
          hapticTap();
          onSubmit();
        }}
        style={({ pressed }) => [
          styles.submitBtn,
          (disabled || value.length === 0 || value === '-' || value === '.') && styles.submitDisabled,
          pressed && { borderBottomWidth: 2, transform: [{ translateY: 3 }] },
        ]}
      >
        <Text style={styles.submitText}>{submitLabel}</Text>
      </Pressable>
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: {
    gap: 8,
    width: '100%',
  },
  row: {
    flexDirection: 'row',
    gap: 8,
  },
  key: {
    flex: 1,
    height: 52,
    borderRadius: Radii.md,
    backgroundColor: Colors.surface,
    borderWidth: 2,
    borderBottomWidth: 4,
    borderColor: Colors.border,
    alignItems: 'center',
    justifyContent: 'center',
  },
  keyAlt: {
    backgroundColor: Colors.surfaceAlt,
  },
  keyPressed: {
    borderBottomWidth: 2,
    transform: [{ translateY: 2 }],
  },
  keyText: {
    fontSize: 22,
    fontWeight: '800',
    color: Colors.ink,
  },
  submitBtn: {
    height: 54,
    borderRadius: Radii.md,
    backgroundColor: Colors.green,
    borderWidth: 2,
    borderBottomWidth: 5,
    borderColor: Colors.greenDark,
    alignItems: 'center',
    justifyContent: 'center',
    marginTop: 2,
  },
  submitDisabled: {
    backgroundColor: Colors.border,
    borderColor: Colors.borderDark,
  },
  submitText: {
    fontSize: 18,
    fontWeight: '900',
    color: Colors.white,
  },
});
