import { useState } from 'react'
import { MIN_DESKTOP_HEIGHT, MIN_DESKTOP_WIDTH, MIN_MOBILE_HEIGHT, MIN_MOBILE_WIDTH } from '@apc/ui-spec/screens'
import { MODES, STYLES, themes } from '@apc/tokens/theme'
import { beforeAll, expect, test, vi } from 'vitest'
import { page, userEvent } from 'vitest/browser'
import { render } from 'vitest-browser-react'
import '../../index.css'
import { expectOverlayAtOnce, expectOverlayMotion } from '../../test-motion.ts'
import { themeCss } from '../../app/theme.ts'
import { Menu, MenuHeader, MenuItem, MenuLabel, UserBadge } from './Menu.tsx'
import { Button } from '../Button/Button.tsx'
import { Segmented } from '../Segmented/Segmented.tsx'
import { Switch } from '../Switch/Switch.tsx'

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

beforeAll(() => {
  const tag = document.createElement('style')
  tag.textContent = themeCss()
  document.head.append(tag)
  root.dataset.style = 'eighties'
  root.dataset.mode = 'night'
})

// Opens the menu and checks the roles: a menu with checkbox, radio and plain items, the header and section
// labels shown but not focusable, the focus on the first item and the trigger lit in the accent.
test('Web: the menu opens with its items and roles', async () => {
  const screen = await render(<UserMenu onTutorial={() => {}} />)
  const trigger = screen.getByRole('button', { name: 'Menu do usuário' })
  await expect.element(trigger).toHaveAttribute('aria-haspopup', 'menu')
  await trigger.click()
  await expect.element(trigger).toHaveAttribute('aria-expanded', 'true')
  await expect.element(screen.getByRole('menu', { name: 'Menu do usuário' })).toBeVisible()
  await expect.element(screen.getByText('test.user', { exact: true }).last()).toBeVisible()
  await expect.element(screen.getByText('Aparência')).toBeVisible()
  await expect.element(screen.getByRole('menuitemcheckbox', { name: 'Modo escuro' })).toHaveFocus()
  await expect.element(screen.getByRole('menuitemradio', { name: 'GT4' })).toBeInTheDocument()
  await expect.element(screen.getByRole('group', { name: 'Tema' })).toBeInTheDocument()
  await expect.element(screen.getByRole('menuitem', { name: /Tutorial do estoque/ })).toBeInTheDocument()
  // the trigger fades to the accent with the theme's motion
  await expect.poll(() => getComputedStyle(trigger.element()).borderColor).toBe(rgb(themes.eighties.night.colors.accent))
})

// Opens a popover that holds a list as a dialog, and checks the trigger says it opens a dialog, the popover is a dialog
// with no menu or menu item in it, its action a plain button, the focus on its first control, the arrows leaving the
// focus where it is, the action closing it, and Escape closing it back to the trigger.
test('Web: a popover with more than actions opens as a dialog', async () => {
  const onSelect = vi.fn()
  const screen = await render(
    <Menu label="Notificações" popup="dialog" trigger={<span>Sino</span>}>
      <MenuHeader title="Notificações" action={<button type="button">Configurações</button>} />
      <ol aria-label="Últimas notificações">
        <li>Item salvo.</li>
      </ol>
      <MenuItem onSelect={onSelect}>Limpar</MenuItem>
    </Menu>,
  )
  const trigger = screen.getByRole('button', { name: 'Notificações' })
  await expect.element(trigger).toHaveAttribute('aria-haspopup', 'dialog')
  await trigger.click()
  const dialog = screen.getByRole('dialog', { name: 'Notificações' })
  await expect.element(dialog).toBeVisible()
  expect([screen.getByRole('menu').query(), screen.getByRole('menuitem').query()]).toEqual([null, null])
  await expect.element(dialog.getByRole('button', { name: 'Configurações' })).toHaveFocus()
  await userEvent.keyboard('{ArrowDown}')
  await expect.element(dialog.getByRole('button', { name: 'Configurações' })).toHaveFocus()
  await dialog.getByRole('button', { name: 'Limpar' }).click()
  expect(onSelect).toHaveBeenCalledOnce()
  await expect.element(dialog).not.toBeInTheDocument()

  await trigger.click()
  await userEvent.keyboard('{Escape}')
  await expect.element(dialog).not.toBeInTheDocument()
  await expect.element(trigger).toHaveFocus()
})

