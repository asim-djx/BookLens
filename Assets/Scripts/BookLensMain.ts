import { BookLensBookmarkUI } from "./BookLensBookmarkUI"
import { BookLensDataStore } from "./BookLensDataStore"
import { BookLensHudUI } from "./BookLensHudUI"
import { BookLensLookupUI } from "./BookLensLookupUI"
import { BookLocatorController } from "./BookLocatorController"

const SFX_CLICK = requireAsset("../GeneratedSFX/Click.wav") as AudioTrackAsset
const SFX_PIN = requireAsset("../GeneratedSFX/PinDrop.wav") as AudioTrackAsset
const SFX_CHIME = requireAsset("../GeneratedSFX/Chime.wav") as AudioTrackAsset
const SFX_SCAN = requireAsset("../GeneratedSFX/Scan.wav") as AudioTrackAsset

@component
export class BookLensMain extends BaseScriptComponent {
  @ui.label("BookLens Orchestrator")
  @ui.separator
  @ui.group_start("UI & Controller References")
  @input
  @hint("Reference to BookLens HUD UI")
  hudUI!: BookLensHudUI

  @input
  @hint("Reference to BookLens Bookmark UI")
  bookmarkUI!: BookLensBookmarkUI

  @input
  @hint("Reference to BookLens Lookup UI")
  lookupUI!: BookLensLookupUI

  @input
  @hint("Reference to 3D Book Locator Controller")
  locatorController!: BookLocatorController

  @input
  @hint("Main Camera Object (if omitted, auto-discovered)")
  cameraObject?: SceneObject
  @ui.group_end

  @ui.group_start("Timer & HUD Follow Settings")
  @input
  @hint("Default Pomodoro timer duration in minutes")
  pomodoroMinutes: number = 25

  @input
  @hint("HUD follow smoothing factor (0.01 = sluggish, 0.15 = snappy)")
  hudDampingFactor: number = 0.08

  @input
  @hint("HUD vertical offset in cm above center of view")
  hudHeightOffset: number = 16.0

  @input
  @hint("HUD distance in cm in front of camera")
  hudDistance: number = 100.0
  @ui.group_end

  private dataStore!: BookLensDataStore
  private camTransform!: Transform

  // Timer state
  private timerSecondsRemaining: number = 25 * 60
  private isTimerRunning: boolean = false
  private timerAccumulator: number = 0
  private sessionSecondsRead: number = 0

  // Saved Quotes browser state
  private viewingSavedQuotesIndex: number = 0

  // SFX audio components
  private audioClick!: AudioComponent
  private audioPin!: AudioComponent
  private audioChime!: AudioComponent
  private audioScan!: AudioComponent

  // HUD Follow target cache
  private currentHudPos: vec3 = new vec3(0, 16, -100)
  private currentHudRot: quat = quat.quatIdentity()

  // Reading Workspace Panels target cache
  private currentBookmarkPos: vec3 = new vec3(-14.5, -4.0, -85)
  private currentBookmarkRot: quat = quat.quatIdentity()

  private currentLookupPos: vec3 = new vec3(15.5, -4.0, -85)
  private currentLookupRot: quat = quat.quatIdentity()

  onAwake() {
    this.dataStore = BookLensDataStore.getInstance()
    this.setupAudio()

    this.createEvent("OnStartEvent").bind(() => {
      this.resolveCamera()
      this.bindUIEvents()
      this.initExperience()
    })

    this.createEvent("UpdateEvent").bind(() => {
      this.onUpdate()
    })
  }

  private resolveCamera(): void {
    if (this.cameraObject) {
      this.camTransform = this.cameraObject.getTransform()
    } else {
      // Fallback: look for camera in scene roots
      const foundCam = global.scene.getRootObject(0)
      this.camTransform = foundCam ? foundCam.getTransform() : this.sceneObject.getTransform()
    }
  }

  private getCamForward(): vec3 {
    if (!this.camTransform) return new vec3(0, 0, -1)
    return this.camTransform.getWorldRotation().multiplyVec3(new vec3(0, 0, -1))
  }

  private getCamRight(): vec3 {
    if (!this.camTransform) return new vec3(1, 0, 0)
    return this.camTransform.getWorldRotation().multiplyVec3(new vec3(1, 0, 0))
  }

  private getCamUp(): vec3 {
    if (!this.camTransform) return new vec3(0, 1, 0)
    return this.camTransform.getWorldRotation().multiplyVec3(new vec3(0, 1, 0))
  }

