import Event, { PublicApi } from "SpectaclesInteractionKit.lspkg/Utils/Event"
import { BackPlate } from "SpectaclesUIKit.lspkg/Scripts/BackPlate"
import { Button } from "SpectaclesUIKit.lspkg/Scripts/Components/Button/Button"
import { BookItem } from "./BookLensTypes"

const ICON_BOOKMARK = requireAsset("../Icons/bookmark.png") as Texture
const IMAGE_MAT = requireAsset("../Materials/ImageMaterial.mat") as Material

@component
export class BookLensBookmarkUI extends BaseScriptComponent {
  @ui.label("Smart Bookmark UI Settings")
  @ui.separator
  @ui.group_start("Layout")
  @input
  @hint("Card width in centimeters")
  cardWidth: number = 29.0

  @input
  @hint("Card height in centimeters")
  cardHeight: number = 26.0

  @input
  @widget(new ColorWidget())
  @hint("Primary amber/gold accent color")
  accentColor: vec4 = new vec4(0.98, 0.75, 0.28, 1.0)
  @ui.group_end

  private _onPageChange = new Event<number>()
  private _onPrevBook = new Event<void>()
  private _onNextBook = new Event<void>()
  private _onDropPin = new Event<void>()
  private _onTriggerOCR = new Event<void>()
  private _onToggleNotes = new Event<void>()

  public get onPageChange(): PublicApi<number> { return this._onPageChange.publicApi() }
  public get onPrevBook(): PublicApi<void> { return this._onPrevBook.publicApi() }
  public get onNextBook(): PublicApi<void> { return this._onNextBook.publicApi() }
  public get onDropPin(): PublicApi<void> { return this._onDropPin.publicApi() }
  public get onTriggerOCR(): PublicApi<void> { return this._onTriggerOCR.publicApi() }
  public get onToggleNotes(): PublicApi<void> { return this._onToggleNotes.publicApi() }

  private titleText!: Text
  private authorText!: Text
  private progressText!: Text
  private percentageText!: Text
  private progressBarFill!: SceneObject
  private pinStatusText!: Text
  private pinBtnLabel!: Text

  onAwake() {
    this.createCanvasRoot()
    this.buildBookmarkCard()
  }

  private createCanvasRoot(): void {
    this.sceneObject.createComponent("Component.Canvas")
  }

