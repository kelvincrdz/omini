import React, { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { normalizeContent } from '../services/htmlProcessor';
import { parseEpub } from '../services/epubParser';
import { saveBook } from '../services/db';
import { Book, BookFormat, ProcessingStatus } from '../types';
import { v4 as uuidv4 } from 'uuid'; 
import { ArrowDownTrayIcon, GlobeAltIcon, LinkIcon, DocumentTextIcon } from '@heroicons/react/24/outline';

const generateId = () => Math.random().toString(36).substr(2, 9);

interface ImporterProps {
    onImportComplete: () => void;
}

export const Importer: React.FC<ImporterProps> = ({ onImportComplete }) => {
  const navigate = useNavigate();
  const [activeTab, setActiveTab] = useState<'ao3' | 'paste' | 'epub'>('epub');
  const [url, setUrl] = useState('');
  const [pastedContent, setPastedContent] = useState('');
  const [title, setTitle] = useState('');
  const [author, setAuthor] = useState('');
  const [loading, setLoading] = useState(false);
  const [progressMsg, setProgressMsg] = useState('');

  // EPUB State
  const [epubFile, setEpubFile] = useState<File | null>(null);

  const handleAO3Import = async () => {
     setLoading(true);
     setProgressMsg("Scraping content...");
     setTimeout(async () => {
         const mockHtml = `
            <div class="userstuff">
                <p>This is a <b>simulated</b> chapter imported from AO3.</p>
                <p>The parser understands that <i>formatting</i> must be preserved.</p>
                <hr/>
                <p>Even images should be kept in place:</p>
                <img src="https://picsum.photos/200/100" alt="Placeholder" />
                <p>And then the story continues.</p>
            </div>
         `;
         
         await createSimpleBook(title || "Imported Fanfic", author || "Unknown Author", mockHtml);
         setLoading(false);
         onImportComplete();
         navigate('/');
     }, 1500);
  };

  const handlePasteImport = async () => {
      setLoading(true);
      await createSimpleBook(title || "Pasted Book", author || "Me", pastedContent);
      setLoading(false);
      onImportComplete();
      navigate('/');
  };

  const handleEpubImport = async () => {
      if (!epubFile) return;
      setLoading(true);
      setProgressMsg("Unzipping and processing images (this may take a moment)...");
      
      try {
          const book = await parseEpub(epubFile);
          await saveBook(book);
          onImportComplete();
          navigate('/');
      } catch (e) {
          console.error(e);
          alert("Failed to parse EPUB. Ensure it is a valid file.");
      } finally {
          setLoading(false);
      }
  };

  const createSimpleBook = async (t: string, a: string, rawHtml: string) => {
      const cleanHtml = normalizeContent(rawHtml);
      const chapterId = generateId();
      
      const newBook: Book = {
          id: generateId(),
          title: t,
          author: a,
          originalLanguage: 'en',
          targetLanguage: 'pt-br',
          status: ProcessingStatus.IDLE,
          totalChapters: 1,
          progress: 0,
          lastRead: Date.now(),
          chapterOrder: [chapterId],
          contentMap: {
              [chapterId]: {
                  id: chapterId,
                  title: "Chapter 1",
                  originalContent: cleanHtml,
                  isTranslated: false
              }
          }
      };

      await saveBook(newBook);
  };

  const isSubmitDisabled = () => {
      if (loading) return true;
      if (activeTab === 'ao3') return !url;
      if (activeTab === 'paste') return !pastedContent || !title;
      if (activeTab === 'epub') return !epubFile;
      return true;
  };

  return (
    <div className="max-w-3xl mx-auto p-6 md:p-12 h-full overflow-y-auto">
      <h1 className="text-3xl font-bold mb-2">Import Content</h1>
      <p className="text-gray-400 mb-8">Add to your offline library from external sources.</p>

      {/* Tabs */}
      <div className="flex gap-4 mb-8 border-b border-gray-800 overflow-x-auto">
        <button 
            onClick={() => setActiveTab('epub')}
            className={`pb-3 px-1 flex items-center gap-2 whitespace-nowrap ${activeTab === 'epub' ? 'text-brand-500 border-b-2 border-brand-500' : 'text-gray-400'}`}
        >
            <DocumentTextIcon className="w-5 h-5" /> EPUB File
        </button>
        <button 
            onClick={() => setActiveTab('ao3')}
            className={`pb-3 px-1 flex items-center gap-2 whitespace-nowrap ${activeTab === 'ao3' ? 'text-brand-500 border-b-2 border-brand-500' : 'text-gray-400'}`}
        >
            <LinkIcon className="w-5 h-5" /> AO3 / Web
        </button>
        <button 
            onClick={() => setActiveTab('paste')}
            className={`pb-3 px-1 flex items-center gap-2 whitespace-nowrap ${activeTab === 'paste' ? 'text-brand-500 border-b-2 border-brand-500' : 'text-gray-400'}`}
        >
            <ArrowDownTrayIcon className="w-5 h-5" /> Paste / HTML
        </button>
      </div>

      <div className="space-y-6 bg-gray-800/50 p-6 rounded-xl border border-gray-700">
        
        {/* Helper Fields for Paste/AO3 */}
        {activeTab !== 'epub' && (
            <>
                <div>
                    <label className="block text-sm font-medium text-gray-400 mb-1">Book Title</label>
                    <input 
                        value={title} onChange={e => setTitle(e.target.value)}
                        type="text" 
                        placeholder="Enter title..." 
                        className="w-full bg-gray-900 border border-gray-700 rounded-lg p-3 text-white focus:ring-2 focus:ring-brand-500 outline-none"
                    />
                </div>
                <div>
                    <label className="block text-sm font-medium text-gray-400 mb-1">Author</label>
                    <input 
                        value={author} onChange={e => setAuthor(e.target.value)}
                        type="text" 
                        placeholder="Author name..." 
                        className="w-full bg-gray-900 border border-gray-700 rounded-lg p-3 text-white focus:ring-2 focus:ring-brand-500 outline-none"
                    />
                </div>
            </>
        )}

        {/* TAB: EPUB */}
        {activeTab === 'epub' && (
             <div className="border-2 border-dashed border-gray-700 rounded-lg p-8 text-center hover:border-brand-500 transition-colors bg-gray-900/50">
                 <DocumentTextIcon className="w-12 h-12 text-gray-500 mx-auto mb-4" />
                 <label className="cursor-pointer block">
                     <span className="text-brand-400 font-bold hover:underline">Click to upload</span>
                     <span className="text-gray-400"> or drag and drop</span>
                     <input 
                        type="file" 
                        accept=".epub" 
                        className="hidden"
                        onChange={(e) => setEpubFile(e.target.files?.[0] || null)}
                     />
                 </label>
                 <p className="text-xs text-gray-500 mt-2">
                    Supported: .epub (DRM-Free). <br/>
                    We extract chapters, cover, and images automatically.
                 </p>
                 {epubFile && (
                     <div className="mt-4 inline-flex items-center gap-2 bg-gray-800 px-4 py-2 rounded-full text-sm text-brand-200">
                         <span className="w-2 h-2 bg-brand-500 rounded-full"></span>
                         {epubFile.name} ({(epubFile.size / 1024 / 1024).toFixed(2)} MB)
                     </div>
                 )}
             </div>
        )}

        {/* TAB: AO3 */}
        {activeTab === 'ao3' && (
             <div>
                <label className="block text-sm font-medium text-gray-400 mb-1">AO3 URL (Simulator)</label>
                <div className="flex gap-2">
                    <input 
                        value={url} onChange={e => setUrl(e.target.value)}
                        type="url" 
                        placeholder="https://archiveofourown.org/works/..." 
                        className="flex-1 bg-gray-900 border border-gray-700 rounded-lg p-3 text-white focus:ring-2 focus:ring-brand-500 outline-none"
                    />
                </div>
             </div>
        )}

        {/* TAB: PASTE */}
        {activeTab === 'paste' && (
            <div>
                 <label className="block text-sm font-medium text-gray-400 mb-1">HTML Content</label>
                 <textarea 
                    value={pastedContent} onChange={e => setPastedContent(e.target.value)}
                    rows={8}
                    className="w-full bg-gray-900 border border-gray-700 rounded-lg p-3 text-white focus:ring-2 focus:ring-brand-500 outline-none font-mono text-sm"
                    placeholder="<p>Paste raw HTML or text here...</p>"
                 />
            </div>
        )}

        <button 
            disabled={isSubmitDisabled()}
            onClick={() => {
                if (activeTab === 'ao3') handleAO3Import();
                else if (activeTab === 'paste') handlePasteImport();
                else if (activeTab === 'epub') handleEpubImport();
            }}
            className={`
                w-full py-4 rounded-lg font-bold text-lg flex items-center justify-center gap-2 transition-all
                ${isSubmitDisabled() 
                    ? 'bg-gray-800 text-gray-600 cursor-not-allowed' 
                    : 'bg-brand-600 hover:bg-brand-500 text-white shadow-lg shadow-brand-600/20'}
            `}
        >
            {loading ? (
                <>
                  <svg className="animate-spin h-5 w-5 text-white" xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24">
                    <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4"></circle>
                    <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z"></path>
                  </svg>
                  {progressMsg || "Processing..."}
                </>
            ) : (
                <>Import to Library <ArrowDownTrayIcon className="w-5 h-5" /></>
            )}
        </button>
      </div>
    </div>
  );
};