  private setupAudio(): void {
    const audioHolder = global.scene.createSceneObject("AudioHolder")
    audioHolder.setParent(this.sceneObject)

    this.audioClick = audioHolder.createComponent("Component.AudioComponent") as AudioComponent
    this.audioClick.audioTrack = SFX_CLICK
    this.audioClick.volume = 0.85

    this.audioPin = audioHolder.createComponent("Component.AudioComponent") as AudioComponent
    this.audioPin.audioTrack = SFX_PIN
    this.audioPin.volume = 0.9

    this.audioChime = audioHolder.createComponent("Component.AudioComponent") as AudioComponent
    this.audioChime.audioTrack = SFX_CHIME
    this.audioChime.volume = 0.95

    this.audioScan = audioHolder.createComponent("Component.AudioComponent") as AudioComponent
    this.audioScan.audioTrack = SFX_SCAN
    this.audioScan.volume = 0.9
  }

  private playClick(): void {
    if (this.audioClick) this.audioClick.play(1)
  }

  private playPin(): void {
    if (this.audioPin) this.audioPin.play(1)
  }

  private playChime(): void {
    if (this.audioChime) this.audioChime.play(1)
  }

  private playScan(): void {
    if (this.audioScan) this.audioScan.play(1)
  }

  private bindUIEvents(): void {
    // --- HUD Events ---
    if (this.hudUI) {
      this.hudUI.onToggleTimer.add(() => {
        this.playClick()
        this.toggleTimer()
      })

      this.hudUI.onResetTimer.add(() => {
        this.playClick()
        this.resetTimer()
      })

      this.hudUI.onToggleCompass.add(() => {
        this.playClick()
        if (this.locatorController) {
          this.locatorController.toggleNavigation()
        }
      })
    }

    // --- Bookmark UI Events ---
    if (this.bookmarkUI) {
      this.bookmarkUI.onPageChange.add((delta: number) => {
        this.playClick()
        const updated = this.dataStore.updatePage(delta)
        this.refreshBookUI(updated)
      })

      this.bookmarkUI.onPrevBook.add(() => {
        this.playClick()
        const prev = this.dataStore.selectPrevBook()
        this.refreshBookUI(prev)
      })

      this.bookmarkUI.onNextBook.add(() => {
        this.playClick()
        const next = this.dataStore.selectNextBook()
        this.refreshBookUI(next)
      })

      this.bookmarkUI.onDropPin.add(() => {
        this.playPin()
        this.dropRoomPin()
      })

      this.bookmarkUI.onTriggerOCR.add(() => {
        this.playScan()
        this.triggerTextLookup()
      })

      this.bookmarkUI.onToggleNotes.add(() => {
        this.playClick()
        this.toggleSavedQuotesView()
      })
    }

    // --- Lookup UI Events ---
    if (this.lookupUI) {
      this.lookupUI.onSaveQuote.add(() => {
        this.playChime()
        this.saveCurrentLookupAsQuote()
      })

      this.lookupUI.onNextPassage.add(() => {
        this.playScan()
        const nextItem = this.dataStore.nextLookupItem()
        this.lookupUI.showLookup(nextItem)
      })

      this.lookupUI.onClose.add(() => {
        this.playClick()
        this.lookupUI.hide()
      })

      this.lookupUI.onPrevSavedQuote.add(() => {
        this.playClick()
        const quotes = this.dataStore.getSavedQuotes()
        if (quotes.length > 0) {
          this.viewingSavedQuotesIndex = (this.viewingSavedQuotesIndex - 1 + quotes.length) % quotes.length
          this.lookupUI.showSavedQuotes(quotes, this.viewingSavedQuotesIndex)
        }
      })

      this.lookupUI.onNextSavedQuote.add(() => {
        this.playClick()
        const quotes = this.dataStore.getSavedQuotes()
        if (quotes.length > 0) {
          this.viewingSavedQuotesIndex = (this.viewingSavedQuotesIndex + 1) % quotes.length
          this.lookupUI.showSavedQuotes(quotes, this.viewingSavedQuotesIndex)
        }
      })
    }
  }

