import { SESSION_STORAGE_KEY, type SessionUser } from '@apc/domain/auth'
import { LOCALE_STORAGE_KEY } from '@apc/domain/locale'
import { playIcon } from '@apc/tokens/icons'
import { PAGE_SIZE_STORAGE_KEY } from '@apc/ui-spec/pagination'
import { MIN_DESKTOP_HEIGHT, MIN_DESKTOP_WIDTH, MIN_MOBILE_HEIGHT, MIN_MOBILE_WIDTH } from '@apc/ui-spec/screens'
import { REORDER_TABS_STORAGE_KEY } from '@apc/ui-spec/tabs'
import { THEME_STORAGE_KEYS, themes } from '@apc/tokens/theme'
import { useState, type ReactNode } from 'react'
import { MemoryRouter, Route, Routes } from 'react-router'
import { RELEASE_NOTES, RELEASE_VERSION } from 'virtual:apc-release'
import { afterEach, beforeAll, beforeEach, expect, test, vi } from 'vitest'
import { page, userEvent } from 'vitest/browser'
import { render } from 'vitest-browser-react'
import '../../index.css'
import { SessionContext } from '../auth/sessionContext.ts'
import type { DesktopBridge } from '../desktop/desktopBridge.ts'
import { ServerSettingsContext } from '../desktop/serverSettingsContext.ts'
import { themeCss } from '../../app/theme.ts'
import { LocaleProvider } from '../../app/LocaleProvider.tsx'
import { ThemeProvider } from '../../app/ThemeProvider.tsx'
import { PageSizeContext, usePageSizeChoice } from './pageSizeContext.ts'
import { TabReorderContext, useReorderChoice } from './tabReorderContext.ts'
import { TutorialsContext } from './tutorialsContext.ts'
import { UserMenu } from './UserMenu.tsx'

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
const USER: SessionUser = { id: 'user-test', username: 'test.user', displayName: 'Test User', initials: 'TU', inventoryTutorialSeen: true }

beforeAll(async () => {
  const tag = document.createElement('style')
  tag.textContent = themeCss()
  document.head.append(tag)
  await page.viewport(MIN_DESKTOP_WIDTH, MIN_DESKTOP_HEIGHT)
})

afterEach(async () => {
  delete window.apcDesktop
  await page.viewport(MIN_DESKTOP_WIDTH, MIN_DESKTOP_HEIGHT)
})

beforeEach(() => {
  localStorage.clear()
  root.dataset.style = 'eighties'
  root.dataset.mode = 'night'
  root.lang = 'pt-BR'
})

// Opens the menu and checks the trigger and the header show the logged user, the trigger named after the username it
// shows, and the menu holds dark mode (on, at night), the theme on the active style, the tab reorder choice, off until
// turned on, and the Inventory's section, with no choice of opening an item on a row's click, which the list always does.
test('Web: the user menu shows the logged user and the display preferences', async () => {
  const screen = await render(<Sample />)
  const trigger = screen.getByRole('button', { name: 'test.user, menu do usuário' })
  expect(trigger.element().textContent).toBe('test.user')
  expect(trigger.element().querySelector('[data-initials]')?.getAttribute('data-initials')).toBe('TU')
  await expect.element(trigger).toHaveAccessibleName('test.user, menu do usuário')
  await trigger.click()
  await expect.element(screen.getByRole('menu').getByText('Test User')).toBeVisible()
  await expect.element(screen.getByRole('menuitemcheckbox', { name: 'Modo escuro' })).toHaveAttribute('aria-checked', 'true')
  await expect.element(screen.getByRole('menuitemradio', { name: 'Anos 80' })).toHaveAttribute('aria-checked', 'true')
  await expect.element(screen.getByRole('menuitemcheckbox', { name: /Arrastar para reordenar/ })).toHaveAttribute('aria-checked', 'false')
  await expect.element(screen.getByRole('menu').getByText('Estoque')).toBeVisible()
  expect(screen.getByRole('menuitemcheckbox', { name: /Abrir item ao clicar na linha/ }).elements()).toHaveLength(0)
})

// Opens the menu and checks "Tutoriais" shows the play icon, its ring and triangle, in the accent.
test('Web: Tutoriais shows the play icon', async () => {
  const screen = await render(<Sample />)
  await screen.getByRole('button', { name: 'test.user, menu do usuário' }).click()
  const icon = screen.getByRole('menuitem', { name: 'Tutoriais' }).element().querySelector('svg')!
  expect(icon.querySelector('circle')).not.toBeNull()
  expect(icon.querySelector('path')!.getAttribute('d')).toBe((playIcon[1] as { d: string }).d)
  expect(getComputedStyle(icon).color).toBe(rgb(themes.eighties.night.colors.accent))
})

