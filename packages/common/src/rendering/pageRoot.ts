import type { GroupShape, PageRoot, PageSize, Shape } from '../types.js'
import { isContainerShape } from '../types.js'
import { layoutTree } from './groupLayout.js'
import { PAGE_NUMBER_SHAPE_ID } from './pageNumbering.js'

// The id the page goes by while it stands as its shapes' root group. Never
// stored, and nothing looks a shape up by it; its background is drawn as
// `<id>::fill`, as a group's is (`getPageBackground`).
export const PAGE_ROOT_ID = '::page'

/**
 * The page as the group its shapes are the children of: at the page's origin,
 * as large as the page, laid out as `root` says, its background `root.fill`.
 * It does not hug: a page's size is the template's.
 */
export function pageRootGroup(root: PageRoot | undefined, size: PageSize, children: Shape[]): GroupShape {
  return {
    ...root,
    type: 'group',
    id: PAGE_ROOT_ID,
    x: 0,
    y: 0,
    width: size.width,
    height: size.height,
    children,
  }
}

// Whether the page places its shapes itself, rather than leaving them at their
// own x and y.
export function isPageLaidOut(root: PageRoot | undefined): boolean {
  return root?.layout !== undefined && root.layout !== 'none'
}

// The template's page-number box floats over the page, where it is: the page
// does not lay it out.
const isFloating = (shape: Shape) => shape.id === PAGE_NUMBER_SHAPE_ID

/**
 * A page's shapes laid out: every group's children placed (`layoutTree`), and
 * the shapes at the root placed by the page itself when it has a layout. The
 * page-number box, when among them, keeps its place and its rank in the
 * drawing order. The one entry point the editor's write path, the agents' and
 * the export share.
 */
export function layoutPage(shapes: Shape[], root: PageRoot | undefined, size: PageSize): Shape[] {
  if (!isPageLaidOut(root)) return layoutTree(shapes)

  const [page] = layoutTree([pageRootGroup(root, size, shapes.filter(shape => !isFloating(shape)))])
  const placed = isContainerShape(page) ? page.children : []
  let next = 0
  return shapes.map(shape => (isFloating(shape) ? shape : placed[next++] ?? shape))
}
