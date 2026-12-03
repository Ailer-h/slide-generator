export type SlideAlignment = 'left' | 'center' | 'right' | 'justify'
export type SlideAnchor = 'top' | 'middle' | 'bottom'

export interface SlideTextRun {
  text: string
  fontSizePt: number | null
  bold: boolean
  italic: boolean
  color: string
  fontFamily: string
}

export interface SlideParagraph {
  runs: SlideTextRun[]
  alignment: SlideAlignment
  level: number
  marginLeftEmu: number
  lineSpacing: number | null
}

export interface SlideInsets {
  top: number
  right: number
  bottom: number
  left: number
}

export type SlideShapeSource = 'master' | 'layout' | 'slide'

interface SlideShapeBase {
  id: string
  source: SlideShapeSource
  x: number
  y: number
  width: number
  height: number
}

export interface SlideTextShape extends SlideShapeBase {
  kind: 'text'
  insets: SlideInsets
  anchor: SlideAnchor
  paragraphs: SlideParagraph[]
}

export interface SlidePictureShape extends SlideShapeBase {
  kind: 'picture'
  src: string
}

export type SlideShape = SlideTextShape | SlidePictureShape

export interface SlideModel {
  index: number
  partName: string
  layoutName: string
  title: string
  background: string
  shapes: SlideShape[]
}

export interface PresentationModel {
  widthEmu: number
  heightEmu: number
  slides: SlideModel[]
}