// Walks the items with Up and Down (wrapping around), Home and End, and checks the switch and the theme
// choice change with the keyboard while the menu stays open.
test('Web: arrows move between items and choices keep the menu open', async () => {
  const screen = await render(<UserMenu onTutorial={() => {}} />)
  await screen.getByRole('button', { name: 'Menu do usuário' }).click()
  const dark = screen.getByRole('menuitemcheckbox', { name: 'Modo escuro' })
  await userEvent.keyboard('{Enter}')
  await expect.element(dark).toHaveAttribute('aria-checked', 'false')

  await userEvent.keyboard('{ArrowDown}{ArrowDown}')
  await expect.element(screen.getByRole('menuitemradio', { name: 'GT4' })).toHaveFocus()
  await userEvent.keyboard(' ')
  await expect.element(screen.getByRole('menuitemradio', { name: 'GT4' })).toHaveAttribute('aria-checked', 'true')
  await expect.element(screen.getByRole('menu')).toBeVisible()

  await userEvent.keyboard('{End}')
  await expect.element(screen.getByRole('menuitem', { name: /Tutorial do estoque/ })).toHaveFocus()
  await userEvent.keyboard('{ArrowDown}')
  await expect.element(dark).toHaveFocus()
  await userEvent.keyboard('{ArrowUp}{Home}')
  await expect.element(dark).toHaveFocus()

  await screen.getByRole('menuitemcheckbox', { name: /Arrastar/ }).click()
  await expect.element(screen.getByRole('menuitemcheckbox', { name: /Arrastar/ })).toHaveAttribute('aria-checked', 'true')
  await expect.element(screen.getByRole('menu')).toBeVisible()
})

// Runs a plain action item and checks it runs and closes the menu, with the focus back on the trigger.
test('Web: plain items run their action and close the menu', async () => {
  const onTutorial = vi.fn()
  const screen = await render(<UserMenu onTutorial={onTutorial} />)
  const trigger = screen.getByRole('button', { name: 'Menu do usuário' })
  await trigger.click()
  await screen.getByRole('menuitem', { name: /Tutorial do estoque/ }).click()
  expect(onTutorial).toHaveBeenCalledOnce()
  await expect.element(screen.getByRole('menu')).not.toBeInTheDocument()
  await expect.element(trigger).toHaveFocus()
})

// Closes the menu with Escape, with the trigger and with a click outside, checking the focus returns to
// the trigger after Escape and the trigger.
test('Web: Escape, the trigger and a click outside close the menu', async () => {
  const screen = await render(
    <>
      <UserMenu onTutorial={() => {}} />
      <p style={{ marginTop: 640 }}>Fora do menu</p>
    </>,
  )
  const trigger = screen.getByRole('button', { name: 'Menu do usuário' })
  await trigger.click()
  await userEvent.keyboard('{Escape}')
  await expect.element(screen.getByRole('menu')).not.toBeInTheDocument()
  await expect.element(trigger).toHaveFocus()

  await trigger.click()
  await trigger.click()
  await expect.element(screen.getByRole('menu')).not.toBeInTheDocument()
  await expect.element(trigger).toHaveAttribute('aria-expanded', 'false')

  await trigger.click()
  await screen.getByText('Fora do menu').click()
  await expect.element(screen.getByRole('menu')).not.toBeInTheDocument()
})

// Opens and closes the menu with motion on, and checks the popover slides and fades in from the trigger, in the motion
// token, and back out while it leaves, inert, until its transitions end; with reduced motion, at once. The focus goes
// back to the trigger as soon as Escape closes it, either way.
test('Web: the menu slides in and out, at once with reduced motion', async () => {
  const screen = await render(<UserMenu onTutorial={() => {}} />)
  const trigger = screen.getByRole('button', { name: 'Menu do usuário' })
  const overlay = {
    open: () => trigger.click(),
    close: async () => {
      await userEvent.keyboard('{Escape}')
      await expect.element(trigger).toHaveFocus()
    },
    find: () => screen.getByTestId('common.menu.popover').element(),
    gone: () => !document.querySelector('[data-testid="common.menu.popover"]'),
  }
  await expectOverlayMotion({ ...overlay, move: 'translate' })
  await expectOverlayAtOnce(overlay)
})

