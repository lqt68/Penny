import { DndContext, KeyboardSensor, PointerSensor, closestCenter, useSensor, useSensors, type DragEndEvent } from '@dnd-kit/core';
import { SortableContext, arrayMove, sortableKeyboardCoordinates, useSortable, verticalListSortingStrategy } from '@dnd-kit/sortable';
import { CSS } from '@dnd-kit/utilities';
import {
  BLOCK_LABELS,
  DESIGN_FORMAT,
  DESIGN_TEMPLATES,
  DESIGN_VERSION,
  createBlock,
  designExportSchema,
  profileDesignSchema,
  type CreatorProfileDto,
  type DesignBlock,
  type DesignBlockType,
  type DesignExport,
  type DesignTheme,
  type ProfileDesign,
} from '@penny/shared';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Download, Eye, EyeOff, GripVertical, Monitor, Plus, Save, Smartphone, Trash2, Upload } from 'lucide-react';
import { useEffect, useRef, useState } from 'react';
import { useBlocker } from 'react-router';
import { toast } from 'sonner';
import { Button, Card, ConfirmModal, Field, Modal, PageLoader } from '@/components/ui';
import { api, errorMessage } from '@/lib/api';
import { useAuth } from '@/lib/auth';
import { cn } from '@/lib/utils';
import { BlockSettings } from './BlockSettings';
import { DesignRenderer } from './DesignRenderer';
import { FONT_LABELS, RADIUS_LABELS } from './theme';

/** Стабільний запис дизайну: порядок ключів після відповіді сервера інший, тому порівнюємо після нормалізації схемою. */
const canonical = (d: ProfileDesign) => JSON.stringify(profileDesignSchema.safeParse(d).data ?? d);

/**
 * Редактор дизайну профілю (вимога 17):
 * шаблони → тема (кольори, шрифт, радіус) → блоки (додати / сортувати перетягуванням / приховати / налаштувати)
 * → збереження та експорт у власний формат .penny.json.
 */
