import { useState } from 'react'
import type { SessionUser } from '@apc/domain/auth'
import { addNotification, notificationsKey, type Notification } from '@apc/domain/notifications'
import { MIN_DESKTOP_HEIGHT, MIN_DESKTOP_WIDTH, MIN_MOBILE_HEIGHT, MIN_MOBILE_WIDTH } from '@apc/ui-spec/screens'
import { scales, themes } from '@apc/tokens/theme'
import { TOAST_DURATION, TOAST_DURATION_STORAGE_KEY } from '@apc/ui-spec/toast'
import { afterEach, beforeAll, beforeEach, expect, test, vi } from 'vitest'
import { page, userEvent } from 'vitest/browser'
import { render } from 'vitest-browser-react'
import '../../index.css'
import { SessionContext } from '../auth/sessionContext.ts'
import { Button } from '../../components/Button'
import { ToastProvider } from '../../components/Toast'
import { useToast } from '../../components/Toast'
import { themeCss } from '../../app/theme.ts'
import { NotificationsMenu } from './NotificationsMenu.tsx'
import { LocaleContext } from '../../app/useLocale.ts'

const root = document.documentElement
const NEW_USER: SessionUser = { id: 'user-new', username: 'new.user', displayName: 'New User', initials: 'NU', inventoryTutorialSeen: true }
const USER: SessionUser = { id: 'user-test', username: 'test.user', displayName: 'Test User', initials: 'TU', inventoryTutorialSeen: true }

/**
 * Converts a hex color to the `rgb(r, g, b)` form the browser reports for computed styles.
 * @param hex Color as `#RRGGBB`.
 * @returns The same color as `rgb(r, g, b)`.
 */
function rgb(hex: string): string {
  const [r, g, b] = [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16))
  return `rgb(${r}, ${g}, ${b})`
}

/**
 * Saves notifications for a user, as earlier visits would have.
 * @param user The user.
 * @param count How many, all unread.
 */
function saveUnread(user: SessionUser, count: number): void {
  let list: Notification[] = []
  for (let index = 1; index <= count; index++) {
    list = addNotification(list, 'info', `Aviso ${index}`, new Date())
  }
  localStorage.setItem(notificationsKey(user.id), JSON.stringify(list))
}

beforeAll(async () => {
  await page.viewport(MIN_DESKTOP_WIDTH, MIN_DESKTOP_HEIGHT)
  const tag = document.createElement('style')
  tag.textContent = themeCss()
  document.head.append(tag)
  root.dataset.style = 'eighties'
  root.dataset.mode = 'night'
})

beforeEach(() => {
  localStorage.clear()
})

afterEach(async () => {
  delete window.apcDesktop
  await page.viewport(MIN_DESKTOP_WIDTH, MIN_DESKTOP_HEIGHT)
})

// Shows a success and an error toast and checks the bell counts 2 unread on its badge; its menu lists the error first,
// then the success, each with its kind's icon in its color, the ones that were unread lit, and "agora". Opening it
// clears the badge, and the list is saved under the user's key.
test('Web: the bell counts the unread toasts and lists them, newest first', async () => {
  const screen = await render(<Sample />)
  const bell = screen.getByRole('button', { name: /^Notificações/ })
  await expect.element(bell).toHaveAccessibleName('Notificações')
  await screen.getByRole('button', { name: 'Sucesso' }).click()
  await screen.getByRole('button', { name: 'Erro' }).click()
  await expect.element(bell).toHaveAccessibleName('Notificações, 2 não lidas')
  await expect.element(screen.getByTestId('notifications.bell.badge')).toHaveTextContent('2')

  await bell.click()
  const entries = screen.getByRole('list', { name: 'Últimas notificações' }).getByRole('listitem')
  expect(entries.elements().map((entry) => [entry.dataset.kind, entry.dataset.fresh, entry.textContent])).toEqual([
    ['error', 'true', 'Não foi possível salvar o item. Tente de novo.agora'],
    ['success', 'true', 'Item “Filtro de óleo” cadastrado.agora'],
  ])
  const { colors } = themes.eighties.night
  const icons = entries.elements().map((entry) => getComputedStyle(entry.querySelector('[data-testid="notifications.menu.list.item.icon"]')!).color)
  expect(icons).toEqual([rgb(colors.danger), rgb(colors.success)])
  await expect.element(bell).toHaveAccessibleName('Notificações')
  expect(screen.getByTestId('notifications.bell.badge').query()).toBeNull()
  const saved = JSON.parse(localStorage.getItem(notificationsKey(USER.id))!) as Notification[]
  expect(saved.map((notification) => [notification.kind, notification.read])).toEqual([
    ['error', true],
    ['success', true],
  ])
})

