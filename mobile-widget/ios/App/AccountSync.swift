import Foundation
import Combine

private final class NoRedirects:NSObject,URLSessionTaskDelegate {
    func urlSession(_ session:URLSession,task:URLSessionTask,willPerformHTTPRedirection response:HTTPURLResponse,newRequest request:URLRequest,completionHandler:@escaping (URLRequest?)->Void) {
        completionHandler(nil)
    }
}

private struct CloudConfig:Decodable {
    let url:String
    let key:String
    static func load()->CloudConfig? {
        guard let file=Bundle.main.url(forResource:"cloud",withExtension:"json",subdirectory:"shared"),
              let data=try? Data(contentsOf:file),
              let config=try? JSONDecoder().decode(Self.self,from:data),
              let endpoint=URLComponents(string:config.url),
              endpoint.scheme=="https",let host=endpoint.host,host.hasSuffix(".supabase.co"),
              endpoint.user==nil,endpoint.password==nil,endpoint.port==nil,
              endpoint.path.isEmpty,endpoint.query==nil,endpoint.fragment==nil,
              !config.key.isEmpty else { return nil }
        // prepare.mjs validates that this is the existing public anon/publishable key.
        return config
    }
}

private struct AuthReply:Decodable {
    struct User:Decodable { let id:String }
    let access_token:String
    let refresh_token:String
    let expires_at:Int64?
    let expires_in:Int64?
    let user:User
}
private struct Credentials:Encodable { let email:String;let password:String }
private struct Refresh:Encodable { let refresh_token:String }
private struct Packet:Encodable { let p_bookmarks:[String:BookmarkRecord] }
private struct Empty:Encodable {}

@MainActor
final class AccountSync:ObservableObject {
    private enum Failure:Error { case disabled;case invalid;case http(Int) }
    @Published private(set) var status="Chưa đăng nhập"
    @Published private(set) var signedIn=false
    @Published private(set) var busy=false
    @Published private(set) var revision=0
    private let config=CloudConfig.load()
    private let http:URLSession
    private var session:CloudSession?
    private var again=false
    private var syncTask:Task<Void,Never>?

    init() {
        let options=URLSessionConfiguration.ephemeral
        options.timeoutIntervalForRequest=15
        options.timeoutIntervalForResource=30
        options.httpCookieStorage=nil
        options.urlCache=nil
        options.requestCachePolicy = .reloadIgnoringLocalCacheData
        http=URLSession(configuration:options,delegate:NoRedirects(),delegateQueue:nil)
        do {
            if let previous=try SessionVault.read() {
                guard UUID(uuidString:previous.uid) != nil,!previous.accessToken.isEmpty,!previous.refreshToken.isEmpty else { throw Failure.invalid }
                session=previous
                Bookmarks.useOwner(previous.uid)
                signedIn=true
                status="Đã đăng nhập · chờ đồng bộ"
            } else { Bookmarks.useOwner(nil) }
        } catch {
            // Do not create another account session over a keychain item that
            // could not be read. Retry when foregrounded/unlocked.
            Bookmarks.useOwner(nil)
            status="Không đọc được phiên đăng nhập. Mở khóa thiết bị rồi thử lại."
        }
    }

    private func request<T:Encodable>(_ path:String,body:T,token:String?=nil) async throws -> Data {
        guard let config,let url=URL(string:config.url+path) else { throw Failure.disabled }
        var req=URLRequest(url:url)
        req.httpMethod="POST"
        req.setValue(config.key,forHTTPHeaderField:"apikey")
        req.setValue("application/json",forHTTPHeaderField:"Content-Type")
        if let token { req.setValue("Bearer "+token,forHTTPHeaderField:"Authorization") }
        req.httpBody=try JSONEncoder().encode(body)
        let (data,response)=try await http.data(for:req)
        guard let reply=response as? HTTPURLResponse else { throw Failure.invalid }
        guard (200..<300).contains(reply.statusCode) else { throw Failure.http(reply.statusCode) }
        guard data.count<=1500000 else { throw Failure.invalid }
        return data
    }

