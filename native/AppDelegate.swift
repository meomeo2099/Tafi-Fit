import Flutter
import UIKit
import AVFoundation

@main
@objc class AppDelegate: FlutterAppDelegate, FlutterImplicitEngineDelegate {
  private let queue = DispatchQueue(label: "vn.tafi.frames")
  private var source = ""
  private var reader: AVAssetImageGenerator?

  func didInitializeImplicitFlutterEngine(_ engineBridge: FlutterImplicitEngineBridge) {
    GeneratedPluginRegistrant.register(with: engineBridge.pluginRegistry)
    guard let registrar = engineBridge.pluginRegistry.registrar(forPlugin: "TafiFrames") else { return }
    let channel = FlutterMethodChannel(name: "tafi/frames", binaryMessenger: registrar.messenger())
    channel.setMethodCallHandler { [self] call, reply in
      queue.async { [self] in
        autoreleasepool {
          guard call.method != "close", let args = call.arguments as? [String: Any],
                let path = args["path"] as? String, let ms = args["ms"] as? NSNumber,
                let token = args["token"] as? NSNumber else {
            source = ""
            reader = nil
            DispatchQueue.main.async { reply(nil) }
            return
          }
          if source != path {
            source = path
            reader = AVAssetImageGenerator(asset: AVURLAsset(url: URL(fileURLWithPath: path)))
            reader?.appliesPreferredTrackTransform = true
            reader?.maximumSize = CGSize(width: 720, height: 720)
            reader?.requestedTimeToleranceBefore = CMTime(value: 1, timescale: 30)
            reader?.requestedTimeToleranceAfter = CMTime(value: 1, timescale: 30)
          }
          let out = FileManager.default.temporaryDirectory.appendingPathComponent("tafi-\(token.int64Value).jpg")
          do {
            let frame = try reader!.copyCGImage(at: CMTime(value: ms.int64Value, timescale: 1000), actualTime: nil)
            guard let jpeg = UIImage(cgImage: frame).jpegData(compressionQuality: 0.92) else {
              DispatchQueue.main.async { reply(nil) }
              return
            }
            try jpeg.write(to: out)
            DispatchQueue.main.async { reply(out.path) }
          } catch {
            DispatchQueue.main.async { reply(nil) }
          }
        }
      }
    }
  }
}
