import Foundation
import Vision
let input = FileHandle.standardInput.readDataToEndOfFile()
let request = VNRecognizeTextRequest()
request.recognitionLevel = .accurate
request.usesLanguageCorrection = false
request.recognitionLanguages = ["en-US"]
try VNImageRequestHandler(data:input,options:[:]).perform([request])
for s in request.results ?? [] {
 if let v=s.topCandidates(1).first { print(v.string) }
}
