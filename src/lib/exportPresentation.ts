import { createElement } from 'react'
import { createRoot } from 'react-dom/client'
import html2canvas from 'html2canvas'
import { jsPDF } from 'jspdf'
import { strFromU8, strToU8, unzipSync, zipSync } from 'fflate'
import { SlideCanvas } from '../components/SlideCanvas'
import { applyOverrides } from './massOrder'
import { createCustomSlideModel, type DeckSlide } from './deckLayout'
import type { SlideModel, PresentationModel } from '../types/slide'

const NS = {
  a: 'http://schemas.openxmlformats.org/drawingml/2006/main',
  p: 'http://schemas.openxmlformats.org/presentationml/2006/main',
  r: 'http://schemas.openxmlformats.org/officeDocument/2006/relationships',
  rel: 'http://schemas.openxmlformats.org/package/2006/relationships',
} as const

const SLIDE_REL_TYPE = `${NS.r}/slide`
const SLIDE_CONTENT_TYPE =
  'application/vnd.openxmlformats-officedocument.presentationml.slide+xml'

let cachedTemplate: Uint8Array | null = null

async function loadTemplateZip(): Promise<Uint8Array> {
  if (cachedTemplate) return cachedTemplate
  const response = await fetch(`${import.meta.env.BASE_URL}template.pptx`)
  if (!response.ok) throw new Error('Não foi possível carregar o template para exportação.')
  cachedTemplate = new Uint8Array(await response.arrayBuffer())
  return cachedTemplate
}

export function resolveDeckSlide(
  presentation: PresentationModel,
  slide: DeckSlide,
): SlideModel | null {
  if (slide.custom) return createCustomSlideModel(presentation, slide.custom)
  const source = presentation.slides[slide.sourceSlideIndex]
  return source ? applyOverrides(source, slide.overrides) : null
}

function escapeXml(value: string): string {
  return value
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&apos;')
}

function xmlDeclaration(xml: string): string {
  return xml.startsWith('<?xml')
    ? xml
    : `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>${xml}`
}

function parseXml(xml: string): Document {
  const doc = new DOMParser().parseFromString(xml, 'application/xml')
  if (doc.getElementsByTagName('parsererror').length > 0) {
    throw new Error('Um slide do template está em formato inválido.')
  }
  return doc
}

function serializeXml(doc: Document): string {
  return xmlDeclaration(new XMLSerializer().serializeToString(doc))
}

function findShapeById(doc: Document, shapeId: string): Element | null {
  const props = Array.from(doc.getElementsByTagNameNS(NS.p, 'cNvPr'))
  const match = props.find((element) => element.getAttribute('id') === shapeId)
  return match?.parentElement?.parentElement ?? null
}

function applyOverridesToXml(xml: string, overrides: Record<string, string[]>): string {
  if (Object.keys(overrides).length === 0) return xml

  const doc = parseXml(xml)
  Object.entries(overrides).forEach(([shapeId, lines]) => {
    const shape = findShapeById(doc, shapeId)
    if (!shape) return

    const txBody = Array.from(shape.children).find(
      (child) => child.namespaceURI === NS.p && child.localName === 'txBody',
    )
    if (!txBody) return

    const paragraphs = Array.from(txBody.children).filter(
      (child) => child.namespaceURI === NS.a && child.localName === 'p',
    )
    const template = paragraphs[0] ?? null
    paragraphs.forEach((paragraph) => txBody.removeChild(paragraph))

    lines.forEach((line) => {
      const paragraph = template
        ? (template.cloneNode(true) as Element)
        : doc.createElementNS(NS.a, 'a:p')

      const runs = Array.from(paragraph.getElementsByTagNameNS(NS.a, 'r'))
      Array.from(paragraph.getElementsByTagNameNS(NS.a, 'br')).forEach((br) => {
        br.parentNode?.removeChild(br)
      })

      let targetRun: Element
      if (runs.length > 0) {
        targetRun = runs[0]
        runs.slice(1).forEach((run) => run.parentNode?.removeChild(run))
      } else {
        targetRun = doc.createElementNS(NS.a, 'a:r')
        targetRun.appendChild(doc.createElementNS(NS.a, 'a:rPr'))
        paragraph.insertBefore(targetRun, paragraph.firstChild)
      }

      let textNode = Array.from(targetRun.children).find(
        (child) => child.namespaceURI === NS.a && child.localName === 't',
      )
      if (!textNode) {
        textNode = doc.createElementNS(NS.a, 'a:t')
        targetRun.appendChild(textNode)
      }
      textNode.textContent = line
      textNode.setAttributeNS('http://www.w3.org/XML/1998/namespace', 'xml:space', 'preserve')
      txBody.appendChild(paragraph)
    })
  })

  return serializeXml(doc)
}

interface CustomSlideText {
  title: string
  lines: string[]
}

