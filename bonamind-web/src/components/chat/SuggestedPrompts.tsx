import type { Message } from '../../hooks/useAIChat';
import { followUpsFor } from '../../lib/followUps';
import { ArrowRight } from '@/components/icons';

interface Props {
  messages: Message[];
  onSelect: (prompt: string) => void;
}

/** Buttons for what to say next, written by Prof. Linnea for this conversation. */
export default function SuggestedPrompts({ messages, onSelect }: Props) {
  return (
    <div className="flex gap-2 overflow-x-auto scrollbar-none px-4 py-2 md:flex-wrap md:overflow-visible">
      {followUpsFor(messages).map((text) => (
        <button
          key={text}
          type="button"
          onClick={() => onSelect(text)}
          className="group relative flex-none flex items-center gap-1.5 text-xs text-[#A8A8C0] bg-[#15151D] border border-[#2A2A3A] rounded-full px-3 py-1.5 hover:border-[#7C3AED]/50 hover:text-[#F0EFFE] hover:bg-[#1A1A24] cursor-pointer whitespace-nowrap transition-all duration-150 hover:shadow-[inset_0_0_18px_rgba(124,58,237,0.18)] hover:-translate-y-[1px]"
        >
          <ArrowRight
            size={11}
            className="opacity-60 group-hover:opacity-100 group-hover:text-[#A78BFA] transition-all"
          />
          <span>{text}</span>
        </button>
      ))}
    </div>
  );
}