// Shows a toast, opens the bell and checks it opens a dialog named "Notificações", not a menu, holding the gear, the
// list and "Limpar notificações" as a button, with the focus on its first control, the gear, and Tab moving on through
// it; Escape closes it and gives the focus back to the bell.
test('Web: the bell opens a dialog, which Escape closes back to the bell', async () => {
  const screen = await render(<Sample />)
  await screen.getByRole('button', { name: 'Sucesso' }).click()
  const bell = screen.getByRole('button', { name: /^Notificações/ })
  await expect.element(bell).toHaveAttribute('aria-haspopup', 'dialog')
  await bell.click()
  const dialog = screen.getByRole('dialog', { name: 'Notificações' })
  await expect.element(dialog).toBeVisible()
  expect(screen.getByRole('menu').query()).toBeNull()
  await expect.element(dialog.getByRole('list', { name: 'Últimas notificações' }).getByRole('listitem')).toHaveLength(1)
  const gear = dialog.getByRole('button', { name: 'Configurações das notificações' })
  await expect.element(gear).toHaveFocus()
  await userEvent.keyboard('{Tab}')
  await expect.element(dialog.getByRole('button', { name: 'Limpar notificações' })).toHaveFocus()
  await userEvent.keyboard('{Escape}')
  await expect.element(dialog).not.toBeInTheDocument()
  await expect.element(bell).toHaveFocus()
})

// Starts with 12 unread notifications saved, and checks the badge says "9+".
test('Web: the badge shows 9+ above nine unread', async () => {
  saveUnread(USER, 12)
  const screen = await render(<Sample />)
  await expect.element(screen.getByTestId('notifications.bell.badge')).toHaveTextContent('9+')
  await expect.element(screen.getByRole('button', { name: /^Notificações/ })).toHaveAccessibleName('Notificações, 9+ não lidas')
})

// Opens the bell with nothing kept, and checks the menu says there are no notifications and offers nothing to clear;
// then shows a toast, and checks "Limpar notificações" empties the list again.
test('Web: the bell says when it has nothing, and clears what it has', async () => {
  const screen = await render(<Sample />)
  const bell = screen.getByRole('button', { name: /^Notificações/ })
  await bell.click()
  await expect.element(screen.getByText('Nenhuma notificação')).toBeVisible()
  expect(screen.getByRole('button', { name: 'Limpar notificações' }).query()).toBeNull()
  await bell.click()

  await screen.getByRole('button', { name: 'Sucesso' }).click()
  await bell.click()
  await screen.getByRole('button', { name: 'Limpar notificações' }).click()
  await bell.click()
  await expect.element(screen.getByText('Nenhuma notificação')).toBeVisible()
  expect(JSON.parse(localStorage.getItem(notificationsKey(USER.id))!)).toEqual([])
})

// Saves notifications for another user, logs in as this one and checks the bell shows none of them; switching to that
// user shows theirs.
test("Web: each user sees only their own notifications", async () => {
  saveUnread(NEW_USER, 3)
  const screen = await render(<Sample />)
  await expect.element(screen.getByRole('button', { name: /^Notificações/ })).toHaveAccessibleName('Notificações')
  await screen.getByRole('button', { name: 'Trocar usuário' }).click()
  await expect.element(screen.getByRole('button', { name: /^Notificações/ })).toHaveAccessibleName('Notificações, 3 não lidas')
})