function customSlideXml(data: CustomSlideText): string {
  const width = 12192000
  const height = 6858000
  const margin = Math.round(width * 0.08)
  const contentWidth = width - margin * 2

  const titleShape = `
    <p:sp>
      <p:nvSpPr><p:cNvPr id="2" name="Título"/><p:cNvSpPr/><p:nvPr/></p:nvSpPr>
      <p:spPr>
        <a:xfrm><a:off x="${margin}" y="${Math.round(height * 0.18)}"/><a:ext cx="${contentWidth}" cy="${Math.round(height * 0.16)}"/></a:xfrm>
        <a:prstGeom prst="rect"><a:avLst/></a:prstGeom><a:noFill/><a:ln><a:noFill/></a:ln>
      </p:spPr>
      <p:txBody>
        <a:bodyPr wrap="square" anchor="ctr"/><a:lstStyle/>
        <a:p><a:pPr algn="ctr"/><a:r><a:rPr lang="pt-BR" sz="4000" b="1" dirty="0"><a:solidFill><a:srgbClr val="F2B705"/></a:solidFill><a:latin typeface="Calibri"/></a:rPr><a:t>${escapeXml(data.title)}</a:t></a:r></a:p>
      </p:txBody>
    </p:sp>`

  const bodyShape = `
    <p:sp>
      <p:nvSpPr><p:cNvPr id="3" name="Texto"/><p:cNvSpPr/><p:nvPr/></p:nvSpPr>
      <p:spPr>
        <a:xfrm><a:off x="${margin}" y="${Math.round(height * 0.38)}"/><a:ext cx="${contentWidth}" cy="${Math.round(height * 0.5)}"/></a:xfrm>
        <a:prstGeom prst="rect"><a:avLst/></a:prstGeom><a:noFill/><a:ln><a:noFill/></a:ln>
      </p:spPr>
      <p:txBody>
        <a:bodyPr wrap="square" anchor="t"/><a:lstStyle/>
        ${data.lines
          .map(
            (line) =>
              `<a:p><a:pPr algn="ctr"/><a:r><a:rPr lang="pt-BR" sz="2800" dirty="0"><a:solidFill><a:srgbClr val="FFFFFF"/></a:solidFill><a:latin typeface="Calibri"/></a:rPr><a:t>${escapeXml(line)}</a:t></a:r></a:p>`,
          )
          .join('')}
      </p:txBody>
    </p:sp>`

  return xmlDeclaration(`
<p:sld xmlns:a="${NS.a}" xmlns:r="${NS.r}" xmlns:p="${NS.p}">
  <p:cSld>
    <p:bg><p:bgPr><a:solidFill><a:srgbClr val="000000"/></a:solidFill><a:effectLst/></p:bgPr></p:bg>
    <p:spTree>
      <p:nvGrpSpPr><p:cNvPr id="1" name=""/><p:cNvGrpSpPr/><p:nvPr/></p:nvGrpSpPr>
      <p:grpSpPr><a:xfrm><a:off x="0" y="0"/><a:ext cx="0" cy="0"/><a:chOff x="0" y="0"/><a:chExt cx="0" cy="0"/></a:xfrm></p:grpSpPr>
      ${titleShape}
      ${data.lines.length > 0 ? bodyShape : ''}
    </p:spTree>
  </p:cSld>
  <p:clrMapOvr><a:masterClrMapping/></p:clrMapOvr>
</p:sld>`)
}

function filterSlideRels(relsXml: string): string {
  const doc = parseXml(relsXml)
  const relationships = Array.from(doc.getElementsByTagNameNS(NS.rel, 'Relationship'))
  relationships.forEach((relationship) => {
    const type = relationship.getAttribute('Type') ?? ''
    if (type.endsWith('/notesSlide')) relationship.parentNode?.removeChild(relationship)
  })
  return serializeXml(doc)
}