  private buildBookmarkCard(): void {
    // 1. BackPlate Card (29.0 x 26.0 cm)
    const backPlate = this.sceneObject.createComponent(BackPlate.getTypeName()) as BackPlate
    backPlate.size = new vec2(this.cardWidth, this.cardHeight)

    // 2. Content Container (+0.5cm in Z)
    const contentObj = global.scene.createSceneObject("Content")
    contentObj.setParent(this.sceneObject)
    contentObj.getTransform().setLocalPosition(new vec3(0, 0, 0.5))

    // =========================================================================
    // 1. HEADER ROW (Y = +10.2 cm): Bookmark Icon + Title
    // =========================================================================
    const headerRowObj = global.scene.createSceneObject("HeaderRow")
    headerRowObj.setParent(contentObj)
    headerRowObj.getTransform().setLocalPosition(new vec3(-12.0, 10.2, 0))

    // Bookmark Icon
    const iconObj = global.scene.createSceneObject("BookmarkIcon")
    iconObj.setParent(headerRowObj)
    iconObj.getTransform().setLocalPosition(new vec3(1.0, 0, 0))
    iconObj.getTransform().setLocalScale(new vec3(1.8, 1.8, 1.0))
    const iconImg = iconObj.createComponent("Component.Image") as Image
    const iconMat = IMAGE_MAT.clone()
    iconMat.mainPass.baseTex = ICON_BOOKMARK
    iconMat.mainPass.depthTest = true
    iconMat.mainPass.depthWrite = false
    iconImg.clearMaterials()
    iconImg.addMaterial(iconMat)

    // Header Label
    const headerTextObj = global.scene.createSceneObject("HeaderLabel")
    headerTextObj.setParent(headerRowObj)
    headerTextObj.getTransform().setLocalPosition(new vec3(2.4, 0, 0))
    const headerText = headerTextObj.createComponent("Component.Text") as Text
    headerText.depthTest = true
    headerText.horizontalAlignment = HorizontalAlignment.Left
    headerText.verticalAlignment = VerticalAlignment.Center
    headerText.size = 38
    headerText.text = "Smart 3D Bookmark"
    headerText.textFill.color = this.accentColor
    headerText.layoutRect = Rect.create(0.0, 15.0, -0.9, 0.9)

    // =========================================================================
    // 2. BOOK INFO (Title at Y = +7.4 cm, Author at Y = +5.6 cm)
    // =========================================================================
    const titleObj = global.scene.createSceneObject("Title")
    titleObj.setParent(contentObj)
    titleObj.getTransform().setLocalPosition(new vec3(-12.0, 7.4, 0))
    this.titleText = titleObj.createComponent("Component.Text") as Text
    this.titleText.depthTest = true
    this.titleText.horizontalAlignment = HorizontalAlignment.Left
    this.titleText.verticalAlignment = VerticalAlignment.Center
    this.titleText.size = 46
    this.titleText.text = "Dune"
    this.titleText.textFill.color = new vec4(1, 1, 1, 1)
    this.titleText.layoutRect = Rect.create(0.0, 24.0, -1.0, 1.0)

    const authorObj = global.scene.createSceneObject("Author")
    authorObj.setParent(contentObj)
    authorObj.getTransform().setLocalPosition(new vec3(-12.0, 5.6, 0))
    this.authorText = authorObj.createComponent("Component.Text") as Text
    this.authorText.depthTest = true
    this.authorText.horizontalAlignment = HorizontalAlignment.Left
    this.authorText.verticalAlignment = VerticalAlignment.Center
    this.authorText.size = 32
    this.authorText.text = "by Frank Herbert"
    this.authorText.textFill.color = new vec4(1, 1, 1, 0.7)
    this.authorText.layoutRect = Rect.create(0.0, 24.0, -0.8, 0.8)

    // =========================================================================
    // 3. PROGRESS SECTION (Text at Y = +3.4 cm, Bar at Y = +2.0 cm)
    // =========================================================================
    // Page count text (left)
    const pageCountObj = global.scene.createSceneObject("PageCount")
    pageCountObj.setParent(contentObj)
    pageCountObj.getTransform().setLocalPosition(new vec3(-12.0, 3.4, 0))
    this.progressText = pageCountObj.createComponent("Component.Text") as Text
    this.progressText.depthTest = true
    this.progressText.horizontalAlignment = HorizontalAlignment.Left
    this.progressText.verticalAlignment = VerticalAlignment.Center
    this.progressText.size = 34
    this.progressText.text = "Page 142 / 412"
    this.progressText.textFill.color = new vec4(1, 1, 1, 0.95)
    this.progressText.layoutRect = Rect.create(0.0, 12.0, -0.8, 0.8)

    // Percent text (right)
    const percentObj = global.scene.createSceneObject("Percent")
    percentObj.setParent(contentObj)
    percentObj.getTransform().setLocalPosition(new vec3(12.0, 3.4, 0))
    this.percentageText = percentObj.createComponent("Component.Text") as Text
    this.percentageText.depthTest = true
    this.percentageText.horizontalAlignment = HorizontalAlignment.Right
    this.percentageText.verticalAlignment = VerticalAlignment.Center
    this.percentageText.size = 34
    this.percentageText.text = "34% Done"
    this.percentageText.textFill.color = this.accentColor
    this.percentageText.layoutRect = Rect.create(-8.0, 0.0, -0.8, 0.8)

    // Progress Bar Track & Fill (Y = +2.0 cm)
    const barTrackObj = global.scene.createSceneObject("ProgressBarTrack")
    barTrackObj.setParent(contentObj)
    barTrackObj.getTransform().setLocalPosition(new vec3(0, 2.0, 0))
    const barTrackPlate = barTrackObj.createComponent(BackPlate.getTypeName()) as BackPlate
    barTrackPlate.size = new vec2(24.5, 0.6)

    const barFillObj = global.scene.createSceneObject("ProgressBarFill")
    barFillObj.setParent(barTrackObj)
    barFillObj.getTransform().setLocalPosition(new vec3(-12.25 + (24.5 * 0.34) / 2.0, 0, 0.1))
    const barFillPlate = barFillObj.createComponent(BackPlate.getTypeName()) as BackPlate
    barFillPlate.size = new vec2(24.5 * 0.34, 0.6)
    this.progressBarFill = barFillObj

    // =========================================================================
    // 4. STEPPER ROW (Y = -1.2 cm): [-5 p] [-1 p] [+1 p] [+5 p]
    // =========================================================================
    const stepDeltas = [-5, -1, 1, 5]
    const stepLabels = ["-5 p", "-1 p", "+1 p", "+5 p"]
    const stepXs = [-8.7, -2.9, +2.9, +8.7]

    for (let i = 0; i < stepDeltas.length; i++) {
      const delta = stepDeltas[i]
      const btnObj = global.scene.createSceneObject(`StepBtn_${delta}`)
      btnObj.setParent(contentObj)
      btnObj.getTransform().setLocalPosition(new vec3(stepXs[i], -1.2, 0))
      const btn = btnObj.createComponent(Button.getTypeName()) as Button
      btn.onInitialized.add(() => {
        btn.size = new vec3(5.2, 2.6, 0.6)
      })
      btn.onTriggerUp.add(() => {
        this._onPageChange.invoke(delta)
      })

      const lblObj = global.scene.createSceneObject("Lbl")
      lblObj.setParent(btnObj)
      lblObj.getTransform().setLocalPosition(new vec3(0, 0, 0.1))
      const lbl = lblObj.createComponent("Component.Text") as Text
      lbl.depthTest = true
      lbl.horizontalAlignment = HorizontalAlignment.Center
      lbl.verticalAlignment = VerticalAlignment.Center
      lbl.size = 30
      lbl.text = stepLabels[i]
      lbl.textFill.color = new vec4(1, 1, 1, 1)
      lbl.layoutRect = Rect.create(-2.2, 2.2, -0.7, 0.7)
    }

    // =========================================================================
    // 5. BOOK SWITCHER ROW (Y = -4.8 cm): [◀ Prev Book] [Next Book ▶]
    // =========================================================================
    // Prev Book Button (centered at X = -6.2 cm)
    const prevBookObj = global.scene.createSceneObject("PrevBookBtn")
    prevBookObj.setParent(contentObj)
    prevBookObj.getTransform().setLocalPosition(new vec3(-6.2, -4.8, 0))
    const prevBookBtn = prevBookObj.createComponent(Button.getTypeName()) as Button
    prevBookBtn.onInitialized.add(() => {
      prevBookBtn.size = new vec3(11.8, 2.8, 0.6)
    })
    prevBookBtn.onTriggerUp.add(() => {
      this._onPrevBook.invoke()
    })
    const prevLabelObj = global.scene.createSceneObject("PrevLbl")
    prevLabelObj.setParent(prevBookObj)
    prevLabelObj.getTransform().setLocalPosition(new vec3(0, 0, 0.1))
    const prevLabel = prevLabelObj.createComponent("Component.Text") as Text
    prevLabel.depthTest = true
    prevLabel.horizontalAlignment = HorizontalAlignment.Center
    prevLabel.verticalAlignment = VerticalAlignment.Center
    prevLabel.size = 30
    prevLabel.text = "◀ Prev Book"
    prevLabel.textFill.color = new vec4(1, 1, 1, 0.9)
    prevLabel.layoutRect = Rect.create(-5.0, 5.0, -0.8, 0.8)

    // Next Book Button (centered at X = +6.2 cm)
    const nextBookObj = global.scene.createSceneObject("NextBookBtn")
    nextBookObj.setParent(contentObj)
    nextBookObj.getTransform().setLocalPosition(new vec3(6.2, -4.8, 0))
    const nextBookBtn = nextBookObj.createComponent(Button.getTypeName()) as Button
    nextBookBtn.onInitialized.add(() => {
      nextBookBtn.size = new vec3(11.8, 2.8, 0.6)
    })
    nextBookBtn.onTriggerUp.add(() => {
      this._onNextBook.invoke()
    })
    const nextLabelObj = global.scene.createSceneObject("NextLbl")
    nextLabelObj.setParent(nextBookObj)
    nextLabelObj.getTransform().setLocalPosition(new vec3(0, 0, 0.1))
    const nextLabel = nextLabelObj.createComponent("Component.Text") as Text
    nextLabel.depthTest = true
    nextLabel.horizontalAlignment = HorizontalAlignment.Center
    nextLabel.verticalAlignment = VerticalAlignment.Center
    nextLabel.size = 30
    nextLabel.text = "Next Book ▶"
    nextLabel.textFill.color = new vec4(1, 1, 1, 0.9)
    nextLabel.layoutRect = Rect.create(-5.0, 5.0, -0.8, 0.8)

    // =========================================================================
    // 6. ACTION BUTTONS ROW (Y = -8.4 cm): [📍 Pin Here] [🔍 Scan Text] [📖 Quotes]
    // =========================================================================
    // Pin Button (centered at X = -8.2 cm)
    const pinBtnObj = global.scene.createSceneObject("PinBtn")
    pinBtnObj.setParent(contentObj)
    pinBtnObj.getTransform().setLocalPosition(new vec3(-8.2, -8.4, 0))
    const pinBtn = pinBtnObj.createComponent(Button.getTypeName()) as Button
    pinBtn.onInitialized.add(() => {
      pinBtn.size = new vec3(7.6, 2.8, 0.6)
    })
    pinBtn.onTriggerUp.add(() => {
      this._onDropPin.invoke()
    })
    const pinLblObj = global.scene.createSceneObject("PinLbl")
    pinLblObj.setParent(pinBtnObj)
    pinLblObj.getTransform().setLocalPosition(new vec3(0, 0, 0.1))
    this.pinBtnLabel = pinLblObj.createComponent("Component.Text") as Text
    this.pinBtnLabel.depthTest = true
    this.pinBtnLabel.horizontalAlignment = HorizontalAlignment.Center
    this.pinBtnLabel.verticalAlignment = VerticalAlignment.Center
    this.pinBtnLabel.size = 28
    this.pinBtnLabel.text = "📍 Pin Here"
    this.pinBtnLabel.textFill.color = new vec4(0.4, 0.9, 0.6, 1.0)
    this.pinBtnLabel.layoutRect = Rect.create(-3.4, 3.4, -0.7, 0.7)

    // Scan / OCR Button (centered at X = 0.0 cm)
    const ocrBtnObj = global.scene.createSceneObject("OcrBtn")
    ocrBtnObj.setParent(contentObj)
    ocrBtnObj.getTransform().setLocalPosition(new vec3(0.0, -8.4, 0))
    const ocrBtn = ocrBtnObj.createComponent(Button.getTypeName()) as Button
    ocrBtn.onInitialized.add(() => {
      ocrBtn.size = new vec3(8.0, 2.8, 0.6)
    })
    ocrBtn.onTriggerUp.add(() => {
      this._onTriggerOCR.invoke()
    })
    const ocrLblObj = global.scene.createSceneObject("OcrLbl")
    ocrLblObj.setParent(ocrBtnObj)
    ocrLblObj.getTransform().setLocalPosition(new vec3(0, 0, 0.1))
    const ocrLbl = ocrLblObj.createComponent("Component.Text") as Text
    ocrLbl.depthTest = true
    ocrLbl.horizontalAlignment = HorizontalAlignment.Center
    ocrLbl.verticalAlignment = VerticalAlignment.Center
    ocrLbl.size = 28
    ocrLbl.text = "🔍 Scan Text"
    ocrLbl.textFill.color = new vec4(0.4, 0.8, 1.0, 1.0)
    ocrLbl.layoutRect = Rect.create(-3.6, 3.6, -0.7, 0.7)

    // Quotes / Notes Button (centered at X = +8.2 cm)
    const notesBtnObj = global.scene.createSceneObject("NotesBtn")
    notesBtnObj.setParent(contentObj)
    notesBtnObj.getTransform().setLocalPosition(new vec3(8.2, -8.4, 0))
    const notesBtn = notesBtnObj.createComponent(Button.getTypeName()) as Button
    notesBtn.onInitialized.add(() => {
      notesBtn.size = new vec3(7.6, 2.8, 0.6)
    })
    notesBtn.onTriggerUp.add(() => {
      this._onToggleNotes.invoke()
    })
    const notesLblObj = global.scene.createSceneObject("NotesLbl")
    notesLblObj.setParent(notesBtnObj)
    notesLblObj.getTransform().setLocalPosition(new vec3(0, 0, 0.1))
    const notesLbl = notesLblObj.createComponent("Component.Text") as Text
    notesLbl.depthTest = true
    notesLbl.horizontalAlignment = HorizontalAlignment.Center
    notesLbl.verticalAlignment = VerticalAlignment.Center
    notesLbl.size = 28
    notesLbl.text = "📖 Quotes"
    notesLbl.textFill.color = this.accentColor
    notesLbl.layoutRect = Rect.create(-3.4, 3.4, -0.7, 0.7)

    // =========================================================================
    // 7. FOOTER (Y = -11.4 cm): Room Pin Status Readout
    // =========================================================================
    const footerObj = global.scene.createSceneObject("FooterRow")
    footerObj.setParent(contentObj)
    footerObj.getTransform().setLocalPosition(new vec3(0, -11.4, 0))
    this.pinStatusText = footerObj.createComponent("Component.Text") as Text
    this.pinStatusText.depthTest = true
    this.pinStatusText.horizontalAlignment = HorizontalAlignment.Center
    this.pinStatusText.verticalAlignment = VerticalAlignment.Center
    this.pinStatusText.size = 28
    this.pinStatusText.text = "📍 Room Pin: Reading Desk (Saved)"
    this.pinStatusText.textFill.color = new vec4(1, 1, 1, 0.65)
    this.pinStatusText.layoutRect = Rect.create(-12.0, 12.0, -0.7, 0.7)
  }