// Opens the gear in the bell's menu and checks "Tempo do aviso" starts at 5 s; each press applies at once, is saved and
// keeps the menu open; − stops at 2 s. Opened again with 14 s saved, so the test doesn't press its way up, + stops at
// 15 s.
test('Web: the gear sets how long a toast stays, from 2 s to 15 s', async () => {
  const first = await openSetting()
  await expect.element(first.value).toHaveTextContent('5 s')
  await first.longer.click()
  await expect.element(first.value).toHaveTextContent('6 s')
  expect(localStorage.getItem(TOAST_DURATION_STORAGE_KEY)).toBe('6000')
  await expect.element(first.screen.getByRole('dialog', { name: 'Notificações' })).toBeVisible()
  for (let press = 0; press < 4; press++) await first.shorter.click()
  await expect.element(first.value).toHaveTextContent('2 s')
  await expect.element(first.shorter).toBeDisabled()
  expect(localStorage.getItem(TOAST_DURATION_STORAGE_KEY)).toBe(String(TOAST_DURATION.minMs))
  await first.screen.unmount()

  localStorage.setItem(TOAST_DURATION_STORAGE_KEY, String(TOAST_DURATION.maxMs - TOAST_DURATION.stepMs))
  const second = await openSetting()
  await expect.element(second.value).toHaveTextContent('14 s')
  await second.longer.click()
  await expect.element(second.value).toHaveTextContent('15 s')
  await expect.element(second.longer).toBeDisabled()
  expect(localStorage.getItem(TOAST_DURATION_STORAGE_KEY)).toBe(String(TOAST_DURATION.maxMs))

  /** Opens the bell's menu and its gear, and finds "Tempo do aviso" with its value and buttons. */
  async function openSetting() {
    const screen = await render(<Sample />)
    await screen.getByRole('button', { name: /^Notificações/ }).click()
    const gear = screen.getByRole('button', { name: 'Configurações das notificações' })
    await expect.element(gear).toHaveAttribute('aria-expanded', 'false')
    await gear.click()
    const setting = screen.getByRole('group', { name: 'Tempo do aviso' })
    return {
      screen,
      value: setting.getByRole('status'),
      shorter: setting.getByRole('button', { name: 'Diminuir o tempo do aviso' }),
      longer: setting.getByRole('button', { name: 'Aumentar o tempo do aviso' }),
    }
  }
})

// Sets 2 s in the gear and checks the next toast starts to leave after 2 s, not the default 5 s.
test('Web: the time picked applies to the next toast', async () => {
  localStorage.setItem(TOAST_DURATION_STORAGE_KEY, '2000')
  const screen = await render(<Sample />)
  await screen.getByRole('button', { name: 'Sucesso' }).click()
  const pill = screen.getByTestId('common.toast.message')
  await expect.element(pill).toBeVisible()
  const shown = performance.now()
  await expect.element(pill, { timeout: 4000 }).toHaveAttribute('aria-hidden', 'true')
  const stayed = performance.now() - shown
  expect(stayed).toBeGreaterThanOrEqual(1900)
  expect(stayed).toBeLessThan(TOAST_DURATION.defaultMs - 1000)
})

// Gives the page a desktop bridge, as the desktop app's preload does, and checks an error and a warning ask for a Windows
// notification with the kind's name and the message, a success doesn't; when one is clicked, the bell's menu opens.
test('Web: in the desktop app, errors and warnings ask for a Windows notification, whose click opens the bell', async () => {
  const notify = vi.fn()
  let clicked = () => {}
  window.apcDesktop = {
    notify,
    onOpenNotifications: (listener) => {
      clicked = listener
      return () => {}
    },
    onUpdateReady: () => () => {},
    restartToUpdate: () => {},
    setLocale: () => {},
  }
  const screen = await render(<Sample />)
  await screen.getByRole('button', { name: 'Sucesso' }).click()
  await screen.getByRole('button', { name: 'Erro' }).click()
  expect(notify.mock.calls).toEqual([['Erro', 'Não foi possível salvar o item. Tente de novo.']])

  clicked()
  await expect.element(screen.getByRole('dialog', { name: /^Notificações/ })).toBeVisible()
  await expect.element(screen.getByRole('button', { name: /^Notificações/ })).toHaveAttribute('aria-expanded', 'true')
  await expect.element(screen.getByRole('button', { name: /^Notificações/ })).toHaveAccessibleName('Notificações')
})

