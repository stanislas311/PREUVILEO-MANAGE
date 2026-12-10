import React, { useEffect } from 'react';
import { EditorContent, useEditor, type Editor } from '@tiptap/react';
import StarterKit from '@tiptap/starter-kit';
import { Table, TableCell, TableHeader, TableRow } from '@tiptap/extension-table';
import Image from '@tiptap/extension-image';
import { Node, mergeAttributes } from '@tiptap/core';
import {
  Bold,
  Columns3,
  FileDown,
  ImagePlus,
  Italic,
  Link2,
  List,
  ListOrdered,
  Minus,
  Pilcrow,
  Redo2,
  Rows3,
  Strikethrough,
  Table2,
  Trash2,
  Underline as UnderlineIcon,
  Undo2,
  Unlink,
} from 'lucide-react';
import { cn } from '@/lib/utils';

export const PageBreak = Node.create({
  name: 'pageBreak',
  group: 'block',
  atom: true,
  selectable: true,
  parseHTML() {
    return [{ tag: 'hr[data-page-break="true"]' }];
  },
  renderHTML({ HTMLAttributes }) {
    return ['hr', mergeAttributes(HTMLAttributes, { 'data-page-break': 'true' })];
  },
});

interface ToolbarButtonProps {
  label: string;
  active?: boolean;
  disabled?: boolean;
  onClick: () => void;
  children: React.ReactNode;
}

const ToolbarButton: React.FC<ToolbarButtonProps> = ({
  label,
  active = false,
  disabled = false,
  onClick,
  children,
}) => (
  <button
    type="button"
    title={label}
    aria-label={label}
    aria-pressed={active}
    disabled={disabled}
    onClick={onClick}
    className={cn(
      'inline-flex h-8 w-8 items-center justify-center rounded-lg border text-slate-600 transition-colors disabled:cursor-not-allowed disabled:opacity-40 dark:text-slate-300',
      active
        ? 'border-[#0071D7]/30 bg-[#0071D7]/10 text-[#0071D7] dark:border-[#7DC4FB]/30 dark:bg-[#0071D7]/20 dark:text-[#7DC4FB]'
        : 'border-transparent hover:border-slate-200 hover:bg-slate-100 dark:hover:border-slate-700 dark:hover:bg-slate-800',
    )}
  >
    {children}
  </button>
);

