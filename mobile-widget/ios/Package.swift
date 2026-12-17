// swift-tools-version: 5.9
import PackageDescription
let package = Package(
    name:"BuzzLingoSync",
    platforms:[.macOS(.v13),.iOS(.v17)],
    products:[.library(name:"BuzzLingoSync",targets:["BuzzLingoSync"])],
    targets:[
        .target(name:"BuzzLingoSync",path:"Core"),
        .testTarget(name:"BuzzLingoSyncTests",dependencies:["BuzzLingoSync"],path:"Tests")
    ]
)
