import AsyncStorage from '@react-native-async-storage/async-storage';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { useEffect, useMemo, useState } from 'react';
import { Pressable, StyleSheet, Switch, View } from 'react-native';
import {
  AppText,
  BottomSheet,
  Button,
  Chip,
  EmptyState,
  ErrorBanner,
  IconButton,
  InfoBanner,
  Screen,
  ScreenHeader,
  SkeletonList,
  TextField,
} from '@/components';
import { useData } from '@/features/data/DataProvider';
import {
  emptyForm,
  formFromRecipe,
  formToInput,
  missingParts,
  parseMinutes,
  setRaw,
  type FormState,
} from '@/features/recipes/formState';
import { splitLines } from '@/features/recipes/ingredients';
import { MEAL_TYPES } from '@/config/mealTypes';
import { TAGS, TAG_EMOJI } from '@/config/tags';
import { t, tDynamic } from '@/i18n';
import { space, useColors } from '@/theme';

const QUICK_TIMES = [15, 30, 45, 60];
const draftKey = (id: string | undefined) => `recetario.formdraft.v1.${id ?? 'new'}`;

function move<T>(list: T[], from: number, to: number): T[] {
  if (to < 0 || to >= list.length) return list;
  const copy = [...list];
  const [item] = copy.splice(from, 1);
  copy.splice(to, 0, item as T);
  return copy;
}

