"use client";

import type { Preferences } from "@/lib/shared/contracts";
import {
  BUDGETS, countChars, FITS, GOALS, MAX_GOALS, MAX_NOTES, MAX_STYLES, OCCASIONS, SEASONS, STYLES, toggleChoice,
} from "@/lib/shared/labels";

interface ChoicesProps<T extends string> {
  name: string;
  legend: string;
  hint?: string;
  options: readonly (readonly [T, string])[];
  selected: T[];
  max?: number;
  onPick: (value: T) => void;
}

function Choices<T extends string>({ name, legend, hint, options, selected, max, onPick }: ChoicesProps<T>) {
  const full = max !== undefined && selected.length >= max;
  return (
    <fieldset className="choices">
      <legend>{legend}{hint && <span className="hint"> {hint}</span>}</legend>
      <div className="chips">
        {options.map(([value, label]) => {
          const checked = selected.includes(value);
          return (
            <label key={value} className="chip">
              <input
                type={max ? "checkbox" : "radio"}
                name={name}
                checked={checked}
                disabled={full && !checked && value !== "no_preference"}
                onChange={() => onPick(value)}
              />
              <span>{label}</span>
            </label>
          );
        })}
      </div>
    </fieldset>
  );
}

export function PreferencesForm({ value, onChange }: { value: Preferences; onChange: (value: Preferences) => void }) {
  const set = (patch: Partial<Preferences>) => onChange({ ...value, ...patch });
  const length = countChars(value.notes);
  const tooLong = length > MAX_NOTES;

  return (
    <section className="preferences" aria-labelledby="preferences-title">
      <h2 id="preferences-title">穿搭偏好</h2>
      <p className="hint">都可以跳過，不指定也能分析。</p>
      <Choices name="occasion" legend="場合" options={OCCASIONS} selected={[value.occasion]} onPick={(occasion) => set({ occasion })} />
      <Choices name="styles" legend="風格" hint={`最多 ${MAX_STYLES} 項`} max={MAX_STYLES} options={STYLES} selected={value.styles}
        onPick={(style) => set({ styles: toggleChoice(value.styles, style, MAX_STYLES) })} />
      <Choices name="fit" legend="版型" options={FITS} selected={[value.fit]} onPick={(fit) => set({ fit })} />
      <Choices name="season" legend="季節" options={SEASONS} selected={[value.season]} onPick={(season) => set({ season })} />
      <Choices name="budget" legend="新購總預算" options={BUDGETS} selected={[value.budget]} onPick={(budget) => set({ budget })} />
      <Choices name="goals" legend="想改善的地方" hint={`最多 ${MAX_GOALS} 項`} max={MAX_GOALS} options={GOALS} selected={value.goals}
        onPick={(goal) => set({ goals: toggleChoice(value.goals, goal, MAX_GOALS) })} />
      <div className="notes">
        <label htmlFor="notes">穿著限制或其他需求</label>
        <textarea
          id="notes"
          rows={3}
          value={value.notes}
          aria-invalid={tooLong}
          aria-describedby="notes-count"
          placeholder="例如：需要久站、不穿高跟鞋、公司有制服外套"
          onChange={(event) => set({ notes: event.target.value })}
        />
        <p id="notes-count" className={tooLong ? "error-text" : "hint"}>
          {length}／{MAX_NOTES} 字{tooLong && "，請縮短後再送出"}
        </p>
      </div>
    </section>
  );
}
