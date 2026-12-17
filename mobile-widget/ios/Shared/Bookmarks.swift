import Foundation

enum Bookmarks {
    struct Record: Codable { let at: Int64; let saved: Bool }
    struct Item: Codable { let id: String; let at: Int64; let saved: Bool }
    struct Exchange: Codable { let format: String; let bookmarks: [Item] }
    enum Invalid: Error { case invalid }
    static let format = "buzzlingo-widget-bookmarks-v1"
    static let limit: Int64 = 4102444800000
    static func records() -> [String: Record] {
        var all = Catalog.settings.data(forKey:"bookmarks.v1").flatMap { try? JSONDecoder().decode([String:Record].self,from:$0) } ?? [:]
        let legacy=Catalog.settings.dictionaryRepresentation()
        for word in Catalog.words where all[word.id] == nil && (legacy["saved."+word.id] as? Bool) == true {
            all[word.id] = Record(at:0,saved:true)
        }
        return all
    }
    static func saved(_ id: String) -> Bool { records()[id]?.saved ?? false }
    static func savedWords() -> [Word] {
        let all=records()
        return Catalog.words.filter { all[$0.id]?.saved == true }
    }
    static func toggle(_ id:String) throws {
        var all=records()
        let old=all[id]
        let at=max(Int64(Date().timeIntervalSince1970*1000), (old?.at ?? -1)+1)
        guard at<=limit else { throw Invalid.invalid }
        all[id]=Record(at:at,saved:!(old?.saved ?? false));try persist(all)
    }
    static func exportText() throws -> String {
        let items=records().map { Item(id:$0.key,at:$0.value.at,saved:$0.value.saved) }.sorted { $0.id < $1.id }
        let data=try JSONEncoder().encode(Exchange(format:format,bookmarks:items))
        guard let text=String(data:data,encoding:.utf8) else { throw Invalid.invalid };return text
    }
    static func importText(_ text:String) throws -> Int {
        guard text.utf8.count<=1500000,let data=text.data(using:.utf8) else { throw Invalid.invalid }
        let packet=try JSONDecoder().decode(Exchange.self,from:data)
        guard packet.format==format,packet.bookmarks.count<=11092 else { throw Invalid.invalid }
        let allowed=Set(Catalog.words.map(\.id))
        var seen=Set<String>(),all=records(),changed=0
        for e in packet.bookmarks {
            guard allowed.contains(e.id),seen.insert(e.id).inserted,e.at>=0,e.at<=limit else { throw Invalid.invalid }
            let old=all[e.id]
            if old == nil || e.at > old!.at || (e.at == old!.at && !e.saved && old!.saved) {
                all[e.id]=Record(at:e.at,saved:e.saved);changed+=1
            }
        }
        if changed>0 { try persist(all) };return changed
    }
    static func persist(_ all:[String:Record]) throws {
        Catalog.settings.set(try JSONEncoder().encode(all),forKey:"bookmarks.v1")
    }
}
