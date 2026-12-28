import * as React from 'react'

interface Props {
  options: string[]
  answer: number
  selected: number | null
  checked: boolean
  /** Locked while the model grades a previous answer. */
  locked?: boolean
  onSelect: (index: number) => void
}

function letter(index: number): string {
  return String.fromCharCode(65 + index)
}

/** One choice list; after checking it keeps the chosen and correct answers. */
export function ChoiceOptions({
  options,
  answer,
  selected,
  checked,
  locked = false,
  onSelect,
}: Props) {
  return (
    <div className="el-choice-options">
      {options.map((option, index) => {
        const chosen = selected === index
        const correct = checked && index === answer
        const wrong = checked && chosen && index !== answer
        return (
          <button
            key={index}
            type="button"
            className={`el-choice-option${chosen ? ' is-selected' : ''}${correct ? ' is-correct' : ''}${wrong ? ' is-wrong' : ''}`}
            aria-pressed={chosen}
            disabled={checked || locked}
            onClick={() => onSelect(index)}
          >
            <span className="el-choice-option__letter">{letter(index)}</span>
            <span className="el-choice-option__text">{option}</span>
            {wrong && <span className="el-choice-option__tag">你的选择</span>}
            {correct && <span className="el-choice-option__tag">正确答案</span>}
          </button>
        )
      })}
    </div>
  )
}