export function DesignEditor() {
  const { user } = useAuth();
  const qc = useQueryClient();
  const saved = useQuery({ queryKey: ['design', 'me'], queryFn: () => api.get<ProfileDesign>('/designs/me') });
  const profile = useQuery({
    queryKey: ['creator', user?.username],
    queryFn: () => api.get<CreatorProfileDto>(`/creators/${user!.username}`),
    enabled: !!user,
  });

  const [design, setDesign] = useState<ProfileDesign | null>(null);
  const [selected, setSelected] = useState<string | null>(null);
  const [tab, setTab] = useState<'templates' | 'theme' | 'blocks'>('blocks');
  const [device, setDevice] = useState<'desktop' | 'mobile'>('desktop');
  const [addOpen, setAddOpen] = useState(false);
  const fileInput = useRef<HTMLInputElement>(null);
  const dirty = !!design && !!saved.data && canonical(design) !== canonical(saved.data);
  // Попередження про незбережені зміни: перехід усередині сайту та закриття або оновлення вкладки
  const blocker = useBlocker(({ currentLocation, nextLocation }) => dirty && currentLocation.pathname !== nextLocation.pathname);

  useEffect(() => {
    if (!dirty) return;
    const warn = (e: BeforeUnloadEvent) => e.preventDefault();
    window.addEventListener('beforeunload', warn);
    return () => window.removeEventListener('beforeunload', warn);
  }, [dirty]);

  useEffect(() => {
    if (saved.data && !design) setDesign(saved.data);
  }, [saved.data, design]);

  const save = useMutation({
    mutationFn: (d: ProfileDesign) => api.put<ProfileDesign>('/designs/me', d),
    onSuccess: (d) => {
      qc.setQueryData(['design', 'me'], d);
      qc.invalidateQueries({ queryKey: ['creator'] });
      toast.success('Дизайн збережено');
    },
    onError: (e) => toast.error(errorMessage(e)),
  });

  const sensors = useSensors(useSensor(PointerSensor, { activationConstraint: { distance: 4 } }), useSensor(KeyboardSensor, { coordinateGetter: sortableKeyboardCoordinates }));

  if (!design || !profile.data) return <PageLoader />;

  const update = (patch: Partial<ProfileDesign>) => setDesign({ ...design, ...patch });
  const setTheme = (patch: Partial<DesignTheme>) => update({ theme: { ...design.theme, ...patch } });
  const setBlock = (b: DesignBlock) => update({ blocks: design.blocks.map((x) => (x.id === b.id ? b : x)) });
  const selectedBlock = design.blocks.find((b) => b.id === selected);

  function onDragEnd(e: DragEndEvent) {
    if (!e.over || e.active.id === e.over.id) return;
    const from = design!.blocks.findIndex((b) => b.id === e.active.id);
    const to = design!.blocks.findIndex((b) => b.id === e.over!.id);
    update({ blocks: arrayMove(design!.blocks, from, to) });
  }

  function exportFile() {
    const data: DesignExport = { format: DESIGN_FORMAT, version: DESIGN_VERSION, exportedAt: new Date().toISOString(), name: user!.username, design: design! };
    const blob = new Blob([JSON.stringify(data, null, 2)], { type: 'application/json' });
    const a = document.createElement('a');
    a.href = URL.createObjectURL(blob);
    a.download = `penny-design-${user!.username}.penny.json`;
    a.click();
    URL.revokeObjectURL(a.href);
    toast.success('Дизайн експортовано у формат .penny.json');
  }

  async function importFile(file: File) {
    try {
      const text = await file.text();
      let json: unknown;
      try {
        json = JSON.parse(text);
      } catch {
        throw new Error('Файл пошкоджений: його не вдалося прочитати як дизайн Penny');
      }
      const parsed = designExportSchema.safeParse(json);
      if (!parsed.success) throw new Error('Файл не є дизайном Penny або має непідтримувану версію');
      setDesign(parsed.data.design);
      toast.success('Дизайн імпортовано. Не забудьте зберегти.');
    } catch (e) {
      toast.error(errorMessage(e));
    }
  }

  function trySave() {
    const result = profileDesignSchema.safeParse(design);
    if (!result.success) return toast.error(result.error.issues[0]?.message ?? 'Дизайн містить помилки');
    save.mutate(result.data);
  }

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center gap-2">
        <h1 className="mr-auto text-2xl font-bold">Дизайн сторінки</h1>
        <div className="flex rounded-lg border border-slate-200 bg-white p-0.5">
          <button className={cn('rounded-md p-1.5', device === 'desktop' && 'bg-slate-100')} onClick={() => setDevice('desktop')} title="Десктоп"><Monitor className="size-4" /></button>
          <button className={cn('rounded-md p-1.5', device === 'mobile' && 'bg-slate-100')} onClick={() => setDevice('mobile')} title="Мобільний"><Smartphone className="size-4" /></button>
        </div>
        <Button variant="outline" size="sm" onClick={() => fileInput.current?.click()}><Upload className="size-4" /> Імпорт</Button>
        <input ref={fileInput} type="file" accept=".json,application/json" hidden onChange={(e) => {
          if (e.target.files?.[0]) importFile(e.target.files[0]);
          e.target.value = ''; // щоб той самий файл можна було імпортувати ще раз
        }} />
        <Button variant="outline" size="sm" onClick={exportFile}><Download className="size-4" /> Експорт .penny.json</Button>
        <Button size="sm" onClick={trySave} loading={save.isPending} disabled={!dirty}><Save className="size-4" /> Зберегти</Button>
      </div>

      <div className="grid gap-4 lg:grid-cols-[320px_1fr]">
        <Card className="h-fit space-y-4 p-4! lg:sticky lg:top-20">
          <div className="flex gap-1 rounded-lg bg-slate-100 p-1 text-sm">
            {(['blocks', 'theme', 'templates'] as const).map((t) => (
              <button key={t} onClick={() => setTab(t)} className={cn('flex-1 rounded-md py-1.5 font-medium', tab === t && 'bg-white shadow-sm')}>
                {{ blocks: 'Блоки', theme: 'Тема', templates: 'Шаблони' }[t]}
              </button>
            ))}
          </div>

          {tab === 'templates' && (
            <div className="space-y-2">
              {DESIGN_TEMPLATES.map((t) => (
                <button
                  key={t.id}
                  onClick={() => {
                    setDesign(structuredClone(t.design));
                    setSelected(null);
                    toast.info(`Застосовано шаблон «${t.name}»`);
                  }}
                  className={cn('flex w-full items-center gap-3 rounded-lg border p-2 text-left hover:bg-slate-50', design.templateId === t.id && 'border-brand-500')}
                >
                  <div className="flex size-12 shrink-0 overflow-hidden rounded-md border">
                    {(['background', 'surface', 'accent'] as const).map((k) => (
                      <span key={k} className="flex-1" style={{ background: t.design.theme.colors[k] }} />
                    ))}
                  </div>
                  <div>
                    <p className="text-sm font-medium">{t.name}</p>
                    <p className="text-xs text-slate-500">{t.description}</p>
                  </div>
                </button>
              ))}
            </div>
          )}

          {tab === 'theme' && (
            <div className="space-y-3">
              {(Object.keys(design.theme.colors) as (keyof DesignTheme['colors'])[]).map((k) => (
                <label key={k} className="flex items-center justify-between gap-2 text-sm">
                  {{ background: 'Фон', surface: 'Картки', text: 'Текст', muted: 'Другорядний текст', accent: 'Акцент' }[k]}
                  <input
                    type="color"
                    value={design.theme.colors[k]}
                    onChange={(e) => setTheme({ colors: { ...design.theme.colors, [k]: e.target.value } })}
                    className="h-8 w-14 cursor-pointer rounded border border-slate-200"
                  />
                </label>
              ))}
              <Field label="Шрифт">
                <select className="h-10 w-full rounded-lg border border-slate-300 px-2 text-sm" value={design.theme.font} onChange={(e) => setTheme({ font: e.target.value as DesignTheme['font'] })}>
                  {Object.entries(FONT_LABELS).map(([k, v]) => <option key={k} value={k}>{v}</option>)}
                </select>
              </Field>
              <Field label="Кути">
                <select className="h-10 w-full rounded-lg border border-slate-300 px-2 text-sm" value={design.theme.radius} onChange={(e) => setTheme({ radius: e.target.value as DesignTheme['radius'] })}>
                  {Object.entries(RADIUS_LABELS).map(([k, v]) => <option key={k} value={k}>{v}</option>)}
                </select>
              </Field>
            </div>
          )}

          {tab === 'blocks' && (
            <div className="space-y-3">
              <DndContext sensors={sensors} collisionDetection={closestCenter} onDragEnd={onDragEnd}>
                <SortableContext items={design.blocks.map((b) => b.id)} strategy={verticalListSortingStrategy}>
                  <ul className="space-y-1">
                    {design.blocks.map((b) => (
                      <SortableRow
                        key={b.id}
                        block={b}
                        selected={selected === b.id}
                        onSelect={() => setSelected(b.id)}
                        onToggle={() => setBlock({ ...b, hidden: !b.hidden })}
                        onDelete={() => {
                          update({ blocks: design.blocks.filter((x) => x.id !== b.id) });
                          if (selected === b.id) setSelected(null);
                        }}
                      />
                    ))}
                  </ul>
                </SortableContext>
              </DndContext>
              <Button variant="outline" className="w-full" onClick={() => setAddOpen(true)}><Plus className="size-4" /> Додати блок</Button>
              {selectedBlock && (
                <div className="border-t border-slate-100 pt-3">
                  <p className="mb-2 text-sm font-semibold">{BLOCK_LABELS[selectedBlock.type]}: налаштування</p>
                  <BlockSettings block={selectedBlock} onChange={setBlock} />
                </div>
              )}
            </div>
          )}
        </Card>

        <div className="overflow-hidden rounded-xl border border-slate-200 bg-slate-200 p-2">
          <div className={cn('mx-auto overflow-hidden rounded-lg bg-white transition-all', device === 'mobile' ? 'max-w-[390px]' : 'w-full')}>
            <DesignRenderer
              design={design}
              profile={profile.data}
              selectedId={selected}
              onSelect={(id) => {
                setSelected(id);
                setTab('blocks');
              }}
              renderPosts={(limit) => <p className="rounded-lg bg-white/80 p-4 text-center text-sm text-slate-500">Тут буде до {limit} ваших публікацій</p>}
            />
          </div>
        </div>
      </div>

      <ConfirmModal
        open={blocker.state === 'blocked'}
        onClose={() => blocker.reset?.()}
        onConfirm={() => blocker.proceed?.()}
        danger
        title="Вийти без збереження?"
        confirmText="Вийти без збереження"
        text="У дизайні є незбережені зміни. Якщо вийти зараз, вони зникнуть."
      />
      <Modal open={addOpen} onClose={() => setAddOpen(false)} title="Додати блок">
        <div className="grid grid-cols-2 gap-2">
          {(Object.keys(BLOCK_LABELS) as DesignBlockType[]).map((t) => (
            <button
              key={t}
              className="rounded-lg border border-slate-200 p-3 text-left text-sm font-medium hover:border-brand-500 hover:bg-brand-50"
              onClick={() => {
                const b = createBlock(t);
                update({ blocks: [...design.blocks, b] });
                setSelected(b.id);
                setAddOpen(false);
              }}
            >
              {BLOCK_LABELS[t]}
            </button>
          ))}
        </div>
      </Modal>
    </div>
  );
}