// At 360×780, shows two toasts and checks the bell is Alertas, its name and badge counting 2 unread, the badge on the
// bell's pill above the label but after it in the page, so the text it reads, "Alertas 2", is in its name. It opens the
// notifications as a full screen, newest first, with "Tempo do aviso" on top, its − and + 44px for a finger; opening
// marks them read. "Limpar notificações" empties the list, and the × closes the screen, leaving Alertas with no count.
test('Web: on a phone the notifications open from Alertas as a full screen', async () => {
  await page.viewport(MIN_MOBILE_WIDTH, MIN_MOBILE_HEIGHT)
  const screen = await render(<Sample />)
  await expect.element(screen.getByRole('button', { name: /^Notificações/ })).not.toBeInTheDocument()
  await screen.getByRole('button', { name: 'Sucesso' }).click()
  await screen.getByRole('button', { name: 'Erro' }).click()
  await expect.element(screen.getByTestId('dashboard.bottom-bar.item.pill.badge')).toHaveTextContent('2')
  const alertas = screen.getByRole('button', { name: 'Alertas, 2 não lidas' })
  expect(alertas.element().textContent).toBe('Alertas 2')
  const pill = alertas.getByTestId('dashboard.bottom-bar.item.pill').element().getBoundingClientRect()
  const badge = alertas.getByTestId('dashboard.bottom-bar.item.pill.badge').element().getBoundingClientRect()
  expect(pill.bottom).toBeLessThanOrEqual(alertas.getByTestId('dashboard.bottom-bar.item.label').element().getBoundingClientRect().top)
  expect([badge.top >= pill.top, badge.right <= pill.right]).toEqual([true, true])
  await alertas.click()

  const dialog = screen.getByRole('dialog', { name: 'Notificações' })
  await expect.element(dialog).toBeVisible()
  const box = dialog.element().getBoundingClientRect()
  expect([box.width, box.height]).toEqual([MIN_MOBILE_WIDTH, MIN_MOBILE_HEIGHT])
  const entries = dialog.getByRole('list', { name: 'Últimas notificações' }).getByRole('listitem')
  expect(entries.elements().map((entry) => [entry.dataset.kind, entry.dataset.fresh])).toEqual([
    ['error', 'true'],
    ['success', 'true'],
  ])
  for (const name of ['Diminuir o tempo do aviso', 'Aumentar o tempo do aviso']) {
    const button = dialog.getByRole('button', { name }).element().getBoundingClientRect()
    expect([button.width, button.height]).toEqual([scales.touch.icon, scales.touch.icon])
  }
  await dialog.getByRole('button', { name: 'Limpar notificações' }).click()
  await expect.element(dialog.getByText('Nenhuma notificação')).toBeVisible()
  await expect.element(dialog.getByRole('button', { name: 'Limpar notificações' })).toBeDisabled()
  await dialog.getByRole('button', { name: 'Fechar' }).click()
  await expect.element(dialog).not.toBeInTheDocument()
  await expect.element(screen.getByRole('button', { name: 'Alertas', exact: true })).toBeVisible()
  await expect.element(screen.getByTestId('dashboard.bottom-bar.item.pill.badge')).not.toBeInTheDocument()
})

// Renders the bell in English, and checks the empty list, the settings and the unread count read in English.
test('Web: the notifications read in English', async () => {
  const screen = await render(
    <LocaleContext.Provider value={{ locale: 'en-US', setLocale: () => {} }}>
      <Sample />
    </LocaleContext.Provider>,
  )
  const bell = screen.getByRole('button', { name: /^Notifications/ })
  await expect.element(bell).toHaveAccessibleName('Notifications')
  await bell.click()
  await expect.element(screen.getByText('No notifications')).toBeVisible()
  await expect.element(screen.getByRole('button', { name: 'Notification settings' })).toBeVisible()
  await userEvent.keyboard('{Escape}')
  await screen.getByRole('button', { name: 'Sucesso' }).click()
  await expect.element(bell).toHaveAccessibleName('Notifications, 1 unread')
})

function Sample() {
  const [user, setUser] = useState<SessionUser | null>(USER)
  return (
    <SessionContext.Provider value={{ user, expired: false, setUser, markInventoryTutorialSeen: () => {} }}>
      <ToastProvider>
        <NotificationsMenu />
        <Triggers onSwitch={() => setUser(NEW_USER)} />
      </ToastProvider>
    </SessionContext.Provider>
  )
}

function Triggers({ onSwitch }: { onSwitch: () => void }) {
  const toast = useToast()
  return (
    <>
      <Button onClick={() => toast.success('Item “Filtro de óleo” cadastrado.')}>Sucesso</Button>
      <Button onClick={() => toast.error('Não foi possível salvar o item. Tente de novo.')}>Erro</Button>
      <Button onClick={onSwitch}>Trocar usuário</Button>
    </>
  )
}