    private func retain(_ reply:AuthReply,expected:String?) throws {
        guard let id=UUID(uuidString:reply.user.id),!reply.access_token.isEmpty,!reply.refresh_token.isEmpty else { throw Failure.invalid }
        let uid=id.uuidString.lowercased()
        if let expected,expected != uid { throw Failure.invalid }
        let now=Int64(Date().timeIntervalSince1970)
        let next=CloudSession(accessToken:reply.access_token,refreshToken:reply.refresh_token,expiresAt:reply.expires_at ?? now+min(max(reply.expires_in ?? 3600,0),86400),uid:uid)
        try SessionVault.save(next)
        session=next
        Bookmarks.useOwner(uid)
        signedIn=true
        revision+=1
    }
    private func clearLocal() throws {
        try SessionVault.clear()
        session=nil
        Bookmarks.useOwner(nil)
        signedIn=false
        revision+=1
    }
    private func accessToken(force:Bool=false) async throws -> String {
        guard let current=session else { throw Failure.invalid }
        if !force,current.expiresAt > Int64(Date().timeIntervalSince1970)+60 { return current.accessToken }
        do {
            let data=try await request("/auth/v1/token?grant_type=refresh_token",body:Refresh(refresh_token:current.refreshToken))
            try retain(JSONDecoder().decode(AuthReply.self,from:data),expected:current.uid)
            guard let renewed=session else { throw Failure.invalid }
            return renewed.accessToken
        } catch Failure.http(let code) where code==400 || code==401 {
            try clearLocal()
            throw Failure.http(code)
        }
    }
    func signIn(email:String,password:String) async {
        guard !busy,!signedIn else { return }
        guard config != nil else { status="Chưa cấu hình máy chủ đồng bộ.";return }
        busy=true
        status="Đang đăng nhập…"
        defer { busy=false;if signedIn { requestSync() } }
        do {
            // A locked/unreadable Keychain item must not be overwritten.
            if let existing=try SessionVault.read() {
                guard UUID(uuidString:existing.uid) != nil,!existing.accessToken.isEmpty,!existing.refreshToken.isEmpty else { throw Failure.invalid }
                session=existing;Bookmarks.useOwner(existing.uid);signedIn=true;revision+=1
                status="Đã khôi phục phiên đăng nhập."
                return
            }
            let response=try await request("/auth/v1/token?grant_type=password",body:Credentials(email:email.trimmingCharacters(in:.whitespacesAndNewlines),password:password))
            try retain(JSONDecoder().decode(AuthReply.self,from:response),expected:nil)
            status="Đã đăng nhập · chờ đồng bộ"
        } catch Failure.http(let code) where code==400 || code==401 {
            status="Đăng nhập không thành công. Kiểm tra tài khoản."
        } catch { status="Không đăng nhập được. Kiểm tra mạng hoặc thiết bị." }
    }

    func resume() {
        // A protected Keychain may be temporarily unavailable on cold start.
        guard !busy else { if signedIn { again=true };return }
        if !signedIn {
            do {
                if let previous=try SessionVault.read() {
                    guard UUID(uuidString:previous.uid) != nil,!previous.accessToken.isEmpty,!previous.refreshToken.isEmpty else { throw Failure.invalid }
                    session=previous;Bookmarks.useOwner(previous.uid);signedIn=true;revision+=1
                    status="Đã khôi phục phiên đăng nhập."
                }
            } catch { status="Không đọc được phiên đăng nhập. Mở khóa và thử lại." }
        }
        requestSync()
    }

    func requestSync() {
        guard signedIn else { return }
        if busy { again=true;return }
        guard syncTask==nil else { again=true;return }
        busy=true
        syncTask=Task { [weak self] in
            guard let self else { return }
            defer { self.syncTask=nil;self.busy=false }
            repeat {
                self.again=false
                let success=await self.syncOnce()
                // Avoid tight retries while offline; queued data stays local.
                if !success { self.again=false }
            } while self.again && self.signedIn
        }
    }
    private func syncOnce() async -> Bool {
        guard let id=session?.uid else { return false }
        do {
            let sent=try Bookmarks.snapshot(id)
            let packet=Packet(p_bookmarks:sent)
            status="Đang đồng bộ từ đã lưu…"
            let data:Data
            do {
                let token=try await accessToken()
                data=try await request("/rest/v1/rpc/merge_widget_bookmarks",body:packet,token:token)
            } catch Failure.http(401) {
                let token=try await accessToken(force:true)
                data=try await request("/rest/v1/rpc/merge_widget_bookmarks",body:packet,token:token)
            }
            guard session?.uid==id else { throw Failure.invalid }
            let remote=try JSONDecoder().decode([String:BookmarkRecord].self,from:data)
            try Bookmarks.accept(id,sent:sent,remote:remote)
            revision+=1
            status="Đã đồng bộ từ đã lưu"
            return true
        } catch Failure.http(404) {
            status="Máy chủ chưa cài migration widget. Từ đã lưu vẫn trên máy."
        } catch {
            status=signedIn ? "Chưa đồng bộ được. Dữ liệu vẫn lưu trên máy." : "Phiên hết hạn. Đăng nhập lại để đồng bộ."
        }
        return false
    }
    func signOut() async {
        guard !busy,let previous=session else { return }
        busy=true
        defer { busy=false }
        do {
            try clearLocal()
            again=false
            status="Đã đăng xuất · từ chưa đồng bộ giữ riêng cho tài khoản cũ"
            // Best-effort revoke the session remotely. Local credentials are
            // already removed even if offline; never clear the pending outbox.
            _=try? await request("/auth/v1/logout?scope=local",body:Empty(),token:previous.accessToken)
        } catch { status="Chưa xóa được phiên đăng nhập. Hãy mở khóa và thử lại." }
    }
}