// Checks the menu never gets wider than 290px or the screen minus 64px, and lines up with the trigger's end.
test('Web: the menu fits the screen under its trigger', async () => {
  const screen = await render(
    <div style={{ display: 'flex', justifyContent: 'flex-end' }}>
      <UserMenu onTutorial={() => {}} />
    </div>,
  )
  const trigger = screen.getByRole('button', { name: 'Menu do usuário' })
  await trigger.click()
  const menu = screen.getByRole('menu').element().getBoundingClientRect()
  const button = trigger.element().getBoundingClientRect()
  expect(menu.width).toBeCloseTo(Math.min(290, window.innerWidth - 64), 0)
  expect(menu.right).toBeCloseTo(button.right, 0)
  expect(menu.top).toBeGreaterThan(button.bottom)
  expect(menu.top - button.bottom).toBeLessThan(8)
})

// Puts a menu left of something else in a positioned container, lined up with the container, and checks its popover
// lines up with the container's end rather than its trigger's, and that opening and closing it are reported.
test('Web: a menu can line up with its container and reports opening and closing', async () => {
  const changes: boolean[] = []
  const screen = await render(
    <div style={{ position: 'relative', display: 'flex', justifyContent: 'flex-end', gap: 8 }}>
      <Menu label="Notificações" trigger="Sino" anchor="container" onOpenChange={(open) => changes.push(open)}>
        <MenuItem onSelect={() => {}}>Limpar notificações</MenuItem>
      </Menu>
      <span style={{ width: 120 }}>Usuário</span>
    </div>,
  )
  const trigger = screen.getByRole('button', { name: 'Notificações' })
  await trigger.click()
  const container = screen.getByText('Usuário').element().parentElement!.getBoundingClientRect()
  const menu = screen.getByRole('menu').element().getBoundingClientRect()
  expect(menu.right).toBeCloseTo(container.right, 0)
  expect(menu.right).toBeGreaterThan(trigger.element().getBoundingClientRect().right + 100)
  await userEvent.keyboard('{Escape}')
  expect(changes).toEqual([true, false])
})

// Puts a secondary menu beside a secondary button, as in a toolbar, and checks in every style and mode its trigger
// reads as the button (height, frame, face, case and tracking) and turns its frame and name to the accent while open;
// on a 360×780 phone both are 52px tall.
test('Web: a secondary menu reads as the secondary button beside it', async () => {
  const screen = await render(
    <div style={{ display: 'flex', gap: 8 }}>
      <Button variant="secondary">Novo item</Button>
      <Menu label="Mais ações" variant="secondary" trigger="Mais ações">
        <MenuItem onSelect={() => {}}>Gerenciar listas</MenuItem>
      </Menu>
    </div>,
  )
  const trigger = screen.getByRole('button', { name: 'Mais ações' })
  const button = screen.getByRole('button', { name: 'Novo item' }).element()
  const looks = (element: Element) => {
    const { borderColor, fontFamily, textTransform, letterSpacing } = getComputedStyle(element)
    return { height: element.getBoundingClientRect().height, borderColor, fontFamily, textTransform, letterSpacing }
  }
  try {
    for (const style of STYLES) {
      for (const mode of MODES) {
        root.dataset.style = style
        root.dataset.mode = mode
        // Both fade to the new theme's colors, so they are read together until they match.
        await expect
          .poll(() => [looks(trigger.element()), looks(button)], { message: `${style}/${mode}` })
          .toSatisfy(([menuLooks, buttonLooks]) => JSON.stringify(menuLooks) === JSON.stringify(buttonLooks))
        // Opened by the keyboard, so no hover lights the frame once it closes.
        trigger.element().focus()
        await userEvent.keyboard('{Enter}')
        const { accent } = themes[style][mode].colors
        await expect.poll(() => getComputedStyle(trigger.element()).borderColor, { message: `${style}/${mode} open` }).toBe(rgb(accent))
        await expect.poll(() => getComputedStyle(trigger.element()).color, { message: `${style}/${mode} open` }).toBe(rgb(accent))
        await userEvent.keyboard('{Escape}')
      }
    }
    await page.viewport(MIN_MOBILE_WIDTH, MIN_MOBILE_HEIGHT)
    await expect.poll(() => trigger.element().getBoundingClientRect().height).toBe(52)
    expect(button.getBoundingClientRect().height).toBe(52)
  } finally {
    root.dataset.style = 'eighties'
    root.dataset.mode = 'night'
    await page.viewport(MIN_DESKTOP_WIDTH, MIN_DESKTOP_HEIGHT)
  }
})

