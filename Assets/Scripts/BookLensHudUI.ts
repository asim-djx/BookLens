import Event, { PublicApi } from "SpectaclesInteractionKit.lspkg/Utils/Event"
import { BackPlate } from "SpectaclesUIKit.lspkg/Scripts/BackPlate"
import { Button } from "SpectaclesUIKit.lspkg/Scripts/Components/Button/Button"

const ICON_BOOK = requireAsset("../Icons/menu_book.png") as Texture
const ICON_TIMER = requireAsset("../Icons/timer.png") as Texture
const IMAGE_MAT = requireAsset("../Materials/ImageMaterial.mat") as Material

@component
export class BookLensHudUI extends BaseScriptComponent {
  @ui.label("BookLens Topbar HUD Settings")
  @ui.separator
  @ui.group_start("Appearance")
  @input
  @hint("HUD width in centimeters")
  hudWidth: number = 48.0

  @input
  @hint("HUD height in centimeters")
  hudHeight: number = 5.4

  @input
  @widget(new ColorWidget())
  @hint("Accent cyan color")
  accentColor: vec4 = new vec4(0.35, 0.85, 0.95, 1.0)
  @ui.group_end

  private _onToggleTimer = new Event<void>()
  private _onResetTimer = new Event<void>()
  private _onToggleCompass = new Event<void>()

  public get onToggleTimer(): PublicApi<void> { return this._onToggleTimer.publicApi() }
  public get onResetTimer(): PublicApi<void> { return this._onResetTimer.publicApi() }
  public get onToggleCompass(): PublicApi<void> { return this._onToggleCompass.publicApi() }

  private timerText!: Text
  private statsText!: Text
  private activeBookText!: Text
  private playPauseButton!: Button
  private playPauseLabel!: Text
  private compassButton!: Button
  private compassLabel!: Text
  private isRunning: boolean = false
  private compassActive: boolean = true

  onAwake() {
    this.createCanvasRoot()
    this.buildHUD()
  }

  private createCanvasRoot(): void {
    this.sceneObject.createComponent("Component.Canvas")
  }

