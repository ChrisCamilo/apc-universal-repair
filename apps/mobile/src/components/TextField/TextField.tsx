import { useRef, useState, type ComponentRef, type Ref, type RefObject } from 'react';
import { Pressable, Text as NativeText, TextInput, View, type HostInstance, type ReturnKeyTypeOptions } from 'react-native';
import { FIELD_KINDS, type FieldKind } from '@apc/ui-spec/field';
import { closeIcon, eyeIcon, searchIcon, type IconShape } from '@apc/tokens/icons';
import { useRevealField } from '../FieldScrollView/FieldScrollView';
import { CheckMark } from '../CheckMark';
import { Icon } from '../Icon/Icon';
import { FIELD_LINE_HEIGHT, TRAILING_HIT_SLOP, useSearchStyles, useStyles } from './TextField.styles';
import { useTheme } from '../../app/theme';
import { Label, Text } from '../Typography/Typography';
import { COMPONENT_TEXTS } from '@apc/domain/app-texts';
import { useMessages } from '../../app/locale';

// The pill-shaped inputs, the same as the web (see TextField.styles.ts). Each field kind sets the keyboard, autofill
// hint and capitalization (see @apc/ui-spec/field). Inside a FieldScrollView, a field that gets focus scrolls into sight
// above the keyboard, its label and message included. A field given a number of lines takes text of several lines, as
// tall as those lines.

type SearchFieldProps = {
  /** Accessible name; the search shows no visible label, so it is also the placeholder. */
  label: string;
  value: string;
  onValueChange: (value: string) => void;
  disabled?: boolean;
};
type TextFieldProps = {
  /** The input itself, e.g. to focus it. */
  ref?: Ref<ComponentRef<typeof TextInput>>;
  label: string;
  value: string;
  onValueChange: (value: string) => void;
  /** Kind of data, which sets the keyboard and autofill; a password kind adds the reveal toggle. */
  kind?: FieldKind;
  /** Leading icon from @apc/tokens/icons. */
  icon?: IconShape[];
  /** Hint shown under the field while there is no error. */
  helper?: string;
  /** Error shown under the field in the danger color; marks the field invalid. */
  error?: string;
  /** Marks the value as to check, e.g. "Conferir": it shows in the danger color, with the mark at the field's end. */
  mark?: string;
  placeholder?: string;
  disabled?: boolean;
  /** Label of the keyboard's return key, e.g. "next" to move on to the next field or "go" to send a form. */
  returnKeyType?: ReturnKeyTypeOptions;
  /** Called when the keyboard's return key is pressed. */
  onSubmitEditing?: () => void;
  /** What comes into sight with the field when it gets focus, e.g. the button under it that sends the form. */
  revealWith?: RefObject<HostInstance | null>;
  /** How many lines a field of several lines shows, e.g. a summary; without it the field is one line. */
  lines?: number;
  /** Called when the field loses focus, e.g. to fix how its text is written. */
  onBlur?: () => void;
};

