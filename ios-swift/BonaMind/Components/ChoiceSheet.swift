import SwiftUI

struct ChoiceOption<Value: Hashable>: Identifiable {
    let value: Value
    let label: String
    var detail: String?

    var id: Value { value }
}

/// A native half-sheet picker with a checkmark on the current value.
struct ChoiceSheet<Value: Hashable>: View {
    let title: String
    let options: [ChoiceOption<Value>]
    @Binding var selection: Value
    var footer: String?
    var onChange: ((Value) -> Void)?

    @Environment(\.dismiss) private var dismiss

    var body: some View {
        NavigationStack {
            ScrollView {
                VStack(alignment: .leading, spacing: 12) {
                    GroupCard {
                        ForEach(Array(options.enumerated()), id: \.element.id) { index, option in
                            BonaRow(
                                title: option.label,
                                subtitle: option.detail,
                                showsSeparator: index < options.count - 1,
                                action: {
                                    Haptics.selection()
                                    selection = option.value
                                    onChange?(option.value)
                                },
                                trailing: {
                                    if option.value == selection {
                                        Image(systemName: "checkmark")
                                            .font(.system(size: 15, weight: .semibold))
                                            .foregroundStyle(Theme.tint)
                                            .accessibilityLabel("Selected")
                                    }
                                }
                            )
                        }
                    }
                    .padding(.horizontal, 16)
                    .padding(.top, 8)

                    if let footer {
                        Text(footer)
                            .font(.system(size: 13))
                            .foregroundStyle(Theme.secondaryLabel)
                            .padding(.horizontal, 20)
                    }
                }
                .padding(.bottom, 24)
            }
            .scrollContentBackground(.hidden)
            .background(Theme.background)
            .navigationTitle(title)
            .navigationBarTitleDisplayMode(.inline)
            .toolbar {
                ToolbarItem(placement: .confirmationAction) {
                    Button("Done") { dismiss() }
                        .fontWeight(.semibold)
                }
            }
        }
        .presentationDetents([.medium, .large])
        .presentationDragIndicator(.visible)
        .presentationBackground(Theme.background)
    }
}