function SortableRow({ block, selected, onSelect, onToggle, onDelete }: { block: DesignBlock; selected: boolean; onSelect: () => void; onToggle: () => void; onDelete: () => void }) {
  const { attributes, listeners, setNodeRef, transform, transition, isDragging } = useSortable({ id: block.id });
  return (
    <li
      ref={setNodeRef}
      style={{ transform: CSS.Transform.toString(transform), transition }}
      className={cn('flex items-center gap-1 rounded-lg border bg-white px-1 py-1 text-sm', selected ? 'border-brand-500' : 'border-slate-200', isDragging && 'z-10 shadow-lg')}
    >
      <button className="cursor-grab p-1 text-slate-400" {...attributes} {...listeners} aria-label="Перетягнути">
        <GripVertical className="size-4" />
      </button>
      <button className={cn('flex-1 truncate text-left', block.hidden && 'text-slate-400 line-through')} onClick={onSelect}>
        {BLOCK_LABELS[block.type]}
        {'heading' in block.props && block.props.heading ? <span className="text-slate-400"> · {block.props.heading}</span> : null}
      </button>
      <button className="p-1 text-slate-400 hover:text-slate-700" onClick={onToggle} title={block.hidden ? 'Показати' : 'Приховати'}>
        {block.hidden ? <EyeOff className="size-4" /> : <Eye className="size-4" />}
      </button>
      <button className="p-1 text-slate-400 hover:text-red-600" onClick={onDelete} title="Видалити">
        <Trash2 className="size-4" />
      </button>
    </li>
  );
}
