import Foundation

/// Pure account-local state. A single atomic persistence write stores both
/// records and the pending outbox, so a later edit cannot disappear on retry.
public struct BookmarkRecord: Codable, Equatable, Sendable {
    public let at: Int64
    public let saved: Bool
    public init(at: Int64, saved: Bool) { self.at = at; self.saved = saved }
}

public struct BookmarkSyncState: Codable, Equatable, Sendable {
    public enum Invalid: Error { case invalid }
    public static let limit: Int64 = 4102444800000
    public static let bandSizes = [500,772,973,1000,1071,1140,5636]
    public private(set) var records: [String: BookmarkRecord]
    public private(set) var pending: [String: BookmarkRecord]

    public init(records: [String: BookmarkRecord] = [:], pending: [String: BookmarkRecord] = [:]) {
        self.records = records
        self.pending = pending
    }
    public static func valid(_ id:String, _ record:BookmarkRecord) -> Bool {
        let chars=Array(id.utf8)
        guard chars.count == 7, chars[0] == 76, (49...55).contains(chars[1]), chars[2] == 45,
              chars[3...6].allSatisfy({ (48...57).contains($0) }),
              let number=Int(String(id.suffix(4))) else { return false }
        return number >= 1 && number <= bandSizes[Int(chars[1]-49)] && record.at >= 0 && record.at <= limit
    }
    public static func newer(_ value:BookmarkRecord, than old:BookmarkRecord?) -> Bool {
        guard let old else { return true }
        return value.at > old.at || (value.at == old.at && !value.saved && old.saved)
    }
    private static func validate(_ incoming:[String:BookmarkRecord]) throws {
        guard incoming.count <= 11092, incoming.allSatisfy({ valid($0.key,$0.value) }) else { throw Invalid.invalid }
    }
    public mutating func toggle(_ id:String, now:Int64, track:Bool) throws {
        let old=records[id]
        guard now >= 0, now <= Self.limit, (old?.at ?? -1) < Self.limit else { throw Invalid.invalid }
        let next=BookmarkRecord(at:max(now,(old?.at ?? -1)+1),saved:!(old?.saved ?? false))
        guard Self.valid(id,next) else { throw Invalid.invalid }
        records[id]=next
        if track { pending[id]=next }
    }
    @discardableResult
    public mutating func mergeLocal(_ incoming:[String:BookmarkRecord], track:Bool) throws -> Int {
        try Self.validate(incoming)
        var changed=0
        for (id,value) in incoming where Self.newer(value,than:records[id]) {
            records[id]=value
            if track { pending[id]=value }
            changed+=1
        }
        return changed
    }
    public mutating func accept(sent:[String:BookmarkRecord], remote:[String:BookmarkRecord]) throws {
        try Self.validate(sent);try Self.validate(remote)
        for (id,value) in remote where Self.newer(value,than:records[id]) { records[id]=value }
        for (id,submitted) in sent {
            // Never clear a newer edit or an edit that the server did not acknowledge.
            if pending[id] == submitted, let ack=remote[id], !Self.newer(submitted,than:ack) { pending.removeValue(forKey:id) }
        }
    }
}
