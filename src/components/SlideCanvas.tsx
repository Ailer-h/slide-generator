import { useEffect, useRef, useState, type CSSProperties } from 'react'
import { emuToPx, ptToPx, SLIDE_HEIGHT_PX, SLIDE_WIDTH_PX } from '../lib/pptx'
import type { SlideModel, SlideTextShape } from '../types/slide'

interface SlideCanvasProps {
  slide: SlideModel
  slideWidthEmu: number
  className?: string
}

function textShapeStyle(shape: SlideTextShape, slideWidthEmu: number): CSSProperties {
  return {
    left: emuToPx(shape.x, slideWidthEmu),
    top: emuToPx(shape.y, slideWidthEmu),
    width: emuToPx(shape.width, slideWidthEmu),
    height: emuToPx(shape.height, slideWidthEmu),
    padding: `${emuToPx(shape.insets.top, slideWidthEmu)}px ${emuToPx(shape.insets.right, slideWidthEmu)}px ${emuToPx(shape.insets.bottom, slideWidthEmu)}px ${emuToPx(shape.insets.left, slideWidthEmu)}px`,
    justifyContent:
      shape.anchor === 'middle' ? 'center' : shape.anchor === 'bottom' ? 'flex-end' : 'flex-start',
  }
}

export function SlideCanvas({ slide, slideWidthEmu, className = '' }: SlideCanvasProps) {
  const frameRef = useRef<HTMLDivElement>(null)
  const [scale, setScale] = useState(1)

  useEffect(() => {
    const frame = frameRef.current
    if (!frame) return

    const updateScale = () => setScale(frame.clientWidth / SLIDE_WIDTH_PX)
    updateScale()

    const observer = new ResizeObserver(updateScale)
    observer.observe(frame)
    return () => observer.disconnect()
  }, [])

  return (
    <div ref={frameRef} className={`slide-frame ${className}`.trim()}>
      <div
        className="slide-stage"
        style={{
          width: SLIDE_WIDTH_PX,
          height: SLIDE_HEIGHT_PX,
          transform: `scale(${scale})`,
        }}
      >
        <div className="slide-background" style={{ background: slide.background }} />

        {slide.shapes.map((shape) => {
          if (shape.kind === 'picture') {
            return (
              <img
                key={shape.id}
                className="slide-picture"
                src={shape.src}
                alt=""
                draggable={false}
                style={{
                  left: emuToPx(shape.x, slideWidthEmu),
                  top: emuToPx(shape.y, slideWidthEmu),
                  width: emuToPx(shape.width, slideWidthEmu),
                  height: emuToPx(shape.height, slideWidthEmu),
                }}
              />
            )
          }

          return (
            <div
              key={shape.id}
              className="slide-text-shape"
              style={textShapeStyle(shape, slideWidthEmu)}
            >
              {shape.paragraphs.map((paragraph, paragraphIndex) => (
                <p
                  key={paragraphIndex}
                  className="slide-paragraph"
                  style={{
                    textAlign: paragraph.alignment,
                    marginLeft: emuToPx(paragraph.marginLeftEmu, slideWidthEmu),
                    lineHeight: paragraph.lineSpacing ?? 1.15,
                  }}
                >
                  {paragraph.runs.map((run, runIndex) => (
                    <span
                      key={runIndex}
                      style={{
                        fontFamily: `"${run.fontFamily}", Calibri, sans-serif`,
                        fontSize: run.fontSizePt ? ptToPx(run.fontSizePt, slideWidthEmu) : undefined,
                        fontWeight: run.bold ? 700 : 400,
                        fontStyle: run.italic ? 'italic' : 'normal',
                        color: run.color,
                      }}
                    >
                      {run.text}
                    </span>
                  ))}
                </p>
              ))}
            </div>
          )
        })}
      </div>
    </div>
  )
}
