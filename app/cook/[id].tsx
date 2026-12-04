import { Ionicons } from '@expo/vector-icons';
import { activateKeepAwakeAsync, deactivateKeepAwake } from 'expo-keep-awake';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { useCallback, useEffect, useState } from 'react';
import { Platform, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import {
  AppText,
  BottomSheet,
  Button,
  EmptyState,
  IconButton,
  InfoBanner,
  Screen,
  ScreenHeader,
  SkeletonList,
} from '@/components';
import { useData } from '@/features/data/DataProvider';
import { splitHighlights } from '@/features/recipes/highlight';
import { t } from '@/i18n';
import { MAX_WIDTH, radius, space, useColors } from '@/theme';

const TAG = 'cook-mode';
const FONT_SIZES = [28, 34] as const;

export default function CookScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const router = useRouter();
  const c = useColors();
  const { status, getRecipe, addCookLog } = useData();
  const recipe = getRecipe(id);

  const [page, setPage] = useState(0);
  const [checked, setChecked] = useState<Set<number>>(new Set());
  const [showIngredients, setShowIngredients] = useState(false);
  const [confirmExit, setConfirmExit] = useState(false);
  const [fontLevel, setFontLevel] = useState<0 | 1>(0);
  const [awake, setAwake] = useState<boolean | null>(null);
  const [rating, setRating] = useState<number | null>(null);
  const [saving, setSaving] = useState(false);
  const [saveError, setSaveError] = useState(false);
  const [areaWidth, setAreaWidth] = useState(0);

  const steps = recipe?.steps ?? [];
  // 0 = ingredientes, 1..n = pasos, n+1 = final
  const last = steps.length + 1;

  // Pantalla siempre encendida (Wake Lock en web, keep-awake en nativo).
  useEffect(() => {
    let active = true;
    activateKeepAwakeAsync(TAG)
      .then(() => active && setAwake(true))
      .catch(() => active && setAwake(false));
    return () => {
      active = false;
      void deactivateKeepAwake(TAG).catch(() => undefined);
    };
  }, []);

  const next = useCallback(() => setPage((p) => Math.min(p + 1, last)), [last]);
  const prev = useCallback(() => setPage((p) => Math.max(p - 1, 0)), []);

  // Atajos de teclado en web.
  useEffect(() => {
    if (Platform.OS !== 'web') return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'ArrowRight' || e.key === ' ') {
        e.preventDefault();
        next();
      } else if (e.key === 'ArrowLeft') {
        prev();
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [next, prev]);

  const exit = () => {
    if (page > 0 && page < last) setConfirmExit(true);
    else router.back();
  };

  if (status === 'loading') {
    return (
      <Screen header={<ScreenHeader backIcon="close" />}>
        <SkeletonList count={2} height={160} />
      </Screen>
    );
  }
  if (!recipe) {
    return (
      <Screen header={<ScreenHeader backIcon="close" />}>
        <EmptyState
          icon="help-circle-outline"
          title={t('recipe.notFound')}
          actionLabel={t('common.back')}
          onAction={() => router.replace('/recetas')}
        />
      </Screen>
    );
  }
  if (steps.length === 0) {
    return (
      <Screen header={<ScreenHeader backIcon="close" title={recipe.title} />}>
        <EmptyState
          icon="pencil-outline"
          title={t('cook.noSteps')}
          actionLabel={t('cook.completeNow')}
          onAction={() => router.replace({ pathname: '/recipe/edit', params: { id: recipe.id } })}
        />
      </Screen>
    );
  }

  const finish = async () => {
    setSaving(true);
    setSaveError(false);
    try {
      await addCookLog(recipe.id, rating);
      router.replace('/');
    } catch {
      setSaveError(true);
      setSaving(false);
    }
  };

  const toggle = (i: number) =>
    setChecked((prev) => {
      const n = new Set(prev);
      if (n.has(i)) n.delete(i);
      else n.add(i);
      return n;
    });

  const fontSize = FONT_SIZES[fontLevel];
  const progress = page / last;

  const ingredientList = (
    <View>
      {recipe.ingredients.length === 0 ? <AppText muted>{t('recipe.noIngredients')}</AppText> : null}
      {recipe.ingredients.map((ing, i) => {
        const on = checked.has(i);
        return (
          <Pressable
            key={i}
            accessibilityRole="checkbox"
            accessibilityState={{ checked: on }}
            accessibilityLabel={ing.raw}
            onPress={() => toggle(i)}
            style={styles.ingRow}
          >
            <Ionicons name={on ? 'checkbox' : 'square-outline'} size={30} color={on ? c.success : c.textMuted} />
            <Text style={[styles.ingText, { color: on ? c.textMuted : c.text }, on && styles.struck]}>
              {ing.groupName ? `${ing.groupName}: ` : ''}
              {ing.raw}
            </Text>
          </Pressable>
        );
      })}
    </View>
  );

  let content;
  if (page === 0) {
    content = (
      <ScrollView contentContainerStyle={styles.scrollCenter}>
        <AppText variant="title" accessibilityRole="header" style={styles.pad}>
          {t('cook.before')}
        </AppText>
        {recipe.timeNote ? <InfoBanner icon="hourglass-outline" message={recipe.timeNote} /> : null}
        {ingredientList}
      </ScrollView>
    );
  } else if (page === last) {
    content = (
      <ScrollView contentContainerStyle={styles.scrollCenter}>
        <AppText variant="title" style={styles.centerText} accessibilityRole="header">
          {t('cook.done')}
        </AppText>
        <AppText muted style={styles.centerText}>
          {t('cook.rate')}
        </AppText>
        <View style={styles.stars}>
          {[1, 2, 3, 4, 5].map((n) => (
            <IconButton
              key={n}
              icon={rating !== null && n <= rating ? 'star' : 'star-outline'}
              size={32}
              label={t('cook.stars', { n })}
              color={c.primary}
              selected={rating === n}
              onPress={() => setRating(rating === n ? null : n)}
            />
          ))}
        </View>
        {saveError ? <InfoBanner icon="alert-circle" message={t('error.generic')} /> : null}
        <Button label={t('cook.logIt')} loading={saving} height={72} onPress={() => void finish()} />
      </ScrollView>
    );
  } else {
    const text = steps[page - 1]?.text ?? '';
    content = (
      <View style={styles.stepArea}>
        <ScrollView contentContainerStyle={styles.stepScroll}>
          {/* Toda la zona es táctil: mitad izquierda = anterior, derecha = siguiente */}
          <Pressable
            accessible={false}
            importantForAccessibility="no"
            onLayout={(e) => setAreaWidth(e.nativeEvent.layout.width)}
            onPress={(e) => (e.nativeEvent.locationX > areaWidth / 2 ? next() : prev())}
            style={styles.tapArea}
          >
            <Text
              accessibilityLiveRegion="polite"
              style={{ color: c.text, fontSize, lineHeight: Math.round(fontSize * 1.35), fontWeight: '600' }}
            >
              {splitHighlights(text).map((p, i) => (
                <Text key={i} style={p.strong ? { color: c.primary, fontWeight: '800' } : undefined}>
                  {p.text}
                </Text>
              ))}
            </Text>
          </Pressable>
        </ScrollView>
      </View>
    );
  }

  const title =
    page === 0 ? t('cook.before') : page === last ? t('cook.done') : t('cook.stepOf', { n: page, total: steps.length });

  return (
    <Screen
      scroll={false}
      header={
        <View>
          <ScreenHeader
            backIcon="close"
            onBack={exit}
            title={title}
            right={
              <>
                <IconButton
                  icon="text"
                  label={fontLevel === 0 ? t('cook.biggerText') : t('cook.smallerText')}
                  onPress={() => setFontLevel(fontLevel === 0 ? 1 : 0)}
                />
                <IconButton icon="list" label={t('cook.ingredients')} onPress={() => setShowIngredients(true)} />
              </>
            }
          />
          <View style={[styles.track, { backgroundColor: c.surface2 }]}>
            <View style={[styles.bar, { backgroundColor: c.primary, width: `${progress * 100}%` }]} />
          </View>
          <AppText variant="secondary" muted style={styles.awake}>
            {awake === false ? t('cook.awakeOff') : t('cook.awakeOn')}
          </AppText>
        </View>
      }
      footer={
        page === last ? undefined : (
          <View style={styles.nav}>
            <Button
              label={t('cook.prev')}
              variant="secondary"
              height={72}
              disabled={page === 0}
              onPress={prev}
              style={styles.prevBtn}
            />
            <Button
              label={page === 0 ? t('cook.start') : page === steps.length ? t('cook.finish') : t('cook.next')}
              height={72}
              onPress={next}
              accessibilityLabel={
                page === 0 ? t('cook.start') : t('cook.nextA11y', { n: page, total: steps.length })
              }
              style={styles.nextBtn}
            />
          </View>
        )
      }
    >
      {content}
      <BottomSheet visible={showIngredients} onClose={() => setShowIngredients(false)} title={t('cook.ingredients')}>
        {ingredientList}
      </BottomSheet>
      <BottomSheet
        visible={confirmExit}
        onClose={() => setConfirmExit(false)}
        title={t('cook.exitTitle')}
        closeLabel={t('cook.keepCooking')}
      >
        <AppText style={styles.pad}>{t('cook.exitBody')}</AppText>
        <Button
          label={t('cook.exit')}
          variant="secondary"
          onPress={() => {
            setConfirmExit(false);
            router.back();
          }}
        />
      </BottomSheet>
    </Screen>
  );
}

const styles = StyleSheet.create({
  track: { height: 4, borderRadius: 2, overflow: 'hidden' },
  bar: { height: 4 },
  awake: { paddingVertical: 4 },
  scrollCenter: { flexGrow: 1, justifyContent: 'center', paddingVertical: space.lg, gap: space.md },
  pad: { marginBottom: space.md },
  centerText: { textAlign: 'center' },
  stars: { flexDirection: 'row', justifyContent: 'center', marginBottom: space.lg },
  ingRow: { flexDirection: 'row', alignItems: 'center', minHeight: 56, gap: space.md },
  ingText: { flex: 1, fontSize: 22, lineHeight: 30, fontWeight: '500' },
  struck: { textDecorationLine: 'line-through' },
  stepArea: { flex: 1, maxWidth: MAX_WIDTH, width: '100%' },
  stepScroll: { flexGrow: 1, paddingVertical: space.lg },
  tapArea: { flexGrow: 1, justifyContent: 'center' },
  nav: { flexDirection: 'row', gap: space.sm },
  prevBtn: { flex: 1 },
  nextBtn: { flex: 2, borderRadius: radius.pill },
});
