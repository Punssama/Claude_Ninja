// The table of `/dojo war`: the choices are made here, and told once, when the troop marches, or when
// they are applied to a war that is on.
import type { ClientModule } from 'claude-code'

import type { Campaign, WarPlan } from '../types'
import { spotAt } from './dojo/page'
import type { Page } from './dojo/page'
import { filled } from './mascot/field'
import { runs } from './mascot/sprite'
import { beside, isOpen, shapedPlan, stepped } from './war/plan'
import type { Field } from './war/plan'
import { council } from './war/table'

export type Props = {
  plan: WarPlan
  isGit: boolean
  isDirty: boolean
  stage: Campaign['stage'] | null
  columns: number
  rows: number
  down: 2 | 3
}
type Mind = {
  props: Props
  plan: WarPlan
  focus: Field
  page: Page | null
  isSure: boolean
  isTold: boolean
}
const known = new WeakMap<object, Mind>()

const Council: ClientModule<Props, number> = (props, surface) => {
  let mind = known.get(surface)
  if (mind === undefined) {
    // a table that is open while a new version loads is drawn once more with the plan of the old one
    const plan = shapedPlan(props.plan)
    const made: Mind = { props, plan, focus: 'mode', page: null, isSure: false, isTold: false }
    mind = made
    known.set(surface, made)
    let drawn = 0
    const again = () => surface.setState((drawn += 1))
    const pick = (field: Field) => {
      made.focus = field
      made.isSure = false
      again()
    }
    const change = (field: Field, by: 1 | -1) => {
      made.plan = stepped(made.plan, field, by, made.props.isGit)
      pick(field)
    }
    const tell = (kind: 'march' | 'change' | 'retreat') => {
      if (made.isTold) return
      made.isTold = true
      surface.post({ kind, plan: made.plan })
    }
    const hasWar = () => (made.props.stage ?? null) !== null
    const march = () => tell(hasWar() ? 'change' : 'march')
    const retreat = () => {
      if (!hasWar()) return
      if (made.isSure) return tell('retreat')
      made.isSure = true
      again()
    }
    surface.onKey(({ key }) => {
      const go = (by: 1 | -1) => pick(beside(made.plan, made.focus, by, made.props.isGit))
      if (key === 'up' || key === 'k') go(-1)
      else if (key === 'down' || key === 'j') go(1)
      else if (key === 'left' || key === 'h') change(made.focus, -1)
      else if (key === 'right' || key === 'l') change(made.focus, 1)
      else if (key === 'return') march()
      else if (key === 'x') retreat()
    })
    surface.onPointer(({ type, x, y }) => {
      if (type !== 'down') return
      const spot = spotAt(made.page?.spots ?? [], x, y) ?? ''
      const [what, field] = spot.split('/') as [string, Field]
      if (what === 'march') march()
      else if (what === 'retreat') retreat()
      else if (what === 'less') change(field, -1)
      else if (what === 'more') change(field, 1)
      else if (what === 'row') {
        // a role that the plan picks is set by changing the plan, and with no reviewer there is only
        // the reviewer to pick
        const isTheirs = field !== 'isApart' && !isOpen(made.plan, field, made.props.isGit)
        pick(!isTheirs ? field : made.plan.mode === 'advanced' ? 'reviewer' : 'mode')
      }
    })
  }
  mind.props = props
  const { plan, focus, isSure } = mind
  mind.page = council({ ...props, stage: props.stage ?? null, plan, focus, isSure })
  const { Box, Text } = surface.elements
  return (
    <Box flexDirection="column" width={props.columns} height={props.rows}>
      {mind.page.sheet.map(row =>
        row.every(cell => cell === null) ? (
          <Text> </Text>
        ) : (
          <Text wrap="truncate">
            {runs(filled(row)).map(({ text, ...look }) => (
              <Text {...look}>{text}</Text>
            ))}
          </Text>
        ),
      )}
    </Box>
  )
}

export default Council
