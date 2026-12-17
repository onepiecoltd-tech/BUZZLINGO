import Foundation
import Security

struct CloudSession: Codable {
    let accessToken: String
    let refreshToken: String
    let expiresAt: Int64
    let uid: String
}

/// No shared Keychain group: only the companion app can read this item.
enum SessionVault {
    enum Failure:Error { case keychain(OSStatus) }
    private static var query:[String:Any] {
        [kSecClass as String:kSecClassGenericPassword,
         kSecAttrService as String:"com.buzzlingo.widget.session.v1",
         kSecAttrAccount as String:"active"]
    }
    static func read() throws -> CloudSession? {
        var request=query
        request[kSecReturnData as String]=true
        request[kSecMatchLimit as String]=kSecMatchLimitOne
        var result:CFTypeRef?
        let status=SecItemCopyMatching(request as CFDictionary,&result)
        if status==errSecItemNotFound { return nil }
        guard status==errSecSuccess,let data=result as? Data else { throw Failure.keychain(status) }
        return try JSONDecoder().decode(CloudSession.self,from:data)
    }
    static func save(_ session:CloudSession) throws {
        let data=try JSONEncoder().encode(session)
        let changes:[String:Any]=[kSecValueData as String:data,kSecAttrAccessible as String:kSecAttrAccessibleWhenUnlockedThisDeviceOnly]
        let status=SecItemUpdate(query as CFDictionary,changes as CFDictionary)
        if status==errSecItemNotFound {
            var item=query
            changes.forEach { item[$0.key]=$0.value }
            let added=SecItemAdd(item as CFDictionary,nil)
            guard added==errSecSuccess else { throw Failure.keychain(added) }
        } else if status != errSecSuccess { throw Failure.keychain(status) }
    }
    static func clear() throws {
        let status=SecItemDelete(query as CFDictionary)
        guard status==errSecSuccess || status==errSecItemNotFound else { throw Failure.keychain(status) }
    }
}
