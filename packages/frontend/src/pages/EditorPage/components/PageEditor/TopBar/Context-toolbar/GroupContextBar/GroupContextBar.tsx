import { Divider } from 'antd'
import { useEditorStore } from '../../../../../../../store/editor/EditorStore'
import { selectSelectedShape } from '../../../../../../../store/editor/selectors'
import { ConditionControl } from '../ConditionControl'
import { FlexControl } from '../FlexControl'
import { RepeatControl } from './RepeatControl'
import { LayoutControls } from './LayoutControls'
import { BoxControls } from './BoxControls'

// The selected group: what it repeats, how it lays its children out, the box
// it paints, and when it shows.
export function GroupContextBar() {
  const group = useEditorStore(selectSelectedShape)
  const updateShape = useEditorStore(state => state.updateShape)

  if (group?.type !== 'group') return null

  return (
    <div className="toolbar-container context-toolbar">
      <RepeatControl group={group} />
      <Divider type="vertical" />
      <LayoutControls group={group} onChange={changes => updateShape(group.id, changes)} />
      <Divider type="vertical" />
      <BoxControls group={group} />
      <Divider type="vertical" />
      <FlexControl shape={group} />
      <ConditionControl shape={group} />
    </div>
  )
}
