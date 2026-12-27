import { useEffect, useState } from 'react';
import {
  StickyNote,
  Target,
  Upload,
  Palette,
  LayoutGrid,
  Sparkles,
  FileSearch,
  BookOpenCheck,
  FileText,
} from 'lucide-react';
import Sidebar from './components/Sidebar';
import EditorPane from './components/Editor';
import NotesPanel from './components/NotesPanel';
import GoalPanel from './components/GoalPanel';
import ExportModal from './components/ExportModal';
import TemplateModal from './components/TemplateModal';
import LibraryModal from './components/LibraryModal';
import BookImportButton from './components/BookImportButton';
import { useBookStore } from './store/bookStore';
import WritingAssistant from './components/WritingAssistant';
import ManuscriptReviewModal from './components/ManuscriptReviewModal';
import BookRebuildPanel from './components/BookRebuildPanel';
import ChapterPolishModal from './components/ChapterPolishModal';
import McdfPdfPanel from './components/McdfPdfPanel';
import './styles/editor.css';

function TopBar({ onToggleAI, aiOpen, onOpenReview, onOpenRebuild, onOpenPolish, onOpenPdfEditor }: { onToggleAI: () => void; aiOpen: boolean; onOpenReview: () => void; onOpenRebuild: () => void; onOpenPolish: () => void; onOpenPdfEditor: () => void }) {
  const {
    book,
    activeSectionId,
    showNotesPanel,
    showGoalPanel,
    toggleNotesPanel,
    toggleGoalPanel,
    openExportModal,
    openTemplateModal,
    openLibrary,
    getTotalWordCount,
  } = useBookStore();

  const totalWords = getTotalWordCount();
  const templateLabel: Record<string, string> = {
    reedsy: 'Standard',
    classic: 'Classic',
    romance: 'Romance',
  };

  return (
    <header className="flex items-center gap-2 px-4 py-2 bg-white border-b border-stone-200 z-10 flex-shrink-0">
      {/* Logo */}
      <div className="flex items-center gap-2 mr-4">
        <img src="/perchreedsy/app-icon.svg" alt="PerchReedsy" className="h-6 w-6" />
        <span className="font-bold text-stone-800 tracking-tight text-base">Book Studio</span>
      </div>

      <div className="h-5 w-px bg-stone-200" />

      {/* Book info */}
      <div className="flex items-center gap-1 mr-2">
        <span className="text-xs text-stone-500">
          {totalWords.toLocaleString()} words
        </span>
        <span className="text-stone-300 mx-1">·</span>
        <button
          onClick={openTemplateModal}
          className="text-xs text-stone-500 hover:text-dj-prussian transition-colors flex items-center gap-1"
          title="Change template"
        >
          <Palette size={12} />
          {templateLabel[book.template]}
        </button>
      </div>

      <div className="flex-1" />

      {/* Actions */}
      <div className="flex items-center gap-1">
        <button
          onClick={onToggleAI}
          className={`flex items-center gap-1.5 px-3 py-1.5 text-xs rounded-lg transition-colors ${aiOpen ? 'bg-violet-100 text-violet-800' : 'text-stone-600 hover:bg-stone-100'}`}
          title="AI writing assistant"
        >
          <Sparkles size={14} />
          AI writing
        </button>
        {book.sections.some(section => section.id === activeSectionId && section.type === 'chapter') && (
          <button onClick={onOpenPolish} className="flex items-center gap-1.5 px-3 py-1.5 text-xs rounded-lg text-violet-700 hover:bg-violet-50 transition-colors" title="Review and polish the active chapter with the local model">
            <Sparkles size={14} /> Polish chapter
          </button>
        )}
        <button
          onClick={openLibrary}
          className="flex items-center gap-1.5 px-3 py-1.5 text-xs text-stone-600 hover:bg-stone-100 rounded-lg transition-colors"
          title="My Books"
        >
          <LayoutGrid size={14} />
          Library
        </button>
        <BookImportButton />
        {book.sourceDocument?.mcdfArchiveKey && (
          <button onClick={onOpenPdfEditor} className="flex items-center gap-1.5 px-3 py-1.5 text-xs text-violet-700 hover:bg-violet-50 rounded-lg transition-colors" title="Open the source-preserving MCDF PDF editor">
            <FileText size={14} /> PDF Editor
          </button>
        )}

        <button
          onClick={onOpenRebuild}
          className="flex items-center gap-1.5 px-3 py-1.5 text-xs text-violet-700 hover:bg-violet-50 rounded-lg transition-colors"
          title="Run the full-book editorial and production pipeline"
        >
          <BookOpenCheck size={14} />
          Rebuild book
        </button>
        <button
          onClick={onOpenReview}
          className="flex items-center gap-1.5 px-3 py-1.5 text-xs text-stone-600 hover:bg-stone-100 rounded-lg transition-colors"
          title="Review manuscript"
        >
          <FileSearch size={14} />
          Review
        </button>

        <button
          onClick={toggleNotesPanel}
          className={`flex items-center gap-1.5 px-3 py-1.5 text-xs rounded-lg transition-colors ${
            showNotesPanel
              ? 'bg-dj-red/20 text-dj-red'
              : 'text-stone-600 hover:bg-stone-100'
          }`}
          title="Toggle Notes Panel"
        >
          <StickyNote size={14} />
          Notes
        </button>

        <button
          onClick={toggleGoalPanel}
          className={`flex items-center gap-1.5 px-3 py-1.5 text-xs rounded-lg transition-colors ${
            showGoalPanel
              ? 'bg-dj-prussian/15 text-dj-prussian'
              : 'text-stone-600 hover:bg-stone-100'
          }`}
          title="Writing Goals"
        >
          <Target size={14} />
          Goals
        </button>

        <div className="w-px h-5 bg-stone-200 mx-1" />

        <button
          onClick={openExportModal}
          className="flex items-center gap-1.5 px-3 py-1.5 text-xs bg-dj-prussian text-white rounded-lg hover:bg-dj-teal transition-colors shadow-sm"
          title="Export Book"
        >
          <Upload size={14} />
          Export
        </button>
      </div>
    </header>
  );
}

