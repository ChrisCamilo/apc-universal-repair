import { Pressable, Text as RNText, View } from 'react-native';
import { INVENTORY_SCREEN_TEXTS } from '@apc/domain/inventory-texts';
import { sectionName } from '@apc/domain/item-sections';
import { checkIcon, ICON_SIZES } from '@apc/tokens/icons';
import { useLocale } from '../../../app/locale';
import { useTheme } from '../../../app/theme';
import { Button } from '../../../components/Button';
import { Icon } from '../../../components/Icon';
import { Switch } from '../../../components/Switch';
import { Text } from '../../../components/Typography';
import { SectionSwatch } from '../browse/SectionSwatch';
import { useStyles } from './SectionPicker.styles';
import type { SectionChoice } from './useSectionChoice';

// The sections of the whole stock to choose from, the same as the web's on a phone, for the printed cards and the
// spreadsheet: each a checkbox with its swatch and its count of items, "Todas" and "Nenhuma", and whether the parts
// with no stock go too. Above them it counts what goes, as its dialog words it, and says when a section chosen is left
// out for having no part in stock.

type SectionPickerProps = {
  choice: SectionChoice;
  /** What the sections are chosen for, e.g. "Seções para imprimir". */
  label: string;
  /** What it says with no part in stock. */
  empty: string;
  /** What goes, counted, while a section is chosen. */
  totals: string;
  /** Says how many sections chosen are left out. */
  leftOut: (count: number) => string;
};

export function SectionPicker({ choice, label, empty, totals, leftOut }: SectionPickerProps) {
  const { locale } = useLocale();
  const { colors } = useTheme();
  const { sections: texts } = INVENTORY_SCREEN_TEXTS[locale];
  const { styles, ids } = useStyles();
  const { sections, chosen, choose, counts } = choice;
  const without = chosen.size - choice.cards.length;

  if (sections.length === 0) {
    return (
      <Text size="sm" tone="muted">
        {empty}
      </Text>
    );
  }
  return (
    <View style={styles.base} testID={ids.base}>
      <Switch checked={choice.outOfStock} onCheckedChange={choice.setOutOfStock}>
        {texts.cards.outOfStock}
      </Switch>
      <View accessibilityLiveRegion="polite" style={styles.totals} testID={ids.totals}>
        <RNText style={styles.total} testID={ids.total}>
          {chosen.size === 0 ? texts.noneChosen.title : totals}
        </RNText>
        {without > 0 && (
          <RNText style={styles.leftOut} testID={ids.leftOut}>
            {leftOut(without)}
          </RNText>
        )}
      </View>
      <View style={styles.choices} testID={ids.choices}>
        <Button variant="ghost" size="sm" onPress={() => choose(null)}>
          {texts.all}
        </Button>
        <Button variant="ghost" size="sm" onPress={() => choose(new Set())}>
          {texts.none}
        </Button>
      </View>
      <View role="group" accessibilityLabel={label} style={styles.sections} testID={ids.sections}>
        {sections.map((section) => {
          const name = sectionName(section, locale);
          const count = counts.get(section.key) ?? 0;
          const checked = chosen.has(section.key);
          return (
            <Pressable
              key={section.key}
              accessibilityRole="checkbox"
              accessibilityLabel={texts.chip(name, count)}
              accessibilityState={{ checked }}
              onPress={() => choose(new Set(checked ? [...chosen].filter((key) => key !== section.key) : [...chosen, section.key]))}
              style={({ pressed }) => [styles.section, checked && styles.sectionOn, pressed && styles.sectionPressed]}
              testID={ids.section}
            >
              <View style={[styles.box, checked && styles.boxOn]} testID={ids.box}>
                {checked && <Icon icon={checkIcon} size={ICON_SIZES.label} color={colors.onAccent} />}
              </View>
              <SectionSwatch section={section} />
              <RNText numberOfLines={1} style={styles.name} testID={ids.name}>
                {name}
              </RNText>
              <RNText style={styles.count} testID={ids.count}>
                {texts.count(count)}
              </RNText>
            </Pressable>
          );
        })}
      </View>
    </View>
  );
}
