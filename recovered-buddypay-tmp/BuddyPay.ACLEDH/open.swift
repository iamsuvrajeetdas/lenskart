import Foundation
import CoreImage
import AppKit
let payload = "http://10.211.101.70:8765/ClyMEP7WsUS5k_kz"
let raw = CIFilter(name:"CIQRCodeGenerator",parameters:["inputMessage":Data(payload.utf8),"inputCorrectionLevel":"Q"])!.outputImage!
let white = CIImage(color: .white).cropped(to: raw.extent.insetBy(dx:-6,dy:-6))
let im = raw.composited(over:white).transformed(by:CGAffineTransform(scaleX:10,y:10))
let ctx=CIContext()
let url=URL(fileURLWithPath:"outputs/Offline.nosync/Open-on-phone.png")
guard let cg=ctx.createCGImage(im,from:im.extent), let data=NSBitmapImageRep(cgImage:cg).representation(using:.png,properties:[:]) else {exit(1)}
try data.write(to:url)
