/**
 * @format
 */

import React from 'react';
import { StyleSheet, Text, TextInput } from 'react-native';
import ReactTestRenderer from 'react-test-renderer';
import { MODES, STYLES, THEME_STORAGE_KEYS, themes } from '@apc/tokens/theme';
import { themeStorage, ThemeProvider } from '../../app/theme';
import { Combobox } from '../Combobox';
import { TextField } from '../TextField';

for (const style of STYLES) {
  for (const mode of MODES) {
    // Renders a text field and a combobox with a value still to check, and a field with nothing to check, in one style
    // and mode, and checks the first two show the value and "Conferir" in the danger color and say it to screen
    // readers, with their message after it, and the last one shows neither.
    test(`Mobile: a value to check shows in danger with its mark in ${style}/${mode}`, async () => {
      const { colors } = themes[style][mode];
      await themeStorage.setMany({ [THEME_STORAGE_KEYS.style]: style, [THEME_STORAGE_KEYS.mode]: mode });
      let tree: ReactTestRenderer.ReactTestRenderer | undefined;
      await ReactTestRenderer.act(async () => {
        tree = ReactTestRenderer.create(
          <ThemeProvider>
            <TextField label="Código" value="CT-488" onValueChange={() => {}} mark="Conferir" />
            <Combobox
              label="Marca"
              value="Gates"
              onValueChange={() => {}}
              options={['Gates']}
              noun="marca"
              toggleLabel="Mostrar marcas"
              emptyLabel="Nenhuma marca"
              mark="Conferir"
              error="Escolha uma marca."
            />
            <TextField label="Local" value="A-2" onValueChange={() => {}} />
          </ThemeProvider>,
        );
      });
      const inputs = tree!.root.findAllByType(TextInput);
      expect(inputs.map((input) => StyleSheet.flatten(input.props.style).color)).toEqual([colors.danger, colors.danger, colors.text]);
      expect(inputs.map((input) => input.props.accessibilityHint)).toEqual(['Conferir', 'Conferir. Escolha uma marca.', undefined]);
      const marks = tree!.root.findAll((n) => n.type === Text && n.props.testID === 'common.check-mark');
      expect(marks.map((mark) => mark.props.children)).toEqual(['Conferir', 'Conferir']);
      const look = StyleSheet.flatten(marks[0].props.style);
      expect([look.color, look.borderColor]).toEqual([colors.danger, colors.danger]);
      await ReactTestRenderer.act(async () => tree!.unmount());
    });
  }
}