// Turns dark mode off and picks GT4, and checks each applies to the page and is saved at once, with the menu still
// open between the two.
test('Web: dark mode and the theme apply and are saved at once, keeping the menu open', async () => {
  const screen = await render(<Sample />)
  await screen.getByRole('button', { name: 'test.user, menu do usuário' }).click()
  await screen.getByRole('menuitemcheckbox', { name: 'Modo escuro' }).click()
  await expect.poll(() => root.dataset.mode).toBe('day')
  expect(localStorage.getItem(THEME_STORAGE_KEYS.mode)).toBe('day')
  await expect.element(screen.getByRole('menu')).toBeVisible()
  await screen.getByRole('menuitemradio', { name: 'GT4' }).click()
  await expect.poll(() => root.dataset.style).toBe('gt4')
  expect(localStorage.getItem(THEME_STORAGE_KEYS.style)).toBe('gt4')
  await expect.element(screen.getByRole('menuitemradio', { name: 'GT4' })).toHaveAttribute('aria-checked', 'true')
  await expect.element(screen.getByRole('menu')).toBeVisible()
})

// Picks English under "Idioma", Português chosen until then, and checks the page is marked English, the menu and its
// trigger read in English, and the choice is saved on the device, keeping the menu open, and comes back chosen when it
// is drawn again.
test('Web: the language applies and is saved at once, and comes back', async () => {
  const screen = await render(<Sample />)
  await screen.getByRole('button', { name: 'test.user, menu do usuário' }).click()
  await expect.element(screen.getByRole('menu').getByText('Idioma')).toBeVisible()
  await expect.element(screen.getByRole('menuitemradio', { name: 'Português' })).toHaveAttribute('aria-checked', 'true')
  expect(root.lang).toBe('pt-BR')
  await screen.getByRole('menuitemradio', { name: 'English' }).click()
  await expect.poll(() => root.lang).toBe('en-US')
  expect(localStorage.getItem(LOCALE_STORAGE_KEY)).toBe('en-US')
  await expect.element(screen.getByRole('menu')).toBeVisible()
  await expect.element(screen.getByRole('menu').getByText('Appearance')).toBeVisible()
  await expect.element(screen.getByRole('menuitem', { name: 'Log out' })).toBeVisible()
  await userEvent.keyboard('{Escape}')
  await expect.element(screen.getByRole('button', { name: 'test.user, user menu' })).toHaveAccessibleName('test.user, user menu')

  const again = await render(<Sample />)
  await again.getByRole('button', { name: 'test.user, user menu' }).last().click()
  await expect.element(again.getByRole('menuitemradio', { name: 'English' })).toHaveAttribute('aria-checked', 'true')
})

// In the desktop app, picks English under "Idioma" and checks the app was told Portuguese on opening and English on
// the change, for its own dialogs, tray and pages.
test('Web: the desktop app is told the language on opening and on each change', async () => {
  const setLocale = vi.fn()
  window.apcDesktop = { setLocale } as unknown as DesktopBridge
  const screen = await render(<Sample />)
  expect(setLocale.mock.calls).toEqual([['pt-BR']])
  await screen.getByRole('button', { name: 'test.user, menu do usuário' }).click()
  await screen.getByRole('menuitemradio', { name: 'English' }).click()
  await expect.poll(() => setLocale.mock.calls).toEqual([['pt-BR'], ['en-US']])
})

// In the desktop app installed in English, with no language saved on the device yet, checks the menu opens in English
// and the app is told English; then, with Português saved, checks the saved one wins.
test('Web: the desktop app starts in the language chosen at install, until one is saved', async () => {
  const setLocale = vi.fn()
  window.apcDesktop = { locale: 'en-US', setLocale } as unknown as DesktopBridge
  const english = await render(<Sample />)
  await english.getByRole('button', { name: 'test.user, user menu' }).click()
  await expect.element(english.getByRole('menuitemradio', { name: 'English' })).toHaveAttribute('aria-checked', 'true')
  expect(setLocale.mock.calls).toEqual([['en-US']])
  expect(localStorage.getItem(LOCALE_STORAGE_KEY)).toBeNull()
  await userEvent.keyboard('{Escape}')

  localStorage.setItem(LOCALE_STORAGE_KEY, 'pt-BR')
  const saved = await render(<Sample />)
  await expect.element(saved.getByRole('button', { name: 'test.user, menu do usuário' })).toBeVisible()
})

