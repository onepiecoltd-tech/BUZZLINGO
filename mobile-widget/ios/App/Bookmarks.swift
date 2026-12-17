import Foundation

/// Host app only. Guest imports from PR18 remain in the existing App Group.
@MainActor
enum Bookmarks {
    struct Item: Codable { let id: String; let at: Int64; let saved: Bool }
    struct Exchange: Codable { let format: String; let bookmarks: [Item] }
    enum Invalid: Error { case invalid }
    static let format = "buzzlingo-widget-bookmarks-v1"
    private static var owner: String?
    private static let privateDefaults = UserDefaults.standard
    static func useOwner(_ uid:String?) { owner=uid }
    private static func key(_ uid:String) -> String { "bookmarks.account.v1."+uid }
    private static func load(_ uid:String?) throws -> BookmarkSyncState {
        if let uid {
            guard let data=privateDefaults.data(forKey:key(uid)) else { return BookmarkSyncState() }
            return try JSONDecoder().decode(BookmarkSyncState.self,from:data)
        }
        var all:[String:BookmarkRecord]=[:]
        if let data=Catalog.settings.data(forKey:"bookmarks.v1") { all=try JSONDecoder().decode([String:BookmarkRecord].self,from:data) }
        let legacy=Catalog.settings.dictionaryRepresentation()
        for word in Catalog.words where all[word.id] == nil && (legacy["saved."+word.id] as? Bool) == true {
            all[word.id]=BookmarkRecord(at:0,saved:true)
        }
        return BookmarkSyncState(records:all)
    }
    private static func persist(_ state:BookmarkSyncState, uid:String?) throws {
        if let uid { privateDefaults.set(try JSONEncoder().encode(state),forKey:key(uid)) }
        else { Catalog.settings.set(try JSONEncoder().encode(state.records),forKey:"bookmarks.v1") }
    }
    static func saved(_ id:String) -> Bool { guard let state=try? load(owner) else { return false };return state.records[id]?.saved ?? false }
    static func savedWords() -> [Word] {
        guard let state=try? load(owner) else { return [] }
        return Catalog.words.filter { state.records[$0.id]?.saved == true }
    }
    static func toggle(_ id:String) throws {
        var state=try load(owner)
        try state.toggle(id,now:Int64(Date().timeIntervalSince1970*1000),track:owner != nil)
        try persist(state,uid:owner)
    }
    static func exportText() throws -> String {
        let items=try load(owner).records.map { Item(id:$0.key,at:$0.value.at,saved:$0.value.saved) }.sorted { $0.id < $1.id }
        let data=try JSONEncoder().encode(Exchange(format:format,bookmarks:items))
        guard let text=String(data:data,encoding:.utf8) else { throw Invalid.invalid };return text
    }
    static func importText(_ text:String) throws -> Int {
        guard text.utf8.count<=1500000,let data=text.data(using:.utf8) else { throw Invalid.invalid }
        let packet=try JSONDecoder().decode(Exchange.self,from:data)
        guard packet.format==format,packet.bookmarks.count<=11092 else { throw Invalid.invalid }
        var incoming:[String:BookmarkRecord]=[:]
        for e in packet.bookmarks {
            guard incoming[e.id] == nil else { throw Invalid.invalid }
            incoming[e.id]=BookmarkRecord(at:e.at,saved:e.saved)
        }
        var state=try load(owner)
        let changed=try state.mergeLocal(incoming,track:owner != nil)
        if changed>0 { try persist(state,uid:owner) };return changed
    }
    static func snapshot(_ uid:String) throws -> [String:BookmarkRecord] {
        guard owner == uid else { throw Invalid.invalid }
        return try load(uid).pending
    }
    static func accept(_ uid:String,sent:[String:BookmarkRecord],remote:[String:BookmarkRecord]) throws {
        guard owner == uid else { throw Invalid.invalid }
        var state=try load(uid)
        try state.accept(sent:sent,remote:remote)
        try persist(state,uid:uid)
    }
}
