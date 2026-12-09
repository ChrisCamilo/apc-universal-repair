import { afterEach, beforeAll, expect, test, vi } from 'vitest'
import { render } from 'vitest-browser-react'
import '../../index.css'
import { themeCss } from '../../app/theme.ts'
import type { ServerBridge, ServerFailure as Failure } from './desktopBridge.ts'
import { ServerFailure } from './ServerFailure.tsx'
import { ServerSettingsContext } from './serverSettingsContext.ts'
import { LocaleContext } from '../../app/useLocale.ts'

const LOG = 'C:\\Users\\test\\AppData\\Roaming\\APC Universal Repair\\logs\\api.log'
// The server stopped as it started, with the error its log ends with.
const STOPPED: Failure = { kind: 'stopped', reason: 'O servidor parou ao ligar, várias vezes seguidas. Último erro: file is not a database', log: LOG }
const root = document.documentElement

/**
 * Gives the page a desktop bridge whose server isn't on, as the desktop app's preload does.
 * @param failure Why the server isn't on when the page asks, or null while it is.
 * @returns The bridge's failure and retry calls, and the way to say the server failed later.
 */
function giveServer(failure: Failure | null) {
  let failed: (found: Failure) => void = () => {}
  const calls = {
    failure: vi.fn<ServerBridge['failure']>(async () => failure),
    retry: vi.fn<ServerBridge['retry']>(async () => true),
    useRecoveryKey: vi.fn<ServerBridge['useRecoveryKey']>(async () => ({ ok: true })),
  }
  window.apcDesktop = {
    notify: () => {},
    onOpenNotifications: () => () => {},
    onUpdateReady: () => () => {},
    restartToUpdate: () => {},
    setLocale: () => {},
    server: {
      ...calls,
      onFailure: (listener: (found: Failure) => void) => {
        failed = listener
        return () => {}
      },
    } as unknown as ServerBridge,
  }
  return { calls, fail: (found: Failure) => failed(found) }
}

beforeAll(() => {
  const tag = document.createElement('style')
  tag.textContent = themeCss()
  document.head.append(tag)
  root.dataset.style = 'eighties'
  root.dataset.mode = 'night'
})

afterEach(() => {
  delete window.apcDesktop
})

// In a browser, and in the desktop app while its server is on, the screen draws nothing.
test('Web: the server failure screen draws nothing while the server is on', async () => {
  const browser = await render(<ServerFailure />)
  expect(browser.container.childElementCount).toBe(0)
  giveServer(null)
  const desktop = await render(<ServerFailure />)
  expect(desktop.container.childElementCount).toBe(0)
})

// Opens with the server already off, and checks the screen says it didn't start, why and where its log is, and that
// "Tentar de novo" starts it again and opens the app once it answers.
test('Web: a server that didn\'t start is said so, with why and its log, and tried again', async () => {
  const { calls } = giveServer(STOPPED)
  const reload = vi.fn()
  const screen = await render(<ServerFailure reload={reload} />)
  const alert = screen.getByRole('alert')
  await expect.element(alert.getByRole('heading', { name: 'O servidor não ligou' })).toBeVisible()
  await expect.element(alert.getByText(`${STOPPED.reason} O registro do servidor está em ${LOG}.`)).toBeVisible()
  await screen.getByRole('button', { name: 'Tentar de novo' }).click()
  await vi.waitFor(() => expect(reload).toHaveBeenCalledOnce())
  expect(calls.retry).toHaveBeenCalledOnce()
})

// Opens with the port held by another program, and checks the screen names it, with no log to look at, and that
// "Usar outra porta" opens the Servidor dialog on its port field.
test('Web: a taken port is said so, and leads to the port field', async () => {
  const reason = 'A porta 3000 já está em uso pelo programa node.exe (processo 4321). Feche esse programa e tente de novo, ou use outra porta.'
  giveServer({ kind: 'portInUse', reason, log: LOG })
  const openSettings = vi.fn()
  const screen = await render(
    <ServerSettingsContext.Provider value={openSettings}>
      <ServerFailure />
    </ServerSettingsContext.Provider>,
  )
  await expect.element(screen.getByRole('alert').getByText(reason, { exact: true })).toBeVisible()
  await screen.getByRole('button', { name: 'Usar outra porta' }).click()
  expect(openSettings).toHaveBeenCalledWith('port')
  await expect.element(screen.getByRole('button', { name: 'Como liberar a porta' })).toBeVisible()
})

