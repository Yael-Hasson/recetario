import { useMemo, useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { AppText, BottomSheet, Button, RecipeCard, TextField, formatMinutes } from '@/components';
import { useData } from '@/features/data/DataProvider';
import { summarizeReasons } from '@/features/recommend/ProposalCard';
import type { Proposal } from '@/features/recommend/recommend';
import { filterRecipes, NO_FILTERS } from '@/features/recipes/filter';
import type { MealSlot } from '@/config/mealTypes';
import { toISODate } from '@/lib/dates';
import { t } from '@/i18n';
import { space, useColors } from '@/theme';
import { findEntry, suggestForSlot } from './week';

export type SlotTarget = { day: Date; slot: MealSlot; mode: 'menu' | 'suggest' };

type Props = {
  target: SlotTarget | null;
  onClose: () => void;
  onViewRecipe: (id: string) => void;
};

/** Hoja inferior de un hueco: sugerir, elegir de mis recetas o vaciar. */
export function SlotSheet({ target, onClose, onViewRecipe }: Props) {
  const title = target
    ? `${target.day.toLocaleDateString('es-ES', { weekday: 'long', day: 'numeric' })} · ${t(
        target.slot === 'lunch' ? 'slot.lunch' : 'slot.dinner',
      )}`
    : '';
  return (
    <BottomSheet visible={target !== null} onClose={onClose} title={title}>
      {target ? (
        <SlotContent
          key={`${toISODate(target.day)}|${target.slot}|${target.mode}`}
          target={target}
          onClose={onClose}
          onViewRecipe={onViewRecipe}
        />
      ) : null}
    </BottomSheet>
  );
}

function SlotContent({ target, onClose, onViewRecipe }: Props & { target: SlotTarget }) {
  const c = useColors();
  const { recipes, menu, cookLog, profile, setMenuEntry, getRecipe } = useData();
  const base = useMemo(
    () => ({
      goals: profile.goals,
      trainingDays: profile.trainingDays,
      allergies: profile.allergies,
      cookLog,
    }),
    [profile, cookLog],
  );

  const [mode, setMode] = useState<'menu' | 'suggest' | 'pick'>(target.mode);
  const [proposal, setProposal] = useState<Proposal | undefined>(() =>
    target.mode === 'suggest' ? suggestForSlot(recipes, menu, target.day, target.slot, base) : undefined,
  );
  const [seen, setSeen] = useState<string[]>(() => (proposal ? [proposal.recipe.id] : []));
  const [none, setNone] = useState(() => target.mode === 'suggest' && !proposal);
  const [query, setQuery] = useState('');
  const [error, setError] = useState(false);

  const suggest = (exclude: string[]) => {
    const next = suggestForSlot(recipes, menu, target.day, target.slot, base, exclude);
    if (next) {
      setProposal(next);
      setSeen([...exclude, next.recipe.id]);
      setNone(false);
    } else {
      setNone(true);
    }
  };

  const place = async (recipeId: string | null) => {
    setError(false);
    try {
      await setMenuEntry(toISODate(target.day), target.slot, recipeId);
      onClose();
    } catch {
      setError(true);
    }
  };

  const entry = findEntry(menu, toISODate(target.day), target.slot);
  const current = entry ? getRecipe(entry.recipeId) : undefined;
  const picks = useMemo(() => filterRecipes(recipes, { ...NO_FILTERS, query }), [recipes, query]);

  return (
    <View>
      {error ? <AppText color={c.danger}>{t('error.generic')}</AppText> : null}
      {mode === 'menu' ? (
        <View style={styles.stack}>
          {current ? <AppText variant="bodyStrong">{current.title}</AppText> : null}
          <Button
            label={t('menu.suggestMe')}
            onPress={() => {
              setMode('suggest');
              suggest([]);
            }}
          />
          <Button label={t('menu.pick')} variant="secondary" onPress={() => setMode('pick')} />
          {current ? (
            <>
              <Button
                label={t('today.view')}
                variant="text"
                height={48}
                onPress={() => {
                  onClose();
                  onViewRecipe(current.id);
                }}
              />
              <Button label={t('menu.clear')} variant="text" height={48} onPress={() => void place(null)} />
            </>
          ) : null}
        </View>
      ) : null}

      {mode === 'suggest' ? (
        <View style={styles.stack} accessibilityLiveRegion="polite">
          {proposal ? (
            <>
              <AppText variant="cardTitle">{proposal.recipe.title}</AppText>
              {proposal.recipe.timeMinutes !== null ? (
                <AppText muted>{formatMinutes(proposal.recipe.timeMinutes)}</AppText>
              ) : null}
              <AppText variant="secondary" muted>
                {summarizeReasons(proposal.reasons)}
              </AppText>
              <Button label={t('menu.putHere')} onPress={() => void place(proposal.recipe.id)} />
            </>
          ) : null}
          {none ? <AppText>{proposal ? t('menu.noMoreSuggestions') : t('menu.noSuggestions')}</AppText> : null}
          {proposal ? (
            <Button label={t('today.another')} variant="secondary" disabled={none} onPress={() => suggest(seen)} />
          ) : null}
          <Button label={t('menu.pick')} variant="text" height={48} onPress={() => setMode('pick')} />
        </View>
      ) : null}

      {mode === 'pick' ? (
        <View>
          <TextField label={t('recipes.search')} value={query} onChangeText={setQuery} autoFocus />
          {picks.length === 0 ? <AppText muted>{t('recipes.noResults')}</AppText> : null}
          {picks.map((r) => (
            <RecipeCard key={r.id} recipe={r} onPress={() => void place(r.id)} />
          ))}
        </View>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  stack: { gap: space.sm, paddingBottom: space.sm },
});
