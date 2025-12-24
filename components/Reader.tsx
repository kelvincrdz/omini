import React, { useEffect, useState, useRef } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import { getBookById, saveBook } from '../services/db';
import { translateChapter } from '../services/htmlProcessor';
import { Book, Chapter } from '../types';
import { 
  ArrowLeftIcon, 
  SparklesIcon, 
  Bars3Icon, 
  XMarkIcon,
  ChevronLeftIcon,
  ChevronRightIcon
} from '@heroicons/react/24/outline';

export const Reader: React.FC = () => {
  const { id } = useParams<{ id: string }>();
  const navigate = useNavigate();
  const [book, setBook] = useState<Book | null>(null);
  const [currentChapter, setCurrentChapter] = useState<Chapter | null>(null);
  const [mode, setMode] = useState<'original' | 'translated'>('original');
  const [isTranslating, setIsTranslating] = useState(false);
  const [isSidebarOpen, setIsSidebarOpen] = useState(false);
  const [bgTranslating, setBgTranslating] = useState<Set<string>>(new Set());
  
  const readerRef = useRef<HTMLDivElement>(null);
  const apiKey = process.env.API_KEY || ''; 

  useEffect(() => {
    if (id) {
        loadBook(id);
    }
  }, [id]);

  const loadBook = async (bookId: string) => {
      const b = await getBookById(bookId);
      if (b) {
          setBook(b);
          // Load last read or first chapter
          const chapterId = b.chapterOrder[0]; 
          setCurrentChapter(b.contentMap[chapterId]);
      }
  };

  const jumpToChapter = (chapterId: string) => {
      if (!book) return;
      setCurrentChapter(book.contentMap[chapterId]);
      setIsSidebarOpen(false);
      if (readerRef.current) readerRef.current.scrollTop = 0;
  };

  const updateBookInDb = async (updatedBook: Book) => {
    await saveBook(updatedBook);
    setBook(updatedBook);
  };

  const performTranslation = async (chapter: Chapter, targetBook: Book): Promise<Book> => {
    const updatedChapter = await translateChapter(chapter, apiKey, 'pt-br');
    const updatedBook = {
        ...targetBook,
        contentMap: {
            ...targetBook.contentMap,
            [updatedChapter.id]: updatedChapter
        }
    };
    await saveBook(updatedBook);
    return updatedBook;
  };

  const handleTranslate = async () => {
      if (!book || !currentChapter || !apiKey) {
        if (!apiKey) alert("Please configure API Key");
        return;
      }
      setIsTranslating(true);
      try {
          const updatedBook = await performTranslation(currentChapter, book);
          setBook(updatedBook);
          setCurrentChapter(updatedBook.contentMap[currentChapter.id]);
          setMode('translated');
      } catch (err) {
          console.error(err);
      } finally {
          setIsTranslating(false);
      }
  };

  // Background translation for the next chapter
  useEffect(() => {
    if (book && currentChapter && apiKey && mode === 'translated') {
        const currentIndex = book.chapterOrder.indexOf(currentChapter.id);
        const nextChapterId = book.chapterOrder[currentIndex + 1];
        
        if (nextChapterId) {
            const nextChapter = book.contentMap[nextChapterId];
            if (!nextChapter.isTranslated && !bgTranslating.has(nextChapterId)) {
                setBgTranslating(prev => new Set(prev).add(nextChapterId));
                performTranslation(nextChapter, book).then(updatedBook => {
                    setBook(updatedBook);
                    setBgTranslating(prev => {
                        const next = new Set(prev);
                        next.delete(nextChapterId);
                        return next;
                    });
                });
            }
        }
    }
  }, [currentChapter, mode, book, apiKey]);

  if (!book || !currentChapter) return <div className="p-8 text-center bg-gray-900 h-full flex items-center justify-center">Loading Book...</div>;

  const contentToRender = mode === 'translated' && currentChapter.translatedContent 
    ? currentChapter.translatedContent 
    : currentChapter.originalContent;

  const currentIndex = book.chapterOrder.indexOf(currentChapter.id);
  const hasPrev = currentIndex > 0;
  const hasNext = currentIndex < book.chapterOrder.length - 1;

  return (
    <div className="flex h-full bg-[#f8f5e6] dark:bg-gray-900 text-gray-900 dark:text-gray-200 overflow-hidden relative">
       
       {/* Sidebar Overlay */}
       {isSidebarOpen && (
           <div 
             className="fixed inset-0 bg-black/50 z-40 backdrop-blur-sm md:hidden"
             onClick={() => setIsSidebarOpen(false)}
           />
       )}

       {/* Sidebar */}
       <aside className={`
         fixed inset-y-0 left-0 w-72 bg-white dark:bg-gray-950 border-r border-gray-200 dark:border-gray-800 z-50 transform transition-transform duration-300
         ${isSidebarOpen ? 'translate-x-0' : '-translate-x-full'}
         md:relative md:translate-x-0 ${isSidebarOpen ? 'md:flex' : 'md:hidden'} flex-col
       `}>
           <div className="p-4 border-b border-gray-200 dark:border-gray-800 flex justify-between items-center">
               <h2 className="font-bold truncate pr-4">Chapters</h2>
               <button onClick={() => setIsSidebarOpen(false)} className="p-1 hover:bg-gray-100 dark:hover:bg-gray-800 rounded">
                   <XMarkIcon className="w-5 h-5" />
               </button>
           </div>
           <div className="flex-1 overflow-y-auto p-2 space-y-1">
               {book.chapterOrder.map((chapterId, idx) => {
                   const ch = book.contentMap[chapterId];
                   const isActive = ch.id === currentChapter.id;
                   return (
                       <button
                           key={ch.id}
                           onClick={() => jumpToChapter(ch.id)}
                           className={`w-full text-left px-3 py-2 rounded-lg text-sm transition-colors flex items-center justify-between group
                             ${isActive ? 'bg-brand-50 text-brand-700 dark:bg-brand-900/20 dark:text-brand-300 font-semibold' : 'hover:bg-gray-50 dark:hover:bg-gray-900'}
                           `}
                       >
                           <span className="truncate flex-1">
                               <span className="opacity-50 mr-2">{idx + 1}.</span>
                               {ch.title}
                           </span>
                           {ch.isTranslated && (
                               <SparklesIcon className="w-3 h-3 text-brand-400 opacity-0 group-hover:opacity-100" />
                           )}
                       </button>
                   );
               })}
           </div>
       </aside>

       {/* Main Reader Content */}
       <div className="flex-1 flex flex-col h-full relative">
            {/* Top Toolbar */}
            <header className="flex items-center justify-between px-4 py-3 bg-white/80 dark:bg-gray-950/80 backdrop-blur border-b border-gray-200 dark:border-gray-800 shadow-sm z-30">
                <div className="flex items-center gap-2">
                    <button onClick={() => navigate('/')} className="p-2 rounded-full hover:bg-gray-100 dark:hover:bg-gray-800">
                        <ArrowLeftIcon className="w-5 h-5" />
                    </button>
                    <button onClick={() => setIsSidebarOpen(true)} className="p-2 rounded-full hover:bg-gray-100 dark:hover:bg-gray-800">
                        <Bars3Icon className="w-5 h-5" />
                    </button>
                </div>
                
                <div className="flex flex-col items-center max-w-[40%] text-center">
                    <span className="text-sm font-bold truncate w-full">{book.title}</span>
                    <span className="text-[10px] text-gray-500 truncate w-full">{currentChapter.title}</span>
                </div>

                <div className="flex items-center gap-2">
                    {bgTranslating.size > 0 && (
                        <div className="flex items-center gap-1 text-[10px] text-brand-500 animate-pulse hidden sm:flex">
                            <SparklesIcon className="w-3 h-3" /> Background translating...
                        </div>
                    )}
                    {currentChapter.isTranslated ? (
                        <button 
                            onClick={() => setMode(mode === 'original' ? 'translated' : 'original')}
                            className={`px-3 py-1 rounded-full text-[10px] font-bold border transition-all ${
                                mode === 'translated' 
                                ? 'bg-brand-600 text-white border-brand-600 shadow-md shadow-brand-600/20' 
                                : 'bg-transparent text-gray-500 border-gray-300 dark:border-gray-700'
                            }`}
                        >
                            {mode === 'translated' ? 'PT-BR' : 'Original'}
                        </button>
                    ) : (
                        <button 
                            onClick={handleTranslate}
                            disabled={isTranslating}
                            className="flex items-center gap-1 px-3 py-1 bg-brand-600 text-white text-[10px] font-bold rounded-full hover:bg-brand-500 disabled:bg-gray-400 transition-all shadow-md shadow-brand-600/20"
                        >
                            {isTranslating ? (
                                <svg className="animate-spin h-3 w-3 text-white" xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24">
                                    <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4"></circle>
                                    <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z"></path>
                                </svg>
                            ) : (
                                <SparklesIcon className="w-3 h-3" />
                            )}
                            Translate
                        </button>
                    )}
                </div>
            </header>

            {/* Content Scroller */}
            <main 
                ref={readerRef}
                className="flex-1 overflow-y-auto"
            >
                <div className="max-w-2xl mx-auto px-6 py-12 md:py-24">
                    <div 
                        className="prose prose-lg dark:prose-invert font-serif leading-relaxed max-w-none 
                                    prose-img:rounded-xl prose-img:shadow-lg prose-p:mb-8 prose-a:text-brand-500"
                        dangerouslySetInnerHTML={{ __html: contentToRender }}
                    />
                    
                    {/* Navigation Footer */}
                    <div className="mt-20 pt-8 border-t border-gray-200 dark:border-gray-800 flex justify-between gap-4">
                        <button 
                            disabled={!hasPrev}
                            onClick={() => jumpToChapter(book.chapterOrder[currentIndex - 1])}
                            className={`flex items-center gap-2 px-6 py-3 rounded-xl font-medium transition-all ${
                                !hasPrev ? 'opacity-0 pointer-events-none' : 'hover:bg-gray-200 dark:hover:bg-gray-800'
                            }`}
                        >
                            <ChevronLeftIcon className="w-5 h-5" /> Previous
                        </button>
                        <button 
                            disabled={!hasNext}
                            onClick={() => jumpToChapter(book.chapterOrder[currentIndex + 1])}
                            className={`flex items-center gap-2 px-6 py-3 rounded-xl font-medium transition-all ${
                                !hasNext ? 'opacity-0 pointer-events-none' : 'bg-brand-600 text-white hover:bg-brand-500'
                            }`}
                        >
                            Next <ChevronRightIcon className="w-5 h-5" />
                        </button>
                    </div>
                </div>
            </main>
       </div>
    </div>
  );
};