import Foundation
import CoreImage
import AppKit
let payload = "buddy-demo://merchant/auto-01"
let raw = CIFilter(name:"CIQRCodeGenerator",parameters:["inputMessage":Data(payload.utf8),"inputCorrectionLevel":"Q"])!.outputImage!
let white = CIImage(color: .white).cropped(to: raw.extent.insetBy(dx:-6,dy:-6))
let im = raw.composited(over:white).transformed(by:CGAffineTransform(scaleX:24,y:24))
let ctx=CIContext()
let url=URL(fileURLWithPath:"outputs/buddy/Buddy-Demo-QR.png")
guard let cg=ctx.createCGImage(im,from:im.extent), let data=NSBitmapImageRep(cgImage:cg).representation(using:.png,properties:[:]) else {exit(1)}
try data.write(to:url)