// Turns tab reordering on and checks it is saved on the device and comes back on when the menu is drawn again.
test('Web: the tab reorder choice is saved and comes back', async () => {
  const screen = await render(<Sample />)
  await screen.getByRole('button', { name: 'test.user, menu do usuário' }).click()
  await screen.getByRole('menuitemcheckbox', { name: /Arrastar para reordenar/ }).click()
  expect(localStorage.getItem(REORDER_TABS_STORAGE_KEY)).toBe('true')
  await userEvent.keyboard('{Escape}')

  const again = await render(<Sample />)
  await again.getByRole('button', { name: 'test.user, menu do usuário' }).last().click()
  await expect.element(again.getByRole('menuitemcheckbox', { name: /Arrastar para reordenar/ })).toHaveAttribute('aria-checked', 'true')
})

// Picks 50 items per page and checks it is saved on the device and comes back chosen when the menu is drawn again,
// with 25 chosen until then.
test('Web: the items per page default is saved and comes back', async () => {
  const screen = await render(<Sample />)
  await screen.getByRole('button', { name: 'test.user, menu do usuário' }).click()
  await expect.element(screen.getByRole('menuitemradio', { name: '25' })).toHaveAttribute('aria-checked', 'true')
  await screen.getByRole('menuitemradio', { name: '50' }).click()
  expect(localStorage.getItem(PAGE_SIZE_STORAGE_KEY)).toBe('50')
  await expect.element(screen.getByRole('menu')).toBeVisible()
  await userEvent.keyboard('{Escape}')

  const again = await render(<Sample />)
  await again.getByRole('button', { name: 'test.user, menu do usuário' }).last().click()
  await expect.element(again.getByRole('menuitemradio', { name: '50' })).toHaveAttribute('aria-checked', 'true')
})

// Saves a session and some preferences, picks "Sair" at the end of the menu, and checks the session is gone, nobody
// is logged in any more and the app is on /login, while the theme and the reorder choice stay on the device.
test('Web: Sair ends the session and goes to the login, keeping the preferences', async () => {
  localStorage.setItem(SESSION_STORAGE_KEY, JSON.stringify(USER))
  localStorage.setItem(THEME_STORAGE_KEYS.style, 'fiat90')
  localStorage.setItem(REORDER_TABS_STORAGE_KEY, 'true')
  const screen = await render(<Sample />)
  await screen.getByRole('button', { name: 'test.user, menu do usuário' }).click()
  const items = screen.getByRole('menu').element().querySelectorAll('[role^="menuitem"]')
  expect(items[items.length - 1].textContent).toBe('Sair')
  await expect.element(screen.getByRole('menu').getByRole('separator')).toBeInTheDocument()
  await screen.getByRole('menuitem', { name: 'Sair' }).click()
  await expect.element(screen.getByText('Tela de login, ninguém logado')).toBeVisible()
  expect(localStorage.getItem(SESSION_STORAGE_KEY)).toBeNull()
  expect(localStorage.getItem(THEME_STORAGE_KEYS.style)).toBe('fiat90')
  expect(localStorage.getItem(REORDER_TABS_STORAGE_KEY)).toBe('true')
})

// Picks "Sobre esta versão", set apart just before Sair, and checks the menu closes and the dialog opens on the version
// the app was built for, with its notes, which the build found in docs/releases, until Fechar closes it.
test('Web: Sobre esta versão opens the version in use and its notes', async () => {
  const screen = await render(<Sample />)
  await screen.getByRole('button', { name: 'test.user, menu do usuário' }).click()
  const items = screen.getByRole('menu').element().querySelectorAll('[role^="menuitem"]')
  expect(items[items.length - 2].textContent).toBe('Sobre esta versão')
  await screen.getByRole('menuitem', { name: 'Sobre esta versão' }).click()
  await expect.element(screen.getByRole('menu')).not.toBeInTheDocument()
  const dialog = screen.getByRole('dialog', { name: 'Sobre esta versão' })
  await expect.element(dialog.getByText(`APC Universal Repair ${RELEASE_VERSION}`)).toBeVisible()
  expect(RELEASE_NOTES).toContain(`APC-Universal-Repair-Setup-${RELEASE_VERSION}.exe`)
  await expect.element(dialog.getByRole('heading', { level: 4 }).first()).toBeVisible()
  await dialog.getByRole('button', { name: 'Fechar' }).last().click()
  await expect.element(dialog).not.toBeInTheDocument()
})

