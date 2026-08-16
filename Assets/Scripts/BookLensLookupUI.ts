import Event, { PublicApi } from "SpectaclesInteractionKit.lspkg/Utils/Event"
import { BackPlate } from "SpectaclesUIKit.lspkg/Scripts/BackPlate"
import { Button } from "SpectaclesUIKit.lspkg/Scripts/Components/Button/Button"
import { LookupItem, SavedQuote } from "./BookLensTypes"

const ICON_SEARCH = requireAsset("../Icons/search.png") as Texture
const IMAGE_MAT = requireAsset("../Materials/ImageMaterial.mat") as Material

@component
export class BookLensLookupUI extends BaseScriptComponent {
  @ui.label("Text OCR & Lookup Panel Settings")
  @ui.separator
  @ui.group_start("Layout")
  @input
  @hint("Card width in centimeters")
  cardWidth: number = 30.0

  @input
  @hint("Card height in centimeters")
  cardHeight: number = 26.0

  @input
  @widget(new ColorWidget())
  @hint("Cyan accent color")
  accentColor: vec4 = new vec4(0.35, 0.85, 0.95, 1.0)
  @ui.group_end

  private _onSaveQuote = new Event<void>()
  private _onNextPassage = new Event<void>()
  private _onClose = new Event<void>()
  private _onPrevSavedQuote = new Event<void>()
  private _onNextSavedQuote = new Event<void>()

  public get onSaveQuote(): PublicApi<void> { return this._onSaveQuote.publicApi() }
  public get onNextPassage(): PublicApi<void> { return this._onNextPassage.publicApi() }
  public get onClose(): PublicApi<void> { return this._onClose.publicApi() }
  public get onPrevSavedQuote(): PublicApi<void> { return this._onPrevSavedQuote.publicApi() }
  public get onNextSavedQuote(): PublicApi<void> { return this._onNextSavedQuote.publicApi() }

  private modeTitleText!: Text
  private phraseText!: Text
  private sentenceText!: Text
  private definitionText!: Text
  private translationText!: Text
  private pageBadgeText!: Text
  private saveBtnLabel!: Text
  private quotesNavRow!: SceneObject
  private quotesCounterText!: Text

  private isViewingSavedQuotes: boolean = false

  onAwake() {
    this.createCanvasRoot()
    this.buildLookupCard()
  }

  private createCanvasRoot(): void {
    this.sceneObject.createComponent("Component.Canvas")
  }