export function TextField({
  ref,
  label,
  value,
  onValueChange,
  kind = 'text',
  icon,
  helper,
  error,
  mark,
  placeholder,
  disabled = false,
  returnKeyType,
  onSubmitEditing,
  revealWith,
  lines,
  onBlur,
}: TextFieldProps) {
  const { colors } = useTheme();
  const texts = useMessages(COMPONENT_TEXTS).textField;
  const { styles, ids } = useStyles();
  const [focused, setFocused] = useState(false);
  const [revealed, setRevealed] = useState(false);
  const root = useRef<HostInstance>(null);
  const revealField = useRevealField();
  const spec = FIELD_KINDS[kind];
  const isPassword = spec.type === 'password';

  return (
    <View ref={root} style={[styles.field, disabled && styles.fieldDisabled]} testID={ids.field}>
      <Label>{label}</Label>
      <View
        style={[styles.fieldRing, !!lines && styles.fieldRingMultiline, focused && (error ? styles.fieldRingError : styles.fieldRingFocused)]}
        testID={ids.fieldRing}
      >
        <View
          style={[styles.fieldFrame, !!lines && styles.fieldFrameMultiline, focused && styles.fieldFrameFocused, !!error && styles.fieldFrameError]}
          testID={ids.fieldFrame}
        >
          {icon && <Icon icon={icon} color={colors.textMuted} />}
          <TextInput
            ref={ref}
            value={value}
            onChangeText={onValueChange}
            returnKeyType={returnKeyType}
            onSubmitEditing={onSubmitEditing}
            placeholder={placeholder}
            placeholderTextColor={colors.textMuted}
            editable={!disabled}
            secureTextEntry={isPassword && !revealed}
            keyboardType={spec.keyboardType}
            autoComplete={spec.nativeAutoComplete}
            textContentType={spec.textContentType}
            autoCapitalize={spec.autoCapitalize}
            autoCorrect={kind === 'text'}
            accessibilityLabel={label}
            accessibilityHint={[mark, error ?? helper].filter(Boolean).join('. ') || undefined}
            onFocus={() => {
              setFocused(true);
              revealField(root.current, revealWith?.current);
            }}
            onBlur={() => {
              setFocused(false);
              onBlur?.();
            }}
            multiline={!!lines}
            numberOfLines={lines}
            style={[styles.fieldInput, !!mark && styles.fieldInputCheck, !!lines && [styles.fieldInputMultiline, { minHeight: lines * FIELD_LINE_HEIGHT }]]}
            testID={ids.fieldInput}
          />
          {mark && <CheckMark>{mark}</CheckMark>}
          {isPassword && (
            <Pressable
              accessibilityRole="button"
              accessibilityLabel={revealed ? texts.hidePassword : texts.showPassword}
              accessibilityState={{ checked: revealed, disabled }}
              disabled={disabled}
              hitSlop={TRAILING_HIT_SLOP}
              onPress={() => setRevealed((shown) => !shown)}
              style={styles.toggle}
              testID={ids.toggle}
            >
              <Icon icon={eyeIcon} color={colors.textMuted} />
            </Pressable>
          )}
        </View>
      </View>
      {error ? (
        <NativeText accessibilityLiveRegion="polite" style={styles.fieldError} testID={ids.fieldError}>
          {error}
        </NativeText>
      ) : (
        helper && (
          <Text size="sm" tone="muted">
            {helper}
          </Text>
        )
      )}
    </View>
  );
}

export function SearchField({ label, value, onValueChange, disabled = false }: SearchFieldProps) {
  const { colors } = useTheme();
  const texts = useMessages(COMPONENT_TEXTS).textField;
  const { styles, ids } = useSearchStyles();
  const input = useRef<ComponentRef<typeof TextInput>>(null);
  const root = useRef<HostInstance>(null);
  const revealField = useRevealField();
  const [focused, setFocused] = useState(false);
  const spec = FIELD_KINDS.search;

  return (
    <View ref={root} style={[styles.fieldRing, focused && styles.fieldRingFocused, disabled && styles.fieldDisabled]} testID={ids.fieldRing}>
      <View style={[styles.fieldFrame, focused && styles.fieldFrameFocused]} testID={ids.fieldFrame}>
        <Icon icon={searchIcon} color={colors.textMuted} />
        <TextInput
          ref={input}
          value={value}
          onChangeText={onValueChange}
          placeholder={label}
          placeholderTextColor={colors.textMuted}
          editable={!disabled}
          keyboardType={spec.keyboardType}
          autoComplete={spec.nativeAutoComplete}
          textContentType={spec.textContentType}
          autoCapitalize={spec.autoCapitalize}
          autoCorrect={false}
          returnKeyType="search"
          accessibilityLabel={label}
          onFocus={() => {
            setFocused(true);
            revealField(root.current);
          }}
          onBlur={() => setFocused(false)}
          style={styles.fieldInput}
          testID={ids.fieldInput}
        />
        {value !== '' && !disabled && (
          <Pressable
            accessibilityRole="button"
            accessibilityLabel={texts.clearSearch}
            hitSlop={TRAILING_HIT_SLOP}
            onPress={() => {
              onValueChange('');
              input.current?.focus();
            }}
            style={styles.clear}
            testID={ids.clear}
          >
            <Icon icon={closeIcon} color={colors.textMuted} />
          </Pressable>
        )}
      </View>
    </View>
  );
}
