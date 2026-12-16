import { Text, View } from 'react-native';
import type { ItemSection } from '@apc/domain/item-sections';
import { swatchColor, useStyles } from './SectionSwatch.styles';

// A section's swatch: its number as written, its first letter, or a dash, in white on its color. The section's name is
// always written beside it, so screen readers skip it.

/** The swatch of a section, beside its name. */
export function SectionSwatch({ section }: { section: Pick<ItemSection, 'label' | 'color'> }) {
  const { styles, ids } = useStyles();
  return (
    <View
      accessibilityElementsHidden
      importantForAccessibility="no-hide-descendants"
      style={[styles.base, swatchColor(section.color)]}
      testID={ids.base}
    >
      <Text numberOfLines={1} style={styles.label} testID={ids.label}>
        {section.label}
      </Text>
    </View>
  );
}
