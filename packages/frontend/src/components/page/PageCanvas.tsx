import { useEffect, useRef } from 'react'
import type { Page } from '@imprime/sdk'
import { getPageBackground } from '@imprime/sdk'
import { SVGShape } from './svg/SVGShape'
import { SVGSelectionWrapper } from './svg/SVGSelectionWrapper'
import { SVGDrawingPreview } from './svg/SVGDrawingPreview'
import { SVGDropHighlight } from './svg/SVGDropHighlight'
import { SVGBox } from './svg/SVGBox'
import { useEditorStore } from '../../store/editor/EditorStore'
import { selectPageSize } from '../../store/editor/selectors'

interface PageCanvasProps {
    page: Page
    width: number
    height: number
    readonly?: boolean
}

export function PageCanvas({
    page,
    width,
    height,
    readonly = false,
}: PageCanvasProps) {
    const svgRef = useRef<SVGSVGElement>(null)
    const selectShape = useEditorStore(state => state.selectShape)
    const startDrawing = useEditorStore(state => state.startDrawing)
    const updateDrawing = useEditorStore(state => state.updateDrawing)
    const finishDrawing = useEditorStore(state => state.finishDrawing)
    const isDrawing = useEditorStore(state => state.isDrawing)
    const selectedTool = useEditorStore(state => state.selectedTool)
    const pageSize = useEditorStore(selectPageSize)
    const isDragging = useEditorStore(state => state.dragData !== null)
    const onDragMove = useEditorStore(state => state.onMouseMove)
    const onDragEnd = useEditorStore(state => state.onMouseUp)

    // A drag of the selected shape — move, resize, turn — follows the pointer
    // over the whole document, past the page's edges. One listener for the
    // page being edited, not one per shape: each would replay the move.
    useEffect(() => {
        if (readonly || !isDragging) return

        const handleDocumentMouseMove = (e: MouseEvent) => {
            onDragMove(e.clientX, e.clientY, e.shiftKey)
        }

        const handleDocumentMouseUp = () => {
            onDragEnd()
        }

        document.addEventListener('mousemove', handleDocumentMouseMove)
        document.addEventListener('mouseup', handleDocumentMouseUp)

        return () => {
            document.removeEventListener('mousemove', handleDocumentMouseMove)
            document.removeEventListener('mouseup', handleDocumentMouseUp)
        }
    }, [readonly, isDragging, onDragMove, onDragEnd])

    const scale = Math.min(width / pageSize.width, height / pageSize.height)
    // The page's own background, as the export draws it under every shape.
    const background = getPageBackground(page.root, pageSize)

    // Convert mouse position to SVG coordinates
    const getSVGCoordinates = (clientX: number, clientY: number): { x: number; y: number } | null => {
        if (!svgRef.current) return null

        const rect = svgRef.current.getBoundingClientRect()
        const x = (clientX - rect.left) / scale
        const y = (clientY - rect.top) / scale

        return { x, y }
    }

    const handleMouseDown = (e: React.MouseEvent<SVGSVGElement>) => {
        if (readonly) return

        const target = e.target as SVGElement
        // Check if clicked on empty area (svg element or background rect with no data-shape-id)
        const clickedOnEmpty = target === svgRef.current ||
                               target.tagName === 'svg' ||
                               (target.tagName === 'rect' && !target.closest('[data-shape-id]'))

        const coords = getSVGCoordinates(e.clientX, e.clientY)
        if (!coords) return

        // Every tool but 'move' draws its shape (ToolSlice.drawnShape).
        if (selectedTool !== 'move') {
            startDrawing(coords.x, coords.y)
        } else if (clickedOnEmpty) {
            // Deselect shapes only if clicked on empty area
            selectShape(null)
        }
    }

    const handleMouseMove = (e: React.MouseEvent<SVGSVGElement>) => {
        if (readonly || !isDrawing) return

        const coords = getSVGCoordinates(e.clientX, e.clientY)
        if (!coords) return

        updateDrawing(coords.x, coords.y)
    }

    const handleMouseUp = () => {
        if (readonly || !isDrawing) return
        finishDrawing()
    }

    return (
        <div
            style={{
                width,
                height,
                backgroundColor: '#ffffff',
                border: '2px solid #e5e7eb',
                overflow: 'hidden',
                boxShadow: '0 0 6px 1px rgb(0 0 0 / 0.1)',
                position: 'relative',
            }}
        >
            <svg
                ref={svgRef}
                width={pageSize.width}
                height={pageSize.height}
                viewBox={`0 0 ${pageSize.width} ${pageSize.height}`}
                style={{
                    width: '100%',
                    height: '100%',
                }}
                onMouseDown={handleMouseDown}
                onMouseMove={handleMouseMove}
                onMouseUp={handleMouseUp}
            >
                {/* Background */}
                <rect width={pageSize.width} height={pageSize.height} fill="#ffffff" />
                {/* Not a target: a click on it is a click on the empty page. */}
                {background && (
                    <g pointerEvents="none">
                        <SVGBox box={background} />
                    </g>
                )}

                {/* Existing shapes */}
                {page.shapes.map((shape) => (
                    <SVGSelectionWrapper
                        key={shape.id}
                        shape={shape}
                        readonly={readonly}
                    >
                        <SVGShape shape={shape} readonly={readonly} />
                    </SVGSelectionWrapper>
                ))}

                {/* Drawing preview (only in edit mode) */}
                {!readonly && <SVGDrawingPreview />}

                {/* Highlights the group that would receive the shape on drop */}
                {!readonly && <SVGDropHighlight />}
            </svg>
        </div>
    )
}
