import SwiftUI
import WidgetKit
#if PERSONAL_EDITION
import AppIntents
#endif

struct HourEntry: TimelineEntry {
    let date: Date
    let word: Word?
}

private func hourlyTimeline(band: String, now: Date = .now) -> Timeline<HourEntry> {
    let boundary = Date(timeIntervalSince1970: Double(Catalog.hour(now)+1)*3600)
    let dates = [now] + (0..<24).map { boundary.addingTimeInterval(Double($0)*3600) }
    let entries = dates.map { HourEntry(date: $0, word: Catalog.current($0, band: band)) }
    return Timeline(entries: entries, policy: .after(boundary.addingTimeInterval(24*3600)))
}

#if PERSONAL_EDITION
enum PersonalHSKBand: String, AppEnum {
    case all, hsk1 = "1", hsk2 = "2", hsk3 = "3", hsk4 = "4", hsk5 = "5", hsk6 = "6", hsk79 = "7-9"
    static var typeDisplayRepresentation: TypeDisplayRepresentation = "Cấp HSK"
    static var caseDisplayRepresentations: [Self: DisplayRepresentation] = [
        .all: "Tất cả HSK", .hsk1: "HSK 1", .hsk2: "HSK 2", .hsk3: "HSK 3",
        .hsk4: "HSK 4", .hsk5: "HSK 5", .hsk6: "HSK 6", .hsk79: "HSK 7–9"
    ]
}

struct PersonalWidgetIntent: WidgetConfigurationIntent {
    static var title: LocalizedStringResource = "Cấp HSK"
    static var description = IntentDescription("Chọn cấp HSK riêng cho widget này.")
    @Parameter(title: "Cấp HSK", default: .all)
    var band: PersonalHSKBand
}

struct PersonalHourProvider: AppIntentTimelineProvider {
    func placeholder(in context: Context) -> HourEntry { HourEntry(date: .now, word: Catalog.words.first) }
    func snapshot(for configuration: PersonalWidgetIntent, in context: Context) async -> HourEntry {
        HourEntry(date: .now, word: Catalog.current(.now, band: configuration.band.rawValue))
    }
    func timeline(for configuration: PersonalWidgetIntent, in context: Context) async -> Timeline<HourEntry> {
        hourlyTimeline(band: configuration.band.rawValue)
    }
}
#else
struct HourProvider: TimelineProvider {
    func placeholder(in context: Context) -> HourEntry { HourEntry(date: .now, word: Catalog.words.first) }
    func getSnapshot(in context: Context, completion: @escaping (HourEntry) -> Void) {
        completion(HourEntry(date: .now, word: Catalog.current(.now)))
    }
    func getTimeline(in context: Context, completion: @escaping (Timeline<HourEntry>) -> Void) {
        completion(hourlyTimeline(band: Catalog.band))
    }
}
#endif

struct GlassBackground: View {
    @Environment(\.colorScheme) var scheme
    var body: some View {
        RoundedRectangle(cornerRadius: 26)
            .fill(LinearGradient(colors: scheme == .dark ? [Color(red:0.09,green:0.16,blue:0.27),Color(red:0.20,green:0.27,blue:0.39)] : [Color.white.opacity(0.94),Color(red:0.82,green:0.91,blue:1).opacity(0.74)], startPoint:.topLeading,endPoint:.bottomTrailing))
            .overlay(RoundedRectangle(cornerRadius:26).strokeBorder(.white.opacity(scheme == .dark ? 0.28 : 0.88),lineWidth:1.2))
    }
}
struct HourlyView: View {
    let entry: HourEntry
    @Environment(\.widgetFamily) var family
    var small: Bool { family == .systemSmall }
    var large: Bool { family == .systemLarge }
    var body: some View {
        VStack(alignment:.leading,spacing:small ? 3 : 8) {
            if let word = entry.word {
                Text("BUZZLINGO · HSK \(word.band)").font(.system(size:small ? 9 : 11,weight:.semibold)).foregroundStyle(.secondary).lineLimit(1)
                HStack(alignment:.center,spacing:4) {
                    VStack(alignment:.leading,spacing:3) {
                        Text(word.hanzi).font(.system(size:small ? 31 : 40,weight:.bold)).lineLimit(1).minimumScaleFactor(0.5)
                        Text(word.pinyin).font(.system(size:small ? 12 : 15)).lineLimit(1).minimumScaleFactor(0.7)
                        Text(word.vi).font(.system(size:small ? 12 : 16,weight:.semibold)).lineLimit(2)
                        if !small && !large { Text(word.example).font(.caption).lineLimit(1) }
                    }.frame(maxWidth:.infinity,alignment:.leading)
                    if let image=Catalog.mascot(entry.date) {
                        Image(uiImage:image).resizable().scaledToFit().frame(maxWidth:small ? 52 : (large ? 112 : 80)).accessibilityLabel("Bắp hoặc Blu")
                    }
                }
                if large {
                    Divider()
                    Text(word.example).font(.title3).lineLimit(3)
                    Text(word.translation).font(.subheadline).foregroundStyle(.secondary).lineLimit(3)
                    Spacer(minLength:0)
                }
                if small {
                    Label("Nghe",systemImage:"speaker.wave.2").font(.caption2).foregroundStyle(.secondary)
                } else {
                    HStack {
                        Link(destination:Catalog.link(word,"listen")) { Label("Nghe",systemImage:"speaker.wave.2") }
                        Spacer()
                        Link(destination:Catalog.link(word,"slow")) { Label("Chậm",systemImage:"tortoise") }
                    }.font(.caption.weight(.semibold))
                }
            } else {
                Text("BUZZLINGO").font(.headline)
                Text("Mở ứng dụng để tải lại từ.").font(.caption)
            }
        }
        .frame(maxWidth:.infinity,maxHeight:.infinity,alignment:.topLeading)
        .containerBackground(for:.widget) { GlassBackground() }
        .widgetURL(Catalog.link(entry.word,small ? "listen" : "open"))
    }
}

@main
struct HourlyWidget: Widget {
    var body: some WidgetConfiguration {
        #if PERSONAL_EDITION
        AppIntentConfiguration(kind:"BuzzLingoPersonalHourly", intent:PersonalWidgetIntent.self, provider:PersonalHourProvider()) { HourlyView(entry:$0) }
            .configurationDisplayName("Bắp & Blu · Personal")
            .description("Học từ HSK mỗi giờ; chọn cấp độ riêng cho widget.")
            .supportedFamilies([.systemSmall,.systemMedium,.systemLarge])
        #else
        StaticConfiguration(kind:"BuzzLingoHourly",provider:HourProvider()) { HourlyView(entry:$0) }
            .configurationDisplayName("Bắp & Blu · Mỗi giờ một từ")
            .description("Học từ HSK mới cùng Bắp & Blu.")
            .supportedFamilies([.systemSmall,.systemMedium,.systemLarge])
        #endif
    }
}
