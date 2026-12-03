import { strFromU8, unzipSync } from 'fflate'
import type {
  PresentationModel,
  SlideAlignment,
  SlideAnchor,
  SlideModel,
  SlideParagraph,
  SlidePictureShape,
  SlideShape,
  SlideShapeSource,
  SlideTextRun,
  SlideTextShape,
} from '../types/slide'

const NS = {
  p: 'http://schemas.openxmlformats.org/presentationml/2006/main',
  a: 'http://schemas.openxmlformats.org/drawingml/2006/main',
  r: 'http://schemas.openxmlformats.org/officeDocument/2006/relationships',
  rel: 'http://schemas.openxmlformats.org/package/2006/relationships',
} as const

const EMU_PER_PT = 12700
const DEFAULT_SLIDE_WIDTH_EMU = 12192000
export const SLIDE_WIDTH_PX = 1280
export const SLIDE_HEIGHT_PX = 720

type ZipFiles = Record<string, Uint8Array>

interface PackageRel {
  id: string
  type: string
  target: string
}

interface ParseContext {
  files: ZipFiles
  themeColors: Record<string, string>
  imageUrls: Map<string, string>
  slideWidthEmu: number
}

export function emuToPx(emu: number, slideWidthEmu: number): number {
  return (emu * SLIDE_WIDTH_PX) / (slideWidthEmu || DEFAULT_SLIDE_WIDTH_EMU)
}

export function ptToPx(pt: number, slideWidthEmu: number): number {
  return emuToPx(pt * EMU_PER_PT, slideWidthEmu)
}

function parseXml(files: ZipFiles, partName: string): Document | null {
  const bytes = files[partName]
  if (!bytes) return null
  return new DOMParser().parseFromString(strFromU8(bytes, false), 'application/xml')
}

function directChild(parent: Element | Document | null, namespace: string, localName: string): Element | null {
  if (!parent) return null
  return Array.from(parent.children).find(
    (child) => child.namespaceURI === namespace && child.localName === localName,
  ) ?? null
}

function descendant(parent: Element | Document | null, namespace: string, localName: string): Element | null {
  if (!parent) return null
  return parent.getElementsByTagNameNS(namespace, localName)[0] ?? null
}

function descendants(parent: Element | Document | null, namespace: string, localName: string): Element[] {
  if (!parent) return []
  return Array.from(parent.getElementsByTagNameNS(namespace, localName))
}

function attr(element: Element | null, name: string, fallback = ''): string {
  return element?.getAttribute(name) ?? fallback
}

function numberAttr(element: Element | null, name: string, fallback: number): number {
  const value = Number(attr(element, name))
  return Number.isFinite(value) ? value : fallback
}

function relsPartName(partName: string): string {
  const slash = partName.lastIndexOf('/')
  return `${partName.slice(0, slash)}/_rels/${partName.slice(slash + 1)}.rels`
}

function resolvePartPath(basePart: string, target: string): string {
  if (target.startsWith('/')) return target.slice(1)
  const baseDir = basePart.slice(0, basePart.lastIndexOf('/'))
  const result: string[] = []
  for (const segment of `${baseDir}/${target}`.split('/')) {
    if (!segment || segment === '.') continue
    if (segment === '..') result.pop()
    else result.push(segment)
  }
  return result.join('/')
}

function parseRels(files: ZipFiles, partName: string): PackageRel[] {
  const doc = parseXml(files, relsPartName(partName))
  if (!doc) return []
  return descendants(doc, NS.rel, 'Relationship').map((element) => ({
    id: attr(element, 'Id'),
    type: attr(element, 'Type'),
    target: resolvePartPath(partName, attr(element, 'Target')),
  }))
}

function findRel(rels: PackageRel[], typeSuffix: string): PackageRel | undefined {
  return rels.find((rel) => rel.type.endsWith(typeSuffix))
}

