import SwiftUI
import WidgetKit
import AVFoundation

@main
struct BuzzLingoApp: App {
    var body: some Scene { WindowGroup { LearningView() } }
}

struct LearningView: View {
    @State private var word = Catalog.current(.now)
    @State private var band = Catalog.band
    @State private var player: AVAudioPlayer?
    @State private var message = ""
    @State private var saved = false
    @State private var showCredits = false
    @Environment(\.scenePhase) var scenePhase
    var body: some View {
        NavigationStack {
            ScrollView {
                VStack(alignment:.leading,spacing:16) {
                    Picker("Cấp HSK trên widget",selection:$band) {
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
                            saved.toggle(); Catalog.settings.set(saved,forKey:"saved."+word.id)
                        }
                    } else { Text("Không đọc được kho từ.") }
                    Text(message).foregroundStyle(.secondary)
                    Text("Thêm widget từ màn hình chính iPhone. Bản ghi có sẵn offline; iOS quản lý lịch làm mới.").font(.footnote).foregroundStyle(.secondary)
                    Button("Nguồn dữ liệu HSK") { showCredits=true }
                }.padding()
            }.navigationTitle("BUZZLINGO")
        }
        .sheet(isPresented:$showCredits) {
            ScrollView { Text((Bundle.main.url(forResource:"HSK-CARDS-CREDITS",withExtension:"txt",subdirectory:"shared").flatMap { try? String(contentsOf:$0,encoding:.utf8) }) ?? "Không đọc được nguồn dữ liệu.").padding() }
        }
        .onAppear { updateSaved() }
        .onChange(of:band) { _, value in
            Catalog.settings.set(value,forKey:"band"); player?.stop()
            word=Catalog.current(.now,band:value); updateSaved()
            WidgetCenter.shared.reloadAllTimelines()
        }
        .onChange(of:scenePhase) { _, phase in
            if phase == .background { player?.stop() }
        }
        .onOpenURL { url in
            guard url.scheme == "buzzlingo-widget", url.host == "word" else { return }
            let parts=url.pathComponents.filter { $0 != "/" }
            guard parts.count == 2 else { return }
            word=Catalog.words.first { $0.id == parts[0] } ?? Catalog.current(.now)
            updateSaved()
            if parts[1] == "listen" { play(1) }
            if parts[1] == "slow" { play(0.65) }
        }
    }
    private func updateSaved() { saved=word.map { Catalog.settings.bool(forKey:"saved."+$0.id) } ?? false }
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
