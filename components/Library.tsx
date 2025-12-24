import React from 'react';
import { useNavigate } from 'react-router-dom';
import { Book, ProcessingStatus } from '../types';

interface LibraryProps {
  books: Book[];
}

export const Library: React.FC<LibraryProps> = ({ books }) => {
  const navigate = useNavigate();

  if (books.length === 0) {
    return (
      <div className="h-full flex flex-col items-center justify-center text-gray-500 p-8 text-center">
        <div className="w-16 h-16 border-2 border-gray-700 rounded-full flex items-center justify-center mb-4">
           <span className="text-2xl">📚</span>
        </div>
        <h2 className="text-xl font-semibold text-gray-300">Your library is empty</h2>
        <p className="mt-2 text-sm max-w-xs">Import a Fanfic from AO3 or paste an Ebook content to get started.</p>
        <button 
          onClick={() => navigate('/import')}
          className="mt-6 px-6 py-2 bg-brand-600 hover:bg-brand-500 text-white rounded-lg transition-colors font-medium"
        >
          Add First Book
        </button>
      </div>
    );
  }

  return (
    <div className="h-full overflow-y-auto p-4 md:p-8">
      <h1 className="text-2xl font-bold mb-6 text-white sticky top-0 bg-gray-900/90 backdrop-blur z-10 py-4">Library</h1>
      <div className="grid grid-cols-2 md:grid-cols-4 lg:grid-cols-5 gap-4 md:gap-6">
        {books.map(book => (
          <div 
            key={book.id}
            onClick={() => navigate(`/read/${book.id}`)}
            className="group relative flex flex-col cursor-pointer"
          >
            {/* Cover Mockup */}
            <div className="aspect-[2/3] bg-gray-800 rounded-lg overflow-hidden border border-gray-700 shadow-md group-hover:shadow-brand-500/20 group-hover:border-brand-500/50 transition-all">
                {book.coverUrl ? (
                    <img src={book.coverUrl} alt={book.title} className="w-full h-full object-cover" />
                ) : (
                    <div className="w-full h-full flex flex-col items-center justify-center p-4 text-center bg-gradient-to-br from-gray-800 to-gray-900">
                        <span className="font-serif font-bold text-gray-400 line-clamp-3">{book.title}</span>
                    </div>
                )}
                {/* Progress Bar */}
                <div className="absolute bottom-0 left-0 w-full h-1 bg-gray-800">
                    <div 
                        className="h-full bg-brand-500" 
                        style={{ width: `${book.progress}%` }}
                    />
                </div>
            </div>

            <div className="mt-2">
                <h3 className="font-medium text-gray-200 text-sm line-clamp-1 group-hover:text-brand-400">{book.title}</h3>
                <p className="text-xs text-gray-500">{book.author}</p>
                {book.status === ProcessingStatus.TRANSLATING && (
                   <span className="text-[10px] uppercase tracking-wider text-amber-500 flex items-center gap-1 mt-1">
                      <span className="w-1.5 h-1.5 bg-amber-500 rounded-full animate-pulse"></span>
                      Translating...
                   </span>
                )}
            </div>
          </div>
        ))}
      </div>
    </div>
  );
};