  private initExperience(): void {
    const activeBook = this.dataStore.getActiveBook()
    const stats = this.dataStore.getStats()

    this.timerSecondsRemaining = this.pomodoroMinutes * 60

    if (this.hudUI) {
      this.hudUI.setTimerText(this.formatTime(this.timerSecondsRemaining), false)
      this.hudUI.setStats(stats.todayMinutes, stats.currentStreakDays)
      this.hudUI.setActiveBook(activeBook.title, activeBook.currentPage, activeBook.totalPages)
    }

    if (this.bookmarkUI) {
      this.bookmarkUI.setBook(activeBook)
    }

    if (this.locatorController) {
      this.locatorController.updateActiveBook(activeBook)
    }

    if (this.lookupUI) {
      const initialLookup = this.dataStore.getCurrentLookupItem()
      this.lookupUI.showLookup(initialLookup)
    }

    // Initialize initial camera positions
    if (this.camTransform) {
      const camPos = this.camTransform.getWorldPosition()
      const camFwd = this.getCamForward()
      const camRight = this.getCamRight()
      const camUp = this.getCamUp()
      const camRot = this.camTransform.getWorldRotation()

      this.currentHudPos = camPos
        .add(camFwd.uniformScale(this.hudDistance))
        .add(camUp.uniformScale(this.hudHeightOffset))
      this.currentHudRot = camRot
      if (this.hudUI) {
        this.hudUI.getSceneObject().getTransform().setWorldPosition(this.currentHudPos)
        this.hudUI.getSceneObject().getTransform().setWorldRotation(this.currentHudRot)
      }

      this.currentBookmarkPos = camPos
        .add(camFwd.uniformScale(85.0))
        .add(camRight.uniformScale(-15.0))
        .add(camUp.uniformScale(-3.5))
      this.currentBookmarkRot = camRot
      if (this.bookmarkUI) {
        this.bookmarkUI.getSceneObject().getTransform().setWorldPosition(this.currentBookmarkPos)
        this.bookmarkUI.getSceneObject().getTransform().setWorldRotation(this.currentBookmarkRot)
      }

      this.currentLookupPos = camPos
        .add(camFwd.uniformScale(85.0))
        .add(camRight.uniformScale(15.5))
        .add(camUp.uniformScale(-3.5))
      this.currentLookupRot = camRot
      if (this.lookupUI) {
        this.lookupUI.getSceneObject().getTransform().setWorldPosition(this.currentLookupPos)
        this.lookupUI.getSceneObject().getTransform().setWorldRotation(this.currentLookupRot)
      }
    }
  }

  private refreshBookUI(book: any): void {
    if (this.bookmarkUI) {
      this.bookmarkUI.setBook(book)
    }
    if (this.hudUI) {
      this.hudUI.setActiveBook(book.title, book.currentPage, book.totalPages)
    }
    if (this.locatorController) {
      this.locatorController.updateActiveBook(book)
    }
  }

  private toggleTimer(): void {
    this.isTimerRunning = !this.isTimerRunning
    if (this.hudUI) {
      this.hudUI.setTimerText(this.formatTime(this.timerSecondsRemaining), this.isTimerRunning)
    }
  }

  private resetTimer(): void {
    this.isTimerRunning = false
    this.timerSecondsRemaining = this.pomodoroMinutes * 60
    if (this.hudUI) {
      this.hudUI.setTimerText(this.formatTime(this.timerSecondsRemaining), false)
    }
  }

  private dropRoomPin(): void {
    if (!this.camTransform) return
    const camPos = this.camTransform.getWorldPosition()
    const camFwd = this.getCamForward()
    const dropPos = camPos.add(camFwd.uniformScale(90.0)).add(new vec3(0, -10, 0))

    const activeBook = this.dataStore.getActiveBook()
    const label = activeBook.title + " Spot"
    const updatedBook = this.dataStore.setBookPin(dropPos, label)

    this.refreshBookUI(updatedBook)
  }

  private triggerTextLookup(): void {
    const lookupItem = this.dataStore.getCurrentLookupItem()
    if (this.lookupUI) {
      this.lookupUI.showLookup(lookupItem)
    }
  }

  private toggleSavedQuotesView(): void {
    if (this.lookupUI) {
      const quotes = this.dataStore.getSavedQuotes()
      this.viewingSavedQuotesIndex = 0
      this.lookupUI.showSavedQuotes(quotes, this.viewingSavedQuotesIndex)
    }
  }

  private saveCurrentLookupAsQuote(): void {
    const item = this.dataStore.getCurrentLookupItem()
    this.dataStore.saveQuote(item.contextSentence, `${item.wordOrPhrase}: ${item.definition}`, item.pageNumber)

    if (this.lookupUI) {
      const quotes = this.dataStore.getSavedQuotes()
      this.lookupUI.showSavedQuotes(quotes, 0)
    }
  }

