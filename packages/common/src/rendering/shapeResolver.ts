import type {
  Page,
  Shape,
  GroupShape,
  RectangleShape,
  TextBoxShape,
  ImageShape,
  VariableElement,
  CustomText,
  TextRun,
  PageNumbering,
  PageRoot,
  PageSize,
} from '../types.js'
import { isContainerShape } from '../types.js'
import { layoutTree } from './groupLayout.js'
import { PAGE_NUMBER_SHAPE_ID, showsPageNumber } from './pageNumbering.js'
import { isPageLaidOut, layoutPage, pageRootGroup } from './pageRoot.js'
import { getBorderOverhang } from './boxGeometry.js'
import { getContentFrame, shapeToPage, PAGE_FRAME, type Frame } from './rotation.js'
import {
  isConditionMet,
  resolveVariable,
  stringifyVariableValue,
  type ResolveContext,
  type VariableScope,
  type VariableScopeFrame,
} from './variables.js'

export type { ResolveContext }

function reidShape(shape: Shape, suffix: string): Shape {
  const id = `${shape.id}::${suffix}`
  return isContainerShape(shape)
    ? { ...shape, id, children: shape.children.map(child => reidShape(child, suffix)) } as Shape
    : { ...shape, id } as Shape
}

// A copy of a repeated group, and the scope its variables resolve in: the
// frame of its own item on top of its parent's.
interface Copy {
  shape: GroupShape
  scope: VariableScope
}

// The copies of a repeated group, one per item, each with its item's frame.
// A group whose list is unset, unknown, not a list or empty has none.
function repeatGroup(group: GroupShape, ctx: ResolveContext | undefined, scope: VariableScope): Copy[] {
  const variableId = group.repeat?.variableId
  if (!variableId) return []

  const items = resolveVariable(variableId, ctx, group.repeat?.itemPath, scope)
  if (!Array.isArray(items)) return []

  return items.map((item, i) => {
    // The frame is what the copy addresses: same variable, and the path of the
    // list being iterated ('' at the top level, 'moves' for a nested repeat).
    const frame: VariableScopeFrame = { variableId, path: group.repeat?.itemPath ?? '', value: item }
    // Each copy reforges its ids so the renderer never sees duplicate keys —
    // the authored ids are only unique within the source tree.
    const suffix = `rep-${group.id}-${i}`
    const copy: GroupShape = {
      ...group,
      id: `${group.id}::${suffix}`,
      children: group.children.map(child => reidShape(child, suffix)),
    }
    return { shape: copy, scope: [...scope, frame] }
  })
}

// In a parent without a layout, a repeated group's copies are stacked
// downwards from where it stands: as a hugging column of them, so that a copy
// which grows pushes the next one down. The column paints nothing.
function stackCopies(group: GroupShape, copies: Shape[]): GroupShape {
  return {
    type: 'group',
    id: `${group.id}::copies`,
    x: group.x,
    y: group.y,
    width: group.width,
    height: group.height,
    layout: 'vertical',
    hug: true,
    children: copies.map(copy => ({ ...copy, x: 0, y: 0 }) as Shape),
  }
}

/**
 * What a list of siblings becomes once the data is applied: hidden shapes and
 * those whose condition fails are gone — they take no room in a layout — a
 * repeated group is replaced by its copies, in place, and every value read
 * from an item is baked in, while the item is still known. A copy's
 * condition is checked against its own item.
 *
 * `freeForm` is the parent having no layout to place copies with.
 */
function instantiate(
  shapes: Shape[],
  ctx: ResolveContext | undefined,
  scope: VariableScope,
  freeForm: boolean,
): Shape[] {
  const out: Shape[] = []
  for (const shape of shapes) {
    if (shape.hidden) continue

    if (shape.type === 'group' && shape.repeat) {
      const copies = repeatGroup(shape, ctx, scope)
        .filter(copy => isConditionMet(copy.shape.visibleWhen, ctx, copy.scope))
        .map(copy => applyData(copy.shape, ctx, copy.scope))
      if (freeForm) {
        if (copies.length > 0) out.push(stackCopies(shape, copies))
      } else {
        out.push(...copies)
      }
      continue
    }

    if (isConditionMet(shape.visibleWhen, ctx, scope)) out.push(applyData(shape, ctx, scope))
  }
  return out
}

function applyData(shape: Shape, ctx: ResolveContext | undefined, scope: VariableScope): Shape {
  switch (shape.type) {
    case 'group':
      return { ...shape, children: instantiate(shape.children, ctx, scope, !shape.layout || shape.layout === 'none') }
    case 'text':
      return bakeTextBox(shape, ctx, scope)
    case 'image':
      return bakeImage(shape, ctx, scope)
    default:
      return shape
  }
}

