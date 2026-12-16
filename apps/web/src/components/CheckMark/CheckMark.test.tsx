import { MIN_DESKTOP_HEIGHT, MIN_DESKTOP_WIDTH, MIN_MOBILE_HEIGHT, MIN_MOBILE_WIDTH } from '@apc/ui-spec/screens'
import { MODES, STYLES, themes } from '@apc/tokens/theme'
import { afterEach, beforeAll, expect, test } from 'vitest'
import { page } from 'vitest/browser'
import { render } from 'vitest-browser-react'
import '../../app/fonts.ts'
import '../../index.css'
import { themeCss } from '../../app/theme.ts'
import { Button } from '../Button/Button.tsx'
import { Combobox } from '../Combobox/Combobox.tsx'
import { FieldValue } from '../FieldValue/FieldValue.tsx'
import { TextField } from '../TextField/TextField.tsx'
import { CheckMark, CheckValue } from './CheckMark.tsx'

const root = document.documentElement

/**
 * Converts a hex color to the `rgb(r, g, b)` form the browser reports for computed styles.
 * @param hex Color as `#RRGGBB`.
 * @returns The same color as `rgb(r, g, b)`.
 */
function rgb(hex: string): string {
  const [r, g, b] = [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16))
  return `rgb(${r}, ${g}, ${b})`
}

beforeAll(async () => {
  const tag = document.createElement('style')
  tag.textContent = themeCss()
  document.head.append(tag)
  await document.fonts.ready
})

afterEach(async () => {
  await page.viewport(MIN_DESKTOP_WIDTH, MIN_DESKTOP_HEIGHT)
})

for (const style of STYLES) {
  for (const mode of MODES) {
    // Shows a value to check, one with nothing to check and the mark in one style and mode, and checks the value, the
    // mark and the mark's frame take the danger color and the other value keeps the text's.
    test(`Web: the check mark follows the ${style}/${mode} theme`, async () => {
      const { colors } = themes[style][mode]
      root.dataset.style = style
      root.dataset.mode = mode
      const screen = await render(
        <p className="text-text">
          <CheckValue check>CT-488</CheckValue> <CheckMark>Conferir</CheckMark>{' '}
          <b>
            <CheckValue check={false}>94488</CheckValue>
          </b>
        </p>,
      )
      const mark = getComputedStyle(screen.getByText('Conferir').element())
      expect(mark.color).toBe(rgb(colors.danger))
      expect(mark.borderTopColor).toBe(rgb(colors.danger))
      expect(getComputedStyle(screen.getByText('CT-488').element()).color).toBe(rgb(colors.danger))
      expect(getComputedStyle(screen.getByText('94488').element()).color).toBe(rgb(colors.text))
    })
  }
}

// Shows a text field, a combobox and a value for reading to check, at both sizes, and checks each says so in words tied
// to its field, shows its value in danger and keeps the height it has without the mark, with nothing sticking out.
test('Web: a field to check says so and keeps its size', async () => {
  root.dataset.style = STYLES[0]
  root.dataset.mode = MODES[0]
  const { colors } = themes[STYLES[0]][MODES[0]]
  for (const [width, height] of [
    [MIN_DESKTOP_WIDTH, MIN_DESKTOP_HEIGHT],
    [MIN_MOBILE_WIDTH, MIN_MOBILE_HEIGHT],
  ]) {
    await page.viewport(width, height)
    const screen = await render(
      <div className="grid grid-cols-2 items-start gap-2.5">
        <TextField label="Código" value="CT-488" onValueChange={() => {}} mark="Conferir" helper="Como na caixa" />
        <TextField label="Quantidade" value="7" onValueChange={() => {}} />
        <div className="col-span-2">
          <Combobox label="Marca" value="Gates" onValueChange={() => {}} options={['Gates']} noun="marca" toggleLabel="Mostrar marcas" emptyLabel="Nenhuma" mark="Conferir" />
        </div>
        <FieldValue label="Local" value="A-2" mark="Conferir" action={<Button size="sm">Conferido</Button>} />
        <FieldValue label="Cor" value="PRETO" />
      </div>,
    )
    const code = screen.getByRole('textbox', { name: 'Código' })
    await expect.element(code).toHaveAccessibleDescription('Conferir Como na caixa')
    await expect.element(screen.getByRole('combobox', { name: 'Marca' })).toHaveAccessibleDescription('Conferir')
    await expect.element(screen.getByRole('group', { name: 'Local' })).toHaveAccessibleDescription('Conferir')
    expect(getComputedStyle(code.element()).color).toBe(rgb(colors.danger))
    expect(getComputedStyle(screen.getByText('A-2').element()).color).toBe(rgb(colors.danger))
    const frame = (name: string) => screen.getByRole('textbox', { name }).element().parentElement!.getBoundingClientRect().height
    expect(frame('Código')).toBe(frame('Quantidade'))
    const value = (text: string) => screen.getByText(text, { exact: true }).element().getBoundingClientRect()
    expect([value('A-2').top, value('A-2').height]).toEqual([value('PRETO').top, value('PRETO').height])
    expect(document.documentElement.scrollWidth).toBeLessThanOrEqual(width)
    await screen.unmount()
  }
})
