import type { DesignBlock } from '@penny/shared';
import { Plus, Trash2 } from 'lucide-react';
import { Button, Field, Input, Textarea } from '@/components/ui';

type Props<T extends DesignBlock = DesignBlock> = { block: T; onChange: (b: T) => void };

/** Форма налаштувань вибраного блоку. */
export function BlockSettings({ block, onChange }: Props) {
  // Хелпер для оновлення props зі збереженням типу блоку
  const set = (patch: Record<string, unknown>) => onChange({ ...block, props: { ...block.props, ...patch } } as DesignBlock);
  const p = block.props as Record<string, unknown>;

  return (
    <div className="space-y-3">
      {'heading' in p || ['text', 'gallery', 'video', 'about', 'links', 'tiers', 'posts', 'specs'].includes(block.type) ? (
        <Field label="Заголовок">
          <Input value={(p.heading as string) ?? ''} onChange={(e) => set({ heading: e.target.value })} maxLength={80} />
        </Field>
      ) : null}

      {block.type === 'hero' && (
        <>
          <Field label="Назва" hint="Порожньо — ваше ім'я">
            <Input value={block.props.title ?? ''} onChange={(e) => set({ title: e.target.value })} maxLength={120} />
          </Field>
          <Field label="Підзаголовок">
            <Input value={block.props.subtitle ?? ''} onChange={(e) => set({ subtitle: e.target.value })} maxLength={240} />
          </Field>
          <Field label="URL обкладинки" hint="Порожньо — обкладинка з профілю">
            <Input value={block.props.coverUrl ?? ''} onChange={(e) => set({ coverUrl: e.target.value || null })} placeholder="https://…" />
          </Field>
          <Field label="Вирівнювання">
            <Select value={block.props.align} onChange={(v) => set({ align: v })} options={{ center: 'По центру', left: 'Ліворуч' }} />
          </Field>
          <label className="flex items-center gap-2 text-sm">
            <input type="checkbox" checked={block.props.showAvatar} onChange={(e) => set({ showAvatar: e.target.checked })} /> Показувати аватар
          </label>
        </>
      )}

      {block.type === 'text' && (
        <Field label="Текст">
          <Textarea rows={6} value={block.props.body} onChange={(e) => set({ body: e.target.value })} maxLength={5000} />
        </Field>
      )}

      {block.type === 'links' && (
        <Field label="Вигляд" hint="Самі посилання редагуються в налаштуваннях профілю">
          <Select value={block.props.style} onChange={(v) => set({ style: v })} options={{ buttons: 'Кнопки', list: 'Список' }} />
        </Field>
      )}

      {block.type === 'posts' && (
        <Field label="Кількість публікацій">
          <Input type="number" min={1} max={50} value={block.props.limit} onChange={(e) => set({ limit: Math.max(1, Math.min(50, Number(e.target.value))) })} />
        </Field>
      )}

      {block.type === 'video' && (
        <Field label="Посилання на відео" hint="YouTube або пряме посилання на файл">
          <Input value={block.props.url} onChange={(e) => set({ url: e.target.value })} />
        </Field>
      )}

      {block.type === 'divider' && (
        <Field label="Стиль">
          <Select value={block.props.style} onChange={(v) => set({ style: v })} options={{ line: 'Лінія', space: 'Відступ', stripes: 'Смуги' }} />
        </Field>
      )}

      {block.type === 'specs' && (
        <ListEditor
          items={block.props.items}
          onChange={(items) => set({ items })}
          empty={{ label: 'Параметр', value: 'Значення' }}
          fields={[
            ['label', 'Назва'],
            ['value', 'Значення'],
          ]}
        />
      )}

      {block.type === 'gallery' && (
        <>
          <Field label="Колонок">
            <Select value={String(block.props.columns)} onChange={(v) => set({ columns: Number(v) })} options={{ 1: '1', 2: '2', 3: '3', 4: '4' }} />
          </Field>
          <ListEditor
            items={block.props.images}
            onChange={(images) => set({ images })}
            empty={{ url: 'https://picsum.photos/600', caption: '' }}
            fields={[
              ['url', 'URL зображення'],
              ['caption', 'Підпис'],
            ]}
          />
        </>
      )}
    </div>
  );
}

function Select({ value, onChange, options }: { value: string; onChange: (v: string) => void; options: Record<string, string> }) {
  return (
    <select value={value} onChange={(e) => onChange(e.target.value)} className="h-10 w-full rounded-lg border border-slate-300 bg-white px-2 text-sm">
      {Object.entries(options).map(([k, v]) => (
        <option key={k} value={k}>{v}</option>
      ))}
    </select>
  );
}

function ListEditor<T extends Record<string, string | undefined>>({
  items,
  onChange,
  empty,
  fields,
}: {
  items: T[];
  onChange: (items: T[]) => void;
  empty: T;
  fields: [keyof T & string, string][];
}) {
  return (
    <div className="space-y-2">
      {items.map((item, i) => (
        <div key={i} className="flex gap-1">
          {fields.map(([k, label]) => (
            <Input
              key={k}
              placeholder={label}
              value={item[k] ?? ''}
              onChange={(e) => onChange(items.map((x, j) => (j === i ? { ...x, [k]: e.target.value } : x)))}
            />
          ))}
          <button className="shrink-0 rounded p-2 text-slate-400 hover:text-red-600" onClick={() => onChange(items.filter((_, j) => j !== i))}>
            <Trash2 className="size-4" />
          </button>
        </div>
      ))}
      <Button type="button" variant="outline" size="sm" onClick={() => onChange([...items, { ...empty }])}>
        <Plus className="size-4" /> Додати
      </Button>
    </div>
  );
}
