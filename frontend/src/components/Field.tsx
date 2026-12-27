import { InputHTMLAttributes, ReactNode, SelectHTMLAttributes, TextareaHTMLAttributes } from 'react';

interface Common {
  id: string;
  label: string;
  hint?: string;
}

function Label({ id, label, required }: { id: string; label: string; required?: boolean }) {
  return (
    <label htmlFor={id} className="block text-sm text-gray-300 mb-1">
      {label} {required && <span className="text-red-400">(obligatoire)</span>}
    </label>
  );
}

/** Champ texte avec étiquette liée (RGAA 11.1) et aide reliée par aria-describedby (RGAA 11.10). */
export function TextField({ id, label, hint, ...props }: Common & InputHTMLAttributes<HTMLInputElement>) {
  return (
    <div>
      <Label id={id} label={label} required={props.required} />
      <input id={id} className="input-field" aria-describedby={hint ? `${id}-hint` : undefined} {...props} />
      {hint && <p id={`${id}-hint`} className="text-xs text-gray-400 mt-1">{hint}</p>}
    </div>
  );
}

export function TextAreaField({ id, label, hint, ...props }: Common & TextareaHTMLAttributes<HTMLTextAreaElement>) {
  return (
    <div>
      <Label id={id} label={label} required={props.required} />
      <textarea id={id} className="input-field" aria-describedby={hint ? `${id}-hint` : undefined} {...props} />
      {hint && <p id={`${id}-hint`} className="text-xs text-gray-400 mt-1">{hint}</p>}
    </div>
  );
}

export function SelectField({
  id, label, hint, children, ...props
}: Common & SelectHTMLAttributes<HTMLSelectElement> & { children: ReactNode }) {
  return (
    <div>
      <Label id={id} label={label} required={props.required} />
      <select id={id} className="input-field" {...props}>{children}</select>
      {hint && <p className="text-xs text-gray-400 mt-1">{hint}</p>}
    </div>
  );
}
