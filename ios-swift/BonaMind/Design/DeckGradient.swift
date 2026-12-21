import SwiftUI

/// A stable, pleasant gradient per deck, chosen from its id with the same
/// hash and palette as `deckGradient()` in IOSPrimitives.tsx.
enum DeckGradient {
    private static let palettes: [[Color]] = [
        [Color(hex: 0x8B5CF6), Color(hex: 0x6366F1)],
        [Color(hex: 0xF472B6), Color(hex: 0xDB2777)],
        [Color(hex: 0x22D3EE), Color(hex: 0x0EA5E9)],
        [Color(hex: 0x34D399), Color(hex: 0x059669)],
        [Color(hex: 0xFBBF24), Color(hex: 0xF97316)],
        [Color(hex: 0xA78BFA), Color(hex: 0xEC4899)],
        [Color(hex: 0x60A5FA), Color(hex: 0x7C3AED)],
    ]

    static func colors(for id: String) -> [Color] {
        var hash: UInt32 = 0
        for byte in id.utf8 {
            hash = hash &* 31 &+ UInt32(byte)
        }
        return palettes[Int(hash % UInt32(palettes.count))]
    }

    static func gradient(for id: String) -> LinearGradient {
        LinearGradient(colors: colors(for: id), startPoint: .topLeading, endPoint: .bottomTrailing)
    }
}