  private buildHUD(): void {
    // 1. Main Background BackPlate (48.0 x 5.4 cm)
    const backPlate = this.sceneObject.createComponent(BackPlate.getTypeName()) as BackPlate
    backPlate.size = new vec2(this.hudWidth, this.hudHeight)

    // 2. Content root (offset +0.5cm forward in Z to avoid z-fighting)
    const contentObj = global.scene.createSceneObject("Content")
    contentObj.setParent(this.sceneObject)
    contentObj.getTransform().setLocalPosition(new vec3(0, 0, 0.5))

    // =========================================================================
    // 1. LEFT SECTION (X: -22.0cm to -10.5cm): Book Icon + Book Title/Page
    // =========================================================================
    const leftRoot = global.scene.createSceneObject("LeftSection")
    leftRoot.setParent(contentObj)
    leftRoot.getTransform().setLocalPosition(new vec3(-21.5, 0, 0))

    // Book Icon (X = 0 relative to leftRoot, i.e. -21.5cm in HUD)
    const bookIconObj = global.scene.createSceneObject("BookIcon")
    bookIconObj.setParent(leftRoot)
    bookIconObj.getTransform().setLocalPosition(new vec3(0.9, 0, 0))
    bookIconObj.getTransform().setLocalScale(new vec3(1.8, 1.8, 1.0))
    const bookImg = bookIconObj.createComponent("Component.Image") as Image
    const bookMat = IMAGE_MAT.clone()
    bookMat.mainPass.baseTex = ICON_BOOK
    bookMat.mainPass.depthTest = true
    bookMat.mainPass.depthWrite = false
    bookImg.clearMaterials()
    bookImg.addMaterial(bookMat)

    // Book Title text (starts at X = +2.2cm relative to leftRoot, i.e. -19.3cm in HUD)
    const titleObj = global.scene.createSceneObject("BookTitle")
    titleObj.setParent(leftRoot)
    titleObj.getTransform().setLocalPosition(new vec3(2.2, 0, 0))
    this.activeBookText = titleObj.createComponent("Component.Text") as Text
    this.activeBookText.depthTest = true
    this.activeBookText.horizontalAlignment = HorizontalAlignment.Left
    this.activeBookText.verticalAlignment = VerticalAlignment.Center
    this.activeBookText.size = 32
    this.activeBookText.text = "Dune (p. 142/412)"
    this.activeBookText.textFill.color = new vec4(1.0, 1.0, 1.0, 0.95)
    this.activeBookText.layoutRect = Rect.create(0.0, 9.0, -1.2, 1.2)

    // =========================================================================
    // 2. CENTER SECTION (X: -7.5cm to +7.5cm): Timer Icon + Digits + Streak
    // =========================================================================
    const centerRoot = global.scene.createSceneObject("CenterSection")
    centerRoot.setParent(contentObj)
    centerRoot.getTransform().setLocalPosition(new vec3(-7.5, 0, 0))

    // Timer Icon (X = 0.9cm relative to centerRoot, i.e. -6.6cm in HUD)
    const timerIconObj = global.scene.createSceneObject("TimerIcon")
    timerIconObj.setParent(centerRoot)
    timerIconObj.getTransform().setLocalPosition(new vec3(0.9, 0, 0))
    timerIconObj.getTransform().setLocalScale(new vec3(1.8, 1.8, 1.0))
    const timerImg = timerIconObj.createComponent("Component.Image") as Image
    const timerMat = IMAGE_MAT.clone()
    timerMat.mainPass.baseTex = ICON_TIMER
    timerMat.mainPass.depthTest = true
    timerMat.mainPass.depthWrite = false
    timerImg.clearMaterials()
    timerImg.addMaterial(timerMat)

    // Timer Digits Text (starts at X = +2.2cm, i.e. -5.3cm in HUD)
    const timerDigitObj = global.scene.createSceneObject("TimerDigits")
    timerDigitObj.setParent(centerRoot)
    timerDigitObj.getTransform().setLocalPosition(new vec3(2.2, 0, 0))
    this.timerText = timerDigitObj.createComponent("Component.Text") as Text
    this.timerText.depthTest = true
    this.timerText.horizontalAlignment = HorizontalAlignment.Left
    this.timerText.verticalAlignment = VerticalAlignment.Center
    this.timerText.size = 38
    this.timerText.text = "25:00"
    this.timerText.textFill.color = this.accentColor
    this.timerText.layoutRect = Rect.create(0.0, 3.8, -1.2, 1.2)

    // Stats streak text (starts at X = +6.4cm, i.e. -1.1cm in HUD)
    const statsObj = global.scene.createSceneObject("StreakStats")
    statsObj.setParent(centerRoot)
    statsObj.getTransform().setLocalPosition(new vec3(6.4, 0, 0))
    this.statsText = statsObj.createComponent("Component.Text") as Text
    this.statsText.depthTest = true
    this.statsText.horizontalAlignment = HorizontalAlignment.Left
    this.statsText.verticalAlignment = VerticalAlignment.Center
    this.statsText.size = 28
    this.statsText.text = "• 35m today • 7d streak"
    this.statsText.textFill.color = new vec4(1.0, 1.0, 1.0, 0.7)
    this.statsText.layoutRect = Rect.create(0.0, 8.5, -1.0, 1.0)

    // =========================================================================
    // 3. RIGHT SECTION (X: +9.0cm to +23.0cm): Action Buttons
    // =========================================================================
    const rightRoot = global.scene.createSceneObject("RightSection")
    rightRoot.setParent(contentObj)
    rightRoot.getTransform().setLocalPosition(new vec3(0, 0, 0))

    // 1) Play/Pause Button (centered at X = +11.2cm)
    const playBtnObj = global.scene.createSceneObject("PlayPauseBtn")
    playBtnObj.setParent(rightRoot)
    playBtnObj.getTransform().setLocalPosition(new vec3(11.2, 0, 0))
    this.playPauseButton = playBtnObj.createComponent(Button.getTypeName()) as Button
    this.playPauseButton.onInitialized.add(() => {
      this.playPauseButton.size = new vec3(4.4, 2.8, 0.6)
    })
    this.playPauseButton.onTriggerUp.add(() => {
      this._onToggleTimer.invoke()
    })

    const playLabelObj = global.scene.createSceneObject("PlayLabel")
    playLabelObj.setParent(playBtnObj)
    playLabelObj.getTransform().setLocalPosition(new vec3(0, 0, 0.1))
    this.playPauseLabel = playLabelObj.createComponent("Component.Text") as Text
    this.playPauseLabel.depthTest = true
    this.playPauseLabel.horizontalAlignment = HorizontalAlignment.Center
    this.playPauseLabel.verticalAlignment = VerticalAlignment.Center
    this.playPauseLabel.size = 30
    this.playPauseLabel.text = "▶ Start"
    this.playPauseLabel.textFill.color = new vec4(1, 1, 1, 1)
    this.playPauseLabel.layoutRect = Rect.create(-2.0, 2.0, -0.8, 0.8)

    // 2) Reset Button (centered at X = +16.2cm)
    const resetBtnObj = global.scene.createSceneObject("ResetBtn")
    resetBtnObj.setParent(rightRoot)
    resetBtnObj.getTransform().setLocalPosition(new vec3(16.2, 0, 0))
    const resetBtn = resetBtnObj.createComponent(Button.getTypeName()) as Button
    resetBtn.onInitialized.add(() => {
      resetBtn.size = new vec3(3.8, 2.8, 0.6)
    })
    resetBtn.onTriggerUp.add(() => {
      this._onResetTimer.invoke()
    })

    const resetLabelObj = global.scene.createSceneObject("ResetLabel")
    resetLabelObj.setParent(resetBtnObj)
    resetLabelObj.getTransform().setLocalPosition(new vec3(0, 0, 0.1))
    const resetLabel = resetLabelObj.createComponent("Component.Text") as Text
    resetLabel.depthTest = true
    resetLabel.horizontalAlignment = HorizontalAlignment.Center
    resetLabel.verticalAlignment = VerticalAlignment.Center
    resetLabel.size = 30
    resetLabel.text = "↺ 25m"
    resetLabel.textFill.color = new vec4(1, 1, 1, 0.9)
    resetLabel.layoutRect = Rect.create(-1.8, 1.8, -0.8, 0.8)

    // 3) Compass / Nav Toggle Button (centered at X = +20.6cm)
    const compassBtnObj = global.scene.createSceneObject("CompassBtn")
    compassBtnObj.setParent(rightRoot)
    compassBtnObj.getTransform().setLocalPosition(new vec3(20.6, 0, 0))
    this.compassButton = compassBtnObj.createComponent(Button.getTypeName()) as Button
    this.compassButton.onInitialized.add(() => {
      this.compassButton.size = new vec3(3.8, 2.8, 0.6)
    })
    this.compassButton.onTriggerUp.add(() => {
      this.compassActive = !this.compassActive
      if (this.compassLabel) {
        this.compassLabel.textFill.color = this.compassActive ? new vec4(0.4, 0.9, 0.6, 1.0) : new vec4(1, 1, 1, 0.5)
      }
      this._onToggleCompass.invoke()
    })

    const compassLabelObj = global.scene.createSceneObject("CompassLabel")
    compassLabelObj.setParent(compassBtnObj)
    compassLabelObj.getTransform().setLocalPosition(new vec3(0, 0, 0.1))
    this.compassLabel = compassLabelObj.createComponent("Component.Text") as Text
    this.compassLabel.depthTest = true
    this.compassLabel.horizontalAlignment = HorizontalAlignment.Center
    this.compassLabel.verticalAlignment = VerticalAlignment.Center
    this.compassLabel.size = 30
    this.compassLabel.text = "📍 Nav"
    this.compassLabel.textFill.color = new vec4(0.4, 0.9, 0.6, 1.0)
    this.compassLabel.layoutRect = Rect.create(-1.8, 1.8, -0.8, 0.8)
  }

  public setTimerText(timeStr: string, isRunning: boolean): void {
    this.isRunning = isRunning
    if (this.timerText) {
      this.timerText.text = timeStr
      this.timerText.textFill.color = isRunning ? this.accentColor : new vec4(1.0, 0.75, 0.3, 1.0)
    }
    if (this.playPauseLabel) {
      this.playPauseLabel.text = isRunning ? "❚❚ Pause" : "▶ Start"
    }
  }

  public setStats(minutesToday: number, streakDays: number): void {
    if (this.statsText) {
      this.statsText.text = `• ${minutesToday}m today • ${streakDays}d streak`
    }
  }

  public setActiveBook(title: string, currentPage: number, totalPages: number): void {
    if (this.activeBookText) {
      this.activeBookText.text = `${title} (p. ${currentPage}/${totalPages})`
    }
  }
}
