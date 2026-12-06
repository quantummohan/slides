// Muxes recorded frames (resampled to a constant 30 fps) and a WAV narration track into an H.264/AAC mp4.
// usage: encode frames.json narration.wav out.mp4 durationSeconds
import AVFoundation
import CoreGraphics
import ImageIO
import Foundation

struct Frame: Decodable { let t: Double; let f: String }
let a = CommandLine.arguments
guard a.count == 5 else { print("usage: encode frames.json narration.wav out.mp4 seconds"); exit(2) }
let frames = try JSONDecoder().decode([Frame].self, from: Data(contentsOf: URL(fileURLWithPath: a[1])))
let audioURL = URL(fileURLWithPath: a[2]), outURL = URL(fileURLWithPath: a[3])
let seconds = Double(a[4])!
let W = 1920, H = 1080, FPS = 30
try? FileManager.default.removeItem(at: outURL)

let writer = try AVAssetWriter(outputURL: outURL, fileType: .mp4)
let vIn = AVAssetWriterInput(mediaType: .video, outputSettings: [
  AVVideoCodecKey: AVVideoCodecType.h264, AVVideoWidthKey: W, AVVideoHeightKey: H,
  AVVideoCompressionPropertiesKey: [AVVideoAverageBitRateKey: 10_000_000, AVVideoProfileLevelKey: AVVideoProfileLevelH264HighAutoLevel, AVVideoMaxKeyFrameIntervalKey: 60]])
let adaptor = AVAssetWriterInputPixelBufferAdaptor(assetWriterInput: vIn, sourcePixelBufferAttributes: [
  kCVPixelBufferPixelFormatTypeKey as String: kCVPixelFormatType_32BGRA, kCVPixelBufferWidthKey as String: W, kCVPixelBufferHeightKey as String: H])
let aIn = AVAssetWriterInput(mediaType: .audio, outputSettings: [AVFormatIDKey: kAudioFormatMPEG4AAC, AVNumberOfChannelsKey: 1, AVSampleRateKey: 44100, AVEncoderBitRateKey: 128_000])
writer.add(vIn); writer.add(aIn)

let asset = AVURLAsset(url: audioURL)
let sem = DispatchSemaphore(value: 0)
var track: AVAssetTrack!
Task { track = try await asset.loadTracks(withMediaType: .audio).first; sem.signal() }
sem.wait()
let reader = try AVAssetReader(asset: asset)
let rOut = AVAssetReaderTrackOutput(track: track, outputSettings: [AVFormatIDKey: kAudioFormatLinearPCM, AVLinearPCMBitDepthKey: 16, AVLinearPCMIsFloatKey: false, AVLinearPCMIsBigEndianKey: false, AVLinearPCMIsNonInterleaved: false, AVSampleRateKey: 44100, AVNumberOfChannelsKey: 1])
reader.add(rOut); reader.startReading()
writer.startWriting(); writer.startSession(atSourceTime: .zero)

let total = Int((seconds * Double(FPS)).rounded(.up))
var next = 0, fi = 0
var current: CGImage? = nil
let cs = CGColorSpaceCreateDeviceRGB()
func load(_ path: String) -> CGImage? {
  guard let s = CGImageSourceCreateWithURL(URL(fileURLWithPath: path) as CFURL, nil) else { return nil }
  return CGImageSourceCreateImageAtIndex(s, 0, nil)
}
let group = DispatchGroup()
group.enter()
vIn.requestMediaDataWhenReady(on: DispatchQueue(label: "video")) {
  while vIn.isReadyForMoreMediaData && next < total {
    let t = Double(next) / Double(FPS)
    var changed = false
    while fi < frames.count && frames[fi].t <= t { current = load(frames[fi].f) ?? current; fi += 1; changed = true }
    _ = changed
    guard let pool = adaptor.pixelBufferPool else { continue }
    var pb: CVPixelBuffer?
    CVPixelBufferPoolCreatePixelBuffer(nil, pool, &pb)
    guard let buf = pb else { continue }
    CVPixelBufferLockBaseAddress(buf, [])
    if let ctx = CGContext(data: CVPixelBufferGetBaseAddress(buf), width: W, height: H, bitsPerComponent: 8, bytesPerRow: CVPixelBufferGetBytesPerRow(buf), space: cs, bitmapInfo: CGImageAlphaInfo.premultipliedFirst.rawValue | CGBitmapInfo.byteOrder32Little.rawValue) {
      if let img = current { ctx.draw(img, in: CGRect(x: 0, y: 0, width: W, height: H)) }
    }
    CVPixelBufferUnlockBaseAddress(buf, [])
    adaptor.append(buf, withPresentationTime: CMTime(value: CMTimeValue(next), timescale: CMTimeScale(FPS)))
    next += 1
  }
  if next >= total { vIn.markAsFinished(); group.leave() }
}
group.enter()
aIn.requestMediaDataWhenReady(on: DispatchQueue(label: "audio")) {
  while aIn.isReadyForMoreMediaData {
    if let sb = rOut.copyNextSampleBuffer() { aIn.append(sb) } else { aIn.markAsFinished(); group.leave(); break }
  }
}
group.wait()
let done = DispatchSemaphore(value: 0)
writer.finishWriting { done.signal() }
done.wait()
print(writer.status == .completed ? "ok \(outURL.path)" : "failed: \(String(describing: writer.error))")
