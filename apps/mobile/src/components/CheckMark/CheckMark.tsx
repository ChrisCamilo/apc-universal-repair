import { Text } from 'react-native';
import { useStyles } from './CheckMark.styles';

// What says in words that a value is still to check, beside it, such as a part's code no one has read on the shelf yet,
// the same as the web's; the value itself shows in the danger color.

type CheckMarkProps = {
  /** What it says, e.g. "Conferir". */
  children: string;
};

export function CheckMark({ children }: CheckMarkProps) {
  const { styles, ids } = useStyles();
  return (
    <Text numberOfLines={1} style={styles.mark} testID={ids.mark}>
      {children}
    </Text>
  );
}
