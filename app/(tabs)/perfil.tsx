import { useState } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import { AppText, BottomSheet, Button, Chip, ErrorBanner, InfoBanner, Screen, TextField } from '@/components';
import { useAuth } from '@/features/auth/AuthProvider';
import { isRemote } from '@/features/data/repositories';
import { dataErrorKey } from '@/features/supabase/errors';
import { useData } from '@/features/data/DataProvider';
import { exportRecipes } from '@/features/data/exportData';
import { GOALS, type Goal } from '@/config/goals';
import { t, tDynamic } from '@/i18n';
import { radius, space, useColors } from '@/theme';

const DAYS = ['mon', 'tue', 'wed', 'thu', 'fri', 'sat', 'sun'] as const;
const ALLERGY_SUGGESTIONS = ['marisco', 'frutos secos', 'gluten', 'lactosa', 'huevo'];

export default function ProfileScreen() {
  const c = useColors();
  const { status, profile, saveProfile, recipes, resetToSeed } = useData();
  const [allergy, setAllergy] = useState('');
  const [saved, setSaved] = useState(false);
  const [error, setError] = useState(false);
  const [confirmReset, setConfirmReset] = useState(false);
  const { enabled, email, signOut } = useAuth();
  const [signOutError, setSignOutError] = useState<string | null>(null);
  const [exportError, setExportError] = useState(false);

  const update = async (next: typeof profile) => {
    setError(false);
    try {
      await saveProfile(next);
      setSaved(true);
      setTimeout(() => setSaved(false), 1800);
    } catch {
      setError(true);
    }
  };

  const toggleGoal = (g: Goal) =>
    update({
      ...profile,
      goals: profile.goals.includes(g) ? profile.goals.filter((x) => x !== g) : [...profile.goals, g],
    });
  const toggleDay = (n: number) =>
    update({
      ...profile,
      trainingDays: profile.trainingDays.includes(n)
        ? profile.trainingDays.filter((x) => x !== n)
        : [...profile.trainingDays, n].sort(),
    });
  const addAllergy = (value: string) => {
    const v = value.trim().toLowerCase();
    if (!v || profile.allergies.includes(v)) return;
    setAllergy('');
    void update({ ...profile, allergies: [...profile.allergies, v] });
  };

  return (
    <Screen>
      <AppText variant="title" accessibilityRole="header">
        {t('profile.title')}
      </AppText>
      <View accessibilityLiveRegion="polite" style={styles.status}>
        {saved ? <AppText variant="secondary" color={c.success}>{`✓ ${t('profile.saved')}`}</AppText> : null}
      </View>
      {error ? <ErrorBanner message={t('profile.saveError')} /> : null}
      {status === 'error' ? <ErrorBanner message={t('error.load')} /> : null}

      <AppText variant="cardTitle" accessibilityRole="header" style={styles.section}>
        {t('profile.goals')}
      </AppText>
      <AppText variant="secondary" muted style={styles.help}>
        {profile.goals.length === 0 ? t('profile.goalsEmpty') : t('profile.goalsHelp')}
      </AppText>
      {GOALS.map((g) => {
        const on = profile.goals.includes(g);
        return (
          <Pressable
            key={g}
            accessibilityRole="switch"
            accessibilityState={{ checked: on }}
            accessibilityLabel={tDynamic(`goal.${g}`)}
            onPress={() => void toggleGoal(g)}
            style={[
              styles.goal,
              { backgroundColor: on ? c.surface2 : c.surface, borderColor: on ? c.primary : c.border },
            ]}
          >
            <AppText variant="bodyStrong">{`${on ? '✓ ' : ''}${tDynamic(`goal.${g}`)}`}</AppText>
            <AppText variant="secondary" muted>
              {tDynamic(`goal.${g}.desc`)}
            </AppText>
          </Pressable>
        );
      })}

      <AppText variant="cardTitle" accessibilityRole="header" style={styles.section}>
        {t('profile.trainingDays')}
      </AppText>
      <View style={styles.chips}>
        {DAYS.map((d, i) => (
          <Chip
            key={d}
            label={tDynamic(`day.short.${d}`)}
            accessibilityLabel={tDynamic(`day.long.${d}`)}
            selected={profile.trainingDays.includes(i + 1)}
            onPress={() => void toggleDay(i + 1)}
          />
        ))}
      </View>

      <AppText variant="cardTitle" accessibilityRole="header" style={styles.section}>
        {t('profile.allergies')}
      </AppText>
      <View style={styles.chips}>
        {profile.allergies.map((a) => (
          <Chip
            key={a}
            label={a}
            selected
            removable
            accessibilityLabel={t('filters.removeFilter', { name: a })}
            onPress={() => void update({ ...profile, allergies: profile.allergies.filter((x) => x !== a) })}
          />
        ))}
      </View>
      <TextField
        label={t('profile.allergyField')}
        value={allergy}
        onChangeText={setAllergy}
        onSubmitEditing={() => addAllergy(allergy)}
        returnKeyType="done"
      />
      <Button label={t('profile.addAllergy')} variant="secondary" height={48} onPress={() => addAllergy(allergy)} />
      <View style={[styles.chips, styles.suggestions]}>
        {ALLERGY_SUGGESTIONS.filter((s) => !profile.allergies.includes(s)).map((s) => (
          <Chip key={s} label={s} onPress={() => addAllergy(s)} />
        ))}
      </View>
      <AppText variant="secondary" muted>
        {t('profile.allergyNote')}
      </AppText>

      <AppText variant="cardTitle" accessibilityRole="header" style={styles.section}>
        {t('profile.proposals')}
      </AppText>
      <View style={styles.chips}>
        {([1, 2, 3] as const).map((n) => (
          <Chip
            key={n}
            label={String(n)}
            selected={profile.proposalCount === n}
            onPress={() => void update({ ...profile, proposalCount: n })}
          />
        ))}
      </View>

      <AppText variant="cardTitle" accessibilityRole="header" style={styles.section}>
        {t('profile.data')}
      </AppText>
      <InfoBanner message={t(isRemote ? 'profile.syncNote' : 'profile.localNote')} />
      {exportError ? <ErrorBanner message={t('error.generic')} /> : null}
      <Button
        label={t('profile.export', { n: recipes.length })}
        variant="secondary"
        onPress={() => {
          setExportError(false);
          exportRecipes(recipes).catch(() => setExportError(true));
        }}
      />
      {isRemote ? null : (
        <Button
          label={t('profile.reset')}
          variant="text"
          height={48}
          style={styles.gapTop}
          onPress={() => setConfirmReset(true)}
        />
      )}
      {enabled ? (
        <>
          <AppText variant="cardTitle" accessibilityRole="header" style={styles.section}>
            {t('auth.account')}
          </AppText>
          <AppText muted style={styles.help}>
            {t('auth.signedInAs', { email: email ?? '' })}
          </AppText>
          {signOutError ? <ErrorBanner message={signOutError} /> : null}
          <Button
            label={t('auth.signOut')}
            variant="secondary"
            onPress={() => {
              setSignOutError(null);
              signOut().catch((e) => setSignOutError(t(dataErrorKey(e))));
            }}
          />
        </>
      ) : null}
      <AppText variant="secondary" muted style={styles.gapTop}>
        {t('profile.version', { v: '0.1.0' })}
      </AppText>

      <BottomSheet
        visible={confirmReset}
        onClose={() => setConfirmReset(false)}
        title={t('profile.resetTitle')}
        closeLabel={t('common.cancel')}
      >
        <AppText style={styles.help}>{t('profile.resetBody')}</AppText>
        <Button
          label={t('profile.resetConfirm')}
          variant="danger"
          onPress={() => {
            setConfirmReset(false);
            void resetToSeed();
          }}
        />
      </BottomSheet>
    </Screen>
  );
}

const styles = StyleSheet.create({
  status: { minHeight: 24 },
  section: { marginTop: space.xl, marginBottom: space.sm },
  help: { marginBottom: space.md },
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: space.sm, marginBottom: space.md },
  suggestions: { marginTop: space.md },
  goal: { borderWidth: 2, borderRadius: radius.card, padding: space.md, marginBottom: space.sm, minHeight: 64, gap: 2 },
  gapTop: { marginTop: space.md },
});
