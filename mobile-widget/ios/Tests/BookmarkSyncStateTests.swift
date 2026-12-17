import XCTest
@testable import BuzzLingoSync

final class BookmarkSyncStateTests:XCTestCase {
    func testFullCatalogue() throws {
        var marks:[String:BookmarkRecord]=[:]
        for (index,count) in BookmarkSyncState.bandSizes.enumerated() {
            for n in 1...count { marks[String(format:"L%d-%04d",index+1,n)]=BookmarkRecord(at:Int64(n),saved:n%2==0) }
        }
        var state=BookmarkSyncState()
        XCTAssertEqual(try state.mergeLocal(marks,track:true),11092)
        XCTAssertEqual(state.records,marks);XCTAssertEqual(state.pending,marks)
        try state.accept(sent:marks,remote:marks)
        XCTAssertTrue(state.pending.isEmpty)
        XCTAssertEqual(try JSONDecoder().decode(BookmarkSyncState.self,from:JSONEncoder().encode(state)),state)
    }
    func testStaleRemovalAndTie() throws {
        var state=BookmarkSyncState()
        try state.toggle("L1-0001",now:100,track:true)
        try state.toggle("L1-0001",now:101,track:true)
        try state.accept(sent:[:],remote:["L1-0001":.init(at:100,saved:true)])
        XCTAssertEqual(state.records["L1-0001"],BookmarkRecord(at:101,saved:false))
        XCTAssertEqual(try state.mergeLocal(["L1-0001":.init(at:101,saved:true)],track:true),0)
        let pending=state.pending
        try state.accept(sent:pending,remote:["L1-0001":.init(at:101,saved:false)])
        XCTAssertTrue(state.pending.isEmpty)
    }
    func testEditDuringRequestAndMissingAck() throws {
        var state=BookmarkSyncState()
        try state.toggle("L1-0001",now:1,track:true)
        let sent=state.pending
        try state.toggle("L1-0001",now:2,track:true)
        try state.accept(sent:sent,remote:sent)
        XCTAssertEqual(state.pending["L1-0001"],BookmarkRecord(at:2,saved:false))
        let pending=state.pending
        try state.accept(sent:pending,remote:[:])
        XCTAssertFalse(state.pending.isEmpty)
        try state.accept(sent:pending,remote:["L1-0001":.init(at:3,saved:true)])
        XCTAssertTrue(state.pending.isEmpty)
        XCTAssertEqual(state.records["L1-0001"],BookmarkRecord(at:3,saved:true))
    }
    func testInvalidInputIsAtomicAndGuestDoesNotQueue() throws {
        var guest=BookmarkSyncState()
        try guest.toggle("L1-0001",now:1,track:false)
        let before=guest
        XCTAssertTrue(guest.pending.isEmpty)
        XCTAssertThrowsError(try guest.mergeLocal(["L1-0002":.init(at:2,saved:true),"L1-0501":.init(at:1,saved:true)],track:false))
        XCTAssertEqual(before,guest)
        XCTAssertThrowsError(try guest.accept(sent:[:],remote:["L1-0001":.init(at:-1,saved:false)]))
        XCTAssertEqual(before,guest)
    }
}