  private formatTime(totalSeconds: number): string {
    const mins = Math.floor(totalSeconds / 60)
    const secs = totalSeconds % 60
    const mStr = mins < 10 ? "0" + mins : "" + mins
    const sStr = secs < 10 ? "0" + secs : "" + secs
    return `${mStr}:${sStr}`
  }

  private onUpdate(): void {
    const dt = getDeltaTime()

    // 1. Update Timer
    if (this.isTimerRunning) {
      this.timerAccumulator += dt
      if (this.timerAccumulator >= 1.0) {
        this.timerAccumulator -= 1.0
        this.timerSecondsRemaining = Math.max(0, this.timerSecondsRemaining - 1)
        this.sessionSecondsRead += 1

        if (this.sessionSecondsRead % 60 === 0) {
          const stats = this.dataStore.addReadingMinutes(1)
          if (this.hudUI) {
            this.hudUI.setStats(stats.todayMinutes, stats.currentStreakDays)
          }
        }

        if (this.hudUI) {
          this.hudUI.setTimerText(this.formatTime(this.timerSecondsRemaining), true)
        }

        // Timer completed chime
        if (this.timerSecondsRemaining === 0) {
          this.isTimerRunning = false
          this.playChime()
          if (this.hudUI) {
            this.hudUI.setTimerText("00:00 - Done!", false)
          }
        }
      }
    }

    // 2. Soft Follow-Dampening for HUD (floats in upper periphery)
    if (this.hudUI && this.camTransform) {
      const camPos = this.camTransform.getWorldPosition()
      const camFwd = this.getCamForward()
      const camUp = this.getCamUp()

      const targetHudPos = camPos
        .add(camFwd.uniformScale(this.hudDistance))
        .add(camUp.uniformScale(this.hudHeightOffset))

      const targetHudRot = this.camTransform.getWorldRotation()

      const t = Math.min(1.0, this.hudDampingFactor * 60.0 * dt)
      this.currentHudPos = vec3.lerp(this.currentHudPos, targetHudPos, t)
      this.currentHudRot = quat.slerp(this.currentHudRot, targetHudRot, t)

      this.hudUI.getSceneObject().getTransform().setWorldPosition(this.currentHudPos)
      this.hudUI.getSceneObject().getTransform().setWorldRotation(this.currentHudRot)
    }

    // 3. Soft Follow-Dampening for Reading Workspace Panels (Bookmark & Lookup)
    if (this.camTransform) {
      const camPos = this.camTransform.getWorldPosition()
      const camFwd = this.getCamForward()
      const camRight = this.getCamRight()
      const camUp = this.getCamUp()
      const camRot = this.camTransform.getWorldRotation()

      const panelDamping = Math.min(1.0, 0.05 * 60.0 * dt)

      // Bookmark Card: 85cm in front, 15.0cm left, 3.5cm down
      if (this.bookmarkUI && this.bookmarkUI.getSceneObject().enabled) {
        const targetBmPos = camPos
          .add(camFwd.uniformScale(85.0))
          .add(camRight.uniformScale(-15.0))
          .add(camUp.uniformScale(-3.5))

        this.currentBookmarkPos = vec3.lerp(this.currentBookmarkPos, targetBmPos, panelDamping)
        this.currentBookmarkRot = quat.slerp(this.currentBookmarkRot, camRot, panelDamping)

        this.bookmarkUI.getSceneObject().getTransform().setWorldPosition(this.currentBookmarkPos)
        this.bookmarkUI.getSceneObject().getTransform().setWorldRotation(this.currentBookmarkRot)
      }

      // Lookup Card: 85cm in front, 15.5cm right, 3.5cm down
      if (this.lookupUI && this.lookupUI.getSceneObject().enabled) {
        const targetLkPos = camPos
          .add(camFwd.uniformScale(85.0))
          .add(camRight.uniformScale(15.5))
          .add(camUp.uniformScale(-3.5))

        this.currentLookupPos = vec3.lerp(this.currentLookupPos, targetLkPos, panelDamping)
        this.currentLookupRot = quat.slerp(this.currentLookupRot, camRot, panelDamping)

        this.lookupUI.getSceneObject().getTransform().setWorldPosition(this.currentLookupPos)
        this.lookupUI.getSceneObject().getTransform().setWorldRotation(this.currentLookupRot)
      }
    }

    // 4. Update 3D Compass & Pin Navigation
    if (this.locatorController && this.camTransform) {
      const camPos = this.camTransform.getWorldPosition()
      const camFwd = this.getCamForward()
      const camRot = this.camTransform.getWorldRotation()
      this.locatorController.updateNavigation(camPos, camFwd, camRot)
    }
  }
}
