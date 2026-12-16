import type { Meta, StoryObj } from '@storybook/react-vite'
import { CheckMark, CheckValue } from './CheckMark.tsx'
import { Button } from '../Button/Button.tsx'
import { FieldValue } from '../FieldValue/FieldValue.tsx'
import { TextField } from '../TextField/TextField.tsx'

// The mark of a value to check, alone, beside a value and in a field for reading and one for typing (switch the style
// and the mode in the toolbar).

const meta = {
  title: 'Components/CheckMark',
  component: CheckMark,
  args: { children: 'Conferir' },
} satisfies Meta<typeof CheckMark>
export const BesideAValue: Story = {
  render: () => (
    <p className="m-0 p-6 font-body text-text">
      <CheckValue check>CT-488</CheckValue> <CheckMark>Conferir</CheckMark>
    </p>
  ),
}
export const Default: Story = {}
export const InFields: Story = {
  render: () => (
    <div className="grid max-w-xl grid-cols-2 items-start gap-4 p-6">
      <FieldValue label="Código da peça" value="CT-488" mark="Conferir" action={<Button size="sm">Conferido</Button>} />
      <TextField label="Código da peça" value="CT-488" onValueChange={() => {}} mark="Conferir" />
    </div>
  ),
}

type Story = StoryObj<typeof meta>

export default meta
