import Foundation
import UIKit

struct Word: Codable, Identifiable {
    let id, band, hanzi, pinyin, vi, example, translation, audio: String
}

enum Catalog {
    #if PERSONAL_EDITION
    static let pickerTitle = "Cấp HSK trong ứng dụng"
    static let urlScheme = "buzzlingo-personal"
    static var settings: UserDefaults { .standard }
    #else
    static let pickerTitle = "Cấp HSK trên widget"
    static let urlScheme = "buzzlingo-widget"
    static let suite = "group.com.buzzlingo.widget"
    static var settings: UserDefaults { UserDefaults(suiteName: suite) ?? .standard }
    #endif
    static let bands = ["all", "1", "2", "3", "4", "5", "6", "7-9"]
    static var band: String { settings.string(forKey: "band") ?? "all" }
    static let words: [Word] = {
        guard let url = Bundle.main.url(forResource: "catalog", withExtension: "json", subdirectory: "shared"),
              let data = try? Data(contentsOf: url),
              let result = try? JSONDecoder().decode([Word].self, from: data),
              result.count == 11092 else { return [] }
        return result
    }()
    static func hour(_ date: Date) -> Int { Int(floor(date.timeIntervalSince1970 / 3600)) }
    static func current(_ date: Date, band: String = Catalog.band) -> Word? {
        let pool = band == "all" ? words : words.filter { $0.band == band }
        guard !pool.isEmpty else { return nil }
        let i = hour(date) % pool.count
        return pool[(i + pool.count) % pool.count]
    }
    static func mascot(_ date: Date) -> UIImage? {
        let name = hour(date).isMultiple(of: 2) ? "bap" : "blu"
        guard let url = Bundle.main.url(forResource: name, withExtension: "png", subdirectory: "shared") else { return nil }
        return UIImage(contentsOfFile: url.path)
    }
    static func link(_ word: Word?, _ action: String = "open") -> URL {
        URL(string: "\(urlScheme)://word/\(word?.id ?? "current")/\(action)")!
    }
}
