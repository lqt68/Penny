import Image from '@tiptap/extension-image';
import Placeholder from '@tiptap/extension-placeholder';
import { EditorContent, useEditor, type Editor, type JSONContent } from '@tiptap/react';
import StarterKit from '@tiptap/starter-kit';
import { Bold, Heading2, Heading3, ImageIcon, Italic, Link2, List, ListOrdered, Quote, Redo2, Strikethrough, Undo2 } from 'lucide-react';
import { useEffect, type ReactNode } from 'react';
import { cn } from '@/lib/utils';

const extensions = [StarterKit.configure({ link: { openOnClick: false } }), Image];

/** WYSIWYG-редактор публікацій на TipTap (вимога 4). Зберігає документ у JSON. */
export function RichTextEditor({
  value,
  onChange,
  onRequestImage,
}: {
  value: JSONContent | null;
  onChange: (doc: JSONContent) => void;
  /** Викликається кнопкою «Зображення»; має повернути URL завантаженого файлу. */
  onRequestImage?: () => Promise<string | null>;
}) {
  const editor = useEditor({
    extensions: [...extensions, Placeholder.configure({ placeholder: 'Почніть писати…' })],
    content: value ?? undefined,
    onUpdate: ({ editor }) => onChange(editor.getJSON()),
    editorProps: { attributes: { class: 'prose-penny px-4 py-3' } },
  });

  useEffect(() => {
    if (editor && value && JSON.stringify(editor.getJSON()) !== JSON.stringify(value)) editor.commands.setContent(value);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [editor, value === null]);

  if (!editor) return null;
  return (
    <div className="overflow-hidden rounded-xl border border-slate-300 bg-white focus-within:border-brand-500">
      <Toolbar editor={editor} onRequestImage={onRequestImage} />
      <EditorContent editor={editor} />
    </div>
  );
}

function Toolbar({ editor, onRequestImage }: { editor: Editor; onRequestImage?: () => Promise<string | null> }) {
  const btn = (active: boolean, onClick: () => void, icon: ReactNode, title: string) => (
    <button
      type="button"
      title={title}
      onClick={onClick}
      className={cn('rounded p-1.5 hover:bg-slate-200', active && 'bg-slate-200 text-brand-700')}
    >
      {icon}
    </button>
  );
  const c = () => editor.chain().focus();
  return (
    <div className="flex flex-wrap gap-0.5 border-b border-slate-200 bg-slate-50 p-1">
      {btn(editor.isActive('bold'), () => c().toggleBold().run(), <Bold className="size-4" />, 'Жирний')}
      {btn(editor.isActive('italic'), () => c().toggleItalic().run(), <Italic className="size-4" />, 'Курсив')}
      {btn(editor.isActive('strike'), () => c().toggleStrike().run(), <Strikethrough className="size-4" />, 'Закреслений')}
      {btn(editor.isActive('heading', { level: 2 }), () => c().toggleHeading({ level: 2 }).run(), <Heading2 className="size-4" />, 'Заголовок')}
      {btn(editor.isActive('heading', { level: 3 }), () => c().toggleHeading({ level: 3 }).run(), <Heading3 className="size-4" />, 'Підзаголовок')}
      {btn(editor.isActive('bulletList'), () => c().toggleBulletList().run(), <List className="size-4" />, 'Список')}
      {btn(editor.isActive('orderedList'), () => c().toggleOrderedList().run(), <ListOrdered className="size-4" />, 'Нумерований список')}
      {btn(editor.isActive('blockquote'), () => c().toggleBlockquote().run(), <Quote className="size-4" />, 'Цитата')}
      {btn(
        editor.isActive('link'),
        () => {
          const url = window.prompt('Посилання', editor.getAttributes('link').href ?? 'https://');
          if (url === null) return;
          if (!url) c().unsetLink().run();
          else c().extendMarkRange('link').setLink({ href: url }).run();
        },
        <Link2 className="size-4" />,
        'Посилання',
      )}
      {onRequestImage &&
        btn(
          false,
          async () => {
            const src = await onRequestImage();
            if (src) c().setImage({ src }).run();
          },
          <ImageIcon className="size-4" />,
          'Зображення',
        )}
      <span className="mx-1 w-px bg-slate-200" />
      {btn(false, () => c().undo().run(), <Undo2 className="size-4" />, 'Скасувати')}
      {btn(false, () => c().redo().run(), <Redo2 className="size-4" />, 'Повторити')}
    </div>
  );
}

/** Перегляд опублікованого контенту (режим лише читання). */
export function RichTextView({ content }: { content: unknown }) {
  const editor = useEditor({ extensions, content: content as JSONContent, editable: false, editorProps: { attributes: { class: 'prose-penny' } } }, [content]);
  return <EditorContent editor={editor} />;
}