// At 360×780, checks the user menu is Conta, with the user's initials in the pill above its label, which comes first
// in the page, and opens as a bottom sheet holding the same
// items as a menu: the user, dark mode on at night, the theme, but no "Itens por página". Picking "Sobre esta versão" closes the sheet, as it
// closes the menu, and opens the version.
test('Web: on a phone the user menu opens from Conta as a bottom sheet', async () => {
  await page.viewport(MIN_MOBILE_WIDTH, MIN_MOBILE_HEIGHT)
  const screen = await render(<Sample />)
  await expect.element(screen.getByRole('button', { name: 'test.user, menu do usuário' })).not.toBeInTheDocument()
  const conta = screen.getByRole('button', { name: 'Conta' })
  expect(conta.element().textContent).toBe('Conta TU')
  const pill = conta.getByTestId('dashboard.bottom-bar.item.pill').element().getBoundingClientRect()
  expect(pill.bottom).toBeLessThanOrEqual(conta.getByTestId('dashboard.bottom-bar.item.label').element().getBoundingClientRect().top)
  await expect.element(conta).toHaveAttribute('aria-expanded', 'false')
  await conta.click()
  const sheet = screen.getByRole('dialog', { name: 'Conta' })
  const menu = sheet.getByRole('menu', { name: 'Menu do usuário' })
  await expect.element(menu.getByText('Test User')).toBeVisible()
  await expect.element(menu.getByRole('menuitemcheckbox', { name: 'Modo escuro' })).toHaveAttribute('aria-checked', 'true')
  await expect.element(menu.getByRole('menuitemradio', { name: 'Anos 80' })).toHaveAttribute('aria-checked', 'true')
  // The Inventory loads more as it scrolls on a phone, with no pages to size.
  await expect.element(menu.getByRole('radiogroup', { name: 'Itens por página' })).not.toBeInTheDocument()
  await expect.element(conta).toHaveAttribute('aria-expanded', 'true')
  await menu.getByRole('menuitem', { name: 'Sobre esta versão' }).click()
  await expect.element(sheet).not.toBeInTheDocument()
  await expect.element(screen.getByRole('dialog', { name: 'Sobre esta versão' })).toBeVisible()
})

// Opens "Tutoriais" and checks it lists the Inventory's three tours and its explanations in its open section, each saying
// what it is, its kind and its steps, then the Catálogo's and the Notificações', and no Servidor's in a browser;
// pressing one closes the dialog and starts that tutorial alone.
test('Web: Tutoriais opens the tutorials by feature, and a tutorial starts its tour', async () => {
  const start = vi.fn()
  const screen = await render(<Sample start={start} />)
  await screen.getByRole('button', { name: 'test.user, menu do usuário' }).click()
  await screen.getByRole('menuitem', { name: 'Tutoriais' }).click()
  const dialog = screen.getByRole('dialog', { name: 'Tutoriais' })
  await expect.element(dialog.getByRole('button', { name: /Estoque/ })).toHaveAttribute('aria-expanded', 'true')
  await expect.element(dialog.getByText('8 tutoriais')).toBeVisible()
  await expect.element(dialog.getByRole('button', { name: 'Exportar para o Mercado Livre' })).toHaveAccessibleDescription(
    'Gere os anúncios das peças para o Anunciador em massa. Explicação · 2 passos',
  )
  await expect.element(dialog.getByRole('button', { name: /Catálogo/ })).toHaveAttribute('aria-expanded', 'true')
  await expect.element(dialog.getByRole('button', { name: /Notificações/ })).toHaveAttribute('aria-expanded', 'true')
  await expect.element(dialog.getByRole('button', { name: /Servidor/ })).not.toBeInTheDocument()
  const search = dialog.getByRole('button', { name: 'Procurar e filtrar' })
  await expect.element(search).toHaveAccessibleDescription('Ache a peça de teste pela busca e pelos filtros. Tour guiado · 4 passos')
  await expect.element(dialog.getByRole('button', { name: 'Cadastrar um item' })).toBeVisible()
  await expect.element(dialog.getByRole('button', { name: 'Editar e excluir' })).toHaveAccessibleDescription(/Tour guiado · 10 passos$/)
  await search.click()
  expect(start).toHaveBeenCalledWith('inventory-search')
  await expect.element(dialog).not.toBeInTheDocument()
})