  private buildLookupCard(): void {
    // 1. BackPlate Card (30.0 x 26.0 cm)
    const backPlate = this.sceneObject.createComponent(BackPlate.getTypeName()) as BackPlate
    backPlate.size = new vec2(this.cardWidth, this.cardHeight)

    // 2. Content Container (+0.5cm in Z)
    const contentObj = global.scene.createSceneObject("Content")
    contentObj.setParent(this.sceneObject)
    contentObj.getTransform().setLocalPosition(new vec3(0, 0, 0.5))

    // =========================================================================
    // 1. HEADER ROW (Y = +10.4 cm): Icon + Title + Page Badge + Close Button
    // =========================================================================
    const headerRowObj = global.scene.createSceneObject("HeaderRow")
    headerRowObj.setParent(contentObj)
    headerRowObj.getTransform().setLocalPosition(new vec3(0, 10.4, 0))

    // Icon
    const iconObj = global.scene.createSceneObject("SearchIcon")
    iconObj.setParent(headerRowObj)
    iconObj.getTransform().setLocalPosition(new vec3(-12.8, 0, 0))
    iconObj.getTransform().setLocalScale(new vec3(1.8, 1.8, 1.0))
    const iconImg = iconObj.createComponent("Component.Image") as Image
    const iconMat = IMAGE_MAT.clone()
    iconMat.mainPass.baseTex = ICON_SEARCH
    iconMat.mainPass.depthTest = true
    iconMat.mainPass.depthWrite = false
    iconImg.clearMaterials()
    iconImg.addMaterial(iconMat)

    // Title text
    const titleTextObj = global.scene.createSceneObject("TitleText")
    titleTextObj.setParent(headerRowObj)
    titleTextObj.getTransform().setLocalPosition(new vec3(-11.4, 0, 0))
    this.modeTitleText = titleTextObj.createComponent("Component.Text") as Text
    this.modeTitleText.depthTest = true
    this.modeTitleText.horizontalAlignment = HorizontalAlignment.Left
    this.modeTitleText.verticalAlignment = VerticalAlignment.Center
    this.modeTitleText.size = 38
    this.modeTitleText.text = "OCR Text Lookup"
    this.modeTitleText.textFill.color = this.accentColor
    this.modeTitleText.layoutRect = Rect.create(0.0, 16.0, -0.9, 0.9)

    // Page badge
    const badgeObj = global.scene.createSceneObject("PageBadge")
    badgeObj.setParent(headerRowObj)
    badgeObj.getTransform().setLocalPosition(new vec3(9.2, 0, 0))
    this.pageBadgeText = badgeObj.createComponent("Component.Text") as Text
    this.pageBadgeText.depthTest = true
    this.pageBadgeText.horizontalAlignment = HorizontalAlignment.Right
    this.pageBadgeText.verticalAlignment = VerticalAlignment.Center
    this.pageBadgeText.size = 30
    this.pageBadgeText.text = "p. 142"
    this.pageBadgeText.textFill.color = new vec4(1, 1, 1, 0.7)
    this.pageBadgeText.layoutRect = Rect.create(-3.0, 0.0, -0.7, 0.7)

    // Close button (X = +12.4 cm)
    const closeBtnObj = global.scene.createSceneObject("CloseBtn")
    closeBtnObj.setParent(headerRowObj)
    closeBtnObj.getTransform().setLocalPosition(new vec3(12.4, 0, 0))
    const closeBtn = closeBtnObj.createComponent(Button.getTypeName()) as Button
    closeBtn.onInitialized.add(() => {
      closeBtn.size = new vec3(2.6, 2.6, 0.6)
    })
    closeBtn.onTriggerUp.add(() => {
      this._onClose.invoke()
    })
    const closeLabelObj = global.scene.createSceneObject("CloseLbl")
    closeLabelObj.setParent(closeBtnObj)
    closeLabelObj.getTransform().setLocalPosition(new vec3(0, 0, 0.1))
    const closeLabel = closeLabelObj.createComponent("Component.Text") as Text
    closeLabel.depthTest = true
    closeLabel.horizontalAlignment = HorizontalAlignment.Center
    closeLabel.verticalAlignment = VerticalAlignment.Center
    closeLabel.size = 34
    closeLabel.text = "✕"
    closeLabel.textFill.color = new vec4(1, 1, 1, 1)
    closeLabel.layoutRect = Rect.create(-1.0, 1.0, -0.7, 0.7)

    // =========================================================================
    // 2. SCANNED PASSAGE / QUOTE CARD (Y = +6.0 cm): BackPlate
    // =========================================================================
    const passageBoxObj = global.scene.createSceneObject("PassageBox")
    passageBoxObj.setParent(contentObj)
    passageBoxObj.getTransform().setLocalPosition(new vec3(0, 6.0, 0))
    const passagePlate = passageBoxObj.createComponent(BackPlate.getTypeName()) as BackPlate
    passagePlate.size = new vec2(26.5, 4.8)

    // Scanned Phrase (Y = +1.2 cm relative to passage box)
    const phraseObj = global.scene.createSceneObject("Phrase")
    phraseObj.setParent(passageBoxObj)
    phraseObj.getTransform().setLocalPosition(new vec3(-12.0, 1.2, 0.1))
    this.phraseText = phraseObj.createComponent("Component.Text") as Text
    this.phraseText.depthTest = true
    this.phraseText.horizontalAlignment = HorizontalAlignment.Left
    this.phraseText.verticalAlignment = VerticalAlignment.Center
    this.phraseText.size = 32
    this.phraseText.text = "Litany Against Fear"
    this.phraseText.textFill.color = new vec4(1.0, 0.9, 0.4, 1.0)
    this.phraseText.layoutRect = Rect.create(0.0, 24.0, -0.7, 0.7)

    // Sentence context (Y = -0.8 cm relative to passage box)
    const sentenceObj = global.scene.createSceneObject("Sentence")
    sentenceObj.setParent(passageBoxObj)
    sentenceObj.getTransform().setLocalPosition(new vec3(-12.0, -0.8, 0.1))
    this.sentenceText = sentenceObj.createComponent("Component.Text") as Text
    this.sentenceText.depthTest = true
    this.sentenceText.horizontalAlignment = HorizontalAlignment.Left
    this.sentenceText.verticalAlignment = VerticalAlignment.Center
    this.sentenceText.size = 28
    this.sentenceText.text = "“I must not fear. Fear is the mind-killer. Fear is the little-death that brings total obliteration.”"
    this.sentenceText.textFill.color = new vec4(1, 1, 1, 0.95)
    this.sentenceText.layoutRect = Rect.create(0.0, 24.0, -1.2, 1.2)

    // =========================================================================
    // 3. DEFINITION SECTION (Y = +1.0 cm)
    // =========================================================================
    const defLabelObj = global.scene.createSceneObject("DefLabel")
    defLabelObj.setParent(contentObj)
    defLabelObj.getTransform().setLocalPosition(new vec3(-12.5, 1.8, 0))
    const defLabel = defLabelObj.createComponent("Component.Text") as Text
    defLabel.depthTest = true
    defLabel.horizontalAlignment = HorizontalAlignment.Left
    defLabel.verticalAlignment = VerticalAlignment.Center
    defLabel.size = 26
    defLabel.text = "DEFINITION & CONTEXT:"
    defLabel.textFill.color = new vec4(0.35, 0.85, 0.95, 0.9)
    defLabel.layoutRect = Rect.create(0.0, 25.0, -0.6, 0.6)

    const defTextObj = global.scene.createSceneObject("DefText")
    defTextObj.setParent(contentObj)
    defTextObj.getTransform().setLocalPosition(new vec3(-12.5, 0.2, 0))
    this.definitionText = defTextObj.createComponent("Component.Text") as Text
    this.definitionText.depthTest = true
    this.definitionText.horizontalAlignment = HorizontalAlignment.Left
    this.definitionText.verticalAlignment = VerticalAlignment.Center
    this.definitionText.size = 28
    this.definitionText.text = "Bene Gesserit incantation to suppress panic and retain conscious rationality under intense stress."
    this.definitionText.textFill.color = new vec4(1, 1, 1, 0.9)
    this.definitionText.layoutRect = Rect.create(0.0, 25.0, -1.2, 1.2)

    // =========================================================================
    // 4. TRANSLATION SECTION (Y = -3.2 cm)
    // =========================================================================
    const transLabelObj = global.scene.createSceneObject("TransLabel")
    transLabelObj.setParent(contentObj)
    transLabelObj.getTransform().setLocalPosition(new vec3(-12.5, -2.4, 0))
    const transLabel = transLabelObj.createComponent("Component.Text") as Text
    transLabel.depthTest = true
    transLabel.horizontalAlignment = HorizontalAlignment.Left
    transLabel.verticalAlignment = VerticalAlignment.Center
    transLabel.size = 26
    transLabel.text = "TRANSLATION / NOTES:"
    transLabel.textFill.color = new vec4(0.98, 0.75, 0.28, 0.9)
    transLabel.layoutRect = Rect.create(0.0, 25.0, -0.6, 0.6)

    const transTextObj = global.scene.createSceneObject("TransText")
    transTextObj.setParent(contentObj)
    transTextObj.getTransform().setLocalPosition(new vec3(-12.5, -3.8, 0))
    this.translationText = transTextObj.createComponent("Component.Text") as Text
    this.translationText.depthTest = true
    this.translationText.horizontalAlignment = HorizontalAlignment.Left
    this.translationText.verticalAlignment = VerticalAlignment.Center
    this.translationText.size = 28
    this.translationText.text = "Français: « La peur est le destructeur de l'esprit. »"
    this.translationText.textFill.color = new vec4(1, 1, 1, 0.85)
    this.translationText.layoutRect = Rect.create(0.0, 25.0, -1.0, 1.0)

    // =========================================================================
    // 5. SAVED QUOTES PAGINATION ROW (Y = -6.8 cm, Only shown in Quotes mode)
    // =========================================================================
    this.quotesNavRow = global.scene.createSceneObject("QuotesNavRow")
    this.quotesNavRow.setParent(contentObj)
    this.quotesNavRow.getTransform().setLocalPosition(new vec3(0, -6.8, 0))

    // Prev Quote Btn (centered at X = -7.6 cm)
    const prevQBtnObj = global.scene.createSceneObject("PrevQBtn")
    prevQBtnObj.setParent(this.quotesNavRow)
    prevQBtnObj.getTransform().setLocalPosition(new vec3(-7.6, 0, 0))
    const prevQBtn = prevQBtnObj.createComponent(Button.getTypeName()) as Button
    prevQBtn.onInitialized.add(() => {
      prevQBtn.size = new vec3(8.0, 2.6, 0.6)
    })
    prevQBtn.onTriggerUp.add(() => {
      this._onPrevSavedQuote.invoke()
    })
    const prevQLblObj = global.scene.createSceneObject("PrevQLbl")
    prevQLblObj.setParent(prevQBtnObj)
    prevQLblObj.getTransform().setLocalPosition(new vec3(0, 0, 0.1))
    const prevQLbl = prevQLblObj.createComponent("Component.Text") as Text
    prevQLbl.depthTest = true
    prevQLbl.horizontalAlignment = HorizontalAlignment.Center
    prevQLbl.verticalAlignment = VerticalAlignment.Center
    prevQLbl.size = 28
    prevQLbl.text = "◀ Prev Quote"
    prevQLbl.textFill.color = new vec4(1, 1, 1, 1)
    prevQLbl.layoutRect = Rect.create(-3.6, 3.6, -0.7, 0.7)

    // Quotes counter (centered at X = 0 cm)
    const qCountObj = global.scene.createSceneObject("QCounter")
    qCountObj.setParent(this.quotesNavRow)
    qCountObj.getTransform().setLocalPosition(new vec3(0, 0, 0))
    this.quotesCounterText = qCountObj.createComponent("Component.Text") as Text
    this.quotesCounterText.depthTest = true
    this.quotesCounterText.horizontalAlignment = HorizontalAlignment.Center
    this.quotesCounterText.verticalAlignment = VerticalAlignment.Center
    this.quotesCounterText.size = 28
    this.quotesCounterText.text = "Quote 1 of 3"
    this.quotesCounterText.textFill.color = new vec4(1, 1, 1, 0.8)
    this.quotesCounterText.layoutRect = Rect.create(-3.0, 3.0, -0.7, 0.7)

    // Next Quote Btn (centered at X = +7.6 cm)
    const nextQBtnObj = global.scene.createSceneObject("NextQBtn")
    nextQBtnObj.setParent(this.quotesNavRow)
    nextQBtnObj.getTransform().setLocalPosition(new vec3(7.6, 0, 0))
    const nextQBtn = nextQBtnObj.createComponent(Button.getTypeName()) as Button
    nextQBtn.onInitialized.add(() => {
      nextQBtn.size = new vec3(8.0, 2.6, 0.6)
    })
    nextQBtn.onTriggerUp.add(() => {
      this._onNextSavedQuote.invoke()
    })
    const nextQLblObj = global.scene.createSceneObject("NextQLbl")
    nextQLblObj.setParent(nextQBtnObj)
    nextQLblObj.getTransform().setLocalPosition(new vec3(0, 0, 0.1))
    const nextQLbl = nextQLblObj.createComponent("Component.Text") as Text
    nextQLbl.depthTest = true
    nextQLbl.horizontalAlignment = HorizontalAlignment.Center
    nextQLbl.verticalAlignment = VerticalAlignment.Center
    nextQLbl.size = 28
    nextQLbl.text = "Next Quote ▶"
    nextQLbl.textFill.color = new vec4(1, 1, 1, 1)
    nextQLbl.layoutRect = Rect.create(-3.6, 3.6, -0.7, 0.7)

    this.quotesNavRow.enabled = false

    // =========================================================================
    // 6. ACTION BUTTONS ROW (Y = -10.4 cm): [★ Save to Notes] [🔄 Next Passage]
    // =========================================================================
    // Save Button (centered at X = -6.8 cm)
    const saveBtnObj = global.scene.createSceneObject("SaveBtn")
    saveBtnObj.setParent(contentObj)
    saveBtnObj.getTransform().setLocalPosition(new vec3(-6.8, -10.4, 0))
    const saveBtn = saveBtnObj.createComponent(Button.getTypeName()) as Button
    saveBtn.onInitialized.add(() => {
      saveBtn.size = new vec3(12.0, 2.8, 0.6)
    })
    saveBtn.onTriggerUp.add(() => {
      this._onSaveQuote.invoke()
    })
    const saveLblObj = global.scene.createSceneObject("SaveLbl")
    saveLblObj.setParent(saveBtnObj)
    saveLblObj.getTransform().setLocalPosition(new vec3(0, 0, 0.1))
    this.saveBtnLabel = saveLblObj.createComponent("Component.Text") as Text
    this.saveBtnLabel.depthTest = true
    this.saveBtnLabel.horizontalAlignment = HorizontalAlignment.Center
    this.saveBtnLabel.verticalAlignment = VerticalAlignment.Center
    this.saveBtnLabel.size = 30
    this.saveBtnLabel.text = "★ Save to Notes"
    this.saveBtnLabel.textFill.color = new vec4(0.4, 0.9, 0.6, 1.0)
    this.saveBtnLabel.layoutRect = Rect.create(-5.2, 5.2, -0.7, 0.7)

    // Scan Next Button (centered at X = +6.8 cm)
    const nextBtnObj = global.scene.createSceneObject("ScanNextBtn")
    nextBtnObj.setParent(contentObj)
    nextBtnObj.getTransform().setLocalPosition(new vec3(6.8, -10.4, 0))
    const nextBtn = nextBtnObj.createComponent(Button.getTypeName()) as Button
    nextBtn.onInitialized.add(() => {
      nextBtn.size = new vec3(12.0, 2.8, 0.6)
    })
    nextBtn.onTriggerUp.add(() => {
      this._onNextPassage.invoke()
    })
    const nextLblObj = global.scene.createSceneObject("NextLbl")
    nextLblObj.setParent(nextBtnObj)
    nextLblObj.getTransform().setLocalPosition(new vec3(0, 0, 0.1))
    const nextLbl = nextLblObj.createComponent("Component.Text") as Text
    nextLbl.depthTest = true
    nextLbl.horizontalAlignment = HorizontalAlignment.Center
    nextLbl.verticalAlignment = VerticalAlignment.Center
    nextLbl.size = 30
    nextLbl.text = "🔄 Next Passage"
    nextLbl.textFill.color = new vec4(0.4, 0.8, 1.0, 1.0)
    nextLbl.layoutRect = Rect.create(-5.2, 5.2, -0.7, 0.7)
  }

