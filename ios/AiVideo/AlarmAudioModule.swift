import AVFoundation
import AudioToolbox
import Foundation
import React

@objc(AlarmAudioModule)
class AlarmAudioModule: NSObject {
  private var audioPlayer: AVAudioPlayer?
  private var fallbackTimer: Timer?
  private var isPlaying = false

  @objc
  static func requiresMainQueueSetup() -> Bool {
    return false
  }

  @objc(playAlarmSound:loop:resolver:rejecter:)
  func playAlarmSound(
    _ soundId: String,
    loop: Bool,
    resolver: @escaping RCTPromiseResolveBlock,
    rejecter: @escaping RCTPromiseRejectBlock
  ) {
    DispatchQueue.main.async { [weak self] in
      guard let self = self else {
        resolver(nil)
        return
      }

      self.stopInternal()
      self.isPlaying = true

      do {
        let session = AVAudioSession.sharedInstance()
        try session.setCategory(.playback, mode: .default, options: [.duckOthers])
        try session.setActive(true)
      } catch {
        // Continue with system sound fallback if audio session activation fails.
      }

      if let url = self.resolveBundledSoundURL(soundId) {
        do {
          let player = try AVAudioPlayer(contentsOf: url)
          player.numberOfLoops = loop ? -1 : 0
          player.volume = 1.0
          player.prepareToPlay()
          player.play()
          self.audioPlayer = player
          resolver(nil)
          return
        } catch {
          // Fall through to system alert sound playback.
        }
      }

      let systemSoundId = self.resolveSystemSoundId(soundId)
      AudioServicesPlaySystemSound(systemSoundId)

      if loop {
        self.fallbackTimer = Timer.scheduledTimer(withTimeInterval: 2.0, repeats: true) { [weak self] _ in
          guard let self = self, self.isPlaying else { return }
          AudioServicesPlaySystemSound(systemSoundId)
        }
      }

      resolver(nil)
    }
  }

  @objc(stopAlarmSound:rejecter:)
  func stopAlarmSound(
    _ resolver: @escaping RCTPromiseResolveBlock,
    rejecter: @escaping RCTPromiseRejectBlock
  ) {
    DispatchQueue.main.async { [weak self] in
      self?.stopInternal()
      resolver(nil)
    }
  }

  private func resolveBundledSoundURL(_ soundId: String) -> URL? {
    let extensions = ["caf", "wav", "mp3", "m4a"]
    for ext in extensions {
      if let url = Bundle.main.url(forResource: soundId, withExtension: ext) {
        return url
      }
    }
    return nil
  }

  private func resolveSystemSoundId(_ soundId: String) -> SystemSoundID {
    switch soundId {
    case "radar":
      return 1005
    case "chime":
      return 1013
    case "bell":
      return 1007
    case "gentle":
      return 1016
    default:
      return 1005
    }
  }

  private func stopInternal() {
    isPlaying = false
    fallbackTimer?.invalidate()
    fallbackTimer = nil
    audioPlayer?.stop()
    audioPlayer = nil
    try? AVAudioSession.sharedInstance().setActive(false, options: [.notifyOthersOnDeactivation])
  }
}