// Opens the menu on a 360×780 phone and checks the four themes sit below the "Tema" label, all inside the menu.
test('Web: on a phone the theme choice sits below its label and fits the menu', async () => {
  await page.viewport(MIN_MOBILE_WIDTH, MIN_MOBILE_HEIGHT)
  try {
    const screen = await render(<UserMenu onTutorial={() => {}} />)
    await screen.getByRole('button', { name: 'Menu do usuário' }).click()
    const menu = screen.getByRole('menu').element().getBoundingClientRect()
    const label = screen.getByText('Tema', { exact: true }).element().getBoundingClientRect()
    const choice = screen.getByRole('group', { name: 'Tema' }).element().getBoundingClientRect()
    expect(choice.top).toBeGreaterThanOrEqual(label.bottom)
    expect(choice.left).toBeGreaterThanOrEqual(menu.left)
    expect(choice.right).toBeLessThanOrEqual(menu.right)
  } finally {
    await page.viewport(MIN_DESKTOP_WIDTH, MIN_DESKTOP_HEIGHT)
  }
})

// Puts the user badge in a trigger and checks the initials sit on the accent in its contrast color, drawn by CSS
// rather than written, so the trigger's only text is the username, and hidden from screen readers since the trigger is
// already named, with the username beside them at desktop width and left out on a 360px phone.
test('Web: the user badge shows the initials, and the username only on wider screens', async () => {
  const { colors } = themes.eighties.night
  const screen = await render(<Menu label="test.user, menu do usuário" trigger={<UserBadge initials="TU" name="test.user" />}>{null}</Menu>)
  const badge = screen.getByTestId('common.user-badge.initials')
  const initials = badge.element()
  expect(getComputedStyle(initials).backgroundColor).toBe(rgb(colors.accent))
  expect(getComputedStyle(initials).color).toBe(rgb(colors.onAccent))
  expect(initials.getAttribute('aria-hidden')).toBe('true')
  expect(initials.getAttribute('data-initials')).toBe('TU')
  expect(getComputedStyle(initials, '::before').content).not.toBe('none')
  expect(screen.getByRole('button').element().textContent).toBe('test.user')
  await expect.element(screen.getByText('test.user')).toBeVisible()
  await page.viewport(MIN_MOBILE_WIDTH, MIN_MOBILE_HEIGHT)
  try {
    await expect.element(screen.getByText('test.user')).not.toBeVisible()
    await expect.element(badge).toBeVisible()
  } finally {
    await page.viewport(MIN_DESKTOP_WIDTH, MIN_DESKTOP_HEIGHT)
  }
})

function UserMenu({ onTutorial }: { onTutorial: () => void }) {
  const [dark, setDark] = useState(true)
  const [style, setStyle] = useState('eighties')
  const [reorder, setReorder] = useState(false)
  return (
    <Menu label="Menu do usuário" trigger={<span>test.user</span>}>
      <MenuHeader title="test.user" subtitle="Oficina APC" />
      <MenuLabel>Aparência</MenuLabel>
      <Switch checked={dark} onCheckedChange={setDark}>
        Modo escuro
      </Switch>
      <Segmented
        label="Tema"
        options={[
          { value: 'eighties', label: 'Anos 80' },
          { value: 'gt4', label: 'GT4' },
          { value: 'bmw90', label: 'BMW 90' },
          { value: 'fiat90', label: 'Fiat 90' },
        ]}
        value={style}
        onValueChange={setStyle}
      />
      <MenuLabel>Abas</MenuLabel>
      <Switch checked={reorder} onCheckedChange={setReorder} description="Troque a ordem pelo puxador">
        Arrastar para reordenar
      </Switch>
      <MenuItem description="Criar, procurar, editar e excluir um item de teste" onSelect={onTutorial}>
        Tutorial do estoque
      </MenuItem>
    </Menu>
  )
}