export interface GroupBox {
  // Painted under the children.
  background: RectangleShape | null
  // Stroked over them, as a frame's border is in Figma: centred on the
  // group's edge, it would otherwise be half hidden by a child that fills the
  // group up to that edge — a table's header row under the table's border.
  border: RectangleShape | null
}

/**
 * A group's own background and border, as rectangles both renderers already
 * draw, at the group's position and turned with it. Each is null when there
 * is nothing to paint.
 */
export function getGroupBox(group: GroupShape): GroupBox {
  const hasFill = group.fill !== undefined && group.fill !== 'none' && group.fill !== 'transparent'
  const hasStroke = group.stroke !== undefined && getBorderOverhang(group) > 0
  const base = {
    type: 'rectangle' as const,
    x: group.x,
    y: group.y,
    width: group.width,
    height: group.height,
    rotation: group.rotation,
    cornerRadius: group.cornerRadius,
  }

  return {
    background: hasFill && group.fill !== undefined
      ? { ...base, id: `${group.id}::fill`, fill: group.fill }
      : null,
    border: hasStroke
      ? {
          ...base,
          id: `${group.id}::border`,
          fill: 'none',
          stroke: group.stroke,
          strokeWidth: group.strokeWidth,
          strokeWidths: group.strokeWidths,
          strokeStyle: group.strokeStyle,
        }
      : null,
  }
}

/**
 * The page's own background, as the rectangle both renderers draw under every
 * shape: its root group's (`pageRootGroup`), from `root.fill`. Null when it
 * has none, the page left white.
 */
export function getPageBackground(root: PageRoot | undefined, size: PageSize): RectangleShape | null {
  return getGroupBox(pageRootGroup(root, size, [])).background
}

// A variable run commits to its text here, an item-scoped one while the
// scope stack is still live: the renderer runs after `resolveShapes` has
// flattened the tree and cannot know which iteration a run came from. Every
// run is baked, template-scoped ones too, so that what leaves the resolution
// is literal text: the PDF and the preview draw it as it is.
function bakeVariableRun(
  run: VariableElement,
  ctx: ResolveContext | undefined,
  scope: VariableScope,
): CustomText {
  const { type, variableId, itemPath, children, ...formatting } = run
  return {
    ...formatting,
    text: stringifyVariableValue(resolveVariable(variableId, ctx, itemPath, scope)),
  }
}

function hasVariableRun(shape: TextBoxShape): boolean {
  return shape.paragraphes.some(paragraph =>
    paragraph.children.some(child => 'type' in child && child.type === 'variable')
  )
}

function bakeTextBox(
  shape: TextBoxShape,
  ctx: ResolveContext | undefined,
  scope: VariableScope,
): TextBoxShape {
  // A box with no variable run is handed back untouched — the common case,
  // and what makes the scan worth it. A run carrying an `itemPath` outside any
  // repeat is baked too, to the empty string it resolves to.
  if (!hasVariableRun(shape)) return shape

  return {
    ...shape,
    paragraphes: shape.paragraphes.map(paragraph => ({
      ...paragraph,
      children: paragraph.children.map(child =>
        'type' in child && child.type === 'variable' ? bakeVariableRun(child, ctx, scope) : child
      ),
    })),
  }
}

// A box bound to a variable commits to its image here, while the scope stack
// is still live, as an item-scoped text run does: the renderer cannot know
// which iteration a box came from. Every box goes through here, bound or not,
// so `resolvedImage` only ever holds what this wrote. A value that is not a
// string — or an empty one, with no default to fall back on — leaves the box
// empty. Whether a string is a drawable image is the renderer's to check.
function bakeImage(shape: ImageShape, ctx: ResolveContext | undefined, scope: VariableScope): ImageShape {
  const { resolvedImage: _authored, ...authored } = shape
  if (!shape.imageVariable) return authored

  const value = resolveVariable(shape.imageVariable, ctx, shape.itemPath, scope)
  return {
    ...authored,
    imageId: undefined,
    resolvedImage: typeof value === 'string' && value.trim() !== '' ? value : undefined,
  }
}

