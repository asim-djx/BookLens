import { BookItem } from "./BookLensTypes"

const PREFAB_PIN = requireAsset("../GeneratedMeshes/BookPin.glb") as ObjectPrefab
const PREFAB_ARROW = requireAsset("../GeneratedMeshes/DirectionArrow.glb") as ObjectPrefab

@component
export class BookLocatorController extends BaseScriptComponent {
  @ui.label("Book Locator 3D Settings")
  @ui.separator
  @ui.group_start("Navigation Pointer")
  @input
  @hint("Distance in front of camera for arrow HUD in cm")
  arrowFollowDistance: number = 65.0

  @input
  @hint("Show navigational arrow")
  showNavArrow: boolean = true
  @ui.group_end

  private pinRootObj!: SceneObject
  private arrowRootObj!: SceneObject
  private arrowVisualObj!: SceneObject
  private arrowDistanceText!: Text

  private currentBook: BookItem | null = null

  onAwake() {
    this.createPinObjects()
    this.createArrowObjects()
  }

  private createPinObjects(): void {
    this.pinRootObj = global.scene.createSceneObject("BookPinRoot")
    this.pinRootObj.setParent(this.sceneObject)
    this.pinRootObj.enabled = false

    // Instantiate 3D Pin prefab
    try {
      const pinInstance = PREFAB_PIN.instantiate(this.pinRootObj)
      pinInstance.getTransform().setLocalPosition(new vec3(0, 0, 0))
    } catch (e) {
      print("[BookLocatorController] Pin instantiate note: " + e)
    }
  }

  private createArrowObjects(): void {
    this.arrowRootObj = global.scene.createSceneObject("DirectionArrowRoot")
    this.arrowRootObj.setParent(this.sceneObject)
    this.arrowRootObj.enabled = false

    this.arrowVisualObj = global.scene.createSceneObject("ArrowVisual")
    this.arrowVisualObj.setParent(this.arrowRootObj)

    // Instantiate 3D Arrow prefab
    try {
      const arrowInstance = PREFAB_ARROW.instantiate(this.arrowVisualObj)
      arrowInstance.getTransform().setLocalPosition(new vec3(0, 0, 0))
    } catch (e) {
      print("[BookLocatorController] Arrow instantiate note: " + e)
    }

    // Distance Label below arrow
    const distTextObj = global.scene.createSceneObject("DistanceLabel")
    distTextObj.setParent(this.arrowRootObj)
    distTextObj.getTransform().setLocalPosition(new vec3(0, -4.5, 0))
    this.arrowDistanceText = distTextObj.createComponent("Component.Text") as Text
    this.arrowDistanceText.depthTest = true
    this.arrowDistanceText.horizontalAlignment = HorizontalAlignment.Center
    this.arrowDistanceText.verticalAlignment = VerticalAlignment.Center
    this.arrowDistanceText.size = 36
    this.arrowDistanceText.text = "Reading Desk • 1.8m"
    this.arrowDistanceText.textFill.color = new vec4(0.35, 0.85, 0.95, 1.0)
    this.arrowDistanceText.layoutRect = Rect.create(-6.0, 6.0, -0.9, 0.9)
  }

  public updateActiveBook(book: BookItem): void {
    this.currentBook = book
    if (book.pinLocation) {
      this.pinRootObj.enabled = true
      this.pinRootObj.getTransform().setWorldPosition(book.pinLocation)
      this.arrowRootObj.enabled = this.showNavArrow
    } else {
      this.pinRootObj.enabled = false
      this.arrowRootObj.enabled = false
    }
  }

  public dropPinAtLocation(pos: vec3, label: string): void {
    if (this.currentBook) {
      this.currentBook.pinLocation = pos
      this.currentBook.pinLabel = label
      this.pinRootObj.enabled = true
      this.pinRootObj.getTransform().setWorldPosition(pos)
      this.arrowRootObj.enabled = this.showNavArrow
    }
  }

  public toggleNavigation(active?: boolean): boolean {
    if (active !== undefined) {
      this.showNavArrow = active
    } else {
      this.showNavArrow = !this.showNavArrow
    }

    // If no pin location is set for current book, drop a default pin ~120cm in front so navigation immediately works
    if (this.showNavArrow && this.currentBook && !this.currentBook.pinLocation) {
      const defaultPos = new vec3(0, -15, -120)
      this.dropPinAtLocation(defaultPos, this.currentBook.title + " Desk")
    }

    if (!this.showNavArrow || !this.currentBook || !this.currentBook.pinLocation) {
      this.arrowRootObj.enabled = false
    } else {
      this.arrowRootObj.enabled = true
    }

    return this.showNavArrow
  }

  public updateNavigation(camPos: vec3, camForward: vec3, camRot?: quat): void {
    if (!this.arrowRootObj.enabled || !this.currentBook || !this.currentBook.pinLocation) {
      return
    }

    const targetPos = this.currentBook.pinLocation
    const toTarget = targetPos.sub(camPos)
    const distanceCm = toTarget.length
    const distanceMeters = (distanceCm / 100.0).toFixed(1)

    // Position arrow in front of camera, in lower periphery
    const arrowPos = camPos.add(camForward.uniformScale(this.arrowFollowDistance))
    const arrowPosAdjusted = arrowPos.add(new vec3(0, -10.0, 0))
    this.arrowRootObj.getTransform().setWorldPosition(arrowPosAdjusted)

    // Rotate arrow visual toward target position
    if (toTarget.length > 0.01) {
      const dirNorm = toTarget.normalize()
      const lookRot = quat.lookAt(dirNorm, vec3.up())
      this.arrowVisualObj.getTransform().setWorldRotation(lookRot)
    }

    // Update distance readout text
    if (this.arrowDistanceText) {
      const label = this.currentBook.pinLabel || "Book Spot"
      this.arrowDistanceText.text = `${label} • ${distanceMeters}m`
      if (camRot) {
        this.arrowDistanceText.getSceneObject().getTransform().setWorldRotation(camRot)
      }
    }

    // Gentle floating idle animation on pin
    if (this.pinRootObj.enabled) {
      const t = getTime()
      const floatY = Math.sin(t * 2.5) * 1.2
      const basePos = this.currentBook.pinLocation
      this.pinRootObj.getTransform().setWorldPosition(new vec3(basePos.x, basePos.y + floatY, basePos.z))
      const spinRot = quat.fromEulerVec(new vec3(0, t * 45.0 * (Math.PI / 180.0), 0))
      this.pinRootObj.getTransform().setWorldRotation(spinRot)
    }
  }
}