  public setBook(book: BookItem): void {
    if (this.titleText) this.titleText.text = book.title
    if (this.authorText) this.authorText.text = `by ${book.author}`
    if (this.progressText) this.progressText.text = `Page ${book.currentPage} / ${book.totalPages}`

    const fraction = Math.max(0, Math.min(1.0, book.currentPage / book.totalPages))
    const percent = Math.round(fraction * 100)
    if (this.percentageText) this.percentageText.text = `${percent}% Done`

    if (this.progressBarFill) {
      const fillWidth = Math.max(0.4, 24.5 * fraction)
      const fillPlate = this.progressBarFill.getComponent(BackPlate.getTypeName()) as BackPlate
      if (fillPlate) fillPlate.size = new vec2(fillWidth, 0.6)
      this.progressBarFill.getTransform().setLocalPosition(new vec3(-12.25 + fillWidth / 2.0, 0, 0.1))
    }

    this.setPinStatus(book.pinLocation !== null, book.pinLabel)
  }

  public setPinStatus(hasPin: boolean, pinLabel: string): void {
    if (this.pinStatusText) {
      if (hasPin) {
        this.pinStatusText.text = `📍 Room Pin: ${pinLabel || "Saved Location"}`
        this.pinStatusText.textFill.color = new vec4(0.4, 0.9, 0.6, 0.9)
      } else {
        this.pinStatusText.text = "📍 No Pin Set (Tap 'Pin Here' to anchor)"
        this.pinStatusText.textFill.color = new vec4(1, 1, 1, 0.5)
      }
    }
    if (this.pinBtnLabel) {
      this.pinBtnLabel.text = hasPin ? "📍 Re-Pin" : "📍 Pin Here"
    }
  }
}