function parseThemeColors(files: ZipFiles): Record<string, string> {
  const doc = parseXml(files, 'ppt/theme/theme1.xml')
  const scheme = descendant(doc, NS.a, 'clrScheme')
  if (!scheme) return {}

  const colors: Record<string, string> = {}
  for (const child of Array.from(scheme.children)) {
    const colorElement = Array.from(child.children).find(
      (element) => element.localName === 'srgbClr' || element.localName === 'sysClr',
    )
    if (!colorElement) continue
    const value =
      attr(colorElement, 'val') ||
      attr(colorElement, 'lastClr') ||
      'FFFFFF'
    colors[child.localName] = `#${value.toUpperCase()}`
  }
  return colors
}

function resolveColor(element: Element | null, themeColors: Record<string, string>): string | null {
  if (!element) return null
  const srgb = descendant(element, NS.a, 'srgbClr')
  if (srgb) return `#${attr(srgb, 'val', 'FFFFFF').toUpperCase()}`
  const scheme = descendant(element, NS.a, 'schemeClr')
  if (scheme) return themeColors[attr(scheme, 'val')] ?? '#FFFFFF'
  const preset = descendant(element, NS.a, 'prstClr')
  if (preset) return attr(preset, 'val') || null
  return null
}

function parseBackground(doc: Document | null, themeColors: Record<string, string>): string | null {
  const bg = descendant(doc?.getElementsByTagNameNS(NS.p, 'cSld')[0] ?? null, NS.p, 'bg')
  const bgPr = directChild(bg, NS.p, 'bgPr')
  return resolveColor(directChild(bgPr, NS.a, 'solidFill'), themeColors)
}

function parseAlignment(value: string): SlideAlignment {
  if (value === 'ctr') return 'center'
  if (value === 'r') return 'right'
  if (value === 'just') return 'justify'
  return 'left'
}

function parseAnchor(value: string): SlideAnchor {
  if (value === 'ctr') return 'middle'
  if (value === 'b') return 'bottom'
  return 'top'
}