  public showLookup(item: LookupItem): void {
    this.isViewingSavedQuotes = false
    this.sceneObject.enabled = true
    if (this.quotesNavRow) this.quotesNavRow.enabled = false

    if (this.modeTitleText) this.modeTitleText.text = "OCR Text Lookup"
    if (this.phraseText) this.phraseText.text = item.wordOrPhrase
    if (this.sentenceText) this.sentenceText.text = `“${item.contextSentence}”`
    if (this.definitionText) this.definitionText.text = item.definition
    if (this.translationText) this.translationText.text = item.translation
    if (this.pageBadgeText) this.pageBadgeText.text = `p. ${item.pageNumber}`
    if (this.saveBtnLabel) this.saveBtnLabel.text = "★ Save to Notes"
  }

  public showSavedQuotes(quotes: SavedQuote[], currentIndex: number): void {
    this.isViewingSavedQuotes = true
    this.sceneObject.enabled = true
    if (this.quotesNavRow) this.quotesNavRow.enabled = true

    if (quotes.length === 0) {
      if (this.modeTitleText) this.modeTitleText.text = "Saved Quotes (0)"
      if (this.phraseText) this.phraseText.text = "No saved quotes yet"
      if (this.sentenceText) this.sentenceText.text = "Tap 'Scan Text' and 'Save to Notes' while reading to save passages."
      if (this.definitionText) this.definitionText.text = "Your saved notes and vocabulary will appear here."
      if (this.translationText) this.translationText.text = "Persistent storage enabled."
      if (this.pageBadgeText) this.pageBadgeText.text = ""
      if (this.quotesCounterText) this.quotesCounterText.text = "0 / 0"
      return
    }

    const safeIndex = Math.max(0, Math.min(quotes.length - 1, currentIndex))
    const q = quotes[safeIndex]

    if (this.modeTitleText) this.modeTitleText.text = `Saved Quotes — ${q.bookTitle}`
    if (this.phraseText) this.phraseText.text = q.bookTitle
    if (this.sentenceText) this.sentenceText.text = `“${q.quoteText}”`
    if (this.definitionText) this.definitionText.text = q.definitionOrNote
    if (this.translationText) this.translationText.text = `Saved on: ${q.dateStr}`
    if (this.pageBadgeText) this.pageBadgeText.text = `p. ${q.page}`
    if (this.quotesCounterText) this.quotesCounterText.text = `${safeIndex + 1} of ${quotes.length}`
    if (this.saveBtnLabel) this.saveBtnLabel.text = "✓ Saved"
  }

  public hide(): void {
    this.sceneObject.enabled = false
  }
}
