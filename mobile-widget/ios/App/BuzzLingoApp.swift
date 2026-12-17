import SwiftUI
import WidgetKit
import AVFoundation
import UIKit

@main
@MainActor
struct BuzzLingoApp: App {
    @StateObject private var cloud=AccountSync()
    var body: some Scene { WindowGroup { LearningView(cloud:cloud) } }
}

@MainActor
struct LearningView: View {
    @ObservedObject var cloud:AccountSync
    @State private var showSignIn=false
    @State private var confirmSignOut=false
    @State private var email=""
    @State private var password=""
    @State private var word = Catalog.current(.now)
    @State private var band = Catalog.band
    @State private var player: AVAudioPlayer?
    @State private var message = ""
    @State private var saved = false
    @State private var showCredits = false
    @State private var showSaved = false
    @State private var showExchange = false
    @State private var exchangeText = ""
    @State private var exchangeStatus = ""
    @Environment(\.scenePhase) var scenePhase
    var body: some View {
        NavigationStack {
            ScrollView {
                VStack(alignment:.leading,spacing:16) {
                    #if PERSONAL_EDITION
                    Text("Personal Edition").font(.footnote.weight(.semibold))
                    Text("Để chọn cấp HSK trên widget, nhấn giữ widget rồi chọn Sửa tiện ích. Cấp HSK trong ứng dụng được chọn riêng.").font(.footnote).foregroundStyle(.secondary)
                    #endif
                    Picker(Catalog.pickerTitle,selection:$band) {
                        ForEach(Catalog.bands,id:\.self) { value in Text(value == "all" ? "Tất cả HSK" : "HSK \(value)").tag(value) }
                    }.pickerStyle(.menu)
                    if let word {
                        HStack {
                            VStack(alignment:.leading) {
                                Text(word.hanzi).font(.system(size:48,weight:.bold))
                                Text(word.pinyin).font(.title2)
                                Text(word.vi).font(.headline)
                            }
                            Spacer()
                            if let mascot=Catalog.mascot(.now) { Image(uiImage:mascot).resizable().scaledToFit().frame(width:100) }
                        }
                        Divider()
                        Text(word.example).font(.title2)
                        Text(word.translation)
                        HStack {
                            Button("Nghe phát âm") { play(1) }.buttonStyle(.borderedProminent)
                            Button("Nghe chậm") { play(0.65) }.buttonStyle(.bordered)
                        }
                        Button(saved ? "★ Đã lưu từ" : "☆ Lưu từ") {
                            do { try Bookmarks.toggle(word.id); updateSaved(); cloud.requestSync() } catch { message="Không lưu được từ." }
                        }
                    } else { Text("Không đọc được kho từ.") }
                    Divider()
                    Text(cloud.status).font(.footnote).foregroundStyle(.secondary)
                    HStack {
                        Button(cloud.signedIn ? "Đăng xuất BUZZLINGO" : "Đăng nhập BUZZLINGO") {
                            if cloud.signedIn { confirmSignOut=true }
                            else { email="";password="";showSignIn=true }
                        }.disabled(cloud.busy)
                        if cloud.signedIn {
                            Button("Đồng bộ ngay") { cloud.requestSync() }.disabled(cloud.busy)
                        }
                    }
                    Button("Ôn từ đã lưu") { showSaved=true }
                    Button("Đồng bộ từ đã lưu") { exchangeText="";exchangeStatus="";showExchange=true }
                    Text(message).foregroundStyle(.secondary)
                    Text("Thêm widget từ màn hình chính iPhone. Bản ghi có sẵn offline; iOS quản lý lịch làm mới.").font(.footnote).foregroundStyle(.secondary)
                    Button("Nguồn dữ liệu HSK") { showCredits=true }
                }.padding()
            }.navigationTitle("BUZZLINGO")
        }
        .sheet(isPresented:$showCredits) {
            ScrollView { Text((Bundle.main.url(forResource:"HSK-CARDS-CREDITS",withExtension:"txt",subdirectory:"shared").flatMap { try? String(contentsOf:$0,encoding:.utf8) }) ?? "Không đọc được nguồn dữ liệu.").padding() }
        }
        .sheet(isPresented:$showSaved) {
            NavigationStack {
                List(Bookmarks.savedWords()) { item in
                    Button { player?.stop();word=item;updateSaved();showSaved=false } label: {
                        VStack(alignment:.leading) { Text(item.hanzi+" · "+item.pinyin).font(.headline);Text(item.vi).foregroundStyle(.secondary) }
                    }
                }.navigationTitle("Từ đã lưu")
                    .toolbar { Button("Đóng") { showSaved=false } }
            }
        }
        .sheet(isPresented:$showExchange) {
            NavigationStack {
                VStack(alignment:.leading,spacing:12) {
                    Text("Sao chép hoặc dán dữ liệu từ đã lưu giữa widget và web. Không chứa thông tin tài khoản.").font(.footnote)
                    TextEditor(text:$exchangeText).font(.system(.body,design:.monospaced)).border(.secondary)
                    HStack {
                        Button("Xuất dữ liệu") { do { exchangeText=try Bookmarks.exportText();exchangeStatus="Đã tạo dữ liệu." } catch { exchangeStatus="Không xuất được dữ liệu." } }
                        Button("Sao chép") { UIPasteboard.general.string=exchangeText }.disabled(exchangeText.isEmpty)
                    }
                    Button("Nhập và gộp") {
                        do { let count=try Bookmarks.importText(exchangeText);updateSaved();cloud.requestSync();exchangeStatus="Đã gộp "+String(count)+" trạng thái từ." }
                        catch { exchangeStatus="Dữ liệu không hợp lệ. Không có thay đổi." }
                    }.buttonStyle(.borderedProminent)
                    Text(exchangeStatus).foregroundStyle(.secondary)
                }.padding().navigationTitle("Đồng bộ từ đã lưu").toolbar { Button("Đóng") { showExchange=false } }
            }
        }
        .sheet(isPresented:$showSignIn,onDismiss:{password=""}) {
            NavigationStack {
                Form {
                    Section {
                        TextField("Email BUZZLINGO",text:$email).textContentType(.emailAddress).keyboardType(.emailAddress).textInputAutocapitalization(.never).autocorrectionDisabled()
                        SecureField("Mật khẩu",text:$password).textContentType(.password)
                        Button("Đăng nhập") {
                            let address=email,secret=password
                            password="";showSignIn=false
                            Task { await cloud.signIn(email:address,password:secret) }
                        }.disabled(email.trimmingCharacters(in:.whitespacesAndNewlines).isEmpty || password.isEmpty || cloud.busy)
                    } footer: {
                        Text("Dùng tài khoản web hiện có. Từ của khách được giữ riêng. Nếu muốn gộp, xuất dữ liệu khách trước khi đăng nhập rồi nhập vào tài khoản.")
                    }
                }.navigationTitle("Đăng nhập BUZZLINGO")
                    .toolbar { Button("Đóng") { password="";showSignIn=false } }
            }
        }
        .confirmationDialog("Đăng xuất BUZZLINGO?",isPresented:$confirmSignOut,titleVisibility:.visible) {
            Button("Đăng xuất",role:.destructive) { Task { await cloud.signOut() } }
            Button("Hủy",role:.cancel) {}
        } message: { Text("Từ chưa đồng bộ sẽ được giữ riêng cho tài khoản này.") }
        .onChange(of:cloud.revision) { _,_ in updateSaved() }
        .onChange(of:cloud.signedIn) { _,_ in
            updateSaved()
            // Close any guest/account exchange UI to avoid copying stale data into a new account.
            if showExchange { exchangeText="";exchangeStatus="";showExchange=false }
            if showSaved { showSaved=false }
        }
        .onAppear { updateSaved() }
        .task(id:scenePhase) {
            guard scenePhase == .active else { return }
            cloud.resume()
            while !Task.isCancelled {
                do { try await Task.sleep(for:.seconds(300)) } catch { break }
                if !Task.isCancelled { cloud.requestSync() }
            }
        }
        .onChange(of:band) { _, value in
            Catalog.settings.set(value,forKey:"band"); player?.stop()
            word=Catalog.current(.now,band:value); updateSaved()
            #if !PERSONAL_EDITION
            WidgetCenter.shared.reloadAllTimelines()
            #endif
        }
        .onChange(of:scenePhase) { _, phase in
            if phase == .background { player?.stop() }
        }
        .onOpenURL { url in
            guard url.scheme == Catalog.urlScheme, url.host == "word" else { return }
            let parts=url.pathComponents.filter { $0 != "/" }
            guard parts.count == 2 else { return }
            word=Catalog.words.first { $0.id == parts[0] } ?? Catalog.current(.now)
            updateSaved()
            if parts[1] == "listen" { play(1) }
            if parts[1] == "slow" { play(0.65) }
        }
    }
    private func updateSaved() { saved=word.map { Bookmarks.saved($0.id) } ?? false }
    private func play(_ rate:Float) {
        player?.stop()
        guard let word,let url=Bundle.main.url(forResource:word.audio,withExtension:"mp3",subdirectory:"audio") else { message="Không tìm thấy bản ghi.";return }
        do {
            try AVAudioSession.sharedInstance().setCategory(.playback)
            try AVAudioSession.sharedInstance().setActive(true)
            let audio=try AVAudioPlayer(contentsOf:url);audio.enableRate=true;audio.rate=rate
            player=audio
            message=audio.play() ? "" : "Không phát được bản ghi."
        } catch { message="Không phát được bản ghi offline." }
    }
}
