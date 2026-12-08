import SwiftUI

struct NotebookTerm {
    let term: String
    let back: String
}

/// Typeset notebook answer where Linnea's **bold** terms become tappable
/// marker highlights. Tapping a term asks the screen to make a card from it
/// and the sentence it appeared in.
struct MarkdownNote: View {
    private let markdown: String
    private let terms: [NotebookTerm]
    private let savedTerms: Set<String>
    private let onTerm: (String, String) -> Void

    init(
        _ content: String,
        savedTerms: Set<String> = [],
        onTerm: @escaping (String, String) -> Void = { _, _ in }
    ) {
        let processed = Self.process(content)
        self.markdown = processed.0
        self.terms = processed.1
        self.savedTerms = savedTerms
        self.onTerm = onTerm
    }

    var body: some View {
        Text(attributed)
            .font(.system(size: 16, design: .serif))
            .foregroundStyle(Color(hex: 0x24211C))
            .lineSpacing(5)
            .fixedSize(horizontal: false, vertical: true)
            .environment(\.openURL, OpenURLAction { url in
                guard url.scheme == "bonacard-term",
                      let index = Int(url.host ?? ""),
                      terms.indices.contains(index)
                else {
                    return .systemAction
                }
                onTerm(terms[index].term, terms[index].back)
                return .handled
            })
    }

    private var attributed: AttributedString {
        guard var attributed = try? AttributedString(
            markdown: markdown,
            options: .init(interpretedSyntax: .inlineOnlyPreservingWhitespace)
        ) else {
            return AttributedString(markdown)
        }

        let links: [(Range<AttributedString.Index>, String)] = attributed.runs.compactMap { run in
            guard let link = run.link,
                  link.scheme == "bonacard-term",
                  let index = Int(link.host ?? ""),
                  terms.indices.contains(index)
            else { return nil }
            return (run.range, terms[index].term)
        }

        for (range, term) in links {
            if savedTerms.contains(term) {
                attributed[range].foregroundColor = Theme.green
            } else {
                attributed[range].foregroundColor = Theme.tintFill
                attributed[range].backgroundColor = Theme.tint.opacity(0.16)
            }
        }
        return attributed
    }

    // MARK: - Markdown → links

    private static func process(_ content: String) -> (String, [NotebookTerm]) {
        var terms: [NotebookTerm] = []

        func linkify(_ block: String) -> String {
            guard let regex = try? NSRegularExpression(pattern: "\\*\\*(.+?)\\*\\*") else {
                return block
            }
            let back = block.replacingOccurrences(of: "**", with: "")
            let source = block as NSString
            let matches = regex.matches(in: block, range: NSRange(location: 0, length: source.length))
            var result = block

            for match in matches.reversed() {
                let term = source.substring(with: match.range(at: 1))
                let index = terms.count
                terms.append(NotebookTerm(term: term, back: back))
                guard let range = Range(match.range, in: result) else { continue }
                result.replaceSubrange(range, with: "[\(term)](bonacard-term://\(index))")
            }
            return result
        }

        var output: [String] = []
        var paragraph: [String] = []

        func flushParagraph() {
            guard !paragraph.isEmpty else { return }
            output.append(linkify(paragraph.joined(separator: " ")))
            paragraph.removeAll()
        }

        for line in content.components(separatedBy: .newlines) {
            let trimmed = line.trimmingCharacters(in: .whitespaces)
            if trimmed.isEmpty {
                flushParagraph()
                output.append("")
            } else if trimmed.hasPrefix("- ") || trimmed.hasPrefix("* ") {
                flushParagraph()
                output.append("• " + linkify(String(trimmed.dropFirst(2))))
            } else {
                paragraph.append(trimmed)
            }
        }
        flushParagraph()

        return (output.joined(separator: "\n"), terms)
    }
}

enum LinneaMarkdown {
    /// Markdown for the dark answer cards: lists become real bullets and
    /// inline emphasis is preserved.
    static func display(_ content: String) -> String {
        content.replacingOccurrences(
            of: "(?m)^\\s*[-*]\\s+",
            with: "• ",
            options: .regularExpression
        )
    }

    static func attributed(_ content: String) -> AttributedString {
        (try? AttributedString(
            markdown: display(content),
            options: .init(interpretedSyntax: .inlineOnlyPreservingWhitespace)
        )) ?? AttributedString(content)
    }
}
