import { Divider } from 'antd'
import { EyeOutlined, RetweetOutlined } from '@ant-design/icons'
import type { Page } from '@imprime/sdk'
import { pageRootGroup } from '@imprime/sdk'
import { useCurrentPage, useEditorStore } from '../../../../../../../store/editor/EditorStore'
import { selectPageSize } from '../../../../../../../store/editor/selectors'
import { usePageBindingMenus } from '../../../usePageBindingMenus'
import { BindingButton } from '../BindingButton/BindingButton'
import { LayoutControls } from '../GroupContextBar/LayoutControls'
import { PaletteColorPicker } from '../PaletteColorPicker'
import { PageNumberingControl } from './PageNumberingControl'

// The page on screen, while no shape is selected: the list it is exported
// once per item of, when it is exported at all, how it lays its shapes out
// and the background it paints under them — as their root group, which is
// always there — and the template's page numbers.
export function PageContextBar() {
  const page = useCurrentPage()
  const index = useEditorStore(state => state.currentPageIndex)

  if (!page) return null
  return <PageContextBarContent page={page} pageNumber={index + 1} />
}

// Split off so the menus are built for a page that exists.
function PageContextBarContent({ page, pageNumber }: { page: Page; pageNumber: number }) {
  const { condition, repeat, select } = usePageBindingMenus(page)
  const pageSize = useEditorStore(selectPageSize)
  const updatePageRoot = useEditorStore(state => state.updatePageRoot)

  return (
    <div className="toolbar-container context-toolbar">
      <span className="toolbar-label">Page {pageNumber}</span>
      <Divider type="vertical" style={{ height: '24px' }} />
      <div className="toolbar-item">
        <BindingButton
          icon={<RetweetOutlined />}
          label="Repeat"
          binding={repeat.binding}
          title={repeat.binding === undefined
            ? 'Exported once — choose a list to export one page per item'
            : `Exported once per item of ${repeat.binding}; the editor shows one copy`}
          items={repeat.items}
          selectedKeys={repeat.selectedKeys}
          onSelect={select}
        />
      </div>
      <div className="toolbar-item">
        <BindingButton
          icon={<EyeOutlined />}
          label="Show"
          binding={condition.binding}
          title={condition.binding === undefined
            ? 'Always exported — choose a condition'
            : `Exported only when ${condition.binding}`}
          items={condition.items}
          selectedKeys={condition.selectedKeys}
          onSelect={select}
          broken={page.visibleWhen !== undefined && !page.visibleWhen.variableId}
        />
      </div>
      <Divider type="vertical" style={{ height: '24px' }} />
      <LayoutControls
        page
        group={pageRootGroup(page.root, pageSize, page.shapes)}
        onChange={changes => updatePageRoot(page._id, changes)}
      />
      <div className="toolbar-item">
        <span className="toolbar-label">Fill</span>
        <PaletteColorPicker
          value={page.root?.fill}
          onChange={(fill: string) => updatePageRoot(page._id, { fill })}
          onClear={() => updatePageRoot(page._id, { fill: undefined })}
        />
      </div>
      <Divider type="vertical" style={{ height: '24px' }} />
      <div className="toolbar-item">
        <PageNumberingControl page={page} />
      </div>
    </div>
  )
}