export async function exportPresentationPptx(
  presentation: PresentationModel,
  deck: DeckSlide[],
): Promise<Blob> {
  const template = await loadTemplateZip()
  const files = unzipSync(template)
  const presentationXml = strFromU8(files['ppt/presentation.xml'])
  const presentationRelsPath = 'ppt/_rels/presentation.xml.rels'
  const presentationRelsXml = files[presentationRelsPath]
    ? strFromU8(files[presentationRelsPath])
    : `<?xml version="1.0" encoding="UTF-8" standalone="yes"?><Relationships xmlns="${NS.rel}"></Relationships>`

  const relsDoc = parseXml(presentationRelsXml)
  Array.from(relsDoc.getElementsByTagNameNS(NS.rel, 'Relationship')).forEach((relationship) => {
    if ((relationship.getAttribute('Type') ?? '').endsWith('/slide')) {
      relationship.parentNode?.removeChild(relationship)
    }
  })
  const relsRoot = relsDoc.documentElement

  const slideEntries: Array<{ index: number; file: string; relId: string; slideId: number }> = []

  deck.forEach((deckSlide, index) => {
    const fileBase = `exportSlide${index + 1}`
    const slidePart = `ppt/slides/${fileBase}.xml`
    const relPart = `ppt/slides/_rels/${fileBase}.xml.rels`
    const source = !deckSlide.custom
      ? presentation.slides[deckSlide.sourceSlideIndex]
      : undefined

    let xml: string
    if (deckSlide.custom) {
      xml = customSlideXml({
        title: deckSlide.custom.title,
        lines: deckSlide.custom.kind === 'blank' ? [] : deckSlide.custom.lines,
      })
      files[relPart] = strToU8(
        xmlDeclaration(
          `<Relationships xmlns="${NS.rel}"><Relationship Id="rId1" Type="${NS.r}/slideLayout" Target="../slideLayouts/slideLayout1.xml"/></Relationships>`,
        ),
      )
    } else if (source && files[source.partName]) {
      xml = applyOverridesToXml(strFromU8(files[source.partName]), deckSlide.overrides)
      const sourceRelsPath = source.partName.replace(
        /([^/]+)$/,
        `_rels/$1.rels`,
      )
      if (files[sourceRelsPath]) {
        files[relPart] = strToU8(filterSlideRels(strFromU8(files[sourceRelsPath])))
      }
    } else {
      xml = customSlideXml({ title: deckSlide.sectionLabel, lines: [] })
      files[relPart] = strToU8(
        xmlDeclaration(
          `<Relationships xmlns="${NS.rel}"><Relationship Id="rId1" Type="${NS.r}/slideLayout" Target="../slideLayouts/slideLayout1.xml"/></Relationships>`,
        ),
      )
    }

    files[slidePart] = strToU8(xml)

    const relId = `rIdExport${index + 1}`
    const relationship = relsDoc.createElementNS(NS.rel, 'Relationship')
    relationship.setAttribute('Id', relId)
    relationship.setAttribute('Type', SLIDE_REL_TYPE)
    relationship.setAttribute('Target', `slides/${fileBase}.xml`)
    relsRoot.appendChild(relationship)

    slideEntries.push({ index, file: slidePart, relId, slideId: 256 + index })
  })

  const slideIdXml = slideEntries
    .map((entry) => `<p:sldId id="${entry.slideId}" r:id="${entry.relId}"/>`)
    .join('')

  const nextPresentationXml = presentationXml.replace(
    /<p:sldIdLst>[\s\S]*?<\/p:sldIdLst>/,
    `<p:sldIdLst>${slideIdXml}</p:sldIdLst>`,
  )

  files['ppt/presentation.xml'] = strToU8(xmlDeclaration(nextPresentationXml))
  files[presentationRelsPath] = strToU8(serializeXml(relsDoc))

  const contentTypesPath = '[Content_Types].xml'
  if (files[contentTypesPath]) {
    const overrides = slideEntries
      .map(
        (entry) =>
          `<Override PartName="/${entry.file}" ContentType="${SLIDE_CONTENT_TYPE}"/>`,
      )
      .join('')
    const contentTypes = strFromU8(files[contentTypesPath]).replace(
      '</Types>',
      `${overrides}</Types>`,
    )
    files[contentTypesPath] = strToU8(contentTypes)
  }

  const zipped = zipSync(files)
  return new Blob([zipped as unknown as BlobPart], {
    type: 'application/vnd.openxmlformats-officedocument.presentationml.presentation',
  })
}

function resolveModels(presentation: PresentationModel, deck: DeckSlide[]): SlideModel[] {
  return deck
    .map((slide) => resolveDeckSlide(presentation, slide))
    .filter((slide): slide is SlideModel => Boolean(slide))
}

export async function exportPresentationPdf(
  presentation: PresentationModel,
  deck: DeckSlide[],
): Promise<Blob> {
  const models = resolveModels(presentation, deck)
  if (models.length === 0) throw new Error('Não há slides para exportar.')

  const container = document.createElement('div')
  container.style.position = 'fixed'
  container.style.left = '-10000px'
  container.style.top = '0'
  container.style.width = '1280px'
  container.style.height = '720px'
  container.style.overflow = 'hidden'
  container.style.background = '#000000'
  document.body.appendChild(container)

  const root = createRoot(container)
  const pdf = new jsPDF({ orientation: 'landscape', unit: 'px', format: [1280, 720] })

  try {
    for (let index = 0; index < models.length; index += 1) {
      root.render(
        createElement(SlideCanvas, {
          slide: models[index],
          slideWidthEmu: presentation.widthEmu,
        }),
      )

      await new Promise<void>((resolve) => requestAnimationFrame(() => resolve()))
      await new Promise<void>((resolve) => requestAnimationFrame(() => resolve()))

      const stage = container.querySelector<HTMLElement>('.slide-stage') ?? container
      const canvas = await html2canvas(stage, {
        backgroundColor: '#000000',
        scale: 1,
        width: 1280,
        height: 720,
        logging: false,
        useCORS: true,
      })
      const image = canvas.toDataURL('image/jpeg', 0.92)

      if (index > 0) pdf.addPage([1280, 720], 'landscape')
      pdf.addImage(image, 'JPEG', 0, 0, 1280, 720)
    }

    return pdf.output('blob')
  } finally {
    root.unmount()
    container.remove()
  }
}