// On a 360×780 phone, opens "Tutoriais" from Conta and checks it fills the screen, headed by its title, with a ← that
// closes it.
test('Web: on a phone Tutoriais fills the screen, with a back button', async () => {
  await page.viewport(MIN_MOBILE_WIDTH, MIN_MOBILE_HEIGHT)
  const screen = await render(<Sample />)
  await screen.getByRole('button', { name: 'Conta' }).click()
  await screen.getByRole('menuitem', { name: 'Tutoriais' }).click()
  const dialog = screen.getByRole('dialog', { name: 'Tutoriais' })
  await expect.element(dialog.getByText('Tutoriais', { exact: true }).last()).toBeVisible()
  const box = dialog.element().getBoundingClientRect()
  expect([box.width, box.height]).toEqual([MIN_MOBILE_WIDTH, MIN_MOBILE_HEIGHT])
  await dialog.getByRole('button', { name: 'Voltar' }).click()
  await expect.element(dialog).not.toBeInTheDocument()
})

// With English chosen, opens "Tutorials" and checks the dialog, its section and a tutorial read in English.
test('Web: Tutoriais reads in English', async () => {
  localStorage.setItem(LOCALE_STORAGE_KEY, 'en-US')
  const screen = await render(<Sample />)
  await screen.getByRole('button', { name: 'test.user, user menu' }).click()
  await screen.getByRole('menuitem', { name: 'Tutorials' }).click()
  const dialog = screen.getByRole('dialog', { name: 'Tutorials' })
  await expect.element(dialog.getByText('8 tutorials')).toBeVisible()
  await expect.element(dialog.getByRole('button', { name: /Inventory/ })).toBeVisible()
  await expect.element(dialog.getByRole('button', { name: 'Add an item' })).toHaveAccessibleDescription(
    'Add a test part, with its code, vehicle, stock and price. Guided tour · 4 steps',
  )
})

// In a browser the menu has no Servidor item; in the desktop app it has "Servidor e banco de dados", which opens the
// Servidor dialog.
test('Web: in the desktop app the user menu opens the Servidor dialog', async () => {
  const plain = await render(<Sample />)
  await plain.getByRole('button', { name: 'test.user, menu do usuário' }).click()
  await expect.element(plain.getByRole('menuitem', { name: 'Tutoriais' })).toBeVisible()
  await expect.element(plain.getByRole('menuitem', { name: 'Servidor e banco de dados' })).not.toBeInTheDocument()
  plain.unmount()

  window.apcDesktop = { server: {}, setLocale: () => {} } as unknown as DesktopBridge
  const openServerSettings = vi.fn()
  const screen = await render(<Sample openServerSettings={openServerSettings} />)
  await screen.getByRole('button', { name: 'test.user, menu do usuário' }).click()
  await screen.getByRole('menuitem', { name: 'Servidor e banco de dados' }).click()
  expect(openServerSettings).toHaveBeenCalledOnce()
})

function Sample({ openServerSettings = () => {}, start = () => {} }: { openServerSettings?: () => void; start?: () => void }) {
  const [user, setUser] = useState<SessionUser | null>(USER)
  return (
    <TutorialsContext.Provider value={{ seen: true, setSeen: () => {}, asked: null, start, started: () => {}, explaining: null, explained: () => {} }}>
    <ServerSettingsContext.Provider value={openServerSettings}>
      <MemoryRouter initialEntries={['/inventory']}>
        <ThemeProvider>
          <LocaleProvider>
            <SessionContext.Provider value={{ user, expired: false, setUser, markInventoryTutorialSeen: () => {} }}>
              <Routes>
                <Route
                  path="/inventory"
                  element={
                    // At the right of the page, as in the Dashboard header, so the menu opens on screen.
                    <div className="flex justify-end">
                      <Preferences>
                        <UserMenu />
                      </Preferences>
                    </div>
                  }
                />
                <Route path="/login" element={<p>Tela de login, {user ? 'alguém logado' : 'ninguém logado'}</p>} />
              </Routes>
            </SessionContext.Provider>
          </LocaleProvider>
        </ThemeProvider>
      </MemoryRouter>
    </ServerSettingsContext.Provider>
    </TutorialsContext.Provider>
  )
}

function Preferences({ children }: { children: ReactNode }) {
  return (
    <TabReorderContext.Provider value={useReorderChoice()}>
      <PageSizeContext.Provider value={usePageSizeChoice()}>{children}</PageSizeContext.Provider>
    </TabReorderContext.Provider>
  )
}