// Into page space, as leaves: each group's box around its children — its
// background under them, its border over them. `frame` is where the siblings'
// coordinates lie on the page: a turned group turns its children with it, so
// each leaf carries the sum of its ancestors' rotations and its own, about
// its own centre, placed where the turns take that centre.
function flatten(shapes: Shape[], frame: Frame): Shape[] {
  const out: Shape[] = []
  for (const shape of shapes) {
    const placed = shapeToPage(shape, frame)
    if (placed.type !== 'group') {
      out.push(placed)
      continue
    }
    const { background, border } = getGroupBox(placed)
    if (background) out.push(background)
    out.push(...flatten(placed.children, getContentFrame(frame, shape)))
    if (border) out.push(border)
  }
  return out
}

// The page a tree is the shapes of, as their root group: its layout, and the
// size it lays them out in.
export interface PageContainer {
  root?: PageRoot
  size: PageSize
}

/**
 * Flatten a shape tree into absolute-positioned leaves, in three passes: the
 * data (hidden shapes and failed conditions dropped, repeated groups copied,
 * item values baked), then the layout of what that left (`layoutPage`: hugging
 * groups sized, children placed — the shapes at the root by `page`, when it
 * has a layout), then page space, with each group's box emitted as rectangles
 * and its rotation composed into its leaves — the page's background first,
 * under them all. Without `page`, the root is free and paints nothing.
 */
export function resolveShapes(
  shapes: Shape[],
  ctx?: ResolveContext,
  scope: VariableScope = [],
  page?: PageContainer,
): Shape[] {
  const instances = instantiate(shapes, ctx, scope, !isPageLaidOut(page?.root))
  const laidOut = page ? layoutPage(instances, page.root, page.size) : layoutTree(instances)
  const background = page ? getPageBackground(page.root, page.size) : null
  return background ? [background, ...flatten(laidOut, PAGE_FRAME)] : flatten(laidOut, PAGE_FRAME)
}

// The copies of a page, each with the scope its shapes resolve in: a page
// that is not repeated is its own single copy, with an empty scope. A repeated
// page whose list is unset, unknown, not a list or empty has none.
function pageCopies(page: Page, ctx: ResolveContext | undefined): { page: Page; scope: VariableScope }[] {
  if (!page.repeat) return [{ page, scope: [] }]
  const variableId = page.repeat.variableId
  if (!variableId) return []

  const items = resolveVariable(variableId, ctx)
  if (!Array.isArray(items)) return []

  // A page iterates a variable's own value, so its frame's path is the root.
  // Each copy reforges its id so the renderer never sees a duplicate key.
  return items.map((item, i) => ({
    page: { ...page, _id: `${page._id}::rep-${i}` },
    scope: [{ variableId, path: '', value: item }],
  }))
}

// A page's leaves with its page-number runs written: `number` is the page's,
// 1-based, and `total` the count, both in the PDF.
function bakePageNumbers(shapes: Shape[], number: number, total: number): Shape[] {
  return shapes.map(shape => {
    if (shape.type !== 'text') return shape
    const hasPageNumber = shape.paragraphes.some(paragraph =>
      paragraph.children.some(child => 'type' in child && child.type === 'page-number')
    )
    if (!hasPageNumber) return shape
    return {
      ...shape,
      paragraphes: shape.paragraphes.map(paragraph => ({
        ...paragraph,
        children: paragraph.children.map((child): TextRun => {
          if (!('type' in child) || child.type !== 'page-number') return child
          const { type, kind, children, ...formatting } = child
          return { ...formatting, text: String(kind === 'total' ? total : number) }
        }),
      })),
    }
  })
}

/**
 * The pages a template exports, in order, once the data is applied: a
 * repeated page is replaced by its copies, in place; a copy whose condition
 * fails — checked against its own item, as a repeated group's — is gone; and
 * each copy's shapes are resolved (`resolveShapes`) in its item's scope, laid
 * out by the page's `root` in `pageSize`, the template's page-number box
 * floating over them where `showsPageNumber` puts it. Page numbers are written
 * last, once the pages are counted: what is left holds literal text only.
 */
export function resolvePages(
  pages: Page[],
  pageSize: PageSize,
  ctx?: ResolveContext,
  numbering?: PageNumbering,
): Page[] {
  const copies = pages.flatMap(page =>
    pageCopies(page, ctx)
      .filter(copy => isConditionMet(page.visibleWhen, ctx, copy.scope))
      .map(copy => ({ ...copy, source: page }))
  )
  return copies.map(({ page, scope, source }, index) => {
    const shapes = numbering && showsPageNumber(numbering, source, index)
      ? [...source.shapes, { ...numbering.box, id: PAGE_NUMBER_SHAPE_ID }]
      : source.shapes
    const resolved = resolveShapes(shapes, ctx, scope, { root: source.root, size: pageSize })
    return { ...page, shapes: bakePageNumbers(resolved, index + 1, copies.length) }
  })
}