export default function App() {
  const [aiOpen, setAiOpen] = useState(false);
  const [reviewOpen, setReviewOpen] = useState(false);
  const [rebuildOpen, setRebuildOpen] = useState(false);
  const [polishOpen, setPolishOpen] = useState(false);
  const [pdfEditorOpen, setPdfEditorOpen] = useState(false);
  const {
    book,
    activeSectionId,
    setActiveSection,
    showNotesPanel,
    showGoalPanel,
    showExportModal,
    showTemplateModal,
    showLibrary,
  } = useBookStore();

  // Select first section on first load
  useEffect(() => {
    if (!activeSectionId && book.sections.length > 0) {
      setActiveSection(book.sections[0].id);
    }
  }, []);

  return (
    <div className="perchreedsy-app-shell h-screen flex flex-col bg-white overflow-hidden">
      <TopBar aiOpen={aiOpen} onToggleAI={() => setAiOpen((open) => !open)} onOpenReview={() => setReviewOpen(true)} onOpenRebuild={() => setRebuildOpen(true)} onOpenPolish={() => setPolishOpen(true)} onOpenPdfEditor={() => setPdfEditorOpen(true)} />
      <div className="flex flex-1 min-h-0 overflow-hidden">
        <Sidebar />
        <EditorPane />
        {aiOpen && <WritingAssistant onClose={() => setAiOpen(false)} />}
        {showNotesPanel && <NotesPanel />}
        {showGoalPanel && <GoalPanel />}
      </div>
      {showExportModal && <ExportModal />}
      {showTemplateModal && <TemplateModal />}
      {showLibrary && <LibraryModal />}
      {pdfEditorOpen && book.sourceDocument?.mcdfArchiveKey && <McdfPdfPanel source={book.sourceDocument} onClose={() => setPdfEditorOpen(false)} />}
      {reviewOpen && <ManuscriptReviewModal onClose={() => setReviewOpen(false)} />}
      {rebuildOpen && <BookRebuildPanel onClose={() => setRebuildOpen(false)} />}
      {polishOpen && book.sections.find(section => section.id === activeSectionId && section.type === 'chapter') && (
        <ChapterPolishModal
          bookTitle={book.title}
          section={book.sections.find(section => section.id === activeSectionId)!}
          onClose={() => setPolishOpen(false)}
          onApply={async content => {
            const section = useBookStore.getState().book.sections.find(item => item.id === activeSectionId);
            if (!section) throw new Error('The active chapter changed. Reopen the polishing window and try again.');
            window.dispatchEvent(new CustomEvent('perchreedsy:replace-section-content', { detail: { sectionId: section.id, content } }));
          }}
        />
      )}
    </div>
  );
}