// Opens over a page with its own message, as the Inventory's error under the screen, and checks the screen has a
// background of its own that hides what is under it.
test('Web: the server failure screen covers what is under it', async () => {
  giveServer(STOPPED)
  const screen = await render(
    <>
      <p>Não foi possível carregar o estoque</p>
      <ServerFailure />
    </>,
  )
  const cover = screen.getByTestId('setup.server-failure')
  await expect.element(cover).toBeVisible()
  expect(getComputedStyle(cover.element()).backgroundColor).not.toMatch(/^(transparent|rgba\(0, 0, 0, 0\))$/)
})

// Opens with the SQLite key missing from this computer, and checks the screen asks for the recovery copy, without a
// log to look at; a copy that doesn't open the data is refused with why, and one that does opens the app.
test('Web: a key that doesn\'t open the data asks for its recovery copy', async () => {
  const reason = 'A chave do banco SQLite não está mais neste computador. Digite a chave de recuperação que o app mostrou na primeira vez para abrir os dados.'
  const { calls } = giveServer({ kind: 'keyMissing', reason, log: LOG })
  const refused = 'Essa chave não abre o banco deste computador. Confira se é a chave de recuperação deste app.'
  calls.useRecoveryKey.mockResolvedValueOnce({ ok: false, message: refused })
  const reload = vi.fn()
  const screen = await render(<ServerFailure reload={reload} />)
  await expect.element(screen.getByRole('alert').getByText(reason, { exact: true })).toBeVisible()
  const use = screen.getByRole('button', { name: 'Usar a chave de recuperação' })
  await expect.element(use).toBeDisabled()

  await screen.getByLabelText('Chave de recuperação').fill('01234567-89ABCDEF')
  await use.click()
  await expect.element(screen.getByText(refused)).toBeVisible()
  expect(reload).not.toHaveBeenCalled()

  const copy = '01234567-89ABCDEF-01234567-89ABCDEF-01234567-89ABCDEF-01234567-89ABCDEF'
  await screen.getByLabelText('Chave de recuperação').fill(copy)
  await use.click()
  await vi.waitFor(() => expect(reload).toHaveBeenCalledOnce())
  expect(calls.useRecoveryKey).toHaveBeenLastCalledWith(copy)
})

// Opens with the server on, then hears it failed, and checks the screen shows; a retry that still fails shows why
// again, with the newer reason, and doesn't open the app.
test('Web: a server that fails later is said so, and a failed retry says why again', async () => {
  const { calls, fail } = giveServer(null)
  const reload = vi.fn()
  const screen = await render(<ServerFailure reload={reload} />)
  fail({ kind: 'timeout', reason: 'O servidor não respondeu a tempo.', log: LOG })
  await expect.element(screen.getByRole('alert').getByText(/^O servidor não respondeu a tempo\. O registro/)).toBeVisible()

  calls.retry.mockResolvedValueOnce(false)
  calls.failure.mockResolvedValueOnce(STOPPED)
  await screen.getByRole('button', { name: 'Tentar de novo' }).click()
  await expect.element(screen.getByRole('alert').getByText(/Último erro: file is not a database/)).toBeVisible()
  expect(reload).not.toHaveBeenCalled()
})

// Opens with the server off in English, and checks the screen says so, and where its log is, in English.
test('Web: the server failure screen reads in English', async () => {
  giveServer(STOPPED)
  const screen = await render(
    <LocaleContext.Provider value={{ locale: 'en-US', setLocale: () => {} }}>
      <ServerFailure />
    </LocaleContext.Provider>,
  )
  const alert = screen.getByRole('alert')
  await expect.element(alert).toMatchTextContent(/The server didn't start/)
  await expect.element(alert).toMatchTextContent(/The server's log is at/)
  await expect.element(screen.getByRole('button', { name: 'Try again' })).toBeVisible()
})