export default function EditRecipeScreen() {
  const { id } = useLocalSearchParams<{ id?: string }>();
  const router = useRouter();
  const c = useColors();
  const { status, reload, getRecipe, saveRecipe } = useData();
  const original = id ? getRecipe(id) : undefined;

  const [form, setForm] = useState<FormState | null>(null);
  const [initialJson, setInitialJson] = useState('');
  const [recovered, setRecovered] = useState(false);
  const [titleError, setTitleError] = useState(false);
  const [saving, setSaving] = useState(false);
  const [saveError, setSaveError] = useState(false);
  const [confirmDiscard, setConfirmDiscard] = useState(false);

  // Carga inicial del formulario (receta existente o vacío) y recuperación del borrador local.
  useEffect(() => {
    if (form !== null || status !== 'ready') return;
    if (id && !original) return;
    const base = original ? formFromRecipe(original) : emptyForm();
    const baseJson = JSON.stringify(base);
    let cancelled = false;
    AsyncStorage.getItem(draftKey(id))
      .then((raw) => {
        if (cancelled) return;
        setInitialJson(baseJson);
        if (raw && raw !== baseJson) {
          try {
            setForm(JSON.parse(raw) as FormState);
            setRecovered(true);
            return;
          } catch {
            // borrador ilegible: se ignora
          }
        }
        setForm(base);
      })
      .catch(() => {
        if (cancelled) return;
        setInitialJson(baseJson);
        setForm(base);
      });
    return () => {
      cancelled = true;
    };
  }, [form, status, id, original]);

  const dirty = form !== null && JSON.stringify(form) !== initialJson;

  // Autoguardado local del borrador ("nunca perder lo escrito").
  useEffect(() => {
    if (!form || !dirty) return;
    const timer = setTimeout(() => {
      void AsyncStorage.setItem(draftKey(id), JSON.stringify(form)).catch(() => undefined);
    }, 800);
    return () => clearTimeout(timer);
  }, [form, dirty, id]);

  const missing = useMemo(() => (form ? missingParts(form) : []), [form]);

  if (status === 'loading' || (status === 'ready' && form === null && (!id || original))) {
    return (
      <Screen header={<ScreenHeader backIcon="close" />}>
        <SkeletonList count={3} height={96} />
      </Screen>
    );
  }
  if (status === 'error') {
    return (
      <Screen header={<ScreenHeader backIcon="close" />}>
        <ErrorBanner message={t('error.load')} onRetry={reload} />
      </Screen>
    );
  }
  if (!form) {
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

  const patch = (p: Partial<FormState>) => setForm({ ...form, ...p });
  const toggleIn = <T,>(list: T[], v: T): T[] => (list.includes(v) ? list.filter((x) => x !== v) : [...list, v]);

  const leave = () => {
    void AsyncStorage.removeItem(draftKey(id)).catch(() => undefined);
  };

  const requestClose = () => {
    if (dirty) setConfirmDiscard(true);
    else if (router.canGoBack()) router.back();
    else router.replace('/recetas');
  };

  const save = async () => {
    if (!form.title.trim()) {
      setTitleError(true);
      return;
    }
    setSaving(true);
    setSaveError(false);
    try {
      const saved = await saveRecipe(formToInput(form, original));
      leave();
      if (original && router.canGoBack()) router.back();
      else router.replace({ pathname: '/recipe/[id]', params: { id: saved.id } });
    } catch {
      setSaveError(true);
      setSaving(false);
    }
  };

  const minutes = parseMinutes(form.timeMinutes);
  const setMinutes = (n: number) => patch({ timeMinutes: String(Math.max(0, n)) });

  return (
    <Screen
      header={
        <ScreenHeader
          backIcon="close"
          onBack={requestClose}
          title={original ? t('edit.titleEdit') : t('edit.titleNew')}
        />
      }
      footer={<Button label={t('common.save')} loading={saving} onPress={() => void save()} />}
    >
      {recovered ? <InfoBanner icon="refresh" message={t('edit.recovered')} /> : null}
      {saveError ? <ErrorBanner message={t('edit.saveError')} onRetry={() => void save()} /> : null}
      {missing.length > 0 ? (
        <InfoBanner
          icon="alert-circle-outline"
          message={t('edit.missing', { list: missing.map((m) => tDynamic(`edit.missing.${m}`)).join(', ') })}
        />
      ) : null}

      <TextField
        label={t('edit.name')}
        value={form.title}
        onChangeText={(title) => {
          patch({ title });
          if (title.trim()) setTitleError(false);
        }}
        error={titleError ? t('edit.nameRequired') : undefined}
        autoFocus={!original}
      />

      <Label text={t('edit.meal')} />
      <View style={styles.chips}>
        {MEAL_TYPES.map((m) => (
          <Chip
            key={m}
            label={tDynamic(`meal.${m}`)}
            selected={form.mealTypes.includes(m)}
            onPress={() => patch({ mealTypes: toggleIn(form.mealTypes, m) })}
          />
        ))}
      </View>

      <Label text={t('edit.tags')} />
      <View style={styles.chips}>
        {TAGS.map((tag) => (
          <Chip
            key={tag}
            emoji={TAG_EMOJI[tag]}
            label={tDynamic(`tag.${tag}`)}
            selected={form.tags.includes(tag)}
            onPress={() => patch({ tags: toggleIn(form.tags, tag) })}
          />
        ))}
      </View>

      <Label text={t('edit.time')} />
      <View style={styles.timeRow}>
        <IconButton icon="remove-circle-outline" label={t('edit.minus5')} onPress={() => setMinutes((minutes ?? 0) - 5)} />
        <TextField
          value={form.timeMinutes}
          onChangeText={(v) => patch({ timeMinutes: v.replace(/[^0-9]/g, '') })}
          keyboardType="number-pad"
          accessibilityLabel={t('edit.time')}
          style={styles.timeInput}
        />
        <IconButton icon="add-circle-outline" label={t('edit.plus5')} onPress={() => setMinutes((minutes ?? 0) + 5)} />
      </View>
      <View style={[styles.chips, styles.gapBottom]}>
        {QUICK_TIMES.map((n) => (
          <Chip
            key={n}
            label={t('time.minutes', { n })}
            selected={minutes === n}
            onPress={() => setMinutes(n)}
          />
        ))}
      </View>
      <TextField label={t('edit.timeNote')} value={form.timeNote} onChangeText={(timeNote) => patch({ timeNote })} />
      <TextField label={t('edit.servings')} value={form.servings} onChangeText={(servings) => patch({ servings })} />

      <AppText variant="cardTitle" accessibilityRole="header" style={styles.section}>
        {t('recipe.ingredients')}
      </AppText>
      {form.ingredients.map((row, i) => (
        <View key={i} style={styles.listRow}>
          <View style={styles.flex}>
            <TextField
              value={row.raw}
              accessibilityLabel={t('edit.ingredientN', { n: i + 1 })}
              placeholder={t('edit.ingredientPlaceholder')}
              onChangeText={(text) => {
                const lines = splitLines(text);
                if (lines.length > 1) {
                  // Pegado de varias líneas: cada una pasa a ser una fila
                  const rows = lines.map((raw) => setRaw({ ...row, raw: '', name: '' }, raw));
                  patch({ ingredients: [...form.ingredients.slice(0, i), ...rows, ...form.ingredients.slice(i + 1)] });
                } else {
                  patch({ ingredients: form.ingredients.map((r, j) => (j === i ? setRaw(r, text) : r)) });
                }
              }}
              multiline
              style={styles.rowInput}
            />
          </View>
          <RowActions
            index={i}
            total={form.ingredients.length}
            onMove={(to) => patch({ ingredients: move(form.ingredients, i, to) })}
            onDelete={() => patch({ ingredients: form.ingredients.filter((_, j) => j !== i) })}
          />
        </View>
      ))}
      <Button
        label={t('edit.addIngredient')}
        variant="secondary"
        height={48}
        onPress={() =>
          patch({
            ingredients: [
              ...form.ingredients,
              { raw: '', name: '', groupName: '', optional: false, addedByAi: false },
            ],
          })
        }
      />

      <AppText variant="cardTitle" accessibilityRole="header" style={styles.section}>
        {t('recipe.steps')}
      </AppText>
      {form.steps.map((row, i) => (
        <View key={i} style={styles.listRow}>
          <View style={styles.flex}>
            <TextField
              value={row.text}
              accessibilityLabel={t('edit.stepN', { n: i + 1 })}
              placeholder={t('edit.stepPlaceholder')}
              onChangeText={(text) =>
                patch({ steps: form.steps.map((s, j) => (j === i ? { ...s, text } : s)) })
              }
              multiline
              style={styles.rowInput}
            />
          </View>
          <RowActions
            index={i}
            total={form.steps.length}
            onMove={(to) => patch({ steps: move(form.steps, i, to) })}
            onDelete={() => patch({ steps: form.steps.filter((_, j) => j !== i) })}
          />
        </View>
      ))}
      <Button
        label={t('edit.addStep')}
        variant="secondary"
        height={48}
        onPress={() => patch({ steps: [...form.steps, { text: '', addedByAi: false }] })}
      />

      <View style={styles.sectionGap} />
      <TextField label={t('recipe.notes')} value={form.notes} onChangeText={(notes) => patch({ notes })} multiline />
      <TextField
        label={t('edit.sourceUrl')}
        value={form.sourceUrl}
        onChangeText={(sourceUrl) => patch({ sourceUrl })}
        autoCapitalize="none"
        keyboardType="url"
      />
      <TextField
        label={t('edit.openQuestion')}
        value={form.openQuestion}
        onChangeText={(openQuestion) => patch({ openQuestion })}
        multiline
      />

      <Pressable
        accessibilityRole="switch"
        accessibilityState={{ checked: form.complete }}
        accessibilityLabel={t('edit.complete')}
        onPress={() => patch({ complete: !form.complete })}
        style={styles.switchRow}
      >
        <View style={styles.flex}>
          <AppText variant="bodyStrong">{t('edit.complete')}</AppText>
          <AppText variant="secondary" muted>
            {missing.length === 0 ? t('edit.completeHintReady') : t('edit.completeHint')}
          </AppText>
        </View>
        <Switch
          value={form.complete}
          onValueChange={(complete) => patch({ complete })}
          trackColor={{ true: c.primary, false: c.borderStrong }}
          accessibilityLabel={t('edit.complete')}
        />
      </Pressable>

      <BottomSheet
        visible={confirmDiscard}
        onClose={() => setConfirmDiscard(false)}
        title={t('edit.discardTitle')}
        closeLabel={t('edit.keepEditing')}
      >
        <Button
          label={t('edit.discard')}
          variant="danger"
          onPress={() => {
            setConfirmDiscard(false);
            leave();
            if (router.canGoBack()) router.back();
            else router.replace('/recetas');
          }}
        />
      </BottomSheet>
    </Screen>
  );
}

function Label({ text }: { text: string }) {
  return (
    <AppText variant="secondary" muted style={styles.label}>
      {text}
    </AppText>
  );
}

function RowActions({
  index,
  total,
  onMove,
  onDelete,
}: {
  index: number;
  total: number;
  onMove: (to: number) => void;
  onDelete: () => void;
}) {
  const c = useColors();
  return (
    <View style={styles.rowActions}>
      <IconButton icon="chevron-up" label={t('edit.moveUp')} disabled={index === 0} onPress={() => onMove(index - 1)} />
      <IconButton
        icon="chevron-down"
        label={t('edit.moveDown')}
        disabled={index === total - 1}
        onPress={() => onMove(index + 1)}
      />
      <IconButton icon="trash-outline" label={t('edit.deleteRow')} color={c.danger} onPress={onDelete} />
    </View>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: space.sm, marginBottom: space.md },
  gapBottom: { marginBottom: space.md },
  label: { marginBottom: space.xs },
  timeRow: { flexDirection: 'row', alignItems: 'center', gap: space.sm },
  timeInput: { textAlign: 'center', minWidth: 80 },
  section: { marginTop: space.xl, marginBottom: space.sm },
  sectionGap: { height: space.xl },
  listRow: { flexDirection: 'row', alignItems: 'flex-start', gap: space.xs },
  rowInput: { minHeight: 48 },
  rowActions: { flexDirection: 'row', flexWrap: 'wrap', width: 96, justifyContent: 'flex-end' },
  switchRow: { flexDirection: 'row', alignItems: 'center', gap: space.md, minHeight: 64, marginTop: space.md },
});