const Toolbar: React.FC<{ editor: Editor }> = ({ editor }) => {
  const setLink = () => {
    const previous = editor.getAttributes('link').href as string | undefined;
    const url = window.prompt('Adresse du lien', previous ?? 'https://');
    if (url === null) return;
    if (url.trim() === '') {
      editor.chain().focus().unsetLink().run();
      return;
    }
    editor.chain().focus().extendMarkRange('link').setLink({ href: url.trim() }).run();
  };

  return (
    <div className="flex flex-wrap items-center gap-1 rounded-xl border border-slate-200 bg-slate-50/80 p-1.5 dark:border-slate-700 dark:bg-slate-950/50">
      <ToolbarButton label="Annuler" disabled={!editor.can().undo()} onClick={() => editor.chain().focus().undo().run()}>
        <Undo2 size={15} />
      </ToolbarButton>
      <ToolbarButton label="Rétablir" disabled={!editor.can().redo()} onClick={() => editor.chain().focus().redo().run()}>
        <Redo2 size={15} />
      </ToolbarButton>
      <span className="mx-1 h-5 w-px bg-slate-200 dark:bg-slate-700" />
      <ToolbarButton label="Titre 1" active={editor.isActive('heading', { level: 1 })} onClick={() => editor.chain().focus().toggleHeading({ level: 1 }).run()}>
        <span className="text-[12px] font-bold">H1</span>
      </ToolbarButton>
      <ToolbarButton label="Titre 2" active={editor.isActive('heading', { level: 2 })} onClick={() => editor.chain().focus().toggleHeading({ level: 2 }).run()}>
        <span className="text-[12px] font-bold">H2</span>
      </ToolbarButton>
      <ToolbarButton label="Titre 3" active={editor.isActive('heading', { level: 3 })} onClick={() => editor.chain().focus().toggleHeading({ level: 3 }).run()}>
        <span className="text-[12px] font-bold">H3</span>
      </ToolbarButton>
      <ToolbarButton label="Paragraphe" active={editor.isActive('paragraph')} onClick={() => editor.chain().focus().setParagraph().run()}>
        <Pilcrow size={15} />
      </ToolbarButton>
      <span className="mx-1 h-5 w-px bg-slate-200 dark:bg-slate-700" />
      <ToolbarButton label="Gras" active={editor.isActive('bold')} onClick={() => editor.chain().focus().toggleBold().run()}>
        <Bold size={15} />
      </ToolbarButton>
      <ToolbarButton label="Italique" active={editor.isActive('italic')} onClick={() => editor.chain().focus().toggleItalic().run()}>
        <Italic size={15} />
      </ToolbarButton>
      <ToolbarButton label="Souligné" active={editor.isActive('underline')} onClick={() => editor.chain().focus().toggleUnderline().run()}>
        <UnderlineIcon size={15} />
      </ToolbarButton>
      <ToolbarButton label="Barré" active={editor.isActive('strike')} onClick={() => editor.chain().focus().toggleStrike().run()}>
        <Strikethrough size={15} />
      </ToolbarButton>
      <span className="mx-1 h-5 w-px bg-slate-200 dark:bg-slate-700" />
      <ToolbarButton label="Liste à puces" active={editor.isActive('bulletList')} onClick={() => editor.chain().focus().toggleBulletList().run()}>
        <List size={15} />
      </ToolbarButton>
      <ToolbarButton label="Liste numérotée" active={editor.isActive('orderedList')} onClick={() => editor.chain().focus().toggleOrderedList().run()}>
        <ListOrdered size={15} />
      </ToolbarButton>
      <ToolbarButton label="Insérer un tableau" onClick={() => editor.chain().focus().insertTable({ rows: 3, cols: 2, withHeaderRow: true }).run()}>
        <Table2 size={15} />
      </ToolbarButton>
      <ToolbarButton label="Ajouter une colonne" onClick={() => editor.chain().focus().addColumnAfter().run()}>
        <Columns3 size={15} />
      </ToolbarButton>
      <ToolbarButton label="Ajouter une ligne" onClick={() => editor.chain().focus().addRowAfter().run()}>
        <Rows3 size={15} />
      </ToolbarButton>
      <ToolbarButton label="Supprimer le tableau" onClick={() => editor.chain().focus().deleteTable().run()}>
        <Trash2 size={15} />
      </ToolbarButton>
      <span className="mx-1 h-5 w-px bg-slate-200 dark:bg-slate-700" />
      <ToolbarButton label="Lien" active={editor.isActive('link')} onClick={setLink}>
        <Link2 size={15} />
      </ToolbarButton>
      <ToolbarButton label="Retirer le lien" onClick={() => editor.chain().focus().unsetLink().run()}>
        <Unlink size={15} />
      </ToolbarButton>
      <ToolbarButton label="Séparateur" onClick={() => editor.chain().focus().setHorizontalRule().run()}>
        <Minus size={15} />
      </ToolbarButton>
      <ToolbarButton label="Saut de page" onClick={() => editor.chain().focus().insertContent({ type: 'pageBreak' }).run()}>
        <FileDown size={15} />
      </ToolbarButton>
      <ToolbarButton
        label="Insérer le logo de l’agence"
        onClick={() => editor.chain().focus().setImage({ src: '/api/settings/logo', alt: 'Logo de l’agence' }).run()}
      >
        <ImagePlus size={15} />
      </ToolbarButton>
    </div>
  );
};

interface RichTextEditorProps {
  value: string;
  onChange: (html: string) => void;
  readOnly?: boolean;
  minHeightClassName?: string;
}

export const RichTextEditor: React.FC<RichTextEditorProps> = ({
  value,
  onChange,
  readOnly = false,
  minHeightClassName = 'min-h-[240mm]',
}) => {
  const editor = useEditor({
    extensions: [
      StarterKit.configure({
        blockquote: false,
        codeBlock: false,
        code: false,
        heading: { levels: [1, 2, 3, 4] },
      }),
      Table.configure({ resizable: false }),
      TableRow,
      TableHeader,
      TableCell,
      Image.configure({ allowBase64: false }),
      PageBreak,
    ],
    content: value,
    editable: !readOnly,
    shouldRerenderOnTransaction: true,
    editorProps: {
      attributes: {
        class: 'document-editor-content',
        spellcheck: 'true',
      },
    },
    onUpdate: ({ editor: current }) => onChange(current.getHTML()),
  });

  useEffect(() => {
    if (!editor) return;
    editor.setEditable(!readOnly);
  }, [editor, readOnly]);

  useEffect(() => {
    if (!editor || value === editor.getHTML()) return;
    editor.commands.setContent(value, { emitUpdate: false });
  }, [editor, value]);

  if (!editor) {
    return <p className="p-4 text-[13px] text-slate-400">Chargement de l’éditeur…</p>;
  }

  return (
    <div className="flex flex-col gap-2">
      {!readOnly && <Toolbar editor={editor} />}
      <div className={cn('document-editor mx-auto w-full max-w-[210mm] bg-white px-8 py-10 text-slate-900 shadow-sm sm:px-12', minHeightClassName)}>
        <EditorContent editor={editor} />
      </div>
    </div>
  );
};
