import React, { useState } from 'react';
import {
  Alert,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import { router } from 'expo-router';
import { useProfiles } from '../src/storage/ProfileContext';
import { AGE_TIER_LABELS, AgeTier, FamilyProfile } from '../src/types';
import {
  Colors,
  PROFILE_AVATARS,
  PROFILE_COLORS,
  Radii,
  Spacing,
  Typography,
} from '../src/theme';
import {
  PlayCard,
  ScreenShell,
  TactileButton,
  TierSelector,
} from '../src/components/DuolingoUI';
import { hapticSuccess, hapticTap } from '../src/utils/haptics';

export default function ProfilesScreen() {
  const {
    profiles,
    activeProfile,
    switchProfile,
    addProfile,
    editProfile,
    removeProfile,
  } = useProfiles();

  const [editingId, setEditingId] = useState<string | null>(null);
  const [showForm, setShowForm] = useState(false);
  const [name, setName] = useState('');
  const [avatar, setAvatar] = useState<string>(PROFILE_AVATARS[0]);
  const [color, setColor] = useState<string>(PROFILE_COLORS[0]);
  const [tier, setTier] = useState<AgeTier>('kids8');

  const openCreateForm = () => {
    setEditingId(null);
    setName('');
    setAvatar(PROFILE_AVATARS[profiles.length % PROFILE_AVATARS.length]);
    setColor(PROFILE_COLORS[profiles.length % PROFILE_COLORS.length]);
    setTier('kids8');
    setShowForm(true);
  };

  const openEditForm = (p: FamilyProfile) => {
    setEditingId(p.id);
    setName(p.name);
    setAvatar(p.avatar);
    setColor(p.color);
    setTier(p.tier);
    setShowForm(true);
  };

  const handleSave = async () => {
    const trimmed = name.trim();
    if (!trimmed) return;
    if (editingId) {
      await editProfile(editingId, { name: trimmed, avatar, color, tier });
    } else {
      await addProfile({ name: trimmed, avatar, color, tier });
    }
    hapticSuccess();
    setShowForm(false);
  };

  const handleDelete = (p: FamilyProfile) => {
    if (profiles.length <= 1) return;
    Alert.alert(
      `Remove ${p.name}?`,
      'This deletes this family member’s local progress on this device.',
      [
        { text: 'Cancel', style: 'cancel' },
        {
          text: 'Remove',
          style: 'destructive',
          onPress: () => {
            removeProfile(p.id);
          },
        },
      ],
    );
  };

  return (
    <ScreenShell title="Family Profiles" emoji="👨‍👩‍👧‍👦">
      <ScrollView contentContainerStyle={styles.container} showsVerticalScrollIndicator={false}>
        <Text style={styles.intro}>
          Each family member gets their own XP, daily streak, mastery progress, and default
          difficulty tier—stored 100% offline on this device.
        </Text>

        {profiles.map((p) => {
          const isActive = p.id === activeProfile?.id;
          return (
            <PlayCard
              key={p.id}
              style={[
                styles.profileCard,
                isActive && { borderColor: Colors.green, backgroundColor: '#F7FFF0' },
              ]}
            >
              <Pressable
                onPress={async () => {
                  hapticTap();
                  await switchProfile(p.id);
                  router.back();
                }}
                style={styles.profileMain}
              >
                <View style={[styles.avatarLg, { backgroundColor: p.color }]}>
                  <Text style={styles.avatarLgEmoji}>{p.avatar}</Text>
                </View>
                <View style={styles.profileInfo}>
                  <View style={styles.nameRow}>
                    <Text style={styles.profileName}>{p.name}</Text>
                    {isActive ? (
                      <View style={styles.activeTag}>
                        <Text style={styles.activeTagText}>ACTIVE</Text>
                      </View>
                    ) : null}
                  </View>
                  <Text style={styles.profileMeta}>
                    {AGE_TIER_LABELS[p.tier]} • ⭐ {p.xp} XP • 🔥 {p.streakDays}d
                  </Text>
                </View>
              </Pressable>

              <View style={styles.profileActions}>
                <TactileButton
                  title="Edit"
                  size="sm"
                  outline
                  onPress={() => openEditForm(p)}
                />
                {profiles.length > 1 ? (
                  <TactileButton
                    title="✕"
                    size="sm"
                    color={Colors.redLight}
                    shadowColor={Colors.red}
                    textColor={Colors.redDark}
                    onPress={() => handleDelete(p)}
                  />
                ) : null}
              </View>
            </PlayCard>
          );
        })}

        {!showForm ? (
          <TactileButton
            title="Add Family Member"
            emoji="➕"
            size="lg"
            color={Colors.blue}
            shadowColor={Colors.blueDark}
            onPress={openCreateForm}
          />
        ) : (
          <PlayCard style={styles.formCard}>
            <Text style={Typography.h3}>
              {editingId ? 'Edit Family Member' : 'New Family Member'}
            </Text>

            <Text style={styles.fieldLabel}>NAME</Text>
            <TextInput
              value={name}
              onChangeText={setName}
              placeholder="e.g., Maya, Alex, Mom, Dad"
              placeholderTextColor={Colors.inkMuted}
              style={styles.input}
              maxLength={24}
              autoFocus
            />

            <Text style={styles.fieldLabel}>DEFAULT DIFFICULTY TIER</Text>
            <TierSelector value={tier} onChange={setTier} />

            <Text style={styles.fieldLabel}>AVATAR</Text>
            <View style={styles.pickerGrid}>
              {PROFILE_AVATARS.map((em) => (
                <Pressable
                  key={em}
                  onPress={() => {
                    hapticTap();
                    setAvatar(em);
                  }}
                  style={[
                    styles.avatarOption,
                    avatar === em && { borderColor: Colors.blue, backgroundColor: Colors.blueLight },
                  ]}
                >
                  <Text style={styles.avatarOptionText}>{em}</Text>
                </Pressable>
              ))}
            </View>

            <Text style={styles.fieldLabel}>COLOR</Text>
            <View style={styles.pickerGrid}>
              {PROFILE_COLORS.map((c) => (
                <Pressable
                  key={c}
                  onPress={() => {
                    hapticTap();
                    setColor(c);
                  }}
                  style={[
                    styles.colorSwatch,
                    { backgroundColor: c },
                    color === c && styles.colorSwatchSelected,
                  ]}
                />
              ))}
            </View>

            <View style={styles.formBtns}>
              <TactileButton
                title="Cancel"
                outline
                onPress={() => setShowForm(false)}
                style={{ flex: 1 }}
              />
              <TactileButton
                title={editingId ? 'Save Changes' : 'Create Profile'}
                onPress={handleSave}
                disabled={!name.trim()}
                style={{ flex: 1 }}
              />
            </View>
          </PlayCard>
        )}
      </ScrollView>
    </ScreenShell>
  );
}

const styles = StyleSheet.create({
  container: {
    padding: Spacing.md,
    gap: 12,
    paddingBottom: 40,
  },
  intro: {
    ...Typography.caption,
    lineHeight: 19,
    marginBottom: 4,
  },
  profileCard: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 10,
  },
  profileMain: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
  },
  avatarLg: {
    width: 52,
    height: 52,
    borderRadius: 26,
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 2,
    borderColor: 'rgba(0,0,0,0.1)',
  },
  avatarLgEmoji: {
    fontSize: 28,
  },
  profileInfo: {
    flex: 1,
  },
  nameRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  profileName: {
    fontSize: 18,
    fontWeight: '800',
    color: Colors.ink,
  },
  activeTag: {
    backgroundColor: Colors.green,
    paddingHorizontal: 8,
    paddingVertical: 2,
    borderRadius: Radii.pill,
  },
  activeTagText: {
    fontSize: 10,
    fontWeight: '900',
    color: Colors.white,
  },
  profileMeta: {
    fontSize: 13,
    fontWeight: '600',
    color: Colors.inkSecondary,
    marginTop: 2,
  },
  profileActions: {
    flexDirection: 'row',
    gap: 6,
  },
  formCard: {
    gap: 12,
  },
  fieldLabel: {
    ...Typography.label,
    color: Colors.inkSecondary,
    marginTop: 4,
  },
  input: {
    backgroundColor: Colors.surfaceAlt,
    borderRadius: Radii.md,
    borderWidth: 2,
    borderColor: Colors.border,
    paddingHorizontal: 14,
    paddingVertical: 12,
    fontSize: 16,
    fontWeight: '700',
    color: Colors.ink,
  },
  pickerGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
  },
  avatarOption: {
    width: 46,
    height: 46,
    borderRadius: 14,
    backgroundColor: Colors.surfaceAlt,
    borderWidth: 2,
    borderColor: Colors.border,
    alignItems: 'center',
    justifyContent: 'center',
  },
  avatarOptionText: {
    fontSize: 24,
  },
  colorSwatch: {
    width: 38,
    height: 38,
    borderRadius: 19,
    borderWidth: 3,
    borderColor: 'transparent',
  },
  colorSwatchSelected: {
    borderColor: Colors.ink,
    transform: [{ scale: 1.1 }],
  },
  formBtns: {
    flexDirection: 'row',
    gap: 10,
    marginTop: 8,
  },
});
