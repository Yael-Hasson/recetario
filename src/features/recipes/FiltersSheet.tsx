import { StyleSheet, View } from 'react-native';
import { AppText, BottomSheet, Button, Chip } from '@/components';
import { MEAL_TYPES } from '@/config/mealTypes';
import { TAGS, TAG_EMOJI } from '@/config/tags';
import { t, tDynamic } from '@/i18n';
import { space } from '@/theme';
import { NO_FILTERS, type RecipeFilters, type StatusFilter, type TimeFilter } from './filter';

const TIMES: { value: TimeFilter; label: string }[] = [
  { value: 15, label: '≤ 15' },
  { value: 30, label: '≤ 30' },
  { value: 60, label: '≤ 60' },
  { value: null, label: '' },
];
const STATUSES: StatusFilter[] = ['all', 'complete', 'incomplete', 'web'];

type Props = {
  visible: boolean;
  onClose: () => void;
  filters: RecipeFilters;
  onChange: (f: RecipeFilters) => void;
  resultCount: number;
};

export function FiltersSheet({ visible, onClose, filters, onChange, resultCount }: Props) {
  const toggleTag = (tag: (typeof TAGS)[number]) =>
    onChange({
      ...filters,
      tags: filters.tags.includes(tag) ? filters.tags.filter((x) => x !== tag) : [...filters.tags, tag],
    });

  return (
    <BottomSheet
      visible={visible}
      onClose={onClose}
      title={t('filters.title')}
      closeLabel={t('filters.show', { n: resultCount })}
    >
      <Section title={t('filters.tag')} hint={t('filters.tagHint')}>
        {TAGS.map((tag) => (
          <Chip
            key={tag}
            emoji={TAG_EMOJI[tag]}
            label={tDynamic(`tag.${tag}`)}
            selected={filters.tags.includes(tag)}
            onPress={() => toggleTag(tag)}
          />
        ))}
      </Section>
      <Section title={t('filters.time')}>
        {TIMES.map((o) => (
          <Chip
            key={String(o.value)}
            label={o.value === null ? t('filters.noLimit') : o.label}
            selected={filters.maxMinutes === o.value}
            onPress={() => onChange({ ...filters, maxMinutes: o.value })}
          />
        ))}
      </Section>
      <Section title={t('filters.meal')}>
        <Chip label={t('filters.all')} selected={filters.mealType === null} onPress={() => onChange({ ...filters, mealType: null })} />
        {MEAL_TYPES.map((m) => (
          <Chip
            key={m}
            label={tDynamic(`meal.${m}`)}
            selected={filters.mealType === m}
            onPress={() => onChange({ ...filters, mealType: m })}
          />
        ))}
      </Section>
      <Section title={t('filters.status')}>
        {STATUSES.map((s) => (
          <Chip
            key={s}
            label={tDynamic(`filters.status.${s}`)}
            selected={filters.status === s}
            onPress={() => onChange({ ...filters, status: s })}
          />
        ))}
      </Section>
      <Button
        label={t('filters.clear')}
        variant="secondary"
        height={48}
        onPress={() => onChange({ ...NO_FILTERS, query: filters.query })}
      />
    </BottomSheet>
  );
}

function Section({ title, hint, children }: { title: string; hint?: string; children: React.ReactNode }) {
  return (
    <View style={styles.section}>
      <AppText variant="bodyStrong" accessibilityRole="header">
        {title}
      </AppText>
      {hint ? (
        <AppText variant="secondary" muted>
          {hint}
        </AppText>
      ) : null}
      <View style={styles.row}>{children}</View>
    </View>
  );
}

const styles = StyleSheet.create({
  section: { marginBottom: space.lg, gap: space.sm },
  row: { flexDirection: 'row', flexWrap: 'wrap', gap: space.sm },
});