function parseRun(element: Element, context: ParseContext): SlideTextRun {
  const rPr = directChild(element, NS.a, 'rPr')
  const textElement = directChild(element, NS.a, 't')
  const fill = directChild(rPr, NS.a, 'solidFill')
  const latin = descendant(rPr, NS.a, 'latin')
  const size = Number(attr(rPr, 'sz'))
  const boldFlag = attr(rPr, 'b')
  const italicFlag = attr(rPr, 'i')
  const rawText = textElement?.textContent ?? ''

  return {
    text: /^‹\s*[#dt]+\s*›$/i.test(rawText.trim()) ? '' : rawText,
    fontSizePt: Number.isFinite(size) && size > 0 ? size / 100 : null,
    bold: boldFlag === '1' || boldFlag === 'true',
    italic: italicFlag === '1' || italicFlag === 'true',
    color: resolveColor(fill, context.themeColors) ?? context.themeColors.lt1 ?? '#FFFFFF',
    fontFamily: attr(latin, 'typeface') || 'Calibri',
  }
}

function parseParagraph(element: Element, context: ParseContext): SlideParagraph {
  const pPr = directChild(element, NS.a, 'pPr')
  const lnSpc = directChild(pPr, NS.a, 'lnSpc')
  const spcPct = directChild(lnSpc, NS.a, 'spcPct')
  const spacingValue = Number(attr(spcPct, 'val'))
  const lineSpacing = Number.isFinite(spacingValue) && spacingValue > 0 ? spacingValue / 100000 : null

  const runs: SlideTextRun[] = []
  for (const child of Array.from(element.children)) {
    if (child.namespaceURI !== NS.a) continue
    if (child.localName === 'r') {
      runs.push(parseRun(child, context))
    } else if (child.localName === 'br') {
      runs.push({
        text: '\n',
        fontSizePt: null,
        bold: false,
        italic: false,
        color: '#FFFFFF',
        fontFamily: 'Calibri',
      })
    } else if (child.localName === 'fld') {
      runs.push(parseRun(child, context))
    }
  }

  return {
    runs,
    alignment: parseAlignment(attr(pPr, 'algn', 'l')),
    level: numberAttr(pPr, 'lvl', 0),
    marginLeftEmu: numberAttr(pPr, 'marL', 0),
    lineSpacing,
  }
}

function parseTransform(element: Element): { x: number; y: number; width: number; height: number } | null {
  const xfrm = directChild(directChild(element, NS.p, 'spPr'), NS.a, 'xfrm')
  const off = directChild(xfrm, NS.a, 'off')
  const ext = directChild(xfrm, NS.a, 'ext')
  if (!off || !ext) return null
  return {
    x: numberAttr(off, 'x', 0),
    y: numberAttr(off, 'y', 0),
    width: numberAttr(ext, 'cx', 0),
    height: numberAttr(ext, 'cy', 0),
  }
}

function parseTextShape(
  element: Element,
  context: ParseContext,
  source: SlideShapeSource,
): SlideTextShape | null {
  const transform = parseTransform(element)
  const txBody = directChild(element, NS.p, 'txBody')
  if (!transform || !txBody) return null

  const bodyPr = directChild(txBody, NS.a, 'bodyPr')
  const paragraphs = Array.from(txBody.children)
    .filter((child) => child.namespaceURI === NS.a && child.localName === 'p')
    .map((child) => parseParagraph(child, context))
    .filter((paragraph) => paragraph.runs.some((run) => run.text.length > 0))

  if (paragraphs.length === 0) return null

  return {
    kind: 'text',
    id: attr(descendant(directChild(element, NS.p, 'nvSpPr'), NS.p, 'cNvPr'), 'id') ?? `shape-${context.imageUrls.size}`,
    source,
    ...transform,
    insets: {
      top: numberAttr(bodyPr, 'tIns', 45720),
      right: numberAttr(bodyPr, 'rIns', 91440),
      bottom: numberAttr(bodyPr, 'bIns', 45720),
      left: numberAttr(bodyPr, 'lIns', 91440),
    },
    anchor: parseAnchor(attr(bodyPr, 'anchor', 't')),
    paragraphs,
  }
}

function parsePictureShape(
  element: Element,
  rels: PackageRel[],
  context: ParseContext,
  source: SlideShapeSource,
): SlidePictureShape | null {
  const transform = parseTransform(element)
  const blip = descendant(element, NS.a, 'blip')
  const embedId = blip?.getAttributeNS(NS.r, 'embed') ?? ''
  const rel = rels.find((item) => item.id === embedId)
  if (!transform || !rel) return null

  let src = context.imageUrls.get(rel.target)
  if (!src) {
    const bytes = context.files[rel.target]
    if (!bytes) return null
    const mime = rel.target.endsWith('.png') ? 'image/png' : rel.target.endsWith('.jpg') ? 'image/jpeg' : 'image/png'
    src = URL.createObjectURL(new Blob([bytes as BlobPart], { type: mime }))
    context.imageUrls.set(rel.target, src)
  }

  return {
    kind: 'picture',
    id: attr(descendant(directChild(element, NS.p, 'nvPicPr'), NS.p, 'cNvPr'), 'id') ?? `picture-${context.imageUrls.size}`,
    source,
    ...transform,
    src,
  }
}

function parseShapeTree(
  spTree: Element | null,
  rels: PackageRel[],
  context: ParseContext,
  source: SlideShapeSource,
): SlideShape[] {
  if (!spTree) return []
  const shapes: SlideShape[] = []
  for (const child of Array.from(spTree.children)) {
    if (child.namespaceURI !== NS.p) continue
    if (child.localName === 'sp') {
      const shape = parseTextShape(child, context, source)
      if (shape) shapes.push(shape)
    } else if (child.localName === 'pic') {
      const shape = parsePictureShape(child, rels, context, source)
      if (shape) shapes.push(shape)
    }
  }
  return shapes
}

function titleFromShapes(shapes: SlideShape[], fallback: string): string {
  for (const shape of shapes) {
    if (shape.kind !== 'text') continue
    const text = shape.paragraphs
      .map((paragraph) => paragraph.runs.map((run) => run.text).join(''))
      .join(' ')
      .replace(/\s+/g, ' ')
      .trim()
    if (text) return text
  }
  return fallback
}

function parseInheritedShapes(
  partName: string,
  rels: PackageRel[],
  context: ParseContext,
  source: SlideShapeSource,
): { shapes: SlideShape[]; background: string | null } {
  const doc = parseXml(context.files, partName)
  const cSld = descendant(doc, NS.p, 'cSld')
  const shapes = parseShapeTree(directChild(cSld, NS.p, 'spTree'), rels, context, source)
  return {
    shapes,
    background: parseBackground(doc, context.themeColors),
  }
}

function parseSlide(
  partName: string,
  index: number,
  context: ParseContext,
): SlideModel {
  const slideDoc = parseXml(context.files, partName)
  const slideRels = parseRels(context.files, partName)
  const layoutRel = findRel(slideRels, '/slideLayout')
  const layoutPartName = layoutRel?.target ?? ''
  const layoutRels = parseRels(context.files, layoutPartName)
  const masterRel = findRel(layoutRels, '/slideMaster')
  const masterPartName = masterRel?.target ?? ''

  const master = parseInheritedShapes(masterPartName, layoutRels, context, 'master')
  const layout = parseInheritedShapes(layoutPartName, layoutRels, context, 'layout')
  const cSld = descendant(slideDoc, NS.p, 'cSld')
  const slideShapes = parseShapeTree(directChild(cSld, NS.p, 'spTree'), slideRels, context, 'slide')
  const slideBackground = parseBackground(slideDoc, context.themeColors)

  const shapes = [...master.shapes, ...layout.shapes, ...slideShapes]
  const background = slideBackground ?? layout.background ?? master.background ?? context.themeColors.dk1 ?? '#000000'

  return {
    index,
    partName,
    layoutName: layoutPartName.split('/').pop() ?? '',
    title: titleFromShapes(slideShapes, `Slide ${index + 1}`),
    background,
    shapes,
  }
}

export async function loadPresentation(): Promise<PresentationModel> {
  const response = await fetch(`${import.meta.env.BASE_URL}template.pptx`)
  if (!response.ok) {
    throw new Error(`Não foi possível carregar o template (${response.status}).`)
  }

  const files = unzipSync(new Uint8Array(await response.arrayBuffer())) as ZipFiles
  const presentationDoc = parseXml(files, 'ppt/presentation.xml')
  if (!presentationDoc) throw new Error('O arquivo de template não contém ppt/presentation.xml.')

  const sizeElement = descendant(presentationDoc, NS.p, 'sldSz')
  const widthEmu = numberAttr(sizeElement, 'cx', DEFAULT_SLIDE_WIDTH_EMU)
  const heightEmu = numberAttr(sizeElement, 'cy', 6858000)

  const presentationRels = parseRels(files, 'ppt/presentation.xml')
  const slideIdList = descendant(presentationDoc, NS.p, 'sldIdLst')
  const slideParts = slideIdList
    ? Array.from(slideIdList.children)
        .map((element) => {
          const id = element.getAttributeNS(NS.r, 'id') ?? ''
          return presentationRels.find((rel) => rel.id === id)?.target
        })
        .filter((part): part is string => Boolean(part))
    : []

  const context: ParseContext = {
    files,
    themeColors: parseThemeColors(files),
    imageUrls: new Map(),
    slideWidthEmu: widthEmu,
  }

  return {
    widthEmu,
    heightEmu,
    slides: slideParts.map((partName, index) => parseSlide(partName, index, context)),
  }
}
